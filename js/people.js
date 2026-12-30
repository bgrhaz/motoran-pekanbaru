import * as THREE from 'three';
import { R, pick, M, instanced } from './core.js';

// Crowd characters use a lightweight instanced rig: every visible pedestrian has
// a distinct outfit, skin tone and headwear, with a walk cycle driven by the game clock.
const N = 500;
const sphere = (r, w = 16, h = 12, ...args) => new THREE.SphereGeometry(r, w, h, ...args);
const capsule = (r, length) => new THREE.CapsuleGeometry(r, length, 4, 10);
const mat = (c, o = {}) => M(c, { roughness: .84, ...o });

const limbGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
const torsoGeo = capsule(.17, .43);
const headGeo = sphere(.125, 18, 14);
const neckGeo = new THREE.CylinderGeometry(.055, .06, .13, 10);
const hairGeo = sphere(.137, 16, 10, 0, Math.PI * 2, 0, Math.PI * .62);
const hijabGeo = sphere(.15, 16, 12, 2.15, 4.3, 0, Math.PI * .76);
const bibGeo = new THREE.CapsuleGeometry(.13, .22, 3, 8);
const eyeGeo = sphere(.018, 8, 6);
const noseGeo = new THREE.SphereGeometry(.025, 8, 6);
const shoeGeo = new THREE.BoxGeometry(.13, .075, .24);
const bagGeo = new THREE.BoxGeometry(.25, .34, .14);

const skinTones = [0xc88b67, 0xa96f4c, 0xdca17d, 0x8b573b, 0xb77c59, 0xe0ad89];
const shirtColors = [0x315b77, 0x9c493e, 0x35634c, 0x725a86, 0xc18a3e, 0x3d454d, 0xd1c7a9, 0x2d7778, 0x657b9b, 0x8b6957, 0xe0e2dc];
const pantColors = [0x202a39, 0x333438, 0x51483d, 0x344f67, 0x625b51, 0x202c2a];
const hairColors = [0x17110d, 0x2b211a, 0x403025, 0x191b1c];
const veilColors = [0x536b83, 0x7c5e68, 0x394d47, 0x92754e, 0x4b4a69, 0x847e73, 0x293b51];
const shoeMat = mat(0x252728, { roughness: .95 });
const bagMats = [mat(0x3d4b56), mat(0x795447), mat(0x445d48), mat(0x44434b)];
const neutral = mat(0xffffff);

function part(geometry, material, count = N) {
  const m = instanced(geometry, material, count);
  m.count = 0;
  return m;
}
const torso = part(torsoGeo, neutral);
const head = part(headGeo, neutral);
const neck = part(neckGeo, neutral);
const hair = part(hairGeo, neutral);
const hijab = part(hijabGeo, neutral);
const bib = part(bibGeo, neutral);
const eyes = part(eyeGeo, mat(0x211b18), N * 2);
const noses = part(noseGeo, neutral);
const upperArms = part(limbGeo, neutral, N * 2);
const lowerArms = part(limbGeo, neutral, N * 2);
const hands = part(sphere(.052, 10, 8), neutral, N * 2);
const upperLegs = part(limbGeo, neutral, N * 2);
const lowerLegs = part(limbGeo, neutral, N * 2);
const shoes = part(shoeGeo, shoeMat, N * 2);
const backpacks = part(bagGeo, neutral, N);
const all = [torso, head, neck, hair, hijab, bib, eyes, noses, upperArms, lowerArms, hands, upperLegs, lowerLegs, shoes, backpacks];

const people = [...Array(N)].map((_, i) => ({
  line: ((i % 9) - 4) * 80 + pick([-9.7, 9.7]) + R(.8, -.8),
  axis: i % 2,
  s: i < 200 ? R(150, -150) : R(400, -400),
  v: R(1.55, .72) * pick([1, -1]),
  phase: R(Math.PI * 2),
  size: R(1.07, .91),
  femaleHeadwear: Math.random() < .36,
  hasBag: Math.random() < .2,
  skin: new THREE.Color(pick(skinTones)),
  shirt: new THREE.Color(pick(shirtColors)),
  pants: new THREE.Color(pick(pantColors)),
  hair: new THREE.Color(pick(hairColors)),
  veil: new THREE.Color(pick(veilColors)),
  bag: new THREE.Color(pick([0x394b5b, 0x73513d, 0x354f3c, 0x4d4a53]))
}));

const root = new THREE.Matrix4();
const local = new THREE.Matrix4();
const world = new THREE.Matrix4();
const pos = new THREE.Vector3();
const scale = new THREE.Vector3();
const quat = new THREE.Quaternion();
const direction = new THREE.Vector3();
const midpoint = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const euler = new THREE.Euler();
const skinTemp = new THREE.Color();

function add(mesh, matrix, color = null) {
  const index = mesh.count++;
  mesh.setMatrixAt(index, matrix);
  if (color) mesh.setColorAt(index, color);
}
function localMatrix(parent, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0) {
  pos.set(x, y, z);
  scale.set(sx, sy, sz);
  quat.setFromEuler(euler.set(0, 0, rz));
  local.compose(pos, quat, scale);
  world.multiplyMatrices(parent, local);
  return world;
}
function limbMatrix(parent, from, to, radius) {
  const a = new THREE.Vector3(from[0], from[1], from[2]);
  const b = new THREE.Vector3(to[0], to[1], to[2]);
  direction.subVectors(b, a);
  const length = Math.max(.025, direction.length());
  midpoint.copy(a).add(b).multiplyScalar(.5);
  quat.setFromUnitVectors(up, direction.normalize());
  scale.set(radius, length, radius);
  local.compose(midpoint, quat, scale);
  world.multiplyMatrices(parent, local);
  return world;
}

export function updatePeople(dt, T, playerPos, quality) {
  const range = [62, 112, 175][quality];
  for (const m of all) m.count = 0;

  for (const p of people) {
    p.s += p.v * dt;
    if (Math.abs(p.s) > 400) p.v *= -1;
    const x = p.axis ? p.s : p.line;
    const z = p.axis ? p.line : p.s;
    if (Math.hypot(x - playerPos.x, z - playerPos.z) > range) continue;

    const facing = p.axis ? Math.sign(p.v) * Math.PI / 2 : (p.v > 0 ? 0 : Math.PI);
    const phase = T * Math.abs(p.v) * 4.3 + p.phase;
    const swing = Math.sin(phase);
    const bob = Math.abs(Math.cos(phase)) * .035;
    const lean = Math.min(.06, Math.abs(p.v) * .025);
    const uniformScale = p.size;
    pos.set(x, .12 + bob, z);
    quat.setFromAxisAngle(up, facing);
    scale.setScalar(uniformScale);
    root.compose(pos, quat, scale);

    add(torso, localMatrix(root, 0, 1.18, -lean, 1, 1, 1, -.035), p.shirt);
    add(neck, localMatrix(root, 0, 1.56, .005, 1, 1, 1), p.skin);
    add(head, localMatrix(root, 0, 1.72, .02, 1, 1.04, .96), p.skin);
    add(noses, localMatrix(root, 0, 1.7, .14, 1, 1, 1), p.skin);
    if (p.femaleHeadwear) {
      add(hijab, localMatrix(root, 0, 1.73, -.005, 1.1, 1.12, 1.1), p.veil);
      add(bib, localMatrix(root, 0, 1.46, -.01, 1.06, 1.05, .85), p.veil);
    } else {
      add(hair, localMatrix(root, 0, 1.79, -.005, 1.08, 1, 1.05), p.hair);
    }
    for (const side of [-1, 1]) add(eyes, localMatrix(root, side * .045, 1.735, .128, 1, 1, 1));

    for (const side of [-1, 1]) {
      const armWave = swing * side * .105;
      const elbow = [side * .3, 1.19 + armWave, .02 + swing * .045];
      const wrist = [side * .27, .96 + armWave * .55, .1 - swing * .04];
      const shoulder = [side * .205, 1.45, 0];
      add(upperArms, limbMatrix(root, shoulder, elbow, .068), p.shirt);
      add(lowerArms, limbMatrix(root, elbow, wrist, .052), p.shirt);
      add(hands, localMatrix(root, wrist[0], wrist[1], wrist[2], 1, 1, 1), p.skin);

      const hip = [side * .105, .91, -.015];
      const knee = [side * .12, .49, .04 + swing * side * .12];
      const ankle = [side * .12, .12, -.055 - swing * side * .08];
      add(upperLegs, limbMatrix(root, hip, knee, .09), p.pants);
      add(lowerLegs, limbMatrix(root, knee, ankle, .065), p.pants);
      add(shoes, localMatrix(root, ankle[0], .08, ankle[2] + .055, 1, 1, 1, -swing * side * .12));
    }
    if (p.hasBag) add(backpacks, localMatrix(root, 0, 1.2, -.19, 1, 1, 1), p.bag);
  }

  for (const m of all) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}


