// World data and tuning for STARLIGHT DRIFT. Gameplay is fixed by the brief:
// chart six worlds, stockpile 120 He-3 and 60 Titanium, then dock at Haven
// Ring. Rewards below are the same numbers the first entry paid out.

export const WORLD = { width: 3600, height: 2600 };

export const TARGETS = { he3: 120, ti: 60 };

export const SHIP = {
  accel: 300,          // px/s^2 while thrusting
  turnSpeed: 3.4,      // rad/s
  brake: 3.2,          // damping per second while braking
  drag: 0.12,          // passive damping per second
  maxSpeed: 360,
  radius: 16,
};

export const SCAN = {
  range: 130,          // extra px beyond a planet's radius to start a scan
  duration: 2.0,       // seconds to finish a scan
  fuelBonus: 18,       // fuel % restored by finishing a scan
  dockRange: 120,      // px from the station to auto-dock
};

export const FUEL = {
  start: 100,
  drainPerSecond: 2.4, // while thrusting
  slowRegen: 0.0,      // no free fuel: the route is the decision
};

export const HULL = {
  start: 100,
  asteroidHit: 8,
};

// kind drives the planet painter: desert | ocean | gas | spore | lava | ice
export const PLANETS = [
  {
    id: 'veskar', name: 'VESKAR', kind: 'desert', x: 1000, y: 700, radius: 118,
    blurb: 'rust deserts', he3: 12, ti: 26, credits: 60,
    base: '#b4552d', mid: '#8a3a20', light: '#e08a52', dark: '#4a1e10',
    atmosphere: '#ff9a5c', seed: 11,
  },
  {
    id: 'thalassa', name: 'THALASSA', kind: 'ocean', x: 1560, y: 1980, radius: 128,
    blurb: 'endless ocean', he3: 22, ti: 0, credits: 80,
    base: '#155e9e', mid: '#0d3f73', light: '#3fa7e8', dark: '#061f3d',
    atmosphere: '#5cc8ff', seed: 23,
  },
  {
    id: 'korvath', name: 'KORVATH', kind: 'gas', x: 2150, y: 720, radius: 208,
    blurb: 'helium clouds', he3: 48, ti: 4, credits: 120,
    base: '#c89a5a', mid: '#a67c3f', light: '#ecd096', dark: '#6e4c22',
    atmosphere: '#ffd98a', seed: 37,
  },
  {
    id: 'myrrh', name: 'MYRRH', kind: 'spore', x: 2760, y: 1520, radius: 112,
    blurb: 'xenocrystal spores', he3: 18, ti: 14, credits: 60,
    base: '#2e7d46', mid: '#1d5c31', light: '#6fca8a', dark: '#0c2f18',
    atmosphere: '#7dffb0', seed: 51,
  },
  {
    id: 'cinder', name: 'CINDER', kind: 'lava', x: 3120, y: 560, radius: 104,
    blurb: 'lava rivers', he3: 20, ti: 30, credits: 80,
    base: '#2b2320', mid: '#1a1412', light: '#5a3a2a', dark: '#0a0706',
    atmosphere: '#ff6a2a', seed: 67,
  },
  {
    id: 'pale-echo', name: 'PALE ECHO', kind: 'ice', x: 3300, y: 2140, radius: 96,
    blurb: 'humming ice', he3: 30, ti: 10, credits: 90,
    base: '#cfe3ee', mid: '#9db9cc', light: '#ffffff', dark: '#5d7d94',
    atmosphere: '#aee6ff', seed: 83,
  },
];

export const STATION = { x: 700, y: 900, radius: 64 };

export const ASTEROID_COUNT = 14;

// Palette shared by the HUD and the ship.
export const INK = {
  cyan: '#67e8f9',
  cyanDim: '#2e7d8c',
  amber: '#fbbf24',
  gold: '#f5c542',
  red: '#fb7185',
  green: '#4ade80',
  panel: 'rgba(7, 12, 30, 0.72)',
  panelBorder: 'rgba(103, 232, 249, 0.38)',
  text: '#dbeafe',
  muted: '#8ea3c2',
};
