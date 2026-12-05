/* STARLIGHT DRIFT v4 — planet baker + renderer.
   Planets are shaded as SPHERES, not circles: albedo sampled on the
   sphere point (nx,ny,nz), baked Lambert day/night, a warm terminator
   band, an emissive night side (lava rivers, xenocrystals, city
   lights), a cloud layer with shadows, a sun-side limb crescent and
   a halo at 1.42x diameter. Baked once at load into offscreen
   sprites; runtime is a few drawImage calls per planet.
   v4 changes: the night floor is lifted (0.10 -> 0.16) and emissive
   crystal/lava runs hotter, so the dark worlds (MYRRH, CINDER)
   still read as places instead of black discs. */
(function () {
  'use strict';
  var R = SD.random, CFG = SD.data;
  var L = CFG.LIGHT;

  var baked = {};   // id -> {cv, size}
  var built = false;

  function hx(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mixc(a, b, t) {
    return [R.lerp(a[0], b[0], t), R.lerp(a[1], b[1], t), R.lerp(a[2], b[2], t)];
  }

  // Per-type albedo. Returns {c:[r,g,b], e:[r,g,b] emissive, water:0|1}.
  function albedo(def, nx, ny, nz, seed) {
    var f = R.fbm2(nx * 2.4 + nz * 1.3, ny * 2.4 - nz * 0.9, seed, 3);
    var f2 = R.fbm2(nx * 5 + 31, ny * 5 - 17, seed + 7, 3);
    var lo = hx(def.low || def.deep || def.b0 || '#333333');
    var mid = hx(def.mid || def.sea || def.b1 || '#666666');
    var hi = hx(def.high || def.shallow || def.b2 || '#999999');
    var c, e = [0, 0, 0], water = 0;
    if (def.type === 'desert') {
      var dune = R.fbm2(nx * 6, ny * 1.6, seed + 3, 3);
      c = mixc(lo, mid, R.sstep(0.3, 0.7, f));
      c = mixc(c, hi, R.sstep(0.55, 0.85, dune) * 0.7);
      if (f2 > 0.66) c = mixc(c, hx(def.basalt), R.sstep(0.66, 0.8, f2) * 0.8);
      if (Math.abs(ny) > 0.86) c = mixc(c, [235, 225, 205], R.sstep(0.86, 0.95, Math.abs(ny)));
    } else if (def.type === 'ocean') {
      var h = f;
      if (h < 0.42) c = mixc(hx(def.deep), hx(def.sea), R.sstep(0.3, 0.42, h));
      else if (h < 0.58) c = mixc(hx(def.sea), hx(def.shallow), R.sstep(0.42, 0.58, h));
      else if (h < 0.66) c = mixc(hx(def.shallow), hx(def.sand), R.sstep(0.58, 0.66, h));
      else c = mixc(hx(def.isle), hx(def.sand), 0.4);
      water = h < 0.58 ? 1 : 0;
    } else if (def.type === 'gas') {
      var band = Math.sin((ny * 5.2 + (f - 0.5) * 1.6) * Math.PI);
      var stops = [hx(def.b0), hx(def.b1), hx(def.b2), hx(def.b3), hx(def.b0)];
      var bi = R.clamp(((band * 0.5 + 0.5) * 4) | 0, 0, 3);
      var bt = (band * 0.5 + 0.5) * 4 - bi;
      c = mixc(stops[bi], stops[bi + 1], bt);
      // Great storm: warm oval at (0.28, 0.18).
      var sx = nx - 0.28, sy = (ny - 0.18) * 1.7;
      var sd = Math.sqrt(sx * sx + sy * sy);
      if (sd < 0.22) c = mixc(c, hx(def.storm), R.sstep(0.22, 0.08, sd) * 0.85);
    } else if (def.type === 'crystal') {
      c = mixc(lo, mid, R.sstep(0.3, 0.7, f));
      c = mixc(c, hi, R.sstep(0.6, 0.85, f2) * 0.6);
      if (f2 > 0.58) {
        var em = R.sstep(0.58, 0.78, f2);
        var cr = hx(def.crystal), bio = hx(def.bio);
        var pick = R.lattice((nx * 40) | 0, (ny * 40) | 0, seed) > 0.5 ? bio : cr;
        e = [pick[0] * em, pick[1] * em, pick[2] * em];
      }
    } else if (def.type === 'lava') {
      var rg = R.ridge2(nx * 3, ny * 3, seed + 5, 3);
      c = mixc(lo, mid, R.sstep(0.3, 0.7, f));
      c = mixc(c, hi, R.sstep(0.6, 0.85, f2) * 0.5);
      var crack = 1 - Math.abs(rg - 0.5) / 0.5;
      if (crack > 0.84) {
        var heat = R.sstep(0.84, 0.98, crack);
        var lc = mixc(hx(def.lavaDeep), hx(def.lavaMid), heat);
        lc = mixc(lc, hx(def.lava), heat * heat);
        c = lc;
        e = [lc[0] * 1.1, lc[1] * 1.1, lc[2] * 1.1];
      }
    } else { // ice
      c = mixc(lo, mid, R.sstep(0.3, 0.7, f));
      c = mixc(c, hi, R.sstep(0.55, 0.85, f2) * 0.8);
      var fis = R.ridge2(nx * 4 + 9, ny * 4 - 4, seed + 9, 3);
      if (fis > 0.72) c = mixc(c, hx(def.fissure), R.sstep(0.72, 0.9, fis) * 0.7);
      if (Math.abs(ny) > 0.8) c = mixc(c, [245, 250, 255], 0.5);
    }
    return { c: c, e: e, water: water };
  }

  function bakeOne(def, seed) {
    var S = def.rings ? 448 : 320;
    var cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    var cx = cv.getContext('2d');
    var img = cx.createImageData(S, S);
    var d = img.data;
    var half = S / 2;
    // Craters for the desert world (seeded, disc space).
    var craters = [];
    if (def.type === 'desert') {
      var cr = R.stream(seed + 77);
      for (var ci = 0; ci < 12; ci++) {
        var a = cr() * Math.PI * 2, rr = Math.sqrt(cr()) * 0.8;
        craters.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr, r: 0.03 + cr() * 0.06 });
      }
    }
    // Half-vector for the water / ice sun glint.
    var H = { x: L.x, y: L.y, z: L.z + 1 };
    var hl = Math.sqrt(H.x * H.x + H.y * H.y + H.z * H.z);
    H.x /= hl; H.y /= hl; H.z /= hl;
    for (var y = 0; y < S; y++) {
      var ny = (y - half) / half;
      for (var x = 0; x < S; x++) {
        var nx = (x - half) / half;
        var q = nx * nx + ny * ny;
        if (q > 1) continue;
        var nz = Math.sqrt(1 - q);
        var al = albedo(def, nx, ny, nz, seed);
        var dot = nx * L.x + ny * L.y + nz * L.z;
        var day = R.sstep(-0.05, 0.18, dot);
        // v4: night floor 0.16 (was 0.10) — dark worlds stay readable.
        var li = 0.16 + day * (0.22 + 0.78 * Math.max(0, dot));
        var r = al.c[0] * li, g = al.c[1] * li, b = al.c[2] * li;
        // Warm terminator band.
        var term = Math.exp(-((dot - 0.03) * (dot - 0.03)) / 0.0035);
        r += 255 * term * 0.15; g += 180 * term * 0.12; b += 110 * term * 0.08;
        // Blue night ambient, never black.
        var night = 1 - day;
        r += 10 * night; g += 15 * night; b += 32 * night;
        // Emissive night side (hotter in v4: 1 - day * 0.7).
        var em = 1 - day * 0.7;
        r += al.e[0] * em; g += al.e[1] * em; b += al.e[2] * em;
        // Water / ice specular sun glint.
        if (al.water || def.type === 'ice') {
          var sp = Math.pow(Math.max(0, nx * H.x + ny * H.y + nz * H.z), 60);
          r += 255 * sp * day * 0.9; g += 250 * sp * day * 0.9; b += 240 * sp * day * 0.9;
        }
        // Craters: dark bowl + sun-facing highlight arc.
        for (var k = 0; k < craters.length; k++) {
          var cr2 = craters[k];
          var dx = nx - cr2.x, dy = ny - cr2.y;
          var cdist = Math.sqrt(dx * dx + dy * dy);
          if (cdist < cr2.r) {
            var bowl = 1 - cdist / cr2.r;
            var shade = 0.72 + 0.28 * bowl;
            var hl2 = (dx * L.x + dy * L.y) / (cdist + 0.001);
            var rim = R.sstep(0.55, 0.95, cdist / cr2.r) * Math.max(0, hl2) * 0.5;
            r = r * shade + 200 * rim; g = g * shade + 170 * rim; b = b * shade + 130 * rim;
          }
        }
        // Cloud layer + cloud shadows (desert, ocean, gas, crystal).
        // Gas giants get broad, soft clouds so they read as bands, not blobs.
        if (def.type === 'desert' || def.type === 'ocean' || def.type === 'gas' || def.type === 'crystal') {
          var cs = def.type === 'gas' ? 1.5 : 2.6;
          var cAlpha = def.type === 'gas' ? 0.22 : 0.5;
          var cl = R.fbm2(nx * cs + 13.7, ny * cs - 7.2, seed + 41, 3);
          var ca = R.sstep(0.58, 0.78, cl) * cAlpha;
          if (ca > 0.01) {
            var clSh = R.fbm2((nx + 0.06) * cs + 13.7, (ny + 0.04) * cs - 7.2, seed + 41, 3);
            var sh = R.sstep(0.58, 0.78, clSh) * 0.35;
            var cli = 0.4 + 0.6 * day;
            var cw = 235 * cli;
            r = r * (1 - sh) * (1 - ca) + cw * ca;
            g = g * (1 - sh) * (1 - ca) + cw * ca;
            b = b * (1 - sh) * (1 - ca) + (240 * cli) * ca;
          }
        }
        var i = (y * S + x) * 4;
        d[i] = R.clamp(r, 0, 255); d[i + 1] = R.clamp(g, 0, 255); d[i + 2] = R.clamp(b, 0, 255);
        d[i + 3] = 255;
      }
    }
    cx.putImageData(img, 0, 0);
    // Post-pass: city lights on the desert night side + aurora on ice.
    if (def.type === 'desert') {
      var lr = R.stream(seed + 123);
      cx.globalCompositeOperation = 'lighter';
      for (var p = 0; p < 260; p++) {
        var a2 = lr() * Math.PI * 2, rr2 = Math.sqrt(lr()) * 0.92;
        var px = Math.cos(a2) * rr2, py = Math.sin(a2) * rr2;
        var pz = Math.sqrt(Math.max(0, 1 - rr2 * rr2));
        var dot2 = px * L.x + py * L.y + pz * L.z;
        if (dot2 < -0.12 && lr() < 0.5) {
          var sx = half + px * half, sy = half + py * half;
          cx.fillStyle = 'rgba(255,190,110,0.9)';
          cx.fillRect(sx, sy, 1.6, 1.6);
        }
      }
      cx.globalCompositeOperation = 'source-over';
    }
    if (def.type === 'ice') {
      cx.globalCompositeOperation = 'lighter';
      for (var ai = 0; ai < 3; ai++) {
        var ag = cx.createLinearGradient(0, half * 0.25, 0, half * 0.75);
        ag.addColorStop(0, 'rgba(95,255,138,0)');
        ag.addColorStop(0.5, 'rgba(95,255,138,0.20)');
        ag.addColorStop(1, 'rgba(95,138,255,0)');
        cx.fillStyle = ag;
        cx.beginPath();
        cx.ellipse(half, half * (0.3 + ai * 0.08), half * 0.9, half * 0.16, 0.15 * ai, 0, Math.PI * 2);
        cx.fill();
      }
      cx.globalCompositeOperation = 'source-over';
    }
    return { cv: cv, size: S };
  }

  function build() {
    if (built) return;
    built = true;
    var defs = CFG.WORLDS;
    for (var i = 0; i < defs.length; i++) {
      baked[defs[i].id] = bakeOne(defs[i], CFG.SEED + i * 131);
    }
  }

  function get(id) { build(); return baked[id]; }

  function drawRing(ctx, sx, sy, r, def, front) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.32);
    if (front) {
      ctx.beginPath();
      ctx.rect(-r * 2.1, -r * 0.1, r * 4.2, r * 2.1);
      ctx.clip();
    }
    ctx.strokeStyle = def.ring;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = r * 0.16;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.9, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = r * 0.06;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.9, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#241a12';
    ctx.lineWidth = r * 0.05;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.55, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Draw one planet at screen position (sx, sy) with screen radius r.
  function draw(ctx, def, sx, sy, r, t) {
    var b = get(def.id);
    // Outer halo at 1.42x diameter, atmosphere color.
    var halo = ctx.createRadialGradient(sx, sy, r * 0.9, sx, sy, r * 1.42);
    halo.addColorStop(0, def.atmo);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(sx, sy, r * 1.42, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // Back moons (KORVATH).
    if (def.rings) drawMoons(ctx, def, sx, sy, r, t, true);
    if (def.rings) drawRing(ctx, sx, sy, r, def, false);
    // Disc.
    ctx.drawImage(b.cv, sx - r, sy - r, r * 2, r * 2);
    // Sun-side limb crescent: thin bright atmosphere edge facing the sun.
    // v4: a touch brighter (0.85 -> 1.0 alpha on the core line).
    var ang = Math.atan2(L.y, L.x);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,244,220,1)';
    ctx.lineWidth = Math.max(1.5, r * 0.012);
    ctx.beginPath(); ctx.arc(sx, sy, r * 0.985, ang - 1.15, ang + 1.15); ctx.stroke();
    ctx.strokeStyle = def.atmo;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = Math.max(3, r * 0.03);
    ctx.beginPath(); ctx.arc(sx, sy, r * 0.99, ang - 1.0, ang + 1.0); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (def.rings) drawRing(ctx, sx, sy, r, def, true);
    if (def.rings) drawMoons(ctx, def, sx, sy, r, t, false);
  }

  function drawMoons(ctx, def, sx, sy, r, t, back) {
    var moons = [
      { orbit: 1.38, speed: 0.045, phase: 0.7, mr: 0.055, shade: '#8a8f9a' },
      { orbit: 1.62, speed: -0.03, phase: 2.4, mr: 0.04, shade: '#6a6f7d' }
    ];
    for (var i = 0; i < moons.length; i++) {
      var m = moons[i];
      var a = t * m.speed + m.phase;
      var behind = Math.sin(a) < 0;
      if (behind !== back) continue;
      var mx = sx + Math.cos(a) * r * m.orbit;
      var my = sy + Math.sin(a) * r * m.orbit * 0.42;
      ctx.fillStyle = m.shade;
      ctx.beginPath(); ctx.arc(mx, my, Math.max(2, r * m.mr), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(mx - r * m.mr * 0.3, my - r * m.mr * 0.3, Math.max(1, r * m.mr * 0.4), 0, Math.PI * 2); ctx.fill();
    }
  }

  window.SD = window.SD || {};
  SD.planets = { build: build, get: get, draw: draw };
})();
