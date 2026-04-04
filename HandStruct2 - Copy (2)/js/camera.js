/**
 * camera.js — Camera Manager
 * Supports: Perspective | Orthographic
 * Provides smooth transition between modes via lerping.
 */

export const CAMERA_MODES = {
  PERSPECTIVE:  'perspective',
  ORTHOGRAPHIC: 'orthographic',
};

const DEFAULT_POS  = new THREE.Vector3(0, 0, 8);
const DEFAULT_LOOK = new THREE.Vector3(0, 0, 0);

export function createCameraManager(renderer) {
  let currentMode = CAMERA_MODES.PERSPECTIVE;

  // ── Build cameras ────────────────────────────────────────
  const aspect = window.innerWidth / window.innerHeight;
  const frustum = 6;

  const perspCam = new THREE.PerspectiveCamera(60, aspect, 0.1, 200);
  perspCam.position.copy(DEFAULT_POS);
  perspCam.lookAt(DEFAULT_LOOK);

  const orthoCam = new THREE.OrthographicCamera(
    -frustum * aspect, frustum * aspect,
     frustum, -frustum,
    0.1, 200
  );
  orthoCam.position.copy(DEFAULT_POS);
  orthoCam.lookAt(DEFAULT_LOOK);

  let activeCamera = perspCam;

  // ── Resize handler ───────────────────────────────────────
  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const a = w / h;

    perspCam.aspect = a;
    perspCam.updateProjectionMatrix();

    orthoCam.left   = -frustum * a;
    orthoCam.right  =  frustum * a;
    orthoCam.top    =  frustum;
    orthoCam.bottom = -frustum;
    orthoCam.updateProjectionMatrix();

    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  // ── Switch mode ──────────────────────────────────────────
  function setMode(mode) {
    if (mode === currentMode) return;
    currentMode = mode;
    if (mode === CAMERA_MODES.PERSPECTIVE) {
      activeCamera = perspCam;
    } else {
      activeCamera = orthoCam;
    }
  }

  function getCamera() { return activeCamera; }
  function getMode()   { return currentMode; }

  // ── Gentle orbit animation (idle) ────────────────────────
  let orbitAngle = 0;
  function tick(dt, isGrabbing) {
    if (!isGrabbing) {
      orbitAngle += dt * 0.08;
      const r = 8;
      const target = new THREE.Vector3(
        Math.sin(orbitAngle) * r * 0.15,
        perpCamY(orbitAngle),
        r + Math.cos(orbitAngle * 0.5) * 0.5
      );
      perspCam.position.lerp(target, 0.02);
      orthoCam.position.lerp(new THREE.Vector3(0, 0, 8), 0.02);
      perspCam.lookAt(0, 0, 0);
      orthoCam.lookAt(0, 0, 0);
    }
  }

  function perpCamY(angle) {
    return Math.sin(angle * 0.3) * 0.6;
  }

  return { setMode, getCamera, getMode, tick, perspCam, orthoCam };
}
