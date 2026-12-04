// Haven Ring station: a rotating ring habitat with docking arms, blinking
// beacons and a dashed docking radius. The win happens here.
export class StationRenderer {
  draw(ctx, station, t, canDock) {
    const { x, y, radius: R } = station;
    const rot = t * 0.12;

    // Docking radius hint (only when the pilot can finish here).
    if (canDock) {
      ctx.save();
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.45 + 0.3 * Math.sin(t * 4)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(x, y, R + 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Station glow.
    const glow = ctx.createRadialGradient(x, y, R * 0.4, x, y, R * 1.7);
    glow.addColorStop(0, 'rgba(103, 232, 249, 0.16)');
    glow.addColorStop(1, 'rgba(103, 232, 249, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, R * 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);

    // Outer ring (rotating arms).
    ctx.rotate(rot);
    const ringGrad = ctx.createLinearGradient(-R, 0, R, 0);
    ringGrad.addColorStop(0, '#8fa3c4');
    ringGrad.addColorStop(0.5, '#e8f0ff');
    ringGrad.addColorStop(1, '#5d6f8c');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    // Docking arms.
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.strokeStyle = '#9db1d0';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * 0.3, Math.sin(a) * R * 0.3);
      ctx.lineTo(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82);
      ctx.stroke();
    }
    // Blinking beacons on the ring.
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const on = Math.sin(t * 2.4 + i * 1.7) > 0;
      ctx.fillStyle = on ? '#ffd166' : 'rgba(255, 209, 102, 0.25)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Central hub.
    const hub = ctx.createRadialGradient(x - 8, y - 10, 2, x, y, R * 0.34);
    hub.addColorStop(0, '#f2f7ff');
    hub.addColorStop(0.6, '#8fa3c4');
    hub.addColorStop(1, '#3a4a66');
    ctx.fillStyle = hub;
    ctx.beginPath();
    ctx.arc(x, y, R * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, R * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    // Hub windows.
    ctx.fillStyle = '#67e8f9';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * R * 0.2, y + Math.sin(a) * R * 0.2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Label.
    ctx.font = '600 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#67e8f9';
    ctx.fillText('HAVEN RING', x, y + R + 22);
  }
}
