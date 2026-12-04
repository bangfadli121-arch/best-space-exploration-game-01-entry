// Planet painter: every world is a shaded sphere with a consistent light
// direction (top-left), a day/night terminator, an atmosphere glow, moving
// clouds, and surface detail per kind — craters, seas, lava, ice. Two
// inhabited worlds (VESKAR, THALASSA) show city lights on their night side.
// KORVATH gets detailed multi-band rings. Surfaces are pre-rendered once
// per planet (seeded), clouds drift on top at draw time.
import { mulberry32 } from '../rng.js';

// Light comes from the top-left, the same for every planet.
const LX = -0.55;
const LY = -0.62;

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

function surfaceCanvas(planet) {
  const R = planet.radius;
  const size = Math.ceil(R * 2 + 8);
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const rng = mulberry32(planet.seed * 7919 + 13);

  // Photographic grain: thousands of tiny light/dark speckles over the whole
  // disc, so the surface reads like a NASA photo instead of flat vector art.
  function addGrain(count, lightA, darkA) {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R * 0.97;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      const light = rng() < 0.5;
      c.fillStyle = light ? `rgba(255, 244, 224, ${lightA * (0.4 + rng() * 0.6)})` : `rgba(8, 8, 14, ${darkA * (0.4 + rng() * 0.6)})`;
      const r = 0.6 + rng() * 1.8;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Base sphere shading, lit from the top-left.
  const lg = c.createRadialGradient(
    cx + LX * R * 0.7, cy + LY * R * 0.7, R * 0.1,
    cx, cy, R,
  );
  lg.addColorStop(0, planet.light);
  lg.addColorStop(0.45, planet.base);
  lg.addColorStop(0.8, planet.mid);
  lg.addColorStop(1, planet.dark);
  c.fillStyle = lg;
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.fill();

  // Clip everything else to the disc.
  c.save();
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.clip();

  if (planet.kind === 'desert') {
    // Rust bands + craters.
    for (let i = 0; i < 9; i++) {
      const y = cy - R + (i / 8) * R * 2;
      c.fillStyle = i % 2 ? 'rgba(255, 190, 120, 0.10)' : 'rgba(60, 20, 8, 0.12)';
      c.fillRect(cx - R, y, R * 2, R * 0.22);
    }
    for (let i = 0; i < 26; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R * 0.92;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      const r = 2 + rng() * 7;
      c.fillStyle = 'rgba(40, 14, 6, 0.35)';
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255, 200, 140, 0.25)';
      c.beginPath(); c.arc(x - r * 0.25, y - r * 0.25, r * 0.45, 0, Math.PI * 2); c.fill();
    }
    // Dust storms: long soft streaks.
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = 'rgba(255, 170, 100, 0.16)';
      c.lineWidth = 5 + rng() * 9;
      c.beginPath();
      const y = cy - R * 0.6 + rng() * R * 1.2;
      c.moveTo(cx - R, y);
      c.bezierCurveTo(cx - R * 0.3, y - 14, cx + R * 0.3, y + 14, cx + R, y);
      c.stroke();
    }
    // Sand dunes: fine parallel ripples + rocky outcrops.
    for (let i = 0; i < 14; i++) {
      c.strokeStyle = `rgba(60, 28, 10, ${0.10 + rng() * 0.12})`;
      c.lineWidth = 1.2 + rng() * 1.6;
      c.beginPath();
      const y = cy - R * 0.8 + rng() * R * 1.6;
      c.moveTo(cx - R * 0.7, y);
      c.quadraticCurveTo(cx, y + (rng() - 0.5) * 16, cx + R * 0.7, y);
      c.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R * 0.8;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      c.fillStyle = 'rgba(52, 22, 8, 0.4)';
      c.beginPath();
      c.ellipse(x, y, 6 + rng() * 14, 3 + rng() * 6, rng() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  }

  if (planet.kind === 'ocean') {
    // Ocean swirls + polar cap + specular glint.
    for (let i = 0; i < 10; i++) {
      c.strokeStyle = `rgba(180, 225, 255, ${0.10 + rng() * 0.14})`;
      c.lineWidth = 4 + rng() * 10;
      c.beginPath();
      const y = cy - R * 0.7 + rng() * R * 1.4;
      c.moveTo(cx - R * 0.9, y);
      c.bezierCurveTo(cx - R * 0.3, y - 22 - rng() * 20, cx + R * 0.3, y + 22 + rng() * 20, cx + R * 0.9, y);
      c.stroke();
    }
    c.fillStyle = 'rgba(240, 250, 255, 0.85)';
    c.beginPath();
    c.ellipse(cx, cy - R * 0.94, R * 0.42, R * 0.16, 0, 0, Math.PI * 2);
    c.fill();
    const glint = c.createRadialGradient(cx + LX * R * 0.55, cy + LY * R * 0.55, 0, cx + LX * R * 0.55, cy + LY * R * 0.55, R * 0.35);
    glint.addColorStop(0, 'rgba(255,255,255,0.32)');
    glint.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glint;
    c.fillRect(cx - R, cy - R, R * 2, R * 2);
    // Fine cloud puffs over the ocean.
    for (let i = 0; i < 16; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R * 0.85;
      c.fillStyle = `rgba(235, 245, 255, ${0.10 + rng() * 0.14})`;
      c.beginPath();
      c.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 6 + rng() * 16, 3 + rng() * 6, rng() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  }

  if (planet.kind === 'gas') {
    // Wide turbulent bands + great storm oval.
    const bands = 13;
    for (let i = 0; i < bands; i++) {
      const y = cy - R + (i / (bands - 1)) * R * 2;
      const h = (R * 2) / bands;
      const tones = ['rgba(255, 226, 160, 0.30)', 'rgba(190, 140, 70, 0.28)', 'rgba(240, 200, 130, 0.22)', 'rgba(120, 80, 35, 0.25)'];
      c.fillStyle = tones[i % tones.length];
      c.fillRect(cx - R, y, R * 2, h);
      // Wavy band edge.
      c.strokeStyle = 'rgba(255, 240, 200, 0.18)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx - R, y + h * 0.5);
      for (let x = -R; x <= R; x += R / 6) {
        c.lineTo(cx + x, y + h * 0.5 + Math.sin(x * 0.05 + i * 2.1) * 4);
      }
      c.stroke();
    }
    // Great storm: brick-red oval with a lighter rim.
    c.save();
    c.translate(cx + R * 0.18, cy + R * 0.34);
    c.fillStyle = 'rgba(178, 74, 44, 0.85)';
    c.beginPath(); c.ellipse(0, 0, R * 0.30, R * 0.17, -0.12, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255, 190, 140, 0.5)';
    c.lineWidth = 3;
    c.beginPath(); c.ellipse(0, 0, R * 0.30, R * 0.17, -0.12, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(230, 120, 80, 0.6)';
    c.beginPath(); c.ellipse(0, 0, R * 0.18, R * 0.09, -0.12, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  if (planet.kind === 'spore') {
    // Mottled xenocrystal growths + glowing spore dots.
    for (let i = 0; i < 34; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R * 0.9;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      const r = 4 + rng() * 16;
      c.fillStyle = rng() < 0.5 ? 'rgba(8, 40, 18, 0.4)' : 'rgba(140, 230, 160, 0.28)';
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    for (let i = 0; i < 22; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R * 0.85;
      c.fillStyle = 'rgba(190, 255, 170, 0.8)';
      c.beginPath();
      c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.6 + rng() * 1.6, 0, Math.PI * 2);
      c.fill();
    }
    // Glowing crystal facets: sharp triangles with lit edges — MYRRH's signature.
    c.shadowColor = 'rgba(120, 255, 170, 0.8)';
    c.shadowBlur = 8;
    for (let i = 0; i < 9; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R * 0.75;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      const s = 5 + rng() * 11;
      const rot = rng() * Math.PI;
      c.fillStyle = 'rgba(150, 240, 180, 0.75)';
      c.beginPath();
      c.moveTo(x + Math.cos(rot) * s, y + Math.sin(rot) * s);
      c.lineTo(x + Math.cos(rot + 2.1) * s * 0.7, y + Math.sin(rot + 2.1) * s * 0.7);
      c.lineTo(x + Math.cos(rot + 4.2) * s * 0.7, y + Math.sin(rot + 4.2) * s * 0.7);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(220, 255, 230, 0.9)';
      c.lineWidth = 1;
      c.stroke();
    }
    c.shadowBlur = 0;
  }

  if (planet.kind === 'lava') {
    // Glowing lava rivers: jagged bright cracks on basalt.
    c.shadowColor = '#ff7a2a';
    c.shadowBlur = 12;
    for (let i = 0; i < 7; i++) {
      let x = cx - R + rng() * R * 0.4;
      let y = cy - R + rng() * R * 1.6;
      c.strokeStyle = rng() < 0.5 ? 'rgba(255, 122, 42, 0.9)' : 'rgba(255, 190, 80, 0.85)';
      c.lineWidth = 2.5 + rng() * 3;
      c.beginPath();
      c.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (rng() - 0.3) * R * 0.5;
        y += rng() * R * 0.35;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.shadowBlur = 0;
    for (let i = 0; i < 30; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R * 0.9;
      c.fillStyle = 'rgba(255, 140, 60, 0.75)';
      c.beginPath();
      c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + rng() * 2, 0, Math.PI * 2);
      c.fill();
    }
  }

  if (planet.kind === 'ice') {
    // Pale marbling + pressure ridges.
    for (let i = 0; i < 12; i++) {
      c.strokeStyle = `rgba(120, 160, 200, ${0.14 + rng() * 0.16})`;
      c.lineWidth = 3 + rng() * 8;
      c.beginPath();
      const y = cy - R * 0.8 + rng() * R * 1.6;
      c.moveTo(cx - R, y);
      c.bezierCurveTo(cx - R * 0.2, y - 18, cx + R * 0.2, y + 18, cx + R, y);
      c.stroke();
    }
    for (let i = 0; i < 18; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R * 0.9;
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath();
      c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + rng() * 3, 0, Math.PI * 2);
      c.fill();
    }
    const sheen = c.createRadialGradient(cx + LX * R * 0.5, cy + LY * R * 0.5, 0, cx + LX * R * 0.5, cy + LY * R * 0.5, R * 0.5);
    sheen.addColorStop(0, 'rgba(255,255,255,0.45)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sheen;
    c.fillRect(cx - R, cy - R, R * 2, R * 2);
    // Blue pressure cracks: PALE ECHO's signature, glowing faintly.
    c.shadowColor = 'rgba(120, 200, 255, 0.7)';
    c.shadowBlur = 5;
    for (let i = 0; i < 6; i++) {
      let x = cx - R + rng() * R * 1.2;
      let y = cy - R * 0.4 + rng() * R * 0.8;
      c.strokeStyle = 'rgba(90, 170, 235, 0.85)';
      c.lineWidth = 1.6 + rng() * 1.4;
      c.beginPath();
      c.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rng() - 0.2) * R * 0.45;
        y += rng() * R * 0.3;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.shadowBlur = 0;
  }

  // Photographic grain over the finished surface, before the terminator.
  addGrain(R * 2.6, 0.16, 0.14);

  c.restore();

  // Night side: soft photographic terminator from the fixed light direction.
  const tg = c.createLinearGradient(
    cx + LX * R * 1.4, cy + LY * R * 1.4,
    cx - LX * R * 1.4, cy - LY * R * 1.4,
  );
  tg.addColorStop(0, 'rgba(2, 4, 16, 0)');
  tg.addColorStop(0.5, 'rgba(2, 4, 16, 0.10)');
  tg.addColorStop(1, 'rgba(2, 4, 16, 0.5)');
  c.save();
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = tg;
  c.fillRect(cx - R, cy - R, R * 2, R * 2);
  c.restore();

  return { canvas: cv, size, cx, cy, seed: planet.seed };
}

// City lights on the night side, for inhabited worlds only. Drawn live (not
// baked) so they can twinkle slightly.
function drawCityLights(c, planet, sx, sy, t) {
  const rng = mulberry32(planet.seed * 331 + 7);
  const spots = [];
  for (let i = 0; i < 26; i++) spots.push({ a: rng() * Math.PI * 2, d: 0.35 + rng() * 0.55, r: 0.8 + rng() * 1.4, ph: rng() * 6 });
  c.save();
  c.beginPath();
  c.arc(sx, sy, planet.radius, 0, Math.PI * 2);
  c.clip();
  for (const s of spots) {
    // Night side only: opposite the light direction.
    const nx = Math.cos(s.a);
    const ny = Math.sin(s.a);
    if (nx * LX + ny * LY > -0.05) continue;
    const x = sx + nx * s.d * planet.radius;
    const y = sy + ny * s.d * planet.radius;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + s.ph);
    c.fillStyle = `rgba(255, 214, 130, ${0.75 * tw})`;
    c.beginPath();
    c.arc(x, y, s.r, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

export class PlanetRenderer {
  constructor(planets) {
    this.surfaces = new Map();
    for (const p of planets) this.surfaces.set(p.id, surfaceCanvas(p));
    this.cloudSeeds = new Map();
    for (const p of planets) {
      const rng = mulberry32(p.seed * 101 + 5);
      const clouds = [];
      for (let i = 0; i < 5; i++) {
        clouds.push({ a: rng() * Math.PI * 2, d: rng() * 0.55, w: 0.28 + rng() * 0.4, h: 0.07 + rng() * 0.08, speed: 0.02 + rng() * 0.05, alpha: 0.08 + rng() * 0.09 });
      }
      this.cloudSeeds.set(p.id, clouds);
    }
  }

  draw(ctx, planet, sx, sy, t, opts = {}) {
    const R = planet.radius;
    const surf = this.surfaces.get(planet.id);

    // Thin natural atmosphere glow (behind the disc).
    const glow = ctx.createRadialGradient(sx, sy, R * 0.92, sx, sy, R * 1.16);
    glow.addColorStop(0, hexA(planet.atmosphere, 0.18));
    glow.addColorStop(0.6, hexA(planet.atmosphere, 0.06));
    glow.addColorStop(1, hexA(planet.atmosphere, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, R * 1.16, 0, Math.PI * 2);
    ctx.fill();

    // Rings behind the planet (KORVATH only).
    if (planet.kind === 'gas') this.drawRings(ctx, sx, sy, R, false);

    // Baked surface.
    ctx.drawImage(surf.canvas, sx - surf.cx, sy - surf.cy);

    // Drifting clouds, clipped to the disc.
    if (planet.kind !== 'lava') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, R, 0, Math.PI * 2);
      ctx.clip();
      for (const cl of this.cloudSeeds.get(planet.id)) {
        const ang = cl.a + t * cl.speed;
        const x = sx + Math.cos(ang) * cl.d * R;
        const y = sy + Math.sin(ang) * cl.d * R * 0.7;
        ctx.fillStyle = `rgba(255, 255, 255, ${cl.alpha})`;
        ctx.beginPath();
        ctx.ellipse(x, y, R * cl.w * 0.5, R * cl.h, ang * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Rings in front of the planet (KORVATH only).
    if (planet.kind === 'gas') this.drawRings(ctx, sx, sy, R, true);

    // City lights on the night side of inhabited worlds.
    if (planet.id === 'veskar' || planet.id === 'thalassa') {
      drawCityLights(ctx, planet, sx, sy, t);
    }

    // Crisp rim light on the day side.
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, R, 0, Math.PI * 2);
    ctx.clip();
    const rim = ctx.createLinearGradient(sx + LX * R * 1.2, sy + LY * R * 1.2, sx - LX * R, sy - LY * R);
    rim.addColorStop(0, 'rgba(255,255,255,0.28)');
    rim.addColorStop(0.35, 'rgba(255,255,255,0)');
    rim.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rim;
    ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
    ctx.restore();

    // Charted marker: small cyan ring + check.
    if (planet.charted && !opts.hideMarker) {
      ctx.save();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(sx, sy, R + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  drawRings(ctx, sx, sy, R, front) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.32);
    ctx.scale(1, 0.30);
    const bands = [
      { r0: R * 1.25, r1: R * 1.55, a: 0.34 },
      { r0: R * 1.62, r1: R * 1.95, a: 0.5 },
      { r0: R * 2.02, r1: R * 2.28, a: 0.3 },
    ];
    for (const b of bands) {
      ctx.beginPath();
      if (front) ctx.arc(0, 0, (b.r0 + b.r1) / 2, 0, Math.PI);
      else ctx.arc(0, 0, (b.r0 + b.r1) / 2, Math.PI, Math.PI * 2);
      ctx.strokeStyle = `rgba(232, 205, 150, ${b.a})`;
      ctx.lineWidth = b.r1 - b.r0;
      ctx.stroke();
      ctx.beginPath();
      if (front) ctx.arc(0, 0, (b.r0 + b.r1) / 2, 0, Math.PI);
      else ctx.arc(0, 0, (b.r0 + b.r1) / 2, Math.PI, Math.PI * 2);
      ctx.strokeStyle = `rgba(120, 90, 40, ${b.a * 0.5})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export { shade };
