/**
 * ObjectManager.js — Multi-object state management
 * CRUD, selection, raycasting, clipboard, highlight
 */

import { createShapeMesh, SHAPE_NAMES, SHAPE_ICONS } from './ObjectFactory.js';

let _idCounter = 0;
const genId = () => ++_idCounter;

export function createObjectManager(scene, camera, onChanged) {
  const objects = [];      // array of SceneObject
  let selectedId  = null;
  let hoveredId   = null;
  let clipboard   = null;  // copied object config

  const raycaster = new THREE.Raycaster();

  // ── Internal helpers ──────────────────────────────────────

  function getById(id) {
    return objects.find(o => o.id === id) || null;
  }

  function allMeshes() {
    return objects.map(o => o.mesh);
  }

  function applyHighlight(obj, state) {
    if (!obj) return;
    const glow = obj.mesh.userData.glow;
    const mat  = obj.mesh.userData.mat;
    if (!mat || !glow) return;

    if (state === 'selected') {
      mat.emissiveIntensity = 0.45;
      glow.material.opacity = 0.18;
    } else if (state === 'hovered') {
      mat.emissiveIntensity = 0.22;
      glow.material.opacity = 0.08;
    } else {
      mat.emissiveIntensity = 0.08;
      glow.material.opacity = 0.0;
    }
  }

  // ── Raycast against all objects ───────────────────────────

  function raycastFromNDC(ndcX, ndcY) {
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
    const hits = raycaster.intersectObjects(allMeshes(), false);
    if (hits.length === 0) return null;
    return hits[0].object;
  }

  // ── Public API ────────────────────────────────────────────

  /** Create a new object at world position */
  function create(type, worldPos) {
    const mesh = createShapeMesh(type);
    mesh.position.set(worldPos.x, worldPos.y, worldPos.z);
    scene.add(mesh);

    const obj = {
      id:   genId(),
      type,
      mesh,
      name: `${SHAPE_NAMES[type]} ${_idCounter}`,
    };
    objects.push(obj);
    selectById(obj.id);
    onChanged?.();
    return obj;
  }

  /** Delete object by id */
  function deleteById(id) {
    const idx = objects.findIndex(o => o.id === id);
    if (idx === -1) return;
    const [removed] = objects.splice(idx, 1);
    scene.remove(removed.mesh);
    // Dispose geometry/material
    removed.mesh.geometry?.dispose();
    removed.mesh.material?.dispose();
    if (selectedId === id) selectedId = null;
    if (hoveredId  === id) hoveredId  = null;
    onChanged?.();
  }

  /** Delete selected object */
  function deleteSelected() {
    if (selectedId !== null) deleteById(selectedId);
  }

  /** Duplicate object by id (offset slightly) */
  function duplicateById(id) {
    const src = getById(id);
    if (!src) return null;
    const pos = src.mesh.position;
    const obj = create(src.type, {
      x: pos.x + 0.6,
      y: pos.y + 0.3,
      z: pos.z,
    });
    obj.mesh.scale.copy(src.mesh.scale);
    obj.mesh.rotation.copy(src.mesh.rotation);
    return obj;
  }

  /** Copy selected to clipboard */
  function copySelected() {
    const src = getById(selectedId);
    if (!src) return false;
    clipboard = {
      type:     src.type,
      scale:    src.mesh.scale.clone(),
      rotation: src.mesh.rotation.clone(),
    };
    return true;
  }

  /** Paste clipboard object */
  function paste(offset = { x: 0.6, y: 0.3, z: 0 }) {
    if (!clipboard) return null;
    const selected = getById(selectedId);
    const basePos  = selected?.mesh.position ?? new THREE.Vector3(0, 0, 0);
    const obj = create(clipboard.type, {
      x: basePos.x + offset.x,
      y: basePos.y + offset.y,
      z: basePos.z + offset.z,
    });
    obj.mesh.scale.copy(clipboard.scale);
    return obj;
  }

  /** Clear all objects */
  function clearAll() {
    [...objects].forEach(o => deleteById(o.id));
  }

  /** Select by id */
  function selectById(id) {
    // Deselect old
    const prev = getById(selectedId);
    if (prev) applyHighlight(prev, hoveredId === prev.id ? 'hovered' : 'none');

    selectedId = id;
    const next = getById(id);
    if (next) applyHighlight(next, 'selected');
    onChanged?.();
  }

  /** Deselect */
  function deselect() {
    const prev = getById(selectedId);
    if (prev) applyHighlight(prev, 'none');
    selectedId = null;
    onChanged?.();
  }

  /** Update hover from NDC coords (call every frame) */
  function updateHover(ndcX, ndcY) {
    const hit = raycastFromNDC(ndcX, ndcY);
    const hitId = hit ? objects.find(o => o.mesh === hit)?.id ?? null : null;

    if (hitId === hoveredId) return hitId;

    // Clear old hover
    const prev = getById(hoveredId);
    if (prev && prev.id !== selectedId) applyHighlight(prev, 'none');

    hoveredId = hitId;

    // Apply new hover
    const next = getById(hoveredId);
    if (next && next.id !== selectedId) applyHighlight(next, 'hovered');

    return hitId;
  }

  /** Try to select whatever is under NDC coords */
  function trySelect(ndcX, ndcY) {
    const hit = raycastFromNDC(ndcX, ndcY);
    if (!hit) {
      deselect();
      return null;
    }
    const obj = objects.find(o => o.mesh === hit);
    if (!obj) return null;
    selectById(obj.id);
    return obj;
  }

  /** Animate glow pulse on all objects each frame */
  function tick(dt) {
    const t = performance.now() * 0.001;
    objects.forEach(obj => {
      const glow = obj.mesh.userData.glow;
      if (!glow) return;
      const isSelected = obj.id === selectedId;
      if (isSelected) {
        glow.material.opacity = 0.14 + Math.abs(Math.sin(t * 2.5)) * 0.10;
        obj.mesh.userData.mat.emissiveIntensity =
          0.4 + Math.abs(Math.sin(t * 2.5)) * 0.15;
      }
    });
  }

  function getSelected()        { return getById(selectedId); }
  function getHovered()         { return getById(hoveredId); }
  function getAll()             { return [...objects]; }
  function getSelectedId()      { return selectedId; }
  function hasClipboard()       { return clipboard !== null; }

  return {
    create, deleteById, deleteSelected, duplicateById,
    copySelected, paste, clearAll,
    selectById, deselect, trySelect, updateHover,
    getSelected, getHovered, getAll, getSelectedId, hasClipboard,
    tick,
  };
}
