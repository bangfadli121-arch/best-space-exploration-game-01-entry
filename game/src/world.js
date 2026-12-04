// STARLIGHT DRIFT — world generation.
// Builds the sector from config.js: three parallax star layers, soft nebulae,
// the six planets (each with seeded surface detail), the asteroid belt and the
// home station. Everything decorative is seeded, so the map is identical on
// every load; only the ship and particles move.
import {
  WORLD_W, WORLD_H, PLANETS, STATION, ASTEROID_COUNT,
} from './config.js';
import { mulberry32, range, pick } from './rng.js';

const NEBULA_COLORS = ['#3b2a6e', '#0e4a5e', '#6e2a3b', '#274a7a', '#4a2a5e'];

export function buildWorld() {
  const stars = [];
  const starRng = mulberry32(20261204);
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 90 + layer * 60;
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: starRng() * WORLD_W,
        y: starRng() * WORLD_H,
        layer,
        size: range(starRng, 0.6, 1.4 + layer * 0.5),
        twinkle: range(starRng, 0, Math.PI * 2),
        warm: starRng() < 0.25,
      });
    }
  }

  const nebulae = [];
  const nebRng = mulberry32(77);
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: nebRng() * WORLD_W,
      y: nebRng() * WORLD_H,
      radius: range(nebRng, 320, 640),
      color: pick(nebRng, NEBULA_COLORS),
      alpha: range(nebRng, 0.10, 0.20),
    });
  }

  const planets = PLANETS.map((def, index) => {
    const detailRng = mulberry32(1000 + index * 131);
    const spots = [];
    const spotCount = def.feature === 'bands' ? 0 : 9;
    for (let i = 0; i < spotCount; i += 1) {
      const a = detailRng() * Math.PI * 2;
      const d = detailRng() * def.radius * 0.72;
      spots.push({
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        r: range(detailRng, def.radius * 0.08, def.radius * 0.22),
        shade: detailRng() < 0.5 ? 'dark' : 'light',
        alpha: range(detailRng, 0.15, 0.45),
      });
    }
    const bands = [];
    if (def.feature === 'bands') {
      for (let i = 0; i < 7; i += 1) {
        bands.push({
          y: -def.radius * 0.8 + (i * def.radius * 1.6) / 6,
          h: range(detailRng, 6, 18),
          shade: i % 2 === 0 ? 'light' : 'dark',
          alpha: range(detailRng, 0.18, 0.4),
        });
      }
    }
    return {
      ...def,
      charted: false,
      scanProgress: 0,
      spots,
      bands,
      spin: range(detailRng, 0.02, 0.08),
      phase: detailRng() * Math.PI * 2,
    };
  });

  const asteroids = [];
  const astRng = mulberry32(4242);
  // A loose belt arcing between the inner worlds and Cinder, plus strays.
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    const belt = i < 18;
    const x = belt ? range(astRng, 1900, 3300) : range(astRng, 200, WORLD_W - 200);
    const y = belt ? range(astRng, 1250, 1750) : range(astRng, 200, WORLD_H - 200);
    const verts = [];
    const n = 7 + Math.floor(astRng() * 4);
    for (let v = 0; v < n; v += 1) {
      verts.push(range(astRng, 0.7, 1.25));
    }
    asteroids.push({
      x, y,
      radius: range(astRng, 12, 30),
      vx: range(astRng, -9, 9),
      vy: range(astRng, -7, 7),
      rot: range(astRng, 0, Math.PI * 2),
      rotSpeed: range(astRng, -0.4, 0.4),
      verts,
      shade: range(astRng, 0.35, 0.6),
      hitCooldown: 0,
    });
  }

  return {
    stars,
    nebulae,
    planets,
    asteroids,
    station: { ...STATION },
    time: 0,
  };
}

export function planetById(world, id) {
  return world.planets.find((p) => p.id === id);
}
