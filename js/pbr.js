import * as THREE from 'three';

// Procedural, tileable PBR surface maps. Generated locally so the game has no runtime CDN dependency.
function canvasTexture(size, repeatX, repeatY, paint, colorSpace = null) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  if (colorSpace) texture.colorSpace = colorSpace;
  return texture;
}

function hash(x, y, seed = 1) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function makeSurface(kind, repeatX = 1, repeatY = 1, size = 512) {
  const palette = {
    asphalt: [48, 51, 53], concrete: [154, 151, 140], plaster: [190, 184, 169], roof: [91, 96, 94],
    rubber: [42, 44, 44], metal: [125, 132, 133], wood: [112, 76, 48]
  }[kind] || [150, 150, 150];
  const albedo = canvasTexture(size, repeatX, repeatY, (ctx, s) => {
    ctx.fillStyle = `rgb(${palette.join(',')})`;
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) for (let x = 0; x < s; x += 2) {
      const n = hash(x, y, kind.length);
      const amount = kind === 'asphalt' ? (n - .5) * 35 : (n - .5) * 19;
      const r = Math.max(0, Math.min(255, palette[0] + amount));
      const g = Math.max(0, Math.min(255, palette[1] + amount));
      const b = Math.max(0, Math.min(255, palette[2] + amount));
      ctx.fillStyle = `rgba(${r|0},${g|0},${b|0},${kind === 'asphalt' ? .48 : .32})`;
      ctx.fillRect(x, y, 2, 2);
    }
    if (kind === 'concrete' || kind === 'plaster') {
      ctx.strokeStyle = 'rgba(55,55,50,.12)'; ctx.lineWidth = 1;
      for (let y = 18; y < s; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y + 2); ctx.stroke(); }
    }
    if (kind === 'roof') {
      ctx.strokeStyle = 'rgba(20,25,25,.25)'; ctx.lineWidth = 3;
      for (let x = 0; x < s; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, s); ctx.stroke(); }
    }
  }, THREE.SRGBColorSpace);
  const roughness = canvasTexture(size, repeatX, repeatY, (ctx, s) => {
    const base = kind === 'metal' ? 105 : kind === 'asphalt' || kind === 'concrete' ? 225 : 190;
    ctx.fillStyle = `rgb(${base},${base},${base})`; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) for (let x = 0; x < s; x += 4) {
      const v = Math.max(35, Math.min(255, base + (hash(x, y, 9) - .5) * 85));
      ctx.fillStyle = `rgb(${v|0},${v|0},${v|0})`; ctx.fillRect(x, y, 4, 4);
    }
  });
  const normal = canvasTexture(size, repeatX, repeatY, (ctx, s) => {
    ctx.fillStyle = 'rgb(128,128,255)'; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) for (let x = 0; x < s; x += 2) {
      const nx = 128 + (hash(x, y, 3) - .5) * (kind === 'asphalt' ? 42 : 20);
      const ny = 128 + (hash(y, x, 7) - .5) * (kind === 'asphalt' ? 42 : 20);
      ctx.fillStyle = `rgb(${nx|0},${ny|0},250)`; ctx.fillRect(x, y, 2, 2);
    }
  });
  return { map: albedo, roughnessMap: roughness, normalMap: normal };
}

export const PBR = {
  asphalt: makeSurface('asphalt', 2, 110),
  concrete: makeSurface('concrete', 18, 18),
  plaster: makeSurface('plaster', 2, 2),
  roof: makeSurface('roof', 2, 2),
  rubber: makeSurface('rubber', 1, 2),
  metal: makeSurface('metal', 1, 1),
  wood: makeSurface('wood', 2, 1)
};
