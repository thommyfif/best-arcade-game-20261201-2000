// STARLIGHT SALVAGE — input.
//
// One verb set, every input type: keyboard (arrows / WASD + Space), mouse
// and touch (tap the top or bottom half to change lane, tap the DASH pad to
// dash, tap anywhere on the title / game-over screens to start again).
// Pointer positions are kept in logical world coordinates so the canvas can
// scale and letterbox freely.

export function makeInput(canvas) {
  const input = {
    up: false, // edge-triggered: true for one frame after the press
    down: false,
    dash: false,
    start: false, // tap / Space on a menu screen
    pointerX: 0,
    pointerY: 0,
    pointerDown: false,
    // Where the pointer is in world space, updated on every pointer event.
    worldX: 0,
    worldY: 0,
  };

  // The canvas is scaled to fit the window; this maps a client point back
  // into the 960x540 world.
  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 960, rect.height / 540);
    const ox = (rect.width - 960 * scale) / 2;
    const oy = (rect.height - 540 * scale) / 2;
    input.worldX = (clientX - rect.left - ox) / scale;
    input.worldY = (clientY - rect.top - oy) / scale;
  }

  const KEYMAP = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    Space: 'dash',
    Enter: 'start',
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    const action = KEYMAP[e.code];
    if (!action || e.repeat) return;
    if (action === 'dash') {
      input.dash = true;
      input.start = true;
    } else if (action === 'start') {
      input.start = true;
    } else {
      input[action] = true;
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    toWorld(e.clientX, e.clientY);
    input.pointerDown = true;
    input.pointerX = input.worldX;
    input.pointerY = input.worldY;
    // Upper half of the play field = lane up, lower half = lane down.
    // A tap on a menu screen is a start tap instead.
    if (input.worldY < 270) input.up = true;
    else input.down = true;
    input.start = true;
  });

  canvas.addEventListener('pointermove', (e) => {
    toWorld(e.clientX, e.clientY);
  });

  window.addEventListener('pointerup', () => {
    input.pointerDown = false;
  });

  window.addEventListener('pointercancel', () => {
    input.pointerDown = false;
  });

  // The main loop calls this after each update so edge triggers fire once.
  input.consume = function consume() {
    input.up = false;
    input.down = false;
    input.dash = false;
    input.start = false;
  };

  return input;
}
