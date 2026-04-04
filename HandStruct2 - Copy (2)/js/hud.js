/**
 * HUD.js — Heads-Up Display
 * Manages: status badge, object count, coordinate readout, FPS
 */

export function createHUD() {
  const statusDot  = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');
  const objCount   = document.getElementById('object-count-badge');
  const xVal       = document.getElementById('coord-x');
  const yVal       = document.getElementById('coord-y');
  const zVal       = document.getElementById('coord-z');
  const fpsEl      = document.getElementById('fps-counter');
  const coordBox   = document.getElementById('coord-readout');

  let fpsFrames = 0, fpsLast = performance.now();

  function setStatus(state) {
    statusDot.className = '';
    const states = {
      init:     ['',         'Initialising'],
      camera:   ['',         'Camera Ready'],
      searching:['',         'Searching...'],
      tracking: ['tracking', 'Hand Detected'],
      live:     ['live',     'Tracking Live'],
      dual:     ['live',     '✌ Both Hands'],
      error:    ['error',    'Camera Error'],
    };
    const [cls, txt] = states[state] ?? ['', state];
    if (cls) statusDot.classList.add(cls);
    statusText.textContent = txt;
  }

  function setObjectCount(n) {
    if (objCount) objCount.textContent = `${n} object${n !== 1 ? 's' : ''}`;
  }

  function setCoords(x, y, z, visible = true) {
    if (xVal) xVal.textContent = x.toFixed(2);
    if (yVal) yVal.textContent = y.toFixed(2);
    if (zVal) zVal.textContent = z.toFixed(2);
    coordBox?.classList.toggle('visible', visible);
  }

  function tickFPS() {
    fpsFrames++;
    const now = performance.now();
    if (now - fpsLast >= 500) {
      const fps = Math.round((fpsFrames * 1000) / (now - fpsLast));
      if (fpsEl) fpsEl.textContent = `${fps} FPS`;
      fpsFrames = 0;
      fpsLast = now;
    }
  }

  return { setStatus, setObjectCount, setCoords, tickFPS };
}
