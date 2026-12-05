// Screenshot staging: ?shot=cover|scan|mine|win. Each scene plays the real rules
// forward from a fresh world with a scripted autopilot, so the frame is what real
// play looks like and the same seed always gives the same frame.
import { WORLDS, STATION, ECONOMY } from './config.js';
import { stepWorld, resetWorld, SCREEN_TITLE, SCREEN_PLAY, SCREEN_WIN, SCREEN_OVER } from './world.js';

const STEP = 1 / 60;

function steerToward(state, tx, tz) {
  const s = state.ship;
  const want = Math.atan2(-(tz - s.z), tx - s.x);
  let dh = want - s.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  return { thrust: 1, turn: Math.max(-1, Math.min(1, dh * 1.6)), boost: Math.abs(dh) < 0.3 };
}

function flyTo(state, tx, tz, seconds, extra) {
  const input = { thrust: 0, turn: 0, boost: false, scan: false, mine: false, warpQueued: false, dockQueued: false, mouseThrust: false };
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const s = steerToward(state, tx, tz);
    Object.assign(input, s);
    if (extra) extra(input, i);
    stepWorld(state, STEP, input, null);
    if (state.screen !== SCREEN_PLAY) break;
  }
  return input;
}

// Cover: ship whole in frame as the hero, VESKAR as one supporting planet to the
// left, warm sun top-right, no ring/beam crossing the frame. We stage the state
// directly (2 worlds charted, log full, resources showing) and place the camera
// close behind the ship via a custom view.
export function stageShot(name, state, renderer) {
  resetWorld(state);
  state.screen = SCREEN_PLAY;
  // deterministic framing for every shot: camera snaps (no ease-in) and the
  // chase angle resets to straight-behind unless the shot overrides it.
  if (renderer) { renderer.setCamSide(0); renderer.setCamSnap(true); }
  if (name === 'cover') {
    // chart VESKAR + THALASSA for a rich HUD, give the ship a head start
    const v = state.worlds[0], t = state.worlds[1];
    for (const w of [v, t]) {
      w.charted = true; w.scanned = true; w.scanP = 1;
      state.chartedCount += 1; state.he3 += w.he3; state.ti += w.ti; state.data += 1; state.score += 220;
    }
    state.credits = 145;
    state.ship.x = 96; state.ship.z = 28; state.ship.heading = Math.atan2(-(v.z - 28), v.x - 96);
    state.ship.fuel = 78;
    // keep the hero ship unobstructed: clear rocks near the ship and its camera line
    for (const a of state.asteroids) {
      if (Math.hypot(a.x - 96, a.z - 28) < 62) a.hp = 0;
    }
    state.caches[0].taken = true; // matches the "Supply cache recovered" log line
    state.log.length = 0;
    state.log.push({ t: 96, text: 'THALASSA CHARTED — Storm Giant (+30 He-3, +8 Ti)' });
    state.log.push({ t: 88, text: 'Discovery: Lightning blooms in the violet cloud decks' });
    state.log.push({ t: 61, text: 'VESKAR CHARTED — Ocean World (+26 He-3, +10 Ti)' });
    state.log.push({ t: 54, text: 'Discovery: Glowfin shoals migrate under the ice shelf' });
    state.log.push({ t: 31, text: 'Supply cache recovered (+30 fuel, +40 score)' });
    state.log.push({ t: 12, text: 'SSV LUMEN launched from Haven Ring' });
    state.message = 'VESKAR CHARTED — Glowfin shoals migrate under the ice shelf';
    state.messageT = 99;
    if (renderer) {
      renderer.setCamDist(19, 9.5);
      // 3/4 chase: camera swings to the ship's right-rear so the glass canopy,
      // panel livery and side stripes read instead of a flat rear view.
      renderer.setCamSide(0.55);
      // warm sun fully inside the frame, upper-right: ahead of the ship and
      // to its right, so it never clips the top edge or crowds the planet.
      const h = state.ship.heading;
      const fx = Math.cos(h), fz = -Math.sin(h);
      const rx = Math.sin(h), rz = Math.cos(h);
      renderer.setSun(state.ship.x + fx * 520 + rx * 140, 120, state.ship.z + fz * 520 + rz * 140, 150);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'scan') {
    // fly to KORVATH and hold the scan at ~62% so the radar ring + progress show
    const w = state.worlds[2];
    flyTo(state, w.x - (w.size + 60), w.z, 14);
    state.ship.vx = 0; state.ship.vz = 0; // full stop: no drift into the planet
    const input = { thrust: 0, turn: 0, boost: false, scan: true, mine: false, warpQueued: false, dockQueued: false, mouseThrust: false };
    for (let i = 0; i < Math.floor(2.5 / STEP); i++) stepWorld(state, STEP, input, null);
    if (renderer) renderer.setCamDist(34, 15);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'mine') {
    // fly to a rich asteroid near MYRRH and fire the laser mid-burst
    const rock = state.asteroids.find((a) => a.rich) || state.asteroids[0];
    flyTo(state, rock.x - 34, rock.z, 12);
    state.ship.vx = 0; state.ship.vz = 0; // full stop: no collision with the rock
    const input = { thrust: 0, turn: 0, boost: false, scan: false, mine: true, warpQueued: false, dockQueued: false, mouseThrust: false };
    for (let i = 0; i < Math.floor(1.6 / STEP); i++) stepWorld(state, STEP, input, null);
    if (renderer) renderer.setCamDist(30, 14);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'boost') {
    // fly at full boost toward the next uncharted world and freeze mid-burn:
    // thruster flare + speed lines + FOV punch all live in this frame.
    // Stop well clear of the planet (200u) so it reads as a destination, not
    // a wall, and clear rocks near the ship so none whites out the camera.
    const w = state.worlds.find((ww) => !ww.charted) || state.worlds[0];
    flyTo(state, w.x - (w.size + 200), w.z + 60, 4, (input) => { input.boost = true; });
    state.ship.vx = 0; state.ship.vz = 0;
    for (const a of state.asteroids) {
      if (Math.hypot(a.x - state.ship.x, a.z - state.ship.z) < 60) a.hp = 0;
    }
    state.boosting = true; // frozen for the shot: render keys juice off this
    state.message = 'BOOST — ion drive at full burn';
    state.messageT = 99;
    if (renderer) { renderer.setCamDist(22, 10); renderer.setCamSide(0.4); }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'win') {
    // chart everything, fill the holds, dock at Haven Ring — the win screen
    for (const w of state.worlds) {
      if (!w.charted) { w.charted = true; w.scanned = true; w.scanP = 1; state.chartedCount += 1; state.he3 += w.he3; state.ti += w.ti; state.data += 1; state.score += 220; }
    }
    state.he3 = 132; state.ti = 68; state.credits = 260; state.score = 2840;
    for (const c of state.caches) c.taken = true; // every order done on the win frame
    state.ship.x = STATION.x + 40; state.ship.z = STATION.z + 30;
    state.ship.heading = Math.atan2(-(STATION.z - state.ship.z), STATION.x - state.ship.x);
    state.screen = SCREEN_WIN;
    if (renderer) renderer.setCamDist(30, 14);
    state.log.length = 0;
    state.log.push({ t: 412, text: 'Docked at Haven Ring — survey complete! Final score 2840' });
    state.log.push({ t: 388, text: 'PALE ECHO CHARTED — Ice World (+20 He-3, +12 Ti)' });
    state.log.push({ t: 341, text: 'CINDER CHARTED — Volcanic World (+14 He-3, +22 Ti)' });
    return { screen: SCREEN_WIN };
  }
  // default: title after a few seconds of drift
  for (let i = 0; i < Math.floor(5 / STEP); i++) {
    stepWorld(state, STEP, { thrust: 0, turn: 0, boost: false, scan: false, mine: false, warpQueued: false, dockQueued: false, mouseThrust: false }, null);
  }
  return { screen: SCREEN_TITLE };
}
