// The sky: a deep indigo gradient, three parallax star layers, soft nebula
// clouds and the occasional shooting star. Everything is seeded, so a given
// seed renders the same sky every time.
import { mulberry32 } from '../rng.js';
import { WORLD } from '../config.js';

const NEBULAE = [
  { x: 0.16, y: 0.22, r: 620, c: '109, 40, 217', a: 0.34 },   // violet
  { x: 0.58, y: 0.12, r: 520, c: '13, 148, 136', a: 0.27 },  // teal
  { x: 0.84, y: 0.55, r: 680, c: '190, 24, 93', a: 0.22 },   // rose
  { x: 0.38, y: 0.78, r: 560, c: '37, 99, 235', a: 0.26 },   // blue
  { x: 0.72, y: 0.88, r: 480, c: '124, 58, 237', a: 0.24 },  // purple
  { x: 0.05, y: 0.62, r: 420, c: '14, 165, 164', a: 0.20 },  // cyan
  { x: 0.30, y: 0.45, r: 700, c: '217, 160, 60', a: 0.20 },  // gold band
  { x: 0.92, y: 0.18, r: 460, c: '34, 197, 94', a: 0.19 },   // green
];

function makeLayer(rng, count, factor, sizeMin, sizeMax) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * WORLD.width * factor + WORLD.width * (1 - factor) * 0.5,
      y: rng() * WORLD.height * factor + WORLD.height * (1 - factor) * 0.5,
      r: sizeMin + rng() * (sizeMax - sizeMin),
      a: 0.5 + rng() * 0.5,
      tw: 0.4 + rng() * 1.6,          // twinkle speed
      ph: rng() * Math.PI * 2,        // twinkle phase
      spark: rng() < 0.08,            // bright star with a cross sparkle
      warm: rng() < 0.22,             // warm-tinted star
    });
  }
  return { factor, stars };
}

export class Background {
  constructor(seed) {
    const rng = mulberry32(seed);
    this.layers = [
      makeLayer(rng, 320, 0.18, 0.6, 1.3),
      makeLayer(rng, 220, 0.42, 0.9, 1.9),
      makeLayer(rng, 140, 0.7, 1.2, 2.6),
    ];
    this.shootSeed = mulberry32(seed ^ 0x9e3779b9);
    this.shoots = [];
    for (let i = 0; i < 5; i++) {
      this.shoots.push({
        at: 2 + i * 7 + this.shootSeed() * 3,
        x: 0.1 + this.shootSeed() * 0.8,
        y: 0.08 + this.shootSeed() * 0.35,
        len: 90 + this.shootSeed() * 120,
        ang: Math.PI * (0.22 + this.shootSeed() * 0.12),
      });
    }
    // Floating dust motes: slow golden/cyan specks drifting through space.
    const dustRng = mulberry32(seed ^ 0x51ed);
    this.dust = [];
    for (let i = 0; i < 70; i++) {
      this.dust.push({
        x: dustRng() * WORLD.width,
        y: dustRng() * WORLD.height,
        r: 0.6 + dustRng() * 1.4,
        vx: (dustRng() - 0.5) * 6,
        vy: (dustRng() - 0.5) * 4,
        a: 0.12 + dustRng() * 0.25,
        ph: dustRng() * Math.PI * 2,
        gold: dustRng() < 0.5,
      });
    }
  }

  draw(ctx, cam, vw, vh, t) {
    // Deep-space base gradient: deep indigo, light enough that nebulae read.
    const g = ctx.createLinearGradient(0, 0, 0, vh);
    g.addColorStop(0, '#070a1c');
    g.addColorStop(0.45, '#0d1338');
    g.addColorStop(1, '#05060f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);

    // Nebula clouds, fixed in world space, drawn additively: a wide wash
    // plus a denser core so each cloud reads as gas, not a flat tint.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const n of NEBULAE) {
      const nx = n.x * WORLD.width - cam.x * 0.55;
      const ny = n.y * WORLD.height - cam.y * 0.55;
      if (nx < -n.r || nx > vw + n.r || ny < -n.r || ny > vh + n.r) continue;
      const rg = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
      rg.addColorStop(0, `rgba(${n.c}, ${n.a})`);
      rg.addColorStop(0.55, `rgba(${n.c}, ${n.a * 0.45})`);
      rg.addColorStop(1, `rgba(${n.c}, 0)`);
      ctx.fillStyle = rg;
      ctx.fillRect(nx - n.r, ny - n.r, n.r * 2, n.r * 2);
      const core = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r * 0.45);
      core.addColorStop(0, `rgba(${n.c}, ${Math.min(0.5, n.a * 0.9)})`);
      core.addColorStop(1, `rgba(${n.c}, 0)`);
      ctx.fillStyle = core;
      ctx.fillRect(nx - n.r * 0.45, ny - n.r * 0.45, n.r * 0.9, n.r * 0.9);
    }
    ctx.restore();

    // Galactic band: a faint diagonal wash across the sector.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(vw * 0.5, vh * 0.5);
    ctx.rotate(-0.42);
    const band = ctx.createLinearGradient(-vw * 0.7, 0, vw * 0.7, 0);
    band.addColorStop(0, 'rgba(99, 102, 241, 0)');
    band.addColorStop(0.5, 'rgba(99, 102, 241, 0.09)');
    band.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(-vw * 0.7, -90, vw * 1.4, 180);
    ctx.restore();

    // Parallax stars.
    for (const layer of this.layers) {
      const ox = -cam.x * layer.factor;
      const oy = -cam.y * layer.factor;
      for (const s of layer.stars) {
        const sx = s.x + ox;
        const sy = s.y + oy;
        if (sx < -4 || sx > vw + 4 || sy < -4 || sy > vh + 4) continue;
        const tw = 0.75 + 0.25 * Math.sin(t * s.tw + s.ph);
        ctx.globalAlpha = Math.min(1, s.a * tw);
        ctx.fillStyle = s.warm ? '#ffe9c4' : '#eaf6ff';
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (s.spark) {
          // Subtle lens flare: soft halo + horizontal streak on bright stars.
          const fl = ctx.createRadialGradient(sx, sy, 0, sx, sy, s.r * 9);
          fl.addColorStop(0, `rgba(190, 230, 255, ${0.35 * tw})`);
          fl.addColorStop(1, 'rgba(190, 230, 255, 0)');
          ctx.globalAlpha = 1;
          ctx.fillStyle = fl;
          ctx.beginPath();
          ctx.arc(sx, sy, s.r * 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = Math.min(1, s.a * tw * 0.7);
          ctx.strokeStyle = '#eaf6ff';
          ctx.lineWidth = 0.7;
          const L = s.r * 4.5;
          ctx.beginPath();
          ctx.moveTo(sx - L, sy); ctx.lineTo(sx + L, sy);
          ctx.moveTo(sx, sy - L); ctx.lineTo(sx, sy + L);
          ctx.stroke();
          // Faint horizontal flare streak.
          ctx.globalAlpha = Math.min(1, s.a * tw * 0.28);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sx - s.r * 11, sy); ctx.lineTo(sx + s.r * 11, sy);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    // Floating dust motes, drifting slowly through the sector.
    for (const d of this.dust) {
      const dx = (d.x + d.vx * t - cam.x * 0.5) % WORLD.width;
      const dy = (d.y + d.vy * t - cam.y * 0.5) % WORLD.height;
      const px = dx < 0 ? dx + WORLD.width : dx;
      const py = dy < 0 ? dy + WORLD.height : dy;
      if (px > vw + 4 || py > vh + 4) continue;
      const tw = 0.6 + 0.4 * Math.sin(t * 0.9 + d.ph);
      ctx.globalAlpha = d.a * tw;
      ctx.fillStyle = d.gold ? '#ffd98a' : '#9fe8ff';
      ctx.beginPath();
      ctx.arc(px, py, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Shooting stars on a fixed seeded schedule (deterministic per shot).
    const cycle = 34;
    const ct = t % cycle;
    for (const s of this.shoots) {
      const dt = ct - s.at;
      if (dt < 0 || dt > 0.9) continue;
      const p = dt / 0.9;
      const hx = s.x * vw + Math.cos(s.ang) * s.len * p;
      const hy = s.y * vh + Math.sin(s.ang) * s.len * p;
      const tx = hx - Math.cos(s.ang) * s.len * (0.35 + 0.65 * p);
      const ty = hy - Math.sin(s.ang) * s.len * (0.35 + 0.65 * p);
      const lg = ctx.createLinearGradient(hx, hy, tx, ty);
      lg.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - p)})`);
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
  }
}
