// Game state and the per-frame update: thrust and drift, course assist,
// scanning, asteroid hits, docking, win/lose, score and the discovery log.
import { WORLD, SHIP, SCAN, HULL, TARGETS } from '../config.js';
import { buildWorld, planetById, worldsCharted, allCharted } from './world.js';
import { makeFuel, drainFuel, scoopFuel, STRANDED_LIMIT } from './fuel.js';
import { makeScan, inScanRange, startScan, updateScan } from './scan.js';

export function makeState(seed) {
  const world = buildWorld(seed);
  return {
    seed,
    mode: 'start',            // start | playing | complete | failed
    failReason: null,         // 'hull' | 'fuel'
    t: 0,                     // animation clock (seconds)
    elapsed: 0,               // mission timer (seconds, playing only)
    ship: {
      x: world.station.x + 150,
      y: world.station.y + 40,
      vx: 0, vy: 0,
      angle: -0.4,
    },
    camera: { x: 0, y: 0 },
    fuel: makeFuel(),
    hull: HULL.start,
    resources: { he3: 0, ti: 0, credits: 100 },
    score: 0,
    discoveries: 0,
    world,
    scan: makeScan(),
    course: null,             // planet id the pilot is flying to
    log: [],
    invulnerable: 0,
    paused: false,
  };
}

export function logLine(state, text, kind = 'info') {
  state.log.unshift({ text, kind });
  if (state.log.length > 7) state.log.pop();
}

export function liveScore(state) {
  return (
    state.resources.credits
    + state.discoveries * 150
    + Math.floor(state.hull) * 2
    + Math.floor(state.fuel.value)
  );
}

export function canDock(state) {
  return (
    allCharted(state.world)
    && state.resources.he3 >= TARGETS.he3
    && state.resources.ti >= TARGETS.ti
  );
}

export function nearestPlanetInRange(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.world.planets) {
    if (p.charted) continue;
    const d = Math.hypot(state.ship.x - p.x, state.ship.y - p.y) - p.radius;
    if (d < SCAN.range && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

function chartPlanet(state, planet, fx, audio) {
  planet.charted = true;
  state.discoveries += 1;
  state.resources.he3 += planet.he3;
  state.resources.ti += planet.ti;
  state.resources.credits += planet.credits;
  scoopFuel(state.fuel);
  state.course = null;
  state.score = liveScore(state);
  logLine(state, `${planet.name} charted — ${planet.blurb}`, 'gain');
  const gains = [];
  if (planet.he3) gains.push(`+${planet.he3} He-3`);
  if (planet.ti) gains.push(`+${planet.ti} Titanium`);
  if (planet.credits) gains.push(`+${planet.credits} Credits`);
  logLine(state, gains.join(' · '), 'gain');
  fx.burst(planet.x, planet.y, '#f5c542', 30);
  fx.burst(planet.x, planet.y, '#67e8f9', 18);
  fx.floater(planet.x, planet.y - planet.radius - 30, gains.join('  '));
  audio.chime();
}

export function update(state, input, fx, audio, dt) {
  state.t += dt;
  if (state.mode !== 'playing') {
    input.scanPressed = false;
    return;
  }
  if (state.paused) return;
  state.elapsed += dt;

  const ship = state.ship;
  const turning = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const thrusting = input.up && state.fuel.value > 0;

  // Course assist: while thrusting toward a set course, the ship eases onto
  // the bearing. Steering still works by hand.
  if (state.course) {
    const target = state.course === 'station'
      ? state.world.station
      : planetById(state.world, state.course);
    if (target) {
      const want = Math.atan2(target.y - ship.y, target.x - ship.x);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (thrusting) ship.angle += Math.max(-SHIP.turnSpeed * 0.85 * dt, Math.min(SHIP.turnSpeed * 0.85 * dt, diff));
    }
  }
  ship.angle += turning * SHIP.turnSpeed * dt;

  if (thrusting) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
  }
  if (input.down) {
    ship.vx *= Math.max(0, 1 - SHIP.brake * dt);
    ship.vy *= Math.max(0, 1 - SHIP.brake * dt);
  }
  ship.vx *= Math.max(0, 1 - SHIP.drag * dt);
  ship.vy *= Math.max(0, 1 - SHIP.drag * dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(60, Math.min(WORLD.width - 60, ship.x));
  ship.y = Math.max(60, Math.min(WORLD.height - 60, ship.y));

  drainFuel(state.fuel, thrusting, dt);
  if (state.fuel.value <= 0 && state.fuel.stranded > STRANDED_LIMIT && !state.scan.planet) {
    state.mode = 'failed';
    state.failReason = 'fuel';
    audio.thud();
    return;
  }

  // Scan request.
  if (input.scanPressed) {
    input.scanPressed = false;
    const near = nearestPlanetInRange(state);
    if (near && startScan(state.scan, ship, near)) {
      logLine(state, `Scanning ${near.name}…`, 'info');
      audio.blip(660, 0.08);
    }
  }
  const scanResult = updateScan(state.scan, ship, dt);
  if (scanResult === 'cancelled') {
    logLine(state, 'Scan interrupted — out of range', 'warn');
  } else if (scanResult !== 'idle' && scanResult !== 'running') {
    chartPlanet(state, scanResult, fx, audio);
  }

  // Asteroid impacts.
  state.invulnerable = Math.max(0, state.invulnerable - dt);
  if (state.invulnerable <= 0) {
    for (const rock of state.world.asteroids.rocks) {
      const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
      if (d < rock.radius + SHIP.radius) {
        state.hull = Math.max(0, state.hull - HULL.asteroidHit);
        state.invulnerable = 1.0;
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(push) * 180;
        ship.vy += Math.sin(push) * 180;
        fx.hit();
        fx.burst(ship.x, ship.y, '#fb7185', 16);
        logLine(state, 'Asteroid hit — hull ' + Math.round(state.hull) + '%', 'warn');
        audio.thud();
        state.score = liveScore(state);
        if (state.hull <= 0) {
          state.mode = 'failed';
          state.failReason = 'hull';
          return;
        }
        break;
      }
    }
  }

  // Docking: automatic once the stockpile is full and every world is charted.
  if (canDock(state)) {
    const st = state.world.station;
    const d = Math.hypot(ship.x - st.x, ship.y - st.y);
    if (d < st.radius + SCAN.dockRange) {
      state.mode = 'complete';
      const timeBonus = Math.max(0, Math.round(900 - state.elapsed));
      state.score = liveScore(state) + timeBonus;
      logLine(state, 'ALL WORLDS CHARTED — docked home', 'gain');
      audio.fanfare();
      return;
    }
  }

  state.score = liveScore(state);
}

export function resetState(state) {
  const fresh = makeState(state.seed);
  Object.assign(state, fresh);
}
