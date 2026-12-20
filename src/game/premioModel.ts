import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { mergeStaticGroupMeshes } from './meshOptimizer';
import type { CharacterRig, VehicleModel } from './models';
import { CharacterStyle } from './models';
import { VehicleCustomization } from './types';
import { INTERIOR_COLOR_LABELS } from './vehicleCatalog';
import {
  attachCarAccessories,
  attachCarInteriorDetails,
  attachInnerDoorCard,
  attachWindowSealsAndShutlines,
  createAutomotivePaintMat,
  createCustomPlateTexture,
  createHeadlightBeamMat,
  makeCustomWheel,
} from './vehicleShared';

interface PremioAssetCache {
  grilleMat: THREE.MeshStandardMaterial;
  crestMat: THREE.MeshStandardMaterial;
  frontPlateMat: THREE.MeshStandardMaterial;
  rearPlateMat: THREE.MeshStandardMaterial;
  headlightLMat: THREE.MeshStandardMaterial;
  headlightRMat: THREE.MeshStandardMaterial;
  taillightLMat: THREE.MeshStandardMaterial;
  taillightRMat: THREE.MeshStandardMaterial;
  toyotaLogoMat: THREE.MeshStandardMaterial;
  premioBadgeMat: THREE.MeshStandardMaterial;
  gradeBadgeMat: THREE.MeshStandardMaterial;
  pearlBodyMat: THREE.MeshPhysicalMaterial;
  chromeTrimMat: THREE.MeshStandardMaterial;
  glossBlackMat: THREE.MeshStandardMaterial;
  matteBlackMat: THREE.MeshStandardMaterial;
  alloySilverMat: THREE.MeshStandardMaterial;
  brakeDiscMat: THREE.MeshStandardMaterial;
  clearFrontGlassMat: THREE.MeshPhysicalMaterial;
  privacyGlassMat: THREE.MeshPhysicalMaterial;
  headlightGlassMat: THREE.MeshPhysicalMaterial;
  interiorTanMat: THREE.MeshStandardMaterial;
  interiorDashMat: THREE.MeshStandardMaterial;
  woodTrimMat: THREE.MeshStandardMaterial;
  fogGlowMat: THREE.MeshStandardMaterial;
  drlGlowMat: THREE.MeshStandardMaterial;
  exhaustMat: THREE.MeshStandardMaterial;
}

let cachedPremioAssets: PremioAssetCache | null = null;

function createGrilleTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Dark gunmetal mesh recess background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 256);
  bgGrad.addColorStop(0, '#14171c');
  bgGrad.addColorStop(0.5, '#1d2229');
  bgGrad.addColorStop(1, '#101216');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle vertical dark grille ribs
  for (let x = 16; x < 512; x += 28) {
    ctx.fillStyle = '#0c0e12';
    ctx.fillRect(x - 3, 0, 6, 256);
  }

  // Signature 2016+ Premio checkered horizontal + short vertical chrome blocks
  const rowCount = 6;
  for (let r = 0; r < rowCount; r++) {
    const y = 20 + r * 39;
    // Full horizontal dark-chrome bar
    const barGrad = ctx.createLinearGradient(0, y - 5, 0, y + 6);
    barGrad.addColorStop(0, '#64748b');
    barGrad.addColorStop(0.45, '#e2e8f0');
    barGrad.addColorStop(1, '#334155');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, y - 4, 512, 8);

    // Interlocking bright vertical chrome dash blocks between bars
    for (let x = 22 + (r % 2) * 18; x < 492; x += 36) {
      const blockGrad = ctx.createLinearGradient(x, y - 13, x + 12, y + 13);
      blockGrad.addColorStop(0, '#cbd5e1');
      blockGrad.addColorStop(0.5, '#ffffff');
      blockGrad.addColorStop(1, '#475569');
      ctx.fillStyle = blockGrad;
      ctx.fillRect(x, y - 12, 10, 24);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 2, y - 8, 6, 16);
      ctx.fillStyle = '#d1d5db';
      ctx.fillRect(x + 3, y - 4, 4, 8);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createFrontCrestTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 144;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 128, 144);

  // Shield path
  const drawShield = (pad: number) => {
    ctx.beginPath();
    ctx.moveTo(16 + pad, 12 + pad);
    ctx.lineTo(112 - pad, 12 + pad);
    ctx.lineTo(108 - pad, 88 - pad);
    ctx.quadraticCurveTo(64, 134 - pad, 64, 134 - pad);
    ctx.quadraticCurveTo(20 + pad, 88 - pad, 20 + pad, 88 - pad);
    ctx.closePath();
  };

  // Outer gold-chrome bevel
  const goldGrad = ctx.createLinearGradient(16, 10, 112, 130);
  goldGrad.addColorStop(0, '#fef08a');
  goldGrad.addColorStop(0.45, '#d4af37');
  goldGrad.addColorStop(1, '#854d0e');
  drawShield(0);
  ctx.fillStyle = goldGrad;
  ctx.fill();

  // Inner dark charcoal crest field
  drawShield(8);
  ctx.fillStyle = '#18181b';
  ctx.fill();

  // Premio 'P' / Crown golden glyph inside shield
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(46, 98);
  ctx.lineTo(46, 36);
  ctx.lineTo(72, 36);
  ctx.quadraticCurveTo(90, 36, 90, 54);
  ctx.quadraticCurveTo(90, 72, 70, 72);
  ctx.lineTo(46, 72);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.fillRect(42, 26, 44, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createPremioPlateTexture(
  anisotropy: number,
  isRear: boolean,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const ctx = c.getContext('2d')!;

  // Clean pearl-white plate base
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 112);

  if (isRear) {
    // Clean white plate with crisp blue top/bottom showroom accent corners matching photo 2
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(8, 8, 36, 14);
    ctx.fillRect(212, 8, 36, 14);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 108);

    // Subtle car silhouette arc
    ctx.strokeStyle = '#1e40af';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(48, 52);
    ctx.quadraticCurveTo(128, 22, 208, 48);
    ctx.stroke();

    ctx.fillStyle = '#1e3a8a';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PREMIO', 128, 72);

    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(54, 92, 148, 8);
  } else {
    // Front plate matching photo 1 ("PREMIO" centered)
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 250, 106);

    ctx.fillStyle = '#1e293b';
    ctx.font = '800 38px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PREMIO', 128, 57);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createHeadlightTexture(
  anisotropy: number,
  mirrored: boolean,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.save();
  if (mirrored) {
    ctx.translate(256, 0);
    ctx.scale(-1, 1);
  }

  // Gloss black internal housing
  ctx.fillStyle = '#11151c';
  ctx.fillRect(0, 0, 256, 128);

  // Chrome sculpted reflector shroud around main projector & inner high beam
  const drawOptic = (cx: number, cy: number, r: number, isProjector: boolean) => {
    const outerG = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
    outerG.addColorStop(0, '#ffffff');
    outerG.addColorStop(0.45, '#cbd5e1');
    outerG.addColorStop(0.78, '#475569');
    outerG.addColorStop(1, '#1e293b');
    ctx.fillStyle = outerG;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    if (isProjector) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
      ctx.fill();

      const lensG = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, r * 0.48);
      lensG.addColorStop(0, '#ffffff');
      lensG.addColorStop(0.55, '#bae6fd');
      lensG.addColorStop(1, '#38bdf8');
      ctx.fillStyle = lensG;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const bulbG = ctx.createRadialGradient(cx, cy, 3, cx, cy, r * 0.7);
      bulbG.addColorStop(0, '#fffbeb');
      bulbG.addColorStop(0.6, '#fef3c7');
      bulbG.addColorStop(1, '#94a3b8');
      ctx.fillStyle = bulbG;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  // Inner high beam (closer to grille) + outer main projector
  drawOptic(78, 56, 30, false);
  drawOptic(156, 56, 36, true);

  // Outer amber turn-signal corner
  const ambG = ctx.createLinearGradient(204, 34, 248, 86);
  ambG.addColorStop(0, '#f59e0b');
  ambG.addColorStop(1, '#b45309');
  ctx.fillStyle = ambG;
  ctx.beginPath();
  ctx.roundRect(204, 34, 42, 52, 8);
  ctx.fill();

  // Sleek bottom LED DRL eyebrow strip
  const drlG = ctx.createLinearGradient(12, 102, 236, 108);
  drlG.addColorStop(0, '#e0f2fe');
  drlG.addColorStop(0.6, '#ffffff');
  drlG.addColorStop(1, '#bae6fd');
  ctx.fillStyle = drlG;
  ctx.beginPath();
  ctx.moveTo(12, 100);
  ctx.lineTo(188, 104);
  ctx.lineTo(242, 88);
  ctx.lineTo(242, 98);
  ctx.lineTo(188, 114);
  ctx.lineTo(12, 110);
  ctx.closePath();
  ctx.fill();

  // Upper chrome trim highlight
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 8);

  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createTaillightTexture(
  anisotropy: number,
  mirrored: boolean,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  ctx.save();
  if (mirrored) {
    ctx.translate(512, 0);
    ctx.scale(-1, 1);
  }

  // Upper 66% — Deep glossy ruby-red lens
  const redGrad = ctx.createLinearGradient(0, 0, 0, 128);
  redGrad.addColorStop(0, '#7f1d1d');
  redGrad.addColorStop(0.35, '#b91c1c');
  redGrad.addColorStop(0.72, '#dc2626');
  redGrad.addColorStop(1, '#991b1b');
  ctx.fillStyle = redGrad;
  ctx.fillRect(0, 0, 512, 128);

  // Horizontal LED light-guide bars inside upper red housing (signature 260 facelift tail)
  ctx.fillStyle = 'rgba(254, 202, 202, 0.55)';
  ctx.fillRect(24, 34, 464, 14);
  ctx.fillRect(24, 72, 464, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(24, 38, 464, 5);
  ctx.fillRect(24, 76, 464, 5);

  // Vertical trunk-lid shutline shadow break around x = 265
  ctx.fillStyle = 'rgba(15, 10, 10, 0.72)';
  ctx.fillRect(262, 0, 8, 192);

  // Chrome horizontal divider bar separating red top from clear bottom
  const divGrad = ctx.createLinearGradient(0, 124, 0, 134);
  divGrad.addColorStop(0, '#e2e8f0');
  divGrad.addColorStop(0.5, '#ffffff');
  divGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = divGrad;
  ctx.fillRect(0, 124, 512, 9);

  // Lower 34% — Clear/Silver reverse & indicator lens strip
  const clearGrad = ctx.createLinearGradient(0, 133, 0, 192);
  clearGrad.addColorStop(0, '#e2e8f0');
  clearGrad.addColorStop(0.45, '#f8fafc');
  clearGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = clearGrad;
  ctx.fillRect(0, 133, 512, 59);

  // Subtle ribbed optics on the clear strip
  ctx.fillStyle = 'rgba(100, 116, 139, 0.22)';
  for (let x = 10; x < 508; x += 14) {
    ctx.fillRect(x, 136, 4, 50);
  }

  // Outer amber indicator tint & inner bright reverse reflector
  ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.fillRect(22, 138, 150, 44);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(305, 138, 175, 44);

  // Thin bottom chrome outline
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 185, 512, 7);

  // Re-apply trunk gap over clear strip too
  ctx.fillStyle = 'rgba(20, 22, 26, 0.82)';
  ctx.fillRect(262, 0, 6, 192);

  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createToyotaLogoTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 96);

  // Recessed shadow backing
  ctx.fillStyle = 'rgba(20, 24, 32, 0.32)';
  ctx.beginPath();
  ctx.ellipse(64, 48, 52, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  const chromeG = ctx.createLinearGradient(16, 12, 112, 84);
  chromeG.addColorStop(0, '#f8fafc');
  chromeG.addColorStop(0.4, '#cbd5e1');
  chromeG.addColorStop(0.65, '#ffffff');
  chromeG.addColorStop(1, '#64748b');
  ctx.strokeStyle = chromeG;

  // Outer oval
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(64, 48, 48, 33, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Inner horizontal top oval
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(64, 34, 29, 13, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Inner vertical center oval
  ctx.beginPath();
  ctx.ellipse(64, 48, 12, 30, 0, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createWordmarkBadgeTexture(
  anisotropy: number,
  text: string,
  width: number,
  height: number,
  boxed = false,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  if (boxed) {
    const bgG = ctx.createLinearGradient(0, 0, width, height);
    bgG.addColorStop(0, '#e2e8f0');
    bgG.addColorStop(0.5, '#ffffff');
    bgG.addColorStop(1, '#94a3b8');
    ctx.fillStyle = bgG;
    ctx.beginPath();
    ctx.roundRect(6, 6, width - 12, height - 12, 8);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = `900 ${Math.round(height * 0.48)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2 + 1);
  } else {
    // Embossed chrome lettering with dark drop outline
    ctx.font = `italic 900 ${Math.round(height * 0.54)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeText(text, width / 2, height / 2);

    const textG = ctx.createLinearGradient(0, 8, 0, height - 8);
    textG.addColorStop(0, '#ffffff');
    textG.addColorStop(0.5, '#cbd5e1');
    textG.addColorStop(1, '#64748b');
    ctx.fillStyle = textG;
    ctx.fillText(text, width / 2, height / 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function getPremioAssets(mats: MaterialLibrary): PremioAssetCache {
  if (cachedPremioAssets) return cachedPremioAssets;
  const aniso = Math.max(8, mats.asphaltRoad.map?.anisotropy ?? 16);

  const grilleTex = createGrilleTexture(aniso);
  const crestTex = createFrontCrestTexture(aniso);
  const frontPlateTex = createPremioPlateTexture(aniso, false);
  const rearPlateTex = createPremioPlateTexture(aniso, true);
  const hlTexL = createHeadlightTexture(aniso, false);
  const hlTexR = createHeadlightTexture(aniso, true);
  const tlTexL = createTaillightTexture(aniso, false);
  const tlTexR = createTaillightTexture(aniso, true);
  const toyotaLogoTex = createToyotaLogoTexture(aniso);
  const premioBadgeTex = createWordmarkBadgeTexture(aniso, 'PREMIO', 256, 64, false);
  const gradeBadgeTex = createWordmarkBadgeTexture(aniso, 'F EX', 128, 48, true);

  cachedPremioAssets = {
    grilleMat: new THREE.MeshStandardMaterial({
      map: grilleTex,
      roughness: 0.34,
      metalness: 0.65,
      envMapIntensity: 1.35,
    }),
    crestMat: new THREE.MeshStandardMaterial({
      map: crestTex,
      transparent: true,
      roughness: 0.22,
      metalness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    frontPlateMat: new THREE.MeshStandardMaterial({
      map: frontPlateTex,
      roughness: 0.45,
      metalness: 0.08,
    }),
    rearPlateMat: new THREE.MeshStandardMaterial({
      map: rearPlateTex,
      roughness: 0.42,
      metalness: 0.08,
    }),
    headlightLMat: new THREE.MeshStandardMaterial({
      map: hlTexL,
      emissiveMap: hlTexL,
      emissive: new THREE.Color(0xeef6ff),
      emissiveIntensity: 0.32,
      roughness: 0.14,
      metalness: 0.25,
    }),
    headlightRMat: new THREE.MeshStandardMaterial({
      map: hlTexR,
      emissiveMap: hlTexR,
      emissive: new THREE.Color(0xeef6ff),
      emissiveIntensity: 0.32,
      roughness: 0.14,
      metalness: 0.25,
    }),
    taillightLMat: new THREE.MeshStandardMaterial({
      map: tlTexL,
      emissiveMap: tlTexL,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.42,
      roughness: 0.14,
      metalness: 0.15,
    }),
    taillightRMat: new THREE.MeshStandardMaterial({
      map: tlTexR,
      emissiveMap: tlTexR,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.42,
      roughness: 0.14,
      metalness: 0.15,
    }),
    toyotaLogoMat: new THREE.MeshStandardMaterial({
      map: toyotaLogoTex,
      transparent: true,
      roughness: 0.16,
      metalness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    premioBadgeMat: new THREE.MeshStandardMaterial({
      map: premioBadgeTex,
      transparent: true,
      roughness: 0.18,
      metalness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    gradeBadgeMat: new THREE.MeshStandardMaterial({
      map: gradeBadgeTex,
      transparent: true,
      roughness: 0.22,
      metalness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    // Pearl White Metallic Clearcoat Paint (matching Toyota 070 White Pearl Crystal Shine)
    pearlBodyMat: new THREE.MeshPhysicalMaterial({
      color: 0xf6f7fa,
      roughness: 0.14,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 0.98,
      envMapIntensity: 1.75,
    }),
    chromeTrimMat: new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.1,
      metalness: 0.96,
      envMapIntensity: 1.85,
    }),
    glossBlackMat: new THREE.MeshPhysicalMaterial({
      color: 0x111419,
      roughness: 0.12,
      metalness: 0.35,
      clearcoat: 0.9,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.4,
    }),
    matteBlackMat: new THREE.MeshStandardMaterial({
      color: 0x181a1f,
      roughness: 0.84,
      metalness: 0.08,
    }),
    alloySilverMat: new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.18,
      metalness: 0.88,
      envMapIntensity: 1.6,
    }),
    brakeDiscMat: new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.42,
      metalness: 0.82,
    }),
    // Front glass stays light & crystal clear so player character inside is clearly visible!
    clearFrontGlassMat: new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.04,
      metalness: 0.08,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.95,
      envMapIntensity: 1.7,
    }),
    // Rear door & rear windshield privacy glass (matching both reference photos)
    privacyGlassMat: new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.04,
      metalness: 0.14,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.96,
      envMapIntensity: 1.8,
    }),
    headlightGlassMat: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.03,
      metalness: 0.05,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.8,
    }),
    interiorTanMat: new THREE.MeshStandardMaterial({
      color: 0xd6c7b2,
      roughness: 0.82,
      metalness: 0.02,
    }),
    interiorDashMat: new THREE.MeshStandardMaterial({
      color: 0x1e2228,
      roughness: 0.68,
      metalness: 0.08,
    }),
    woodTrimMat: new THREE.MeshStandardMaterial({
      color: 0x5c2d16,
      roughness: 0.28,
      metalness: 0.12,
    }),
    fogGlowMat: new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.2,
    }),
    drlGlowMat: new THREE.MeshStandardMaterial({
      color: 0xf0f9ff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.6,
      roughness: 0.15,
    }),
    exhaustMat: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.28,
      metalness: 0.9,
    }),
  };

  return cachedPremioAssets;
}

function makeExtrudedSide(
  points: [number, number][],
  width: number,
  bevel = 0.04,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    steps: 1,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

interface PremioWheelBucket {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
}
const premioWheelCache = new Map<string, PremioWheelBucket[]>();

function makePremioAlloyWheel(
  mats: MaterialLibrary,
  assets: PremioAssetCache,
): THREE.Group {
  const key = mats.rubberTire.uuid;
  let buckets = premioWheelCache.get(key);
  if (!buckets) {
    const proto = new THREE.Group();
    const radius = 0.31;
    const width = 0.185;

    const tireTread = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width * 0.84, 24),
      mats.rubberTire,
    );
    tireTread.rotation.z = Math.PI / 2;
    tireTread.castShadow = true;
    proto.add(tireTread);

    const tireShoulder = new THREE.Mesh(
      new THREE.TorusGeometry(radius - 0.048, 0.052, 10, 24),
      mats.rubberTire,
    );
    tireShoulder.rotation.y = Math.PI / 2;
    proto.add(tireShoulder);

    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.03, 18),
      assets.brakeDiscMat,
    );
    rotor.rotation.z = Math.PI / 2;
    proto.add(rotor);

    const rimBarrel = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.62, 0.018, 8, 24),
      assets.alloySilverMat,
    );
    rimBarrel.rotation.y = Math.PI / 2;
    proto.add(rimBarrel);

    const innerBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width * 0.62, 18, 1, true),
      assets.matteBlackMat,
    );
    innerBarrel.rotation.z = Math.PI / 2;
    proto.add(innerBarrel);

    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      for (const pairOffset of [-0.17, 0.17]) {
        const a = baseAngle + pairOffset;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, radius * 0.52, 0.024),
          assets.alloySilverMat,
        );
        const midR = radius * 0.36;
        spoke.position.set(0, Math.cos(a) * midR, Math.sin(a) * midR);
        spoke.rotation.x = -a;
        spoke.rotation.z = pairOffset * 0.1;
        proto.add(spoke);
      }
    }

    const hubCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.062, width * 0.88, 16),
      assets.alloySilverMat,
    );
    hubCap.rotation.z = Math.PI / 2;
    proto.add(hubCap);

    const centerEmblem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, width * 0.92, 12),
      assets.chromeTrimMat,
    );
    centerEmblem.rotation.z = Math.PI / 2;
    proto.add(centerEmblem);

    mergeStaticGroupMeshes(proto, { disposeSourceGeometries: true });
    buckets = [];
    proto.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.userData.sharedAsset = true;
        if (!Array.isArray(child.material)) {
          child.material.userData.sharedAsset = true;
          buckets!.push({
            geometry: child.geometry,
            material: child.material,
            castShadow: child.castShadow,
            receiveShadow: child.receiveShadow,
          });
        }
      }
    });
    premioWheelCache.set(key, buckets);
  }

  const wheel = new THREE.Group();
  for (const b of buckets) {
    const m = new THREE.Mesh(b.geometry, b.material);
    m.castShadow = b.castShadow;
    m.receiveShadow = b.receiveShadow;
    wheel.add(m);
  }
  return wheel;
}

export function buildToyotaPremioModel(
  mats: MaterialLibrary,
  variant: number,
  createCharacterFn: (mats: MaterialLibrary, style: CharacterStyle) => CharacterRig,
  animateCharacterFn: (
    rig: CharacterRig,
    speed: number,
    isGrounded: boolean,
    isSitting: boolean,
    elapsed: number,
    dt: number,
  ) => void,
  custom?: VehicleCustomization,
): VehicleModel {
  const assets = getPremioAssets(mats);
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const wheels: THREE.Object3D[] = [];

  // Ground contact shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 4.78), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  // 4x 10-Spoke Silver Alloy Wheels (or custom wheel style from Garage)
  const wheelCoords: [number, number][] = [
    [-0.81, 1.32],
    [0.81, 1.32],
    [-0.81, -1.28],
    [0.81, -1.28],
  ];
  const useCustomWheels = Boolean(custom && custom.wheelStyle !== 'stock');
  for (const [wx, wz] of wheelCoords) {
    const w = useCustomWheels
      ? makeCustomWheel(mats, 0.31, 0.185, custom!.wheelStyle, false)
      : makePremioAlloyWheel(mats, assets);
    w.position.set(wx, 0.31, wz);
    wheels.push(w);
    group.add(w);
  }

  // Dark matte chassis floor pan & inner wheel-well arch liners
  const floorPan = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.08, 4.18),
    assets.matteBlackMat,
  );
  floorPan.position.set(0, 0.27, 0.02);
  bodyGroup.add(floorPan);

  for (const [wx, wz] of wheelCoords) {
    const sx = Math.sign(wx);
    // Dark inner wheel-well liner wall + top arch drum so wheels sit in realistic recessed wells
    const archDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.37, 0.25, 18, 1, false, 0, Math.PI),
      assets.matteBlackMat,
    );
    archDrum.rotation.z = Math.PI / 2;
    archDrum.position.set(wx - sx * 0.04, 0.31, wz);
    bodyGroup.add(archDrum);

    const innerWall = new THREE.Mesh(
      new THREE.CircleGeometry(0.37, 16, 0, Math.PI),
      assets.matteBlackMat,
    );
    innerWall.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    innerWall.position.set(wx - sx * 0.16, 0.31, wz);
    bodyGroup.add(innerWall);
  }

  // ==================== SCULPTED PEARL WHITE BODY SHELL ====================
  // Helper to append a smooth semicircular wheel-arch cutout along the bottom edge
  const addWheelArchPts = (pts: [number, number][], cz: number, r: number, dir: 1 | -1) => {
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const a = dir > 0 ? (i / steps) * Math.PI : Math.PI - (i / steps) * Math.PI;
      pts.push([cz - Math.cos(a) * r, 0.32 + Math.sin(a) * r]);
    }
  };

  // 1) Front Engine Bay & Sculpted Sloped Hood (with front wheel-arch cutout!)
  const frontPts: [number, number][] = [[0.86, 0.32]];
  addWheelArchPts(frontPts, 1.32, 0.38, 1);
  frontPts.push(
    [2.16, 0.32],
    [2.21, 0.62],
    [2.12, 0.78],
    [1.64, 0.90],
    [0.86, 0.98],
  );
  const frontClipGeo = makeExtrudedSide(frontPts, 1.54, 0.042);
  const frontClip = new THREE.Mesh(frontClipGeo, assets.pearlBodyMat);
  frontClip.castShadow = true;
  frontClip.receiveShadow = true;
  bodyGroup.add(frontClip);

  // Subtle hood power bulge dome
  const hoodDome = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.045, 1.08),
    assets.pearlBodyMat,
  );
  hoodDome.position.set(0, 0.89, 1.48);
  hoodDome.rotation.x = 0.14;
  bodyGroup.add(hoodDome);

  // 2) Lower Rocker Sills & Side Doors (x = ±0.78..0.83)
  const lowerSill = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.16, 1.82),
    assets.pearlBodyMat,
  );
  lowerSill.position.set(0, 0.38, -0.02);
  lowerSill.castShadow = true;
  bodyGroup.add(lowerSill);

  // Left side (-X) fixed front & rear door panels
  const leftDoors = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.56, 1.86),
    assets.pearlBodyMat,
  );
  leftDoors.position.set(-0.79, 0.69, -0.03);
  leftDoors.castShadow = true;
  bodyGroup.add(leftDoors);

  // Right side (+X) fixed rear door panel (front door is articulated via doorPivot!)
  const rightRearDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.56, 0.84),
    assets.pearlBodyMat,
  );
  rightRearDoor.position.set(0.79, 0.69, -0.58);
  rightRearDoor.castShadow = true;
  bodyGroup.add(rightRearDoor);

  // 3) Rear Trunk, Quarter Panels & Rear Bumper (with rear wheel-arch cutout!)
  const rearPts: [number, number][] = [[-2.13, 0.32]];
  addWheelArchPts(rearPts, -1.28, 0.38, 1);
  rearPts.push(
    [-0.90, 0.32],
    [-0.90, 0.99],
    [-1.56, 1.00],
    [-2.09, 0.96],
    [-2.15, 0.62],
  );
  const rearClipGeo = makeExtrudedSide(rearPts, 1.54, 0.042);
  const rearClip = new THREE.Mesh(rearClipGeo, assets.pearlBodyMat);
  rearClip.castShadow = true;
  rearClip.receiveShadow = true;
  bodyGroup.add(rearClip);

  // Sculpted Rear Trunk Lid Backing Panel so chrome garnish, badges & taillights sit 100% flush
  const trunkLidPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 0.36, 0.12),
    assets.pearlBodyMat,
  );
  trunkLidPanel.position.set(0, 0.81, -2.135);
  trunkLidPanel.rotation.x = -0.02;
  trunkLidPanel.castShadow = true;
  bodyGroup.add(trunkLidPanel);

  // Sculpted Front & Rear Fender Arch Flares framing wheel wells
  for (const sx of [-0.79, 0.79]) {
    for (const wz of [1.32, -1.28]) {
      const archRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.385, 0.042, 8, 18, Math.PI),
        assets.pearlBodyMat,
      );
      archRing.rotation.y = Math.PI / 2;
      archRing.position.set(sx, 0.33, wz);
      bodyGroup.add(archRing);
    }
  }

  // ==================== SIGNATURE 2016+ FRONT END (IMAGE 1) ====================
  // 1) Lower Front Bumper Chin Lip & Wide Black Air Intake
  const frontLowerLip = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.075, 0.22),
    assets.pearlBodyMat,
  );
  frontLowerLip.position.set(0, 0.305, 2.13);
  bodyGroup.add(frontLowerLip);

  const lowerIntake = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.14, 0.06),
    assets.matteBlackMat,
  );
  lowerIntake.position.set(0, 0.415, 2.195);
  bodyGroup.add(lowerIntake);

  // Lower horizontal louver inside air dam
  const intakeBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.024, 0.075),
    assets.glossBlackMat,
  );
  intakeBar.position.set(0, 0.415, 2.20);
  bodyGroup.add(intakeBar);

  // 2) Fog Light Pods & Signature Chrome L-Trim Bezels (Left & Right)
  for (const sx of [-1, 1]) {
    const fogPod = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.13, 0.07),
      assets.matteBlackMat,
    );
    fogPod.position.set(sx * 0.62, 0.425, 2.185);
    fogPod.rotation.y = sx * -0.14;
    bodyGroup.add(fogPod);

    // Chrome L/C wrap trim along bottom and outer edge of fog pod
    const fogChromeBottom = new THREE.Mesh(
      new THREE.BoxGeometry(0.31, 0.022, 0.082),
      assets.chromeTrimMat,
    );
    fogChromeBottom.position.set(sx * 0.62, 0.355, 2.19);
    fogChromeBottom.rotation.y = sx * -0.14;
    bodyGroup.add(fogChromeBottom);

    const fogChromeOuter = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.13, 0.082),
      assets.chromeTrimMat,
    );
    fogChromeOuter.position.set(sx * 0.755, 0.415, 2.165);
    fogChromeOuter.rotation.y = sx * -0.16;
    bodyGroup.add(fogChromeOuter);

    // Circular fog lamp lens
    const fogBulb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.04, 14),
      assets.fogGlowMat,
    );
    fogBulb.rotation.x = Math.PI / 2;
    fogBulb.position.set(sx * 0.65, 0.428, 2.205);
    bodyGroup.add(fogBulb);

    const fogChromeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.046, 0.008, 6, 16),
      assets.chromeTrimMat,
    );
    fogChromeRing.position.set(sx * 0.65, 0.428, 2.222);
    bodyGroup.add(fogChromeRing);
  }

  // 3) Large Trapezoidal Checkered Chrome Matrix Grille
  const grilleShape = new THREE.Shape();
  grilleShape.moveTo(-0.44, 0.14);
  grilleShape.lineTo(0.44, 0.14);
  grilleShape.lineTo(0.31, -0.15);
  grilleShape.lineTo(-0.31, -0.15);
  grilleShape.closePath();

  const grilleGeo = new THREE.ShapeGeometry(grilleShape);
  // Normalize UVs onto [0..1] for crisp texture mapping
  const gPos = grilleGeo.attributes.position;
  const gUvs = new Float32Array(gPos.count * 2);
  for (let i = 0; i < gPos.count; i++) {
    gUvs[i * 2] = (gPos.getX(i) + 0.44) / 0.88;
    gUvs[i * 2 + 1] = (gPos.getY(i) + 0.15) / 0.29;
  }
  grilleGeo.setAttribute('uv', new THREE.BufferAttribute(gUvs, 2));

  const grilleFace = new THREE.Mesh(grilleGeo, assets.grilleMat);
  grilleFace.position.set(0, 0.655, 2.228);
  grilleFace.rotation.x = -0.08;
  bodyGroup.add(grilleFace);

  // Thick 3D Chrome Outer Trapezoidal Grille U-Frame
  const grilleBottomChrome = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.028, 0.04),
    assets.chromeTrimMat,
  );
  grilleBottomChrome.position.set(0, 0.505, 2.238);
  bodyGroup.add(grilleBottomChrome);

  const grilleTopChrome = new THREE.Mesh(
    new THREE.BoxGeometry(0.90, 0.022, 0.04),
    assets.chromeTrimMat,
  );
  grilleTopChrome.position.set(0, 0.798, 2.212);
  bodyGroup.add(grilleTopChrome);

  for (const sx of [-1, 1]) {
    const sideBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.31, 0.045),
      assets.chromeTrimMat,
    );
    sideBezel.position.set(sx * 0.375, 0.65, 2.224);
    sideBezel.rotation.z = sx * -0.40;
    sideBezel.rotation.x = -0.08;
    bodyGroup.add(sideBezel);
  }

  // Premio Gold/Chrome Crown Crest Emblem at top-center of grille
  const crestBacking = new THREE.Mesh(
    new THREE.BoxGeometry(0.115, 0.125, 0.025),
    assets.glossBlackMat,
  );
  crestBacking.position.set(0, 0.725, 2.235);
  crestBacking.rotation.x = -0.08;
  bodyGroup.add(crestBacking);

  const crestPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.105, 0.118),
    assets.crestMat,
  );
  crestPlane.position.set(0, 0.725, 2.25);
  crestPlane.rotation.x = -0.08;
  bodyGroup.add(crestPlane);

  // Front "PREMIO" White License Plate centered on lower grille
  const frontPlateBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.145, 0.022),
    assets.frontPlateMat,
  );
  frontPlateBox.position.set(0, 0.555, 2.252);
  bodyGroup.add(frontPlateBox);

  // 4) Swept-Back Projector Headlights + Chrome Eyebrows (Left & Right)
  for (const sx of [-1, 1]) {
    const hlGroup = new THREE.Group();
    hlGroup.position.set(sx * 0.61, 0.745, 2.13);
    hlGroup.rotation.y = sx * 0.34;
    hlGroup.rotation.x = -0.08;
    bodyGroup.add(hlGroup);

    const hlMat = sx < 0 ? assets.headlightLMat : assets.headlightRMat;
    const hlBack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.08), hlMat);
    hlGroup.add(hlBack);

    const hlCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.39, 0.158, 0.095),
      assets.headlightGlassMat,
    );
    hlCover.position.z = 0.008;
    hlGroup.add(hlCover);

    // Chrome upper eyebrow extending from grille into headlamp
    const eyebrow = new THREE.Mesh(
      new THREE.BoxGeometry(0.41, 0.02, 0.06),
      assets.chromeTrimMat,
    );
    eyebrow.position.set(0, 0.082, 0.025);
    hlGroup.add(eyebrow);

    // Subtle LED DRL accent strip along bottom edge
    const drl = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.014, 0.03),
      assets.drlGlowMat,
    );
    drl.position.set(0, -0.064, 0.045);
    hlGroup.add(drl);
  }

  // ==================== SIDE PROFILE TRIM & DOOR HANDLES (IMAGE 1) ====================
  // Chrome lower door trim strip on Left (-X) and fixed Rear Right (+X)
  const leftLowerChrome = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.026, 1.82),
    assets.chromeTrimMat,
  );
  leftLowerChrome.position.set(-0.848, 0.425, -0.02);
  bodyGroup.add(leftLowerChrome);

  const rightRearLowerChrome = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.026, 0.78),
    assets.chromeTrimMat,
  );
  rightRearLowerChrome.position.set(0.848, 0.425, -0.58);
  bodyGroup.add(rightRearLowerChrome);

  // Chrome Door Handles: Left Front, Left Rear, Right Rear (Right Front is on doorPivot!)
  const addDoorHandle = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.038, 0.165),
      assets.chromeTrimMat,
    );
    handle.position.set(x, y, z);
    parent.add(handle);
  };
  addDoorHandle(bodyGroup, -0.855, 0.87, 0.02);
  addDoorHandle(bodyGroup, -0.855, 0.87, -0.74);
  addDoorHandle(bodyGroup, 0.855, 0.87, -0.74);

  // ==================== SIGNATURE 2016+ REAR END (IMAGE 2) ====================
  // 1) Smooth Full-Width Rear Bumper + 4 Ultrasonic Parking Sensors + Exhaust Tip
  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.30, 0.18),
    assets.pearlBodyMat,
  );
  rearBumper.position.set(0, 0.47, -2.145);
  rearBumper.castShadow = true;
  bodyGroup.add(rearBumper);

  const lowerValence = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.06, 0.12),
    assets.matteBlackMat,
  );
  lowerValence.position.set(0, 0.30, -2.11);
  bodyGroup.add(lowerValence);

  // 4 Rear Bumper Parking Sensors across y = 0.52 (exact match to Image 2)
  for (const px of [-0.56, -0.22, 0.22, 0.56]) {
    const sensor = new THREE.Mesh(
      new THREE.RingGeometry(0.012, 0.019, 12),
      assets.matteBlackMat,
    );
    sensor.rotation.y = Math.PI;
    sensor.position.set(px, 0.52, -2.238);
    bodyGroup.add(sensor);
  }

  // Right-side (-X in rear view!) Exhaust Pipe Tip peeking underneath rear-right bumper
  const exhaustPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.036, 0.24, 12),
    assets.exhaustMat,
  );
  exhaustPipe.rotation.x = Math.PI / 2;
  exhaustPipe.position.set(-0.54, 0.265, -2.13);
  bodyGroup.add(exhaustPipe);

  // 2) Recessed Rear License Plate Pocket + Rear Plate + Reverse Camera
  const trunkPocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.23, 0.035),
    assets.pearlBodyMat,
  );
  trunkPocket.position.set(0, 0.72, -2.17);
  bodyGroup.add(trunkPocket);

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.18),
    assets.rearPlateMat,
  );
  rearPlate.rotation.y = Math.PI;
  rearPlate.position.set(0, 0.715, -2.192);
  bodyGroup.add(rearPlate);

  // Small black reverse camera pod just to the left (+X) of the rear plate under the chrome bar
  const revCam = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.028, 0.03),
    assets.glossBlackMat,
  );
  revCam.position.set(0.28, 0.785, -2.205);
  bodyGroup.add(revCam);

  // 3) Full-Width Gleaming Chrome Trunk Garnish Bar (bridging left & right taillights cleanly!)
  const chromeTrunkBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.036, 0.036),
    assets.chromeTrimMat,
  );
  chromeTrunkBar.position.set(0, 0.82, -2.202);
  bodyGroup.add(chromeTrunkBar);

  // 4) Center 3D Chrome Toyota Emblem + Left "PREMIO" Badge + Right "F EX" Grade Badge
  const toyotaEmblem = new THREE.Mesh(
    new THREE.PlaneGeometry(0.15, 0.11),
    assets.toyotaLogoMat,
  );
  toyotaEmblem.rotation.y = Math.PI;
  toyotaEmblem.position.set(0, 0.905, -2.202);
  bodyGroup.add(toyotaEmblem);

  // Left side (+X looking from rear) PREMIO badge
  const premioBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.06),
    assets.premioBadgeMat,
  );
  premioBadge.rotation.y = Math.PI;
  premioBadge.position.set(0.58, 0.92, -2.198);
  bodyGroup.add(premioBadge);

  // Right side (-X looking from rear) Grade badge
  const gradeBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.10, 0.038),
    assets.gradeBadgeMat,
  );
  gradeBadge.rotation.y = Math.PI;
  gradeBadge.position.set(-0.58, 0.92, -2.198);
  bodyGroup.add(gradeBadge);

  // 5) Split 2-Piece Red & Clear/Silver Taillights (wrapping around rear corners!)
  for (const sx of [-1, 1]) {
    const tlMat = sx > 0 ? assets.taillightLMat : assets.taillightRMat;
    // Main rear face (inner trunk + outer fender combined visually with shutline baked into texture)
    const tlRear = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.165, 0.05), tlMat);
    tlRear.position.set(sx * 0.56, 0.79, -2.185);
    tlRear.rotation.y = sx * -0.07;
    bodyGroup.add(tlRear);

    // Side wrap-around fender tail corner
    const tlSide = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.24), tlMat);
    tlSide.position.set(sx * 0.805, 0.795, -2.06);
    tlSide.rotation.y = sx * 0.10;
    bodyGroup.add(tlSide);

    // Clear glossy outer lens shell
    const tlGloss = new THREE.Mesh(
      new THREE.BoxGeometry(0.47, 0.172, 0.058),
      assets.headlightGlassMat,
    );
    tlGloss.position.set(sx * 0.56, 0.79, -2.19);
    tlGloss.rotation.y = sx * -0.07;
    bodyGroup.add(tlGloss);
  }

  // ==================== UPPER GREENHOUSE, ROOF, PILLARS, GLASS & WIPERS ====================
  // Gently Arched Pearl White Roof Panel
  const roofArchGeo = makeExtrudedSide(
    [
      [-0.98, 1.43],
      [-0.45, 1.49],
      [0.12, 1.49],
      [0.44, 1.44],
      [0.44, 1.40],
      [-0.98, 1.39],
    ],
    1.38,
    0.035,
  );
  const roofArch = new THREE.Mesh(roofArchGeo, assets.pearlBodyMat);
  roofArch.castShadow = true;
  bodyGroup.add(roofArch);

  // Subtle Pearl-White Shark-Fin Antenna at rear center of roof
  const antenna = new THREE.Mesh(
    new THREE.ConeGeometry(0.042, 0.13, 6),
    assets.pearlBodyMat,
  );
  antenna.rotation.x = -Math.PI / 3;
  antenna.scale.set(0.65, 1, 1.4);
  antenna.position.set(0, 1.49, -0.84);
  bodyGroup.add(antenna);

  // Slim A-Pillars, Gloss Black B-Pillars & C-Pillars + Chrome Window Beltline Trim
  for (const sx of [-0.73, 0.73]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.62, 0.075), assets.pearlBodyMat);
    aPillar.position.set(sx, 1.20, 0.65);
    aPillar.rotation.x = -0.76;
    aPillar.rotation.z = sx > 0 ? 0.14 : -0.14;
    bodyGroup.add(aPillar);

    // Gloss Black B-pillar applique (matches Image 1!)
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.48, 0.105), assets.glossBlackMat);
    bPillar.position.set(sx * 1.03, 1.20, -0.22);
    bPillar.rotation.z = sx > 0 ? 0.12 : -0.12;
    bodyGroup.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.12), assets.pearlBodyMat);
    cPillar.position.set(sx, 1.20, -1.25);
    cPillar.rotation.x = 0.91;
    cPillar.rotation.z = sx > 0 ? 0.14 : -0.14;
    bodyGroup.add(cPillar);

    // Bright Chrome Window Beltline Molding Strip
    const beltChrome = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.022, 2.24),
      assets.chromeTrimMat,
    );
    beltChrome.position.set(sx * 1.08, 0.985, -0.32);
    bodyGroup.add(beltChrome);
  }

  // Left (-X) Fixed Trapezoidal Front Side Window + Extended Rear Door/Quarter Privacy Glass
  const frontWinGeo = makeExtrudedSide(
    [
      [-0.19, -0.205],
      [0.80, -0.205],
      [0.43, 0.205],
      [-0.19, 0.205],
    ],
    0.024,
    0.004,
  );
  const leftFrontWin = new THREE.Mesh(frontWinGeo, assets.clearFrontGlassMat);
  leftFrontWin.position.set(-0.76, 1.20, 0);
  leftFrontWin.rotation.z = -0.14;
  bodyGroup.add(leftFrontWin);

  const rearWinGeo = makeExtrudedSide(
    [
      [-1.46, -0.205],
      [-0.25, -0.205],
      [-0.25, 0.205],
      [-0.98, 0.205],
    ],
    0.024,
    0.004,
  );
  const leftRearWin = new THREE.Mesh(rearWinGeo, assets.privacyGlassMat);
  leftRearWin.position.set(-0.76, 1.20, 0);
  leftRearWin.rotation.z = -0.14;
  bodyGroup.add(leftRearWin);

  // Right (+X) Fixed Tapered Rear Door Privacy Window (front window is on doorPivot!)
  const rightRearWin = new THREE.Mesh(rearWinGeo, assets.privacyGlassMat);
  rightRearWin.position.set(0.76, 1.20, 0);
  rightRearWin.rotation.z = 0.14;
  bodyGroup.add(rightRearWin);

  // Front Windshield (Crystal clear with black frit frame + twin wipers!)
  const frontWs = new THREE.Mesh(
    new THREE.BoxGeometry(1.34, 0.61, 0.032),
    assets.clearFrontGlassMat,
  );
  frontWs.position.set(0, 1.20, 0.65);
  frontWs.rotation.x = -0.76;
  bodyGroup.add(frontWs);

  // Twin Front Windshield Wipers parked at bottom cowl
  for (const wx of [-0.26, 0.24]) {
    const wiper = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.018, 0.022),
      assets.matteBlackMat,
    );
    wiper.position.set(wx, 1.00, 0.89);
    wiper.rotation.y = 0.08;
    bodyGroup.add(wiper);
  }

  // Rear Privacy Windshield + High-Mount Stop Light + Iconic Bottom-Left Rear Wiper (Image 2!)
  const rearWs = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.68, 0.034),
    assets.privacyGlassMat,
  );
  rearWs.position.set(0, 1.20, -1.25);
  rearWs.rotation.x = 0.91;
  bodyGroup.add(rearWs);

  // Rear Wiper mounted at bottom-left (+X side in rear view, exact match to Image 2!)
  const rearWiperBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.024, 0.03, 10),
    assets.matteBlackMat,
  );
  rearWiperBase.rotation.x = 0.91;
  rearWiperBase.position.set(0.02, 1.015, -1.49);
  bodyGroup.add(rearWiperBase);

  const rearWiperBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.034, 0.026),
    assets.matteBlackMat,
  );
  rearWiperBlade.position.set(0.24, 1.025, -1.485);
  rearWiperBlade.rotation.z = -0.04;
  bodyGroup.add(rearWiperBlade);

  // High-mount 3rd brake light strip at lower edge inside rear glass
  const thirdBrake = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.026, 0.02),
    mats.taillightGlow,
  );
  thirdBrake.position.set(0, 1.02, -1.46);
  bodyGroup.add(thirdBrake);

  // Body-Colored Side Wing Mirrors (ORVMs) with LED Turn-Signal Strip
  for (const sx of [-1, 1]) {
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(sx * 0.85, 1.02, 0.56);
    bodyGroup.add(mirrorGroup);

    const stalk = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.04, 0.06),
      assets.matteBlackMat,
    );
    stalk.position.set(sx * -0.02, -0.02, 0);
    mirrorGroup.add(stalk);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.095, 0.085),
      assets.pearlBodyMat,
    );
    cap.position.set(sx * 0.04, 0.01, 0);
    cap.rotation.y = sx * -0.18;
    mirrorGroup.add(cap);

    const signalStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.014, 0.018),
      assets.drlGlowMat,
    );
    signalStrip.position.set(sx * 0.05, 0.008, 0.044);
    signalStrip.rotation.y = sx * -0.18;
    mirrorGroup.add(signalStrip);

    const mirrorFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.125, 0.075),
      assets.chromeTrimMat,
    );
    mirrorFace.rotation.y = Math.PI + sx * -0.18;
    mirrorFace.position.set(sx * 0.04, 0.01, -0.044);
    mirrorGroup.add(mirrorFace);
  }

  // ==================== SEE-THROUGH INTERIOR CABIN ====================
  // Dark charcoal dashboard + woodgrain trim bar + 3-spoke steering wheel
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.24, 0.38),
    assets.interiorDashMat,
  );
  dash.position.set(0, 0.86, 0.72);
  bodyGroup.add(dash);

  const dashWood = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.04, 0.04),
    assets.woodTrimMat,
  );
  dashWood.position.set(0, 0.89, 0.53);
  bodyGroup.add(dashWood);

  attachWindowSealsAndShutlines(bodyGroup, {
    frontWsPos: [0, 1.20, 0.65],
    frontWsRotX: -0.76,
    rearWsPos: [0, 1.20, -1.25],
    rearWsRotX: 0.91,
    wsWidth: 1.34,
    sideX: 0.84,
    shutZPositions: [0.64, -0.18, -0.96],
    shutY: 0.68,
    shutH: 0.55,
  });

  const centerConsole = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.28, 0.92),
    assets.interiorDashMat,
  );
  centerConsole.position.set(0, 0.52, 0.22);
  bodyGroup.add(centerConsole);

  // Steering wheel positioned to match driver/player seated at (0.35, 0.24, 0.05)
  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.022, 8, 18),
    assets.matteBlackMat,
  );
  steeringWheel.rotation.x = 0.45;
  steeringWheel.position.set(0.35, 0.98, 0.48);
  bodyGroup.add(steeringWheel);

  attachCarInteriorDetails(bodyGroup, {
    steeringPos: [0.35, 0.98, 0.48],
    consolePos: [0, 0.54, 0.22],
    mirrorPos: [0, 1.33, 0.42],
    chromeMat: assets.chromeTrimMat,
  });

  // Front Beige/Tan Seats & Headrests + Rear Bench Seat
  for (const sx of [-0.35, 0.35]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.44), assets.interiorTanMat);
    cushion.position.set(sx, 0.48, 0.06);
    bodyGroup.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.46, 0.10), assets.interiorTanMat);
    backrest.position.set(sx, 0.72, -0.14);
    backrest.rotation.x = -0.14;
    bodyGroup.add(backrest);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.16, 0.08), assets.interiorTanMat);
    headrest.position.set(sx, 1.03, -0.18);
    bodyGroup.add(headrest);
  }

  const rearBench = new THREE.Mesh(
    new THREE.BoxGeometry(1.34, 0.36, 0.48),
    assets.interiorTanMat,
  );
  rearBench.position.set(0, 0.62, -0.78);
  bodyGroup.add(rearBench);

  for (const hx of [-0.42, 0, 0.42]) {
    const rHeadrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.14, 0.07),
      assets.interiorTanMat,
    );
    rHeadrest.position.set(hx, 1.01, -0.96);
    bodyGroup.add(rHeadrest);
  }

  // ==================== ARTICULATED OPENING DRIVER DOOR (+X SIDE) ====================
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0.80, 0.34, 0.65);

  const doorPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.56, 0.96),
    assets.pearlBodyMat,
  );
  doorPanel.position.set(0, 0.35, -0.48);
  doorPanel.castShadow = true;

  const doorLowerChrome = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.026, 0.92),
    assets.chromeTrimMat,
  );
  doorLowerChrome.position.set(0.048, 0.085, -0.48);

  const doorHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, 0.038, 0.165),
    assets.chromeTrimMat,
  );
  doorHandle.position.set(0.055, 0.53, -0.63);

  const doorGlassGeo = makeExtrudedSide(
    [
      [-0.84, -0.205],
      [0.15, -0.205],
      [-0.22, 0.205],
      [-0.84, 0.205],
    ],
    0.024,
    0.004,
  );
  const doorGlass = new THREE.Mesh(doorGlassGeo, assets.clearFrontGlassMat);
  doorGlass.position.set(-0.04, 0.86, 0);
  doorGlass.rotation.z = 0.14;

  doorPivot.add(doorPanel, doorLowerChrome, doorHandle, doorGlass);
  attachInnerDoorCard(doorPivot, 0.96, 0.56, assets.chromeTrimMat);
  bodyGroup.add(doorPivot);

  // ==================== AI DRIVER INSIDE CABIN ====================
  const driver = createCharacterFn(mats, { role: 'office_worker', variant });
  driver.group.position.set(0.35, 0.24, 0.05);
  driver.group.scale.setScalar(0.82);
  animateCharacterFn(driver, 0, true, true, 0, 1);
  bodyGroup.add(driver.group);

  // Apply optional Garage Customizations (paint, plates, interior, headlights, accessories)
  let activeBodyMat: THREE.Material = assets.pearlBodyMat;
  if (custom) {
    const hexLower = custom.paintColor.toLowerCase();
    if (hexLower !== '#f5f6f3' && hexLower !== '#f6f7fa' && hexLower !== '#f4f4f1') {
      activeBodyMat = createAutomotivePaintMat(custom.paintColor);
    }
    const customSeatMat =
      custom.interiorColor !== 'tan'
        ? new THREE.MeshStandardMaterial({
            color: INTERIOR_COLOR_LABELS[custom.interiorColor].hex,
            roughness: 0.82,
          })
        : null;
    const customBeamMat =
      custom.headlightStyle !== 'halogen'
        ? createHeadlightBeamMat(custom.headlightStyle)
        : null;
    const plateStr = custom.plateText.trim().toUpperCase();
    const customPlateMat =
      plateStr && plateStr !== 'PREMIO'
        ? new THREE.MeshStandardMaterial({
            map: createCustomPlateTexture(plateStr, false),
            roughness: 0.38,
          })
        : null;

    bodyGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.material === assets.pearlBodyMat && activeBodyMat !== assets.pearlBodyMat) {
        obj.material = activeBodyMat;
      } else if (customSeatMat && obj.material === assets.interiorTanMat) {
        obj.material = customSeatMat;
      } else if (customBeamMat && (obj.material === assets.fogGlowMat || obj.material === assets.drlGlowMat)) {
        obj.material = customBeamMat;
      } else if (customPlateMat && (obj.material === assets.frontPlateMat || obj.material === assets.rearPlateMat)) {
        obj.material = customPlateMat;
      }
    });

    attachCarAccessories(bodyGroup, activeBodyMat, custom, {
      roofY: 1.49,
      roofZ: -0.26,
      roofW: 1.24,
      trunkY: 1.0,
      trunkZ: -1.96,
      width: 1.62,
      sideX: 0.79,
      beltY: 0.985,
    });
  }

  mergeStaticGroupMeshes(doorPivot, { disposeSourceGeometries: true });
  mergeStaticGroupMeshes(bodyGroup, {
    exclude: [doorPivot, driver.group],
    disposeSourceGeometries: true,
  });

  return {
    group,
    bodyGroup,
    wheels,
    doorPivot,
    driverGroup: driver.group,
    length: 4.45,
    width: 1.84,
  };
}
