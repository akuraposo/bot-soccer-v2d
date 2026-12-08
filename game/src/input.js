// Keyboard and mouse input, read once a frame. Movement keys give a
// direction vector; action keys are edge-triggered (consumed by takeActions),
// so one press is one pass, one shot, one confirm.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;
export const ACTION_UPGRADE_SPEED = 16;
export const ACTION_UPGRADE_SHOT = 32;
export const ACTION_UPGRADE_STAMINA = 64;

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let clickPoint = null;
  let clickQueued = false;

  function keyToAction(code) {
    if (code === 'Space' || code === 'Enter') return ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') return ACTION_PAUSE;
    if (code === 'KeyX') return ACTION_PASS;
    if (code === 'Digit1') return ACTION_UPGRADE_SPEED;
    if (code === 'Digit2') return ACTION_UPGRADE_SHOT;
    if (code === 'Digit3') return ACTION_UPGRADE_STAMINA;
    return 0;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    const action = keyToAction(event.code);
    if (action) queued |= action;
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    clickPoint = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
      button: event.button,
    };
    clickQueued = true;
    if (event.button === 0) queued |= ACTION_CONFIRM;
  });

  return {
    /** Normalised movement direction from the held keys, or [0, 0]. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      if (x === 0 && y === 0) return [0, 0];
      const length = Math.hypot(x, y);
      return [x / length, y / length];
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    /** Shoot is held Space: the match reads it every frame for a charged shot. */
    shootHeld() {
      return held.has('Space');
    },
    /** Actions queued since the last take, then cleared. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** The latest mouse click in logical pitch coordinates, if any. */
    takeClick() {
      if (!clickQueued) return null;
      clickQueued = false;
      return clickPoint;
    },
  };
}
