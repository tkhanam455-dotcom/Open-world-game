import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { mergeStaticGroupMeshes } from './meshOptimizer';
import type { CharacterRig, VehicleModel } from './models';
import { createCharacterModel } from './models';
import { VehicleCustomization } from './types';
import { createCustomPlateTexture } from './vehicleShared';

// ============================================================================
// SHARED PROCEDURAL PBR TEXTURE & MATERIAL CACHE (Android-friendly, Zero 404)
// ============================================================================

interface BikeTexturePack {
  tireColor: THREE.CanvasTexture;
  tireBump: THREE.CanvasTexture;
  carbonColor: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  brushedBump: THREE.CanvasTexture;
  seatColor: THREE.CanvasTexture;
  seatBump: THREE.CanvasTexture;
  hornetDash: THREE.CanvasTexture;
  r15Dash: THREE.CanvasTexture;
  rotorColor: THREE.CanvasTexture;
  ventGrill: THREE.CanvasTexture;
}

let cachedTexPack: BikeTexturePack | null = null;
const cachedDecals = new Map<string, THREE.CanvasTexture>();
const cachedMaterials = new Map<string, THREE.Material>();

function getMaxTexDim(preferred: number): number {
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return isMobile ? Math.min(preferred, 1024) : preferred;
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeat = false,
  aniso = 8,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function getSharedMat<T extends THREE.Material>(key: string, create: () => T): T {
  const existing = cachedMaterials.get(key);
  if (existing) return existing as T;
  const mat = create();
  mat.userData.sharedAsset = true;
  cachedMaterials.set(key, mat);
  return mat;
}

function getBikeTexturePack(): BikeTexturePack {
  if (cachedTexPack) return cachedTexPack;
  const sz = getMaxTexDim(1024);

  // 1. Directional Sport Tire Tread (color + bump)
  const tc = document.createElement('canvas');
  tc.width = sz;
  tc.height = sz / 2;
  const tctx = tc.getContext('2d')!;
  tctx.fillStyle = '#14161a';
  tctx.fillRect(0, 0, tc.width, tc.height);

  const tb = document.createElement('canvas');
  tb.width = sz;
  tb.height = sz / 2;
  const tbctx = tb.getContext('2d')!;
  tbctx.fillStyle = '#c8c8c8';
  tbctx.fillRect(0, 0, tb.width, tb.height);

  // Micro rubber grain
  for (let i = 0; i < 6500; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * tc.width;
    const py = Math.abs(y) * tc.height;
    const v = 18 + (i % 14);
    tctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    tctx.fillRect(px, py, 2, 2);
  }

  // Diagonal V-groove sport siping
  const steps = 16;
  const stepX = tc.width / steps;
  tctx.strokeStyle = '#07080a';
  tctx.lineWidth = Math.max(4, sz * 0.011);
  tctx.lineCap = 'round';
  tbctx.strokeStyle = '#1e1e1e';
  tbctx.lineWidth = Math.max(5, sz * 0.013);
  tbctx.lineCap = 'round';

  const midY = tc.height * 0.5;
  for (let i = -1; i <= steps + 1; i++) {
    const x0 = i * stepX;
    for (const dir of [-1, 1]) {
      const offset = dir < 0 ? 0 : stepX * 0.5;
      // Primary diagonal water channel
      tctx.beginPath();
      tctx.moveTo(x0 + offset, midY + dir * tc.height * 0.04);
      tctx.lineTo(x0 + offset + stepX * 0.65, midY + dir * tc.height * 0.36);
      tctx.stroke();

      tbctx.beginPath();
      tbctx.moveTo(x0 + offset, midY + dir * tc.height * 0.04);
      tbctx.lineTo(x0 + offset + stepX * 0.65, midY + dir * tc.height * 0.36);
      tbctx.stroke();

      // Secondary shorter sport groove
      tctx.beginPath();
      tctx.moveTo(x0 + offset + stepX * 0.32, midY + dir * tc.height * 0.14);
      tctx.lineTo(x0 + offset + stepX * 0.68, midY + dir * tc.height * 0.25);
      tctx.stroke();

      tbctx.beginPath();
      tbctx.moveTo(x0 + offset + stepX * 0.32, midY + dir * tc.height * 0.14);
      tbctx.lineTo(x0 + offset + stepX * 0.68, midY + dir * tc.height * 0.25);
      tbctx.stroke();
    }
  }
  // Subtle sidewall sheen strip
  tctx.fillStyle = '#1e2127';
  tctx.fillRect(0, 0, tc.width, tc.height * 0.08);
  tctx.fillRect(0, tc.height * 0.92, tc.width, tc.height * 0.08);

  const tireColor = finalizeTex(tc, true, true, 8);
  tireColor.repeat.set(3, 1);
  const tireBump = finalizeTex(tb, false, true, 8);
  tireBump.repeat.set(3, 1);

  // 2. Twill 2x2 Carbon Fiber Weave (color + bump)
  const cs = Math.min(512, sz);
  const cc = document.createElement('canvas');
  cc.width = cs;
  cc.height = cs;
  const cctx = cc.getContext('2d')!;
  const cb = document.createElement('canvas');
  cb.width = cs;
  cb.height = cs;
  const cbctx = cb.getContext('2d')!;
  const cell = cs / 32;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const twill = (x + y) % 4 < 2;
      const g = cctx.createLinearGradient(
        x * cell,
        y * cell,
        twill ? x * cell + cell : x * cell,
        twill ? y * cell : y * cell + cell,
      );
      if (twill) {
        g.addColorStop(0, '#161920');
        g.addColorStop(0.5, '#2c323d');
        g.addColorStop(1, '#12151a');
      } else {
        g.addColorStop(0, '#0d0f13');
        g.addColorStop(0.5, '#1d222a');
        g.addColorStop(1, '#090b0f');
      }
      cctx.fillStyle = g;
      cctx.fillRect(x * cell, y * cell, cell, cell);
      cbctx.fillStyle = twill ? '#d8d8d8' : '#585858';
      cbctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  const carbonColor = finalizeTex(cc, true, true, 8);
  carbonColor.repeat.set(2.5, 2.5);
  const carbonBump = finalizeTex(cb, false, true, 8);
  carbonBump.repeat.set(2.5, 2.5);

  // 3. Brushed Anodized Metal Bump
  const bc = document.createElement('canvas');
  bc.width = 512;
  bc.height = 512;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y++) {
    const shade = 104 + Math.floor(Math.sin(y * 1.9 + Math.cos(y * 0.4) * 5) * 24 + (y % 3) * 8);
    bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bctx.fillRect(0, y, 512, 1);
  }
  const brushedBump = finalizeTex(bc, false, true, 4);

  // 4. Perforated Sport Seat Leatherette Vinyl
  const sc = document.createElement('canvas');
  sc.width = 512;
  sc.height = 512;
  const sctx = sc.getContext('2d')!;
  const sb = document.createElement('canvas');
  sb.width = 512;
  sb.height = 512;
  const sbctx = sb.getContext('2d')!;
  sctx.fillStyle = '#17191d';
  sctx.fillRect(0, 0, 512, 512);
  sbctx.fillStyle = '#a0a0a0';
  sbctx.fillRect(0, 0, 512, 512);
  for (let y = 6; y < 512; y += 12) {
    for (let x = 6; x < 512; x += 12) {
      const ox = (y / 12) % 2 === 0 ? 0 : 6;
      sctx.fillStyle = '#0c0e11';
      sctx.beginPath();
      sctx.arc(x + ox, y, 2.2, 0, Math.PI * 2);
      sctx.fill();
      sbctx.fillStyle = '#383838';
      sbctx.beginPath();
      sbctx.arc(x + ox, y, 2.2, 0, Math.PI * 2);
      sbctx.fill();
    }
  }
  const seatColor = finalizeTex(sc, true, true, 4);
  seatColor.repeat.set(2, 2);
  const seatBump = finalizeTex(sb, false, true, 4);
  seatBump.repeat.set(2, 2);

  // 5. Honeycomb Intake Mesh Vent
  const vc = document.createElement('canvas');
  vc.width = 256;
  vc.height = 256;
  const vctx = vc.getContext('2d')!;
  vctx.fillStyle = '#090b0e';
  vctx.fillRect(0, 0, 256, 256);
  vctx.strokeStyle = '#2d333d';
  vctx.lineWidth = 3;
  const hr = 14;
  for (let row = 0; row < 20; row++) {
    for (let col = 0; col < 14; col++) {
      const cx = col * hr * 1.75 + (row % 2 ? hr * 0.875 : 0);
      const cy = row * hr * 1.5;
      vctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        const px = cx + Math.cos(a) * (hr * 0.82);
        const py = cy + Math.sin(a) * (hr * 0.82);
        if (k === 0) vctx.moveTo(px, py);
        else vctx.lineTo(px, py);
      }
      vctx.closePath();
      vctx.stroke();
    }
  }
  const ventGrill = finalizeTex(vc, true, true, 4);
  ventGrill.repeat.set(2, 1.5);

  // 6. Stainless Cross-Drilled Brake Rotor Texture
  const rc = document.createElement('canvas');
  rc.width = 512;
  rc.height = 512;
  const rctx = rc.getContext('2d')!;
  const radG = rctx.createRadialGradient(256, 256, 40, 256, 256, 256);
  radG.addColorStop(0, '#1f2329');
  radG.addColorStop(0.50, '#2a3038');
  radG.addColorStop(0.53, '#aeb8c2');
  radG.addColorStop(0.76, '#cbd5e1');
  radG.addColorStop(0.95, '#94a3b8');
  radG.addColorStop(1, '#64748b');
  rctx.fillStyle = radG;
  rctx.fillRect(0, 0, 512, 512);
  // Radial sweep brushing marks
  rctx.strokeStyle = 'rgba(255,255,255,0.14)';
  for (let rr = 140; rr < 248; rr += 3) {
    rctx.beginPath();
    rctx.arc(256, 256, rr, 0, Math.PI * 2);
    rctx.stroke();
  }
  // Cross-drilled cooling holes
  rctx.fillStyle = '#0c0f14';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    for (let j = 0; j < 3; j++) {
      const dist = 165 + j * 28;
      const aa = a + j * 0.08;
      rctx.beginPath();
      rctx.arc(256 + Math.cos(aa) * dist, 256 + Math.sin(aa) * dist, 6.5, 0, Math.PI * 2);
      rctx.fill();
    }
  }
  const rotorColor = finalizeTex(rc, true, false, 8);

  // 7. Honda CB Hornet 160R Cyan-Blue Backlit Digital LCD Cluster
  const hd = document.createElement('canvas');
  hd.width = 512;
  hd.height = 256;
  const hctx = hd.getContext('2d')!;
  const hgrad = hctx.createLinearGradient(0, 0, 0, 256);
  hgrad.addColorStop(0, '#07243a');
  hgrad.addColorStop(1, '#041320');
  hctx.fillStyle = hgrad;
  hctx.fillRect(0, 0, 512, 256);
  hctx.strokeStyle = '#38bdf8';
  hctx.lineWidth = 5;
  hctx.strokeRect(10, 10, 492, 236);
  // Tachometer arc bars across top
  for (let i = 0; i < 20; i++) {
    hctx.fillStyle = i > 15 ? '#f43f5e' : '#38bdf8';
    hctx.fillRect(28 + i * 22, 34 - Math.max(0, (i - 10) * 1.4), 16, 26 + Math.max(0, i * 0.5));
  }
  hctx.fillStyle = '#e0f2fe';
  hctx.font = 'bold 104px "Inter", sans-serif';
  hctx.textAlign = 'center';
  hctx.fillText('00', 225, 184);
  hctx.font = 'bold 26px "Inter", sans-serif';
  hctx.fillStyle = '#7dd3fc';
  hctx.fillText('KM/H', 225, 220);
  // Gear & Fuel block
  hctx.fillStyle = '#22c55e';
  hctx.font = 'bold 64px "Inter", sans-serif';
  hctx.fillText('N', 415, 150);
  hctx.fillStyle = '#93c5fd';
  hctx.font = 'bold 20px "Inter", sans-serif';
  hctx.fillText('HORNET 160R', 402, 215);
  for (let i = 0; i < 6; i++) {
    hctx.fillStyle = i < 5 ? '#38bdf8' : '#1e3a5f';
    hctx.fillRect(42, 185 - i * 16, 46, 11);
  }
  const hornetDash = finalizeTex(hd, true, false, 8);

  // 8. Yamaha R15 V4 High-Contrast TFT Racing Dash
  const rd = document.createElement('canvas');
  rd.width = 512;
  rd.height = 256;
  const dctx = rd.getContext('2d')!;
  dctx.fillStyle = '#070a10';
  dctx.fillRect(0, 0, 512, 256);
  dctx.strokeStyle = '#3b82f6';
  dctx.lineWidth = 4;
  dctx.strokeRect(8, 8, 496, 240);
  // Curved racing RPM bar graph
  for (let i = 0; i < 24; i++) {
    dctx.fillStyle = i > 18 ? '#ef4444' : i > 12 ? '#f59e0b' : '#f8fafc';
    const x = 24 + i * 19;
    const h = i < 6 ? 18 + i * 4 : 42;
    dctx.fillRect(x, 76 - h, 14, h);
  }
  dctx.fillStyle = '#38bdf8';
  dctx.font = 'bold 20px "Inter", sans-serif';
  dctx.fillText('TRACK  ·  TCS ON  ·  VVA', 26, 108);
  dctx.fillStyle = '#f8fafc';
  dctx.font = 'bold 108px "Inter", sans-serif';
  dctx.textAlign = 'center';
  dctx.fillText('0', 215, 206);
  dctx.font = 'bold 22px "Inter", sans-serif';
  dctx.fillStyle = '#94a3b8';
  dctx.fillText('KM/H', 215, 232);
  dctx.fillStyle = '#22c55e';
  dctx.font = 'bold 78px "Inter", sans-serif';
  dctx.fillText('N', 410, 198);
  dctx.fillStyle = '#60a5fa';
  dctx.font = 'bold 18px "Inter", sans-serif';
  dctx.fillText('R15 V4', 410, 232);
  const r15Dash = finalizeTex(rd, true, false, 8);

  cachedTexPack = {
    tireColor,
    tireBump,
    carbonColor,
    carbonBump,
    brushedBump,
    seatColor,
    seatBump,
    hornetDash,
    r15Dash,
    rotorColor,
    ventGrill,
  };
  return cachedTexPack;
}

function getHornetDecalTex(accentHex: string): THREE.CanvasTexture {
  const key = `hornet:${accentHex}`;
  const ex = cachedDecals.get(key);
  if (ex) return ex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 192);

  // Sharp angular racing slashes
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(16, 148);
  ctx.lineTo(188, 128);
  ctx.lineTo(496, 46);
  ctx.lineTo(474, 72);
  ctx.lineTo(192, 152);
  ctx.lineTo(10, 168);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(85, 160);
  ctx.lineTo(496, 82);
  ctx.lineTo(486, 94);
  ctx.lineTo(95, 170);
  ctx.closePath();
  ctx.fill();

  // "HORNET" aggressive stencil lettering
  ctx.save();
  ctx.transform(1, -0.1, -0.22, 1, 0, 22);
  ctx.font = 'italic 900 58px "Inter", "Segoe UI", sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('HORNET', 66, 96);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('HORNET', 62, 92);
  ctx.font = 'italic 900 32px "Inter", "Segoe UI", sans-serif';
  ctx.fillStyle = '#ef4444';
  ctx.fillText('160R', 330, 124);
  ctx.restore();

  const tex = finalizeTex(c, true, false, 8);
  cachedDecals.set(key, tex);
  return tex;
}

function getR15DecalTex(accentHex: string, isLightPaint: boolean): THREE.CanvasTexture {
  const key = `r15v4:${accentHex}:${isLightPaint ? 1 : 0}`;
  const ex = cachedDecals.get(key);
  if (ex) return ex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 192);

  // Dynamic supersport speed stripe livery
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(20, 134);
  ctx.lineTo(290, 82);
  ctx.lineTo(492, 26);
  ctx.lineTo(480, 54);
  ctx.lineTo(286, 108);
  ctx.lineTo(14, 158);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(140, 148);
  ctx.lineTo(486, 70);
  ctx.lineTo(476, 84);
  ctx.lineTo(150, 162);
  ctx.closePath();
  ctx.fill();

  // Sharp "R15" + "V4" + "VVA" branding
  ctx.save();
  ctx.transform(1, -0.09, -0.26, 1, 0, 18);
  ctx.font = 'italic 900 76px "Inter", "Segoe UI", sans-serif';
  ctx.fillStyle = isLightPaint ? '#0f172a' : '#f8fafc';
  ctx.fillText('R15', 74, 96);
  ctx.font = 'italic 900 30px "Inter", "Segoe UI", sans-serif';
  ctx.fillStyle = '#ef4444';
  ctx.fillText('V4', 242, 92);
  ctx.font = 'bold 20px "Inter", "Segoe UI", sans-serif';
  ctx.fillStyle = isLightPaint ? '#1e3a8a' : '#bae6fd';
  ctx.fillText('VVA  ·  QUICK SHIFT', 74, 126);
  ctx.restore();

  const tex = finalizeTex(c, true, false, 8);
  cachedDecals.set(key, tex);
  return tex;
}

// ============================================================================
// PRECISION GEOMETRY HELPERS
// ============================================================================

/** Extrudes a 2D [z, y] silhouette across X centered at 0 (front = +Z, up = +Y). */
function extrudeSideZY(
  pts: [number, number][],
  width: number,
  bevel = 0.014,
  bevelSegs = 2,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevelSegs,
    steps: 1,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Curved solid tire fender wrapping over a tire centered at origin (a=0=+Z, PI/2=+Y, PI=-Z). */
function makeTireFenderGeo(
  innerR: number,
  width: number,
  thickness: number,
  startAngle: number,
  endAngle: number,
  segments = 16,
): THREE.ExtrudeGeometry {
  const outerR = innerR + thickness;
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const a = startAngle + (i / segments) * (endAngle - startAngle);
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const a = startAngle + (i / segments) * (endAngle - startAngle);
    shape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    steps: 1,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Wave/petal motorcycle brake disc rotor lying in Y-Z plane (axle along X). */
function makePetalRotorGeo(outerR: number, innerR: number, thickness: number, petals = 10): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const steps = petals * 6;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wave = Math.sin(a * petals) * (outerR * 0.045);
    const r = outerR + wave;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const hole = new THREE.Path();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Curved rounded-profile sport tubeless tire (LatheGeometry rotated so axle runs along X). */
function makeSportTireGeo(outerR: number, width: number, rimR: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rimR, -hw * 0.80),
    new THREE.Vector2(rimR + (outerR - rimR) * 0.25, -hw * 0.96),
    new THREE.Vector2(rimR + (outerR - rimR) * 0.58, -hw * 0.98),
    new THREE.Vector2(rimR + (outerR - rimR) * 0.86, -hw * 0.72),
    new THREE.Vector2(outerR - 0.004, -hw * 0.34),
    new THREE.Vector2(outerR, 0),
    new THREE.Vector2(outerR - 0.004, hw * 0.34),
    new THREE.Vector2(rimR + (outerR - rimR) * 0.86, hw * 0.72),
    new THREE.Vector2(rimR + (outerR - rimR) * 0.58, hw * 0.98),
    new THREE.Vector2(rimR + (outerR - rimR) * 0.25, hw * 0.96),
    new THREE.Vector2(rimR, hw * 0.80),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2); // Lathe axis Y -> X (axle along X)
  geo.computeVertexNormals();
  return geo;
}

/** High-detail alloy motorcycle wheel with 10 split Y-spokes, rim stripe, petal disc & rear sprocket. */
function buildSportBikeWheel(opts: {
  outerR: number;
  width: number;
  rimR: number;
  rimColor: string | number;
  stripeColor: string | number;
  discOuterR: number;
  isRear: boolean;
  carrierColor: number;
  chainColor: number;
  mats: MaterialLibrary;
  tex: BikeTexturePack;
}): THREE.Group {
  const {
    outerR,
    width,
    rimR,
    rimColor,
    stripeColor,
    discOuterR,
    isRear,
    carrierColor,
    chainColor,
    tex,
  } = opts;
  const wheel = new THREE.Group();

  const tireMat = getSharedMat(`mb:tire:${tex.tireColor.uuid}`, () =>
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.tireColor,
      bumpMap: tex.tireBump,
      bumpScale: 0.008,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const rimMat = getSharedMat(`mb:rim:${rimColor}`, () =>
    new THREE.MeshPhysicalMaterial({
      color: rimColor,
      roughness: 0.24,
      metalness: 0.72,
      clearcoat: 0.75,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.5,
    }),
  );
  const stripeMat = getSharedMat(`mb:rimstripe:${stripeColor}`, () =>
    new THREE.MeshStandardMaterial({
      color: stripeColor,
      roughness: 0.25,
      metalness: 0.35,
    }),
  );
  const rotorMat = getSharedMat(`mb:rotor:${tex.rotorColor.uuid}`, () =>
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: tex.rotorColor,
      bumpMap: tex.brushedBump,
      bumpScale: 0.003,
      roughness: 0.26,
      metalness: 0.90,
      envMapIntensity: 1.65,
    }),
  );
  const carrierMat = getSharedMat(`mb:carrier:${carrierColor}`, () =>
    new THREE.MeshStandardMaterial({
      color: carrierColor,
      roughness: 0.34,
      metalness: 0.78,
    }),
  );
  const hubMat = getSharedMat('mb:hubDark', () =>
    new THREE.MeshStandardMaterial({
      color: 0x1e2229,
      roughness: 0.36,
      metalness: 0.82,
    }),
  );

  // Curved radial sport tire
  const tireMesh = new THREE.Mesh(makeSportTireGeo(outerR, width, rimR), tireMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  wheel.add(tireMesh);

  // Outer alloy rim barrel + recessed bead flanges + pinstripe decals on both sides
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR + 0.004, rimR + 0.004, width * 0.78, 28, 1, true),
    rimMat,
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.material = rimMat;
  wheel.add(barrel);

  for (const sx of [-1, 1]) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.011, 8, 28), rimMat);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = sx * (width * 0.39);
    wheel.add(lip);

    const stripe = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.003, 0.0045, 6, 28), stripeMat);
    stripe.rotation.y = Math.PI / 2;
    stripe.position.x = sx * (width * 0.42);
    wheel.add(stripe);
  }

  // Central machined hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, width * 0.86, 16), hubMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  // 5 Split Y-Spokes (10 tapered alloy spokes total!)
  const spokeLen = rimR - 0.048;
  const spokeGeo = new THREE.BoxGeometry(0.016, spokeLen, 0.018);
  for (let i = 0; i < 5; i++) {
    const baseA = (i / 5) * Math.PI * 2;
    for (const splay of [-0.145, 0.145]) {
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      const aMid = baseA + splay * 0.52;
      const rMid = 0.052 + spokeLen * 0.48;
      sp.position.set(0, Math.sin(aMid) * rMid, Math.cos(aMid) * rMid);
      sp.rotation.x = Math.PI / 2 - (baseA + splay);
      wheel.add(sp);
    }
  }

  // RIGHT side (-X when facing +Z): Wave / Petal Brake Disc Rotor + Floating Carrier
  const discX = -(width * 0.48 + 0.014);
  const rotor = new THREE.Mesh(
    makePetalRotorGeo(discOuterR, discOuterR * 0.62, 0.007, isRear ? 8 : 10),
    rotorMat,
  );
  rotor.position.x = discX;
  wheel.add(rotor);

  const carrier = new THREE.Mesh(
    new THREE.CylinderGeometry(discOuterR * 0.63, discOuterR * 0.63, 0.010, 18),
    carrierMat,
  );
  carrier.rotation.z = Math.PI / 2;
  carrier.position.x = discX;
  wheel.add(carrier);

  // 6 Floating rotor bobbins
  const bobbinGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.014, 8);
  bobbinGeo.rotateZ(Math.PI / 2);
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const bob = new THREE.Mesh(bobbinGeo, carrierMat);
    bob.position.set(discX, Math.sin(a) * discOuterR * 0.61, Math.cos(a) * discOuterR * 0.61);
    wheel.add(bob);
  }

  // LEFT side (+X when facing +Z): Rear Drive Sprocket on rear wheel
  if (isRear) {
    const spX = width * 0.48 + 0.016;
    const spMat = getSharedMat(`mb:sprocket:${chainColor}`, () =>
      new THREE.MeshStandardMaterial({
        color: chainColor,
        roughness: 0.30,
        metalness: 0.88,
      }),
    );
    const sprocket = new THREE.Mesh(makePetalRotorGeo(0.106, 0.046, 0.009, 24), spMat);
    sprocket.position.x = spX;
    wheel.add(sprocket);
  }

  mergeStaticGroupMeshes(wheel, { disposeSourceGeometries: true });
  return wheel;
}

function makePipeTube(
  pts: [number, number, number][],
  radius: number,
  mat: THREE.Material,
  tubularSegs = 20,
  radialSegs = 10,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function isHexLight(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return r * 0.299 + g * 0.587 + b * 0.114 > 165;
}

function makeBikePaintMat(hex: string, isMatte: boolean): THREE.MeshPhysicalMaterial {
  return getSharedMat(`mb:paint:${hex.toLowerCase()}:${isMatte ? 1 : 0}`, () =>
    new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: isMatte ? 0.42 : 0.12,
      metalness: isMatte ? 0.24 : 0.62,
      clearcoat: isMatte ? 0.22 : 1.0,
      clearcoatRoughness: isMatte ? 0.34 : 0.035,
      ior: 1.54,
      reflectivity: 0.98,
      iridescence: isMatte ? 0.0 : 0.09,
      iridescenceIOR: 1.38,
      envMapIntensity: isMatte ? 1.2 : 2.1,
    }),
  );
}

function makeCommonBikeMaterials(tex: BikeTexturePack) {
  return {
    carbon: getSharedMat(`mb:carbon:${tex.carbonColor.uuid}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: tex.carbonColor,
        bumpMap: tex.carbonBump,
        bumpScale: 0.004,
        roughness: 0.26,
        metalness: 0.35,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.45,
      }),
    ),
    matteBlack: getSharedMat('mb:matteBlack', () =>
      new THREE.MeshStandardMaterial({
        color: 0x16191e,
        roughness: 0.78,
        metalness: 0.12,
      }),
    ),
    glossBlack: getSharedMat('mb:glossBlack', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x0b0d12,
        roughness: 0.12,
        metalness: 0.28,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.65,
      }),
    ),
    chrome: getSharedMat('mb:chrome', () =>
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.08,
        metalness: 0.98,
        envMapIntensity: 2.0,
      }),
    ),
    brushedAlloy: getSharedMat(`mb:brushedAlloy:${tex.brushedBump.uuid}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        bumpMap: tex.brushedBump,
        bumpScale: 0.003,
        roughness: 0.26,
        metalness: 0.88,
        envMapIntensity: 1.55,
      }),
    ),
    gunmetal: getSharedMat('mb:gunmetal', () =>
      new THREE.MeshStandardMaterial({
        color: 0x3f4652,
        bumpMap: tex.brushedBump,
        bumpScale: 0.002,
        roughness: 0.34,
        metalness: 0.78,
        envMapIntensity: 1.35,
      }),
    ),
    goldUsd: getSharedMat('mb:goldUsd', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xd4a238,
        bumpMap: tex.brushedBump,
        bumpScale: 0.002,
        roughness: 0.20,
        metalness: 0.94,
        clearcoat: 0.55,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.9,
      }),
    ),
    goldChain: getSharedMat('mb:goldChain', () =>
      new THREE.MeshStandardMaterial({
        color: 0xc89d3a,
        roughness: 0.28,
        metalness: 0.86,
      }),
    ),
    bronzeCover: getSharedMat('mb:bronzeCover', () =>
      new THREE.MeshStandardMaterial({
        color: 0x7c6f5b,
        roughness: 0.34,
        metalness: 0.80,
      }),
    ),
    titaniumPipe: getSharedMat('mb:titaniumPipe', () =>
      new THREE.MeshStandardMaterial({
        color: 0x8e867c,
        bumpMap: tex.brushedBump,
        bumpScale: 0.002,
        roughness: 0.28,
        metalness: 0.90,
        envMapIntensity: 1.6,
      }),
    ),
    seatVinyl: getSharedMat(`mb:seatVinyl:${tex.seatColor.uuid}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.seatColor,
        bumpMap: tex.seatBump,
        bumpScale: 0.005,
        roughness: 0.84,
        metalness: 0.04,
      }),
    ),
    ventMesh: getSharedMat(`mb:ventMesh:${tex.ventGrill.uuid}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.ventGrill,
        roughness: 0.65,
        metalness: 0.45,
      }),
    ),
    mirrorGlass: getSharedMat('mb:mirrorGlass', () =>
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.04,
        metalness: 1.0,
        envMapIntensity: 2.2,
      }),
    ),
    redReflector: getSharedMat('mb:redRefl', () =>
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x991b1b,
        emissiveIntensity: 0.28,
        roughness: 0.16,
      }),
    ),
    shockRed: getSharedMat('mb:shockRed', () =>
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.28,
        metalness: 0.32,
      }),
    ),
    shockYellow: getSharedMat('mb:shockYellow', () =>
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.30,
        metalness: 0.24,
      }),
    ),
    caliperGold: getSharedMat('mb:caliperGold', () =>
      new THREE.MeshStandardMaterial({
        color: 0xb98b2e,
        roughness: 0.28,
        metalness: 0.82,
      }),
    ),
    caliperDark: getSharedMat('mb:caliperDark', () =>
      new THREE.MeshStandardMaterial({
        color: 0x262930,
        roughness: 0.32,
        metalness: 0.72,
      }),
    ),
    clearLens: getSharedMat('mb:clearLens', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xf1f5f9,
        roughness: 0.06,
        metalness: 0.05,
        transparent: true,
        opacity: 0.30,
        depthWrite: false,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.8,
      }),
    ),
    smokedVisor: getSharedMat('mb:smokedVisor', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x0e131b,
        roughness: 0.06,
        metalness: 0.08,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        ior: 1.5,
        envMapIntensity: 2.0,
        side: THREE.DoubleSide,
      }),
    ),
    rubberGrip: getSharedMat('mb:rubberGrip', () =>
      new THREE.MeshStandardMaterial({
        color: 0x181a1e,
        roughness: 0.92,
        metalness: 0.02,
      }),
    ),
    plateMat: (plateText: string) => {
      const pTex = createCustomPlateTexture(plateText, false);
      return getSharedMat(`mb:plate:${pTex.uuid}`, () =>
        new THREE.MeshStandardMaterial({
          map: pTex,
          roughness: 0.36,
          metalness: 0.14,
        }),
      );
    },
  };
}

function makeLiveLightMats(headlightStyle = 'hid') {
  const hlColor =
    headlightStyle === 'xenon'
      ? 0xdbeafe
      : headlightStyle === 'amber'
        ? 0xfef3c7
        : 0xf8fafc;
  const hlEmissive =
    headlightStyle === 'xenon'
      ? 0x60a5fa
      : headlightStyle === 'amber'
        ? 0xf59e0b
        : 0xe0f2fe;

  const headlightMat = new THREE.MeshStandardMaterial({
    color: hlColor,
    emissive: hlEmissive,
    emissiveIntensity: 1.35,
    roughness: 0.08,
    metalness: 0.15,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf0f9ff,
    emissiveIntensity: 1.15,
    roughness: 0.10,
    metalness: 0.10,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.85,
    roughness: 0.14,
    metalness: 0.1,
  });
  const leftIndMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.12,
    roughness: 0.18,
  });
  const rightIndMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.12,
    roughness: 0.18,
  });
  return { headlightMat, drlMat, brakeMat, leftIndMat, rightIndMat };
}

function attachRiderWithHelmet(
  bodyGroup: THREE.Group,
  mats: MaterialLibrary,
  variant: number,
  helmetColor: number,
  visorColor: number,
  leanX: number,
  armX: number,
  legX: number,
  posY: number,
  posZ: number,
): CharacterRig {
  const rider = createCharacterModel(mats, { role: 'citizen', variant });
  rider.group.position.set(0, posY, posZ);
  rider.torso.rotation.x = leanX;
  rider.leftArm.rotation.x = armX;
  rider.rightArm.rotation.x = armX;
  rider.leftLeg.rotation.x = legX;
  rider.rightLeg.rotation.x = legX;

  const hGroup = new THREE.Group();
  hGroup.position.set(0, 0.21, 0);
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(0.158, 16, 12),
    getSharedMat(`mb:helmet:${helmetColor}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: helmetColor,
        roughness: 0.14,
        metalness: 0.45,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      }),
    ),
  );
  shell.scale.set(0.95, 0.96, 1.12);
  hGroup.add(shell);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.146, 0.142, 0.092, 16, 1, true, -0.82, 1.64),
    getSharedMat(`mb:hvisor:${visorColor}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: visorColor,
        roughness: 0.06,
        metalness: 0.65,
        clearcoat: 1.0,
        side: THREE.DoubleSide,
      }),
    ),
  );
  visor.position.set(0, 0.015, 0.036);
  visor.rotation.x = 0.08;
  hGroup.add(visor);

  rider.head.add(hGroup);
  bodyGroup.add(rider.group);
  return rider;
}

function attachCompactCrashGuard(bodyGroup: THREE.Group, mat: THREE.Material): void {
  for (const sx of [-1, 1]) {
    bodyGroup.add(
      makePipeTube(
        [
          [sx * 0.08, 0.50, 0.30],
          [sx * 0.29, 0.48, 0.24],
          [sx * 0.28, 0.34, 0.14],
          [sx * 0.09, 0.32, 0.18],
        ],
        0.013,
        mat,
        12,
        6,
      ),
    );
  }
}

// ============================================================================
// 1. HONDA CB HORNET 160R — Muscular Streetfighter (162.7cc)
// ============================================================================

export function buildHondaHornet160R(
  mats: MaterialLibrary,
  variant = 0,
  custom?: VehicleCustomization,
): VehicleModel {
  const tex = getBikeTexturePack();
  const m = makeCommonBikeMaterials(tex);
  const paintHex = custom?.paintColor ?? '#2f9e1f';
  const isMatte = paintHex.toLowerCase() === '#18181b' || paintHex.toLowerCase() === '#27272a';
  const paintMat = makeBikePaintMat(paintHex, isMatte);
  const accentHex = isHexLight(paintHex) ? '#dc2626' : '#f8fafc';
  const decalMat = getSharedMat(`mb:hornetDecal:${accentHex}`, () =>
    new THREE.MeshStandardMaterial({
      map: getHornetDecalTex(accentHex),
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.22,
      metalness: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const dashMat = getSharedMat(`mb:hornetDash:${tex.hornetDash.uuid}`, () =>
    new THREE.MeshStandardMaterial({
      map: tex.hornetDash,
      emissiveMap: tex.hornetDash,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.72,
      roughness: 0.18,
    }),
  );
  const lights = makeLiveLightMats(custom?.headlightStyle ?? 'hid');

  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Contact shadow grounding
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.28), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  group.add(shadow);

  // Real dimensions: Wheelbase 1.345m, 17" rims (outer radius 0.312m -> grounded y=0)
  const wheelR = 0.312;
  const fwZ = 0.68;
  const rwZ = -0.665;
  const steerZ = 0.435;
  const steerY = 0.875;

  // Wide 140/70-17 Rear Wheel + 100/80-17 Front Wheel (10 split Y-spokes!)
  const fw = buildSportBikeWheel({
    outerR: wheelR,
    width: 0.108,
    rimR: 0.218,
    rimColor: 0x16191f,
    stripeColor: paintHex,
    discOuterR: 0.145,
    isRear: false,
    carrierColor: 0x2f343c,
    chainColor: 0x94a3b8,
    mats,
    tex,
  });
  const rw = buildSportBikeWheel({
    outerR: wheelR,
    width: 0.152,
    rimR: 0.218,
    rimColor: 0x16191f,
    stripeColor: paintHex,
    discOuterR: 0.118,
    isRear: true,
    carrierColor: 0x2f343c,
    chainColor: 0xcbd5e1,
    mats,
    tex,
  });
  rw.position.set(0, wheelR, rwZ);
  group.add(rw);

  // ── STEERING PIVOT (Forks, Fender, Front Wheel, Naked Handlebar, Angular LED Cowl & LCD Dash)
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0, steerZ);
  group.add(steerPivot);
  fw.position.set(0, wheelR, fwZ - steerZ);
  steerPivot.add(fw);

  const localAxleZ = fwZ - steerZ; // +0.245
  const topForkY = steerY + 0.04;
  const topForkZ = 0.015;
  const forkDx = 0.098;

  // Dual Telescopic Front Forks (chrome upper stanchions + matte black outer lower sliders + fork brace)
  for (const sx of [-forkDx, forkDx]) {
    steerPivot.add(makePipeTube([[sx, topForkY, topForkZ], [sx, 0.56, localAxleZ * 0.62]], 0.020, m.chrome, 4, 12));
    steerPivot.add(makePipeTube([[sx, 0.58, localAxleZ * 0.58], [sx, wheelR - 0.01, localAxleZ]], 0.027, m.matteBlack, 4, 12));
    // Rubber dust seal collar
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.028, 12), m.rubberGrip);
    seal.position.set(sx, 0.57, localAxleZ * 0.60);
    seal.rotation.x = 0.42;
    steerPivot.add(seal);
  }
  // Upper & lower machined triple clamps
  for (const [cy, cz] of [[steerY + 0.02, 0.018], [steerY - 0.145, 0.088]] as const) {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.028, 0.082), m.gunmetal);
    clamp.position.set(0, cy, cz);
    clamp.rotation.x = 0.36;
    steerPivot.add(clamp);
  }

  // Sculpted Front Fender hugging front tire + mounting stays
  const fFender = new THREE.Mesh(
    makeTireFenderGeo(wheelR + 0.022, 0.128, 0.020, 0.66, 2.38, 14),
    paintMat,
  );
  fFender.position.set(0, wheelR, localAxleZ);
  fFender.castShadow = true;
  steerPivot.add(fFender);
  const fFenderSide = new THREE.Mesh(
    makeTireFenderGeo(wheelR + 0.018, 0.134, 0.014, 1.55, 2.52, 10),
    m.matteBlack,
  );
  fFenderSide.position.set(0, wheelR, localAxleZ);
  steerPivot.add(fFenderSide);

  // Front Right-side (-X) Nissin Brake Caliper + braided hydraulic hose
  const fCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.082, 0.068), m.caliperGold);
  fCaliper.position.set(-0.088, wheelR + 0.04, localAxleZ - 0.122);
  fCaliper.rotation.x = 0.25;
  steerPivot.add(fCaliper);
  steerPivot.add(
    makePipeTube(
      [
        [-0.088, wheelR + 0.08, localAxleZ - 0.12],
        [-0.12, 0.62, 0.13],
        [-0.14, 0.90, 0.07],
        [-0.20, 0.98, 0.03],
      ],
      0.005,
      m.matteBlack,
      12,
      6,
    ),
  );

  // Signature Aggressive Angular LED Streetfighter Headlight Cowl
  const cowlGroup = new THREE.Group();
  cowlGroup.position.set(0, 0.87, 0.215);
  steerPivot.add(cowlGroup);

  const cowlShell = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.09, -0.09],
        [0.05, -0.14],
        [0.14, -0.04],
        [0.115, 0.09],
        [-0.03, 0.15],
        [-0.12, 0.08],
      ],
      0.245,
      0.016,
    ),
    paintMat,
  );
  cowlShell.castShadow = true;
  cowlGroup.add(cowlShell);

  // Sculpted angular black side cheek shrouds framing the headlamp
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(
      extrudeSideZY(
        [
          [-0.06, -0.06],
          [0.09, -0.09],
          [0.145, 0.02],
          [0.07, 0.10],
          [-0.08, 0.09],
        ],
        0.036,
        0.008,
      ),
      m.matteBlack,
    );
    cheek.position.set(sx * 0.122, 0.0, 0.0);
    cheek.rotation.y = sx * -0.12;
    cowlGroup.add(cheek);
  }
  // Smoked bikini visor capping cowl
  const visor = new THREE.Mesh(
    extrudeSideZY(
      [
        [0.01, 0.095],
        [0.08, 0.09],
        [0.015, 0.21],
        [-0.05, 0.185],
      ],
      0.195,
      0.006,
    ),
    m.smokedVisor,
  );
  visor.position.y = 0.02;
  cowlGroup.add(visor);

  // Sharp dual-tier angular LED reflector chamber + DRL eyebrows
  const hlRecess = new THREE.Mesh(new THREE.BoxGeometry(0.188, 0.128, 0.04), m.glossBlack);
  hlRecess.position.set(0, -0.01, 0.146);
  hlRecess.rotation.x = -0.20;
  cowlGroup.add(hlRecess);

  const hlUpper = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.038, 0.026), lights.headlightMat);
  hlUpper.position.set(0, 0.018, 0.168);
  hlUpper.rotation.x = -0.20;
  const hlLower = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.034, 0.026), lights.headlightMat);
  hlLower.position.set(0, -0.032, 0.162);
  hlLower.rotation.x = -0.20;
  cowlGroup.add(hlUpper, hlLower);

  for (const sx of [-1, 1]) {
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.014, 0.022), lights.drlMat);
    drl.position.set(sx * 0.058, 0.056, 0.156);
    drl.rotation.set(-0.20, sx * -0.18, sx * 0.28);
    cowlGroup.add(drl);

    // Front amber LED indicator on rubber stalk
    const indStalk = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 0.016), m.matteBlack);
    indStalk.position.set(sx * 0.152, -0.02, 0.01);
    const indLens = new THREE.Mesh(
      new THREE.BoxGeometry(0.050, 0.026, 0.026),
      sx > 0 ? lights.leftIndMat : lights.rightIndMat,
    );
    indLens.position.set(sx * 0.188, -0.02, 0.018);
    indLens.rotation.y = sx * -0.18;
    cowlGroup.add(indStalk, indLens);
  }

  // Cyan-blue backlit digital LCD instrument cluster (angled cleanly upward toward rider)
  const meterGroup = new THREE.Group();
  meterGroup.position.set(0, 1.015, 0.135);
  meterGroup.rotation.x = 0.58;
  steerPivot.add(meterGroup);
  const meterHousing = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.092, 0.042), m.matteBlack);
  meterGroup.add(meterHousing);
  const meterScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.148, 0.072), dashMat);
  meterScreen.position.set(0, 0, -0.023);
  meterScreen.rotation.y = Math.PI;
  meterGroup.add(meterScreen);

  // Wide tapered streetfighter naked handlebar + risers + grips + levers + mirrors
  for (const sx of [-0.048, 0.048]) {
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.068, 8), m.gunmetal);
    riser.position.set(sx, steerY + 0.068, 0.012);
    steerPivot.add(riser);
  }
  steerPivot.add(
    makePipeTube(
      [
        [-0.365, steerY + 0.105, -0.042],
        [-0.22, steerY + 0.115, 0.004],
        [-0.08, steerY + 0.098, 0.015],
        [0.08, steerY + 0.098, 0.015],
        [0.22, steerY + 0.115, 0.004],
        [0.365, steerY + 0.105, -0.042],
      ],
      0.013,
      m.gunmetal,
      18,
      8,
    ),
  );
  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.125, 10), m.rubberGrip);
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = sx * -0.22;
    grip.position.set(sx * 0.305, steerY + 0.11, -0.025);
    steerPivot.add(grip);

    const barEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.026, 10), m.chrome);
    barEnd.rotation.z = Math.PI / 2;
    barEnd.position.set(sx * 0.372, steerY + 0.105, -0.043);
    steerPivot.add(barEnd);

    const swCube = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.052, 0.052), m.matteBlack);
    swCube.position.set(sx * 0.225, steerY + 0.112, 0.002);
    steerPivot.add(swCube);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.012, 0.020), m.brushedAlloy);
    lever.position.set(sx * 0.25, steerY + 0.105, 0.048);
    lever.rotation.y = sx * -0.28;
    steerPivot.add(lever);

    // Angular streetfighter mirror stalk + mirror housing + reflective glass
    steerPivot.add(
      makePipeTube(
        [
          [sx * 0.215, steerY + 0.132, 0.012],
          [sx * 0.285, steerY + 0.225, -0.005],
          [sx * 0.345, steerY + 0.255, -0.022],
        ],
        0.0065,
        m.matteBlack,
        8,
        6,
      ),
    );
    const mHead = new THREE.Mesh(
      extrudeSideZY(
        [
          [-0.015, -0.032],
          [0.014, -0.032],
          [0.018, 0.028],
          [-0.018, 0.038],
        ],
        0.112,
        0.006,
      ),
      m.matteBlack,
    );
    mHead.position.set(sx * 0.365, steerY + 0.258, -0.024);
    mHead.rotation.y = sx * -0.26;
    mHead.rotation.z = sx * -0.10;
    steerPivot.add(mHead);

    const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.094, 0.052), m.mirrorGlass);
    mGlass.position.set(sx * 0.363, steerY + 0.258, -0.048);
    mGlass.rotation.y = Math.PI + sx * -0.26;
    steerPivot.add(mGlass);
  }
  const masterCyl = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.038, 0.036), m.matteBlack);
  masterCyl.position.set(-0.205, steerY + 0.138, 0.034);
  steerPivot.add(masterCyl);

  // ── CHASSIS, MUSCULAR TANK, SHROUDS, ENGINE, EXHAUST, SEAT & ICONIC X-TAILLIGHT
  // Diamond Tubular Steel Frame
  for (const sx of [-1, 1]) {
    bodyGroup.add(
      makePipeTube(
        [
          [sx * 0.04, 0.87, 0.43],
          [sx * 0.145, 0.72, 0.14],
          [sx * 0.142, 0.56, -0.06],
          [sx * 0.132, 0.38, -0.17],
        ],
        0.018,
        m.matteBlack,
        14,
        7,
      ),
    );
    // Front engine cradle downtube
    bodyGroup.add(
      makePipeTube(
        [
          [sx * 0.035, 0.81, 0.40],
          [sx * 0.095, 0.58, 0.29],
          [sx * 0.105, 0.31, 0.18],
        ],
        0.015,
        m.matteBlack,
        10,
        6,
      ),
    );
    // Rear subframe rail supporting split seat & grab handles
    bodyGroup.add(
      makePipeTube(
        [
          [sx * 0.128, 0.58, -0.08],
          [sx * 0.126, 0.74, -0.45],
          [sx * 0.108, 0.87, -0.82],
        ],
        0.014,
        m.matteBlack,
        10,
        6,
      ),
    );
  }

  // Muscular Sculpted Fuel Tank (wide athletic silhouette + carbon center spine + racing cap)
  const tankBody = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.08, 0.74],
        [0.08, 0.71],
        [0.34, 0.74],
        [0.42, 0.85],
        [0.34, 0.99],
        [0.14, 1.035],
        [-0.06, 0.92],
      ],
      0.34,
      0.048,
      3,
    ),
    paintMat,
  );
  tankBody.castShadow = true;
  bodyGroup.add(tankBody);

  // Faux carbon-fiber center tank spine & recessed machined fuel cap
  const tankSpine = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.05, 0.91],
        [0.15, 1.05],
        [0.35, 1.005],
        [0.32, 0.98],
        [0.14, 1.02],
        [-0.04, 0.89],
      ],
      0.095,
      0.008,
    ),
    m.carbon,
  );
  bodyGroup.add(tankSpine);

  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.014, 16), m.brushedAlloy);
  fuelCap.position.set(0, 1.056, 0.22);
  fuelCap.rotation.x = -0.14;
  bodyGroup.add(fuelCap);

  // Aggressive Forward-Swept Tank Shrouds with "HORNET 160R" decals & intake vents
  for (const sx of [-1, 1]) {
    const shroud = new THREE.Mesh(
      extrudeSideZY(
        [
          [0.04, 0.70],
          [0.30, 0.62],
          [0.48, 0.72],
          [0.45, 0.89],
          [0.24, 0.94],
          [0.06, 0.86],
        ],
        0.044,
        0.012,
      ),
      paintMat,
    );
    shroud.position.set(sx * 0.195, 0, 0);
    shroud.rotation.y = sx * -0.09;
    shroud.castShadow = true;
    bodyGroup.add(shroud);

    // Lower dark intake shark-gill accent
    const gill = new THREE.Mesh(
      extrudeSideZY(
        [
          [0.22, 0.62],
          [0.40, 0.64],
          [0.45, 0.74],
          [0.30, 0.73],
        ],
        0.022,
        0.005,
      ),
      m.carbon,
    );
    gill.position.set(sx * 0.212, 0, 0);
    gill.rotation.y = sx * -0.09;
    bodyGroup.add(gill);

    // Crisp HORNET 160R graphic decal plate on each tank shroud
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.145), decalMat);
    decal.position.set(sx * 0.235, 0.805, 0.275);
    decal.rotation.y = sx > 0 ? Math.PI / 2 - 0.09 : -Math.PI / 2 + 0.09;
    bodyGroup.add(decal);

    // Mid-section carbon boomerang side panel connecting tank to split tail
    const sidePanel = new THREE.Mesh(
      extrudeSideZY(
        [
          [-0.42, 0.64],
          [-0.08, 0.56],
          [0.04, 0.70],
          [-0.14, 0.74],
        ],
        0.032,
        0.008,
      ),
      m.carbon,
    );
    sidePanel.position.set(sx * 0.146, 0, 0);
    bodyGroup.add(sidePanel);
  }

  // Detailed Air-Cooled 162.7cc Engine Block (stacked fins, DOHC head, bronze covers)
  const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.255, 16), m.gunmetal);
  crank.rotation.z = Math.PI / 2;
  crank.position.set(0, 0.365, 0.025);
  bodyGroup.add(crank);

  const gearbox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.28), m.gunmetal);
  gearbox.position.set(0, 0.38, -0.04);
  bodyGroup.add(gearbox);

  for (const sx of [-1, 1]) {
    const cover = new THREE.Mesh(
      new THREE.CylinderGeometry(sx < 0 ? 0.095 : 0.082, sx < 0 ? 0.095 : 0.082, 0.042, 16),
      m.bronzeCover,
    );
    cover.rotation.z = Math.PI / 2;
    cover.position.set(sx * 0.132, 0.36, 0.03);
    bodyGroup.add(cover);
  }

  const cylCore = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.088, 0.22, 14), m.matteBlack);
  cylCore.position.set(0, 0.54, 0.085);
  cylCore.rotation.x = 0.26;
  bodyGroup.add(cylCore);

  for (let i = 0; i < 8; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.009, 0.19), m.brushedAlloy);
    fin.position.set(0, 0.46 + i * 0.024, 0.068 + i * 0.006);
    fin.rotation.x = 0.26;
    bodyGroup.add(fin);
  }
  const headCover = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.175), m.bronzeCover);
  headCover.position.set(0, 0.655, 0.118);
  headCover.rotation.x = 0.26;
  bodyGroup.add(headCover);

  // Sporty Painted Lower Belly Cowl (under-cowl)
  const bellyCowl = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.08, 0.215],
        [0.24, 0.215],
        [0.34, 0.335],
        [0.21, 0.315],
        [-0.02, 0.285],
      ],
      0.24,
      0.014,
    ),
    paintMat,
  );
  bellyCowl.castShadow = true;
  bodyGroup.add(bellyCowl);

  // Signature Stubby Hornet Exhaust Muffler (-X RIGHT side)
  bodyGroup.add(
    makePipeTube(
      [
        [-0.04, 0.56, 0.19],
        [-0.08, 0.40, 0.27],
        [-0.10, 0.25, 0.18],
        [-0.155, 0.26, -0.10],
        [-0.20, 0.35, -0.32],
      ],
      0.020,
      m.titaniumPipe,
      20,
      10,
    ),
  );
  const mufflerBody = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.78, 0.40],
        [-0.28, 0.29],
        [-0.24, 0.39],
        [-0.72, 0.54],
      ],
      0.105,
      0.018,
    ),
    m.matteBlack,
  );
  mufflerBody.position.set(-0.205, 0, 0);
  mufflerBody.castShadow = true;
  bodyGroup.add(mufflerBody);

  // Brushed stainless steel heat shield plate on muffler outer face
  const heatShield = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.66, 0.41],
        [-0.31, 0.32],
        [-0.28, 0.39],
        [-0.62, 0.495],
      ],
      0.016,
      0.005,
    ),
    m.brushedAlloy,
  );
  heatShield.position.set(-0.265, 0, 0);
  bodyGroup.add(heatShield);

  const muffTip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.08, 12), m.chrome);
  muffTip.rotation.x = Math.PI / 2 - 0.26;
  muffTip.position.set(-0.205, 0.475, -0.76);
  bodyGroup.add(muffTip);

  // Stepped Sporty Split-Style Seat
  const riderSeat = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.36, 0.72],
        [0.02, 0.715],
        [0.06, 0.79],
        [-0.08, 0.785],
        [-0.33, 0.805],
      ],
      0.245,
      0.022,
    ),
    m.seatVinyl,
  );
  riderSeat.castShadow = true;
  bodyGroup.add(riderSeat);

  const pillionSeat = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.80, 0.875],
        [-0.39, 0.805],
        [-0.35, 0.865],
        [-0.78, 0.945],
      ],
      0.205,
      0.018,
    ),
    m.seatVinyl,
  );
  pillionSeat.castShadow = true;
  bodyGroup.add(pillionSeat);

  // Stylish Rear Tail Cowls flanking pillion seat
  for (const sx of [-1, 1]) {
    const tailCowl = new THREE.Mesh(
      extrudeSideZY(
        [
          [-0.90, 0.835],
          [-0.40, 0.70],
          [-0.32, 0.795],
          [-0.86, 0.92],
        ],
        0.042,
        0.012,
      ),
      paintMat,
    );
    tailCowl.position.set(sx * 0.122, 0, 0);
    tailCowl.rotation.y = sx * 0.08;
    tailCowl.castShadow = true;
    bodyGroup.add(tailCowl);

    // Signature Split Sculpted Rear Grab Handles ("Hornet Horns")
    bodyGroup.add(
      makePipeTube(
        [
          [sx * 0.105, 0.89, -0.58],
          [sx * 0.145, 0.945, -0.74],
          [sx * 0.132, 0.975, -0.92],
        ],
        0.017,
        m.gunmetal,
        12,
        8,
      ),
    );
  }

  // Iconic Honda CB Hornet X-Shaped LED Taillight!
  const tlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.095, 0.045), m.glossBlack);
  tlHousing.position.set(0, 0.875, -0.895);
  tlHousing.rotation.x = 0.28;
  bodyGroup.add(tlHousing);

  for (const ang of [0.62, -0.62]) {
    const xBar = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.020, 0.026), lights.brakeMat);
    xBar.position.set(0, 0.875, -0.92);
    xBar.rotation.set(0.28, 0, ang);
    bodyGroup.add(xBar);
  }
  const tlLens = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.092, 0.016), m.clearLens);
  tlLens.position.set(0, 0.875, -0.935);
  tlLens.rotation.x = 0.28;
  bodyGroup.add(tlLens);

  // Rear Mudguard, License Plate, Reflector & Rear LED Indicators
  const rearStalk = new THREE.Mesh(
    extrudeSideZY(
      [
        [-1.02, 0.62],
        [-0.86, 0.82],
        [-0.81, 0.81],
        [-0.96, 0.60],
      ],
      0.11,
      0.008,
    ),
    m.matteBlack,
  );
  bodyGroup.add(rearStalk);

  const rPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.105, 0.012),
    m.plateMat(custom?.plateText ?? 'DHAKA LA 48-16'),
  );
  rPlate.position.set(0, 0.665, -0.995);
  rPlate.rotation.x = 0.42;
  bodyGroup.add(rPlate);

  const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.012), m.redReflector);
  reflector.position.set(0, 0.59, -1.032);
  reflector.rotation.x = 0.42;
  bodyGroup.add(reflector);

  for (const sx of [-1, 1]) {
    const rInd = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.024, 0.024),
      sx > 0 ? lights.leftIndMat : lights.rightIndMat,
    );
    rInd.position.set(sx * 0.132, 0.745, -0.93);
    bodyGroup.add(rInd);
  }

  // Rear Swingarm + Red Monoshock + Wide Rear Tire Hugger + Left Saree Guard + Chain
  for (const sx of [-0.115, 0.115]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.058, 0.56), m.matteBlack);
    arm.position.set(sx, 0.325, -0.40);
    arm.rotation.x = -0.05;
    bodyGroup.add(arm);
  }
  // Red coiled rear monoshock absorber
  const shockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 10), m.chrome);
  shockRod.position.set(0, 0.48, -0.25);
  shockRod.rotation.x = -0.44;
  const shockSpring = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.20, 12), m.shockRed);
  shockSpring.position.set(0, 0.48, -0.25);
  shockSpring.rotation.x = -0.44;
  bodyGroup.add(shockRod, shockSpring);

  // Sculpted Rear Tire Hugger over 140/70 rear tire (protects monoshock from spray)
  const hugger = new THREE.Mesh(
    makeTireFenderGeo(wheelR + 0.024, 0.172, 0.016, 0.36, 1.92, 14),
    m.matteBlack,
  );
  hugger.position.set(0, wheelR, rwZ);
  bodyGroup.add(hugger);

  // Rear Right-Side (-X) Brake Caliper
  const rCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.068, 0.062), m.caliperDark);
  rCaliper.position.set(-0.095, wheelR + 0.088, rwZ + 0.055);
  bodyGroup.add(rCaliper);

  // Left-side (+X) Drive Chain + Guard
  const chainTop = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.58), m.goldChain);
  chainTop.position.set(0.094, 0.405, -0.37);
  chainTop.rotation.x = 0.04;
  const chainBot = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.58), m.goldChain);
  chainBot.position.set(0.094, 0.23, -0.37);
  chainBot.rotation.x = -0.05;
  const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.065, 0.46), m.matteBlack);
  chainGuard.position.set(0.105, 0.435, -0.42);
  chainGuard.rotation.x = 0.05;
  bodyGroup.add(chainTop, chainBot, chainGuard);

  // Footpegs, Controls & Side Stand
  for (const sx of [-1, 1]) {
    const rPeg = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.095, 8), m.rubberGrip);
    rPeg.rotation.z = Math.PI / 2;
    rPeg.position.set(sx * 0.20, 0.34, -0.09);
    const pPeg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.088, 8), m.brushedAlloy);
    pPeg.rotation.z = Math.PI / 2;
    pPeg.position.set(sx * 0.185, 0.49, -0.46);
    const pStay = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.18, 0.14), m.gunmetal);
    pStay.position.set(sx * 0.148, 0.56, -0.42);
    pStay.rotation.x = 0.45;
    bodyGroup.add(rPeg, pPeg, pStay);
  }
  const sideStand = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.008, 0.28, 6), m.matteBlack);
  sideStand.position.set(0.16, 0.21, -0.02);
  sideStand.rotation.z = 0.32;
  bodyGroup.add(sideStand);

  if (custom?.accessory === 'crashguard') {
    attachCompactCrashGuard(bodyGroup, m.chrome);
  }

  // Rider (upright muscular streetfighter stance, tucked arms gripping wide bars)
  const rider = attachRiderWithHelmet(
    bodyGroup,
    mats,
    variant,
    0x1e293b,
    0x0f172a,
    0.26,
    -0.78,
    -0.58,
    0.26,
    -0.14,
  );

  mergeStaticGroupMeshes(steerPivot, { exclude: [fw], disposeSourceGeometries: true });
  mergeStaticGroupMeshes(bodyGroup, { exclude: [rider.group], disposeSourceGeometries: true });

  return {
    group,
    bodyGroup,
    wheels: [fw, rw],
    frontSteerPivots: [steerPivot],
    headlightMats: [lights.headlightMat, lights.drlMat],
    brakeLightMats: [lights.brakeMat],
    leftIndicatorMats: [lights.leftIndMat],
    rightIndicatorMats: [lights.rightIndMat],
    driverGroup: rider.group,
    length: 2.04,
    width: 0.78,
  };
}

// ============================================================================
// 2. YAMAHA R15 V4 — Aerodynamic Full-Faired Supersport (155cc VVA)
// ============================================================================

export function buildYamahaR15V4(
  mats: MaterialLibrary,
  variant = 0,
  custom?: VehicleCustomization,
): VehicleModel {
  const tex = getBikeTexturePack();
  const m = makeCommonBikeMaterials(tex);
  const paintHex = custom?.paintColor ?? '#1a45c8';
  const lowHex = paintHex.toLowerCase();
  const isMatte = lowHex === '#18181b' || lowHex === '#1f2329' || lowHex === '#27272a';
  const isLight = isHexLight(paintHex);
  const paintMat = makeBikePaintMat(paintHex, isMatte);
  const rimHex =
    lowHex === '#1a45c8' || lowHex === '#1d4ed8'
      ? '#1d4ed8'
      : isLight
        ? '#f97316'
        : isMatte
          ? '#c89d3a'
          : '#16191f';
  const rimStripeHex = isLight ? '#dc2626' : isMatte ? '#eab308' : '#38bdf8';
  const decalAccent = isMatte ? '#d4a238' : isLight ? '#1d4ed8' : '#f8fafc';
  const decalMat = getSharedMat(`mb:r15Decal:${decalAccent}:${isLight ? 1 : 0}`, () =>
    new THREE.MeshStandardMaterial({
      map: getR15DecalTex(decalAccent, isLight),
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.18,
      metalness: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const dashMat = getSharedMat(`mb:r15Dash:${tex.r15Dash.uuid}`, () =>
    new THREE.MeshStandardMaterial({
      map: tex.r15Dash,
      emissiveMap: tex.r15Dash,
      emissive: 0x60a5fa,
      emissiveIntensity: 0.78,
      roughness: 0.14,
    }),
  );
  const lights = makeLiveLightMats(custom?.headlightStyle ?? 'hid');

  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.22), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  group.add(shadow);

  // Real R15 V4 dimensions: Wheelbase 1.325m, 17" rims (outer radius 0.312m -> y=0)
  const wheelR = 0.312;
  const fwZ = 0.665;
  const rwZ = -0.660;
  const steerZ = 0.415;
  const steerY = 0.885;

  const fw = buildSportBikeWheel({
    outerR: wheelR,
    width: 0.106,
    rimR: 0.218,
    rimColor: rimHex,
    stripeColor: rimStripeHex,
    discOuterR: 0.152, // 282mm front sport disc
    isRear: false,
    carrierColor: 0xd4a238,
    chainColor: 0xc89d3a,
    mats,
    tex,
  });
  const rw = buildSportBikeWheel({
    outerR: wheelR,
    width: 0.152, // 140/70-17 wide rear sport tire
    rimR: 0.218,
    rimColor: rimHex,
    stripeColor: rimStripeHex,
    discOuterR: 0.118, // 220mm rear disc
    isRear: true,
    carrierColor: 0x2f343c,
    chainColor: 0xc89d3a,
    mats,
    tex,
  });
  rw.position.set(0, wheelR, rwZ);
  group.add(rw);

  // ── STEERING PIVOT: Signature Gold USD Forks, Forged Clip-Ons, Front Fender & Front Wheel
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0, steerZ);
  group.add(steerPivot);
  fw.position.set(0, wheelR, fwZ - steerZ);
  steerPivot.add(fw);

  const localAxleZ = fwZ - steerZ; // +0.250
  const forkDx = 0.098;
  for (const sx of [-forkDx, forkDx]) {
    // Upper fat anodized GOLD USD outer tube
    steerPivot.add(makePipeTube([[sx, steerY + 0.03, 0.008], [sx, 0.54, localAxleZ * 0.62]], 0.0255, m.goldUsd, 4, 14));
    // Lower gleaming chrome inner stanchion plunging into axle foot
    steerPivot.add(makePipeTube([[sx, 0.55, localAxleZ * 0.60], [sx, wheelR - 0.01, localAxleZ]], 0.0185, m.chrome, 4, 12));
    // Black CNC radial axle clamp foot
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.068, 0.068), m.matteBlack);
    foot.position.set(sx, wheelR, localAxleZ);
    steerPivot.add(foot);
  }
  // Forged split-race upper triple clamp with machined look
  const topClamp = new THREE.Mesh(new THREE.BoxGeometry(0.246, 0.024, 0.078), m.gunmetal);
  topClamp.position.set(0, steerY + 0.018, 0.012);
  topClamp.rotation.x = 0.34;
  steerPivot.add(topClamp);
  const stemNut = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.018, 6), m.goldUsd);
  stemNut.position.set(0, steerY + 0.032, 0.012);
  steerPivot.add(stemNut);

  // Low-slung Forged Clip-On Race Handlebars (turning with fork)
  for (const sx of [-1, 1]) {
    steerPivot.add(
      makePipeTube(
        [
          [sx * 0.098, steerY - 0.025, 0.018],
          [sx * 0.21, steerY - 0.042, -0.028],
          [sx * 0.31, steerY - 0.056, -0.072],
        ],
        0.0125,
        m.matteBlack,
        8,
        8,
      ),
    );
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.115, 10), m.rubberGrip);
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = sx * -0.38;
    grip.position.set(sx * 0.268, steerY - 0.05, -0.055);
    steerPivot.add(grip);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.011, 0.018), m.brushedAlloy);
    lever.position.set(sx * 0.23, steerY - 0.048, 0.008);
    lever.rotation.y = sx * -0.36;
    steerPivot.add(lever);
  }

  // Sculpted Aerodynamic Front Fender + Carbon Side Wings
  const fFender = new THREE.Mesh(
    makeTireFenderGeo(wheelR + 0.020, 0.128, 0.018, 0.62, 2.38, 16),
    paintMat,
  );
  fFender.position.set(0, wheelR, localAxleZ);
  fFender.castShadow = true;
  steerPivot.add(fFender);
  const fFenderWing = new THREE.Mesh(
    makeTireFenderGeo(wheelR + 0.016, 0.136, 0.012, 1.48, 2.46, 10),
    m.carbon,
  );
  fFenderWing.position.set(0, wheelR, localAxleZ);
  steerPivot.add(fFenderWing);

  // Gold ByBre Front Brake Caliper (-X RIGHT side) + braided brake line
  const fCal = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.088, 0.072), m.caliperGold);
  fCal.position.set(-0.088, wheelR + 0.042, localAxleZ - 0.128);
  fCal.rotation.x = 0.26;
  steerPivot.add(fCal);

  // ── FULL-FAIRED M1-INSPIRED SUPERSPORT CHASSIS (fixed to bodyGroup!)
  // M1 Front Nose Cowl + Central M-Duct + Bi-Functional LED Projector + Twin-Eye DRLs
  const noseBody = new THREE.Mesh(
    extrudeSideZY(
      [
        [0.44, 0.68],
        [0.74, 0.72],
        [0.865, 0.80],
        [0.795, 0.94],
        [0.57, 1.005],
        [0.42, 0.91],
      ],
      0.34,
      0.028,
      3,
    ),
    paintMat,
  );
  noseBody.castShadow = true;
  bodyGroup.add(noseBody);

  // Iconic Recessed Central M-Duct Air Intake Bezel
  const mDuct = new THREE.Mesh(
    extrudeSideZY(
      [
        [0.76, 0.74],
        [0.885, 0.785],
        [0.84, 0.885],
        [0.74, 0.86],
      ],
      0.135,
      0.008,
    ),
    m.glossBlack,
  );
  bodyGroup.add(mDuct);

  // Central Bi-Functional LED Projector Eye + Halo Ring inside M-Duct
  const projBezel = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 10, 20), m.chrome);
  projBezel.position.set(0, 0.822, 0.896);
  projBezel.rotation.x = -0.18;
  bodyGroup.add(projBezel);

  const projLens = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), lights.headlightMat);
  projLens.scale.set(1, 1, 0.55);
  projLens.position.set(0, 0.822, 0.892);
  bodyGroup.add(projLens);

  // Signature Razor-Thin Twin-Eye LED DRL Eyebrows sweeping sharply outward
  for (const sx of [-1, 1]) {
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.018, 0.028), lights.drlMat);
    drl.position.set(sx * 0.122, 0.858, 0.856);
    drl.rotation.set(-0.22, sx * -0.44, sx * 0.30);
    bodyGroup.add(drl);

    const eyeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.028, 0.020), m.glossBlack);
    eyeTrim.position.set(sx * 0.122, 0.858, 0.846);
    eyeTrim.rotation.set(-0.22, sx * -0.44, sx * 0.30);
    bodyGroup.add(eyeTrim);
  }

  // Realistic Curved Aerodynamic Bubble Front Windshield (clean optical tint, zero distortion)
  const wsPivot = new THREE.Group();
  wsPivot.position.set(0, 0.995, 0.625);
  wsPivot.rotation.x = -0.92;
  bodyGroup.add(wsPivot);
  const windshield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.165, 0.205, 0.31, 20, 1, true, -0.78, 1.56),
    m.smokedVisor,
  );
  windshield.position.set(0, 0.02, -0.06);
  windshield.renderOrder = 3;
  wsPivot.add(windshield);

  const browFrame = new THREE.Mesh(
    new THREE.TorusGeometry(0.205, 0.009, 6, 18, 1.56),
    m.glossBlack,
  );
  browFrame.position.set(0, -0.132, -0.06);
  browFrame.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.78);
  wsPivot.add(browFrame);

  // Fairing-Mounted Aerodynamic Folding Mirrors
  for (const sx of [-1, 1]) {
    bodyGroup.add(
      makePipeTube(
        [
          [sx * 0.16, 0.945, 0.68],
          [sx * 0.265, 1.045, 0.66],
          [sx * 0.34, 1.08, 0.62],
        ],
        0.009,
        m.matteBlack,
        8,
        6,
      ),
    );
    const mPod = new THREE.Mesh(
      extrudeSideZY(
        [
          [-0.022, -0.030],
          [0.020, -0.022],
          [0.024, 0.022],
          [-0.018, 0.036],
        ],
        0.125,
        0.007,
      ),
      m.matteBlack,
    );
    mPod.position.set(sx * 0.365, 1.085, 0.618);
    mPod.rotation.y = sx * -0.28;
    mPod.rotation.z = sx * -0.08;
    bodyGroup.add(mPod);

    const mRefl = new THREE.Mesh(new THREE.PlaneGeometry(0.106, 0.048), m.mirrorGlass);
    mRefl.position.set(sx * 0.362, 1.085, 0.594);
    mRefl.rotation.y = Math.PI + sx * -0.28;
    bodyGroup.add(mRefl);
  }

  // TFT Racing Instrument Dash inside Cockpit Shroud (angled cleanly upward toward rider)
  const r15DashGroup = new THREE.Group();
  r15DashGroup.position.set(0, 0.985, 0.585);
  r15DashGroup.rotation.x = 0.62;
  bodyGroup.add(r15DashGroup);
  const dashFrame = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.095, 0.036), m.matteBlack);
  r15DashGroup.add(dashFrame);
  const dashLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.152, 0.076), dashMat);
  dashLcd.position.set(0, 0, -0.020);
  dashLcd.rotation.y = Math.PI;
  r15DashGroup.add(dashLcd);

  // Full Multi-Layered Aerodynamic Side Fairings + Gill Vents + Winglets + Lower Belly Pan
  for (const sx of [-1, 1]) {
    const sideFairing = new THREE.Mesh(
      extrudeSideZY(
        [
          [-0.06, 0.30],
          [0.44, 0.25],
          [0.64, 0.56],
          [0.74, 0.78],
          [0.46, 0.90],
          [0.18, 0.80],
          [0.02, 0.60],
        ],
        0.048,
        0.016,
        2,
      ),
      paintMat,
    );
    sideFairing.position.set(sx * 0.176, 0, 0);
    sideFairing.rotation.y = sx * -0.05;
    sideFairing.castShadow = true;
    bodyGroup.add(sideFairing);

    // Layered aerodynamic dark air-vent intake insert
    const ventInset = new THREE.Mesh(
      extrudeSideZY(
        [
          [0.14, 0.44],
          [0.40, 0.46],
          [0.48, 0.62],
          [0.24, 0.66],
        ],
        0.028,
        0.006,
      ),
      m.ventMesh,
    );
    ventInset.position.set(sx * 0.194, 0, 0);
    bodyGroup.add(ventInset);

    // Carbon-fiber aerodynamic mid-fairing winglet blade
    const winglet = new THREE.Mesh(
      extrudeSideZY(
        [
          [0.28, 0.62],
          [0.54, 0.66],
          [0.50, 0.70],
          [0.26, 0.66],
        ],
        0.052,
        0.005,
      ),
      m.carbon,
    );
    winglet.position.set(sx * 0.215, 0, 0);
    winglet.rotation.z = sx * -0.22;
    bodyGroup.add(winglet);

    // Crisp "R15 V4" racing graphic decal on side fairing
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.175), decalMat);
    decal.position.set(sx * 0.220, 0.635, 0.34);
    decal.rotation.y = sx > 0 ? Math.PI / 2 - 0.05 : -Math.PI / 2 + 0.05;
    bodyGroup.add(decal);

    // Side fairing sleek amber LED turn indicator
    const fInd = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.022, 0.026),
      sx > 0 ? lights.leftIndMat : lights.rightIndMat,
    );
    fInd.position.set(sx * 0.218, 0.72, 0.62);
    fInd.rotation.y = sx * -0.25;
    bodyGroup.add(fInd);

    // Exposed Signature Twin-Spar Deltabox Perimeter Frame Rail!
    const deltaSpar = new THREE.Mesh(
      extrudeSideZY(
        [
          [-0.20, 0.44],
          [-0.08, 0.42],
          [0.28, 0.77],
          [0.43, 0.87],
          [0.41, 0.92],
          [0.22, 0.82],
          [-0.14, 0.56],
        ],
        0.036,
        0.006,
      ),
      m.matteBlack,
    );
    deltaSpar.position.set(sx * 0.156, 0, 0);
    bodyGroup.add(deltaSpar);
  }

  // Full Aerodynamic Lower Belly Pan / Under-Cowl
  const bellyPan = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.22, 0.19],
        [0.34, 0.185],
        [0.48, 0.32],
        [0.28, 0.33],
        [-0.10, 0.29],
      ],
      0.32,
      0.018,
    ),
    m.matteBlack,
  );
  bellyPan.castShadow = true;
  bodyGroup.add(bellyPan);

  // Liquid-Cooled 155cc Engine Block & Radiator Core peeking behind fairing vents
  const radCore = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.04), m.gunmetal);
  radCore.position.set(0, 0.46, 0.34);
  radCore.rotation.x = 0.22;
  bodyGroup.add(radCore);

  const engCore = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.26, 0.30), m.gunmetal);
  engCore.position.set(0, 0.39, 0.02);
  bodyGroup.add(engCore);
  for (const sx of [-1, 1]) {
    const clutchCov = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.092, 0.042, 16), m.bronzeCover);
    clutchCov.rotation.z = Math.PI / 2;
    clutchCov.position.set(sx * 0.132, 0.36, 0.01);
    bodyGroup.add(clutchCov);
  }

  // Sculpted R15 V4 Fuel Tank (tall muscular shoulders, deep knee recesses, tank gill vents & racing cap)
  const r15Tank = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.08, 0.77],
        [0.10, 0.77],
        [0.42, 0.88],
        [0.36, 1.035],
        [0.12, 1.065],
        [-0.08, 0.94],
      ],
      0.31,
      0.045,
      3,
    ),
    paintMat,
  );
  r15Tank.castShadow = true;
  bodyGroup.add(r15Tank);

  for (const sx of [-1, 1]) {
    // Signature top-shoulder gill vents on R15 V4 tank
    const tankGill = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.045, 0.14), m.carbon);
    tankGill.position.set(sx * 0.122, 0.995, 0.27);
    tankGill.rotation.set(-0.22, sx * -0.18, 0);
    bodyGroup.add(tankGill);
  }
  const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.012, 16), m.brushedAlloy);
  tankCap.position.set(0, 1.084, 0.20);
  tankCap.rotation.x = -0.12;
  bodyGroup.add(tankCap);
  const tankPad = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.012), m.carbon);
  tankPad.position.set(0, 0.92, -0.04);
  tankPad.rotation.x = 0.56;
  bodyGroup.add(tankPad);

  // Sporty Split Seats & Raised Aerodynamic Hollow-Vent Tail Section
  const riderSaddle = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.38, 0.76],
        [-0.02, 0.75],
        [0.02, 0.81],
        [-0.34, 0.83],
      ],
      0.225,
      0.020,
    ),
    m.seatVinyl,
  );
  riderSaddle.castShadow = true;
  bodyGroup.add(riderSaddle);

  const pillionSaddle = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.78, 0.96],
        [-0.42, 0.87],
        [-0.38, 0.935],
        [-0.74, 1.025],
      ],
      0.165,
      0.016,
    ),
    m.seatVinyl,
  );
  pillionSaddle.castShadow = true;
  bodyGroup.add(pillionSaddle);

  // Iconic Raised R15 Pass-Through Wing Tail Cowls
  const underTail = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.86, 0.935],
        [-0.36, 0.76],
        [-0.32, 0.825],
        [-0.82, 0.985],
      ],
      0.155,
      0.010,
    ),
    m.matteBlack,
  );
  bodyGroup.add(underTail);

  for (const sx of [-1, 1]) {
    const tailWing = new THREE.Mesh(
      extrudeSideZY(
        [
          [-0.91, 0.96],
          [-0.46, 0.80],
          [-0.38, 0.86],
          [-0.87, 1.035],
        ],
        0.036,
        0.012,
      ),
      paintMat,
    );
    tailWing.position.set(sx * 0.118, 0, 0);
    tailWing.rotation.y = sx * 0.11;
    tailWing.castShadow = true;
    bodyGroup.add(tailWing);
  }

  // Sharp Vertical R-Series LED Taillight Blade
  const tailBlade = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.118, 0.038), lights.brakeMat);
  tailBlade.position.set(0, 0.965, -0.895);
  tailBlade.rotation.x = 0.42;
  bodyGroup.add(tailBlade);

  const tailTrim = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.132, 0.022), m.glossBlack);
  tailTrim.position.set(0, 0.965, -0.875);
  tailTrim.rotation.x = 0.42;
  bodyGroup.add(tailTrim);

  // Slim Racing Tail-Tidy Fender + License Plate + Rear LED Indicators
  const tailTidy = new THREE.Mesh(
    extrudeSideZY(
      [
        [-1.02, 0.72],
        [-0.80, 0.91],
        [-0.76, 0.90],
        [-0.96, 0.69],
      ],
      0.068,
      0.006,
    ),
    m.matteBlack,
  );
  bodyGroup.add(tailTidy);

  const rPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.10, 0.012),
    m.plateMat(custom?.plateText ?? 'DHAKA LA 44-15'),
  );
  rPlate.position.set(0, 0.74, -0.985);
  rPlate.rotation.x = 0.50;
  bodyGroup.add(rPlate);

  const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.020, 0.012), m.redReflector);
  reflector.position.set(0, 0.668, -1.032);
  reflector.rotation.x = 0.50;
  bodyGroup.add(reflector);

  for (const sx of [-1, 1]) {
    const rInd = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.020, 0.022),
      sx > 0 ? lights.leftIndMat : lights.rightIndMat,
    );
    rInd.position.set(sx * 0.125, 0.80, -0.915);
    bodyGroup.add(rInd);
  }

  // Upswept Sport Exhaust (-X RIGHT side) with Brushed Shield & Carbon Slash End-Cap
  bodyGroup.add(
    makePipeTube(
      [
        [-0.04, 0.50, 0.22],
        [-0.08, 0.24, 0.16],
        [-0.14, 0.24, -0.14],
        [-0.195, 0.34, -0.34],
      ],
      0.020,
      m.titaniumPipe,
      18,
      10,
    ),
  );
  const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.52, 14), m.matteBlack);
  canister.rotation.x = Math.PI / 2 - 0.36;
  canister.position.set(-0.205, 0.445, -0.56);
  canister.castShadow = true;
  bodyGroup.add(canister);

  const shield = new THREE.Mesh(
    extrudeSideZY(
      [
        [-0.68, 0.455],
        [-0.36, 0.325],
        [-0.33, 0.39],
        [-0.64, 0.52],
      ],
      0.018,
      0.006,
    ),
    m.brushedAlloy,
  );
  shield.position.set(-0.258, 0, 0);
  bodyGroup.add(shield);

  const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.053, 0.085, 14), m.carbon);
  endCap.rotation.x = Math.PI / 2 - 0.36;
  endCap.position.set(-0.205, 0.545, -0.82);
  bodyGroup.add(endCap);

  // Cast Aluminum Boomerang/Banana Swingarm + Gold Monoshock + Gold Chain + Carbon Hugger
  for (const sx of [-1, 1]) {
    const boomArm = new THREE.Mesh(
      extrudeSideZY(
        [
          [-0.68, 0.295],
          [-0.38, 0.385],
          [-0.14, 0.36],
          [-0.14, 0.425],
          [-0.38, 0.44],
          [-0.68, 0.335],
        ],
        0.036,
        0.006,
      ),
      m.matteBlack,
    );
    boomArm.position.set(sx * 0.116, 0, 0);
    bodyGroup.add(boomArm);
  }
  const shockCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.21, 12), m.shockYellow);
  shockCyl.position.set(0, 0.47, -0.25);
  shockCyl.rotation.x = -0.48;
  const shockCore = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 10), m.chrome);
  shockCore.position.set(0, 0.47, -0.25);
  shockCore.rotation.x = -0.48;
  bodyGroup.add(shockCyl, shockCore);

  const rearHugger = new THREE.Mesh(
    makeTireFenderGeo(wheelR + 0.022, 0.172, 0.016, 0.36, 1.92, 14),
    m.carbon,
  );
  rearHugger.position.set(0, wheelR, rwZ);
  bodyGroup.add(rearHugger);

  const rCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.068, 0.062), m.caliperGold);
  rCaliper.position.set(-0.095, wheelR + 0.088, rwZ + 0.055);
  bodyGroup.add(rCaliper);

  // Left-side (+X) Gold O-Ring Drive Chain & Guard
  const chainTop = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.018, 0.56), m.goldChain);
  chainTop.position.set(0.094, 0.405, -0.37);
  chainTop.rotation.x = 0.04;
  const chainBot = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.018, 0.56), m.goldChain);
  chainBot.position.set(0.094, 0.23, -0.37);
  chainBot.rotation.x = -0.05;
  const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.062, 0.44), m.carbon);
  chainGuard.position.set(0.105, 0.435, -0.41);
  chainGuard.rotation.x = 0.05;
  bodyGroup.add(chainTop, chainBot, chainGuard);

  // Rear-Set Forged Aluminum Sport Footpegs + Heel Guards + Side Stand
  for (const sx of [-1, 1]) {
    const rPeg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.088, 8), m.brushedAlloy);
    rPeg.rotation.z = Math.PI / 2;
    rPeg.position.set(sx * 0.20, 0.37, -0.18);
    const heelG = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.075, 0.095), m.brushedAlloy);
    heelG.position.set(sx * 0.165, 0.425, -0.16);
    heelG.rotation.x = 0.32;
    const pPeg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.082, 8), m.brushedAlloy);
    pPeg.rotation.z = Math.PI / 2;
    pPeg.position.set(sx * 0.182, 0.54, -0.48);
    const pStay = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.22, 0.09), m.matteBlack);
    pStay.position.set(sx * 0.148, 0.64, -0.46);
    pStay.rotation.x = 0.38;
    bodyGroup.add(rPeg, heelG, pPeg, pStay);
  }
  const sideStand = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.008, 0.27, 6), m.matteBlack);
  sideStand.position.set(0.155, 0.205, -0.04);
  sideStand.rotation.z = 0.32;
  bodyGroup.add(sideStand);

  if (custom?.accessory === 'crashguard') {
    attachCompactCrashGuard(bodyGroup, m.matteBlack);
  }

  // Aggressive Supersport Tuck Rider Pose
  const rider = attachRiderWithHelmet(
    bodyGroup,
    mats,
    variant,
    isLight ? 0x0f172a : 0x1d4ed8,
    0x38bdf8,
    0.52,
    -0.88,
    -0.72,
    0.29,
    -0.16,
  );

  mergeStaticGroupMeshes(steerPivot, { exclude: [fw], disposeSourceGeometries: true });
  mergeStaticGroupMeshes(bodyGroup, { exclude: [rider.group], disposeSourceGeometries: true });

  return {
    group,
    bodyGroup,
    wheels: [fw, rw],
    frontSteerPivots: [steerPivot],
    headlightMats: [lights.headlightMat, lights.drlMat],
    brakeLightMats: [lights.brakeMat],
    leftIndicatorMats: [lights.leftIndMat],
    rightIndicatorMats: [lights.rightIndMat],
    driverGroup: rider.group,
    length: 1.99,
    width: 0.725,
  };
}
