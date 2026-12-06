// main.js — one job: boot, input, the frame loop and scene assembly.
// Rendering pieces live in planet/starfield/ship/hud; logic in world.js.
import { W, H, PALETTE, HERO, SHIP_LEN } from './config.js';
import { makeBackdrop, drawBackdrop } from './starfield.js';
import { drawGasGiant, drawWorld, drawStation, drawGround } from './planet.js';
import { drawShip, drawBeam, drawWarpStreaks } from './ship.js';
import { drawHud, drawWinBanner, drawMissionBadge, hudPanelRects, fmtTime } from './hud.js';
import { createState, update, worldById, viewCentre, dist } from './world.js';
import { applyShot } from './shots.js';
import { sfx } from './audio.js';
import { makeRng } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || (shotName ? 1 : (Date.now() % 100000)));

let state = createState(seed);
let backdrop = makeBackdrop(seed);
let rng = makeRng(seed);
let navOpen = false;
let scanTickAcc = 0;

if (shotName) {
  applyShot(state, shotName);
  state.rng = makeRng(seed);
}

// ---------- input ----------
const keys = {};
const edge = {}; // edge-triggered actions, consumed by the loop
addEventListener('keydown', (e) => {
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (!keys[e.code]) {
    if (e.code === 'KeyE') edge.scan = true;
    if (e.code === 'KeyF') edge.mine = true;
    if (e.code === 'KeyJ') edge.warp = true;
    if (e.code === 'Enter') edge.enter = true;
    if (e.code === 'KeyR') edge.restart = true;
    if (e.code === 'Tab') edge.tab = true;
    if (e.code === 'Escape') edge.esc = true;
  }
  keys[e.code] = true;
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('mousedown', (e) => {
  sfx.unlock();
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (W / r.width);
  const my = (e.clientY - r.top) * (H / r.height);
  if (state.phase === 'title' || state.phase === 'win' || state.phase === 'over') {
    edge.enter = true;
    return;
  }
  if (navOpen) {
    // Click a world row in the nav overlay to warp there.
    const idx = Math.floor((my - 150) / 34);
    const targets = state.mission.filter((m) => m.status === 'todo');
    if (idx >= 0 && idx < targets.length) {
      const to = targets[idx].id;
      if (to !== state.view && state.fuel >= 12) {
        state.warp = { to, t: 0 };
        state.fuel -= 12;
        navOpen = false;
        sfx.warp();
      }
    }
    return;
  }
  // Click the radar to warp to the next uncharted world.
  if (mx > 30 && mx < 130 && my > 350 && my < 450) edge.warp = true;
});

function readInput() {
  return {
    thrust: !!keys['KeyW'] || !!keys['ArrowUp'],
    left: !!keys['KeyA'] || !!keys['ArrowLeft'],
    right: !!keys['KeyD'] || !!keys['ArrowRight'],
    brake: !!keys['KeyS'] || !!keys['ArrowDown'],
    boost: !!keys['ShiftLeft'] || !!keys['ShiftRight'],
    scan: !!edge.scan,
    mine: !!edge.mine,
    warp: !!edge.warp,
  };
}

function restart() {
  const keepSeed = state.seed;
  state = createState(keepSeed);
  state.phase = 'play';
  backdrop = makeBackdrop(keepSeed);
  rng = makeRng(keepSeed);
  navOpen = false;
}

// ---------- scene ----------
function planetBox() {
  const vc = viewCentre(state);
  return { x0: vc.cx - vc.r, y0: vc.cy - vc.r, x1: vc.cx + vc.r, y1: vc.cy + vc.r };
}

function beamTarget() {
  const vc = viewCentre(state);
  const s = state.ship;
  const dx = s.x - vc.cx;
  const dy = s.y - vc.cy;
  const d = Math.hypot(dx, dy) || 1;
  return { x: vc.cx + (dx / d) * vc.r * 0.98, y: vc.cy + (dy / d) * vc.r * 0.98 };
}

function render(t) {
  // Backdrop (skip stars on the hero planet body).
  const pb = state.shotMode === 'warp' || state.shotMode === 'mine' ? null : planetBox();
  drawBackdrop(ctx, backdrop, pb);

  if (state.shotMode === 'warp') {
    // Warp shot: streaks + distant ice world, no hero planet.
    const myrrh = worldById('myrrh');
    drawWorld(ctx, 640, 225, 64, myrrh, state.rng);
    drawWarpStreaks(ctx, W, H, 640, 240, 0.9);
    drawShip(ctx, state.ship.x, state.ship.y, state.ship.angle, 102, t, true);
  } else if (state.shotMode === 'mine') {
    // Mining shot: Cinder disc low on the horizon + rocky ground + gold beam.
    const cinder = worldById('cinder');
    drawWorld(ctx, 950, 330, 120, cinder, state.rng);
    drawGround(ctx, W, H, state.rng, 640);
    drawShip(ctx, state.ship.x, state.ship.y, state.ship.angle, SHIP_LEN, t, false);
    drawBeam(ctx, state.ship.x, state.ship.y + 20, 640, 392, true, t);
    // Particle burst at the impact point.
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + t;
      const rr = 6 + ((i * 13) % 18);
      ctx.beginPath();
      ctx.arc(640 + Math.cos(a) * rr, 392 - Math.abs(Math.sin(a)) * rr * 0.6, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,193,64,0.9)';
      ctx.fill();
    }
    // Floaters (e.g. "+6 HE-3") — drawn here too, not only in the main branch.
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
      ctx.fillStyle = PALETTE.amber;
      ctx.fillText(f.text, f.x, f.y - f.t * 24);
    }
    ctx.globalAlpha = 1;
  } else {
    // Normal scene: hero world for the current view.
    const view = worldById(state.view);
    const vc = view.view;
    if (state.view === 'korvath') {
      drawGasGiant(ctx, vc.cx, vc.cy, vc.r, view.palette, state.rng);
    } else if (state.view === 'haven') {
      drawStation(ctx, vc.cx, vc.cy, vc.r, t);
    } else {
      drawWorld(ctx, vc.cx, vc.cy, vc.r, view, state.rng);
    }
    // Asteroids.
    for (const a of state.asteroids) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const an = (i / 7) * Math.PI * 2;
        const rad = a.r * (0.8 + ((i * 37) % 10) / 40);
        if (i === 0) ctx.moveTo(Math.cos(an) * rad, Math.sin(an) * rad);
        else ctx.lineTo(Math.cos(an) * rad, Math.sin(an) * rad);
      }
      ctx.closePath();
      ctx.fillStyle = '#5A5148';
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,180,150,0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    // Supply caches.
    for (const c of state.caches) {
      if (c.taken) continue;
      const pulse = 0.6 + 0.4 * Math.sin(t * 3 + c.x);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = `rgba(255,193,64,${pulse})`;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeStyle = '#FFC140';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
    }
    // Ship + beam.
    const scale = state.shipScale || 1;
    drawShip(ctx, state.ship.x, state.ship.y, state.ship.angle, SHIP_LEN * scale, t, !!keys['KeyW']);
    if (state.scan && state.scan.active) {
      const tgt = beamTarget();
      const nx = state.ship.x + Math.cos(state.ship.angle) * 30 * scale;
      const ny = state.ship.y + Math.sin(state.ship.angle) * 30 * scale;
      drawBeam(ctx, nx, ny, tgt.x, tgt.y, false, t);
    }
    if (state.mine && state.mine.active) {
      const tgt = beamTarget();
      drawBeam(ctx, state.ship.x, state.ship.y + 14, tgt.x, tgt.y, true, t);
    }
    // Floaters.
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
      ctx.fillStyle = PALETTE.amber;
      ctx.fillText(f.text, f.x, f.y - f.t * 24);
    }
    ctx.globalAlpha = 1;
  }

  // HUD (all phases; the title/win/over overlays sit on top).
  drawHud(ctx, state);
  // Wayfinding label for the current scan target / next world.
  if (state.shotMode === 'cover') {
    drawWayfindingLabel(ctx, 'KORVATH — 95 km', 806, 292, 792, 301);
  }

  if (state.phase === 'win') {
    drawWinBanner(ctx);
    drawMissionBadge(ctx);
    drawCentrePanel(ctx, 'SECTOR CHARTED', [
      `Survey score   ${state.winTally.base}`,
      `Completion bonus   +${state.winTally.bonus}`,
      `Fuel bonus   +${state.winTally.fuelBonus}`,
      `TOTAL   ${state.score}`,
      '',
      'Press ENTER to fly again',
    ]);
  } else if (state.phase === 'over') {
    drawCentrePanel(ctx, 'HULL BREACH', [
      'Your ship broke apart in the Kestrel sector.',
      `Score   ${state.score}`,
      '',
      'Press R to launch again',
    ]);
  } else if (state.phase === 'title') {
    drawTitleScreen(ctx, t);
  }

  if (navOpen) drawNavOverlay(ctx);

  // Damage flash.
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,40,30,${state.flash * 0.18})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawWayfindingLabel(ctx, label, px, py, tx, ty) {
  ctx.font = '600 11px "Segoe UI", sans-serif';
  const w = ctx.measureText(label).width + 20;
  ctx.strokeStyle = 'rgba(30,200,200,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(px, py + 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(px, py, w, 18, 4);
  ctx.fillStyle = 'rgba(5,15,30,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,200,200,0.5)';
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.textAlign = 'center';
  ctx.fillText(label, px + w / 2, py + 13);
}

function drawCentrePanel(ctx, title, lines) {
  const w = 460;
  const h = 44 + lines.length * 24;
  const x = 640 - w / 2;
  const y = 150;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = 'rgba(4,12,24,0.88)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = PALETTE.border;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '700 20px "Segoe UI", sans-serif';
  ctx.fillStyle = PALETTE.white;
  ctx.fillText(title, 640, y + 34);
  ctx.font = '13px "Segoe UI", sans-serif';
  ctx.fillStyle = '#C8D8E8';
  lines.forEach((ln, i) => ctx.fillText(ln, 640, y + 62 + i * 24));
}

function drawTitleScreen(ctx, t) {
  ctx.fillStyle = 'rgba(2,6,14,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '700 44px "Segoe UI", sans-serif';
  ctx.fillStyle = PALETTE.white;
  ctx.fillText('STARLIGHT DRIFT', 640, 180);
  ctx.font = '15px "Segoe UI", sans-serif';
  ctx.fillStyle = PALETTE.teal;
  ctx.fillText('Chart six worlds. Mind your fuel. Come home through Haven Ring.', 640, 210);
  const pulse = 0.65 + 0.35 * Math.sin(t * 3);
  ctx.globalAlpha = pulse;
  ctx.font = '700 17px "Segoe UI", sans-serif';
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText('—  PRESS ENTER OR CLICK TO LAUNCH  —', 640, 258);
  ctx.globalAlpha = 1;
  ctx.font = '12px "Courier New", monospace';
  ctx.fillStyle = '#9AB4C8';
  ctx.fillText('W thrust · A/D steer · S brake · SHIFT boost · E scan / dock · F mine · J warp · TAB sector map', 640, 292);
}

function drawNavOverlay(ctx) {
  ctx.fillStyle = 'rgba(2,6,14,0.72)';
  ctx.fillRect(0, 0, W, H);
  const w = 520;
  const h = 300;
  const x = 640 - w / 2;
  const y = 90;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = 'rgba(4,12,24,0.94)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = PALETTE.border;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '700 15px "Segoe UI", sans-serif';
  ctx.fillStyle = PALETTE.white;
  ctx.fillText('SECTOR MAP — KESTREL', x + 20, y + 30);
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('Click a world to warp there  ·  warp costs 12 fuel  ·  TAB to close', x + 20, y + 50);
  let cy = y + 78;
  ctx.font = '13px "Segoe UI", sans-serif';
  for (const m of state.mission) {
    const done = m.status === 'done';
    const locked = m.status === 'locked';
    ctx.fillStyle = done ? PALETTE.green : locked ? PALETTE.textGrey : PALETTE.amber;
    ctx.fillText(done ? '✓' : locked ? '🔒' : '○', x + 20, cy);
    ctx.fillStyle = PALETTE.white;
    ctx.fillText(m.name, x + 44, cy);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.textGrey;
    ctx.fillText(done ? 'charted' : m.reward, x + w - 20, cy);
    ctx.textAlign = 'left';
    cy += 34;
  }
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(`Fuel ${Math.round(state.fuel)}  ·  Score ${state.score}  ·  ${fmtTime(state.time)}`, x + 20, y + h - 18);
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  if (edge.tab) navOpen = !navOpen;
  if (edge.esc) navOpen = false;
  if (edge.enter) {
    if (state.phase === 'title') { state.phase = 'play'; sfx.unlock(); }
    else if (state.phase === 'win' || state.phase === 'over') restart();
  }
  if (edge.restart && (state.phase === 'win' || state.phase === 'over' || state.phase === 'play')) restart();

  if (!navOpen) {
    if (state.phase === 'play') {
      update(state, dt, readInput(), sfx);
      if (state.scan && state.scan.active) {
        scanTickAcc += dt;
        if (scanTickAcc > 0.5) { scanTickAcc = 0; sfx.scanTick(); }
      }
    }
  }
  for (const k of Object.keys(edge)) edge[k] = false;

  render(t);
  if (!shotName) requestAnimationFrame(frame);
}

if (shotName) {
  render(1.2); // one deterministic frame
  document.title = `STARLIGHT DRIFT — shot ${shotName}`;
} else {
  requestAnimationFrame(frame);
}

// Debug hook for headless playtests (own game, own hook).
window.__starlight = {
  state: () => state,
  start: () => { state.phase = 'play'; },
  restart,
  shot: (name) => { applyShot(state, name); render(1.2); },
  hudPanelRects: () => hudPanelRects(state),
};
