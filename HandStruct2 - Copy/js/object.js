/**
 * object.js — 3D Object Manager
 * Creates the main interactive object (sphere/cube based on mode).
 * Handles grab state, movement lerp, glow pulse, idle float.
 */

const SPHERE_SEGMENTS = 64;

function buildMaterial(isGrabbing) {
  return new THREE.MeshStandardMaterial({
    color:        isGrabbing ? 0xff4500 : 0x00e5ff,
    emissive:     isGrabbing ? 0xff2000 : 0x002a40,
    emissiveIntensity: 0.4,
    metalness:    0.1,
    roughness:    0.15,
    envMapIntensity: 1.0,
  });
}

function buildWireframeMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    wireframe: true,
    transparent: true,
    opacity: 0.08,
  });
}

export function createObjectManager(scene) {
  // ── Core mesh ────────────────────────────────────────────
  const geo  = new THREE.SphereGeometry(0.9, SPHERE_SEGMENTS, SPHERE_SEGMENTS);
  const mat  = buildMaterial(false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  scene.add(mesh);

  // ── Outer glow shell (slightly larger, additive) ─────────
  const glowGeo = new THREE.SphereGeometry(1.05, 32, 32);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.06,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  mesh.add(glowMesh);

  // ── Wireframe overlay ────────────────────────────────────
  const wireMat  = buildWireframeMaterial();
  const wireMesh = new THREE.Mesh(geo, wireMat);
  mesh.add(wireMesh);

  // ── Ring (equatorial, accent) ────────────────────────────
  const ringGeo = new THREE.TorusGeometry(1.25, 0.012, 8, 100);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x7c3aed,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  mesh.add(ring);

  // ── State ────────────────────────────────────────────────
  let targetPos  = new THREE.Vector3(0, 0, 0);
  let isGrabbing = false;
  let time       = 0;

  /** Set target position from hand tracking (world space) */
  function moveTo(x, y, z) {
    targetPos.set(x, y, z);
  }

  /** Toggle grab state */
  function setGrab(grabbing) {
    if (grabbing === isGrabbing) return;
    isGrabbing = grabbing;
    mat.color.setHex(grabbing ? 0xff4500 : 0x00e5ff);
    mat.emissive.setHex(grabbing ? 0xff2000 : 0x002a40);
    glowMat.color.setHex(grabbing ? 0xff4500 : 0x00e5ff);
    ringMat.color.setHex(grabbing ? 0xff6b35 : 0x7c3aed);
  }

  /** Called once per frame */
  function tick(dt) {
    time += dt;

    // Idle float when not grabbed
    const floatY = isGrabbing ? 0 : Math.sin(time * 1.4) * 0.12;
    const floatX = isGrabbing ? 0 : Math.sin(time * 0.9 + 1) * 0.06;

    // Lerp toward target
    const lerpSpeed = isGrabbing ? 0.18 : 0.06;
    mesh.position.lerp(
      new THREE.Vector3(targetPos.x + floatX, targetPos.y + floatY, targetPos.z),
      lerpSpeed
    );

    // Idle rotation
    if (!isGrabbing) {
      mesh.rotation.y += dt * 0.45;
      mesh.rotation.x += dt * 0.15;
    }

    // Glow pulse
    const pulse  = 0.05 + Math.abs(Math.sin(time * 2)) * 0.06;
    glowMat.opacity = isGrabbing ? 0.18 + Math.abs(Math.sin(time * 4)) * 0.1 : pulse;

    // Ring tilt
    ring.rotation.y += dt * 0.6;
  }

  function getPosition() { return mesh.position; }
  function isGrab()      { return isGrabbing; }

  return { mesh, moveTo, setGrab, tick, getPosition, isGrab };
}
