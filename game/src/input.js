// STARLIGHT DRIFT — keyboard and mouse input.
// WASD / arrows thrust, Space brakes, E scans, M mutes, P pauses, R restarts,
// Enter starts. Clicking a planet sets it as the nav target; clicking empty
// space drops a waypoint marker. All state lives here; the game reads it.
export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    brake: false,
    scanPressed: false,
    confirmPressed: false,
    pausePressed: false,
    restartPressed: false,
    mutePressed: false,
    mouseX: 0, mouseY: 0,
    clickX: null, clickY: null,
    clicked: false,
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    Space: 'brake',
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const mapped = KEYMAP[event.code];
    if (mapped) {
      input[mapped] = true;
      event.preventDefault();
    } else if (event.code === 'KeyE') {
      input.scanPressed = true;
    } else if (event.code === 'Enter') {
      input.confirmPressed = true;
    } else if (event.code === 'KeyP') {
      input.pausePressed = true;
    } else if (event.code === 'KeyR') {
      input.restartPressed = true;
    } else if (event.code === 'KeyM') {
      input.mutePressed = true;
    }
  });

  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) input[mapped] = false;
  });

  window.addEventListener('blur', () => {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.brake = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.clickY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.clicked = true;
  });

  return input;
}

// Edge-triggered keys are consumed once per frame by the game loop.
export function consumeEdge(input) {
  const edges = {
    scan: input.scanPressed,
    confirm: input.confirmPressed,
    pause: input.pausePressed,
    restart: input.restartPressed,
    mute: input.mutePressed,
  };
  input.scanPressed = false;
  input.confirmPressed = false;
  input.pausePressed = false;
  input.restartPressed = false;
  input.mutePressed = false;
  return edges;
}

export function consumeClick(input) {
  if (!input.clicked) return null;
  input.clicked = false;
  const click = { x: input.clickX, y: input.clickY };
  input.clickX = null;
  input.clickY = null;
  return click;
}
