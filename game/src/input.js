// Merapi Dawn Rescue — keyboard and mouse input: stick, throttle, rudder,
// flaps, pause and restart, plus mouse steering (hold and drag) and wheel
// throttle for players who fly with a mouse.
export function makeInput(canvas) {
  const input = {
    pitch: 0, roll: 0, rudder: 0, throttle: 0,
    flapsPressed: false,
    mouseSteer: false,
    mouseX: 0, mouseY: 0,
    anyKey: false,
    clicked: false,
  };
  const keys = {};

  function axis(neg, pos) {
    return (keys[pos] ? 1 : 0) - (keys[neg] ? 1 : 0);
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      input.anyKey = true;
      if (e.key === 'f' || e.key === 'F') input.flapsPressed = true;
    }
    keys[e.key.toLowerCase()] = true;
    keys[e.key] = true;
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
    keys[e.key] = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouseSteer = true;
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
    input.clicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouseSteer = false; });
  window.addEventListener('mousemove', (e) => {
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.throttle = e.deltaY < 0 ? 1 : -1;
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  input.poll = () => {
    // Arrow keys / WASD fly the plane; mouse drag steers toward the pointer.
    // Up / W pitches the nose up, so they are the positive side of the axis.
    let pitch = axis('arrowdown', 'arrowup') + axis('s', 'w');
    let roll = axis('arrowleft', 'arrowright') + axis('a', 'd');
    if (input.mouseSteer) {
      const cx = canvas.clientWidth / 2, cy = canvas.clientHeight / 2;
      roll = clamp((input.mouseX - cx) / (cx * 0.8), -1, 1);
      pitch = clamp((input.mouseY - cy) / (cy * 0.8), -1, 1);
    }
    input.pitch = clamp(pitch, -1, 1);
    input.roll = clamp(roll, -1, 1);
    input.rudder = axis('q', 'e');
    const thr = axis('control', 'shift') + axis('-', '=');
    input.throttleDelta = clamp(thr + (input.throttle || 0), -1, 1);
    input.throttle = 0;
    const flaps = input.flapsPressed;
    input.flapsPressed = false;
    return { pitch: input.pitch, roll: input.roll, rudder: input.rudder, throttle: input.throttleDelta, flaps };
  };

  input.consumeClick = () => {
    const c = input.clicked || input.anyKey;
    input.clicked = false;
    input.anyKey = false;
    return c;
  };

  input.isDown = (key) => !!keys[key];
  return input;
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
