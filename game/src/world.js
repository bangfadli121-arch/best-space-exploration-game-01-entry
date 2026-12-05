// World rules: pure game state, no rendering. Ship physics, scanning, mining,
// warp, black-hole pull, caches, station trade and the win/fail conditions.
// step(dt, input, audio) advances one frame; every event is also written to the log.
import { SHIP, ECONOMY, WORLDS, STATION, BLACKHOLE, CACHES, ASTEROID_COUNT, TARGET_HE3, TARGET_TI, UPGRADES, SHIP_NAME, WORLD_COUNT } from './config.js';
import { makeRng, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export function createWorld(seed) {
  const rng = makeRng(seed || 1);
  const state = {
    seed: seed || 1, screen: SCREEN_TITLE, time: 0,
    ship: { x: 46, z: 60, heading: -0.6, vx: 0, vz: 0, speed: 0, fuel: 100, fuelMax: 100, hull: 100 },
    he3: 0, ti: 0, credits: 40, data: 0, score: 0,
    worlds: WORLDS.map((w) => ({ ...w, charted: false, scanP: 0, scanned: false })),
    asteroids: [], caches: CACHES.map((c) => ({ ...c, taken: false })),
    upgrades: { engine: false, tank: false, radar: false, laser: false },
    scanTarget: null, mineTarget: null, scanActive: false, mineActive: false,
    nearStation: false, dockOpen: false, warpCooldown: 0, shake: 0, invuln: 0,
    boosting: false, message: '', messageT: 0, log: [], flash: '',
    chartedCount: 0, mined: 0, warps: 0,
    // meteor shower: fast rocks streaking across the ship's path (own RNG so
    // the shower stays deterministic per seed); danger is the HUD warning
    // level the renderer shows before a hazard actually hits.
    meteors: [], meteorTimer: 3, meteorRng: makeRng((seed || 1) * 31 + 7),
    danger: { level: 'none', text: '' },
  };
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    let x = 0, z = 0, ok = false;
    while (!ok) {
      x = range(rng, -380, 380); z = range(rng, -380, 380);
      ok = Math.hypot(x, z) > 60 && !WORLDS.some((w) => Math.hypot(x - w.x, z - w.z) < w.size + 26)
        && Math.hypot(x - BLACKHOLE.x, z - BLACKHOLE.z) > 60;
    }
    state.asteroids.push({ x, z, r: range(rng, 3, 7), rich: rng() < 0.3, hp: 1, spin: range(rng, -0.6, 0.6), seed: rng() });
  }
  return state;
}

export function addLog(state, text) {
  state.log.unshift({ t: state.time, text });
  if (state.log.length > 7) state.log.pop();
}

export function say(state, text, dur) {
  state.message = text; state.messageT = dur || 3;
}

export function nearestWorld(state) {
  let best = null, bd = Infinity;
  for (const w of state.worlds) {
    const d = Math.hypot(state.ship.x - w.x, state.ship.z - w.z) - w.size;
    if (d < bd) { bd = d; best = w; }
  }
  return { world: best, dist: bd };
}

export function nearestAsteroid(state) {
  let best = null, bd = Infinity;
  for (const a of state.asteroids) {
    if (a.hp <= 0) continue;
    const d = Math.hypot(state.ship.x - a.x, state.ship.z - a.z);
    if (d < bd) { bd = d; best = a; }
  }
  return { rock: best, dist: bd };
}

function thrustPower(state) { return state.upgrades.engine ? 1.35 : 1; }
function scanRange(state) { return ECONOMY.scanRange + (state.upgrades.radar ? 60 : 0); }
function mineRate(state) { return state.upgrades.laser ? 2 : 1; }

export function tryWarp(state, audio) {
  if (state.warpCooldown > 0 || state.ship.fuel < ECONOMY.warpFuel || state.screen !== SCREEN_PLAY) return false;
  const target = state.worlds.find((w) => !w.charted);
  if (!target) return false;
  const a = Math.atan2(-(target.z - state.ship.z), target.x - state.ship.x);
  state.ship.x = target.x - Math.cos(a) * (target.size + 70);
  state.ship.z = target.z + Math.sin(a) * (target.size + 70);
  state.ship.heading = Math.atan2(-(target.z - state.ship.z), target.x - state.ship.x);
  state.ship.vx = 0; state.ship.vz = 0;
  state.ship.fuel -= ECONOMY.warpFuel;
  state.warpCooldown = 6; state.warps += 1;
  state.flash = 'warp';
  addLog(state, `Warp jump to ${target.name} sector (-${ECONOMY.warpFuel} fuel)`);
  say(state, `WARP JUMP — ${target.name} sector`, 2.5);
  if (audio) audio.warp();
  return true;
}

export function tryDock(state, audio) {
  const d = Math.hypot(state.ship.x - STATION.x, state.ship.z - STATION.z);
  if (d > ECONOMY.dockRange) return false;
  state.dockOpen = !state.dockOpen;
  if (state.dockOpen && audio) audio.dock();
  return true;
}

export function sellData(state, audio) {
  if (state.data <= 0) return false;
  const gain = state.data * ECONOMY.dataValue;
  state.credits += gain;
  addLog(state, `Sold ${state.data} survey data for ${gain} credits`);
  state.data = 0;
  if (audio) audio.chime();
  return true;
}

export function buyUpgrade(state, id, audio) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up || state.upgrades[id] || state.credits < up.cost) return false;
  state.credits -= up.cost; state.upgrades[id] = true;
  if (id === 'tank') { state.ship.fuelMax = 140; state.ship.fuel = Math.min(state.ship.fuel + 40, 140); }
  addLog(state, `Installed ${up.name} (-${up.cost} cr)`);
  say(state, `${up.name} INSTALLED`, 2.5);
  if (audio) audio.chime();
  return true;
}

export function resetWorld(state) {
  const fresh = createWorld(state.seed);
  Object.keys(fresh).forEach((k) => { state[k] = fresh[k]; });
  state.screen = SCREEN_PLAY;
  addLog(state, `${SHIP_NAME} launched from Haven Ring`);
  addLog(state, 'Orders: chart 6 worlds, gather He-3 120 + Ti 60, dock home');
}

export function damageHull(state, amount, cause, audio, bypassInvuln) {
  if (state.screen !== SCREEN_PLAY) return;
  if (state.invuln > 0 && !bypassInvuln) return;
  state.ship.hull = Math.max(0, state.ship.hull - amount);
  state.shake = Math.min(1, state.shake + 0.5);
  if (!bypassInvuln) state.invuln = 0.8;
  if (audio) audio.hit();
  say(state, `HULL HIT — ${cause} (-${amount})`, 2);
  if (state.ship.hull <= 0) {
    state.screen = SCREEN_OVER;
    addLog(state, 'Hull breached — SSV Lumen lost');
    if (audio) audio.fail();
  }
}

// Meteor shower: spawn n fast rocks on a ring around the ship, aimed at
// points near its path so they streak across the screen (not homing in).
export function spawnMeteorShower(state, n) {
  const rng = state.meteorRng;
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const r = 170 + rng() * 60;
    const x = state.ship.x + Math.cos(a) * r, z = state.ship.z + Math.sin(a) * r;
    const tx = state.ship.x + (rng() - 0.5) * 90, tz = state.ship.z + (rng() - 0.5) * 90;
    const d = Math.hypot(tx - x, tz - z) || 1;
    const sp = 55 + rng() * 30;
    state.meteors.push({ x, z, vx: (tx - x) / d * sp, vz: (tz - z) / d * sp, r: 2.5 + rng() * 1.5, life: 6 + rng() * 2 });
  }
}

// One fixed step. Returns nothing; the renderer reads state directly.
export function stepWorld(state, dt, input, audio) {
  if (state.screen !== SCREEN_PLAY) return;
  dt = Math.min(dt, 0.05);
  state.time += dt;
  if (state.messageT > 0) state.messageT -= dt;
  if (state.invuln > 0) state.invuln -= dt;
  if (state.warpCooldown > 0) state.warpCooldown -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.4);
  const s = state.ship;

  // --- steering & thrust (deterministic order: turn, thrust, drag, integrate)
  s.heading += input.turn * SHIP.turn * dt;
  const boosting = input.boost && s.fuel > 0 && input.thrust > 0;
  state.boosting = boosting;
  const acc = (boosting ? SHIP.boostAccel : SHIP.accel) * thrustPower(state);
  const fx = Math.cos(s.heading), fz = -Math.sin(s.heading);
  if (input.thrust !== 0 && s.fuel > 0) {
    s.vx += fx * acc * input.thrust * dt;
    s.vz += fz * acc * input.thrust * dt;
    s.fuel = Math.max(0, s.fuel - (boosting ? ECONOMY.boostFuel : ECONOMY.thrustFuel) * dt * Math.abs(input.thrust));
    if (boosting) state.shake = Math.min(1, state.shake + dt * 0.35);
  }
  // mouse thrust: steer toward the cursor point on the plane
  if (input.mouseThrust && input.mouseWorld) {
    const want = Math.atan2(-(input.mouseWorld.z - s.z), input.mouseWorld.x - s.x);
    let dh = want - s.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    s.heading += Math.max(-SHIP.turn * dt, Math.min(SHIP.turn * dt, dh));
    s.vx += fx * acc * dt; s.vz += fz * acc * dt;
    s.fuel = Math.max(0, s.fuel - ECONOMY.thrustFuel * dt);
  }
  const drag = Math.exp(-SHIP.drag * dt);
  s.vx *= drag; s.vz *= drag;
  const cap = boosting ? SHIP.boostSpeed : SHIP.maxSpeed;
  const sp = Math.hypot(s.vx, s.vz);
  if (sp > cap) { s.vx *= cap / sp; s.vz *= cap / sp; }
  s.x += s.vx * dt; s.z += s.vz * dt;
  s.speed = Math.hypot(s.vx, s.vz);
  // soft boundary
  const rr = Math.hypot(s.x, s.z);
  if (rr > 460) { s.x *= 460 / rr; s.z *= 460 / rr; s.vx *= -0.2; s.vz *= -0.2; say(state, 'EDGE OF CHARTED SPACE — turn back', 2); }

  // --- black hole pull (telegraphed hazard)
  const bhD = Math.hypot(s.x - BLACKHOLE.x, s.z - BLACKHOLE.z);
  if (bhD < BLACKHOLE.pullRadius) {
    const pull = BLACKHOLE.pull * (1 - bhD / BLACKHOLE.pullRadius);
    s.vx += ((BLACKHOLE.x - s.x) / bhD) * pull * dt;
    s.vz += ((BLACKHOLE.z - s.z) / bhD) * pull * dt;
    if (bhD < BLACKHOLE.radius + 26) say(state, 'WARNING — GRAVITY WELL: THE MAW', 1.2);
    if (bhD < BLACKHOLE.radius + 8) damageHull(state, 12 * dt * 10, 'THE MAW', audio, true);
  }

  // --- meteor shower: spawn on a timer, streak, collide like asteroids
  state.meteorTimer -= dt;
  if (state.meteorTimer <= 0) {
    state.meteorTimer = 6 + state.meteorRng() * 4;
    spawnMeteorShower(state, 2 + Math.floor(state.meteorRng() * 2));
  }
  for (const m of state.meteors) {
    if (m.life <= 0) continue;
    m.x += m.vx * dt; m.z += m.vz * dt; m.life -= dt;
    const d = Math.hypot(s.x - m.x, s.z - m.z);
    if (d < m.r + SHIP.radius) {
      damageHull(state, 8, 'meteor strike', audio);
      const nx = (s.x - m.x) / (d || 1), nz = (s.z - m.z) / (d || 1);
      s.vx = nx * 30; s.vz = nz * 30;
      m.life = 0;
    }
  }
  state.meteors = state.meteors.filter((m) => m.life > 0);

  // --- hazard warning (HUD pill): yellow while approaching danger, red when
  // it is about to hit — always BEFORE the pull / impact, cleared on retreat
  {
    let nm = Infinity;
    for (const m of state.meteors) { const d = Math.hypot(s.x - m.x, s.z - m.z); if (d < nm) nm = d; }
    if (bhD < BLACKHOLE.radius + 26) state.danger = { level: 'danger', text: 'DANGER — GRAVITY WELL: THE MAW' };
    else if (nm < 40) state.danger = { level: 'danger', text: 'DANGER — METEOR IMPACT IMMINENT' };
    else if (bhD < BLACKHOLE.pullRadius) state.danger = { level: 'caution', text: 'WARNING — GRAVITY WELL: THE MAW' };
    else if (nm < 90) state.danger = { level: 'caution', text: 'WARNING — METEOR SHOWER INBOUND' };
    else state.danger = { level: 'none', text: '' };
  }

  // --- asteroids: spin, collide, mine
  for (const a of state.asteroids) {
    if (a.hp <= 0) continue;
    a.spin += dt * 0.1;
    const d = Math.hypot(s.x - a.x, s.z - a.z);
    if (d < a.r + SHIP.radius) {
      damageHull(state, 6, 'asteroid impact', audio);
      const nx = (s.x - a.x) / (d || 1), nz = (s.z - a.z) / (d || 1);
      s.vx = nx * 26; s.vz = nz * 26;
      s.x = a.x + nx * (a.r + SHIP.radius + 1); s.z = a.z + nz * (a.r + SHIP.radius + 1);
    }
  }

  // --- scanning: hold near an uncharted world
  const nw = nearestWorld(state);
  state.scanTarget = nw.dist < scanRange(state) && !nw.world.charted ? nw.world : null;
  state.scanActive = false;
  if (state.scanTarget && input.scan && s.fuel > 0) {
    state.scanActive = true;
    state.scanTarget.scanP += dt / ECONOMY.scanSeconds;
    s.fuel = Math.max(0, s.fuel - ECONOMY.scanFuel * dt);
    if (audio && Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) audio.sonar(state.scanTarget.scanP);
    if (state.scanTarget.scanP >= 1) {
      const w = state.scanTarget;
      w.charted = true; w.scanned = true; w.scanP = 1;
      state.chartedCount += 1;
      state.he3 += w.he3; state.ti += w.ti; state.data += 1;
      state.score += ECONOMY.chartScore;
      addLog(state, `${w.name} CHARTED — ${w.kind} (+${w.he3} He-3, +${w.ti} Ti)`);
      addLog(state, `Discovery: ${w.find}`);
      say(state, `${w.name} CHARTED — ${w.find}`, 4);
      if (audio) audio.chime();
    }
  }

  // --- mining: hold the laser on a nearby asteroid
  const na = nearestAsteroid(state);
  state.mineTarget = na.dist < ECONOMY.mineRange ? na.rock : null;
  state.mineActive = false;
  if (state.mineTarget && input.mine) {
    state.mineActive = true;
    const rate = mineRate(state);
    const gain3 = ECONOMY.mineHe3PerSec * rate * dt;
    const gainTi = ECONOMY.mineTiPerSec * rate * dt * (state.mineTarget.rich ? 1.6 : 1);
    state.he3 += gain3; state.ti += gainTi; state.mined += gain3 + gainTi;
    state.mineTarget.hp -= dt * 0.55 * rate;
    if (audio && Math.floor(state.time * 6) !== Math.floor((state.time - dt) * 6)) audio.laser();
    if (state.mineTarget.hp <= 0) {
      state.score += 60;
      addLog(state, `Asteroid depleted (+${state.mineTarget.rich ? 'rich ' : ''}ore, +60 score)`);
      say(state, 'ASTEROID DEPLETED', 2);
      if (audio) audio.chime();
    }
  }

  // --- supply caches refuel
  for (const c of state.caches) {
    if (c.taken) continue;
    if (Math.hypot(s.x - c.x, s.z - c.z) < 16) {
      c.taken = true;
      s.fuel = Math.min(s.fuelMax, s.fuel + ECONOMY.cacheFuel);
      state.score += ECONOMY.cacheScore;
      addLog(state, `Supply cache recovered (+${ECONOMY.cacheFuel} fuel, +${ECONOMY.cacheScore} score)`);
      say(state, `SUPPLY CACHE +${ECONOMY.cacheFuel} FUEL`, 2.5);
      if (audio) audio.chime();
    }
  }

  // --- station proximity + win check
  const stD = Math.hypot(s.x - STATION.x, s.z - STATION.z);
  state.nearStation = stD < ECONOMY.dockRange;
  if (state.dockOpen && !state.nearStation) state.dockOpen = false;
  if (state.nearStation && input.dockQueued) { tryDock(state, audio); input.dockQueued = false; }
  if (input.warpQueued) { tryWarp(state, audio); input.warpQueued = false; }
  if (state.nearStation && state.chartedCount >= WORLD_COUNT && state.he3 >= TARGET_HE3 && state.ti >= TARGET_TI && !state.dockOpen) {
    state.screen = SCREEN_WIN;
    state.score += 500;
    addLog(state, `Docked at Haven Ring — survey complete! Final score ${Math.floor(state.score)}`);
    if (audio) audio.dock();
  }

  if (audio) audio.setEngine(Math.min(1, s.speed / SHIP.boostSpeed), boosting);
}
