// input.js — one job: keyboard and mouse, translated into game intents.
// WASD/arrows walk, Shift dashes, Space folds at a lever, hovering the
// garden previews the dotted route, click sets the gardener walking it
// (or folds, when the click lands on a lever).
// P pause, R restart, M mute, 1-8 jump between gardens.

export function makeInput(canvas, handlers) {
  const keys = new Set();
  const input = { x: 0, y: 0, dash: false };

  function refreshAxes() {
    input.x = (keys.has('d') || keys.has('arrowright') ? 1 : 0)
      - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    input.y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0)
      - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    input.dash = keys.has('shift');
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key))
      event.preventDefault();
    handlers.onAnyKey();
    if (event.repeat) return;
    if (key === ' ' || key === 'e') handlers.onFold();
    else if (key === 'p' || key === 'escape') handlers.onPause();
    else if (key === 'r') handlers.onRestart();
    else if (key === 'm') handlers.onMute();
    else if (/^[1-8]$/.test(key)) handlers.onSelectLevel(Number(key) - 1);
    else if (key === 'enter') handlers.onConfirm();
    keys.add(key);
    refreshAxes();
    if (input.x !== 0 || input.y !== 0) handlers.onManualMove();
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
    refreshAxes();
  });
  window.addEventListener('blur', () => { keys.clear(); refreshAxes(); });

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / rect.width) * canvas.width,
      ((event.clientY - rect.top) / rect.height) * canvas.height,
    ];
  };
  canvas.addEventListener('pointerdown', (event) => {
    handlers.onAnyKey();
    handlers.onCanvasClick(...toCanvas(event));
  });
  canvas.addEventListener('pointermove', (event) => {
    if (handlers.onHover) handlers.onHover(...toCanvas(event));
  });
  canvas.addEventListener('pointerleave', () => { if (handlers.onHover) handlers.onHover(-1, -1); });

  return input;
}
