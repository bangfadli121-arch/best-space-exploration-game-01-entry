// Drifting asteroids: seeded irregular polygons with crater dots and a rim
// light from the same top-left sun as the planets. They rotate slowly and
// hurt the hull on impact. Rocks never spawn on top of a world or the
// station — getting hit while parked at a planet should be bad luck, not a
// spawn trap.
import { mulberry32 } from '../rng.js';
import { WORLD } from '../config.js';

export class AsteroidField {
  constructor(count, seed, keepOut = []) {
    const rng = mulberry32(seed);
    this.rocks = [];
    let guard = 0;
    while (this.rocks.length < count && guard < count * 80) {
      guard += 1;
      const x = 250 + rng() * (WORLD.width - 500);
      const y = 250 + rng() * (WORLD.height - 500);
      const radius = 22 + rng() * 20;
      if (keepOut.some((z) => Math.hypot(x - z.x, y - z.y) < z.r + radius + 60)) continue;
      const verts = [];
      const n = 8 + Math.floor(rng() * 3);
      for (let v = 0; v < n; v++) {
        verts.push({ a: (v / n) * Math.PI * 2, r: 0.72 + rng() * 0.5 });
      }
      const craters = [];
      for (let c = 0; c < 5; c++) {
        craters.push({ a: rng() * Math.PI * 2, d: rng() * 0.55, r: 0.08 + rng() * 0.14 });
      }
      this.rocks.push({
        x,
        y,
        radius,
        vx: (rng() - 0.5) * 26,
        vy: (rng() - 0.5) * 22,
        angle: rng() * Math.PI * 2,
        spin: (rng() - 0.5) * 0.5,
        verts,
        craters,
        tone: 0.85 + rng() * 0.3,
      });
    }
  }

  update(dt) {
    for (const r of this.rocks) {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.angle += r.spin * dt;
      if (r.x < 80) { r.x = 80; r.vx = Math.abs(r.vx); }
      if (r.x > WORLD.width - 80) { r.x = WORLD.width - 80; r.vx = -Math.abs(r.vx); }
      if (r.y < 80) { r.y = 80; r.vy = Math.abs(r.vy); }
      if (r.y > WORLD.height - 80) { r.y = WORLD.height - 80; r.vy = -Math.abs(r.vy); }
    }
  }

  draw(ctx, cam, vw, vh) {
    for (const r of this.rocks) {
      const sx = r.x - cam.x;
      const sy = r.y - cam.y;
      if (sx < -r.radius - 20 || sx > vw + r.radius + 20 || sy < -r.radius - 20 || sy > vh + r.radius + 20) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(r.angle);
      const g = ctx.createLinearGradient(-r.radius, -r.radius, r.radius, r.radius);
      g.addColorStop(0, `rgb(${Math.round(150 * r.tone)},${Math.round(138 * r.tone)},${Math.round(122 * r.tone)})`);
      g.addColorStop(1, `rgb(${Math.round(58 * r.tone)},${Math.round(52 * r.tone)},${Math.round(46 * r.tone)})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      r.verts.forEach((v, i) => {
        const x = Math.cos(v.a) * v.r * r.radius;
        const y = Math.sin(v.a) * v.r * r.radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 205, 180, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      for (const c of r.craters) {
        ctx.fillStyle = 'rgba(20, 16, 12, 0.5)';
        ctx.beginPath();
        ctx.arc(Math.cos(c.a) * c.d * r.radius, Math.sin(c.a) * c.d * r.radius, c.r * r.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
