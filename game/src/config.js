// AETHER DRIFT — configuration: worlds, targets, tuning. One job: constants.
// Six original worlds to chart; Haven Ring is the home station. Win = chart all six,
// hold 120 He-3 and 60 Titanium, then dock at Haven Ring.
export const GAME_NAME = 'AETHER DRIFT';
export const SHIP_NAME = 'SSV LUMEN';
export const TARGET_HE3 = 120;
export const TARGET_TI = 60;
export const WORLD_COUNT = 6;
export const STEP = 1 / 60;

export const SHIP = {
  accel: 46, boostAccel: 95, turn: 2.6, drag: 0.55, maxSpeed: 52, boostSpeed: 92,
  radius: 3.2, hullMax: 100, fuelMax: 100,
};

export const ECONOMY = {
  thrustFuel: 0.55, boostFuel: 2.4, scanFuel: 0.4, warpFuel: 8,
  scanSeconds: 4.0, scanRange: 110, mineRange: 46, dockRange: 34,
  mineHe3PerSec: 7, mineTiPerSec: 4, cacheFuel: 30, cacheScore: 40,
  chartScore: 220, dataValue: 18,
};

export const UPGRADES = [
  { id: 'engine', name: 'ION DRIVE Mk-II', cost: 120, desc: '+35% thrust' },
  { id: 'tank', name: 'FUEL TANK +40', cost: 90, desc: 'Max fuel 140' },
  { id: 'radar', name: 'LONG-RANGE RADAR', cost: 100, desc: 'Scan range +60' },
  { id: 'laser', name: 'MINING LASER Mk-II', cost: 110, desc: 'Mine 2x faster' },
];

// name, colour, size, orbit position, discovery flavour. Positions are fixed so
// every seed plays the same map; the RNG only varies texture detail and loot.
export const WORLDS = [
  { name: 'VESKAR', kind: 'Ocean World', color: 0x2f8fd0, accent: '#6fd2ff', size: 34, x: 190, z: -40, he3: 26, ti: 10, find: 'Glowfin shoals migrate under the ice shelf' },
  { name: 'THALASSA', kind: 'Storm Giant', color: 0x7a68c8, accent: '#c9b8ff', size: 52, x: -230, z: -190, he3: 30, ti: 8, find: 'Lightning blooms in the violet cloud decks' },
  { name: 'KORVATH', kind: 'Desert World', color: 0xd08a3e, accent: '#ffcf8a', size: 30, x: -40, z: 260, he3: 18, ti: 18, find: 'Glass dunes hide a buried riverbed' },
  { name: 'MYRRH', kind: 'Jungle World', color: 0x3fae62, accent: '#8affb0', size: 36, x: 300, z: 210, he3: 22, ti: 14, find: 'Canopy spores glow in a planet-wide chorus' },
  { name: 'CINDER', kind: 'Volcanic World', color: 0xb03a24, accent: '#ff9a5a', size: 28, x: -330, z: 120, he3: 14, ti: 22, find: 'Lava rivers braid across the basalt plains' },
  { name: 'PALE ECHO', kind: 'Ice World', color: 0xcfe6ef, accent: '#eafcff', size: 26, x: 60, z: -330, he3: 20, ti: 12, find: 'Frozen echoes sing under the white crust' },
];

export const STATION = { name: 'HAVEN RING', x: 0, z: 0 };
export const BLACKHOLE = { name: 'THE MAW', x: -180, z: -330, radius: 16, pullRadius: 170, pull: 34 };
export const CACHES = [
  { x: 120, z: 120 }, { x: -150, z: 60 }, { x: 40, z: -180 },
];
export const ASTEROID_COUNT = 42;
