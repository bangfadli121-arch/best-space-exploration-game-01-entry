// Keyboard + mouse input. Keys are tracked by code so layouts don't matter;
// clicks on a world set the course, clicks elsewhere do nothing.
export function makeInput() {
  return {
    up: false, down: false, left: false, right: false,
    scanPressed: false,
    onKey: null,      // (code) => void — set by main.js for Enter/R/P/M
    onClick: null,    // (worldX, worldY) => void — set by main.js
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && !e.repeat) input.scanPressed = true;
    const mapped = KEYMAP[e.code];
    if (mapped) {
      input[mapped] = true;
      e.preventDefault();
    }
    if (['Enter', 'KeyR', 'KeyP', 'KeyM'].includes(e.code) && !e.repeat && input.onKey) {
      input.onKey(e.code);
    }
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) input[mapped] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (input.onClick) input.onClick(e);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
