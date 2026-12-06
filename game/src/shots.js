// shots.js — one job: the four screenshot states from the Opus spec.
// Each preset puts the game in an exact, frozen, deterministic state so the
// screenshots are real renders of the game's own code at a chosen moment.
// Numbers match the spec (cover: 2 charted, Korvath scan 47%, score 742).
import { WORLDS, SHIP_HOME } from './config.js';

function setMission(state, doneIds, activeId) {
  for (const m of state.mission) {
    if (doneIds.includes(m.id)) m.status = 'done';
    else if (m.id === activeId) m.status = 'todo';
    else if (m.id === 'haven') m.status = 'locked';
    else m.status = 'todo';
  }
}

function setLog(state, entries) {
  state.log = entries.map(([text, gain]) => ({ text, gain: gain || '' }));
}

export function applyShot(state, shot) {
  state.frozen = true;
  state.phase = 'play';
  state.asteroids = [
    { x: 700, y: 120, vx: 0, vy: 0, r: 9, rot: 0.4 },
    { x: 800, y: 180, vx: 0, vy: 0, r: 6, rot: 1.2 },
  ];
  state.caches = [];
  if (shot === 'cover') {
    state.view = 'korvath';
    state.time = 252; // T+04:12
    state.score = 742;
    state.he3 = 47;
    state.ti = 31;
    state.credits = 110;
    state.fuel = 68;
    state.hull = 88;
    state.charted = 2;
    setMission(state, ['veskar', 'thalassa'], 'korvath');
    setLog(state, [
      ['THALASSA charted — endless ocean', '+22 He-3 · +80 Credits'],
      ['VESKAR charted — rust deserts', '+12 He-3 · +26 Titanium'],
      ['Course set: KORVATH — 95 km', ''],
    ]);
    state.ship = { x: SHIP_HOME.x, y: SHIP_HOME.y, vx: 0, vy: 0, angle: -2.9 };
    state.scan = { target: 'korvath', pct: 47, active: true };
    state.mine = null;
    state.warp = null;
    state.banner = 'SCANNING KORVATH';
    state.shotMode = 'cover';
  } else if (shot === 'warp') {
    state.view = 'korvath';
    state.time = 380; // T+06:20
    state.score = 890;
    state.he3 = 78;
    state.ti = 35;
    state.credits = 170;
    state.fuel = 56;
    state.hull = 88;
    state.charted = 3;
    setMission(state, ['veskar', 'thalassa', 'korvath'], 'myrrh');
    setLog(state, [
      ['KORVATH charted — storm giant', '+48 He-3 · +60 Credits'],
      ['THALASSA charted — endless ocean', '+22 He-3 · +80 Credits'],
      ['VESKAR charted — rust deserts', '+12 He-3 · +26 Titanium'],
    ]);
    state.ship = { x: 640, y: 350, vx: 0, vy: 0, angle: -Math.PI / 2 };
    state.shipScale = 102 / 58; // 8% of canvas width
    state.scan = null;
    state.mine = null;
    state.warp = { to: 'myrrh', t: 0.8 };
    state.banner = 'WARPING TO MYRRH — ETA 3 SEC';
    state.shotMode = 'warp';
  } else if (shot === 'mine') {
    state.view = 'cinder';
    state.time = 472; // T+07:52
    state.score = 1010;
    state.he3 = 88;
    state.ti = 40;
    state.credits = 195;
    state.fuel = 61;
    state.hull = 82;
    state.charted = 4;
    setMission(state, ['veskar', 'thalassa', 'korvath', 'myrrh'], 'cinder');
    setLog(state, [
      ['MYRRH charted — frozen methane seas', '+18 He-3 · +14 Ti'],
      ['KORVATH charted — storm giant', '+48 He-3 · +60 Credits'],
      ['THALASSA charted — endless ocean', '+22 He-3 · +80 Credits'],
    ]);
    state.ship = { x: 640, y: 290, vx: 0, vy: 0, angle: Math.PI / 2 };
    state.mine = { target: 'cinder', pct: 62 };
    state.scan = null;
    state.warp = null;
    state.banner = 'MINING HE-3 VEIN — YIELD 6/CYCLE';
    state.floaters = [{ x: 640, y: 340, text: '+6 HE-3', t: 0.4 }];
    state.shotMode = 'mine';
  } else if (shot === 'win') {
    state.view = 'haven';
    state.phase = 'win';
    state.time = 585; // T+09:45
    state.score = 1247;
    state.he3 = 114;
    state.ti = 58;
    state.credits = 320;
    state.fuel = 74;
    state.hull = 91;
    state.charted = 6;
    for (const m of state.mission) m.status = 'done';
    setLog(state, [
      ['HAVEN RING reached — sector complete', ''],
      ['CINDER charted — volcanic plains', '+20 He-3 · +20 Ti'],
      ['MYRRH charted — frozen methane seas', '+18 He-3 · +14 Ti'],
    ]);
    state.ship = { x: 700, y: 288, vx: 0, vy: 0, angle: 0 };
    state.scan = null;
    state.mine = null;
    state.warp = null;
    state.banner = '';
    state.winTally = { base: 799, bonus: 300, fuelBonus: 148 };
    state.shotMode = 'win';
  }
  return state;
}

export const SHOT_NAMES = ['cover', 'warp', 'mine', 'win'];
