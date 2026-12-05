/* STARLIGHT DRIFT v4 — the sector field: rocks, caches, comet.
   NEW in v4. Three things drift out here besides the worlds:
   - Asteroids: solid rock. Hit one and the hull takes 6 damage, the
     ship bounces off, the screen shakes and the frame flashes red.
     Hull finally matters — it was a number that never moved before.
   - Supply caches: glowing amber pods on the lanes between worlds.
     Fly through one for +25 fuel. The route is a decision, not a
     dash: swing by a cache or burn straight and arrive on fumes.
   - One comet on a slow fixed crossing, tail first — a moving
     landmark that makes the sector feel alive.
   All placement is seeded; the comet's position is a pure function
   of mission time, so replays are deterministic. */
(function () {
  'use strict';
  var R = SD.random, CFG = SD.data;

  var rocks = [];       // {x, y, r, rot, spin, verts}
  var caches = [];      // {x, y, id, taken}
  var seeded = false;

  function seedField() {
    if (seeded) return;
    seeded = true;
    var rng = R.stream(CFG.SEED + 555);
    for (var i = 0; i < 16; i++) {
      var verts = [];
      var nv = 7 + ((rng() * 4) | 0);
      for (var v = 0; v < nv; v++) {
        verts.push({ a: (v / nv) * Math.PI * 2, r: 0.7 + rng() * 0.5 });
      }
      rocks.push({
        x: 700 + rng() * 4400, y: 400 + rng() * 2400,
        r: 14 + rng() * 30, rot: rng() * Math.PI * 2,
        spin: (rng() - 0.5) * 0.2, verts: verts
      });
    }
    for (var c = 0; c < CFG.CACHES.length; c++) {
      caches.push({ x: CFG.CACHES[c].x, y: CFG.CACHES[c].y, id: CFG.CACHES[c].id, taken: false });
    }
  }

  function resetCaches() {
    for (var i = 0; i < caches.length; i++) caches[i].taken = false;
  }

  // Comet position at mission time t: straight line, period loop.
  function cometAt(t) {
    var u = ((t % CFG.COMET.period) / CFG.COMET.period);
    return {
      x: R.lerp(CFG.COMET.x0, CFG.COMET.x1, u),
      y: R.lerp(CFG.COMET.y0, CFG.COMET.y1, u),
      angle: Math.atan2(CFG.COMET.y1 - CFG.COMET.y0, CFG.COMET.x1 - CFG.COMET.x0)
    };
  }

  function drawRocks(ctx, toScreen, vw, vh, t, camZ) {
    for (var i = 0; i < rocks.length; i++) {
      var a = rocks[i];
      var p = toScreen(a.x, a.y);
      var r = a.r * camZ;
      if (p.x < -60 || p.x > vw + 60 || p.y < -60 || p.y > vh + 60) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a.rot + t * a.spin);
      // Sun-lit fill: bright toward the upper right, dark lower left.
      var ag = ctx.createLinearGradient(-r, r, r, -r);
      ag.addColorStop(0, '#333b4c');
      ag.addColorStop(0.55, '#5a6274');
      ag.addColorStop(1, '#8b95a8');
      ctx.fillStyle = ag;
      ctx.strokeStyle = 'rgba(20,26,40,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var v = 0; v < a.verts.length; v++) {
        var vv = a.verts[v];
        var vx = Math.cos(vv.a) * vv.r * r, vy = Math.sin(vv.a) * vv.r * r;
        if (v === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.3, r * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawCaches(ctx, toScreen, vw, vh, t, camZ) {
    for (var i = 0; i < caches.length; i++) {
      var c = caches[i];
      if (c.taken) continue;
      var p = toScreen(c.x, c.y);
      var r = Math.max(14, 26 * camZ);
      if (p.x < -60 || p.x > vw + 60 || p.y < -60 || p.y > vh + 60) continue;
      // Pulsing amber halo so the pod reads from far away.
      var pulse = 0.55 + 0.25 * Math.sin(t * 3 + i * 2.1);
      var glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.6);
      glow.addColorStop(0, 'rgba(255,179,107,' + (0.35 * pulse).toFixed(3) + ')');
      glow.addColorStop(1, 'rgba(255,179,107,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
      // Hex pod.
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(t * 0.8 + i) * 0.12);
      ctx.fillStyle = '#2a2118';
      ctx.strokeStyle = '#ffb36b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (var k = 0; k < 6; k++) {
        var a = (k / 6) * Math.PI * 2 - Math.PI / 2;
        var hx = Math.cos(a) * r * 0.72, hy = Math.sin(a) * r * 0.72;
        if (k === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Fuel glyph: a small tank bar inside the pod.
      ctx.fillStyle = '#ffb36b';
      ctx.fillRect(-r * 0.3, -r * 0.34, r * 0.6, r * 0.68);
      ctx.fillStyle = '#2a2118';
      ctx.fillRect(-r * 0.3, -r * 0.34, r * 0.6, r * 0.68 * 0.45);
      ctx.restore();
      // Label.
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb36b';
      ctx.fillText('FUEL +' + CFG.CACHE_FUEL, p.x, p.y + r + 15);
    }
  }

  function drawComet(ctx, toScreen, vw, vh, t, camZ) {
    var c = cometAt(t);
    var p = toScreen(c.x, c.y);
    var r = Math.max(6, 11 * camZ);
    if (p.x < -400 || p.x > vw + 400 || p.y < -400 || p.y > vh + 400) return;
    // Tail: a fading streak behind the head, opposite the flight dir.
    var tx = Math.cos(c.angle + Math.PI), ty = Math.sin(c.angle + Math.PI);
    var tailLen = 260;
    var tg = ctx.createLinearGradient(p.x, p.y, p.x + tx * tailLen, p.y + ty * tailLen);
    tg.addColorStop(0, 'rgba(200,235,255,1)');
    tg.addColorStop(1, 'rgba(190,230,255,0)');
    ctx.strokeStyle = tg;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + tx * tailLen, p.y + ty * tailLen); ctx.stroke();
    ctx.strokeStyle = 'rgba(190,230,255,0.35)';
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + tx * tailLen * 0.7, p.y + ty * tailLen * 0.7); ctx.stroke();
    // Head.
    var hg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
    hg.addColorStop(0, 'rgba(220,240,255,0.9)');
    hg.addColorStop(1, 'rgba(220,240,255,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eef6ff';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }

  window.SD = window.SD || {};
  SD.field = {
    seedField: seedField, resetCaches: resetCaches, cometAt: cometAt,
    drawRocks: drawRocks, drawCaches: drawCaches, drawComet: drawComet,
    rocks: function () { return rocks; },
    caches: function () { return caches; }
  };
})();
