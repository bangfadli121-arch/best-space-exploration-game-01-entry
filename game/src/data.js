/* STARLIGHT DRIFT v4 — sector data.
   One sector, six worlds, one way home. Fly the scout LUMEN, chart
   all six worlds (120 He-3 + 60 Titanium in total), then dock at
   Haven Ring. Fuel is the clock: thrust burns it, boost burns it
   twice as fast, and three supply caches are the only refill out
   here — plan the route, don't just point and burn. */
(function () {
  'use strict';

  var SKY = '#060b1c';          // deep field — never pure black
  var SEED = 20261205;          // one seed for the whole build

  // One sun, one light direction, shared by planets, rings, moons
  // and hull: light comes from the upper right.
  var SUN = { x: 5050, y: 700 };
  var LIGHT = (function () {
    var l = { x: 0.58, y: -0.52, z: 0.62 };
    var m = Math.sqrt(l.x * l.x + l.y * l.y + l.z * l.z);
    return { x: l.x / m, y: l.y / m, z: l.z / m };
  })();

  var QUOTA = { he3: 120, ti: 60 };
  var SCAN_TIME = 6;            // seconds to chart one world
  var SCAN_RANGE = 240;         // extra reach beyond planet radius
  var DOCK_RANGE = 300;
  var CACHE_FUEL = 25;          // fuel a supply cache restores
  var CACHE_RADIUS = 70;        // pickup radius

  var WORLDS = [
    { id: 'VESKAR', name: 'VESKAR', sub: 'rust deserts', type: 'desert',
      x: 1000, y: 900, r: 300,
      he3: 12, ti: 26, cr: 0, score: 320,
      low: '#6b4a2f', mid: '#a9764a', high: '#d9a06b', dune: '#c98a52',
      basalt: '#4a3423', atmo: '#e8a054', accent: '#ffb36b' },
    { id: 'THALASSA', name: 'THALASSA', sub: 'endless ocean', type: 'ocean',
      x: 2300, y: 700, r: 260,
      he3: 22, ti: 0, cr: 80, score: 420,
      deep: '#06283f', sea: '#0e5f7a', shallow: '#2ea8b8', isle: '#7a9a6a',
      sand: '#d9c08a', atmo: '#7fd4e8', accent: '#6fd8ef' },
    { id: 'KORVATH', name: 'KORVATH', sub: 'helium clouds', type: 'gas',
      x: 3900, y: 1000, r: 520, rings: true,
      he3: 48, ti: 4, cr: 120, score: 550,
      b0: '#e8dcc0', b1: '#d9c8a8', b2: '#7fb8a8', b3: '#d9a06b',
      storm: '#b03a30', ring: '#d9cbb0', atmo: '#e8dcc0', accent: '#f0dcb0' },
    { id: 'MYRRH', name: 'MYRRH', sub: 'xenocrystal spores', type: 'crystal',
      x: 1400, y: 2300, r: 280,
      he3: 18, ti: 14, cr: 120, score: 380,
      low: '#2a1a4a', mid: '#6a4a9a', high: '#9a7fd4', crystal: '#ff5fd4',
      bio: '#5fff8a', atmo: '#b08aff', accent: '#ff7fe0' },
    { id: 'CINDER', name: 'CINDER', sub: 'lava rivers', type: 'lava',
      x: 3000, y: 2500, r: 240,
      he3: 20, ti: 20, cr: 100, score: 420,
      low: '#120a08', mid: '#3a1a12', high: '#7a5a4a', lavaDeep: '#c03010',
      lavaMid: '#ff6a20', lava: '#ffd880', atmo: '#ff8a50', accent: '#ffb060' },
    { id: 'PALE ECHO', name: 'PALE ECHO', sub: 'humming ice', type: 'ice',
      x: 4600, y: 2400, r: 300,
      he3: 30, ti: 10, cr: 210, score: 750,
      low: '#1a2a4a', mid: '#6a8ab8', high: '#dcefff', fissure: '#5fd4ff',
      auroraA: '#5fff8a', auroraB: '#5f8aff', atmo: '#bfe8ff', accent: '#cfeeff' }
  ];

  var HAVEN = { x: 2700, y: 1500, r: 90, name: 'HAVEN RING' };

  // Supply caches: glowing pods on the lanes between worlds. Flying
  // through one restores fuel — the route is a decision, not a dash.
  var CACHES = [
    { x: 1750, y: 1450, id: 'CACHE-1' },
    { x: 3300, y: 1750, id: 'CACHE-2' },
    { x: 4150, y: 1650, id: 'CACHE-3' }
  ];

  // One comet, on a slow fixed crossing of the sector.
  var COMET = { x0: 700, y0: 2700, x1: 5200, y1: 500, period: 240 };

  var SHIP = {
    length: 110,          // world units (~76px on screen at zoom 1)
    accel: 260, maxSpeed: 430, turn: 3.4, damping: 0.45,
    boostMul: 1.8, fuelDrain: 0.55   // % per second at full thrust
  };

  window.SD = window.SD || {};
  SD.data = {
    SKY: SKY, SEED: SEED, SUN: SUN, LIGHT: LIGHT, QUOTA: QUOTA,
    SCAN_TIME: SCAN_TIME, SCAN_RANGE: SCAN_RANGE, DOCK_RANGE: DOCK_RANGE,
    CACHE_FUEL: CACHE_FUEL, CACHE_RADIUS: CACHE_RADIUS,
    WORLDS: WORLDS, HAVEN: HAVEN, CACHES: CACHES, COMET: COMET, SHIP: SHIP
  };
})();
