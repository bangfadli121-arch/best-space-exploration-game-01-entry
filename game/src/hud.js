// hud.js — one job: every HUD element, drawn in-canvas so screenshots capture
// it. Layout follows the Opus spec (v3 composition), slimmed per the
// Luna/DeepSeek second opinion: the right panel is ONE compact panel
// (log max 3 lines, checklist 6 tight rows) so it never out-shouts the planet.
// All panels are semi-transparent dark navy with a 1px teal border.
import { PALETTE, W, H, WORLDS } from './config.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const MONO = '"Courier New", ui-monospace, monospace';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 6);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = PALETTE.border;
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function segBar(ctx, x, y, w, pct, color) {
  const n = 10;
  const gap = 2;
  const sw = (w - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const filled = (i + 1) / n <= pct / 100 + 0.001;
    ctx.fillStyle = filled ? color : 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + i * (sw + gap), y, sw, 9);
  }
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Panel rectangles, for the HUD-vs-planet overlap check (see TEST-REPORT).
export function hudPanelRects(state) {
  const rects = [];
  // Top-centre resource chips (3 pills).
  for (let i = 0; i < 3; i++) rects.push({ x: 560 + i * 116, y: 10, w: 108, h: 36 });
  // Top-right score block.
  rects.push({ x: 1000, y: 10, w: 264, h: 66 });
  // Right panel (log + mission).
  rects.push({ x: 1006, y: 150, w: 258, h: 252 });
  // Radar.
  rects.push({ x: 30, y: 350, w: 96, h: 96 });
  // Context banner pill.
  const bw = ctxMeasure(state.banner) + 36;
  rects.push({ x: 640 - bw / 2, y: 428, w: bw, h: 26 });
  // Scan label pill (over the planet's upper area, like v3).
  rects.push({ x: 335, y: 76, w: 196, h: 24 });
  return rects;
}

function ctxMeasure(text) {
  // Rough width for a 13px sans string; the banner pill only needs an estimate.
  return text.length * 7.4;
}

export function drawTitle(ctx, state) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = PALETTE.white;
  ctx.fillText('STARLIGHT DRIFT', 16, 26);
  ctx.font = `11px ${MONO}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText(`${fmtTime(state.time)} · KESTREL SECTOR`, 16, 44);
}

export function drawResourceChips(ctx, state) {
  const chips = [
    { label: 'HE-3', val: state.he3, max: 120 },
    { label: 'TITANIUM', val: state.ti, max: 60 },
    { label: 'CREDITS', val: state.credits, max: null },
  ];
  ctx.textAlign = 'center';
  chips.forEach((c, i) => {
    const x = 560 + i * 116;
    const y = 10;
    rr(ctx, x, y, 108, 36, 6);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = PALETTE.border;
    ctx.globalAlpha = 0.85;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.font = `600 9px ${FONT}`;
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(c.label, x + 54, y + 13);
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = PALETTE.amber;
    const num = String(c.val);
    const suffix = c.max ? `/${c.max}` : '';
    const tw = ctx.measureText(num).width;
    const sw = ctx.measureText(suffix).width;
    const cx = x + 54 - (tw + sw) / 2 + tw / 2;
    ctx.fillText(num, cx, y + 31);
    if (suffix) {
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = PALETTE.textGrey;
      ctx.fillText(suffix, cx + tw / 2 + sw / 2 + 1, y + 31);
    }
  });
}

export function drawScoreBlock(ctx, state) {
  const x = 1000;
  const y = 10;
  panel(ctx, x, y, 264, 66);
  ctx.textAlign = 'left';
  ctx.font = `600 10px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('SCORE', x + 12, y + 17);
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(String(state.score), x + 62, y + 22);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = PALETTE.white;
  ctx.textAlign = 'right';
  ctx.fillText(`WORLDS ${state.charted}/6`, x + 252, y + 20);
  ctx.textAlign = 'left';
  ctx.font = `600 10px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('FUEL', x + 12, y + 42);
  segBar(ctx, x + 52, y + 34, 150, state.fuel, '#FF9A3C');
  ctx.fillStyle = PALETTE.white;
  ctx.font = `11px ${FONT}`;
  ctx.fillText(`${Math.round(state.fuel)}%`, x + 212, y + 43);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `600 10px ${FONT}`;
  ctx.fillText('HULL', x + 12, y + 60);
  segBar(ctx, x + 52, y + 52, 150, state.hull, '#38E07B');
  ctx.fillStyle = PALETTE.white;
  ctx.font = `11px ${FONT}`;
  ctx.fillText(`${Math.round(state.hull)}%`, x + 212, y + 61);
}

export function drawRightPanel(ctx, state) {
  const x = 1006;
  const y = 150;
  const w = 258;
  const h = 252;
  panel(ctx, x, y, w, h);
  let cy = y + 18;
  ctx.textAlign = 'left';
  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = PALETTE.teal;
  ctx.fillText('DISCOVERY LOG', x + 12, cy);
  cy += 17;
  ctx.font = `11px ${FONT}`;
  const logs = state.log.slice(-3);
  for (const entry of logs) {
    ctx.fillStyle = PALETTE.green;
    ctx.fillText(entry.text, x + 12, cy);
    if (entry.gain) {
      ctx.fillStyle = PALETTE.amber;
      ctx.fillText(entry.gain, x + 12, cy + 12);
      cy += 12;
    }
    cy += 15;
  }
  // Divider.
  cy += 2;
  ctx.strokeStyle = 'rgba(30,200,200,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 12, cy);
  ctx.lineTo(x + w - 12, cy);
  ctx.stroke();
  cy += 16;
  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = PALETTE.teal;
  ctx.fillText('MISSION — CHART THE SECTOR', x + 12, cy);
  cy += 17;
  ctx.font = `12px ${FONT}`;
  for (const m of state.mission) {
    const mark = m.status === 'done' ? '✓' : m.status === 'locked' ? '🔒' : '○';
    ctx.fillStyle = m.status === 'done' ? PALETTE.green : m.status === 'locked' ? PALETTE.textGrey : PALETTE.amber;
    ctx.fillText(mark, x + 12, cy);
    ctx.fillStyle = m.status === 'done' ? PALETTE.green : PALETTE.white;
    ctx.fillText(m.name, x + 32, cy);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.textGrey;
    ctx.fillText(m.status === 'done' ? 'charted' : m.reward, x + w - 12, cy);
    ctx.textAlign = 'left';
    cy += 16;
  }
  cy += 4;
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = PALETTE.textGrey;
  ctx.fillText(`He-3 stockpile ${state.he3}/120 · Titanium ${state.ti}/60`, x + 12, cy);
  cy += 14;
  ctx.fillText(state.charted >= 6 ? 'Sector charted. Haven Ring open.' : 'Chart all 6 worlds to unlock Haven.', x + 12, cy);
}

export function drawRadar(ctx, state) {
  const cx = 78;
  const cy = 398;
  const r = 46;
  ctx.textAlign = 'left';
  ctx.font = `600 10px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('SECTOR MAP', 32, 344);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(2,8,16,0.8)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = PALETTE.border;
  ctx.globalAlpha = 0.8;
  ctx.stroke();
  ctx.globalAlpha = 1;
  for (const rr2 of [r * 0.33, r * 0.66]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rr2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(30,200,200,0.3)';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.strokeStyle = 'rgba(30,200,200,0.25)';
  ctx.stroke();
  // World dots, mapped from sector space into the radar circle.
  const sx = 92 / W;
  const sy = 92 / H;
  for (const wd of WORLDS) {
    const dx = cx + (wd.radar.x - 640) * sx;
    const dy = cy + (wd.radar.y - 240) * sy;
    const m = state.mission.find((mm) => mm.id === wd.id);
    ctx.beginPath();
    ctx.arc(dx, dy, m && m.status === 'done' ? 3.4 : 2.8, 0, Math.PI * 2);
    ctx.fillStyle = !m ? '#8A9BA8' : m.status === 'done' ? PALETTE.green : m.status === 'locked' ? '#666' : PALETTE.amber;
    ctx.fill();
  }
  // Player dot.
  const px = cx + (state.ship.x - 640) * sx;
  const py = cy + (state.ship.y - 240) * sy;
  ctx.beginPath();
  ctx.arc(px, py, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = '#7FD4FF';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px, py, 6, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(127,212,255,0.5)';
  ctx.stroke();
}

export function drawContextBanner(ctx, text) {
  ctx.font = `600 13px ${FONT}`;
  const w = ctx.measureText(text).width + 36;
  const x = 640 - w / 2;
  const y = 428;
  rr(ctx, x, y, w, 26, 13);
  ctx.fillStyle = 'rgba(5,15,30,0.6)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(30,200,200,0.5)';
  ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.textAlign = 'center';
  ctx.fillText(text, 640, y + 17);
}

export function drawWinBanner(ctx) {
  const text = '✦  SECTOR CHARTED — ALL 6 WORLDS SURVEYED  ✦';
  ctx.font = `700 16px ${FONT}`;
  const w = ctx.measureText(text).width + 44;
  const x = 640 - w / 2;
  const y = 96;
  rr(ctx, x, y, w, 34, 8);
  ctx.fillStyle = 'rgba(40,26,4,0.85)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = PALETTE.amber;
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.textAlign = 'center';
  ctx.fillText(text, 640, y + 22);
}

export function drawMissionBadge(ctx) {
  const x = 1000;
  const y = 88;
  rr(ctx, x, y, 264, 30, 6);
  ctx.fillStyle = 'rgba(40,26,4,0.85)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = PALETTE.amber;
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('★ MISSION COMPLETE ★', x + 132, y + 20);
}

export function drawKeyStrip(ctx) {
  ctx.font = `9px ${MONO}`;
  ctx.fillStyle = '#A8BCC8';
  ctx.textAlign = 'center';
  ctx.fillText('W THRUST · A/D STEER · S BRAKE · SHIFT BOOST · TAB NAV · M CHART · E DOCK · C CINEMA', 640, 470);
}

// "SCANNING KORVATH 47%" pill, over the planet's upper area (as in v3).
export function drawScanLabel(ctx, state) {
  if (!state.scan || !state.scan.active) return;
  const text = `SCANNING ${state.scan.target} ${Math.floor(state.scan.pct)}%`;
  ctx.font = `600 12px ${FONT}`;
  const w = ctx.measureText(text).width + 28;
  const x = 335;
  const y = 76;
  rr(ctx, x, y, w, 24, 5);
  ctx.fillStyle = 'rgba(5,15,30,0.72)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(30,200,200,0.6)';
  ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.textAlign = 'center';
  ctx.fillText(text, x + w / 2, y + 16);
  // Progress ticks under the label.
  const pw = w - 20;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 10, y + 28, pw, 3);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(x + 10, y + 28, pw * (state.scan.pct / 100), 3);
}

// Wayfinding label just outside the planet's right limb, with a leader line.
export function drawWayfinding(ctx, label, px, py, tx, ty) {
  ctx.font = `600 11px ${FONT}`;
  const w = ctx.measureText(label).width + 20;
  ctx.strokeStyle = 'rgba(30,200,200,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(px, py + 9);
  ctx.stroke();
  rr(ctx, px, py, w, 18, 4);
  ctx.fillStyle = 'rgba(5,15,30,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,200,200,0.5)';
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.textAlign = 'center';
  ctx.fillText(label, px + w / 2, py + 13);
}

export function drawHud(ctx, state) {
  drawTitle(ctx, state);
  drawResourceChips(ctx, state);
  drawScoreBlock(ctx, state);
  drawRightPanel(ctx, state);
  drawRadar(ctx, state);
  drawScanLabel(ctx, state);
  if (state.banner) drawContextBanner(ctx, state.banner);
  drawKeyStrip(ctx);
}
