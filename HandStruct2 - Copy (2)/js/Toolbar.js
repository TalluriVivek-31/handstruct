/**
 * Toolbar.js — Floating toolbar + mode bar + object panel
 * Manages: shape selection, action buttons, object list panel
 */

import { SHAPE_TYPES, SHAPE_ICONS, SHAPE_NAMES } from './ObjectFactory.js';

export function createToolbar({ ghostManager, objectManager, modeManager, onAction }) {
  // ── Shape buttons ─────────────────────────────────────────
  const shapes = [
    { type: SHAPE_TYPES.SPHERE,   icon: '🔵', label: 'Sphere'   },
    { type: SHAPE_TYPES.CUBE,     icon: '🟦', label: 'Cube'     },
    { type: SHAPE_TYPES.CONE,     icon: '🔺', label: 'Cone'     },
    { type: SHAPE_TYPES.CYLINDER, icon: '🟢', label: 'Cylinder' },
    { type: SHAPE_TYPES.TORUS,    icon: '⭕', label: 'Torus'    },
  ];

  let activeShape = SHAPE_TYPES.SPHERE;
  const shapeGroup = document.getElementById('shape-group');

  shapes.forEach(({ type, icon, label }) => {
    const btn = document.createElement('button');
    btn.className   = `tb-btn shape${type === activeShape ? ' active' : ''}`;
    btn.id          = `tb-shape-${type}`;
    btn.title       = `Create ${label}`;
    btn.setAttribute('aria-label', `Create ${label}`);
    btn.innerHTML   = `<span>${icon}</span><span class="tb-btn-label">${label}</span>`;
    btn.addEventListener('click', () => {
      selectShape(type);
      modeManager.setMode('create');
      onAction?.('mode', 'create');
    });
    shapeGroup.appendChild(btn);
  });

  function selectShape(type) {
    activeShape = type;
    ghostManager.setType(type);
    document.querySelectorAll('.tb-btn.shape').forEach(b => {
      b.classList.toggle('active', b.id === `tb-shape-${type}`);
    });
  }

  // ── Action buttons ─────────────────────────────────────────
  const actions = {
    copy:      document.getElementById('tb-copy'),
    paste:     document.getElementById('tb-paste'),
    duplicate: document.getElementById('tb-duplicate'),
    delete:    document.getElementById('tb-delete'),
    clearAll:  document.getElementById('tb-clear'),
  };

  actions.copy?.addEventListener('click', () => {
    if (objectManager.copySelected()) onAction?.('toast', '📋 Copied');
  });
  actions.paste?.addEventListener('click', () => {
    if (objectManager.paste()) onAction?.('toast', '📄 Pasted');
  });
  actions.duplicate?.addEventListener('click', () => {
    if (objectManager.duplicateById(objectManager.getSelectedId())) {
      onAction?.('toast', '✨ Duplicated');
    }
  });
  actions.delete?.addEventListener('click', () => {
    if (objectManager.getSelectedId() !== null) {
      objectManager.deleteSelected();
      onAction?.('toast', '🗑 Deleted');
    }
  });
  actions.clearAll?.addEventListener('click', () => {
    objectManager.clearAll();
    onAction?.('toast', '🧹 Cleared all');
  });

  // ── Mode bar ───────────────────────────────────────────────
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      modeManager.setMode(mode);
      onAction?.('mode', mode);
    });
  });

  // ── Keyboard shortcuts ─────────────────────────────────────
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    switch (e.key) {
      case 'c': case 'C': modeManager.setMode('create'); break;
      case 'e': case 'E': modeManager.setMode('edit');   break;
      case 't': case 'T': modeManager.setMode('transform'); break;
      case 'Delete': case 'Backspace':
        objectManager.deleteSelected();
        onAction?.('toast', '🗑 Deleted'); break;
      case 'd': case 'D':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const id = objectManager.getSelectedId();
          if (id !== null) { objectManager.duplicateById(id); onAction?.('toast', '✨ Duplicated'); }
        }
        break;
      case '1': selectShape(SHAPE_TYPES.SPHERE);   modeManager.setMode('create'); break;
      case '2': selectShape(SHAPE_TYPES.CUBE);     modeManager.setMode('create'); break;
      case '3': selectShape(SHAPE_TYPES.CONE);     modeManager.setMode('create'); break;
      case '4': selectShape(SHAPE_TYPES.CYLINDER); modeManager.setMode('create'); break;
      case '5': selectShape(SHAPE_TYPES.TORUS);    modeManager.setMode('create'); break;
    }
  });

  // ── Object panel ───────────────────────────────────────────
  const objList  = document.getElementById('object-list');

  function refreshPanel() {
    if (!objList) return;
    const all = objectManager.getAll();
    const selId = objectManager.getSelectedId();

    if (all.length === 0) {
      objList.innerHTML = `<div class="obj-panel-empty">No objects yet.<br>Press C to create.</div>`;
      return;
    }

    objList.innerHTML = '';
    all.forEach(obj => {
      const row = document.createElement('div');
      row.className = `obj-row${obj.id === selId ? ' selected' : ''}`;
      row.innerHTML = `
        <span class="obj-icon">${SHAPE_ICONS[obj.type]}</span>
        <div class="obj-info">
          <div class="obj-name">${obj.name}</div>
          <div class="obj-id">#${obj.id}</div>
        </div>
        <button class="obj-del" title="Delete" aria-label="Delete ${obj.name}">✕</button>
      `;
      row.addEventListener('click', (ev) => {
        if (ev.target.classList.contains('obj-del')) {
          objectManager.deleteById(obj.id);
        } else {
          objectManager.selectById(obj.id);
          modeManager.setMode('transform');
        }
      });
      objList.appendChild(row);
    });
  }

  return { refreshPanel, selectShape };
}
