// Boot + game loop: requestAnimationFrame with clamped delta, fixed world steps,
// mouse-world projection for click-to-thrust, and the window.__game test hook.
import { createWorld, stepWorld, resetWorld, sellData, buyUpgrade, spawnMeteorShower, SCREEN_TITLE, SCREEN_PLAY } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot') || '';
let paused = false; // frozen by ?shot= staging so the captured moment holds still

const canvas = document.getElementById('game');
const state = createWorld(seed);
const audio = createAudio();
const renderer = createRenderer(canvas, state, audio);
const input = createInput(canvas, () => audio.unlock());

// mouse position projected onto the play plane (y = 0) for click-to-thrust
const raycaster = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function updateMouseWorld() {
  if (!input.state.mouseThrust) return;
  const ndc = new THREE.Vector2(
    (input.state.mouseX / window.innerWidth) * 2 - 1,
    -(input.state.mouseY / window.innerHeight) * 2 + 1,
  );
  // camera is owned by the renderer; rebuild the ray from the live camera
  raycaster.setFromCamera(ndc, renderer.camera);
  const hit = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(plane, hit)) input.state.mouseWorld = { x: hit.x, z: hit.z };
}

// title / end screens
function bind(id, fn) { const el = document.getElementById(id); if (el) el.addEventListener('click', () => { audio.unlock(); audio.click(); fn(); }); }
bind('startBtn', () => { resetWorld(state); renderer.setCamDist(42, 20); renderer.setCamSide(0); });
bind('retryBtn', () => { resetWorld(state); renderer.setCamDist(42, 20); renderer.setCamSide(0); });
bind('againBtn', () => { resetWorld(state); renderer.setCamDist(42, 20); renderer.setCamSide(0); });
bind('sellBtn', () => { sellData(state, audio); });
bind('closeDock', () => { state.dockOpen = false; });
bind('muteBtn', () => {
  audio.setMuted(!audio.isMuted());
  const b = document.getElementById('muteBtn');
  if (b) b.textContent = audio.isMuted() ? 'SOUND OFF' : 'SOUND ON';
});
document.querySelectorAll('#dockPanel [data-upgrade]').forEach((btn) => {
  btn.addEventListener('click', () => { buyUpgrade(state, btn.getAttribute('data-upgrade'), audio); refreshUpgrades(); });
});
function refreshUpgrades() {
  document.querySelectorAll('#dockPanel [data-upgrade]').forEach((btn) => {
    const id = btn.getAttribute('data-upgrade');
    const owned = state.upgrades[id];
    btn.disabled = owned || state.credits < 0;
    btn.textContent = owned ? 'INSTALLED' : btn.getAttribute('data-label');
  });
}
setInterval(refreshUpgrades, 500);

// screenshot staging (?shot=cover|scan|mine|win) — deterministic, no player input
let frames = 0;
if (shot) {
  const staged = stageShot(shot, state, renderer);
  state.screen = staged.screen;
  paused = true; // freeze the staged moment: scan/mine mid-action stays visible
  window.__shot = shot;
}

// main loop
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  dt = Math.min(dt, 0.1);
  input.poll();
  updateMouseWorld();
  if (!paused && state.screen === SCREEN_PLAY) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) { stepWorld(state, STEP, input.state, audio); acc -= STEP; n += 1; }
    if (n === 5) acc = 0;
  } else if (state.screen === SCREEN_TITLE) {
    state.time += dt;
    // cinematic title backdrop: the ship slowly orbits VESKAR while the
    // title card floats over it (resetWorld on LAUNCH restores the spawn).
    const v = state.worlds[0];
    const a = state.time * 0.06;
    state.ship.x = v.x + Math.cos(a) * 95;
    state.ship.z = v.z + Math.sin(a) * 95;
    state.ship.heading = -a - Math.PI / 2; // tangent to the orbit, nose-first
    state.ship.vx = 0; state.ship.vz = 0;
    renderer.setCamDist(28, 6); // close, near-level chase: ship + planet fill the frame
  }
  renderer.renderFrame(dt, input.state);
  frames += 1;
  if (frames === 3) window.__ready = true;
  if (frames % 30 === 0) window.__frames = frames;
}
requestAnimationFrame(frame);

// Test / automation hook: state, controls and helpers for the playtest script.
window.__game = {
  state, input: input.state, audio, renderer,
  start() { resetWorld(state); },
  juice: () => renderer.getJuice(),
  setInput(patch) { Object.assign(input.state, patch); },
  step(n) { for (let i = 0; i < n; i++) stepWorld(state, STEP, input.state, null); },
  pause(v) { paused = v; },
  clearInput() { Object.assign(input.state, { thrust: 0, turn: 0, boost: false, scan: false, mine: false, warpQueued: false, dockQueued: false, mouseThrust: false }); },
  teleport(x, z) { state.ship.x = x; state.ship.z = z; state.ship.vx = 0; state.ship.vz = 0; },
  spawnMeteors(n) { spawnMeteorShower(state, n || 3); },
  get ready() { return !!window.__ready; },
  get frames() { return frames; },
  get screen() { return state.screen; },
};
window.__gameVersion = 'v6-fadli';
