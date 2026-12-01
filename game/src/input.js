// Keyboard + mouse, read once a frame. Movement keys give a direction, the mouse gives
// an aim point, clicks swing the axe, E eats a berry, 1/2/3 pick what to build, and a
// click while a build is picked places it. P pauses, Space/Enter confirms on menus.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let attackQueued = false;
  let mouse = { x: 0, y: 0 };
  let buildPick = null; // 'campfire' | 'wall' | 'torch' | null
  let placeQueued = false;
  let placeAt = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    if (event.key === 'e' || event.key === 'E') actions |= ACTION_EAT;
    if (event.key === '1') buildPick = 'campfire';
    if (event.key === '2') buildPick = 'wall';
    if (event.key === '3') buildPick = 'torch';
    if (event.key === 'Escape') buildPick = null;
  }
  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    if (buildPick) {
      placeQueued = true;
      placeAt = { x: mouse.x, y: mouse.y };
    } else {
      attackQueued = true;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    direction() {
      let dx = 0;
      let dy = 0;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      if (dx !== 0 && dy !== 0) {
        dx *= Math.SQRT1_2;
        dy *= Math.SQRT1_2;
      }
      return { dx, dy };
    },
    mouse() {
      return mouse;
    },
    takeAttack() {
      const queued = attackQueued;
      attackQueued = false;
      return queued;
    },
    takePlace() {
      if (!placeQueued) return null;
      placeQueued = false;
      return { type: buildPick, x: placeAt.x, y: placeAt.y };
    },
    buildPick() {
      return buildPick;
    },
    setBuildPick(type) {
      buildPick = type;
    },
    clearBuildPick() {
      buildPick = null;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
