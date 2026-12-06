// ship.js — one job: the survey ship silhouette, its engine glow and the
// scan/mining beams. The v3 silhouette: a triangular hull, two swept wings,
// one engine glow dot. It must read as a ship in one glance at 58px.
import { PALETTE } from './config.js';

// angle: radians, 0 = pointing right, -PI/2 = up. Drawn pointing toward the
// planet (nose up-left) on the cover.
export function drawShip(ctx, x, y, angle, len, t, thrusting) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const s = len / 58; // scale relative to the cover size
  // Engine glow (additive).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const eg = ctx.createRadialGradient(-26 * s, 0, 0, -26 * s, 0, (thrusting ? 26 : 14) * s);
  eg.addColorStop(0, 'rgba(255,128,64,0.85)');
  eg.addColorStop(0.5, 'rgba(255,128,64,0.25)');
  eg.addColorStop(1, 'rgba(255,128,64,0)');
  ctx.fillStyle = eg;
  ctx.beginPath();
  ctx.arc(-26 * s, 0, (thrusting ? 26 : 14) * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Wings (darker steel, swept back).
  ctx.beginPath();
  ctx.moveTo(-6 * s, -4 * s);
  ctx.lineTo(-24 * s, -17 * s);
  ctx.lineTo(-27 * s, -13 * s);
  ctx.lineTo(-10 * s, 3 * s);
  ctx.closePath();
  ctx.fillStyle = PALETTE.shipDark;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6 * s, 4 * s);
  ctx.lineTo(-24 * s, 17 * s);
  ctx.lineTo(-27 * s, 13 * s);
  ctx.lineTo(-10 * s, -3 * s);
  ctx.closePath();
  ctx.fillStyle = PALETTE.shipDark;
  ctx.fill();
  // Hull: pale steel triangle with a lighter top face (light from upper-left).
  ctx.beginPath();
  ctx.moveTo(29 * s, 0);
  ctx.lineTo(-24 * s, -11 * s);
  ctx.lineTo(-16 * s, 0);
  ctx.lineTo(-24 * s, 11 * s);
  ctx.closePath();
  ctx.fillStyle = PALETTE.ship;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(29 * s, 0);
  ctx.lineTo(-24 * s, -11 * s);
  ctx.lineTo(-16 * s, 0);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fill();
  // Wing stripe + canopy.
  ctx.beginPath();
  ctx.moveTo(8 * s, -5 * s);
  ctx.lineTo(-18 * s, -9 * s);
  ctx.lineTo(-18 * s, -6 * s);
  ctx.lineTo(8 * s, -2 * s);
  ctx.closePath();
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(10 * s, 0, 7 * s, 3.2 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#12303F';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(10 * s, -0.6 * s, 4.5 * s, 1.8 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(120,220,235,0.8)';
  ctx.fill();
  ctx.restore();
}

// Dashed beam from the ship's nose to a target point. `gold` = mining beam.
export function drawBeam(ctx, x1, y1, x2, y2, gold, t) {
  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = -t * 24;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = gold ? PALETTE.beamGold : PALETTE.beam;
  ctx.stroke();
  ctx.setLineDash([]);
  // Impact sparkle.
  const p = 0.5 + 0.5 * Math.sin(t * 6);
  ctx.beginPath();
  ctx.arc(x2, y2, 2 + p * 2.5, 0, Math.PI * 2);
  ctx.fillStyle = gold ? 'rgba(255,193,64,0.9)' : 'rgba(120,240,240,0.9)';
  ctx.fill();
  ctx.restore();
}

// Warp streaks: radial speed lines from a vanishing point.
export function drawWarpStreaks(ctx, W, H, cx, cy, strength) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, strength);
  ctx.strokeStyle = 'rgba(200,220,255,0.7)';
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2 + 0.13;
    const r0 = 60 + ((i * 37) % 160);
    const r1 = r0 + 60 + ((i * 53) % 140) * strength;
    ctx.lineWidth = 1 + ((i * 7) % 3) * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
  // Purple tunnel vignette.
  const v = ctx.createRadialGradient(cx, cy, H * 0.3, cx, cy, H * 0.95);
  v.addColorStop(0, 'rgba(40,20,80,0)');
  v.addColorStop(1, 'rgba(30,10,60,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}
