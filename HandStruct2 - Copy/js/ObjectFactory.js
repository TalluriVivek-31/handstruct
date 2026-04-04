/**
 * ObjectFactory.js — Shape factory for AR scene
 * Creates Three.js meshes for each supported shape type.
 */

export const SHAPE_TYPES = {
  SPHERE:   'sphere',
  CUBE:     'cube',
  CONE:     'cone',
  CYLINDER: 'cylinder',
  TORUS:    'torus',
};

export const SHAPE_ICONS = {
  sphere:   '🔵',
  cube:     '🟦',
  cone:     '🔺',
  cylinder: '🟢',
  torus:    '⭕',
};

export const SHAPE_NAMES = {
  sphere:   'Sphere',
  cube:     'Cube',
  cone:     'Cone',
  cylinder: 'Cylinder',
  torus:    'Torus',
};

const SHAPE_COLORS = [
  0x00e5ff, 0x7c3aed, 0xff6b35, 0x00ff88,
  0xff1744, 0xffb300, 0x00bcd4, 0xe040fb,
];
let colorIdx = 0;

function nextColor() {
  const c = SHAPE_COLORS[colorIdx % SHAPE_COLORS.length];
  colorIdx++;
  return c;
}

function buildGeometry(type) {
  switch (type) {
    case SHAPE_TYPES.SPHERE:
      return new THREE.SphereGeometry(0.55, 48, 48);
    case SHAPE_TYPES.CUBE:
      return new THREE.BoxGeometry(0.9, 0.9, 0.9);
    case SHAPE_TYPES.CONE:
      return new THREE.ConeGeometry(0.5, 1.0, 32);
    case SHAPE_TYPES.CYLINDER:
      return new THREE.CylinderGeometry(0.4, 0.4, 1.0, 32);
    case SHAPE_TYPES.TORUS:
      return new THREE.TorusGeometry(0.45, 0.18, 16, 64);
    default:
      return new THREE.SphereGeometry(0.55, 32, 32);
  }
}

export function createShapeMesh(type, color = null) {
  const geo  = buildGeometry(type);
  const clr  = color ?? nextColor();

  const mat = new THREE.MeshStandardMaterial({
    color:             clr,
    emissive:          clr,
    emissiveIntensity: 0.08,
    metalness:         0.25,
    roughness:         0.35,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow    = true;
  mesh.receiveShadow = true;

  // Outer glow shell
  const glowGeo = geo.clone();
  const glowMat = new THREE.MeshBasicMaterial({
    color:       clr,
    transparent: true,
    opacity:     0.0,
    side:        THREE.BackSide,
    depthWrite:  false,
    blending:    THREE.AdditiveBlending,
  });
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.scale.setScalar(1.12);
  mesh.add(glow);

  mesh.userData.glow = glow;
  mesh.userData.mat  = mat;
  mesh.userData.color = clr;

  return mesh;
}

/** Build ghost preview mesh (transparent, wireframe-ish) */
export function createGhostMesh(type) {
  const geo = buildGeometry(type);
  const mat = new THREE.MeshStandardMaterial({
    color:       0x00ff88,
    emissive:    0x00ff88,
    emissiveIntensity: 0.3,
    transparent: true,
    opacity:     0.35,
    wireframe:   false,
    depthWrite:  false,
  });
  const mesh = new THREE.Mesh(geo, mat);

  const wireMat = new THREE.MeshBasicMaterial({
    color:       0x00ff88,
    wireframe:   true,
    transparent: true,
    opacity:     0.5,
    depthWrite:  false,
  });
  const wire = new THREE.Mesh(geo, wireMat);
  mesh.add(wire);

  return mesh;
}
