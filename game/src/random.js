/* STARLIGHT DRIFT v4 — deterministic randomness.
   The whole game runs on seeded streams: no Math.random anywhere.
   Same seed + same inputs = byte-identical frames, so screenshots
   and grading replays are reproducible. */
(function () {
  'use strict';

  // mulberry32: small fast seeded PRNG.
  function stream(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Integer lattice hash -> [0, 1). The backbone of value noise.
  function lattice(ix, iy, seed) {
    var h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 974634211)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function sstep(lo, hi, x) {
    var t = clamp((x - lo) / (hi - lo), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Smooth 2D value noise in [0, 1].
  function noise2(x, y, seed) {
    var ix = Math.floor(x), iy = Math.floor(y);
    var fx = x - ix, fy = y - iy;
    var a = lattice(ix, iy, seed), b = lattice(ix + 1, iy, seed);
    var c = lattice(ix, iy + 1, seed), d = lattice(ix + 1, iy + 1, seed);
    var ux = smooth(fx), uy = smooth(fy);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  // Fractal Brownian motion: layered value noise, normalised to [0, 1].
  function fbm2(x, y, seed, octaves) {
    var v = 0, amp = 0.5, freq = 1, total = 0;
    for (var i = 0; i < octaves; i++) {
      v += amp * noise2(x * freq, y * freq, seed + i * 101);
      total += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return v / total;
  }

  // Ridged multifractal: sharp crests, good for filaments and cracks.
  function ridge2(x, y, seed, octaves) {
    var v = 0, amp = 0.5, freq = 1, total = 0;
    for (var i = 0; i < octaves; i++) {
      var n = noise2(x * freq, y * freq, seed + i * 57);
      v += amp * (1 - Math.abs(2 * n - 1));
      total += amp;
      amp *= 0.5;
      freq *= 2.11;
    }
    return v / total;
  }

  window.SD = window.SD || {};
  SD.random = {
    stream: stream, lattice: lattice, noise2: noise2,
    fbm2: fbm2, ridge2: ridge2,
    clamp: clamp, lerp: lerp, smooth: smooth, sstep: sstep
  };
})();
