// config.js — one job: every tunable number, colour and world definition.
// Canvas is 1280x480 (the proven v3 frame). All positions are in canvas px
// unless marked as a fraction of W/H.
export const W = 1280;
export const H = 480;

export const PALETTE = {
  spaceTop: '#01040C',
  spaceBottom: '#060E1A',
  nebulaA: '#1A2A6C',
  nebulaB: '#3A1C71',
  planetMid: '#C8A97A',
  planetLight: '#E8D4A0',
  planetDark: '#8B6940',
  planetDeep: '#6B4A26',
  planetAtmo: '#FF9A5C',
  ring: 'rgba(190,160,110,0.65)',
  ringDark: 'rgba(60,40,20,0.5)',
  panel: 'rgba(5,15,30,0.72)',
  panelSoft: 'rgba(5,15,30,0.55)',
  border: '#1EC8C8',
  amber: '#FFC140',
  green: '#38E07B',
  teal: '#1EC8C8',
  ship: '#A8C0D8',
  shipDark: '#5F7A96',
  shipAccent: '#FF8040',
  beam: 'rgba(30,200,200,0.5)',
  beamGold: 'rgba(255,193,64,0.75)',
  textDim: '#7FB8C8',
  textGrey: '#8A9BA8',
  white: '#F2F6FA',
  danger: '#FF5A4E',
};

// The hero gas giant. Measured from the v3 cover (1-play-rich.jpg): at the
// centre column the disk spans y 18..479 — it bleeds top and bottom, so the
// true diameter is well over the 480px frame height. Opus's spec said 65% of
// canvas height, but that contradicts the v3 frame it told us to reproduce;
// the v3 disk is ~130% of frame height, so we use that.
export const HERO = {
  cx: 486, // 38% of W
  cy: 238, // ~50% of H
  r: 330, // diameter 660 = 137% of H (bleeds top/bottom, like v3)
  ringTilt: 18, // degrees; ring ellipse ry/rx = sin(18deg)
  ringReach: 1.55, // ring outer radius as a multiple of planet radius
};

export const SHIP_HOME = { x: 922, y: 346 }; // 72% W, 72% H (cover pose)
export const SHIP_LEN = 58; // ~4.5% of W

// The six worlds. `view` is the local scene the warp takes you to.
// flavour is the discovery-log line written when the world is charted.
export const WORLDS = [
  {
    id: 'veskar', name: 'VESKAR', kind: 'rock',
    flavour: 'rust deserts', he3: 12, ti: 26, credits: 40, score: 150,
    palette: { mid: '#B0703C', light: '#D89A62', dark: '#6E3A1C', deep: '#4A2410', atmo: '#FF7A4C' },
    radar: { x: 1090, y: 108 }, view: { cx: 486, cy: 238, r: 300 },
  },
  {
    id: 'thalassa', name: 'THALASSA', kind: 'ocean',
    flavour: 'endless ocean', he3: 22, ti: 0, credits: 80, score: 150,
    palette: { mid: '#3A7AB8', light: '#8AC4E8', dark: '#1C4A78', deep: '#123252', atmo: '#6AC4FF' },
    radar: { x: 1150, y: 330 }, view: { cx: 486, cy: 238, r: 300 },
  },
  {
    id: 'korvath', name: 'KORVATH', kind: 'gas',
    flavour: 'storm giant', he3: 48, ti: 4, credits: 60, score: 150,
    palette: { mid: '#C8A97A', light: '#E8D4A0', dark: '#8B6940', deep: '#6B4A26', atmo: '#FF9A5C' },
    radar: { x: 640, y: 240 }, view: { cx: 486, cy: 238, r: 330 },
  },
  {
    id: 'myrrh', name: 'MYRRH', kind: 'ice',
    flavour: 'frozen methane seas', he3: 18, ti: 14, credits: 50, score: 150,
    palette: { mid: '#A8C8D8', light: '#E8F2F8', dark: '#5F8AA8', deep: '#3A5A78', atmo: '#BFE8FF' },
    radar: { x: 880, y: 92 }, view: { cx: 486, cy: 238, r: 300 },
  },
  {
    id: 'cinder', name: 'CINDER', kind: 'lava',
    flavour: 'volcanic plains', he3: 20, ti: 20, credits: 55, score: 150,
    palette: { mid: '#4A3A34', light: '#7A5A48', dark: '#241A16', deep: '#120C0A', atmo: '#FF6A30' },
    radar: { x: 1060, y: 420 }, view: { cx: 486, cy: 238, r: 300 },
  },
  {
    id: 'haven', name: 'HAVEN RING', kind: 'station', locked: true,
    flavour: 'home station', he3: 0, ti: 0, credits: 0, score: 0,
    palette: { mid: '#C8A97A', light: '#E8D4A0', dark: '#8B6940', deep: '#6B4A26', atmo: '#FF9A5C' },
    radar: { x: 850, y: 240 }, view: { cx: 640, cy: 230, r: 150 },
  },
];

export const TUNE = {
  thrust: 150, // px/s^2
  boostMult: 2.1,
  turn: 3.4, // rad/s
  brake: 2.2, // velocity damping /s
  drag: 0.12,
  maxSpeed: 320,
  fuelThrust: 1.6, // per second of thrust
  fuelBoost: 3.4, // per second of boost
  fuelWarp: 12,
  fuelIdle: 0.15,
  scanTime: 5, // seconds to chart a world
  scanReach: 140, // px beyond the world's disk edge: the scan ring
  mineTime: 2.2, // seconds per mining cycle
  mineReach: 120, // px beyond the disk edge: the mining ring
  mineHe3: 6, // per cycle
  mineHull: 1, // hull lost per cycle (risk)
  warpTime: 1.6, // seconds of warp effect
  asteroidHits: 8, // hull lost per asteroid hit
  cacheFuel: 25,
  cacheScore: 40,
  winBonus: 300,
  startFuel: 100,
  startHull: 100,
  maxHe3: 120,
  maxTi: 60,
};

export const LOG_FLAVOUR = {
  veskar: 'VESKAR charted — rust deserts',
  thalassa: 'THALASSA charted — endless ocean',
  korvath: 'KORVATH charted — storm giant',
  myrrh: 'MYRRH charted — frozen methane seas',
  cinder: 'CINDER charted — volcanic plains',
  haven: 'HAVEN RING reached — sector complete',
};
