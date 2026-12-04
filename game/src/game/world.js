// Builds the sector: six chartable worlds from the config, the Haven Ring
// station and the drifting asteroid field.
import { PLANETS, STATION, ASTEROID_COUNT } from '../config.js';
import { AsteroidField } from '../render/asteroids.js';

export function buildWorld(seed) {
  const planets = PLANETS.map((p) => ({ ...p, charted: false }));
  const keepOut = [
    ...planets.map((p) => ({ x: p.x, y: p.y, r: p.radius })),
    { x: STATION.x, y: STATION.y, r: STATION.radius },
  ];
  return {
    planets,
    station: { ...STATION },
    asteroids: new AsteroidField(ASTEROID_COUNT, seed + 101, keepOut),
  };
}

export function planetById(world, id) {
  return world.planets.find((p) => p.id === id);
}

export function worldsCharted(world) {
  return world.planets.filter((p) => p.charted).length;
}

export function allCharted(world) {
  return world.planets.every((p) => p.charted);
}
