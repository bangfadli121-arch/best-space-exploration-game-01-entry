// STARLIGHT DRIFT — entry point. Canvas setup, the game loop, camera,
// click-to-set-course, and the debug handle the playtest driver reads.
// In shot mode (?shot=1-play-rich&seed=1) the frame is frozen at a fixed
// time so screenshots are reproducible.
import { Background } from './render/starfield.js';
import { PlanetRenderer } from './render/planets.js';
import { ShipRenderer } from './render/ship.js';
import { StationRenderer } from './render/station.js';
import { Effects } from './render/effects.js';
import { makeState, update, resetState, canDock, liveScore } from './game/state.js';
import { worldsCharted } from './game/world.js';
import { drawHud } from './ui/hud.js';
import { drawStartScreen, drawCompleteScreen, drawFailedScreen, drawPaused } from './ui/screens.js';
import { makeInput, attachInput } from './input.js';
import { SoundBank } from './audio.js';
import { applyShot } from './shots.js';
import { WORLD } from './config.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shotName = params.get('shot');
const SHOT_TIME = 12.0;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = makeState(seed);
const background = new Background(seed);
const planets = new PlanetRenderer(state.world.planets);
const shipFx = new ShipRenderer();
const stationFx = new StationRenderer();
const fx = new Effects();
const input = makeInput();
const audio = new SoundBank();

let vw = 0;
let vh = 0;
let shotMode = false;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  vw = window.innerWidth;
  vh = window.innerHeight;
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Shot presets freeze the frame: no updates, fixed animation time.
if (shotName && applyShot(state, shipFx, shotName)) {
  shotMode = true;
  state.t = SHOT_TIME;
  if (state.mode === 'start') {
    state.camera.x = 300;
    state.camera.y = 550;
  }
}

input.onKey = (code) => {
  audio.ensure();
  if (code === 'Enter') {
    if (state.mode === 'start') {
      state.mode = 'playing';
      state.log.length = 0;
      audio.blip(520, 0.1);
    }
  }
  if (code === 'KeyR') {
    if (state.mode === 'complete' || state.mode === 'failed') {
      resetState(state);
      state.mode = 'start';
    }
  }
  if (code === 'KeyP' && state.mode === 'playing') state.paused = !state.paused;
  if (code === 'KeyM') audio.toggleMute();
};

input.onClick = (e) => {
  audio.ensure();
  if (state.mode === 'start') {
    state.mode = 'playing';
    return;
  }
  if (state.mode !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const wx = sx + state.camera.x;
  const wy = sy + state.camera.y;
  let best = null;
  let bestD = Infinity;
  for (const p of state.world.planets) {
    const d = Math.hypot(wx - p.x, wy - p.y);
    if (d < p.radius + 30 && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  if (best) {
    state.course = best.id;
    audio.blip(740, 0.06);
    return;
  }
  const st = state.world.station;
  if (Math.hypot(wx - st.x, wy - st.y) < st.radius + 60) {
    state.course = 'station';
    audio.blip(740, 0.06);
  }
};
attachInput(input, canvas);

function courseTarget() {
  if (!state.course) return null;
  if (state.course === 'station') return state.world.station;
  return state.world.planets.find((p) => p.id === state.course) || null;
}

function updateCamera(dt) {
  if (shotMode) return;
  let tx;
  let ty;
  if (state.mode === 'start') {
    tx = 300;
    ty = 550;
  } else {
    tx = state.ship.x - vw / 2;
    ty = state.ship.y - vh / 2;
  }
  tx = Math.max(0, Math.min(WORLD.width - vw, tx));
  ty = Math.max(0, Math.min(WORLD.height - vh, ty));
  const k = 1 - Math.exp(-5 * dt);
  state.camera.x += (tx - state.camera.x) * k;
  state.camera.y += (ty - state.camera.y) * k;
}

function render() {
  const t = shotMode ? SHOT_TIME : state.t;
  const cam = state.camera;

  background.draw(ctx, cam, vw, vh, t);

  // Station.
  const st = state.world.station;
  stationFx.draw(ctx, { x: st.x - cam.x, y: st.y - cam.y, radius: st.radius }, t, canDock(state));

  // Planets.
  for (const p of state.world.planets) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -p.radius - 60 || sx > vw + p.radius + 60 || sy < -p.radius - 60 || sy > vh + p.radius + 60) continue;
    planets.draw(ctx, p, sx, sy, t);
    // Name label under the planet.
    ctx.font = '600 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.charted ? '#4ade80' : '#dbeafe';
    ctx.fillText(p.name, sx, sy + p.radius + 18);
  }

  // Course line: dashed amber from the ship to its target.
  const target = courseTarget();
  if (target && state.mode === 'playing') {
    const tx = target.x - cam.x;
    const ty = target.y - cam.y;
    const sx = state.ship.x - cam.x;
    const sy = state.ship.y - cam.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    const km = Math.round(Math.hypot(state.ship.x - target.x, state.ship.y - target.y) / 10);
    const mx = (sx + tx) / 2;
    const my = (sy + ty) / 2;
    ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = '#0b1020';
    const label = `${km} km`;
    const w = ctx.measureText(label).width + 10;
    ctx.fillRect(mx - w / 2, my - 16, w, 16);
    ctx.fillStyle = '#67e8f9';
    ctx.fillText(label, mx, my - 4);
    ctx.restore();
  }

  // Asteroids.
  state.world.asteroids.draw(ctx, cam, vw, vh);

  // Scan ring while a scan runs.
  if (state.scan.planet) {
    const p = state.scan.planet;
    fx.drawScanRing(ctx, p.x - cam.x, p.y - cam.y, p.radius, state.scan.progress, t);
    ctx.font = '700 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#67e8f9';
    ctx.fillText(
      `SCANNING ${p.name} ${Math.round(state.scan.progress * 100)}%`,
      p.x - cam.x,
      p.y - cam.y - p.radius - 34,
    );
  }

  // Ship + trail. The trail only decays in live play — in shot mode the
  // seeded trail stays exactly as the preset placed it.
  const thrusting = input.up && state.fuel.value > 0 && state.mode === 'playing' && !state.paused;
  if (thrusting) shipFx.emitTrail(state.ship, 1 / 60);
  if (!shotMode) shipFx.update(1 / 60);
  shipFx.draw(ctx, { x: state.ship.x - cam.x, y: state.ship.y - cam.y, angle: state.ship.angle }, t, thrusting);

  // Particles + floating text.
  fx.drawWorld(ctx, cam);

  // Cinematic vignette: darkens the frame edges, never the HUD.
  const vg = ctx.createRadialGradient(vw / 2, vh / 2, vh * 0.42, vw / 2, vh / 2, vh * 0.95);
  vg.addColorStop(0, 'rgba(2, 4, 12, 0)');
  vg.addColorStop(1, 'rgba(2, 4, 12, 0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, vw, vh);

  // HUD (not on the title screen).
  if (state.mode !== 'start') drawHud(ctx, state, vw, vh);

  // Screens.
  if (state.mode === 'start') drawStartScreen(ctx, state, vw, vh);
  if (state.mode === 'complete') drawCompleteScreen(ctx, state, vw, vh);
  if (state.mode === 'failed') drawFailedScreen(ctx, state, vw, vh);
  if (state.paused && state.mode === 'playing') drawPaused(ctx, vw, vh);

  fx.drawFlash(ctx, vw, vh);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    state.world.asteroids.update(dt);
    fx.update(dt);
    update(state, input, fx, audio, dt);
    updateCamera(dt);
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug handle for the headless playtest driver. Fuel is exposed as a plain
// number, matching the driver's expectations.
window.__STARLIGHT__ = {
  get mode() { return state.mode; },
  get ship() { return state.ship; },
  get fuel() { return state.fuel.value; },
  get log() { return state.log; },
  get world() { return state.world; },
  get resources() { return state.resources; },
  get score() { return state.score; },
  get discoveries() { return state.discoveries; },
  get camera() { return state.camera; },
  worldsCharted() { return worldsCharted(state.world); },
  state,
};
