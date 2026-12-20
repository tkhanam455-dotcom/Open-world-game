import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Deterministic PRNG for consistent crisp procedural PBR detail
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a seamless tangent-space Normal Map (Sobel filter).
 */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [nCanvas, nCtx] = createCanvas(w, h);
  const out = nCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;

      const invLen = 1 / Math.hypot(dX, dY, dZ);
      const nx = -dX * invLen;
      const ny = -dY * invLen;
      const nz = dZ * invLen;

      const idx = (y * w + x) * 4;
      dst[idx + 0] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  nCtx.putImageData(out, 0, 0);
  return configureDataTexture(nCanvas, maxAnisotropy, repeatX, repeatY);
}

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export function createAsphaltTexture(
  maxAnisotropy: number,
  hasCenterLine = true,
): PbrTextureSet {
  const size = 512;
  const rng = mulberry32(hasCenterLine ? 4101 : 4102);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  // Base aged bitumen asphalt
  ctx.fillStyle = '#2d3036';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  // Base roughness ~0.82 -> byte 210
  rCtx.fillStyle = 'rgb(212,212,212)';
  rCtx.fillRect(0, 0, size, size);

  // Patched tarmac repairs (classic Bangladeshi road overlays)
  for (let p = 0; p < 7; p++) {
    const px = 48 + rng() * (size - 140);
    const py = rng() * (size - 90);
    const pw = 40 + rng() * 90;
    const ph = 28 + rng() * 75;
    ctx.fillStyle = p % 2 === 0 ? 'rgba(24, 26, 30, 0.52)' : 'rgba(54, 57, 62, 0.36)';
    ctx.fillRect(px, py, pw, ph);
    hCtx.fillStyle = p % 2 === 0 ? 'rgba(155, 155, 155, 0.35)' : 'rgba(105, 105, 105, 0.35)';
    hCtx.fillRect(px, py, pw, ph);
    rCtx.fillStyle = p % 2 === 0 ? 'rgb(168,168,168)' : 'rgb(225,225,225)';
    rCtx.fillRect(px, py, pw, ph);
  }

  // Fine mineral aggregate stone grit
  for (let i = 0; i < 22000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = rng() > 0.85 ? 2 : 1.5;
    const v = 28 + Math.floor(rng() * 50);
    const warm = rng() > 0.72 ? 6 : 0;
    ctx.fillStyle = `rgb(${v + warm},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, w, w);

    const hv = 85 + Math.floor(rng() * 92);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, w, w);

    const rv = 175 + Math.floor(rng() * 68);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, w, w);
  }

  // Smooth worn wheel tracks (slightly glossier bitumen under sunlight & rain)
  for (const tx of [120, 348]) {
    const tGrad = ctx.createLinearGradient(tx - 16, 0, tx + 64, 0);
    tGrad.addColorStop(0, 'rgba(14, 16, 19, 0)');
    tGrad.addColorStop(0.5, 'rgba(14, 16, 19, 0.36)');
    tGrad.addColorStop(1, 'rgba(14, 16, 19, 0)');
    ctx.fillStyle = tGrad;
    ctx.fillRect(tx - 16, 0, 80, size);

    const rGrad = rCtx.createLinearGradient(tx - 16, 0, tx + 64, 0);
    rGrad.addColorStop(0, 'rgba(128, 128, 128, 0)');
    rGrad.addColorStop(0.5, 'rgba(128, 128, 128, 0.75)');
    rGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(tx - 16, 0, 80, size);
  }

  // Dusty Bangladeshi roadside sand & shoulder buildup (high matte roughness)
  const leftDust = ctx.createLinearGradient(0, 0, 84, 0);
  leftDust.addColorStop(0, 'rgba(146, 128, 100, 0.72)');
  leftDust.addColorStop(0.55, 'rgba(138, 120, 94, 0.25)');
  leftDust.addColorStop(1, 'rgba(138, 120, 94, 0)');
  ctx.fillStyle = leftDust;
  ctx.fillRect(0, 0, 84, size);

  const rightDust = ctx.createLinearGradient(size, 0, size - 84, 0);
  rightDust.addColorStop(0, 'rgba(146, 128, 100, 0.72)');
  rightDust.addColorStop(0.55, 'rgba(138, 120, 94, 0.25)');
  rightDust.addColorStop(1, 'rgba(138, 120, 94, 0)');
  ctx.fillStyle = rightDust;
  ctx.fillRect(size - 84, 0, 84, size);

  rCtx.fillStyle = 'rgba(246, 246, 246, 0.85)';
  rCtx.fillRect(0, 0, 44, size);
  rCtx.fillRect(size - 44, 0, 44, size);

  // Branching asphalt cracks carved deeply into height map
  ctx.strokeStyle = 'rgba(10, 11, 14, 0.78)';
  hCtx.strokeStyle = '#181818';
  rCtx.strokeStyle = '#fafafa';
  ctx.lineWidth = 1.5;
  hCtx.lineWidth = 2.4;
  rCtx.lineWidth = 2.0;
  for (let c = 0; c < 14; c++) {
    let cx = 56 + rng() * (size - 112);
    let cy = rng() * size;
    ctx.beginPath();
    hCtx.beginPath();
    rCtx.beginPath();
    ctx.moveTo(cx, cy);
    hCtx.moveTo(cx, cy);
    rCtx.moveTo(cx, cy);
    for (let s = 0; s < 7; s++) {
      cx += (rng() - 0.5) * 34;
      cy += 12 + rng() * 22;
      ctx.lineTo(cx, cy);
      hCtx.lineTo(cx, cy);
      rCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    hCtx.stroke();
    rCtx.stroke();
  }

  if (hasCenterLine) {
    // Slightly weathered yellow dashed divider & white shoulder lines
    ctx.fillStyle = '#e5b93b';
    for (let y = 16; y < size; y += 96) {
      ctx.fillRect(250, y, 12, 54);
      // Tire wear scuffing over paint
      ctx.fillStyle = 'rgba(42, 45, 50, 0.22)';
      ctx.fillRect(250, y + 10, 12, 6);
      ctx.fillStyle = '#e5b93b';
    }
    ctx.fillStyle = 'rgba(232, 236, 240, 0.62)';
    ctx.fillRect(26, 0, 6, size);
    ctx.fillRect(480, 0, 6, size);

    hCtx.fillStyle = '#9c9c9c';
    hCtx.fillRect(250, 16, 12, 54);
    rCtx.fillStyle = 'rgb(160,160,160)';
    rCtx.fillRect(250, 0, 12, size);
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 1, 1),
    normalMap: heightCanvasToNormalTexture(hCanvas, 2.4, maxAnisotropy, 1, 1),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 1, 1),
  };
}

export function createSidewalkTexture(maxAnisotropy: number): PbrTextureSet {
  const size = 512;
  const rng = mulberry32(2203);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  ctx.fillStyle = '#736c62';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#343434';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(235,235,235)';
  rCtx.fillRect(0, 0, size, size);

  const tile = 64;
  for (let y = 0; y < size; y += tile) {
    for (let x = 0; x < size; x += tile) {
      const shade = 122 + Math.floor(rng() * 34);
      const warm = Math.floor(rng() * 14);
      ctx.fillStyle = `rgb(${shade + warm},${shade + 3},${shade - 6})`;
      ctx.fillRect(x + 3, y + 3, tile - 5, tile - 5);

      // Subtle bevel edge highlight
      ctx.strokeStyle = 'rgba(255,250,242,0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4, y + 4, tile - 7, tile - 7);

      const hVal = 175 + Math.floor(rng() * 36);
      hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.fillRect(x + 3, y + 3, tile - 5, tile - 5);

      const rVal = 192 + Math.floor(rng() * 38);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x + 3, y + 3, tile - 5, tile - 5);
    }
  }

  // Fine sand speckle + damp moss stains along joints
  for (let i = 0; i < 6500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = 90 + Math.floor(rng() * 75);
    ctx.fillStyle = `rgba(${v},${v},${v - 4},0.28)`;
    ctx.fillRect(x, y, 2, 2);
    hCtx.fillStyle = `rgba(${v + 40},${v + 40},${v + 40},0.35)`;
    hCtx.fillRect(x, y, 2, 2);
  }

  for (let i = 0; i < 36; i++) {
    const mx = rng() * size;
    const my = rng() * size;
    const mr = 10 + rng() * 24;
    ctx.fillStyle = 'rgba(66, 80, 48, 0.24)';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    rCtx.fillStyle = 'rgba(248, 248, 248, 0.45)';
    rCtx.beginPath();
    rCtx.arc(mx, my, mr, 0, Math.PI * 2);
    rCtx.fill();
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 1, 1),
    normalMap: heightCanvasToNormalTexture(hCanvas, 2.2, maxAnisotropy, 1, 1),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 1, 1),
  };
}

export function createConcreteWallTexture(
  maxAnisotropy: number,
  baseHex = '#beb5a6',
  repeatX = 2,
  repeatY = 2,
): PbrTextureSet {
  const size = 512;
  const rng = mulberry32(9912);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(224,224,224)';
  rCtx.fillRect(0, 0, size, size);

  // Subtle plaster trowel patches
  for (let i = 0; i < 95; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = 18 + rng() * 52;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(42,38,32,0.08)';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    hCtx.fillStyle = rng() > 0.5 ? 'rgba(155,155,155,0.22)' : 'rgba(105,105,105,0.22)';
    hCtx.beginPath();
    hCtx.arc(px, py, pr, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Monsoon vertical weathering streaks
  for (let s = 0; s < 48; s++) {
    const sx = rng() * size;
    const sy = rng() * (size * 0.7);
    const sh = 40 + rng() * 140;
    const sw = 4 + rng() * 14;
    ctx.fillStyle = 'rgba(46, 52, 42, 0.14)';
    ctx.fillRect(sx, sy, sw, sh);
    rCtx.fillStyle = 'rgba(244, 244, 244, 0.45)';
    rCtx.fillRect(sx, sy, sw, sh);
  }

  // Subtle horizontal concrete formwork seams + stucco sand texture
  for (let fy = 128; fy < size; fy += 128) {
    ctx.fillStyle = 'rgba(28, 30, 32, 0.14)';
    ctx.fillRect(0, fy, size, 2);
    hCtx.fillStyle = '#4e4e4e';
    hCtx.fillRect(0, fy, size, 2);
  }
  for (let i = 0; i < 16000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const d = rng() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(24,24,24,0.08)';
    ctx.fillStyle = d;
    ctx.fillRect(x, y, 2, 2);
    const hv = 94 + Math.floor(rng() * 68);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, repeatX, repeatY),
    normalMap: heightCanvasToNormalTexture(hCanvas, 2.05, maxAnisotropy, repeatX, repeatY),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, repeatX, repeatY),
  };
}

export function createExposedBrickTexture(
  maxAnisotropy: number,
  repeatX = 2,
  repeatY = 2,
): PbrTextureSet {
  const size = 512;
  const rng = mulberry32(3311);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  // Lime mortar background
  ctx.fillStyle = '#9c9388';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#3c3c3c';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(245,245,245)';
  rCtx.fillRect(0, 0, size, size);

  const rowH = 24;
  const brickW = 56;
  for (let row = 0; row < size / rowH; row++) {
    const y = row * rowH;
    const shift = row % 2 === 0 ? 0 : brickW / 2;
    for (let x = -brickW; x < size + brickW; x += brickW) {
      const r = 132 + Math.floor(rng() * 42);
      const g = 56 + Math.floor(rng() * 24);
      const b = 38 + Math.floor(rng() * 18);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + shift + 2, y + 2, brickW - 4, rowH - 4);

      const hv = 175 + Math.floor(rng() * 52);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x + shift + 2, y + 2, brickW - 4, rowH - 4);

      const rv = 212 + Math.floor(rng() * 34);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + shift + 2, y + 2, brickW - 4, rowH - 4);
    }
  }

  for (let i = 0; i < 8000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(30,20,16,0.14)' : 'rgba(220,190,160,0.08)';
    ctx.fillRect(x, y, 2, 2);
    hCtx.fillStyle = rng() > 0.5 ? 'rgba(80,80,80,0.28)' : 'rgba(215,215,215,0.28)';
    hCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, repeatX, repeatY),
    normalMap: heightCanvasToNormalTexture(hCanvas, 2.5, maxAnisotropy, repeatX, repeatY),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, repeatX, repeatY),
  };
}

export function createWoodTexture(
  maxAnisotropy: number,
  dark = false,
): PbrTextureSet {
  const size = 256;
  const rng = mulberry32(dark ? 7711 : 7712);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  ctx.fillStyle = dark ? '#4b311c' : '#895833';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = dark ? 'rgb(212,212,212)' : 'rgb(196,196,196)';
  rCtx.fillRect(0, 0, size, size);

  // Plank seams
  for (let y = 0; y < size; y += 64) {
    ctx.fillStyle = 'rgba(18, 10, 5, 0.45)';
    ctx.fillRect(0, y, size, 3);
    hCtx.fillStyle = '#252525';
    hCtx.fillRect(0, y, size, 3);
  }

  // Fibrous wood grain
  for (let i = 0; i < 420; i++) {
    const gy = rng() * size;
    const len = 30 + rng() * 140;
    const gx = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(28, 16, 8, 0.22)' : 'rgba(215, 175, 130, 0.12)';
    ctx.fillRect(gx, gy, len, 1.5);
    const hv = rng() > 0.5 ? 105 : 152;
    hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.35)`;
    hCtx.fillRect(gx, gy, len, 1.5);
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 1, 1),
    normalMap: heightCanvasToNormalTexture(hCanvas, 1.8, maxAnisotropy, 1, 1),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 1, 1),
  };
}

export function createMarbleTexture(maxAnisotropy: number): PbrTextureSet {
  const size = 512;
  const rng = mulberry32(5123);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  ctx.fillStyle = '#ebe9e1';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#a0a0a0';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(76,76,76)';
  rCtx.fillRect(0, 0, size, size);

  // Subtle natural marble veins
  ctx.strokeStyle = 'rgba(155, 152, 144, 0.28)';
  ctx.lineWidth = 2.2;
  for (let v = 0; v < 22; v++) {
    let x = rng() * size;
    let y = rng() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      x += (rng() - 0.35) * 44;
      y += (rng() - 0.5) * 32;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Tile grout lines
  ctx.strokeStyle = 'rgba(140, 136, 128, 0.45)';
  ctx.lineWidth = 2;
  hCtx.strokeStyle = '#4a4a4a';
  hCtx.lineWidth = 2;
  rCtx.strokeStyle = 'rgb(210,210,210)';
  rCtx.lineWidth = 2;
  for (let p = 0; p < size; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(p, 0);
    hCtx.lineTo(p, size);
    hCtx.moveTo(0, p);
    hCtx.lineTo(size, p);
    hCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, size);
    rCtx.moveTo(0, p);
    rCtx.lineTo(size, p);
    rCtx.stroke();
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 3, 3),
    normalMap: heightCanvasToNormalTexture(hCanvas, 1.3, maxAnisotropy, 3, 3),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 3, 3),
  };
}

export function createRealisticSoilTexture(maxAnisotropy: number): PbrTextureSet {
  const size = 512;
  const rng = mulberry32(8821);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  // Warm sun-baked Cumilla alluvial earth & dry olive turf base (not flat neon green)
  ctx.fillStyle = '#6f6448';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(232,232,232)';
  rCtx.fillRect(0, 0, size, size);

  // Layered organic grass, dry straw, ochre soil & damp humus blotches
  for (let p = 0; p < 340; p++) {
    const px = rng() * size;
    const py = rng() * size;
    const r = 10 + rng() * 48;
    const type = rng();
    if (type < 0.36) {
      // Olive-green sunlit grass
      ctx.fillStyle = 'rgba(72, 102, 46, 0.30)';
      hCtx.fillStyle = 'rgba(184, 184, 184, 0.24)';
      rCtx.fillStyle = 'rgba(218, 218, 218, 0.34)';
    } else if (type < 0.62) {
      // Dry golden-brown summer grass / sandy dust
      ctx.fillStyle = 'rgba(138, 114, 76, 0.30)';
      hCtx.fillStyle = 'rgba(150, 150, 150, 0.24)';
      rCtx.fillStyle = 'rgba(245, 245, 245, 0.38)';
    } else if (type < 0.84) {
      // Rich mossy emerald pockets
      ctx.fillStyle = 'rgba(54, 82, 34, 0.28)';
      hCtx.fillStyle = 'rgba(195, 195, 195, 0.26)';
      rCtx.fillStyle = 'rgba(208, 208, 208, 0.34)';
    } else {
      // Damp dark earth / worn footpath shadow pockets
      ctx.fillStyle = 'rgba(78, 58, 38, 0.34)';
      hCtx.fillStyle = 'rgba(76, 76, 76, 0.32)';
      rCtx.fillStyle = 'rgba(192, 192, 192, 0.30)';
    }
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    hCtx.beginPath();
    hCtx.arc(px, py, r, 0, Math.PI * 2);
    hCtx.fill();
    rCtx.beginPath();
    rCtx.arc(px, py, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  // High-frequency grass blades, dry straw flecks & small soil pebbles
  for (let i = 0; i < 24000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const roll = rng();
    if (roll > 0.42) {
      const g = 84 + Math.floor(rng() * 58);
      const rCol = 48 + Math.floor(rng() * 38);
      ctx.fillStyle = `rgb(${rCol},${g},${28 + Math.floor(rng() * 20)})`;
      ctx.fillRect(x, y, 2, 4);
      hCtx.fillStyle = '#cfcfcf';
      hCtx.fillRect(x, y, 2, 3);
    } else if (roll > 0.16) {
      const s = 92 + Math.floor(rng() * 56);
      ctx.fillStyle = `rgb(${s + 26},${s + 10},${s - 14})`;
      ctx.fillRect(x, y, 2, 2);
      hCtx.fillStyle = rng() > 0.5 ? '#aeaeae' : '#585858';
      hCtx.fillRect(x, y, 2, 2);
    } else {
      // Sun-bleached dry straw / fine gravel
      const s = 148 + Math.floor(rng() * 44);
      ctx.fillStyle = `rgb(${s},${s - 14},${s - 42})`;
      ctx.fillRect(x, y, 2, 2);
      hCtx.fillStyle = '#dfdfdf';
      hCtx.fillRect(x, y, 2, 2);
    }
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 1, 1),
    normalMap: heightCanvasToNormalTexture(hCanvas, 2.75, maxAnisotropy, 1, 1),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 1, 1),
  };
}

export function createCorrugatedTinTexture(
  maxAnisotropy: number,
  baseHex = '#6d7a84',
  rustLevel = 0.45,
): PbrTextureSet {
  const size = 512;
  const rng = mulberry32(Math.round(rustLevel * 1000) + 600);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(112,112,112)';
  rCtx.fillRect(0, 0, size, size);

  const ribs = 24;
  const ribW = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.28)');
    grad.addColorStop(0.48, 'rgba(255,255,255,0.20)');
    grad.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribW, size);

    const bGrad = hCtx.createLinearGradient(x, 0, x + ribW, 0);
    bGrad.addColorStop(0, '#202020');
    bGrad.addColorStop(0.5, '#f2f2f2');
    bGrad.addColorStop(1, '#202020');
    hCtx.fillStyle = bGrad;
    hCtx.fillRect(x, 0, ribW, size);
  }

  // Galvanized zinc spangle & weather rust streaks (rust = much rougher matte)
  for (let i = 0; i < 4500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 3, 3);
  }

  const streakCount = Math.floor(65 * rustLevel);
  for (let s = 0; s < streakCount; s++) {
    const sx = rng() * size;
    const sy = rng() * (size * 0.8);
    const sh = 24 + rng() * 120;
    const sw = 4 + rng() * 12;
    ctx.fillStyle = `rgba(${118 + rng() * 48}, ${54 + rng() * 24}, 26, ${0.32 + rng() * 0.34})`;
    ctx.fillRect(sx, sy, sw, sh);
    rCtx.fillStyle = 'rgba(236, 236, 236, 0.8)';
    rCtx.fillRect(sx, sy, sw, sh);
    hCtx.fillStyle = 'rgba(95, 95, 95, 0.35)';
    hCtx.fillRect(sx, sy, sw, sh);
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 2, 2),
    normalMap: heightCanvasToNormalTexture(hCanvas, 2.8, maxAnisotropy, 2, 2),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 2, 2),
  };
}

export function createBuildingFacadeTexture(
  maxAnisotropy: number,
  wallColor: string,
  accentColor: string,
  floors: number,
): PbrTextureSet {
  const w = 512;
  const h = 1024;
  const rng = mulberry32(floors * 97 + wallColor.charCodeAt(1));
  const [canvas, ctx] = createCanvas(w, h);
  const [hCanvas, hCtx] = createCanvas(w, h);
  const [rCanvas, rCtx] = createCanvas(w, h);
  const [eCanvas, eCtx] = createCanvas(w, h);

  // Stucco plaster base
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#c8c8c8';
  hCtx.fillRect(0, 0, w, h);
  // Concrete plaster matte roughness ~0.88 -> 224
  rCtx.fillStyle = 'rgb(226,226,226)';
  rCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Weathering rain streaks & ground-level dampness
  const groundDamp = ctx.createLinearGradient(0, h - 170, 0, h);
  groundDamp.addColorStop(0, 'rgba(38, 44, 34, 0)');
  groundDamp.addColorStop(1, 'rgba(34, 40, 30, 0.42)');
  ctx.fillStyle = groundDamp;
  ctx.fillRect(0, h - 170, w, 170);

  for (let i = 0; i < 85; i++) {
    const sx = rng() * w;
    const sy = rng() * h;
    const sw = 8 + rng() * 24;
    const sh = 40 + rng() * 160;
    ctx.fillStyle = 'rgba(38, 42, 34, 0.14)';
    ctx.fillRect(sx, sy, sw, sh);
    rCtx.fillStyle = 'rgb(242,242,242)';
    rCtx.fillRect(sx, sy, sw, sh);
  }

  for (let i = 0; i < 14000; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
    const hv = 180 + Math.floor(rng() * 32);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, 2, 2);
  }

  const floorH = h / Math.max(1, floors);
  for (let f = 0; f < floors; f++) {
    const fy = f * floorH;
    // Floor slab cornice band + shadow below
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, fy, w, 14);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(0, fy + 14, w, 6);

    hCtx.fillStyle = '#f2f2f2';
    hCtx.fillRect(0, fy, w, 14);

    for (let col = 0; col < 3; col++) {
      const wx = 44 + col * 156;
      const wy = fy + floorH * 0.22;
      const ww = 108;
      const wh = floorH * 0.52;

      // Sunshade chajja shadow & concrete frame
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(wx - 8, wy - 10, ww + 16, 12);
      ctx.fillStyle = '#333840';
      ctx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);

      // Recessed window height + glossy glass roughness (0.08 -> 22)
      hCtx.fillStyle = '#363636';
      hCtx.fillRect(wx, wy, ww, wh);
      rCtx.fillStyle = 'rgb(22,22,22)';
      rCtx.fillRect(wx, wy, ww, wh);

      // Window glass gradient (sky reflection + interior depth)
      const glassGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      glassGrad.addColorStop(0, '#2a485e');
      glassGrad.addColorStop(0.45, '#172735');
      glassGrad.addColorStop(1, '#0e1720');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Warm lit rooms on ~35% of windows for evening/night realism
      if ((f * 3 + col + Math.floor(rng() * 3)) % 3 === 0) {
        const warmGlow = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        warmGlow.addColorStop(0, 'rgba(255, 206, 122, 0.34)');
        warmGlow.addColorStop(1, 'rgba(220, 140, 58, 0.14)');
        ctx.fillStyle = warmGlow;
        ctx.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);

        eCtx.fillStyle = '#ffbf69';
        eCtx.fillRect(wx + 5, wy + 5, ww - 10, wh - 10);
      }

      // Authentic Bangladeshi window security grille bars (slightly higher height & matte paint)
      ctx.strokeStyle = '#6f7984';
      ctx.lineWidth = 3;
      hCtx.strokeStyle = '#909090';
      hCtx.lineWidth = 3;
      rCtx.strokeStyle = 'rgb(145,145,145)';
      rCtx.lineWidth = 3;
      for (let gx = wx + 22; gx < wx + ww; gx += 22) {
        ctx.beginPath();
        ctx.moveTo(gx, wy);
        ctx.lineTo(gx, wy + wh);
        ctx.stroke();
        hCtx.beginPath();
        hCtx.moveTo(gx, wy);
        hCtx.lineTo(gx, wy + wh);
        hCtx.stroke();
        rCtx.beginPath();
        rCtx.moveTo(gx, wy);
        rCtx.lineTo(gx, wy + wh);
        rCtx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh * 0.5);
      ctx.lineTo(wx + ww, wy + wh * 0.5);
      ctx.stroke();

      // Concrete window sill ledge
      ctx.fillStyle = accentColor;
      ctx.fillRect(wx - 8, wy + wh + 3, ww + 16, 8);
      hCtx.fillStyle = '#ececec';
      hCtx.fillRect(wx - 8, wy + wh + 3, ww + 16, 8);
    }
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 1, 1),
    normalMap: heightCanvasToNormalTexture(hCanvas, 2.1, maxAnisotropy, 1, 1),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 1, 1),
    emissiveMap: configureColorTexture(eCanvas, maxAnisotropy, 1, 1),
  };
}

export function createBrickSoilTexture(
  maxAnisotropy: number,
  isVillageDirt = false,
): PbrTextureSet {
  const size = 512;
  const rng = mulberry32(isVillageDirt ? 5501 : 5502);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  ctx.fillStyle = isVillageDirt ? '#685037' : '#854a35';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#626262';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = isVillageDirt ? 'rgb(240,240,240)' : 'rgb(228,228,228)';
  rCtx.fillRect(0, 0, size, size);

  if (!isVillageDirt) {
    for (let y = 0; y < size; y += 24) {
      const offset = (y / 24) % 2 === 0 ? 0 : 24;
      for (let x = -24; x < size + 24; x += 48) {
        const r = 124 + Math.floor(rng() * 38);
        const g = 62 + Math.floor(rng() * 22);
        const b = 44 + Math.floor(rng() * 14);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + offset + 2, y + 2, 44, 20);
        const hv = 165 + Math.floor(rng() * 45);
        hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hCtx.fillRect(x + offset + 2, y + 2, 44, 20);
      }
    }
  } else {
    // Muddy wheel ruts + damp soil pockets
    ctx.fillStyle = 'rgba(54, 40, 26, 0.35)';
    ctx.fillRect(110, 0, 52, size);
    ctx.fillRect(340, 0, 52, size);
    rCtx.fillStyle = 'rgb(165,165,165)';
    rCtx.fillRect(116, 0, 40, size);
    rCtx.fillRect(346, 0, 40, size);

    for (let i = 0; i < 12000; i++) {
      const v = rng();
      ctx.fillStyle = v > 0.5 ? 'rgba(72, 55, 34, 0.42)' : 'rgba(136, 108, 72, 0.36)';
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillRect(x, y, 3, 3);
      hCtx.fillStyle = v > 0.5 ? '#4c4c4c' : '#b8b8b8';
      hCtx.fillRect(x, y, 3, 3);
    }
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 1, 1),
    normalMap: heightCanvasToNormalTexture(hCanvas, 2.4, maxAnisotropy, 1, 1),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 1, 1),
  };
}

export function createWaterNormalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [hCanvas, hCtx] = createCanvas(size, size);
  const img = hCtx.createImageData(size, size);
  const d = img.data;

  // Seamless periodic trigonometric multi-wave height field
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      const w1 = Math.sin(u * 2 + v * 1) * 0.32;
      const w2 = Math.cos(u * 3 - v * 2) * 0.25;
      const w3 = Math.sin(u * 5 + v * 4) * 0.16;
      const w4 = Math.cos(u * 7 - v * 6) * 0.12;
      const val = Math.round(THREE.MathUtils.clamp((w1 + w2 + w3 + w4) * 0.5 + 0.5, 0, 1) * 255);
      const idx = (y * size + x) * 4;
      d[idx] = val;
      d[idx + 1] = val;
      d[idx + 2] = val;
      d[idx + 3] = 255;
    }
  }
  hCtx.putImageData(img, 0, 0);
  return heightCanvasToNormalTexture(hCanvas, 1.9, maxAnisotropy, 10, 10);
}

export function createSignboardTexture(
  maxAnisotropy: number,
  bgColor: string,
  borderColor: string,
  textColor: string,
  titleBn: string,
  subtitleEn: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 384);
  ctx.scale(2, 2);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 192);

  // Subtle top sheen + lower weathering gradient for sign realism
  const sheen = ctx.createLinearGradient(0, 0, 0, 192);
  sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.strokeStyle = textColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 476, 156);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 40px "Noto Sans Bengali", "SolaimanLipi", system-ui, sans-serif';
  ctx.fillText(titleBn, 256, 74);

  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = borderColor === bgColor ? textColor : borderColor;
  ctx.fillText(subtitleEn, 256, 134);

  const tex = configureColorTexture(canvas, maxAnisotropy, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createPosterTexture(
  maxAnisotropy: number,
  bgColor: string,
  titleBn: string,
  subBn: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 320);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 308);
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px "Noto Sans Bengali", system-ui, sans-serif';
  ctx.fillText(titleBn, 128, 120);
  ctx.font = 'bold 20px "Noto Sans Bengali", system-ui, sans-serif';
  ctx.fillText(subBn, 128, 190);
  const tex = configureColorTexture(canvas, maxAnisotropy, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createRickshawArtTexture(maxAnisotropy: number, variant = 0): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const palettes = [
    ['#d91e36', '#f4c430', '#008c45', '#1d4ed8'],
    ['#0b7a4b', '#f97316', '#fde047', '#be123c'],
    ['#1e40af', '#facc15', '#16a34a', '#ef4444'],
  ];
  const pal = palettes[variant % palettes.length];

  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = pal[1];
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillRect(0, 230, 256, 26);

  for (let x = 32; x < 256; x += 64) {
    ctx.fillStyle = pal[2];
    ctx.beginPath();
    ctx.arc(x, 128, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal[1];
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 20, 128 + Math.sin(a) * 20, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = pal[3];
    ctx.beginPath();
    ctx.arc(x, 128, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  for (let x = 12; x < 256; x += 24) {
    ctx.beginPath();
    ctx.arc(x, 13, 3, 0, Math.PI * 2);
    ctx.arc(x, 243, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createBangladeshFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 154);
  ctx.fillStyle = '#006a4e';
  ctx.fillRect(0, 0, 256, 154);
  ctx.fillStyle = '#f42a41';
  ctx.beginPath();
  ctx.arc(115, 77, 46, 0, Math.PI * 2);
  ctx.fill();
  const tex = configureColorTexture(canvas, maxAnisotropy, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createTreeBarkTexture(maxAnisotropy: number): PbrTextureSet {
  const size = 256;
  const rng = mulberry32(9104);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  ctx.fillStyle = '#5c4632';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(236,236,236)';
  rCtx.fillRect(0, 0, size, size);

  // Deep vertical bark ridges & gnarled fissures
  for (let i = 0; i < 260; i++) {
    const bx = rng() * size;
    const by = rng() * size;
    const bh = 22 + rng() * 68;
    const bw = 2 + rng() * 6;
    const dark = rng() > 0.45;
    ctx.fillStyle = dark ? 'rgba(26, 18, 12, 0.55)' : 'rgba(138, 112, 82, 0.35)';
    ctx.fillRect(bx, by, bw, bh);
    hCtx.fillStyle = dark ? '#2a2a2a' : '#d6d6d6';
    hCtx.fillRect(bx, by, bw, bh);
  }
  // Subtle tropical green-gray lichen spots on bark
  for (let m = 0; m < 28; m++) {
    ctx.fillStyle = 'rgba(72, 96, 54, 0.25)';
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, 4 + rng() * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 2, 3),
    normalMap: heightCanvasToNormalTexture(hCanvas, 2.7, maxAnisotropy, 2, 3),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 2, 3),
  };
}

export function createMosaicTileTexture(maxAnisotropy: number): PbrTextureSet {
  const size = 256;
  const rng = mulberry32(6241);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#383838';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(215,215,215)';
  rCtx.fillRect(0, 0, size, size);

  const step = 64;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const tone = 216 + Math.floor(rng() * 24);
      ctx.fillStyle = `rgb(${tone},${tone + 2},${tone + 5})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      hCtx.fillStyle = '#d4d4d4';
      hCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
      rCtx.fillStyle = 'rgb(64,64,64)';
      rCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 3, 3),
    normalMap: heightCanvasToNormalTexture(hCanvas, 1.5, maxAnisotropy, 3, 3),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 3, 3),
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Alpha-cutout botanical leaf-cluster card texture for realistic dappled tree & bush canopies.
 */
export function createLeafClusterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rng = mulberry32(4409);
  const [canvas, ctx] = createCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // Inner twigs connecting the foliage spray
  ctx.strokeStyle = '#3b2b1d';
  ctx.lineWidth = 5;
  for (let t = 0; t < 6; t++) {
    const ang = -Math.PI * 0.5 + (t - 2.5) * 0.45 + (rng() - 0.5) * 0.2;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.88);
    ctx.quadraticCurveTo(
      size * 0.5 + Math.cos(ang) * 44,
      size * 0.52 + Math.sin(ang) * 40,
      size * 0.5 + Math.cos(ang) * 92,
      size * 0.48 + Math.sin(ang) * 86,
    );
    ctx.stroke();
  }

  // Overlapping natural leaves with warm sunlit edge highlights and dark core depth
  const palette = [
    ['#1d3817', '#2f5721'],
    ['#26481c', '#3c6e29'],
    ['#2f5620', '#4f8231'],
    ['#3c6223', '#669138'],
  ];
  for (let i = 0; i < 68; i++) {
    const radius = Math.pow(rng(), 0.72) * (size * 0.4);
    const angle = rng() * Math.PI * 2;
    const lx = size * 0.5 + Math.cos(angle) * radius;
    const ly = size * 0.49 + Math.sin(angle) * radius * 0.9;
    const rot = rng() * Math.PI * 2;
    const lw = 15 + rng() * 14;
    const lh = 28 + rng() * 24;
    const depth = radius / (size * 0.4);
    const pal = palette[Math.min(palette.length - 1, Math.floor(depth * 2.8 + rng() * 1.4))];

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    const grad = ctx.createLinearGradient(0, -lh * 0.5, 0, lh * 0.5);
    grad.addColorStop(0, pal[1]);
    grad.addColorStop(1, pal[0]);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -lh * 0.5);
    ctx.quadraticCurveTo(lw * 0.72, -lh * 0.1, 0, lh * 0.5);
    ctx.quadraticCurveTo(-lw * 0.72, -lh * 0.1, 0, -lh * 0.5);
    ctx.closePath();
    ctx.fill();

    // Subtle midrib vein
    ctx.strokeStyle = 'rgba(130, 175, 86, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -lh * 0.4);
    ctx.lineTo(0, lh * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  const tex = configureColorTexture(canvas, maxAnisotropy, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Alpha-cutout feathered tropical palm/coconut frond leaflet texture.
 */
export function createPalmFrondTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const rng = mulberry32(4415);
  const [canvas, ctx] = createCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  // Central woody rachis stem
  ctx.strokeStyle = '#536b2c';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.lineTo(w * 0.5, 16);
  ctx.stroke();

  const pairs = 22;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = h - 22 - t * (h - 52);
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * (w * 0.44) + 14;
    for (const side of [-1, 1]) {
      const tipX = w * 0.5 + side * span;
      const tipY = y - 18 - t * 24 + (rng() - 0.5) * 6;
      const g = Math.floor(88 + t * 38 + rng() * 18);
      ctx.fillStyle = `rgb(${Math.floor(42 + t * 28)},${g},${Math.floor(28 + t * 14)})`;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, y + 4);
      ctx.quadraticCurveTo(w * 0.5 + side * span * 0.52, y - 18, tipX, tipY);
      ctx.quadraticCurveTo(w * 0.5 + side * span * 0.48, y + 4, w * 0.5, y - 5);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = configureColorTexture(canvas, maxAnisotropy, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Alpha-cutout wild tropical grass & weed tuft silhouette for yards, parks, and roadsides.
 */
export function createGrassTuftTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rng = mulberry32(4421);
  const [canvas, ctx] = createCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const bladeCount = 34;
  for (let i = 0; i < bladeCount; i++) {
    const bx = size * (0.14 + rng() * 0.72);
    const bh = size * (0.38 + rng() * 0.52);
    const lean = (rng() - 0.5) * 68;
    const bw = 6 + rng() * 7;

    const grad = ctx.createLinearGradient(bx, size, bx + lean, size - bh);
    const isDry = rng() > 0.72;
    if (isDry) {
      grad.addColorStop(0, '#4f4a2a');
      grad.addColorStop(0.55, '#7e763a');
      grad.addColorStop(1, '#b6a15c');
    } else {
      grad.addColorStop(0, '#223819');
      grad.addColorStop(0.58, '#46692b');
      grad.addColorStop(1, '#7ea042');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - bw * 0.5, size);
    ctx.quadraticCurveTo(bx + lean * 0.35 - bw * 0.25, size - bh * 0.55, bx + lean, size - bh);
    ctx.quadraticCurveTo(bx + lean * 0.45 + bw * 0.25, size - bh * 0.52, bx + bw * 0.5, size);
    ctx.closePath();
    ctx.fill();
  }

  const tex = configureColorTexture(canvas, maxAnisotropy, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Procedural woven cotton/denim fabric PBR texture set so characters look natural instead of flat plastic.
 */
export function createFabricTexture(maxAnisotropy: number): PbrTextureSet {
  const size = 256;
  const rng = mulberry32(7205);
  const [canvas, ctx] = createCanvas(size, size);
  const [hCanvas, hCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  ctx.fillStyle = '#e5e5e5';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(228,228,228)';
  rCtx.fillRect(0, 0, size, size);

  // Subtle cross-weave warp & weft threads
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.055)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, size, 2);
    hCtx.fillStyle = y % 8 === 0 ? '#686868' : '#9c9c9c';
    hCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, 0, 2, size);
    hCtx.fillStyle = x % 8 === 0 ? 'rgba(100,100,100,0.55)' : 'rgba(170,170,170,0.55)';
    hCtx.fillRect(x, 0, 2, size);
  }

  // Soft cloth fold creases for natural character back & sleeve shading
  for (let i = 0; i < 18; i++) {
    const fx = rng() * size;
    const fy = rng() * size;
    const fw = 28 + rng() * 52;
    const fh = 10 + rng() * 24;
    const fold = ctx.createRadialGradient(fx, fy, 2, fx, fy, fw * 0.6);
    fold.addColorStop(0, rng() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)');
    fold.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fold;
    ctx.fillRect(fx - fw * 0.6, fy - fh * 0.6, fw * 1.2, fh * 1.2);
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 2, 2),
    normalMap: heightCanvasToNormalTexture(hCanvas, 1.45, maxAnisotropy, 2, 2),
    roughnessMap: configureDataTexture(rCanvas, maxAnisotropy, 2, 2),
  };
}
