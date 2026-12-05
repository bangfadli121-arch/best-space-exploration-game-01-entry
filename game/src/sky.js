/* STARLIGHT DRIFT v4 — deep-space sky.
   The nebula is TEXTURE, not a wash: baked fractal-noise fields —
   domain-warped fbm for big billowing clumps, ridged noise for thin
   bright filaments, a second slow field for violet patches, and a
   third sparse field for warm amber knots (new in v4: the v3 sky was
   teal + violet only, and the warm knots give the frame a second
   colour family to play against). Two baked layers, screen-blended,
   plus three parallax star layers, a sun with an anamorphic streak
   and a ghost chain, foreground dust bokeh, vignette and film grain.
   Everything is seeded, so the sky is deterministic. */
(function () {
  'use strict';
  var R = SD.random, CFG = SD.data;

  var BASE = '#02040a';     // near-black navy field
  var nebA = null;          // hero nebula texture (screen-space)
  var nebB = null;          // second seed, layered over A at 1.4x
  var stars = [];           // {x, y, r, c, ph, sp, layer}
  var dust = [];            // foreground bokeh discs
  var grainTile = null;
  var spikeSprite = null;
  var built = false;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Bake one nebula texture: a low-res fbm field (640x360), colour
  // mapped per pixel, then drawn upscaled with smoothing so clouds
  // stay soft but keep their clumps and filaments.
  function bakeNebula(seed, scale) {
    var W = 640, H = 360;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var cx = cv.getContext('2d');
    var img = cx.createImageData(W, H);
    var d = img.data;
    for (var py = 0; py < H; py++) {
      var v = py / H;
      for (var px = 0; px < W; px++) {
        var u = px / W;
        var fx = u * scale, fy = v * scale * (H / W);
        // Domain warp: bend the field so billows curl like smoke
        // instead of sitting in a regular grid.
        var wx = fx + (R.fbm2(fx * 0.9 + 7.3, fy * 0.9 + 2.1, seed + 11, 2) - 0.5) * 1.15;
        var wy = fy + (R.fbm2(fx * 0.9 + 3.7, fy * 0.9 + 9.4, seed + 23, 2) - 0.5) * 1.15;
        // Main billow field (4 octaves: big clumps + mid detail).
        var n = R.fbm2(wx, wy, seed + 31, 4);
        // Violet mask: a separate slow field, so purple patches
        // sit inside the clouds.
        var m = R.fbm2(wx * 0.6 + 13.7, wy * 0.6 + 7.9, seed + 47, 3);
        // Warm amber mask: sparse, so amber knots are rare accents.
        var w = R.fbm2(wx * 0.45 + 29.1, wy * 0.45 + 4.2, seed + 71, 3);
        // Filaments: ridged noise at higher frequency — thin
        // bright streaks threading through the clouds.
        var r = R.ridge2(wx * 2.4, wy * 2.4, seed + 59, 3);
        var dens = R.sstep(0.33, 0.74, n);
        var fil = Math.pow(Math.max(0, r - 0.60) / 0.40, 2) * dens;
        var b = dens * (0.45 + 0.55 * n) + fil * 0.6;
        // Colour ramp, teal family: deep -> teal -> bright cyan.
        var t1 = R.sstep(0.42, 0.66, n);
        var t2 = R.sstep(0.66, 0.86, n);
        var cr = R.lerp(R.lerp(10, 24, t1), 74, t2);
        var cg = R.lerp(R.lerp(58, 138, t1), 210, t2);
        var cb = R.lerp(R.lerp(82, 158, t1), 196, t2);
        // Hot knots where the field peaks: push toward pale cyan.
        var k = R.sstep(0.80, 0.92, n);
        cr = R.lerp(cr, 190, k); cg = R.lerp(cg, 248, k); cb = R.lerp(cb, 242, k);
        // Violet patches inside the clouds.
        var vv = R.sstep(0.60, 0.74, m) * 0.8 * dens;
        cr = R.lerp(cr, 122, vv); cg = R.lerp(cg, 88, vv); cb = R.lerp(cb, 172, vv);
        // Warm amber knots: rare, only where the warm field peaks
        // inside dense cloud.
        var ww = R.sstep(0.68, 0.82, w) * 0.75 * dens;
        cr = R.lerp(cr, 232, ww); cg = R.lerp(cg, 158, ww); cb = R.lerp(cb, 84, ww);
        // Filaments glow a little brighter.
        cr = clamp(cr + fil * 45, 0, 255);
        cg = clamp(cg + fil * 45, 0, 255);
        cb = clamp(cb + fil * 45, 0, 255);
        var i = (py * W + px) * 4;
        d[i] = cr; d[i + 1] = cg; d[i + 2] = cb;
        d[i + 3] = clamp(b, 0, 1) * 240;
      }
    }
    cx.putImageData(img, 0, 0);
    return cv;
  }

  function bakeSpike() {
    var cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    var cx = cv.getContext('2d');
    var g = cx.createRadialGradient(32, 32, 0, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.25, 'rgba(190,220,255,0.28)');
    g.addColorStop(1, 'rgba(190,220,255,0)');
    cx.fillStyle = g;
    cx.fillRect(0, 0, 64, 64);
    cx.strokeStyle = 'rgba(255,255,255,0.85)';
    cx.lineWidth = 1.4;
    cx.beginPath(); cx.moveTo(32, 2); cx.lineTo(32, 62); cx.moveTo(2, 32); cx.lineTo(62, 32); cx.stroke();
    cx.strokeStyle = 'rgba(255,255,255,0.35)';
    cx.beginPath(); cx.moveTo(10, 10); cx.lineTo(54, 54); cx.moveTo(54, 10); cx.lineTo(10, 54); cx.stroke();
    return cv;
  }

  function bakeGrain(seed) {
    var cv = document.createElement('canvas');
    cv.width = 160; cv.height = 160;
    var cx = cv.getContext('2d');
    var img = cx.createImageData(160, 160);
    var d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = R.lattice((i / 4) % 160, ((i / 4) / 160) | 0, seed) * 255;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 22;
    }
    cx.putImageData(img, 0, 0);
    return cv;
  }

  function build() {
    if (built) return;
    built = true;
    var rng = R.stream(CFG.SEED);
    // Two baked nebula layers, different seeds: A is the hero
    // field (3.4 billows across the frame), B is a larger-scale
    // field layered over it for depth.
    nebA = bakeNebula(CFG.SEED + 1000, 3.4);
    nebB = bakeNebula(CFG.SEED + 2000, 2.1);
    // Small pale stars only: white / pale blue / faint teal-white.
    // No warm temperatures — the field stays cold and dark.
    var temps = ['#cfe4ff', '#ffffff', '#ffffff', '#9fc2ff', '#bfe8e2'];
    var field = { w: 2600, h: 1500 };
    var counts = [300, 170, 80];
    var sizes = [0.6, 0.9, 1.4];
    for (var l = 0; l < 3; l++) {
      for (var i = 0; i < counts[l]; i++) {
        stars.push({
          x: rng() * field.w, y: rng() * field.h,
          r: sizes[l] * (0.7 + rng() * 0.6),
          c: temps[(rng() * temps.length) | 0],
          ph: rng() * Math.PI * 2, sp: 0.4 + rng() * 1.6,
          layer: l, spike: rng() < 0.045
        });
      }
    }
    for (var j = 0; j < 26; j++) {
      dust.push({
        x: rng() * field.w, y: rng() * field.h,
        r: 2 + rng() * 9, a: 0.03 + rng() * 0.04,
        c: ['#7fd4e8', '#9fc2ff'][(rng() * 2) | 0]
      });
    }
    grainTile = bakeGrain(99);
    spikeSprite = bakeSpike();
  }

  function wrap(v, m) { var r = v % m; return r < 0 ? r + m : r; }

  function draw(ctx, cam, vw, vh, t) {
    build();
    ctx.fillStyle = BASE;
    ctx.fillRect(0, 0, vw, vh);

    // Textured nebula: two baked fbm layers, screen-blended.
    // Layer A fills the frame; layer B is drawn 1.4x with a tiny
    // camera drift (clamped so it can never reveal an edge),
    // which layers a second, larger-scale cloud field over the
    // first — clumps on clumps, like real nebula photography.
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(nebA, 0, 0, vw, vh);
    var ox = -vw * 0.2 - wrap(cam.x * 0.01, 24);
    var oy = -vh * 0.2 - wrap(cam.y * 0.01, 24);
    ctx.globalAlpha = 0.68;
    ctx.drawImage(nebB, ox, oy, vw * 1.4, vh * 1.4);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // Stars, three parallax layers, pale colors, slow twinkle.
    // A few carry the 4-point spike sprite: rare sparkle glints.
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      var f = [0.10, 0.25, 0.50][st.layer];
      var sx = wrap(st.x - cam.x * f + vw / 2, 2600);
      var sy = wrap(st.y - cam.y * f + vh / 2, 1500);
      if (sx < -20 || sx > vw + 20 || sy < -20 || sy > vh + 20) continue;
      var tw = 0.65 + 0.35 * Math.sin(t * st.sp + st.ph);
      ctx.globalAlpha = tw;
      if (st.spike) {
        var sz = st.r * 11;
        ctx.drawImage(spikeSprite, sx - sz / 2, sy - sz / 2, sz, sz);
      } else {
        ctx.fillStyle = st.c;
        ctx.beginPath(); ctx.arc(sx, sy, st.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Sun: world-anchored disc + anamorphic streak + ghost chain.
    var sunSx = (CFG.SUN.x - cam.x) * cam.z + vw / 2;
    var sunSy = (CFG.SUN.y - cam.y) * cam.z + vh / 2;
    if (sunSx > -160 && sunSx < vw + 160 && sunSy > -160 && sunSy < vh + 160) {
      var gx = vw / 2 - sunSx, gy = vh / 2 - sunSy;
      var gl = Math.sqrt(gx * gx + gy * gy) || 1;
      var ghosts = [0.30, 0.55, 0.85, 1.20, 1.55];
      var gcols = ['#7fe8ff', '#ffd9a0', '#ff9ecf', '#9dffb0', '#8fb8ff'];
      for (var gi = 0; gi < ghosts.length; gi++) {
        var px = sunSx + gx / gl * 260 * ghosts[gi];
        var py = sunSy + gy / gl * 260 * ghosts[gi];
        var gr = 26 - gi * 3.5;
        var gg = ctx.createRadialGradient(px, py, 0, px, py, gr);
        gg.addColorStop(0, gcols[gi]);
        gg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.10 - gi * 0.012;
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(px, py, gr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Anamorphic horizontal streak.
      var sg = ctx.createLinearGradient(sunSx - 260, 0, sunSx + 260, 0);
      sg.addColorStop(0, 'rgba(255,240,200,0)');
      sg.addColorStop(0.5, 'rgba(255,240,200,0.55)');
      sg.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sunSx - 260, sunSy - 2.5, 520, 5);
      // Disc + glow.
      var glow = ctx.createRadialGradient(sunSx, sunSy, 0, sunSx, sunSy, 130);
      glow.addColorStop(0, 'rgba(255,250,230,0.95)');
      glow.addColorStop(0.18, 'rgba(255,220,150,0.55)');
      glow.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(sunSx, sunSy, 130, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff8e2';
      ctx.beginPath(); ctx.arc(sunSx, sunSy, 26, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Foreground dust bokeh + cinematic grade (vignette + grain).
  // `flash` (0..1) is a red edge flash on hull damage.
  function drawForeground(ctx, cam, vw, vh, t, frame, flash) {
    for (var i = 0; i < dust.length; i++) {
      var d = dust[i];
      var sx = wrap(d.x - cam.x * 1.12 + vw / 2, 2600);
      var sy = wrap(d.y - cam.y * 1.12 + vh / 2, 1500);
      if (sx < -30 || sx > vw + 30 || sy < -30 || sy > vh + 30) continue;
      var g = ctx.createRadialGradient(sx, sy, 0, sx, sy, d.r);
      g.addColorStop(0, d.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = d.a * (0.7 + 0.3 * Math.sin(t * 0.7 + i));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, d.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Cool grade only — no warm tint, the field stays cold and dark.
    var grade = ctx.createLinearGradient(0, 0, vw, vh);
    grade.addColorStop(0, 'rgba(20,60,90,0.03)');
    grade.addColorStop(1, 'rgba(0,0,0,0.04)');
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, vw, vh);
    // Vignette, slightly deeper so the edges fall to black.
    // Kept lighter (0.45) so the nebula stays visible right up
    // to the frame edges.
    var vg = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.42, vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(1,2,8,0.45)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, vw, vh);
    // Hull-damage flash: red from the edges, fading fast.
    if (flash > 0.01) {
      var fg = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.3, vw / 2, vh / 2, Math.max(vw, vh) * 0.72);
      fg.addColorStop(0, 'rgba(255,40,40,0)');
      fg.addColorStop(1, 'rgba(255,40,40,' + (0.5 * flash).toFixed(3) + ')');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, vw, vh);
    }
    // Film grain, animated tile offset (deterministic per frame).
    if (grainTile) {
      var ox = (frame * 13) % 160, oy = (frame * 29) % 160;
      ctx.globalAlpha = 0.45;
      for (var gy = -oy; gy < vh; gy += 160) {
        for (var gx = -ox; gx < vw; gx += 160) {
          ctx.drawImage(grainTile, gx, gy);
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  window.SD = window.SD || {};
  SD.sky = { build: build, draw: draw, drawForeground: drawForeground };
})();
