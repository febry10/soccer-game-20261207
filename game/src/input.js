// Keyboard + mouse input for Garuda Strikers.
// One job: remember which keys and buttons are held, and where the mouse is.
// The game reads this state; this file never moves a player itself.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    // Edge-triggered actions, consumed by the game loop each tick.
    passPressed: false,
    shootPressed: false,
    pausePressed: false,
    restartPressed: false,
    startPressed: false,
  };

  const KEY_ACTIONS = {
    ' ': 'passPressed',
    j: 'passPressed',
    J: 'passPressed',
    k: 'shootPressed',
    K: 'shootPressed',
    x: 'shootPressed',
    X: 'shootPressed',
    p: 'pausePressed',
    P: 'pausePressed',
    Escape: 'pausePressed',
    r: 'restartPressed',
    R: 'restartPressed',
    Enter: 'startPressed',
  };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (e) => {
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      const action = KEY_ACTIONS[e.key];
      if (action) input[action] = true;
    }
    input.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  canvas.addEventListener('mousemove', (e) => {
    const pt = canvasPoint(e.clientX, e.clientY);
    input.mouse.x = pt.x;
    input.mouse.y = pt.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const pt = canvasPoint(e.clientX, e.clientY);
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.mouse.clickX = pt.x;
    input.mouse.clickY = pt.y;
    // A click on the pitch is a pass toward that spot.
    input.passPressed = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}

/** Read the movement keys as a unit vector (WASD or arrows). */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  if (len > 0) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

export function isSprinting(input) {
  return input.keys.has('Shift') || input.keys.has('shift');
}

/** Clear the edge-triggered flags after the game loop has read them. */
export function consumePresses(input) {
  input.passPressed = false;
  input.shootPressed = false;
  input.pausePressed = false;
  input.restartPressed = false;
  input.startPressed = false;
  input.mouse.clicked = false;
}
