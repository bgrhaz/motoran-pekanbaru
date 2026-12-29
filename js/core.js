import * as THREE from 'three';

const d = new THREE.Object3D();
const $ = id => document.getElementById(id);
const R = (a = 1, b = 0) => b + Math.random() * (a - b);
const pick = a => a[Math.random() * a.length | 0];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = true;
renderer.info.autoReset = true;
renderer.useLegacyLights = false;
renderer.physicallyCorrectLights = true;
renderer.toneMappingExposure = 1.12;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x8aafc2, 1);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(64, innerWidth / innerHeight, .25, 2200);

function tex(s, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = s;
  draw(c.getContext('2d'), s);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = Math.min(12, renderer.capabilities.getMaxAnisotropy());
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const noise = (base, n) => (g, s) => {
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${R(.12)})`;
    g.fillRect(R(s), R(s), R(3, 1), R(3, 1));
  }
};

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, metalness: 0, envMapIntensity: 1.15, ...o });
function mesh(geo, mat, x, y, z, p = scene) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}
const box = (w, h, dep, mat, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, dep), mat, x, y, z, p);
const cyl = (top, bottom, h, mat, x, y, z, p, n = 20) => mesh(new THREE.CylinderGeometry(top, bottom, h, n), mat, x, y, z, p);

function instanced(geo, mat, count) {
  const m = new THREE.InstancedMesh(geo, mat, count);
  m.castShadow = true;
  m.receiveShadow = true;
  m.frustumCulled = false;
  scene.add(m);
  return m;
}
function put(m, i, x, y, z, ry = 0, rx = 0) {
  d.position.set(x, y, z);
  d.rotation.set(rx, ry, 0, 'YXZ');
  d.scale.set(1, 1, 1);
  d.updateMatrix();
  m.setMatrixAt(i, d.matrix);
}

export { $, R, pick, V, renderer, scene, cam, d, tex, noise, M, mesh, box, cyl, instanced, put };
