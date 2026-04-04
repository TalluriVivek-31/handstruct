/**
 * ModeManager.js — CREATE / EDIT / TRANSFORM state machine
 * + Universal finger gesture shortcuts:
 *   ☝  1 finger  → Move selected object (Hold 5s to Delete)
 *   ✌  2 fingers → Duplicate + move copy in direction of movement
 */

import { normToWorld } from './HandTracker.js';

export const MODES = {
  CREATE:    'create',
  EDIT:      'edit',
  TRANSFORM: 'transform',
};

const HINTS = {
  [MODES.CREATE]:
    '✊ Pinch to place  •  Select shape in toolbar',
  [MODES.EDIT]:
    '☝1 finger=move  •  🖖Hold 5s=delete  •  ✌2 fingers=duplicate',
  [MODES.TRANSFORM]:
    '☝1 finger=move  •  🖖Hold 5s=delete  •  ✌2 fingers=duplicate  •  ✌✌ Two hands=scale/rotate',
};

// Deletion hold duration (ms)
const DELETE_HOLD_MS = 5000;

export function createModeManager({
  objectManager,
  ghostManager,
  onModeChange,
  onToast,
}) {
  let currentMode = MODES.EDIT;

  // ── Transform state ───────────────────────────────────────
  let grabbing      = false;
  let grabOffset    = new THREE.Vector3();
  let twoHandRef    = null;
  let twoHandAngle0 = null;

  // ── Finger-gesture state ──────────────────────────────────
  let prevFingerGesture = 'none';   // track transitions
  let dupActive         = false;    // 2-finger duplicate in progress
  let dupObjId          = null;     // id of the temp duplicate
  let dupStartWorld     = null;     // starting position when dup began

  // ── Deletion hold state ──────────────────────────────────
  let deleteHoldTime    = 0;        // ms held
  let deleteActive      = false;    // currently holding an object
  let deleteTargetId    = null;     // which object we are threatening

  // ── Mode switch ───────────────────────────────────────────
  function setMode(mode) {
    if (mode === currentMode) return;
    currentMode = mode;

    if (mode !== MODES.CREATE) ghostManager.hide();
    if (mode !== MODES.TRANSFORM) {
      grabbing = false; twoHandRef = null; twoHandAngle0 = null;
    }

    cancelDuplicate();
    updateModeBar(mode);
    onModeChange?.(mode);
  }

  function getMode() { return currentMode; }
  function getHint() { return HINTS[currentMode]; }

  function updateDeleteProgress(dt, hand) {
    const wrap = document.getElementById('delete-progress-wrap');
    if (!deleteActive) {
      if (wrap) wrap.style.display = 'none';
      return;
    }

    if (wrap) {
      wrap.style.display = 'flex';
      // Landmarks are in [0, 1] screen space. Map to window pixels.
      wrap.style.left = (hand.tipNorm.x * window.innerWidth) + 'px';
      wrap.style.top  = (hand.tipNorm.y * window.innerHeight) + 'px';
    }

    const fill = document.getElementById('delete-fill');
    if (fill) {
      const progress = Math.min(1, deleteHoldTime / DELETE_HOLD_MS);
      // SVG dash offset: 164 is full circle
      const offset = 164 * (1 - progress);
      fill.style.strokeDashoffset = offset;
      
      if (progress > 0.8) {
        fill.style.animation = 'delete-ring-critical 0.4s infinite';
      } else {
        fill.style.animation = 'none';
      }
    }
  }

  // ── Duplicate helpers ─────────────────────────────────────
  function startDuplicate(sourceId, startWorld) {
    if (dupActive) return;
    const newObj = objectManager.duplicateById(sourceId);
    if (!newObj) return;
    dupObjId      = newObj.id;
    dupStartWorld = { ...startWorld };
    dupActive     = true;
    objectManager.selectById(dupObjId);
    onToast?.('✌ Duplicating — move to place');
  }

  function updateDuplicate(tipWorld) {
    if (!dupActive || dupObjId === null) return;
    const obj = objectManager.getAll().find(o => o.id === dupObjId);
    if (!obj) { cancelDuplicate(); return; }
    // Move duplicate to follow the two-finger tip
    obj.mesh.position.lerp(
      new THREE.Vector3(tipWorld.x, tipWorld.y, tipWorld.z), 0.25,
    );
  }

  function commitDuplicate() {
    dupActive     = false;
    dupObjId      = null;
    dupStartWorld = null;
  }

  function cancelDuplicate() {
    if (dupActive && dupObjId !== null) {
      objectManager.deleteById(dupObjId);
    }
    dupActive = false; dupObjId = null; dupStartWorld = null;
  }

  // ── Universal finger gesture router (called in EDIT + TRANSFORM) ─
  function handleFingerGestures(hand) {
    if (!hand) return;

    const fg           = hand.fingerGesture;   // 'none'|'one'|'two'|'three'|...
    const gestureChanged = fg !== prevFingerGesture;
    prevFingerGesture  = fg;

    const tipNorm  = hand.tipNorm;
    const tipWorld = hand.tipWorld;
    const inTrash  = isInTrashZone(tipNorm);

    // ── Show/hide finger indicator badge ────────────────────
    updateFingerBadge(hand.fingerCount, fg);



    // ── TWO fingers: duplicate + move ────────────────────────
    if (fg === 'two') {
      const selId = objectManager.getSelectedId();
      if (selId === null) return;

      if (gestureChanged) {
        // Fresh 2-finger gesture → start duplicate
        commitDuplicate(); // commit any in-progress dup first
        startDuplicate(selId, tipWorld);
      }

      updateDuplicate(tipWorld);
      return;
    }

    // Commit duplicate if we exit 2-finger gesture
    if (prevFingerGesture !== 'two' && dupActive) {
      commitDuplicate();
    }

    // ── ONE finger: direct move & hold-to-delete ────────────
    if (fg === 'one') {
      // 1. Always update hover state
      objectManager.updateHover(hand.ndc.x, hand.ndc.y);
      
      // 2. Try to select if this is a new gesture
      if (gestureChanged) {
        objectManager.trySelect(hand.ndc.x, hand.ndc.y);
      }

      const selected = objectManager.getSelected();
      const hovered  = objectManager.getHovered();
      const target   = selected || hovered;

      // 3. Movement: ONLY move if it was ALREADY selected
      if (selected) {
        selected.mesh.position.lerp(
          new THREE.Vector3(tipWorld.x, tipWorld.y, tipWorld.z), 0.20,
        );
      }

      // 4. Deletion timer: works on hovered or selected
      if (target) {
        if (deleteTargetId !== target.id) {
          deleteTargetId = target.id;
          deleteHoldTime = 0;
          deleteActive   = true;
        } else {
          // Continued in tick()
          deleteActive = true;
        }

        if (deleteHoldTime >= DELETE_HOLD_MS) {
          objectManager.deleteById(target.id);
          onToast?.('🗑 Object De-materialised');
          deleteActive   = false;
          deleteHoldTime = 0;
          deleteTargetId = null;
        }
      } else {
        deleteActive   = false;
        deleteHoldTime = 0;
        deleteTargetId = null;
      }

      return;
    }

    // Reset delete if not 1 finger
    if (fg !== 'one') {
      deleteActive = false;
      deleteHoldTime = 0;
    }

    // ── NONE / other: release / hover ────────────────────────
    if (dupActive) commitDuplicate();
    objectManager.updateHover(hand.ndc.x, hand.ndc.y);
  }

  // ── Per-frame dispatch ────────────────────────────────────
  function tick(gestures, dt) {
    // Increment timer if active
    if (deleteActive) {
      deleteHoldTime += (dt * 1000);
      const hand = gestures.hand[0];
      if (hand) updateDeleteProgress(dt, hand);
    } else {
      updateDeleteProgress(0, null);
    }

    switch (currentMode) {
      case MODES.CREATE:    return tickCreate(gestures);
      case MODES.EDIT:      return tickEdit(gestures);
      case MODES.TRANSFORM: return tickTransform(gestures);
    }
  }

  // ── CREATE mode ───────────────────────────────────────────
  function tickCreate(gestures) {
    if (gestures.count === 0) { ghostManager.hide(); return; }

    const hand = gestures.hand[0];
    if (!hand) { ghostManager.hide(); return; }

    ghostManager.update(hand.tipWorld);
    document.getElementById('ghost-indicator')?.classList.add('visible');

    if (hand.pinchStart) {
      objectManager.create(ghostManager.getSelectedType(), hand.tipWorld);
      document.getElementById('ghost-indicator')?.classList.remove('visible');
      onToast?.(`✦ ${ghostManager.getSelectedType()} placed`);
    }
  }

  // ── EDIT mode ─────────────────────────────────────────────
  function tickEdit(gestures) {
    if (gestures.count === 0) {
      prevFingerGesture = 'none';
      if (dupActive) cancelDuplicate();
      return;
    }
    const hand = gestures.hand[0];
    if (!hand) return;

    // Finger gestures take priority in EDIT mode too
    handleFingerGestures(hand);

    // Fallback: pinch to select if no special finger gesture
    if (hand.fingerGesture === 'none' && hand.pinchStart) {
      objectManager.trySelect(hand.ndc.x, hand.ndc.y);
    }
  }

  // ── TRANSFORM mode ────────────────────────────────────────
  function tickTransform(gestures) {
    const twoHandHud = document.getElementById('two-hand-hud');

    // ── Two-hand: scale + rotate (highest priority) ────────
    if (gestures.count === 2 && gestures.twoHand) {
      twoHandHud?.classList.add('visible');
      const th = gestures.twoHand;

      if (twoHandRef === null) {
        twoHandRef    = th.dist;
        twoHandAngle0 = th.angle;
      }

      const selected = objectManager.getSelected();
      if (selected) {
        if (twoHandRef > 0.01) {
          const s = selected.mesh.scale.x * (th.dist / twoHandRef);
          selected.mesh.scale.setScalar(Math.max(0.15, Math.min(4.0, s)));
        }
        twoHandRef = th.dist;

        const dAngle = th.angle - (twoHandAngle0 ?? th.angle);
        selected.mesh.rotation.y += dAngle * 1.5;
        twoHandAngle0 = th.angle;
      }
      if (dupActive) cancelDuplicate();
      return;
    } else {
      twoHandHud?.classList.remove('visible');
      twoHandRef = null; twoHandAngle0 = null;
    }

    // No hands
    if (gestures.count === 0) {
      grabbing = false;
      prevFingerGesture = 'none';
      if (dupActive) cancelDuplicate();
      return;
    }

    const hand = gestures.hand[0];
    if (!hand) return;

    // ── Finger-count shortcuts (1/2/3 fingers) ────────────
    if (hand.fingerCount >= 1 && hand.fingerCount <= 3) {
      grabbing = false; // disable pinch-grab while using finger mode
      handleFingerGestures(hand);
      return;
    }

    // ── Fallback: classic pinch-grab ──────────────────────
    updateFingerBadge(0, 'pinch');
    objectManager.updateHover(hand.ndc.x, hand.ndc.y);

    if (hand.pinchStart) {
      const hit = objectManager.trySelect(hand.ndc.x, hand.ndc.y);
      if (hit) {
        grabbing = true;
        const obj = objectManager.getSelected();
        if (obj) {
          grabOffset.set(
            obj.mesh.position.x - hand.tipWorld.x,
            obj.mesh.position.y - hand.tipWorld.y,
            obj.mesh.position.z - hand.tipWorld.z,
          );
        }
      }
    }

    if (hand.pinchEnd) grabbing = false;

    if (grabbing && hand.pinching) {
      const obj = objectManager.getSelected();
      if (obj) {
        obj.mesh.position.lerp(
          new THREE.Vector3(
            hand.tipWorld.x + grabOffset.x,
            hand.tipWorld.y + grabOffset.y,
            hand.tipWorld.z + grabOffset.z,
          ),
          0.20,
        );
      }
    }
  }

  // ── Finger badge UI ───────────────────────────────────────
  function updateFingerBadge(count, gesture) {
    const badge = document.getElementById('finger-gesture-badge');
    if (!badge) return;

    if (count === 0 || gesture === 'pinch' || gesture === 'none') {
      badge.classList.remove('visible');
      return;
    }

    const icons = { one: '☝', two: '✌', three: '🖖', four: '🖐', open: '✋' };
    const labels = {
      one:   '1 finger — Hold to Delete',
      two:   '2 fingers — Duplicate',
      three: '3 fingers',
      four:  '4 fingers',
      open:  'Open hand',
    };

    badge.textContent = `${icons[gesture] ?? '?'} ${labels[gesture] ?? gesture}`;
    badge.dataset.gesture = gesture;
    badge.classList.add('visible');
  }

  // ── Mode bar UI ───────────────────────────────────────────
  function updateModeBar(mode) {
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    const hint = document.getElementById('gesture-hint');
    if (hint) hint.textContent = HINTS[mode];
  }

  updateModeBar(currentMode);

  return { setMode, getMode, getHint, tick };
}
