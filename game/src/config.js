// STARLIGHT DRIFT — tuning and world data.
// All numbers are hand-picked for this game: a 3600x2600 sector, six worlds to
// chart, one home station, and a fuel/hull economy that makes routing a decision.
export const VIEW_W = 1280;
export const VIEW_H = 480;
export const WORLD_W = 3600;
export const WORLD_H = 2600;

export const SHIP_ACCEL = 260; // px/s^2 while thrusting
export const SHIP_MAX_SPEED = 330; // px/s
export const SHIP_DRAG = 0.4; // 1/s exponential damping
export const SHIP_RADIUS = 14;

export const FUEL_MAX = 100;
export const FUEL_THRUST_DRAIN = 7; // per second of thrust
export const FUEL_BRAKE_DRAIN = 3;
export const FUEL_SOLAR_TRICKLE = 1.2; // per second, always
export const FUEL_SCAN_BONUS = 15; // solar scoop on every completed scan
export const FUEL_STATION_RATE = 30; // per second while docked near Haven Ring

export const HULL_MAX = 100;
export const HULL_ASTEROID_HIT = 7;
export const HULL_STATION_REPAIR = 12; // per second while docked

export const SCAN_RANGE = 120; // px beyond a planet's edge
export const SCAN_SECONDS = 1.4;
export const STATION_DOCK_RANGE = 190;

export const ASTEROID_COUNT = 26;

// Mission targets: chart every world, bring home enough ore, then dock.
export const MISSION = {
  he3Needed: 120,
  tiNeeded: 60,
  worldsNeeded: 6,
};

// Six original worlds. Positions are hand-placed so the map reads well at any
// zoom: the station sits centre-left, the gas giant far right, the ice moon up
// high, and the volcanic world down low behind the asteroid belt.
export const PLANETS = [
  {
    id: 'veskar', name: 'VESKAR', kind: 'desert', x: 820, y: 620, radius: 74,
    base: '#c96a2e', dark: '#7a3413', light: '#f2a35e', atmo: '#ff9a4d',
    blurb: 'Rust deserts under a thin amber sky.',
    yield: { he3: 12, ti: 26, credits: 60 }, value: 60,
    feature: 'craters',
  },
  {
    id: 'thalassa', name: 'THALASSA', kind: 'ocean', x: 1500, y: 420, radius: 88,
    base: '#1d6fb8', dark: '#0d3a66', light: '#6fc3f2', atmo: '#57b6ff',
    blurb: 'One endless ocean. Something glints below the waves.',
    yield: { he3: 22, ti: 8, credits: 80 }, value: 80,
    feature: 'waves',
  },
  {
    id: 'korvath', name: 'KORVATH', kind: 'gas giant', x: 2860, y: 700, radius: 150,
    base: '#d8a35a', dark: '#8a5a24', light: '#f5d9a0', atmo: '#ffcf7d',
    blurb: 'A banded giant. Scoop helium-3 from its high clouds.',
    yield: { he3: 48, ti: 4, credits: 120 }, value: 120,
    feature: 'bands', ring: true,
  },
  {
    id: 'myrrh', name: 'MYRRH', kind: 'jungle', x: 2150, y: 1560, radius: 82,
    base: '#2e8b57', dark: '#123f27', light: '#7ddba4', atmo: '#5fe08a',
    blurb: 'Canopy world. Xenocrystal spores drift in the air.',
    yield: { he3: 18, ti: 14, credits: 110 }, value: 110,
    feature: 'canopy',
  },
  {
    id: 'cinder', name: 'CINDER', kind: 'volcanic', x: 3050, y: 1980, radius: 70,
    base: '#8a1f1f', dark: '#3d0a0a', light: '#ff7a3c', atmo: '#ff5a2a',
    blurb: 'Lava rivers. Rich titanium, hotter than it looks.',
    yield: { he3: 20, ti: 30, credits: 90 }, value: 90,
    feature: 'lava',
  },
  {
    id: 'pale-echo', name: 'PALE ECHO', kind: 'ice moon', x: 1150, y: 2130, radius: 62,
    base: '#bcd6e8', dark: '#5f7f96', light: '#ffffff', atmo: '#a8d8f0',
    blurb: 'A frozen moon that hums when the sun hits it.',
    yield: { he3: 30, ti: 10, credits: 70 }, value: 70,
    feature: 'cracks',
  },
];

export const STATION = {
  name: 'HAVEN RING', x: 480, y: 1250, radius: 46,
  blurb: 'Home station. Dock here to refuel and repair.',
};

export const COLORS = {
  spaceTop: '#04060f',
  spaceBottom: '#0b1130',
  panel: 'rgba(8, 16, 38, 0.82)',
  panelEdge: '#2a4a7a',
  text: '#dfe9ff',
  dim: '#8fa3c8',
  accent: '#57e6ff',
  gold: '#ffd166',
  green: '#7ddba4',
  red: '#ff6b6b',
  he3: '#57e6ff',
  ti: '#ffb347',
  credits: '#ffd166',
};
