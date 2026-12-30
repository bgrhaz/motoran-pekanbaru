import * as THREE from 'three';
import { PBR } from './pbr.js';
import { $, R, pick, V, renderer, scene, cam, d, tex, noise, M, mesh, box, cyl, instanced, put } from './core.js';

// Jalan, trotoar, dan material kota tropis.
const asphaltColor = tex(512, (g, s) => {
  noise('#34383b', 18000)(g, s);
  // Fine aggregate and subtle worn patches make the road less uniform.
  for (let i = 0; i < 950; i++) {
    const v = Math.random() < .5 ? 'rgba(8,10,11,.16)' : 'rgba(190,190,185,.10)';
    g.fillStyle = v;
    g.beginPath();
    g.arc(Math.random() * s, Math.random() * s, Math.random() * 1.7 + .35, 0, Math.PI * 2);
    g.fill();
  }
}, 2, 110);
const asphaltRelief = tex(512, (g, s) => {
  g.fillStyle = '#858585'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 15000; i++) {
    const v = Math.floor(95 + Math.random() * 75);
    g.fillStyle = `rgb(${v},${v},${v})`;
    const r = Math.random() * 2 + .3;
    g.fillRect(Math.random() * s, Math.random() * s, r, r);
  }
}, 2, 110);
// Tekstur detail: retakan, tambalan, jejak ban, noda air, dan kaca.
const fill = (g, color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
const roadTex = tex(1024, (g, s) => {
  noise('#3b3e40', 60000)(g, s);
  for (const u of [.19, .31, .69, .81]) for (let k = 0; k < 4; k++) fill(g, 'rgba(8,8,9,.07)', s * u - 30 + k * 7, 0, 60 - k * 14, s);
  for (let i = 0; i < 7; i++) fill(g, 'rgba(12,13,15,.3)', R(s), R(s), R(190, 50), R(230, 60));
  g.strokeStyle = 'rgba(5,5,6,.75)';
  for (let i = 0; i < 26; i++) {
    let x = R(s), y = R(s);
    g.lineWidth = R(2.4, .8); g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 12; k++) g.lineTo(x += R(24, -24), y += R(26, -6));
    g.stroke();
  }
}, 1, 58);
const wallTex = tex(512, (g, s) => {
  noise('#d2cec4', 14000)(g, s);
  for (let i = 0; i < 90; i++) {
    const x = R(s), len = R(230, 40), grad = g.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, 'rgba(55,48,36,.28)'); grad.addColorStop(1, 'rgba(55,48,36,0)');
    fill(g, grad, x, 0, R(9, 2), len);
  }
  const base = g.createLinearGradient(0, s * .78, 0, s);
  base.addColorStop(0, 'rgba(60,48,32,0)'); base.addColorStop(1, 'rgba(60,48,32,.5)');
  fill(g, base, 0, s * .78, s, s * .22);
});
const winTex = tex(256, (g, s) => {
  const sky = g.createLinearGradient(0, 0, s, s);
  sky.addColorStop(0, '#f2fbff'); sky.addColorStop(.45, '#8fa9b8'); sky.addColorStop(1, '#3a4a55');
  fill(g, sky, 0, 0, s, s);
  fill(g, 'rgba(235,225,200,.45)', 0, 0, s * .28, s);
  for (const x of [0, s / 2 - 5, s - 10]) fill(g, '#252c30', x, 0, 10, s);
  for (const y of [0, s * .3, s - 10]) fill(g, '#252c30', 0, y, s, 10);
});

const asphalt = M(0xffffff, { ...PBR.asphalt, map: roadTex, bumpMap: asphaltRelief, bumpScale: .022, roughness: .92, normalScale: new THREE.Vector2(.48, .48) });
const walk = M(0xffffff, { ...PBR.concrete, map: tex(512, (g, s) => {
  noise('#a8a398', 4200)(g, s);
  g.strokeStyle = '#7f7b70'; g.lineWidth = 2;
  for (let i = 0; i <= s; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke(); }
}, 18, 18), roughness: .94, normalScale: new THREE.Vector2(.28, .28) });
const curbMat = M(0xffffff, { ...PBR.concrete, roughness: .92, normalScale: new THREE.Vector2(.22, .22) });
const paint = M(0xf0e9ce, { roughness: .8 });
const yellow = M(0xf1bd42, { roughness: .7 });
const grass = M(0x567446, { map: tex(256, noise('#668050', 5000), 14, 14), roughness: 1, bumpMap: PBR.concrete.normalMap, bumpScale: .12 });

box(960, 1, 960, grass, 0, -.68, 0);
for (let i = -5; i <= 5; i++) {
  box(14, .12, 814, asphalt, i * 80, -.05, 0);
  const cross = box(14, .12, 814, asphalt, 0, -.05, i * 80);
  cross.rotation.y = Math.PI / 2;
}
for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) {
  const x = i * 80 + 40, z = j * 80 + 40;
  box(66, .24, 66, walk, x, -.02, z);
  // Curb strips give the sidewalk a readable edge against the asphalt.
  for (const s of [-1, 1]) {
    box(66, .26, 1.1, curbMat, x, .08, z + s * 32.5);
    box(1.1, .26, 66, curbMat, x + s * 32.5, .08, z);
  }
}

// Road markings are instanced to keep draw calls low.
const dashGeo = new THREE.BoxGeometry(1, 1, 1);
const marks = [];
function mark(x, y, z, sx, sy, sz, rot = 0) { marks.push({ x, y, z, sx, sy, sz, rot }); }
for (let street = -5; street <= 5; street++) {
  for (let s = -397; s < 397; s += 7) {
    if (Math.abs(s - 80 * Math.round(s / 80)) < 10) continue;
    mark(street * 80 - .24, .025, s, .12, .025, 3.1);
    mark(street * 80 + .24, .025, s, .12, .025, 3.1);
    mark(s, .025, street * 80 - .24, 3.1, .025, .12);
    mark(s, .025, street * 80 + .24, 3.1, .025, .12);
  }
}
function makeBatch(items, material, geometry = dashGeo, colorize = false, castShadow = false) {
  const batch = new THREE.InstancedMesh(geometry, material, items.length);
  const o = new THREE.Object3D();
  items.forEach((it, i) => {
    o.position.set(it.x, it.y, it.z);
    o.rotation.set(0, it.rot || 0, 0);
    o.scale.set(it.sx, it.sy, it.sz);
    o.updateMatrix();
    batch.setMatrixAt(i, o.matrix);
    if (colorize && it.color) batch.setColorAt(i, new THREE.Color(it.color));
  });
  batch.castShadow = castShadow;
  batch.receiveShadow = true;
  batch.frustumCulled = false;
  scene.add(batch);
  return batch;
}
makeBatch(marks, yellow);

// Detail batches for the hundreds of buildings.
const wallItems = [], roofItems = [], frameItems = [], glassItems = [], ledgeItems = [],
  accentItems = [], canopyItems = [], roofPropItems = [], columnItems = [], balconyItems = [];
const windowFrame = M(0xffffff, { ...PBR.plaster, roughness: .78, normalScale: new THREE.Vector2(.2, .2) });
const glass = M(0xffffff, { color: 0xffffff, emissive: 0x28414a, emissiveIntensity: 0, map: winTex, roughness: .12, metalness: .35, vertexColors: true });
const walls = [glass];
const trim = M(0xffffff, { ...PBR.plaster, map: wallTex, roughness: .88, vertexColors: true, normalScale: new THREE.Vector2(.18, .18) });
const roofMat = M(0xffffff, { ...PBR.roof, roughness: .9, vertexColors: true, normalScale: new THREE.Vector2(.3, .3) });
const canopyMat = M(0xffffff, { roughness: .64, metalness: .08, vertexColors: true });
const roofPropMat = M(0xffffff, { ...PBR.concrete, roughness: .86 });
const columnMat = M(0xffffff, { ...PBR.plaster, roughness: .9 });
const balconyMat = M(0xffffff, { roughness: .65, metalness: .25, vertexColors: true });
function addItem(list, x, y, z, sx, sy, sz, color = null, rot = 0) { list.push({ x, y, z, sx, sy, sz, color, rot }); }

const wallPalette = [0xd8c9ad, 0xc97959, 0x9bb2a9, 0xe8e5dc, 0x9ea6b2, 0xd6b16f, 0x7e999b, 0xd7d5c9];
const roofPalette = [0x555e61, 0x795044, 0x445e50, 0x716b61];
const shopPalette = [0xc34f3d, 0x196d68, 0xd89a37, 0x315b89, 0x637b52, 0x7c536d];

function building(x, z, sx, sz) {
  const w = R(29, 21), dep = R(27, 20);
  const floors = Math.random() < .2 ? 2 : Math.random() < .55 ? 3 : Math.random() < .78 ? 4 : 5;
  const fh = R(4.15, 3.55), h = floors * fh;
  const wallColor = pick(wallPalette), roofColor = pick(roofPalette), shopColor = pick(shopPalette);
  addItem(wallItems, x, h / 2, z, w, h, dep, wallColor);
  addItem(roofItems, x, h + .28, z, w + 1.1, .56, dep + 1.1, roofColor);
  // Low parapets, rooftop utility boxes and water tanks break the repetitive roofline.
  addItem(roofItems, x, h + .72, z - dep / 2 + .25, w, .42, .5, wallColor);
  addItem(roofItems, x, h + .72, z + dep / 2 - .25, w, .42, .5, wallColor);
  addItem(roofItems, x - w / 2 + .25, h + .72, z, .5, .42, dep, wallColor);
  addItem(roofItems, x + w / 2 - .25, h + .72, z, .5, .42, dep, wallColor);
  if (Math.random() < .65) addItem(roofPropItems, x + R(w * .23, -w * .23), h + 1.2, z + R(dep * .2, -dep * .2), 2.3, 1.2, 1.7, null);

  // Facades face the closest streets on both visible sides.
  const faces = [
    { z: z + Math.sign(sz) * (dep / 2 + .12), rot: 0, span: w, axis: 'z', outward: Math.sign(sz) },
    { x: x + Math.sign(sx) * (w / 2 + .12), rot: Math.PI / 2, span: dep, axis: 'x', outward: Math.sign(sx) }
  ];
  const floorsN = Math.max(2, floors);
  for (const face of faces) {
    const cols = Math.max(3, Math.floor(face.span / 4.8));
    for (let f = 0; f < floorsN; f++) {
      const y = 1.3 + f * fh;
      const winH = f === 0 ? 2.4 : 2.25;
      const winW = face.span / cols * .56;
      for (let c = 0; c < cols; c++) {
        const along = -face.span / 2 + (c + .5) * (face.span / cols);
        const px = face.axis === 'z' ? x + along : face.x;
        const pz = face.axis === 'z' ? face.z : z + along;
        const rot = face.rot;
        addItem(frameItems, px, y, pz, winW + .28, winH + .28, .18, null, rot);
        addItem(glassItems, px + (face.axis === 'x' ? face.outward * .12 : 0), y, pz + (face.axis === 'z' ? face.outward : 0) * .12, winW, winH, .11,
          pick([0x416879, 0x537c88, 0x66838a, 0x344c5b, 0x81969a]), rot);
        if (f > 0 && Math.random() < .34) {
          // A small projecting balcony with a simple metal guardrail.
          const bx = face.axis === 'z' ? px : px + face.outward * .62;
          const bz = face.axis === 'z' ? pz + face.outward * .62 : pz;
          addItem(balconyItems, bx, y - 1.15, bz, winW + .8, .16, 1.05, 0x777d7b, rot);
          addItem(balconyItems, bx, y - .48, bz + (face.axis === 'z' ? face.outward * .5 : 0), winW + .65, .07, .07, 0x48575a, rot);
          for (let b = 0; b < 4; b++) {
            const q = (b / 3 - .5) * (winW + .65);
            addItem(balconyItems, face.axis === 'z' ? bx + q : bx + face.outward * .5,
              y - .82, face.axis === 'z' ? bz + face.outward * .5 : bz + q, .055, .72, .055, 0x7d8987);
          }
        }
      }
      if (f > 0) addItem(ledgeItems,
        face.axis === 'z' ? x : face.x,
        f * fh + .05,
        face.axis === 'z' ? face.z : z,
        face.axis === 'z' ? face.span + .45 : .38,
        .16,
        face.axis === 'z' ? .38 : face.span + .45,
        0xc4bfb3);
    }
    // Colored shop fascia and a fabric awning at street level.
    addItem(canopyItems,
      face.axis === 'z' ? x : face.x,
      3.05,
      face.axis === 'z' ? face.z + face.outward * .18 : z,
      face.axis === 'z' ? face.span * .9 : .42,
      .72,
      face.axis === 'z' ? .42 : face.span * .9,
      shopColor);
    addItem(canopyItems,
      face.axis === 'z' ? x : face.x + face.outward * .75,
      2.15,
      face.axis === 'z' ? face.z + face.outward * .78 : z,
      face.axis === 'z' ? face.span * .88 : 1.55,
      .13,
      face.axis === 'z' ? 1.55 : face.span * .88,
      shopColor);
    // Pilasters add rhythm and a believable edge to the shopfront.
    for (let p = 0; p <= cols; p++) {
      const along = -face.span / 2 + p * (face.span / cols);
      addItem(columnItems,
        face.axis === 'z' ? x + along : face.x,
        1.8,
        face.axis === 'z' ? face.z : z + along,
        face.axis === 'z' ? .24 : .24,
        3.6,
        face.axis === 'z' ? .28 : .28,
        0xd7d1c6,
        face.rot);
    }
  }
  // A few facade fins give newer buildings a distinct modern identity.
  if (floors >= 4 && Math.random() < .5) {
    for (let f = 0; f < floors; f++) for (const side of [-1, 1]) {
      addItem(accentItems, x + side * (w * .39), (f + .5) * fh, z + Math.sign(sz) * (dep / 2 + .2), .22, fh * .82, .22, 0xe2ddd1);
    }
  }
}

// Gedung pencakar langit sebagai penanda kota.
const towerMat = M(0x8fb8d0, { map: tex(256, (g, s) => { winTex && g.drawImage(winTex.image, 0, 0, s, s); }, 8, 16), metalness: .8, roughness: .14 });
function tower(x, z) {
  for (const [w, h, y] of [[44, 80, 0], [34, 52, 80], [23, 34, 132]]) {
    mesh(new THREE.BoxGeometry(w, h, w), towerMat, x, y + h / 2, z);
    box(w + 2, 1.4, w + 2, curbMat, x, y + h, z);
  }
  cyl(.3, .8, 30, curbMat, x, 181, z);
}

for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) {
  const bx = i * 80 + 40, bz = j * 80 + 40;
  // Leave a central civic plaza and space for the city's three signature landmarks.
  if (Math.abs(bx) === 40 && Math.abs(bz) === 40) continue;
  if (bx === 40 && bz === 120) { tower(bx, bz); continue; }
  for (const sx of [-15, 15]) for (const sz of [-15, 15]) building(bx + sx, bz + sz, sx, sz);
}

const unit = new THREE.BoxGeometry(1, 1, 1);
makeBatch(wallItems, trim, unit, true, true);
makeBatch(roofItems, roofMat, unit, true, true);
makeBatch(frameItems, windowFrame, unit);
makeBatch(glassItems, glass, unit, true);
makeBatch(ledgeItems, columnMat, unit, true);
makeBatch(accentItems, columnMat, unit, true);
makeBatch(canopyItems, canopyMat, unit, true);
makeBatch(roofPropItems, roofPropMat, unit);
makeBatch(columnItems, columnMat, unit, true);
makeBatch(balconyItems, balconyMat, unit, true);

// Signboards and landmarks.
function sign(text, x, y, z, width = 18) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#114e48'; g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = '#e9bc60'; g.lineWidth = 10; g.strokeRect(10, 10, 1004, 140);
  g.fillStyle = '#fff2d2'; g.font = '700 62px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 82, 970);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: false }));
  s.position.set(x, y, z); s.scale.set(width, width * .19, 1); scene.add(s);
  return s;
}
const stone = M(0xd5d0c3, { roughness: .8 });
const gold = M(0xd7a64b, { metalness: .72, roughness: .24 });
const white = M(0xf1eee4, { roughness: .72 });
const green = M(0x16785d, { metalness: .18, roughness: .34 });
const darkGlass = M(0x244955, { metalness: .45, roughness: .2 });
const red = M(0xc54838, { metalness: .25, roughness: .42 });

// Tugu Zapin: a stepped civic plinth and a taller, sculptural golden motif.
box(42, .45, 42, M(0x7c8b7a), 0, -.28, 0);
const plazaRing = mesh(new THREE.TorusGeometry(13.5, .2, 12, 96), gold, 0, -.02, 0); plazaRing.rotation.x = Math.PI / 2;
cyl(9.4, 10.5, .75, stone, 0, .2, 0, scene, 48);
cyl(7.8, 8.8, .65, white, 0, .85, 0, scene, 48);
cyl(1.05, 1.55, 7.4, white, 0, 4.7, 0, scene, 32);
cyl(1.15, 1.15, .25, gold, 0, 8.15, 0, scene, 32);
for (const y of [2.2, 4.2, 6.1, 8.2]) cyl(y === 8.2 ? 1.25 : .92, y === 8.2 ? 1.25 : .92, .12, gold, 0, y, 0, scene, 32);
for (const s of [-1, 1]) {
  const arm = cyl(.16, .28, 4.4, gold, s * .8, 9.6, 0); arm.rotation.z = -s * .38;
  const tip = mesh(new THREE.SphereGeometry(.48, 18, 14), gold, s * 1.65, 11.55, 0); tip.scale.set(.75, 1.25, .75);
  const crossbar = box(2.1, .17, .2, gold, s * 1.2, 10.45, 0); crossbar.rotation.z = s * .58;
}
sign('TUGU ZAPIN • PEKANBARU', 0, 14.1, 0, 22);

// Masjid Agung An-Nur: central dome, four minarets, arches and a landscaped court.
box(45, .5, 45, M(0x9a9d8e), 40, -.3, -40);
box(32, 10.5, 32, white, 40, 5.05, -40);
box(35, .8, 35, stone, 40, 10.4, -40);
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const x = 40 + sx * 18, z = -40 + sz * 18;
  cyl(.9, 1.25, 24, white, x, 12, z, scene, 20);
  cyl(1.35, 1.1, .8, gold, x, 24.2, z, scene, 20);
  const cap = mesh(new THREE.SphereGeometry(1.9, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), green, x, 24.5, z);
  cyl(.06, .06, 1.3, gold, x, 27, z, scene, 12);
  const fin = mesh(new THREE.TorusGeometry(.22, .07, 8, 16), gold, x, 27.7, z); fin.rotation.x = Math.PI / 2;
}
const dome = (r, x, y, z) => {
  const d = mesh(new THREE.SphereGeometry(r, 40, 22, 0, Math.PI * 2, 0, Math.PI / 2), green, x, y, z);
  d.scale.y = .9;
  cyl(.07, .07, 1.2, gold, x, y + r * .9 + .55, z, scene, 12);
  const crescent = mesh(new THREE.TorusGeometry(.4, .07, 8, 20, Math.PI * 1.45), gold, x, y + r * .9 + 1.3, z); crescent.rotation.z = Math.PI / 2;
};
dome(8.4, 40, 10.9, -40);
for (const [x, z, r] of [[28, -28, 2.5], [52, -28, 2.5], [28, -52, 2.5], [52, -52, 2.5]]) dome(r, x, 10.7, z);
for (let i = -2; i <= 2; i++) {
  const wx = 40 + i * 5.2;
  box(2.15, 4.5, .3, darkGlass, wx, 5.6, -23.72);
  box(.16, 4.8, .42, gold, wx - 1.2, 5.6, -23.75);
  box(.16, 4.8, .42, gold, wx + 1.2, 5.6, -23.75);
}
box(9, 7, .65, green, 40, 4, -23.45);
for (const s of [-1, 1]) {
  const arch = mesh(new THREE.TorusGeometry(2.7, .2, 10, 32, Math.PI), gold, 40 + s * 10, 8.2, -23.5); arch.rotation.z = Math.PI;
}
sign('MASJID AGUNG AN-NUR', 40, 30, -40, 23);

// Perpustakaan Soeman H.S.: the open-book roof sits over a glassy reading hall.
box(48, .55, 36, M(0x92998e), -40, -.25, -40);
box(44, 8.2, 30, white, -40, 4.2, -40);
box(42, 5.6, .35, darkGlass, -40, 4.7, -24.7);
for (let i = -5; i <= 5; i++) box(.18, 5.7, .5, gold, -40 + i * 3.8, 4.7, -24.5);
// Two tilted page planes form the distinctive open-book silhouette.
for (const s of [-1, 1]) {
  const page = box(23, 1.05, 32, red, -40 + s * 11, 13.5, -40);
  page.rotation.z = -s * .28;
  const edge = box(21.6, .16, 30, M(0xe7d9b9), -40 + s * 10.7, 14.06, -40);
  edge.rotation.z = -s * .28;
  for (let k = 0; k < 5; k++) {
    const line = box(12, .035, .12, M(0xf1d6ae), -40 + s * 11, 14.12, -50 + k * 4.8);
    line.rotation.z = -s * .28;
  }
}
box(2.2, 8.5, 2.2, stone, -40, 4.25, -40);
sign('PERPUSTAKAAN SOEMAN H.S.', -40, 20.5, -40, 27);

// Sungai Siak and bridge with red arches, deck, rails and regularly spaced supports.
const water = M(0x316f85, { color: 0x316f85, metalness: .25, roughness: .22 });
box(960, .2, 110, water, 0, -.18, -470);
const bridgeDeck = box(22, .2, 154, asphalt, 0, -.04, -470);
for (const side of [-1, 1]) {
  box(.35, 1.4, 154, red, side * 10.8, .7, -470);
  box(.16, 1.5, 154, white, side * 10.55, 1.45, -470);
  const arch = mesh(new THREE.TorusGeometry(53, 1.05, 10, 80, Math.PI), red, side * 7, 2.1, -470);
  arch.rotation.y = Math.PI / 2; arch.scale.y = .68;
  for (let k = -48; k <= 48; k += 8) {
    box(.16, Math.sqrt(53 * 53 - k * k) * .68, .16, white, side * 7, 2 + Math.sqrt(53 * 53 - k * k) * .34, -470 + k);
  }
}
sign('JEMBATAN SIAK', 0, 42, -430, 18);

// Tropical street trees: textured trunks and a radial crown of drooping fronds.
const trunkMat = M(0x76513a, { ...PBR.wood, roughness: 1 });
const leafMat = M(0x2d7b40, { roughness: .92, side: THREE.DoubleSide });
const lampMetal = M(0x3f4b4b, { ...PBR.metal, metalness: .72, roughness: .34 });
const bulb = M(0x34383a, { emissive: 0xffd28a, emissiveIntensity: 0 });
const treeSpots = [];
for (let i = -5; i <= 5; i++) for (let s = -388; s < 400; s += 24) {
  if (Math.abs(s - 80 * Math.round(s / 80)) < 15) continue;
  treeSpots.push([i * 80 + 8, s], [s, i * 80 - 8]);
}
const trunks = instanced(new THREE.CylinderGeometry(.2, .34, 5.2, 9), trunkMat, treeSpots.length);
const leafGeo = new THREE.ConeGeometry(.24, 4.5, 6).rotateZ(Math.PI / 2).translate(2.25, 0, 0);
const fronds = instanced(leafGeo, leafMat, treeSpots.length * 7);
fronds.castShadow = false;
const canopyCore = instanced(new THREE.SphereGeometry(1.05, 10, 8), M(0x2d713b), treeSpots.length);
// Layered broadleaf clusters soften the palm-like crowns and add varied silhouettes.
const canopyGeo = new THREE.SphereGeometry(1, 12, 9);
const treeCanopyMat = M(0xffffff, { roughness: .96, vertexColors: true });
const canopyLayers = instanced(canopyGeo, treeCanopyMat, treeSpots.length * 3);
const shrubGeo = new THREE.SphereGeometry(1, 10, 8);
const shrubMat = M(0xffffff, { roughness: 1, vertexColors: true });
const shrubs = instanced(shrubGeo, shrubMat, Math.ceil(treeSpots.length / 4) * 2);
const poles = instanced(new THREE.CylinderGeometry(.075, .13, 7, 8), lampMetal, treeSpots.length);
const lampHeads = instanced(new THREE.BoxGeometry(.5, .18, .8), bulb, treeSpots.length);
const lampArms = instanced(new THREE.BoxGeometry(.1, .1, 1.7), lampMetal, treeSpots.length);
treeSpots.forEach(([x, z], i) => {
  put(trunks, i, x, 2.55, z);
  put(canopyCore, i, x, 6.1, z, 0, 0);
  for (let k = 0; k < 7; k++) put(fronds, i * 7 + k, x, 6.2, z, k * Math.PI * 2 / 7, .24);
  const crown = new THREE.Object3D();
  const crownColors = [0x397d42, 0x438b48, 0x2f713b, 0x568d49];
  for (let k = 0; k < 3; k++) {
    crown.position.set(x + (k - 1) * 1.05, 6.15 + (k === 1 ? .35 : 0), z + (k % 2 ? .25 : -.2));
    crown.rotation.set(0, (i * .71 + k * 1.9) % (Math.PI * 2), 0);
    crown.scale.set(1.15 + (k % 2) * .22, .72 + (k % 2) * .12, 1.05);
    crown.updateMatrix();
    const index = i * 3 + k;
    canopyLayers.setMatrixAt(index, crown.matrix);
    canopyLayers.setColorAt(index, new THREE.Color(crownColors[(i + k) % crownColors.length]));
  }
  if (i % 4 === 0) {
    const shrubIndex = Math.floor(i / 4) * 2;
    for (let k = 0; k < 2; k++) {
      crown.position.set(x + (k ? 1.7 : -1.7), .72, z + (k ? -.8 : .8));
      crown.rotation.set(0, i + k, 0);
      crown.scale.set(1.25, .72, .85);
      crown.updateMatrix();
      shrubs.setMatrixAt(shrubIndex + k, crown.matrix);
      shrubs.setColorAt(shrubIndex + k, new THREE.Color(k ? 0x477c3e : 0x5b8b45));
    }
  }
  const across = Math.abs(x % 80) < 15;
  const lx = across ? x + 2.8 : x + 9.5;
  const lz = across ? z + 9.5 : z + 2.8;
  put(poles, i, lx, 3.5, lz);
  put(lampArms, i, lx, 6.5, lz, across ? Math.PI / 2 : 0);
  put(lampHeads, i, lx, 6.8, lz);
});
[trunks, fronds, canopyCore, canopyLayers, shrubs, poles, lampHeads, lampArms].forEach(batch => {
  batch.instanceMatrix.needsUpdate = true;
  if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
});

// Benches and planted pockets keep wide sidewalks from feeling empty.
const benchWood = M(0x8a5837, { ...PBR.wood, roughness: .86 });
const benchLeg = M(0x41494a, { metalness: .45, roughness: .55 });
for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
  if (Math.random() > .55) continue;
  const x = i * 80 + 40 + pick([-24, 24]), z = j * 80 + 40 + pick([-24, 24]);
  if (Math.abs(x) < 75 && Math.abs(z) < 75) continue;
  box(3.2, .18, .72, benchWood, x, .7, z);
  box(3.2, .16, .15, benchWood, x, 1.15, z - .28);
  for (const dx of [-1.25, 1.25]) box(.12, .68, .12, benchLeg, x + dx, .35, z);
}

export { walls, bulb, asphalt };
