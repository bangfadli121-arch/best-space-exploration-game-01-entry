// world.js — one job: game state and mechanics. Fly, scan, mine, warp,
// fuel/hull, asteroids, supply caches, discovery log, win and game over.
// Pure logic: no drawing here (rendering lives in planet/ship/hud).
import { W, H, WORLDS, TUNE, SHIP_HOME, LOG_FLAVOUR, HERO } from './config.js';
import { makeRng } from './rng.js';

export function worldById(id) {
  return WORLDS.find((w) => w.id === id);
}

export function createState(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    phase: 'title', // title | play | win | over
    time: 0,
    score: 0,
    he3: 0,
    ti: 0,
    credits: 0,
    fuel: TUNE.startFuel,
    hull: TUNE.startHull,
    charted: 0,
    view: 'korvath',
    ship: { x: SHIP_HOME.x, y: SHIP_HOME.y, vx: 0, vy: 0, angle: -2.9 },
    scan: null, // {target, pct}
    mine: null, // {target, pct}
    warp: null, // {to, t}
    log: [{ text: 'SSV LUMEN launched from Haven Ring', gain: '' }],
    mission: WORLDS.map((w) => ({
      id: w.id,
      name: w.name,
      status: w.id === 'haven' ? 'locked' : 'todo',
      reward: w.id === 'haven' ? 'locked' : `+${w.he3} He-3 · +${w.ti} Ti`,
    })),
    asteroids: spawnAsteroids(rng),
    caches: [
      { x: 1050, y: 180, taken: false },
      { x: 240, y: 420, taken: false },
      { x: 1150, y: 60, taken: false },
    ],
    floaters: [], // {x, y, text, t}
    banner: 'SURVEY THE SECTOR — CHART 6 WORLDS',
    flash: 0, // red damage flash 0..1
    frozen: false, // screenshot mode: no time advance
    winTally: null,
    rng,
  };
}

function spawnAsteroids(rng) {
  return [0, 1, 2].map(() => ({
    x: 150 + rng() * (W - 300),
    y: 60 + rng() * (H - 140),
    vx: (rng() - 0.5) * 26,
    vy: (rng() - 0.5) * 18,
    r: 7 + rng() * 8,
    rot: rng() * Math.PI * 2,
  }));
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function addLog(state, text, gain = '') {
  state.log.push({ text, gain });
  if (state.log.length > 6) state.log.shift();
}

function chartWorld(state, id) {
  const w = worldById(id);
  const m = state.mission.find((mm) => mm.id === id);
  m.status = 'done';
  state.charted += 1;
  state.he3 = Math.min(TUNE.maxHe3, state.he3 + w.he3);
  state.ti = Math.min(TUNE.maxTi, state.ti + w.ti);
  state.credits += w.credits;
  state.score += w.score;
  state.fuel = Math.min(100, state.fuel + 15);
  addLog(state, LOG_FLAVOUR[id], `+${w.he3} He-3 · +${w.credits} Credits`);
  if (state.charted === 5) {
    const haven = state.mission.find((mm) => mm.id === 'haven');
    haven.status = 'todo';
    haven.reward = 'dock to win';
    addLog(state, 'HAVEN RING unlocked — dock to complete the sector', '');
  }
}

function nextWarpTarget(state) {
  const uncharted = state.mission.filter((m) => m.status === 'todo' && m.id !== 'haven');
  if (uncharted.length) return uncharted[0].id;
  const haven = state.mission.find((m) => m.id === 'haven');
  if (haven.status === 'todo') return 'haven';
  return 'korvath';
}

// One fixed-step update. input = {thrust, left, right, brake, boost, scan,
// mine, warp, dock} as booleans (edge-triggered actions handled by caller).
export function update(state, dt, input, sfx) {
  if (state.phase !== 'play' || state.frozen) return;
  state.time += dt;
  const s = state.ship;
  // Steering + thrust.
  if (input.left) s.angle -= 3.4 * dt;
  if (input.right) s.angle += 3.4 * dt;
  const boosting = input.boost && state.fuel > 0;
  if (input.thrust && state.fuel > 0) {
    const a = TUNE.thrust * (boosting ? TUNE.boostMult : 1);
    s.vx += Math.cos(s.angle) * a * dt;
    s.vy += Math.sin(s.angle) * a * dt;
    state.fuel = Math.max(0, state.fuel - (boosting ? TUNE.fuelBoost : TUNE.fuelThrust) * dt);
  }
  if (input.brake) {
    s.vx *= Math.max(0, 1 - TUNE.brake * dt);
    s.vy *= Math.max(0, 1 - TUNE.brake * dt);
  }
  s.vx *= Math.max(0, 1 - TUNE.drag * dt);
  s.vy *= Math.max(0, 1 - TUNE.drag * dt);
  const sp = Math.hypot(s.vx, s.vy);
  if (sp > TUNE.maxSpeed) {
    s.vx = (s.vx / sp) * TUNE.maxSpeed;
    s.vy = (s.vy / sp) * TUNE.maxSpeed;
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  // Soft walls.
  if (s.x < 20) { s.x = 20; s.vx = Math.abs(s.vx) * 0.5; }
  if (s.x > W - 20) { s.x = W - 20; s.vx = -Math.abs(s.vx) * 0.5; }
  if (s.y < 56) { s.y = 56; s.vy = Math.abs(s.vy) * 0.5; }
  if (s.y > H - 30) { s.y = H - 30; s.vy = -Math.abs(s.vy) * 0.5; }
  // The world body is solid: bounce off the disk edge instead of flying
  // through the hero planet. (Scan/mine happen in a ring just outside it.)
  {
    const vc0 = worldById(state.view).view;
    const dx = s.x - vc0.cx;
    const dy = s.y - vc0.cy;
    const d0 = Math.hypot(dx, dy) || 1;
    const minD = vc0.r + 16;
    if (d0 < minD) {
      const nx = dx / d0;
      const ny = dy / d0;
      s.x = vc0.cx + nx * minD;
      s.y = vc0.cy + ny * minD;
      const vn = s.vx * nx + s.vy * ny;
      if (vn < 0) {
        s.vx -= 1.5 * vn * nx;
        s.vy -= 1.5 * vn * ny;
      }
    }
  }
  state.fuel = Math.max(0, state.fuel - TUNE.fuelIdle * dt);

  const viewWorld = worldById(state.view);
  const vc = viewWorld.view;
  const dView = dist(s.x, s.y, vc.cx, vc.cy);

  // Warp sequence.
  if (state.warp) {
    state.warp.t += dt;
    if (state.warp.t >= TUNE.warpTime) {
      const to = state.warp.to;
      state.view = to;
      state.warp = null;
      const wv = worldById(to).view;
      // Arrive just outside the new world's disk, facing it.
      const arriveAngle = -0.4;
      const arriveD = wv.r + 70;
      state.ship.x = wv.cx + Math.cos(arriveAngle) * arriveD;
      state.ship.y = wv.cy + Math.sin(arriveAngle) * arriveD;
      state.ship.vx = 0;
      state.ship.vy = 0;
      state.ship.angle = Math.atan2(wv.cy - state.ship.y, wv.cx - state.ship.x);
      state.banner = `ARRIVED — ${worldById(to).name}`;
      if (sfx) sfx.arrive();
    }
    return;
  }

  // Scan: E near an uncharted world in the current view. The scan ring sits
  // just outside the disk edge (the ship can never enter the disk itself).
  if (input.scan && !state.scan && !state.mine) {
    const m = state.mission.find((mm) => mm.id === state.view);
    if (m && m.status === 'todo' && dView < vc.r + TUNE.scanReach) {
      state.scan = { target: state.view, pct: 0, active: true };
      state.banner = `SCANNING ${viewWorld.name}`;
      if (sfx) sfx.scanStart();
    }
  }
  if (state.scan) {
    if (dView > vc.r + TUNE.scanReach + 80) {
      state.banner = 'SCAN PAUSED — RETURN TO RANGE';
    } else {
      state.scan.pct += (dt / TUNE.scanTime) * 100;
      if (state.scan.pct >= 100) {
        const id = state.scan.target;
        state.scan = null;
        chartWorld(state, id);
        state.banner = `${viewWorld.name} CHARTED`;
        if (sfx) sfx.chart();
      }
    }
  }

  // Mine: F near a charted world.
  if (input.mine && !state.mine && !state.scan) {
    const m = state.mission.find((mm) => mm.id === state.view);
    if (m && m.status === 'done' && dView < vc.r + TUNE.mineReach && state.view !== 'haven') {
      state.mine = { target: state.view, pct: 0 };
      state.banner = 'MINING HE-3 VEIN — YIELD 6/CYCLE';
    }
  }
  if (state.mine) {
    if (dView > vc.r + TUNE.mineReach + 80) {
      state.mine = null;
      state.banner = 'MINING STOPPED — OUT OF RANGE';
    } else {
      state.mine.pct += (dt / TUNE.mineTime) * 100;
      if (state.mine.pct >= 100) {
        state.mine.pct = 0;
        state.he3 = Math.min(TUNE.maxHe3, state.he3 + TUNE.mineHe3);
        state.hull = Math.max(0, state.hull - TUNE.mineHull);
        state.score += 5;
        state.floaters.push({ x: s.x + 30, y: s.y - 30, text: `+${TUNE.mineHe3} HE-3`, t: 0 });
        if (sfx) sfx.mine();
      }
    }
  }

  // Warp: J to the next uncharted world (or Haven when unlocked).
  if (input.warp && state.fuel >= TUNE.fuelWarp) {
    const to = nextWarpTarget(state);
    if (to !== state.view) {
      state.warp = { to, t: 0 };
      state.fuel -= TUNE.fuelWarp;
      state.scan = null;
      state.mine = null;
      state.banner = `WARPING TO ${worldById(to).name} — ETA 2 SEC`;
      if (sfx) sfx.warp();
    }
  }

  // Dock: E near Haven when unlocked wins the game.
  if (input.scan && state.view === 'haven') {
    const haven = state.mission.find((mm) => mm.id === 'haven');
    if (haven.status === 'todo' && dView < 220) {
      state.phase = 'win';
      state.winTally = {
        base: state.score,
        bonus: TUNE.winBonus,
        fuelBonus: Math.round(state.fuel * 2),
      };
      state.score += TUNE.winBonus + Math.round(state.fuel * 2);
      state.mission.find((mm) => mm.id === 'haven').status = 'done';
      state.charted = 6;
      addLog(state, LOG_FLAVOUR.haven, '');
      if (sfx) sfx.win();
      return;
    }
  }

  // Asteroids drift + collide.
  for (const a of state.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += dt * 0.4;
    if (a.x < -20) a.x = W + 20;
    if (a.x > W + 20) a.x = -20;
    if (a.y < 40) a.y = H - 20;
    if (a.y > H + 20) a.y = 40;
    if (dist(s.x, s.y, a.x, a.y) < a.r + 13) {
      state.hull = Math.max(0, state.hull - TUNE.asteroidHits);
      state.flash = 1;
      s.vx = (s.x - a.x) * 4;
      s.vy = (s.y - a.y) * 4;
      a.vx = -a.vx;
      a.vy = -a.vy;
      addLog(state, 'Hull hit — asteroid impact', `-${TUNE.asteroidHits} hull`);
      if (sfx) sfx.hit();
    }
  }
  state.flash = Math.max(0, state.flash - dt * 2);

  // Supply caches.
  for (const c of state.caches) {
    if (!c.taken && dist(s.x, s.y, c.x, c.y) < 26) {
      c.taken = true;
      state.fuel = Math.min(100, state.fuel + TUNE.cacheFuel);
      state.score += TUNE.cacheScore;
      addLog(state, 'Supply cache recovered', `+${TUNE.cacheFuel} fuel · +${TUNE.cacheScore} score`);
      state.floaters.push({ x: c.x, y: c.y - 20, text: `+${TUNE.cacheFuel} FUEL`, t: 0 });
      if (sfx) sfx.cache();
    }
  }

  // Floaters fade.
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < 1.4);

  // Default banner when nothing is active.
  if (!state.scan && !state.mine && !state.warp) {
    if (state.fuel <= 0) state.banner = 'FUEL EMPTY — FIND A SUPPLY CACHE';
    else if (state.fuel < 20) state.banner = 'LOW FUEL — FIND A SUPPLY CACHE';
    else state.banner = 'SURVEY THE SECTOR — CHART 6 WORLDS';
  }

  if (state.hull <= 0) {
    state.phase = 'over';
    if (sfx) sfx.over();
  }
}

// View centre for the current scene (hero planet / world / station).
export function viewCentre(state) {
  return worldById(state.view).view;
}

export function heroWorld(state) {
  return worldById(state.view);
}
