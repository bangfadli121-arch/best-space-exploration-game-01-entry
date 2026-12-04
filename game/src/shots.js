// STARLIGHT DRIFT — deterministic screenshot states.
// ?shot=start|play|discover|end (with &seed=1) freezes the game into a
// composed, readable frame for screenshots: fixed ship, camera, resources
// and log entries. Normal play never calls this; it only runs when the URL
// carries a shot query, so the live game is untouched.
import { planetById } from './world.js';

function setLog(game, entries) {
  game.log = entries.map((text, i) => ({
    text,
    kind: i === entries.length - 1 ? 'discovery' : 'info',
  }));
}

function placeShip(game, x, y, vx, vy, angle) {
  game.ship.x = x;
  game.ship.y = y;
  game.ship.vx = vx;
  game.ship.vy = vy;
  game.ship.angle = angle;
  game.ship.thrusting = true;
  game.ship.flame = 1;
  game.camera.x = Math.max(0, Math.min(3600 - 1280, x - 640));
  game.camera.y = Math.max(0, Math.min(2600 - 480, y - 240));
}

export function applyShot(game, name) {
  const world = game.world;
  game.frozen = true;
  const veskar = planetById(world, 'veskar');
  const thalassa = planetById(world, 'thalassa');
  const korvath = planetById(world, 'korvath');
  const myrrh = planetById(world, 'myrrh');
  const cinder = planetById(world, 'cinder');
  const pale = planetById(world, 'pale-echo');

  if (name === 'start') {
    // Title screen over the sector: ship docked by Haven Ring, visible in
    // the clear strip left of the title panel, mission brief in the log.
    game.mode = 'title';
    game.ship.x = world.station.x - 140;
    game.ship.y = world.station.y + 30;
    game.ship.angle = -0.5;
    game.camera.x = 200;
    game.camera.y = 1010;
    setLog(game, [
      'MISSION BRIEF — chart 6 worlds',
      'Stockpile 120 He-3 · 60 Titanium',
      'Dock at Haven Ring to win',
    ]);
    game.resources = { he3: 0, ti: 0, credits: 0 };
    game.fuel = 100;
    game.hull = 100;
    game.score = 0;
    game.time = 0;
    return;
  }

  if (name === 'play') {
    // Mid-flight burn past the ringed giant: two worlds charted, ore in the
    // hold, a course line to KORVATH, log mid-mission.
    game.mode = 'play';
    veskar.charted = true;
    thalassa.charted = true;
    game.resources = { he3: 46, ti: 34, credits: 240 };
    game.fuel = 64;
    game.hull = 88;
    game.score = 740;
    game.time = 187;
    game.discoveries = 2;
    game.navTarget = korvath;
    placeShip(game, korvath.x + 300, korvath.y + 100, -170, -25, Math.PI);
    // Frame the ringed giant centre-left, clear of the log panel.
    game.camera.x = 2320;
    game.camera.y = 480;
    setLog(game, [
      'VESKAR charted — rust deserts',
      '+26 Titanium · +12 He-3',
      'THALASSA charted — endless ocean',
      '+22 He-3 · +80 Credits',
      'Course set: KORVATH, 316 km',
      'Asteroid near — hull 88%',
    ]);
    return;
  }

  if (name === 'discover') {
    // The scan moment: ship close to MYRRH, scan ring at 70%, fresh
    // discovery at the top of the log.
    game.mode = 'play';
    veskar.charted = true;
    thalassa.charted = true;
    korvath.charted = true;
    myrrh.charted = false;
    game.resources = { he3: 96, ti: 44, credits: 430 };
    game.fuel = 71;
    game.hull = 92;
    game.score = 1290;
    game.time = 342;
    game.discoveries = 3;
    game.scan = { planet: myrrh, progress: 0.7 };
    game.navTarget = myrrh;
    placeShip(game, myrrh.x - 190, myrrh.y - 30, 60, 10, 0.2);
    setLog(game, [
      'VESKAR charted — rust deserts',
      'THALASSA charted — endless ocean',
      'KORVATH charted — helium clouds',
      '+48 He-3 · +120 Credits',
      'MYRRH in range — scanning…',
    ]);
    return;
  }

  if (name === 'end') {
    // Mission complete: every world charted, hold full, win screen up.
    game.mode = 'win';
    for (const planet of world.planets) planet.charted = true;
    game.resources = { he3: 150, ti: 74, credits: 630 };
    game.fuel = 42;
    game.hull = 81;
    game.score = 2840;
    game.time = 524;
    game.discoveries = 6;
    game.ship.x = world.station.x + 120;
    game.ship.y = world.station.y - 30;
    game.ship.angle = -0.4;
    game.camera.x = 0;
    game.camera.y = 1010;
    setLog(game, [
      'VESKAR charted — rust deserts',
      'THALASSA charted — endless ocean',
      'KORVATH charted — helium clouds',
      'MYRRH charted — xenocrystal spores',
      'CINDER charted — lava rivers',
      'PALE ECHO charted — the humming ice',
      'ALL WORLDS CHARTED — docked home',
    ]);
    return;
  }
}
