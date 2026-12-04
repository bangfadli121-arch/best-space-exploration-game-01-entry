// Deterministic screenshot presets. Every shot is a real gameplay state:
// the ship, a detailed planet, resource numbers, the discovery log and the
// sector map are all in frame, and the stockpile visibly grows from shot to
// shot (46 → 96 → 150 He-3). The cover is the richest frame, not the title.
import { logLine } from './game/state.js';
import { mulberry32 } from './rng.js';

function chart(state, id) {
  const p = state.world.planets.find((q) => q.id === id);
  if (!p || p.charted) return;
  p.charted = true;
  state.discoveries += 1;
  state.resources.he3 += p.he3;
  state.resources.ti += p.ti;
  state.resources.credits += p.credits;
  state.score += 150;
}

function seedTrail(shipFx, ship, n = 26) {
  const rng = mulberry32(4242);
  for (let i = 0; i < n; i++) {
    const back = 24 + i * 4;
    shipFx.trail.push({
      x: ship.x - Math.cos(ship.angle) * back + (rng() - 0.5) * 5,
      y: ship.y - Math.sin(ship.angle) * back + (rng() - 0.5) * 5,
      vx: 0, vy: 0,
      life: 0.5, max: 0.55,
      r: 2 + rng() * 2,
      hot: i % 3 === 0,
    });
  }
}

const SHOTS = {
  // Cover: mid-flight to ringed KORVATH, two worlds charted, course set.
  '1-play-rich': (state, fx) => {
    state.mode = 'playing';
    state.elapsed = 187;
    chart(state, 'veskar');
    chart(state, 'thalassa');
    state.resources.he3 = 46;
    state.resources.ti = 34;
    state.resources.credits = 240;
    state.fuel.value = 64;
    state.hull = 88;
    state.score = 740;
    const korvath = state.world.planets.find((p) => p.id === 'korvath');
    state.course = 'korvath';
    state.ship.x = 2670;
    state.ship.y = 820;
    state.ship.vx = -40;
    state.ship.vy = -18;
    state.ship.angle = Math.atan2(korvath.y - state.ship.y, korvath.x - state.ship.x);
    state.camera.x = 1720;
    state.camera.y = 490;
    seedTrail(fx, state.ship);
    logLine(state, 'THALASSA charted — endless ocean', 'gain');
    logLine(state, '+22 He-3 · +80 Credits', 'gain');
    logLine(state, 'VESKAR charted — rust deserts', 'gain');
    logLine(state, '+12 He-3 · +26 Titanium', 'gain');
    logLine(state, 'Course set: KORVATH — 53 km', 'info');
  },

  // Mid-scan on MYRRH at 70%: pulsing scan ring, asteroids nearby.
  '2-scan': (state, fx) => {
    state.mode = 'playing';
    state.elapsed = 342;
    chart(state, 'veskar');
    chart(state, 'thalassa');
    chart(state, 'korvath');
    state.resources.he3 = 96;
    state.resources.ti = 44;
    state.resources.credits = 430;
    state.fuel.value = 92;
    state.hull = 92;
    state.score = 1290;
    const myrrh = state.world.planets.find((p) => p.id === 'myrrh');
    state.scan.planet = myrrh;
    state.scan.progress = 0.7;
    state.ship.x = 2570;
    state.ship.y = 1560;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = Math.atan2(myrrh.y - state.ship.y, myrrh.x - state.ship.x);
    state.camera.x = 2060;
    state.camera.y = 1280;
    seedTrail(fx, state.ship, 10);
    logLine(state, 'KORVATH charted — helium clouds', 'gain');
    logLine(state, '+48 He-3 · +120 Credits', 'gain');
    logLine(state, 'THALASSA charted — endless ocean', 'gain');
    logLine(state, 'VESKAR charted — rust deserts', 'gain');
    logLine(state, 'MYRRH in range — scanning…', 'info');
  },

  // Endgame: stockpile full, every world charted, docking at Haven Ring.
  '3-dock': (state, fx) => {
    state.mode = 'playing';
    state.elapsed = 492;
    for (const p of state.world.planets) chart(state, p.id);
    state.resources.he3 = 150;
    state.resources.ti = 74;
    state.resources.credits = 590;
    state.fuel.value = 42;
    state.hull = 81;
    state.score = 2400;
    state.ship.x = 830;
    state.ship.y = 940;
    state.ship.vx = -12;
    state.ship.vy = -6;
    state.ship.angle = Math.atan2(state.world.station.y - state.ship.y, state.world.station.x - state.ship.x);
    state.camera.x = 200;
    state.camera.y = 550;
    seedTrail(fx, state.ship, 14);
    logLine(state, 'ALL WORLDS CHARTED — docked home', 'gain');
    logLine(state, 'PALE ECHO charted — humming ice', 'gain');
    logLine(state, '+30 He-3 · +10 Titanium', 'gain');
    logLine(state, 'CINDER charted — lava rivers', 'gain');
    logLine(state, 'MYRRH charted — xenocrystal spores', 'gain');
    logLine(state, 'KORVATH charted — helium clouds', 'gain');
  },

  // Victory: the complete screen over the live sector.
  '4-complete': (state, fx) => {
    state.mode = 'complete';
    state.elapsed = 524;
    for (const p of state.world.planets) chart(state, p.id);
    state.resources.he3 = 150;
    state.resources.ti = 74;
    state.resources.credits = 630;
    state.fuel.value = 42;
    state.hull = 81;
    state.score = 2840;
    state.ship.x = 780;
    state.ship.y = 920;
    state.ship.angle = -0.5;
    state.camera.x = 200;
    state.camera.y = 550;
    logLine(state, 'ALL WORLDS CHARTED — docked home', 'gain');
    logLine(state, 'PALE ECHO charted — humming ice', 'gain');
    logLine(state, 'CINDER charted — lava rivers', 'gain');
    logLine(state, 'MYRRH charted — xenocrystal spores', 'gain');
    logLine(state, 'KORVATH charted — helium clouds', 'gain');
    logLine(state, 'THALASSA charted — endless ocean', 'gain');
  },
};

export function applyShot(state, fx, name) {
  const preset = SHOTS[name];
  if (!preset) return false;
  preset(state, fx);
  return true;
}

export const SHOT_NAMES = Object.keys(SHOTS);
