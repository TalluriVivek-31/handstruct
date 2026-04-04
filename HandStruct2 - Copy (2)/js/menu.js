/**
 * menu.js — Floating Mode-Selection Menu
 * Manages panel visibility, active mode state, callbacks.
 */

export const MODES = [
  {
    id:          'perspective',
    icon:        '◈',
    name:        'Perspective',
    badge:       null,
    placeholder: false,
  },
  {
    id:          'orthographic',
    icon:        '⬡',
    name:        'Ortho',
    badge:       null,
    placeholder: false,
  },
  {
    id:          'wave',
    icon:        '〜',
    name:        'Wave Deform',
    badge:       'SOON',
    placeholder: true,
  },
  {
    id:          'particles',
    icon:        '✦',
    name:        'Particle Field',
    badge:       'SOON',
    placeholder: true,
  },
];

export function createMenu(onModeChange) {
  const panel   = document.getElementById('menu-panel');
  const toggle  = document.getElementById('menu-toggle');
  const modeList = document.getElementById('mode-list');

  let isOpen      = false;
  let activeMode  = 'perspective';

  // ── Build mode buttons ────────────────────────────────────
  MODES.forEach((mode) => {
    const btn = document.createElement('button');
    btn.className = 'mode-btn' +
      (mode.placeholder ? ' placeholder' : '') +
      (mode.id === activeMode ? ' active' : '');
    btn.id        = `mode-btn-${mode.id}`;
    btn.setAttribute('aria-label', `Switch to ${mode.name} mode`);
    btn.dataset.mode = mode.id;

    btn.innerHTML = `
      <span class="mode-icon">${mode.icon}</span>
      <span class="mode-name">${mode.name}</span>
      ${mode.badge ? `<span class="mode-badge">${mode.badge}</span>` : ''}
    `;

    if (!mode.placeholder) {
      btn.addEventListener('click', () => selectMode(mode.id));
    }

    modeList.appendChild(btn);
  });

  // ── Toggle panel ──────────────────────────────────────────
  toggle.addEventListener('click', () => {
    isOpen = !isOpen;
    panel.classList.toggle('open', isOpen);
    toggle.classList.toggle('open', isOpen);
    toggle.setAttribute('aria-expanded', isOpen);
    toggle.textContent = isOpen ? '✕' : '⚡';
  });

  // ── Select mode ───────────────────────────────────────────
  function selectMode(id) {
    if (id === activeMode) return;
    activeMode = id;

    // Update button visual state
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === id);
    });

    // Notify caller
    onModeChange(id);
  }

  function getActiveMode() { return activeMode; }

  return { selectMode, getActiveMode };
}
