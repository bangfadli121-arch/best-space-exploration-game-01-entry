/* STARLIGHT DRIFT v3 — deterministic random + value noise.
   No Math.random anywhere in the game: every stream is seeded, so two
   runs with the same seed produce byte-identical frames. */
(function () {
  'use strict';

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2(ix, iy, seed) {
    var h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 974634211)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  function smooth(t) { return t * t * (3 - 2 * t); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function vnoise(x, y, seed) {
    var ix = Math.floor(x), iy = Math.floor(y);
    var fx = x - ix, fy = y - iy;
    var a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
    var c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
    var ux = smooth(fx), uy = smooth(fy);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y, seed, oct) {
    var v = 0, amp = 0.5, f = 1, tot = 0;
    for (var i = 0; i < oct; i++) {
      v += amp * vnoise(x * f, y * f, seed + i * 101);
      tot += amp; amp *= 0.5; f *= 2.03;
    }
    return v / tot;
  }

  function ridged(x, y, seed, oct) {
    var v = 0, amp = 0.5, f = 1, tot = 0;
    for (var i = 0; i < oct; i++) {
      var n = vnoise(x * f, y * f, seed + i * 57);
      v += amp * (1 - Math.abs(2 * n - 1));
      tot += amp; amp *= 0.5; f *= 2.11;
    }
    return v / tot;
  }

  window.SD = window.SD || {};
  SD.rng = {
    mulberry32: mulberry32, hash2: hash2, vnoise: vnoise,
    fbm: fbm, ridged: ridged, smooth: smooth, clamp: clamp,
    lerp: lerp, sstep: sstep
  };
})();
