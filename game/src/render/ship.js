// The LUMEN skiff: a big, sharp-angled dart with a glowing cockpit, twin
// engine flames and a particle trail. Drawn larger than the old entry's ship
// so its silhouette reads in one frame, even shrunk.
export class ShipRenderer {
  constructor() {
    this.trail = [];
  }

  // Call every frame while thrusting: seeds trail particles behind the ship.
  emitTrail(ship, dt) {
    const bx = ship.x - Math.cos(ship.angle) * 20;
    const by = ship.y - Math.sin(ship.angle) * 20;
    this.trail.push({
      x: bx + (Math.random() - 0.5) * 6,
      y: by + (Math.random() - 0.5) * 6,
      vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 24,
      vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 24,
      life: 0.55,
      max: 0.55,
      r: 2.5 + Math.random() * 2.5,
      hot: Math.random() < 0.6,
    });
    if (this.trail.length > 140) this.trail.splice(0, this.trail.length - 140);
  }

  update(dt) {
    for (const p of this.trail) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.trail = this.trail.filter((p) => p.life > 0);
  }

  draw(ctx, ship, t, thrusting) {
    // Trail first (behind the ship).
    for (const p of this.trail) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a * 0.8;
      ctx.fillStyle = p.hot ? '#ffb347' : '#67e8f9';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    // Engine glow + flame when thrusting.
    if (thrusting) {
      const flick = 0.75 + 0.25 * Math.sin(t * 42) + Math.random() * 0.12;
      const fl = ctx.createRadialGradient(-20, 0, 0, -20, 0, 26);
      fl.addColorStop(0, `rgba(255, 190, 90, ${0.85 * flick})`);
      fl.addColorStop(0.5, `rgba(255, 110, 40, ${0.4 * flick})`);
      fl.addColorStop(1, 'rgba(255, 110, 40, 0)');
      ctx.fillStyle = fl;
      ctx.beginPath();
      ctx.arc(-20, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      // Twin flames.
      for (const oy of [-6, 6]) {
        const len = (20 + 12 * flick) * (1 + 0.15 * Math.sin(t * 55 + oy));
        const fg = ctx.createLinearGradient(-18, oy, -18 - len, oy);
        fg.addColorStop(0, 'rgba(255, 240, 180, 0.95)');
        fg.addColorStop(0.45, 'rgba(255, 160, 60, 0.85)');
        fg.addColorStop(1, 'rgba(255, 80, 20, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-18, oy - 3.5);
        ctx.lineTo(-18 - len, oy);
        ctx.lineTo(-18, oy + 3.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Hull: sharp dart silhouette with a bold, iconic outline — wide swept
    // wings, a notched tail, metal panels catching the same top-left sun.
    ctx.shadowColor = 'rgba(140, 200, 255, 0.4)';
    ctx.shadowBlur = 12;
    const hull = ctx.createLinearGradient(0, -14, 0, 14);
    hull.addColorStop(0, '#f4f8ff');
    hull.addColorStop(0.45, '#c3cede');
    hull.addColorStop(0.75, '#7c8ea8');
    hull.addColorStop(1, '#46586f');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(30, 0);      // nose
    ctx.lineTo(-6, -8);     // upper wing root
    ctx.lineTo(-26, -24);   // upper wing tip (wide, swept)
    ctx.lineTo(-18, -8);
    ctx.lineTo(-24, 0);     // tail notch
    ctx.lineTo(-18, 8);
    ctx.lineTo(-26, 24);    // lower wing tip
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    // Hull outline for a crisp read at small sizes.
    ctx.strokeStyle = 'rgba(10, 16, 30, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Metal panel lines + rivets.
    ctx.strokeStyle = 'rgba(30, 44, 66, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(14, -5); ctx.lineTo(-10, -6);
    ctx.moveTo(14, 5); ctx.lineTo(-10, 6);
    ctx.moveTo(-2, -8); ctx.lineTo(-2, 8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(30, 44, 66, 0.55)';
    for (const [rx, ry] of [[6, -4], [6, 4], [-8, -4], [-8, 4], [16, 0]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sunlit sheen along the top edge.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(28, -1);
    ctx.lineTo(-6, -8);
    ctx.lineTo(-24, -22);
    ctx.stroke();

    // Spine stripe + wing accents (steel blue, not neon).
    ctx.strokeStyle = 'rgba(94, 164, 210, 0.95)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-18, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(94, 164, 210, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-12, -12); ctx.lineTo(-22, -21); ctx.lineTo(-18, -9);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-12, 12); ctx.lineTo(-22, 21); ctx.lineTo(-18, 9);
    ctx.closePath();
    ctx.fill();

    // Cockpit glass: cyan glow.
    const cg = ctx.createRadialGradient(10, -2, 0, 10, -2, 9);
    cg.addColorStop(0, 'rgba(190, 245, 255, 0.95)');
    cg.addColorStop(0.6, 'rgba(103, 232, 249, 0.75)');
    cg.addColorStop(1, 'rgba(103, 232, 249, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(9, -2, 8, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Engine pods.
    ctx.fillStyle = '#3a4a66';
    ctx.fillRect(-22, -9, 7, 5);
    ctx.fillRect(-22, 4, 7, 5);
    ctx.fillStyle = thrusting ? '#ffd166' : '#7a8aa8';
    ctx.beginPath();
    ctx.arc(-22, -6.5, 2.4, 0, Math.PI * 2);
    ctx.arc(-22, 6.5, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
