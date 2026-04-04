/**
 * GhostManager.js — Ghost (preview) object for CREATE mode
 * Shows a semi-transparent preview following the hand cursor.
 */

import { createGhostMesh, SHAPE_TYPES } from './ObjectFactory.js';

export function createGhostManager(scene) {
  let currentType  = SHAPE_TYPES.SPHERE;
  let ghostMesh    = null;
  let visible      = false;

  function buildGhost() {
    if (ghostMesh) {
      scene.remove(ghostMesh);
      ghostMesh.geometry?.dispose();
    }
    ghostMesh = createGhostMesh(currentType);
    ghostMesh.visible = false;
    scene.add(ghostMesh);
  }

  buildGhost();

  function setType(type) {
    if (type === currentType) return;
    currentType = type;
    buildGhost();
  }

  function update(worldPos) {
    if (!ghostMesh) return;
    ghostMesh.visible = true;
    visible = true;
    ghostMesh.position.set(worldPos.x, worldPos.y, worldPos.z);
    // Gentle rotation
    const t = performance.now() * 0.001;
    ghostMesh.rotation.y = t * 0.8;
  }

  function hide() {
    if (ghostMesh) ghostMesh.visible = false;
    visible = false;
  }

  function getSelectedType() { return currentType; }
  function isVisible()       { return visible; }

  return { setType, update, hide, getSelectedType, isVisible };
}
