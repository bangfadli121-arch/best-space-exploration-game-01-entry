// planet.js — one job: paint planets, rings, moons, the Haven station and
// the mining ground. Everything is procedural Canvas 2D: no images, no assets.
// The gas giant is the hero of the cover, so it gets four composited layers:
// base gradient, sinusoidal bands, terminator shadow, atmosphere halo,
// with the ring drawn as two arcs (far behind the disk, near in front).

import { PALETTE } from './config.js';

const TAU = Math.PI * 2;

// Wavy horizontal bands clipped to the disk. Band heights vary (some thin,
// some thick) and each band's edges bow with the sphere: the offset grows
// toward the limbs (t*t term) so bands read as latitude lines, not stripes.
// Bands are semi-transparent so the base gradient's light/shadow shows
// through, and two bands carry a faint teal tint like the v3 planet.
function paintBands(ctx, cx, cy, r, cols, count, rng) {
  const widths = [1.25, 0.8, 1.0, 0.6, 1.3, 0.9, 1.1, 0.7, 1.0, 1.2, 0.8, 1.0, 0.9, 1.15];
  const totalW = widths.slice(0, count).reduce((a, b) => a + b, 0);
  const unitH = (2 * r) / totalW;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  let yTop = cy - r;
  for (let i = 0; i < count; i++) {
    const bandH = unitH * widths[i % widths.length];
    const col = cols[i % cols.length];
    const phase = rng() * TAU;
    const amp = 10 + rng() * 10;
    ctx.beginPath();
    ctx.moveTo(cx - r, yTop);
    for (let x = cx - r; x <= cx + r; x += 18) {
      const t = (x - cx) / r; // -1..1 across the disk
      const fade = Math.sqrt(Math.max(0, 1 - t * t));
      // Bow: latitude lines dip toward the limbs.
      ctx.lineTo(x, yTop + Math.sin(x * 0.008 + phase) * amp * fade + 22 * t * t);
    }
    for (let x = cx + r; x >= cx - r; x -= 18) {
      const t = (x - cx) / r;
      const fade = Math.sqrt(Math.max(0, 1 - t * t));
      ctx.lineTo(x, yTop + bandH + Math.sin(x * 0.008 + phase + 1.3) * amp * fade + 22 * t * t);
    }
    ctx.closePath();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = col;
    ctx.fill();
    // Faint teal tint on two bands (the v3 planet's cool streaks).
    // Must run while the band polygon is still the current path.
    if (i === 4 || i === 10) {
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#7FB8A8';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Soft shadow along the band's lower edge: separates the bands and
    // sells the sphere instead of flat stripes.
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = 'rgba(60,30,10,1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - r, yTop + bandH);
    for (let x = cx - r; x <= cx + r; x += 18) {
      const t = (x - cx) / r;
      const fade = Math.sqrt(Math.max(0, 1 - t * t));
      ctx.lineTo(x, yTop + bandH + Math.sin(x * 0.008 + phase + 1.3) * amp * fade + 22 * t * t);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    yTop += bandH;
  }
  ctx.restore();
}

function paintTerminator(ctx, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  const g = ctx.createRadialGradient(
    cx + r * 0.55, cy + r * 0.4, r * 0.1,
    cx + r * 0.55, cy + r * 0.4, r * 1.05,
  );
  g.addColorStop(0, 'rgba(12,6,2,0.6)');
  g.addColorStop(0.55, 'rgba(12,6,2,0.25)');
  g.addColorStop(1, 'rgba(12,6,2,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  ctx.restore();
}

function paintAtmosphere(ctx, cx, cy, r, atmo) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r * 1.22);
  g.addColorStop(0, hexA(atmo, 0.34));
  g.addColorStop(0.55, hexA(atmo, 0.12));
  g.addColorStop(1, hexA(atmo, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.22, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function ringEllipse(ctx, cx, cy, rx, ry, a0, a1, width, style) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, a0, a1);
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineCap = 'round';
  ctx.stroke();
}

// The hero gas giant: moon, far ring, disk, halo, near ring.
export function drawGasGiant(ctx, cx, cy, r, pal, rng) {
  const tilt = (18 * Math.PI) / 180;
  const rx = r * 1.55;
  const ry = rx * Math.sin(tilt);
  // One small moon, pale and dim, in the dark space at top-right (like v3).
  // It must sit outside the planet body, not at 11 o'clock on the disk
  // (that point is off-canvas once the disk bleeds top and bottom).
  const mx = cx + r * 1.22;
  const my = cy - r * 0.52;
  ctx.beginPath();
  ctx.arc(mx, my, r * 0.05, 0, TAU);
  ctx.fillStyle = '#E8E4D8';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx + r * 0.018, my + r * 0.018, r * 0.045, 0, TAU);
  ctx.fillStyle = 'rgba(120,110,95,0.5)';
  ctx.fill();
  // Far ring arc (top half) goes behind the disk: a wide faint wash plus a
  // narrower brighter core, so the ring reads as translucent, not solid.
  ringEllipse(ctx, cx, cy, rx, ry, Math.PI, TAU, r * 0.16, 'rgba(190,160,110,0.35)');
  ringEllipse(ctx, cx, cy, rx, ry, Math.PI, TAU, r * 0.07, PALETTE.ring);
  ringEllipse(ctx, cx, cy, rx * 1.14, ry * 1.14, Math.PI, TAU, r * 0.04, 'rgba(190,160,110,0.25)');
  // Disk: base radial gradient, lit upper-left.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  const base = ctx.createRadialGradient(
    cx - r * 0.45, cy - r * 0.45, r * 0.1,
    cx + r * 0.3, cy + r * 0.3, r * 1.05,
  );
  base.addColorStop(0, pal.light);
  base.addColorStop(0.45, pal.mid);
  base.addColorStop(0.8, pal.dark);
  base.addColorStop(1, pal.deep);
  ctx.fillStyle = base;
  ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  ctx.restore();
  paintBands(ctx, cx, cy, r,
    [pal.light, pal.mid, '#D9BC8A', pal.dark, pal.light, pal.mid, '#E8D4A0', pal.dark],
    14, rng);
  // Great-storm spot, lower right of centre.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.18, cy + r * 0.28, r * 0.17, r * 0.085, 0.12, 0, TAU);
  ctx.fillStyle = 'rgba(178,74,42,0.55)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.18, cy + r * 0.28, r * 0.12, r * 0.055, 0.12, 0, TAU);
  ctx.fillStyle = 'rgba(214,110,66,0.5)';
  ctx.fill();
  ctx.restore();
  paintTerminator(ctx, cx, cy, r);
  paintAtmosphere(ctx, cx, cy, r, pal.atmo);
  // Near ring arc (bottom half) passes in front of the disk.
  ringEllipse(ctx, cx, cy, rx, ry, 0, Math.PI, r * 0.16, 'rgba(190,160,110,0.35)');
  ringEllipse(ctx, cx, cy, rx, ry, 0, Math.PI, r * 0.07, PALETTE.ring);
  ringEllipse(ctx, cx, cy, rx * 0.92, ry * 0.92, 0, Math.PI, r * 0.03, PALETTE.ringDark);
  ringEllipse(ctx, cx, cy, rx * 1.14, ry * 1.14, 0, Math.PI, r * 0.04, 'rgba(190,160,110,0.25)');
}

// Smaller worlds share the band engine with their own palette; only the gas
// giant gets rings. kind tweaks the surface detail.
export function drawWorld(ctx, cx, cy, r, world, rng) {
  const pal = world.palette;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  const base = ctx.createRadialGradient(
    cx - r * 0.45, cy - r * 0.45, r * 0.1,
    cx + r * 0.3, cy + r * 0.3, r * 1.05,
  );
  base.addColorStop(0, pal.light);
  base.addColorStop(0.45, pal.mid);
  base.addColorStop(0.8, pal.dark);
  base.addColorStop(1, pal.deep);
  ctx.fillStyle = base;
  ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  ctx.restore();
  const cols = world.kind === 'ice'
    ? [pal.light, pal.mid, '#FFFFFF', pal.dark]
    : world.kind === 'lava'
      ? [pal.mid, pal.dark, '#5A4034', pal.deep]
      : [pal.light, pal.mid, pal.dark, pal.light];
  paintBands(ctx, cx, cy, r, cols, world.kind === 'ocean' ? 9 : 12, rng);
  if (world.kind === 'ocean') {
    // Soft white cloud swirls.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.clip();
    for (let i = 0; i < 7; i++) {
      const x = cx + (rng() - 0.5) * 1.5 * r;
      const y = cy + (rng() - 0.5) * 1.5 * r;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 0.28);
      g.addColorStop(0, 'rgba(255,255,255,0.5)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.28, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  if (world.kind === 'lava') {
    // Glowing cracks.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,110,48,0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      let x = cx + (rng() - 0.5) * r;
      let y = cy + (rng() - 0.5) * r;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += (rng() - 0.5) * r * 0.5;
        y += (rng() - 0.5) * r * 0.3;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  paintTerminator(ctx, cx, cy, r);
  paintAtmosphere(ctx, cx, cy, r, pal.atmo);
}

// Haven Ring station: a lit orbital torus with spokes, hub and a docked ship.
export function drawStation(ctx, cx, cy, r, t) {
  const ry = r * 0.34;
  ctx.save();
  // Soft warm glow behind the ring.
  const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.35);
  glow.addColorStop(0, 'rgba(255,180,90,0.16)');
  glow.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.35, 0, TAU);
  ctx.fill();
  // Far half of the torus.
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, ry, 0, Math.PI, TAU);
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#8A94A8';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, ry, 0, Math.PI, TAU);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#C8D0DC';
  ctx.stroke();
  // Hub + spokes.
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.16, 0, TAU);
  ctx.fillStyle = '#A8B4C8';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.16, 0, TAU);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFC140';
  ctx.stroke();
  ctx.strokeStyle = '#7A8494';
  ctx.lineWidth = 5;
  for (const a of [0.35, Math.PI - 0.35]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r * 0.96, cy + Math.sin(a) * ry * 0.96);
    ctx.stroke();
  }
  // Lit windows along the far arc.
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + (i / 13) * Math.PI;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * ry;
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, TAU);
    ctx.fillStyle = (i + Math.floor(t)) % 3 === 0 ? '#FFC140' : 'rgba(255,193,64,0.45)';
    ctx.fill();
  }
  // Near half of the torus.
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, ry, 0, 0, Math.PI);
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#98A2B6';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, ry, 0, 0, Math.PI);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#D8DEE8';
  ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 15) * Math.PI;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * ry;
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, TAU);
    ctx.fillStyle = (i + Math.floor(t)) % 4 === 0 ? '#FFC140' : 'rgba(255,193,64,0.45)';
    ctx.fill();
  }
  ctx.restore();
}

// Rocky mining ground: dark charcoal surface filling the bottom of the frame.
export function drawGround(ctx, W, H, rng, veinX) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H * 0.78);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, H * 0.78 + Math.sin(x * 0.006 + 2) * 14 + (rng() - 0.5) * 8);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, H * 0.72, 0, H);
  g.addColorStop(0, '#3A3430');
  g.addColorStop(0.25, '#2A2320');
  g.addColorStop(1, '#120C0A');
  ctx.fillStyle = g;
  ctx.fill();
  // Craters.
  for (let i = 0; i < 9; i++) {
    const x = rng() * W;
    const y = H * 0.8 + rng() * H * 0.16;
    const cr = 8 + rng() * 22;
    ctx.beginPath();
    ctx.ellipse(x, y, cr, cr * 0.32, 0, 0, TAU);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y - 1, cr * 0.85, cr * 0.26, 0, Math.PI, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Gold vein glow at the mining point.
  const vg = ctx.createRadialGradient(veinX, H * 0.82, 0, veinX, H * 0.82, 90);
  vg.addColorStop(0, 'rgba(255,193,64,0.5)');
  vg.addColorStop(1, 'rgba(255,193,64,0)');
  ctx.fillStyle = vg;
  ctx.beginPath();
  ctx.arc(veinX, H * 0.82, 90, 0, TAU);
  ctx.fill();
  ctx.restore();
}
