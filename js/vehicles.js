import * as THREE from 'three';
import { PBR } from './pbr.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { $, R, pick, V, renderer, scene, cam, d, tex, noise, M, mesh, box, cyl, instanced, put } from './core.js';

// Static traffic is merged by material after construction to keep the city readable and efficient.
function bake(group) {
  const byMaterial = new Map();
  for (const child of [...group.children]) {
    child.updateMatrix();
    const key = child.material;
    if (!byMaterial.has(key)) byMaterial.set(key, []);
    byMaterial.get(key).push(child.geometry.clone().applyMatrix4(child.matrix));
  }
  group.clear();
  for (const [material, geometries] of byMaterial) {
    const merged = mergeGeometries(geometries, false);
    if (merged) {
      const combined = new THREE.Mesh(merged, material);
      combined.castShadow = true;
      combined.receiveShadow = true;
      group.add(combined);
    }
    geometries.forEach(g => g.dispose());
  }
  return group;
}

const tyre = M(0x17191a, { ...PBR.rubber, roughness: .98, normalScale: new THREE.Vector2(.22, .22) });
const rubber = M(0x292d2f, { ...PBR.rubber, roughness: .94 });
const chrome = M(0xb7c0c1, { ...PBR.metal, metalness: .9, roughness: .2 });
const darkMetal = M(0x343b3d, { ...PBR.metal, metalness: .68, roughness: .38 });
const glass = M(0x203c4b, { metalness: .5, roughness: .12 });
const headlight = M(0xfff7d9, { emissive: 0xffe4a0, emissiveIntensity: 1.6, roughness: .18 });
const tailLight = M(0x8d1512, { emissive: 0xff160c, emissiveIntensity: 1.25, roughness: .26 });
const skin = M(0xb97952, { roughness: .82 });
const helmetGlass = M(0x101e27, { metalness: .58, roughness: .12 });
const paints = [0xc8372d, 0x1565c0, 0xe8e8e1, 0x24292c, 0xffa51f, 0x26734b, 0x5e4385].map(c => M(c, { metalness: .32, roughness: .34 }));
const riderJackets = [0x263f54, 0x8c3430, 0x293b32, 0x414348, 0xc18a39, 0x314e74].map(c => M(c, { roughness: .82 }));
const pants = M(0x292d34, { roughness: .94 });
const boots = M(0x171b1e, { roughness: .88 });

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
function segment(parent, a, b, radius, material, radial = 10) {
  const start = vec(...a), end = vec(...b), direction = end.clone().sub(start);
  const length = Math.max(.04, direction.length());
  const geometry = new THREE.CylinderGeometry(radius * .92, radius, length, radial, 1);
  const part = mesh(geometry, material, 0, 0, 0, parent);
  part.position.copy(start).add(end).multiplyScalar(.5);
  part.quaternion.setFromUnitVectors(vec(0, 1, 0), direction.normalize());
  return part;
}
function sphere(parent, radius, material, x, y, z, sx = 1, sy = 1, sz = 1, detail = 16) {
  const m = mesh(new THREE.SphereGeometry(radius, detail, Math.max(10, detail - 2)), material, x, y, z, parent);
  m.scale.set(sx, sy, sz);
  return m;
}

function wheel(parent, radius, z, x = 0) {
  const tire = mesh(new THREE.TorusGeometry(radius, radius * .19, 12, 32), tyre, x, radius + .04, z, parent);
  tire.rotation.y = Math.PI / 2;
  const rim = mesh(new THREE.TorusGeometry(radius * .68, .027, 8, 28), chrome, x, radius + .04, z, parent);
  rim.rotation.y = Math.PI / 2;
  const hub = cyl(.09, .09, .2, darkMetal, x, radius + .04, z, parent, 18);
  hub.rotation.z = Math.PI / 2;
  const disc = mesh(new THREE.TorusGeometry(radius * .43, .025, 6, 24), chrome, x + .105, radius + .04, z, parent);
  disc.rotation.y = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    segment(parent,
      [x - .035, radius + .04 + Math.cos(a) * .07, z + Math.sin(a) * .07],
      [x - .035, radius + .04 + Math.cos(a) * radius * .66, z + Math.sin(a) * radius * .66],
      .012, chrome, 6);
  }
}

function moto(color) {
  const g = new THREE.Group();
  const jacket = pick(riderJackets);
  const helmet = pick([M(0xe7e6df, { roughness: .35 }), M(0x292e32, { metalness: .38, roughness: .32 }), M(0xc8372d, { roughness: .34 }), M(0xe3a22b, { roughness: .35 })]);

  // Chassis, suspension and wheels.
  wheel(g, .34, .82);
  wheel(g, .34, -.78);
  segment(g, [-.1, .43, -.62], [-.1, .79, .34], .065, darkMetal);
  segment(g, [.1, .43, -.62], [.1, .79, .34], .065, darkMetal);
  segment(g, [0, .68, -.48], [0, 1.02, .28], .07, chrome);
  segment(g, [0, .64, -.58], [0, .52, .34], .07, darkMetal);
  segment(g, [0, .57, -.55], [.23, .46, -.18], .05, chrome);
  segment(g, [0, .57, -.55], [-.23, .46, -.18], .05, chrome);

  // Engine block, cooling fins, tank, seat and rear body panels.
  const engine = box(.52, .52, .64, darkMetal, 0, .69, -.16, g);
  engine.rotation.x = -.08;
  for (let i = 0; i < 5; i++) box(.59, .035, .48, chrome, 0, .52 + i * .085, -.15, g);
  sphere(g, .29, color, 0, .99, .14, 1.05, .78, 1.52, 20);
  sphere(g, .23, color, 0, .91, .53, 1.04, .75, 1.25, 18);
  box(.43, .15, .66, tyre, 0, 1.04, -.42, g);
  box(.42, .1, .58, color, 0, .92, -.72, g);
  const seat = box(.45, .15, .72, M(0x242526, { roughness: .95 }), 0, 1.04, -.37, g);
  seat.rotation.x = -.06;
  box(.36, .2, .45, color, 0, .83, -.94, g);
  // Side covers and chrome exhausts.
  for (const s of [-1, 1]) {
    sphere(g, .19, color, s * .27, .73, -.2, .65, .8, 1.3, 14);
    segment(g, [s * .24, .47, -.7], [s * .24, .42, .38], .055, chrome);
    segment(g, [s * .27, .42, -.68], [s * .27, .36, -.18], .085, darkMetal);
    cyl(.08, .12, .58, chrome, s * .28, .43, -.76, g, 14).rotation.x = Math.PI / 2;
    // Foot pegs and mirrors.
    segment(g, [s * .22, .58, -.26], [s * .4, .55, -.26], .035, chrome);
    segment(g, [s * .28, 1.18, .48], [s * .38, 1.45, .63], .025, darkMetal);
    sphere(g, .11, glass, s * .39, 1.48, .65, .78, .5, .22, 14);
  }

  // Front cowl, instrument cluster, handlebars and lights.
  const cowl = sphere(g, .28, color, 0, 1.12, .69, 1.15, .95, .72, 18);
  box(.44, .12, .28, darkMetal, 0, 1.25, .66, g);
  const lens = sphere(g, .145, headlight, 0, 1.16, .91, 1.12, 1, .38, 18);
  box(.18, .11, .09, tailLight, 0, .88, -1.05, g);
  segment(g, [-.43, 1.22, .55], [.43, 1.22, .55], .035, chrome);
  for (const s of [-1, 1]) {
    segment(g, [s * .28, 1.2, .53], [s * .38, 1.2, .42], .045, rubber);
    box(.14, .11, .08, headlight, s * .31, 1.13, .79, g);
  }
  // Number plate, front mudguard and rear grab rail.
  box(.32, .22, .045, M(0xf2eee4), 0, .79, 1.02, g);
  box(.46, .09, .76, color, 0, .77, .83, g).rotation.x = -.14;
  segment(g, [-.25, 1.17, -.72], [-.3, 1.27, -.98], .025, chrome);
  segment(g, [.25, 1.17, -.72], [.3, 1.27, -.98], .025, chrome);

  // Rider: forward riding posture, bent legs, arms on the handlebar and a full-face helmet.
  sphere(g, .19, pants, 0, 1.15, -.34, 1.08, .82, 1.15, 18);
  segment(g, [0, 1.16, -.32], [0, 1.57, .02], .205, jacket);
  sphere(g, .22, jacket, 0, 1.42, -.04, 1.22, 1.08, .86, 18);
  // Collar and jacket zipper/piping.
  segment(g, [0, 1.57, .08], [0, 1.64, .13], .105, darkMetal);
  segment(g, [0, 1.28, .17], [0, 1.57, .18], .012, chrome, 6);
  for (const s of [-1, 1]) {
    segment(g, [s * .18, 1.48, .03], [s * .31, 1.29, .32], .078, jacket);
    segment(g, [s * .31, 1.29, .32], [s * .32, 1.22, .56], .058, jacket);
    sphere(g, .065, skin, s * .32, 1.22, .57, 1, .8, 1.25, 12);
    // Legs wrap the tank and rest on the foot pegs.
    segment(g, [s * .13, 1.13, -.32], [s * .28, .82, -.02], .12, pants);
    sphere(g, .13, pants, s * .28, .81, -.02, .88, 1.1, 1, 14);
    segment(g, [s * .28, .81, -.02], [s * .29, .5, -.25], .085, pants);
    sphere(g, .1, boots, s * .29, .48, -.18, 1, .65, 1.5, 12);
  }
  segment(g, [0, 1.55, .02], [0, 1.72, .1], .075, skin);
  sphere(g, .205, helmet, 0, 1.88, .13, 1.04, 1.08, 1.08, 24);
  sphere(g, .135, helmetGlass, 0, 1.88, .285, 1.02, .55, .26, 18);
  box(.16, .055, .045, darkMetal, 0, 1.73, .3, g);
  // Helmet vents and reflective shoulder piping.
  for (const s of [-1, 1]) {
    box(.08, .035, .06, darkMetal, s * .12, 2.025, .15, g);
    segment(g, [s * .17, 1.5, .11], [s * .2, 1.44, .18], .015, chrome, 6);
  }

  return bake(g);
}

function car(color) {
  const g = new THREE.Group();
  const body = box(1.95, .68, 4.35, color, 0, .78, 0, g);
  box(1.78, .68, 2.22, glass, 0, 1.4, -.2, g);
  box(1.88, .13, 1.95, color, 0, 1.76, -.25, g);
  box(1.82, .12, 1.48, color, 0, 1.78, .98, g);
  box(1.88, .12, 1.25, color, 0, 1.12, -1.48, g);
  for (const x of [-.9, .9]) {
    for (const z of [-1.42, 1.42]) {
      wheel(g, .31, z, x);
      box(.12, .32, .45, color, x, .6, z, g);
    }
    box(.08, .08, .42, darkMetal, x * 1.04, 1.42, .16, g);
    sphere(g, .075, glass, x * 1.06, 1.48, .24, 1.2, .8, 1.1, 12);
    box(.34, .18, .05, headlight, x * .59, .87, 2.18, g);
    box(.32, .16, .05, tailLight, x * .59, .86, -2.18, g);
  }
  box(1.45, .13, .08, darkMetal, 0, .65, 2.19, g);
  box(1.45, .13, .08, darkMetal, 0, .65, -2.19, g);
  box(.85, .23, .055, darkMetal, 0, .83, 2.2, g);
  for (const z of [-.85, .85]) box(1.8, .04, .06, chrome, 0, 1.04, z, g);
  return bake(g);
}

const traffic = [...Array(42)].map((_, i) => ({
  m: (i % 3 === 0 ? car : moto)(pick(paints)),
  line: ((i % 11) - 5) * 80,
  axis: i % 3 === 0,
  dir: Math.random() < .5 ? 1 : -1,
  s: R(400, -400),
  v: R(13, 7)
}));
const player = moto(paints[0]);
player.rotation.order = 'YXZ';

// Attach each constructed vehicle group to the scene so Three.js can render it.
scene.add(player);
for (const vehicle of traffic) scene.add(vehicle.m);

export { traffic, player, skin };
