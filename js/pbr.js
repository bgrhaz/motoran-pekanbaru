import * as THREE from 'three';

// Deterministic, tileable PBR maps generated locally. No runtime CDN or external assets.
// Height-derived tangent-space normals provide actual directional surface detail.
const SIZE = 384;
const MATERIALS = {
  asphalt:  { base: [48, 51, 53], rough: 232, height: 0.72, grain: 0.95, metal: 0.00 },
  concrete: { base: [151, 148, 137], rough: 224, height: 0.48, grain: 0.70, metal: 0.00 },
  plaster:  { base: [190, 184, 169], rough: 211, height: 0.25, grain: 0.40, metal: 0.00 },
  roof:     { base: [91, 96, 94], rough: 218, height: 0.56, grain: 0.65, metal: 0.00 },
  rubber:   { base: [35, 38, 39], rough: 245, height: 0.30, grain: 0.55, metal: 0.00 },
  metal:    { base: [125, 132, 133], rough: 104, height: 0.12, grain: 0.18, metal: 0.82 },
  wood:     { base: [112, 76, 48], rough: 220, height: 0.36, grain: 0.62, metal: 0.00 }
};

function periodicNoise(x, y, seed = 1, period = SIZE) {
  x = ((x % period) + period) % period;
  y = ((y % period) + period) % period;
  const a = Math.sin((x + seed * 13.1) * 12.9898 + (y + seed * 7.7) * 78.233) * 43758.5453;
  return a - Math.floor(a);
}
function smoothNoise(x, y, scale, seed) {
  const period = SIZE / scale;
  const fx = x / scale, fy = y / scale;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const ux = (fx - ix) ** 2 * (3 - 2 * (fx - ix));
  const uy = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
  const n00 = periodicNoise(ix, iy, seed, period), n10 = periodicNoise(ix + 1, iy, seed, period);
  const n01 = periodicNoise(ix, iy + 1, seed, period), n11 = periodicNoise(ix + 1, iy + 1, seed, period);
  return (n00 * (1 - ux) + n10 * ux) * (1 - uy) + (n01 * (1 - ux) + n11 * ux) * uy;
}
function makeTexture(data, repeatX, repeatY, colorSpace = null) {
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  if (colorSpace) texture.colorSpace = colorSpace;
  texture.needsUpdate = true;
  return texture;
}
function build(kind, repeatX, repeatY) {
  const cfg = MATERIALS[kind], count = SIZE * SIZE * 4;
  const color = new Uint8Array(count), rough = new Uint8Array(count), normal = new Uint8Array(count);
  const height = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x;
    const broad = smoothNoise(x, y, 48, kind.length + 3);
    const medium = smoothNoise(x, y, 16, kind.length + 11);
    const fine = periodicNoise(x, y, kind.length + 19);
    let grain = (broad - .5) * .34 + (medium - .5) * .42 + (fine - .5) * cfg.grain;
    if (kind === 'wood') grain += Math.sin(y * .17 + Math.sin(x * .035) * 2) * .10;
    if (kind === 'roof') grain += (x % 42 < 2 ? -.18 : 0);
    if (kind === 'asphalt') grain += (periodicNoise(x * 2, y * 2, 37) - .5) * .22;
    height[i] = .5 + grain * cfg.height;
    const variation = grain * (kind === 'asphalt' ? 37 : 25);
    const p = i * 4;
    for (let c = 0; c < 3; c++) color[p + c] = Math.max(0, Math.min(255, cfg.base[c] + variation));
    color[p + 3] = 255;
    const r = cfg.rough + (broad - .5) * 24 + (fine - .5) * 18;
    rough[p] = rough[p + 1] = rough[p + 2] = Math.max(35, Math.min(255, r)); rough[p + 3] = 255;
  }
  // Central differences on a wrapped height field -> tangent-space normal map.
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const at = (xx, yy) => height[((yy + SIZE) % SIZE) * SIZE + ((xx + SIZE) % SIZE)];
    const dx = (at(x + 1, y) - at(x - 1, y)) * cfg.height * 2.2;
    const dy = (at(x, y + 1) - at(x, y - 1)) * cfg.height * 2.2;
    const nx = -dx, ny = -dy, nz = 1;
    const len = Math.hypot(nx, ny, nz), p = (y * SIZE + x) * 4;
    normal[p] = Math.round((nx / len * .5 + .5) * 255);
    normal[p + 1] = Math.round((ny / len * .5 + .5) * 255);
    normal[p + 2] = Math.round((nz / len * .5 + .5) * 255);
    normal[p + 3] = 255;
  }
  return {
    map: makeTexture(color, repeatX, repeatY, THREE.SRGBColorSpace),
    roughnessMap: makeTexture(rough, repeatX, repeatY),
    normalMap: makeTexture(normal, repeatX, repeatY)
  };
}

export const PBR = {
  asphalt: build('asphalt', 2, 110),
  concrete: build('concrete', 18, 18),
  plaster: build('plaster', 2, 2),
  roof: build('roof', 2, 2),
  rubber: build('rubber', 1, 2),
  metal: build('metal', 1, 1),
  wood: build('wood', 2, 1)
};
