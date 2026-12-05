/* STARLIGHT DRIFT v4 — the LUMEN scout ship.
   Swept manta silhouette, layered plating gradient locked to the world
   sun, amber spine, glowing cyan canopy, twin flickering plumes,
   port/starboard strobes and a fading ion trail. All flicker is a
   deterministic function of mission time — never Math.random.
   v4: plumes run longer and hotter (the cover frame needs the ship
   to read from across the room), plus a soft halo behind the hull
   so the ship never sinks into a bright planet or nebula. */
(function () {
  'use strict';

  // Ship is drawn pointing +X, length 110 world units.
  // `scale` keeps the hero ship readable: never smaller than ~70px.
  function draw(ctx, x, y, angle, thrust, boost, turning, t, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (scale && scale !== 1) ctx.scale(scale, scale);

    // Soft halo behind the hull: the ship reads against any sky.
    var halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 85);
    halo.addColorStop(0, 'rgba(90,160,220,0.16)');
    halo.addColorStop(1, 'rgba(90,160,220,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, 85, 0, Math.PI * 2); ctx.fill();

    // Engine plumes (behind the ship, drawn first).
    if (thrust > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      for (var e = 0; e < 2; e++) {
        var ey = e === 0 ? -11 : 11;
        var flick = 0.72 + 0.28 * Math.sin(t * 43 + e * 2.1) * Math.sin(t * 29 + e);
        var len = (38 + 30 * flick) * (boost ? 1.5 : 1);
        var g = ctx.createLinearGradient(-30, ey, -30 - len, ey);
        g.addColorStop(0, 'rgba(255,255,255,0.98)');
        g.addColorStop(0.35, 'rgba(120,220,255,0.85)');
        g.addColorStop(1, 'rgba(60,140,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-30, ey - 6);
        ctx.lineTo(-30 - len, ey);
        ctx.lineTo(-30, ey + 6);
        ctx.closePath(); ctx.fill();
      }
      // Core glow.
      var cg = ctx.createRadialGradient(-32, 0, 0, -32, 0, 30);
      cg.addColorStop(0, 'rgba(160,230,255,0.6)');
      cg.addColorStop(1, 'rgba(160,230,255,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(-32, 0, 30, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    // Hull: swept manta.
    var hull = ctx.createLinearGradient(0, -26, 0, 26);
    hull.addColorStop(0, '#f4f8ff');
    hull.addColorStop(0.45, '#9fb0c8');
    hull.addColorStop(1, '#39465e');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(56, 0);            // nose
    ctx.lineTo(18, -10);
    ctx.lineTo(-18, -26);         // port wing tip
    ctx.lineTo(-30, -14);
    ctx.lineTo(-38, -8);
    ctx.lineTo(-30, 0);
    ctx.lineTo(-38, 8);
    ctx.lineTo(-30, 14);
    ctx.lineTo(-18, 26);          // starboard wing tip
    ctx.lineTo(18, 10);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,50,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Amber spine stripe.
    ctx.strokeStyle = '#ffb36b';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(50, 0); ctx.lineTo(-28, 0); ctx.stroke();

    // Plating seams.
    ctx.strokeStyle = 'rgba(30,42,66,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(20, -9); ctx.lineTo(-16, -22);
    ctx.moveTo(20, 9); ctx.lineTo(-16, 22);
    ctx.moveTo(2, -8); ctx.lineTo(2, 8);
    ctx.stroke();

    // Glowing cyan canopy.
    ctx.save();
    ctx.shadowColor = '#5fe8ff';
    ctx.shadowBlur = 12;
    var cg2 = ctx.createLinearGradient(14, 0, 34, 0);
    cg2.addColorStop(0, '#0e5f7a');
    cg2.addColorStop(0.5, '#7fe8ff');
    cg2.addColorStop(1, '#0e5f7a');
    ctx.fillStyle = cg2;
    ctx.beginPath(); ctx.ellipse(24, 0, 11, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // RCS puffs while steering.
    if (turning !== 0) {
      ctx.globalCompositeOperation = 'lighter';
      var py = turning < 0 ? -24 : 24;
      var pa = 0.5 + 0.5 * Math.sin(t * 31);
      ctx.fillStyle = 'rgba(220,240,255,' + (0.55 * pa).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(-6, py, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    // Port / starboard strobes (alternate blink).
    var blink = (Math.sin(t * 2.4) > 0);
    ctx.fillStyle = blink ? '#ff5f5f' : 'rgba(255,95,95,0.25)';
    ctx.beginPath(); ctx.arc(-20, -26, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = !blink ? '#5fff8a' : 'rgba(95,255,138,0.25)';
    ctx.beginPath(); ctx.arc(-20, 26, 2.2, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  // Fading ion trail from past positions (screen space points).
  function drawTrail(ctx, pts) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 1; i < pts.length; i++) {
      var a = (i / pts.length) * 0.5;
      ctx.strokeStyle = 'rgba(110,200,255,' + a.toFixed(3) + ')';
      ctx.lineWidth = 1 + (i / pts.length) * 2.6;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  window.SD = window.SD || {};
  SD.vessel = { draw: draw, drawTrail: drawTrail };
})();
