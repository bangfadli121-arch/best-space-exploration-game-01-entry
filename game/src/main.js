// STARLIGHT DRIFT — entry point and game loop.
// Owns the game state, the mode machine (title / play / win / lose / paused),
// scanning, collisions, docking, the discovery log and the win/lose checks.
// Rendering lives in render.js, the HUD in hud.js, physics in ship.js.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, MISSION, SCAN_SECONDS, STATION_DOCK_RANGE, SCAN_RANGE, HULL_MAX, FUEL_MAX, HULL_ASTEROID_HIT, HULL_STATION_REPAIR, FUEL_STATION_RATE, FUEL_SCAN_BONUS } from './config.js';
import { buildWorld, planetById } from './world.js';
import { createShip, stepShip, drawShip } from './ship.js';
import { createInput, consumeEdge, consumeClick } from './input.js';
import { SoundBank } from './audio.js';
import { drawScene, createCamera, followCamera } from './render.js';
import { drawHud, drawTitle, drawWin, drawLose, drawPaused } from './hud.js';
import { applyShot } from './shots.js';
import { clamp, distance } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function newGame() {
  const world = buildWorld();
  return {
    mode: 'title',
    world,
    ship: createShip(world.station.x + 90, world.station.y - 40),
    camera: createCamera(),
    particles: [],
    log: [],
    resources: { he3: 0, ti: 0, credits: 0 },
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    score: 0,
    time: 0,
    discoveries: 0,
    navTarget: null,
    waypoint: null,
    scan: null,
    nearestPlanet: null,
    nearStation: false,
    shake: 0,
    muted: false,
    worldsCharted() {
      return this.world.planets.filter((p) => p.charted).length;
    },
    missionReady() {
      return this.worldsCharted() >= MISSION.worldsNeeded
        && this.resources.he3 >= MISSION.he3Needed
        && this.resources.ti >= MISSION.tiNeeded;
    },
  };
}

const game = newGame();
const input = createInput(canvas);
const sounds = new SoundBank();
window.__STARLIGHT__ = game;

function addLog(text, kind = 'info') {
  game.log.push({ text, kind });
  if (game.log.length > 40) game.log.shift();
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.7 + Math.random() * 0.5, maxLife: 1.2,
      size: 1.5 + Math.random() * 2.5,
      color,
    });
  }
}

function chartPlanet(planet) {
  planet.charted = true;
  planet.scanProgress = 0;
  game.resources.he3 += planet.yield.he3;
  game.resources.ti += planet.yield.ti;
  game.resources.credits += planet.yield.credits;
  game.fuel = clamp(game.fuel + FUEL_SCAN_BONUS, 0, FUEL_MAX);
  game.score += 100 + planet.yield.credits;
  game.discoveries += 1;
  addLog(`${planet.name} charted — ${planet.blurb}`, 'discovery');
  addLog(`+${planet.yield.he3} He-3 · +${planet.yield.ti} Ti · +${planet.yield.credits} Cr`, 'good');
  burst(planet.x, planet.y, 'rgba(255, 209, 102, A)', 26, 120);
  burst(game.ship.x, game.ship.y, 'rgba(87, 230, 255, A)', 14, 80);
  sounds.discovery();
}

function startScan(planet) {
  game.scan = { planet, progress: 0 };
  sounds.blip();
}

function nearestPlanetToShip() {
  let best = null;
  let bestD = Infinity;
  for (const planet of game.world.planets) {
    const d = distance(game.ship.x, game.ship.y, planet.x, planet.y) - planet.radius;
    if (d < bestD) {
      bestD = d;
      best = planet;
    }
  }
  return bestD < SCAN_RANGE + 40 ? best : null;
}

function hoveredPlanetAt(screenX, screenY) {
  const wx = screenX + game.camera.x;
  const wy = screenY + game.camera.y;
  for (const planet of game.world.planets) {
    if (distance(wx, wy, planet.x, planet.y) < planet.radius + 18) return planet;
  }
  return null;
}

function handleClick(click) {
  if (!click) return;
  sounds.ensure();
  if (game.mode === 'title') {
    game.mode = 'play';
    addLog('LUMEN away — chart the Kestrel sector', 'good');
    addLog('VESKAR 420 km — rust deserts, rich Ti', 'info');
    return;
  }
  if (game.mode !== 'play') return;
  const planet = hoveredPlanetAt(click.x, click.y);
  if (planet) {
    game.navTarget = planet;
    game.waypoint = null;
    sounds.blip();
    if (!planet.charted && distance(game.ship.x, game.ship.y, planet.x, planet.y) < planet.radius + SCAN_RANGE) {
      startScan(planet);
    }
    return;
  }
  const station = game.world.station;
  if (distance(click.x + game.camera.x, click.y + game.camera.y, station.x, station.y) < station.radius + 30) {
    game.navTarget = station;
    game.waypoint = null;
    sounds.blip();
    return;
  }
  game.waypoint = { x: click.x + game.camera.x, y: click.y + game.camera.y };
  game.navTarget = null;
}

function stepPlay(dt, edges) {
  game.time += dt;
  const ship = game.ship;

  game.fuel = stepShip(ship, input, game.fuel, dt);
  if (ship.thrusting) sounds.startThrustHum();
  else sounds.stopThrustHum();

  // Asteroids drift and spin.
  for (const ast of game.world.asteroids) {
    ast.x += ast.vx * dt;
    ast.y += ast.vy * dt;
    ast.rot += ast.rotSpeed * dt;
    ast.hitCooldown = Math.max(0, ast.hitCooldown - dt);
    if (ast.x < 20 || ast.x > WORLD_W - 20) ast.vx *= -1;
    if (ast.y < 20 || ast.y > WORLD_H - 20) ast.vy *= -1;
    if (ast.hitCooldown <= 0 && distance(ship.x, ship.y, ast.x, ast.y) < ast.radius + 12) {
      ast.hitCooldown = 0.9;
      game.hull = Math.max(0, game.hull - HULL_ASTEROID_HIT);
      ship.shieldFlash = 1;
      game.shake = 9;
      const a = Math.atan2(ship.y - ast.y, ship.x - ast.x);
      ship.vx = Math.cos(a) * 190;
      ship.vy = Math.sin(a) * 190;
      burst(ship.x, ship.y, 'rgba(255, 107, 107, A)', 18, 140);
      sounds.thud();
      addLog('Asteroid strike! Hull -7', 'warn');
      if (game.hull <= 0) {
        game.mode = 'lose';
        sounds.stopThrustHum();
        burst(ship.x, ship.y, 'rgba(255, 209, 102, A)', 40, 220);
      }
    }
  }

  // Docking: refuel + repair near Haven Ring.
  const station = game.world.station;
  game.nearStation = distance(ship.x, ship.y, station.x, station.y) < STATION_DOCK_RANGE;
  if (game.nearStation) {
    game.fuel = clamp(game.fuel + FUEL_STATION_RATE * dt, 0, FUEL_MAX);
    game.hull = clamp(game.hull + HULL_STATION_REPAIR * dt, 0, HULL_MAX);
    if (game.missionReady() && game.mode === 'play') {
      game.mode = 'win';
      game.score += Math.max(0, Math.round(600 - game.time));
      sounds.stopThrustHum();
      sounds.win();
      addLog('Charts delivered. Mission complete!', 'discovery');
    }
  }

  // Scanning.
  game.nearestPlanet = nearestPlanetToShip();
  if (edges.scan && !game.scan && game.nearestPlanet && !game.nearestPlanet.charted) {
    const d = distance(ship.x, ship.y, game.nearestPlanet.x, game.nearestPlanet.y);
    if (d < game.nearestPlanet.radius + SCAN_RANGE) startScan(game.nearestPlanet);
  }
  if (game.scan) {
    const planet = game.scan.planet;
    const d = distance(ship.x, ship.y, planet.x, planet.y);
    if (d > planet.radius + SCAN_RANGE + 60) {
      game.scan = null;
      addLog(`Scan of ${planet.name} interrupted — flew out of range`, 'warn');
    } else {
      game.scan.progress += dt / SCAN_SECONDS;
      if (Math.random() < dt * 6) sounds.scanTick();
      if (game.scan.progress >= 1) {
        chartPlanet(planet);
        game.scan = null;
      }
    }
  }

  // Particles.
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  game.shake = Math.max(0, game.shake - dt * 22);

  // Thrust exhaust puffs.
  if (ship.thrusting && Math.random() < dt * 40) {
    const back = ship.angle + Math.PI;
    game.particles.push({
      x: ship.x + Math.cos(back) * 12, y: ship.y + Math.sin(back) * 12,
      vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
      vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
      life: 0.4, maxLife: 0.4, size: 2,
      color: 'rgba(255, 180, 80, A)',
    });
  }

  followCamera(game.camera, ship.x, ship.y);
}

function frame(now) {
  const dt = Math.min(0.05, (now - frame.last) / 1000 || 0.016);
  frame.last = now;
  if (!game.frozen) game.world.time += dt;

  const edges = consumeEdge(input);
  const click = consumeClick(input);

  if (edges.mute) {
    game.muted = !game.muted;
    sounds.setMuted(game.muted);
    addLog(game.muted ? 'Sound muted' : 'Sound on', 'info');
  }

  if (game.frozen) {
    // Screenshot state: render the composed frame, no simulation.
  } else if (game.mode === 'title') {
    if (edges.confirm || click) handleClick(click ?? { x: VIEW_W / 2, y: VIEW_H / 2 });
    // Slow drift of the title backdrop.
    game.camera.x = 0;
    game.camera.y = 1010;
  } else if (game.mode === 'play') {
    if (edges.pause) {
      game.mode = 'paused';
      sounds.stopThrustHum();
    } else {
      handleClick(click);
      stepPlay(dt, edges);
    }
  } else if (game.mode === 'paused') {
    if (edges.pause || edges.confirm) game.mode = 'play';
  } else if (game.mode === 'win' || game.mode === 'lose') {
    if (edges.restart || click) {
      const fresh = newGame();
      Object.assign(game, fresh);
      game.mode = 'play';
      addLog('LUMEN away — chart the Kestrel sector', 'good');
    }
  }

  // Render.
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  const hovered = game.mode === 'play' ? hoveredPlanetAt(input.mouseX, input.mouseY) : null;
  drawScene(ctx, game, hovered);
  // The ship lives in world space: translate by the camera before drawing it.
  ctx.save();
  ctx.translate(-game.camera.x, -game.camera.y);
  drawShip(ctx, game.ship, game.world.time);
  ctx.restore();
  if (game.mode !== 'title') drawHud(ctx, game, hovered);
  ctx.restore();

  if (game.mode === 'title') drawTitle(ctx, game);
  if (game.mode === 'win') drawWin(ctx, game);
  if (game.mode === 'lose') drawLose(ctx, game);
  if (game.mode === 'paused') drawPaused(ctx);

  requestAnimationFrame(frame);
}
frame.last = 0;

// Screenshot states: ?shot=start|play|discover|end — composed frozen frames.
// A shot frame renders once and keeps rendering the same frame (the loop
// still runs for particles/time, but positions are fixed by the snapshot).
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(game, shot);
  // Freeze the clock so the frame is identical on every capture.
  game.world.time = 3.2;
  game.frozen = true;
}

canvas.width = VIEW_W;
canvas.height = VIEW_H;
requestAnimationFrame(frame);
