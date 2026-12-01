// Emberwood — input.js: keyboard and mouse, kept in one place. The game
// reads only this object's edges and held keys; nothing else touches the
// DOM events, so play-testing can drive the game by poking this state.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // edges: consumed by the game each step
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false, // edge: a fresh left click this step
    wheel: 0,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'action', KeyE: 'interact', KeyQ: 'eat',
    Digit1: 'build1', Digit2: 'build2', Digit3: 'build3', Digit4: 'build4', Digit5: 'build5',
    KeyC: 'craft', KeyF: 'torch', KeyP: 'pause', KeyM: 'mute',
    KeyR: 'restart', Enter: 'confirm',
  };

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (e) => {
    const name = KEYMAP[e.code];
    if (!name) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) {
      input.keys.add(name);
      input.pressed.add(name);
    }
  });
  window.addEventListener('keyup', (e) => {
    const name = KEYMAP[e.code];
    if (name) input.keys.delete(name);
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const p = canvasPos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.clicked = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });

  // Called once per simulation step after the game has read the edges.
  input.endStep = function endStep() {
    input.pressed.clear();
    input.clicked = false;
  };

  input.held = function held(name) {
    return input.keys.has(name);
  };
  input.hit = function hit(name) {
    return input.pressed.has(name);
  };
  return input;
}
