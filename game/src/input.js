// Ashfall Isle — keyboard and mouse. Writes into one shared `keys` object
// and one `pointer` object; the game loop reads them, nothing else does.
export function createInput(canvas) {
  const keys = {};
  const pointer = { x: 0, y: 0, down: false, clicked: false };

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    keys[e.code] = true;
  };
  const up = (e) => {
    keys[e.code] = false;
  };
  const blur = () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    pointer.down = false;
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);

  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.down = true;
    pointer.clicked = true;
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return { keys, pointer };
}

/** True while any of the given codes is held. */
export function anyKey(keys, ...codes) {
  return codes.some((c) => keys[c]);
}

/** Movement vector from WASD / arrows, normalised. */
export function moveVector(keys) {
  let x = 0;
  let y = 0;
  if (keys.KeyA || keys.ArrowLeft) x -= 1;
  if (keys.KeyD || keys.ArrowRight) x += 1;
  if (keys.KeyW || keys.ArrowUp) y -= 1;
  if (keys.KeyS || keys.ArrowDown) y += 1;
  const len = Math.hypot(x, y);
  if (len > 0) { x /= len; y /= len; }
  return { x, y };
}
