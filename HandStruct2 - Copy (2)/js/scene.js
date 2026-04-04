/**
 * scene.js — Three.js Scene (AR mode: transparent background)
 */

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = null; // transparent → webcam shows through
  scene.fog = new THREE.FogExp2(0x000000, 0.018);
  return scene;
}

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,             // enable transparency
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0); // fully transparent clear
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
  renderer.toneMapping       = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  return renderer;
}

export function createLights(scene) {
  // Soft ambient — keeps AR objects readable against any bg
  const ambient = new THREE.AmbientLight(0xffffff, 1.8);
  scene.add(ambient);

  // Main directional (from top-left)
  const main = new THREE.DirectionalLight(0xffffff, 2.5);
  main.position.set(5, 10, 7);
  main.castShadow = true;
  main.shadow.mapSize.set(1024, 1024);
  main.shadow.camera.near = 0.5;
  main.shadow.camera.far  = 60;
  main.shadow.camera.left = main.shadow.camera.bottom = -12;
  main.shadow.camera.right = main.shadow.camera.top  =  12;
  main.shadow.bias = -0.001;
  scene.add(main);

  // Cool fill (opposite)
  const fill = new THREE.DirectionalLight(0x4488ff, 1.0);
  fill.position.set(-4, 2, -6);
  scene.add(fill);

  // Rim/accent point (orbiting — animated externally)
  const accent = new THREE.PointLight(0x00e5ff, 2, 25);
  accent.position.set(4, 0, 4);
  scene.add(accent);

  return { ambient, main, fill, accent };
}

export function setupResize(renderer, camera) {
  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);
  return onResize;
}

export function createCamera() {
  const aspect = window.innerWidth / window.innerHeight;
  const cam = new THREE.PerspectiveCamera(60, aspect, 0.05, 200);
  cam.position.set(0, 0, 8);
  cam.lookAt(0, 0, 0);
  return cam;
}
