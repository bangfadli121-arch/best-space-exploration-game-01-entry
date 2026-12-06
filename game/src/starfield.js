// starfield.js — one job: the space backdrop. Three star layers plus a faint
// nebula wash behind the planet. Generated once from a seed so screenshots
// are stable; drawn every frame (cheap: a few hundred dots).
import { PALETTE, W, H } from './config.js';
import { makeRng } from './rng.js';

export function makeBackdrop(seed) {
  const rng = makeRng(seed);
  const layers = [
    { n: 400, r: 0.5, a: 0.25, tint: '#FFFFFF' },
    { n: 150, r: 0.8, a: 0.5, tint: '#FFFFFF' },
    { n: 30, r: 1.2, a: 0.8, tint: '#C8D8FF' },
  ].map((L) => ({
    ...L,
    pts: Array.from({ length: L.n }, () => [rng() * W, rng() * H]),
  }));
  // Nebula blobs: 5 soft radial gradients, lower-left behind the planet,
  // plus one faint wash top-right so the right side is not raw black.
  const blobs = Array.from({ length: 5 }, (_, i) => ({
    x: 120 + rng() * 420,
    y: 240 + rng() * 200,
    r: 150 + rng() * 130,
    a: 0.08 + rng() * 0.05,
    c: i % 2 ? PALETTE.nebulaB : PALETTE.nebulaA,
  }));
  blobs.push({ x: 1080, y: 90, r: 220, a: 0.06, c: PALETTE.nebulaA });
  return { layers, blobs };
}

export function drawBackdrop(ctx, bd, planetBox) {
  // Deep space vertical gradient.
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETTE.spaceTop);
  g.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Nebula wash (subtle on purpose: a mood layer, not a feature).
  for (const b of bd.blobs) {
    const ng = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    ng.addColorStop(0, hexA(b.c, b.a));
    ng.addColorStop(1, hexA(b.c, 0));
    ctx.fillStyle = ng;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  // Stars, three depth layers. Skip dots that would sit on the bright planet
  // body (they add noise where the planet should be clean).
  for (const L of bd.layers) {
    ctx.fillStyle = L.tint;
    ctx.globalAlpha = L.a;
    for (const [x, y] of L.pts) {
      if (planetBox && inBox(x, y, planetBox)) continue;
      ctx.beginPath();
      ctx.arc(x, y, L.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function inBox(x, y, b) {
  return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
