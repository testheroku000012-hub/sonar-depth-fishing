// SONAR DEPTH — keyboard + mouse input. Held keys are polled by the game loop
// (winch, steer, reel); discrete actions (ping, strike, shop, pause) fire as
// callbacks so a held key never machine-guns them.

export function createInput(canvas, handlers) {
  const held = new Set();
  const mouse = { x: 0, y: 0, down: false, inside: false };

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    held.add(key);
    handlers.onKeyDown?.(key, event);
  });
  window.addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (event) => { toGameCoords(event); mouse.inside = true; });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; mouse.down = false; });
  canvas.addEventListener('mousedown', (event) => {
    toGameCoords(event);
    mouse.down = true;
    handlers.onMouseDown?.(mouse.x, mouse.y);
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('touchstart', (event) => {
    const t = event.touches[0];
    if (t) { toGameCoords(t); mouse.down = true; handlers.onMouseDown?.(mouse.x, mouse.y); }
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    const t = event.touches[0];
    if (t) toGameCoords(t);
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', () => { mouse.down = false; });

  return {
    held,
    mouse,
    isDown(...keys) { return keys.some((k) => held.has(k)); },
  };
}
