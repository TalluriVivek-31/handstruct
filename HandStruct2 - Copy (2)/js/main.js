/**
 * main.js — AR Creation System Bootstrap
 * Wires all modules together and runs the unified render loop.
 */

import { createScene, createRenderer, createLights, createCamera, setupResize } from './scene.js';
import { createObjectManager } from './ObjectManager.js';
import { createGhostManager   } from './GhostManager.js';
import { createHandTracker, parseResults } from './HandTracker.js';
import { createGestureDetector } from './GestureDetector.js';
import { createCursorRenderer  } from './CursorRenderer.js';
import { createModeManager, MODES } from './ModeManager.js';
import { createHUD  } from './HUD.js';
import { createToolbar } from './Toolbar.js';

// ── DOM ───────────────────────────────────────────────────────
const threeCanvas   = document.getElementById('three-canvas');
const handCanvas    = document.getElementById('hand-overlay');
const videoEl       = document.getElementById('webcam');
const loadingScreen = document.getElementById('loading-screen');
const loadingBar    = document.getElementById('loading-bar');
const loadingStatus = document.getElementById('loading-status');
const toastEl       = document.getElementById('toast');

// ── Toast ─────────────────────────────────────────────────────
let _toastTimer = null;
function showToast(msg, duration = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
}

// ── Loading bar ───────────────────────────────────────────────
let _step = 0;
const STEPS = 5;
function advance(msg) {
  _step++;
  loadingBar.style.width = Math.round((_step / STEPS) * 100) + '%';
  loadingStatus.textContent = msg;
}

// ── Main Init ─────────────────────────────────────────────────
function init() {
  advance('Creating 3D scene...');

  const scene    = createScene();
  const renderer = createRenderer(threeCanvas);
  const camera   = createCamera();
  const lights   = createLights(scene);
  setupResize(renderer, camera);
  advance('Setting up AR environment...');

  // Object management
  const objectManager = createObjectManager(scene, camera, onObjectsChanged);
  const ghostManager  = createGhostManager(scene);
  advance('Initialising gesture system...');

  // HUD
  const hud = createHUD();
  hud.setStatus('init');
  hud.setObjectCount(0);

  // Gesture detection
  const gestureDetector = createGestureDetector();

  // Mode manager
  const modeManager = createModeManager({
    objectManager,
    ghostManager,
    onModeChange: (mode) => {
      document.getElementById('toolbar-mode-label').textContent =
        mode === 'create' ? '✦ CREATE'
        : mode === 'edit' ? '◈ EDIT'
        : '↔ TRANSFORM';
      showToast(
        mode === 'create'    ? '✦ Create Mode — pinch to place' :
        mode === 'edit'      ? '◈ Edit Mode — pinch to select'  :
        '↔ Transform Mode — grab & move',
      );
    },
  });

  // Toolbar
  const toolbar = createToolbar({
    ghostManager,
    objectManager,
    modeManager,
    onAction: (type, payload) => {
      if (type === 'toast') showToast(payload);
    },
  });

  // Cursor overlay
  const cursor = createCursorRenderer(handCanvas);

  advance('Starting webcam...');

  // ── Current hand state ─────────────────────────────────────
  let latestGestures = { count: 0, hand: [], twoHand: null };
  let twoHandRef     = null;
  let handDetected   = false;

  // ── MediaPipe callback ─────────────────────────────────────
  function onHandResults(results) {
    const parsed   = parseResults(results);
    latestGestures = gestureDetector.detect(parsed.hands);

    if (latestGestures.count === 0) {
      if (handDetected) hud.setStatus('searching');
      handDetected = false;
      twoHandRef   = null;
    } else {
      handDetected = true;
      hud.setStatus(latestGestures.count >= 2 ? 'dual' : 'tracking');
    }

    // Update two-hand ref for cursor renderer
    if (latestGestures.twoHand) {
      if (twoHandRef === null) twoHandRef = latestGestures.twoHand.dist;
    } else {
      twoHandRef = null;
    }
  }

  // Start hand tracker
  try {
    createHandTracker(videoEl, onHandResults);
  } catch (e) {
    hud.setStatus('error');
    showToast('⚠ Camera error: ' + e.message);
    console.error('[HandStruct] tracker error:', e);
  }

  advance('Ready!');

  // ── Object change callback ─────────────────────────────────
  function onObjectsChanged() {
    hud.setObjectCount(objectManager.getAll().length);
    toolbar.refreshPanel();

    // Show coords if something selected
    const sel = objectManager.getSelected();
    if (sel) {
      const p = sel.mesh.position;
      hud.setCoords(p.x, p.y, p.z, true);
    } else {
      hud.setCoords(0, 0, 0, false);
    }
  }

  // ── Render Loop ───────────────────────────────────────────
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);
    const t  = clock.elapsedTime;

    // Animate accent light
    lights.accent.position.x = Math.cos(t * 0.6) * 5;
    lights.accent.position.z = Math.sin(t * 0.6) * 5;

    // Object glow tick
    objectManager.tick(dt);

    // Dispatch gestures to mode manager
    modeManager.tick(latestGestures, dt);

    // Update coord readout for selected object
    const sel = objectManager.getSelected();
    if (sel) {
      const p = sel.mesh.position;
      hud.setCoords(p.x, p.y, p.z, true);
    }

    // Draw cursor overlay
    const cursorData = latestGestures.hand.map(h => ({
      landmarks:     h.landmarks,
      pinching:      h.pinching,
      fingerCount:   h.fingerCount,
      fingerGesture: h.fingerGesture,
    }));
    cursor.draw(cursorData, latestGestures.twoHand, twoHandRef);

    // FPS
    hud.tickFPS();

    // Render
    renderer.render(scene, camera);
  }

  // ── Start ─────────────────────────────────────────────────
  setTimeout(() => {
    loadingScreen.classList.add('hidden');
    hud.setStatus('searching');
    animate();
    showToast('👋 HandStruct ready — show your hands!', 3000);
  }, 900);
}

try { init(); }
catch (err) { console.error('[HandStruct] fatal:', err); }
