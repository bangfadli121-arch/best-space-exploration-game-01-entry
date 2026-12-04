// Juice: scan pulse rings, discovery bursts, floating pickup text and the
// damage flash. All of it is seeded or time-driven, never random at draw
// time, so screenshots stay deterministic.
export class Effects {
  constructor() {
    this.bursts = [];
    this.floaters = [];
    this.flash = 0;      // 0..1 red damage flash
    this.scanPulse = 0;  // 0..1 pulsing scan ring phase
  }

  burst(x, y, color, count = 26) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const sp = 60 + Math.random() * 160;
      this.bursts.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.9,
        max: 0.9,
        r: 2 + Math.random() * 3,
        color,
      });
    }
  }

  floater(x, y, text, color = '#f5c542') {
    this.floaters.push({ x, y, text, color, life: 1.6, max: 1.6 });
  }

  hit() {
    this.flash = 1;
  }

  update(dt) {
    for (const p of this.bursts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
    }
    this.bursts = this.bursts.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.y -= 26 * dt;
      f.life -= dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    this.flash = Math.max(0, this.flash - dt * 1.8);
  }

  drawScanRing(ctx, x, y, radius, progress, t) {
    // Pulsing dashed ring + progress arc around the planet being scanned.
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    ctx.save();
    ctx.strokeStyle = `rgba(103, 232, 249, ${0.35 + 0.4 * pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.arc(x, y, radius + 16 + pulse * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Progress arc.
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, radius + 26, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
    // Expanding ping.
    const ping = (t % 1.2) / 1.2;
    ctx.strokeStyle = `rgba(103, 232, 249, ${0.5 * (1 - ping)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, radius + 16 + ping * 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawWorld(ctx, cam) {
    for (const p of this.bursts) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, p.r * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.font = '700 15px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const a = Math.max(0, f.life / f.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawFlash(ctx, vw, vh) {
    if (this.flash <= 0) return;
    const g = ctx.createRadialGradient(vw / 2, vh / 2, vh * 0.3, vw / 2, vh / 2, vh * 0.85);
    g.addColorStop(0, 'rgba(255, 40, 60, 0)');
    g.addColorStop(1, `rgba(255, 40, 60, ${0.4 * this.flash})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);
  }
}
