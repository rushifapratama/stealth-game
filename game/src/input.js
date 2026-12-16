// input.js — keyboard and mouse state, translated into plain intentions
// the simulation can read: move vector, run, sneak, throw, interact.

export const input = {
  keys: new Set(),
  mouseX: 640,
  mouseY: 360,
  mouseDown: false,
  pressed: new Set(),
};

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export function attachInput(canvas, onAnyKey) {
  window.addEventListener('keydown', (event) => {
    if (PREVENT.has(event.code)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
    if (onAnyKey) onAnyKey(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouseDown = true;
    input.pressed.add('Mouse' + event.button);
    if (onAnyKey) onAnyKey('Mouse' + event.button);
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function wasPressed(code) {
  return input.pressed.has(code);
}

export function clearPressed() {
  input.pressed.clear();
}

export function moveVector() {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  const length = Math.hypot(x, y);
  if (length > 0) {
    x /= length;
    y /= length;
  }
  return { x, y };
}

export function wantsRun() {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
}

export function wantsSneak() {
  return input.keys.has('KeyC') || input.keys.has('ControlLeft') || input.keys.has('ControlRight');
}
