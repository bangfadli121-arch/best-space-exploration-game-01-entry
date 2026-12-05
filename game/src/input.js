// Input: keyboard (WASD/arrows + Shift boost, E scan, F mine, J warp, Space dock),
// mouse (hold left = thrust toward cursor, wheel = zoom), and touch (left virtual
// joystick + big action buttons on the right). Exposes one flat state object.
export function createInput(canvas, onGesture) {
  const keys = new Set();
  const state = {
    thrust: 0, turn: 0, boost: false, scan: false, mine: false,
    warpQueued: false, dockQueued: false, mouseThrust: false, mouseX: 0, mouseY: 0,
    joyX: 0, joyY: 0, joyActive: false, touchMode: false,
  };
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  };

  function gesture() { if (onGesture) onGesture(); }
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    gesture();
    keys.add(e.code);
    if (e.code === 'KeyE') state.scan = true;
    if (e.code === 'KeyF') state.mine = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.boost = true;
    if (e.code === 'KeyJ') state.warpQueued = true;
    if (e.code === 'Space') { state.dockQueued = true; e.preventDefault(); }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyE') state.scan = false;
    if (e.code === 'KeyF') state.mine = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.boost = false;
  });
  window.addEventListener('blur', () => { keys.clear(); state.scan = false; state.mine = false; state.boost = false; });

  canvas.addEventListener('mousedown', (e) => { gesture(); state.mouseThrust = true; state.mouseX = e.clientX; state.mouseY = e.clientY; });
  window.addEventListener('mouseup', () => { state.mouseThrust = false; });
  window.addEventListener('mousemove', (e) => { state.mouseX = e.clientX; state.mouseY = e.clientY; });

  // Touch drag on the canvas steers toward the touch point (same path as mouse
  // thrust, so dragging anywhere on empty space flies the ship — the joystick
  // and the DOM buttons sit above the canvas and keep their own handlers).
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault(); gesture(); state.touchMode = true;
    const t = e.changedTouches[0]; state.mouseThrust = true; state.mouseX = t.clientX; state.mouseY = t.clientY;
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0]; state.mouseX = t.clientX; state.mouseY = t.clientY;
  }, { passive: false });
  const endTouch = () => { state.mouseThrust = false; };
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);

  // Touch: left half of the screen is the joystick, right side buttons are DOM.
  const joy = document.getElementById('joy');
  const knob = document.getElementById('joyKnob');
  let joyId = null, joyCx = 0, joyCy = 0;
  function joyPos(t) {
    const dx = t.clientX - joyCx, dy = t.clientY - joyCy;
    const len = Math.hypot(dx, dy), max = 52;
    const cl = len > max ? max / len : 1;
    state.joyX = (dx * cl) / max; state.joyY = (dy * cl) / max;
    if (knob) knob.style.transform = `translate(${dx * cl}px, ${dy * cl}px)`;
  }
  if (joy) {
    joy.addEventListener('touchstart', (e) => {
      e.preventDefault(); gesture(); state.touchMode = true;
      const t = e.changedTouches[0]; joyId = t.identifier;
      const r = joy.getBoundingClientRect(); joyCx = r.left + r.width / 2; joyCy = r.top + r.height / 2;
      joyPos(t); state.joyActive = true;
    }, { passive: false });
    joy.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === joyId) joyPos(t);
    }, { passive: false });
    const endJoy = (e) => {
      for (const t of e.changedTouches) if (t.identifier === joyId) {
        joyId = null; state.joyActive = false; state.joyX = 0; state.joyY = 0;
        if (knob) knob.style.transform = 'translate(0px, 0px)';
      }
    };
    joy.addEventListener('touchend', endJoy); joy.addEventListener('touchcancel', endJoy);
  }

  // DOM action buttons (work for mouse and touch).
  function bindButton(id, down, up) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); gesture(); down(); });
    if (up) {
      el.addEventListener('pointerup', up);
      el.addEventListener('pointerleave', up);
      el.addEventListener('pointercancel', up);
    }
  }
  bindButton('btnBoost', () => { state.boost = true; }, () => { state.boost = false; });
  bindButton('btnScan', () => { state.scan = true; }, () => { state.scan = false; });
  bindButton('btnMine', () => { state.mine = true; }, () => { state.mine = false; });
  bindButton('btnWarp', () => { state.warpQueued = true; });
  bindButton('btnDock', () => { state.dockQueued = true; });

  // Merge keyboard + joystick + mouse into thrust/turn each frame.
  function poll() {
    const up = keys.has('KeyW') || keys.has('ArrowUp');
    const down = keys.has('KeyS') || keys.has('ArrowDown');
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    state.thrust = up ? 1 : down ? -0.5 : 0;
    state.turn = (left ? 1 : 0) - (right ? 1 : 0);
    if (state.joyActive) {
      state.thrust = Math.max(state.thrust, -state.joyY);
      state.turn = state.turn - state.joyX;
    }
    state.thrust = Math.max(-0.6, Math.min(1, state.thrust));
    state.turn = Math.max(-1, Math.min(1, state.turn));
  }
  return { state, poll, keys };
}
