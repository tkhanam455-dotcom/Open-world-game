import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { mergeStaticGroupMeshes } from './meshOptimizer';
import type { CharacterRig, CharacterStyle, VehicleModel } from './models';
import {
  VehicleCustomization,
  VehicleHeadlightStyle,
  VehicleWheelStyle,
} from './types';
import {
  HEADLIGHT_STYLE_LABELS,
  INTERIOR_COLOR_LABELS,
} from './vehicleCatalog';

export function makeExtrudedBodySide(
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

const paintMatCache = new Map<string, THREE.MeshPhysicalMaterial>();
export function createAutomotivePaintMat(
  hexColor: string | number,
  isMatte = false,
): THREE.MeshPhysicalMaterial {
  const key = `${typeof hexColor === 'number' ? hexColor.toString(16) : hexColor.toLowerCase()}_${isMatte ? 1 : 0}`;
  const cached = paintMatCache.get(key);
  if (cached) return cached;
  const mat = new THREE.MeshPhysicalMaterial({
    color: hexColor,
    roughness: isMatte ? 0.44 : 0.14,
    metalness: isMatte ? 0.18 : 0.56,
    clearcoat: isMatte ? 0.22 : 1.0,
    clearcoatRoughness: isMatte ? 0.36 : 0.04,
    ior: 1.52,
    reflectivity: 0.98,
    iridescence: isMatte ? 0.0 : 0.08,
    iridescenceIOR: 1.38,
    envMapIntensity: isMatte ? 1.15 : 1.95,
  });
  mat.userData.sharedAsset = true;
  paintMatCache.set(key, mat);
  return mat;
}

const beamMatCache = new Map<string, THREE.MeshStandardMaterial>();
export function createHeadlightBeamMat(style: VehicleHeadlightStyle = 'halogen'): THREE.MeshStandardMaterial {
  const cached = beamMatCache.get(style);
  if (cached) return cached;
  const cfg = HEADLIGHT_STYLE_LABELS[style] ?? HEADLIGHT_STYLE_LABELS.halogen;
  const mat = new THREE.MeshStandardMaterial({
    color: cfg.color,
    emissive: cfg.emissive,
    emissiveIntensity: style === 'hid' || style === 'xenon' ? 0.72 : 0.45,
    roughness: 0.12,
    metalness: 0.18,
  });
  mat.userData.sharedAsset = true;
  beamMatCache.set(style, mat);
  return mat;
}

const plateTextureCache = new Map<string, THREE.CanvasTexture>();

export function createCustomPlateTexture(rawText: string, greenBg = false): THREE.CanvasTexture {
  const normalized = (rawText || 'DHAKA-21').toUpperCase().slice(0, 16);
  const cacheKey = `${greenBg ? 'G' : 'W'}:${normalized}`;
  const existing = plateTextureCache.get(cacheKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = greenBg ? '#15803d' : '#f8fafc';
  ctx.fillRect(0, 0, 256, 112);

  ctx.strokeStyle = greenBg ? '#fde047' : '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 102);

  ctx.fillStyle = greenBg ? '#ffffff' : '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const parts = normalized.split(' ');
  if (parts.length >= 2 && normalized.length > 9) {
    const mid = Math.ceil(parts.length / 2);
    const line1 = parts.slice(0, mid).join(' ');
    const line2 = parts.slice(mid).join(' ');
    ctx.font = 'bold 28px "Inter", "Segoe UI", sans-serif';
    ctx.fillText(line1, 128, 38);
    ctx.font = 'bold 30px "Inter", "Segoe UI", sans-serif';
    ctx.fillText(line2, 128, 76);
  } else {
    ctx.font = 'bold 34px "Inter", "Segoe UI", sans-serif';
    ctx.fillText(normalized, 128, 56);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 16;
  plateTextureCache.set(cacheKey, tex);
  return tex;
}

const sharedCaliperRedMat = new THREE.MeshStandardMaterial({
  color: 0xdc2626,
  roughness: 0.28,
  metalness: 0.45,
});
const sharedBrakeRotorMat = new THREE.MeshStandardMaterial({
  color: 0x64748b,
  roughness: 0.36,
  metalness: 0.86,
});
const sharedAlloySilverMat = new THREE.MeshStandardMaterial({
  color: 0xe2e8f0,
  roughness: 0.16,
  metalness: 0.9,
  envMapIntensity: 1.6,
});
const sharedAlloyDarkMat = new THREE.MeshStandardMaterial({
  color: 0x27272a,
  roughness: 0.26,
  metalness: 0.78,
  envMapIntensity: 1.3,
});
const sharedGlossBlackMat = new THREE.MeshPhysicalMaterial({
  color: 0x111318,
  roughness: 0.14,
  metalness: 0.22,
  clearcoat: 0.9,
});
const sharedMatteBlackMat = new THREE.MeshStandardMaterial({
  color: 0x1c1e22,
  roughness: 0.85,
  metalness: 0.08,
});
const sharedAmberMat = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  emissive: 0xd97706,
  emissiveIntensity: 0.28,
  roughness: 0.2,
});
const sharedSmokedVisorMat = new THREE.MeshPhysicalMaterial({
  color: 0x090b10,
  roughness: 0.08,
  metalness: 0.1,
  transparent: true,
  opacity: 0.68,
  clearcoat: 1.0,
});
for (const sm of [
  sharedCaliperRedMat,
  sharedBrakeRotorMat,
  sharedAlloySilverMat,
  sharedAlloyDarkMat,
  sharedMatteBlackMat,
  sharedSmokedVisorMat,
]) {
  sm.userData.sharedAsset = true;
}

interface WheelTemplatePart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  castShadow: boolean;
}
const wheelTemplateCache = new Map<string, WheelTemplatePart[]>();

export function makeCustomWheel(
  mats: MaterialLibrary,
  radius: number,
  width: number,
  wheelStyle: VehicleWheelStyle = 'stock',
  isMotorcycle = false,
): THREE.Group {
  const key = `${mats.rubberTire.uuid}|${radius.toFixed(3)}|${width.toFixed(3)}|${wheelStyle}|${isMotorcycle ? 1 : 0}`;
  const cachedParts = wheelTemplateCache.get(key);
  if (cachedParts) {
    const wheel = new THREE.Group();
    for (const part of cachedParts) {
      const m = new THREE.Mesh(part.geometry, part.material);
      m.castShadow = part.castShadow;
      wheel.add(m);
    }
    return wheel;
  }

  const wheel = new THREE.Group();

  // Tire tread carcass + rounded shoulder
  const tireTread = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width * 0.84, 24),
    mats.rubberTire,
  );
  tireTread.rotation.z = Math.PI / 2;
  tireTread.castShadow = true;
  wheel.add(tireTread);

  const shoulder = new THREE.Mesh(
    new THREE.TorusGeometry(radius - Math.min(0.055, radius * 0.16), Math.min(0.055, width * 0.28), 10, 24),
    mats.rubberTire,
  );
  shoulder.rotation.y = Math.PI / 2;
  wheel.add(shoulder);

  // Subtle radial tire tread blocks for silhouette realism
  const treadCount = isMotorcycle ? 12 : 10;
  for (let t = 0; t < treadCount; t++) {
    const a = (t / treadCount) * Math.PI * 2;
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.72, 0.012, radius * 0.12),
      sharedMatteBlackMat,
    );
    rib.position.set(0, Math.cos(a) * (radius - 0.002), Math.sin(a) * (radius - 0.002));
    rib.rotation.x = -a;
    wheel.add(rib);
  }

  // Brake Disc Rotor + Brake Caliper (visible inside alloy spokes!)
  const discR = radius * (isMotorcycle ? 0.52 : 0.48);
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(discR, discR, 0.024, 18),
    sharedBrakeRotorMat,
  );
  rotor.rotation.z = Math.PI / 2;
  wheel.add(rotor);

  if (wheelStyle !== 'wire') {
    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, discR * 0.56, discR * 0.34),
      wheelStyle === 'sport5' || wheelStyle === 'deepdish' || isMotorcycle
        ? sharedCaliperRedMat
        : sharedAlloyDarkMat,
    );
    caliper.position.set(isMotorcycle ? width * 0.22 : 0, discR * 0.62, discR * 0.45);
    caliper.rotation.x = 0.55;
    wheel.add(caliper);
  }

  const rimR = radius * (isMotorcycle ? 0.68 : 0.63);
  const rimMat =
    wheelStyle === 'deepdish'
      ? sharedAlloyDarkMat
      : wheelStyle === 'wire'
        ? mats.chromeMetal
        : sharedAlloySilverMat;

  // Outer machined rim barrel
  const rimBarrel = new THREE.Mesh(
    new THREE.TorusGeometry(rimR, 0.016, 8, 24),
    wheelStyle === 'deepdish' ? sharedAlloySilverMat : rimMat,
  );
  rimBarrel.rotation.y = Math.PI / 2;
  wheel.add(rimBarrel);

  if (!isMotorcycle) {
    const innerBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, width * 0.66, 18, 1, true),
      sharedMatteBlackMat,
    );
    innerBarrel.rotation.z = Math.PI / 2;
    wheel.add(innerBarrel);
  }

  if (wheelStyle === 'wire') {
    const spokeCount = 12;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const wireSpoke = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, rimR * 1.92, 5),
        mats.chromeMetal,
      );
      wireSpoke.rotation.x = a;
      wireSpoke.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.06;
      wheel.add(wireSpoke);
    }
  } else if (wheelStyle === 'luxury10') {
    for (let i = 0; i < 5; i++) {
      const base = (i / 5) * Math.PI * 2;
      for (const off of [-0.17, 0.17]) {
        const a = base + off;
        const sp = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, rimR * 0.82, 0.022),
          sharedAlloySilverMat,
        );
        sp.position.set(0, Math.cos(a) * (rimR * 0.54), Math.sin(a) * (rimR * 0.54));
        sp.rotation.x = -a;
        wheel.add(sp);
      }
    }
  } else if (wheelStyle === 'sport5') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, rimR * 0.84, 0.032),
        sharedAlloyDarkMat,
      );
      sp.position.set(0, Math.cos(a) * (rimR * 0.54), Math.sin(a) * (rimR * 0.54));
      sp.rotation.x = -a;
      wheel.add(sp);
    }
  } else if (wheelStyle === 'deepdish') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, rimR * 0.82, 0.028),
        sharedAlloyDarkMat,
      );
      sp.position.set(0, Math.cos(a) * (rimR * 0.52), Math.sin(a) * (rimR * 0.52));
      sp.rotation.x = -a;
      wheel.add(sp);
    }
  } else {
    // Stock 5-spoke split/clean alloy
    const count = isMotorcycle ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const sp = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, rimR * 0.84, 0.026),
        isMotorcycle ? sharedAlloyDarkMat : sharedAlloySilverMat,
      );
      sp.position.set(0, Math.cos(a) * (rimR * 0.54), Math.sin(a) * (rimR * 0.54));
      sp.rotation.x = -a;
      wheel.add(sp);
    }
  }

  // Center Hub + Lug Cap
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.17, radius * 0.19, width * 0.9, 14),
    rimMat,
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  mergeStaticGroupMeshes(wheel, { disposeSourceGeometries: true });
  const parts: WheelTemplatePart[] = [];
  for (const child of wheel.children) {
    if (child instanceof THREE.Mesh) {
      child.geometry.userData.sharedAsset = true;
      parts.push({
        geometry: child.geometry,
        material: child.material as THREE.Material,
        castShadow: child.castShadow,
      });
    }
  }
  wheelTemplateCache.set(key, parts);

  return wheel;
}

export function attachCarAccessories(
  bodyGroup: THREE.Group,
  bodyMat: THREE.Material,
  custom: VehicleCustomization | undefined,
  dims: {
    roofY: number;
    roofZ: number;
    roofW: number;
    trunkY: number;
    trunkZ: number;
    width: number;
    sideX: number;
    beltY: number;
  },
): void {
  if (!custom || custom.accessory === 'none') return;

  if (custom.accessory === 'spoiler') {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(dims.width * 0.86, 0.036, 0.22),
      bodyMat,
    );
    wing.position.set(0, dims.trunkY + 0.14, dims.trunkZ + 0.04);
    wing.rotation.x = 0.08;
    wing.castShadow = true;
    bodyGroup.add(wing);

    for (const sx of [-dims.width * 0.28, dims.width * 0.28]) {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.13, 0.12),
        sharedGlossBlackMat,
      );
      strut.position.set(sx, dims.trunkY + 0.07, dims.trunkZ + 0.04);
      bodyGroup.add(strut);
    }
    for (const sx of [-dims.width * 0.43, dims.width * 0.43]) {
      const endPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.09, 0.26),
        sharedGlossBlackMat,
      );
      endPlate.position.set(sx, dims.trunkY + 0.14, dims.trunkZ + 0.04);
      bodyGroup.add(endPlate);
    }
  } else if (custom.accessory === 'roofrack') {
    for (const sx of [-dims.roofW * 0.42, dims.roofW * 0.42]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.055, 1.32),
        sharedAlloySilverMat,
      );
      rail.position.set(sx, dims.roofY + 0.04, dims.roofZ);
      bodyGroup.add(rail);
    }
    for (const rz of [-0.46, 0, 0.46]) {
      const cross = new THREE.Mesh(
        new THREE.BoxGeometry(dims.roofW * 0.88, 0.03, 0.06),
        sharedMatteBlackMat,
      );
      cross.position.set(0, dims.roofY + 0.06, dims.roofZ + rz);
      bodyGroup.add(cross);
    }
  } else if (custom.accessory === 'visors') {
    for (const sx of [-1, 1]) {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.055, 1.62),
        sharedSmokedVisorMat,
      );
      visor.position.set(sx * dims.sideX, dims.beltY + 0.42, -0.15);
      visor.rotation.z = sx * -0.35;
      bodyGroup.add(visor);
    }
  }
}

export function attachBikeCrashGuard(
  bodyGroup: THREE.Group,
  guardY: number,
  guardZ: number,
  chromeMat: THREE.Material,
): void {
  for (const sx of [-1, 1]) {
    const bar = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.016, 6, 14),
      chromeMat,
    );
    bar.rotation.y = Math.PI / 2 + sx * 0.25;
    bar.position.set(sx * 0.22, guardY, guardZ);
    bodyGroup.add(bar);
  }
  const bridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.36, 8),
    chromeMat,
  );
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, guardY, guardZ + 0.06);
  bodyGroup.add(bridge);
}

/**
 * Adds multi-spoke steering hub/spokes, center gear shifter + handbrake + cupholders,
 * interior rearview mirror, and twin overhead sun visors.
 */
export function attachCarInteriorDetails(
  bodyGroup: THREE.Group,
  opts: {
    steeringPos: [number, number, number];
    consolePos: [number, number, number];
    mirrorPos: [number, number, number];
    chromeMat: THREE.Material;
    seatMat?: THREE.Material;
    rearBenchPos?: [number, number, number];
  },
): void {
  const [sx, sy, sz] = opts.steeringPos;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.045, 12), sharedMatteBlackMat);
  hub.rotation.x = Math.PI / 2 - 0.45;
  hub.position.set(sx, sy, sz);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.048, 10), opts.chromeMat);
  badge.rotation.x = Math.PI / 2 - 0.45;
  badge.position.set(sx, sy, sz);
  bodyGroup.add(hub, badge);

  // 3 steering wheel spokes
  for (const ang of [0, -2.15, 2.15]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.115, 0.018), sharedGlossBlackMat);
    spoke.position.set(sx + Math.sin(ang) * 0.068, sy - Math.cos(ang) * 0.055, sz);
    spoke.rotation.z = ang;
    spoke.rotation.x = 0.45;
    bodyGroup.add(spoke);
  }

  // Center gear console + boot + shifter stalk + handbrake lever + cupholders
  const [cx, cy, cz] = opts.consolePos;
  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.86), sharedMatteBlackMat);
  consoleBase.position.set(cx, cy, cz);
  const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.048, 0.09, 8), sharedGlossBlackMat);
  boot.position.set(cx, cy + 0.14, cz + 0.16);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), opts.chromeMat);
  knob.position.set(cx, cy + 0.2, cz + 0.16);
  const handbrake = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.18), sharedMatteBlackMat);
  handbrake.position.set(cx + 0.055, cy + 0.13, cz - 0.08);
  handbrake.rotation.x = 0.22;
  bodyGroup.add(consoleBase, boot, knob, handbrake);

  // Interior rearview mirror & sun visors
  const [mx, my, mz] = opts.mirrorPos;
  const irvm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.048, 0.026), sharedGlossBlackMat);
  irvm.position.set(mx, my, mz);
  bodyGroup.add(irvm);
  for (const vx of [-0.34, 0.34]) {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.12), sharedMatteBlackMat);
    visor.position.set(vx, my + 0.05, mz - 0.02);
    visor.rotation.x = 0.25;
    bodyGroup.add(visor);
  }

  if (opts.seatMat && opts.rearBenchPos) {
    const [rx, ry, rz] = opts.rearBenchPos;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.34, 0.46), opts.seatMat);
    bench.position.set(rx, ry, rz);
    bodyGroup.add(bench);
    for (const hx of [-0.4, 0, 0.4]) {
      const hr = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.13, 0.07), opts.seatMat);
      hr.position.set(rx + hx, ry + 0.36, rz - 0.18);
      bodyGroup.add(hr);
    }
  }
}

/**
 * Adds crisp EPDM black rubber perimeter seals around front/rear windshields
 * and recessed vertical door panel shutline seams along body sides.
 */
export function attachWindowSealsAndShutlines(
  bodyGroup: THREE.Group,
  opts: {
    frontWsPos: [number, number, number];
    frontWsRotX: number;
    rearWsPos: [number, number, number];
    rearWsRotX: number;
    wsWidth: number;
    sideX: number;
    shutZPositions: number[];
    shutY: number;
    shutH: number;
  },
): void {
  const [fx, fy, fz] = opts.frontWsPos;
  const fTopSeal = new THREE.Mesh(new THREE.BoxGeometry(opts.wsWidth + 0.04, 0.026, 0.042), sharedMatteBlackMat);
  fTopSeal.position.set(fx, fy + Math.cos(opts.frontWsRotX) * 0.30, fz + Math.sin(opts.frontWsRotX) * 0.30);
  fTopSeal.rotation.x = opts.frontWsRotX;
  const fBotCowl = new THREE.Mesh(new THREE.BoxGeometry(opts.wsWidth + 0.06, 0.04, 0.09), sharedMatteBlackMat);
  fBotCowl.position.set(fx, fy - Math.cos(opts.frontWsRotX) * 0.29, fz - Math.sin(opts.frontWsRotX) * 0.29);
  bodyGroup.add(fTopSeal, fBotCowl);

  const [rx, ry, rz] = opts.rearWsPos;
  const rSeal = new THREE.Mesh(new THREE.BoxGeometry(opts.wsWidth + 0.04, 0.024, 0.042), sharedMatteBlackMat);
  rSeal.position.set(rx, ry + Math.cos(opts.rearWsRotX) * 0.31, rz + Math.sin(opts.rearWsRotX) * 0.31);
  rSeal.rotation.x = opts.rearWsRotX;
  bodyGroup.add(rSeal);

  for (const side of [-1, 1]) {
    for (const sz of opts.shutZPositions) {
      if (side > 0 && sz > 0.1) continue; // right front door uses articulated pivot
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, opts.shutH, 0.016), sharedMatteBlackMat);
      seam.position.set(side * opts.sideX, opts.shutY, sz);
      bodyGroup.add(seam);
    }
  }
}

/**
 * Adds realistic inner door panel trim card, armrest pad & chrome latch handle on doorPivot.
 */
export function attachInnerDoorCard(
  doorPivot: THREE.Group,
  length: number,
  height: number,
  chromeMat: THREE.Material,
): void {
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.025, height * 0.82, length * 0.88), sharedMatteBlackMat);
  card.position.set(-0.042, height * 0.56, -length * 0.48);
  const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.045, length * 0.42), sharedGlossBlackMat);
  armrest.position.set(-0.06, height * 0.58, -length * 0.46);
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, 0.09), chromeMat);
  latch.position.set(-0.056, height * 0.72, -length * 0.65);
  doorPivot.add(card, armrest, latch);
}

// ==================== BESPOKE TOYOTA ALLION (NZT260) ====================
function createAllionGrilleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 256, 128);
  // Signature 3 horizontal chrome bars
  for (const y of [30, 62, 94]) {
    const g = ctx.createLinearGradient(0, y - 6, 0, y + 6);
    g.addColorStop(0, '#94a3b8');
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(1, '#475569');
    ctx.fillStyle = g;
    ctx.fillRect(10, y - 6, 236, 12);
  }
  // Vertical subtle honeycomb mesh
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  for (let x = 20; x < 245; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x, 120);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 16;
  return tex;
}

function createAllionTaillightTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 256, 128);
  // Upper LED crimson jewel bar
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(8, 12, 240, 44);
  // Crisp white/silver reverse + amber indicator window in lower inner band
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(18, 66, 130, 40);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(156, 66, 86, 40);
  // Outer bevel trim
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, 252, 124);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 16;
  return tex;
}

let allionGrilleMatCached: THREE.MeshStandardMaterial | null = null;
let allionTailMatCached: THREE.MeshStandardMaterial | null = null;

export function buildToyotaAllionModel(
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
  const DEFAULT_ALLION_PAINTS = ['#1e3a5f', '#cbd5e1', '#1e293b', '#7f1d1d'];
  const paintHex = custom?.paintColor ?? DEFAULT_ALLION_PAINTS[variant % DEFAULT_ALLION_PAINTS.length];
  const bodyMat = createAutomotivePaintMat(paintHex);
  const wheelStyle = custom?.wheelStyle ?? 'luxury10';
  const hlMat = createHeadlightBeamMat(custom?.headlightStyle ?? 'hid');
  const interiorHex =
    INTERIOR_COLOR_LABELS[custom?.interiorColor ?? 'charcoal'].hex;
  const seatMat = new THREE.MeshStandardMaterial({ color: interiorHex, roughness: 0.82 });
  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.04,
    metalness: 0.08,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    clearcoat: 1.0,
  });
  const privacyGlass = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.04,
    metalness: 0.14,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    clearcoat: 1.0,
  });

  if (!allionGrilleMatCached) {
    allionGrilleMatCached = new THREE.MeshStandardMaterial({
      map: createAllionGrilleTexture(),
      roughness: 0.25,
      metalness: 0.65,
    });
  }
  if (!allionTailMatCached) {
    allionTailMatCached = new THREE.MeshStandardMaterial({
      map: createAllionTaillightTexture(),
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
      roughness: 0.18,
    });
  }

  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const wheels: THREE.Object3D[] = [];

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 4.76), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  // 4x Custom Alloy Wheels with tread, discs, calipers
  const wheelCoords: [number, number][] = [
    [-0.81, 1.32],
    [0.81, 1.32],
    [-0.81, -1.28],
    [0.81, -1.28],
  ];
  for (const [wx, wz] of wheelCoords) {
    const w = makeCustomWheel(mats, 0.31, 0.185, wheelStyle, false);
    w.position.set(wx, 0.31, wz);
    wheels.push(w);
    group.add(w);
  }

  // Chassis floor & recessed wheel-well liners
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 4.16), sharedMatteBlackMat);
  floorPan.position.set(0, 0.27, 0.02);
  bodyGroup.add(floorPan);

  for (const [wx, wz] of wheelCoords) {
    const sx = Math.sign(wx);
    const archDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.37, 0.24, 18, 1, false, 0, Math.PI),
      sharedMatteBlackMat,
    );
    archDrum.rotation.z = Math.PI / 2;
    archDrum.position.set(wx - sx * 0.04, 0.31, wz);
    bodyGroup.add(archDrum);
  }

  const addWheelArchPts = (pts: [number, number][], cz: number, r: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      pts.push([cz - Math.cos(a) * r, 0.32 + Math.sin(a) * r]);
    }
  };

  // Sculpted Front Clip & Sloped Hood
  const frontPts: [number, number][] = [[0.86, 0.32]];
  addWheelArchPts(frontPts, 1.32, 0.38);
  frontPts.push([2.15, 0.32], [2.21, 0.58], [2.11, 0.76], [1.62, 0.90], [0.86, 0.97]);
  const frontClip = new THREE.Mesh(makeExtrudedBodySide(frontPts, 1.54, 0.04), bodyMat);
  frontClip.castShadow = true;
  frontClip.receiveShadow = true;
  bodyGroup.add(frontClip);

  // Hood Character Creases
  const hoodCrease = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 1.06), bodyMat);
  hoodCrease.position.set(0, 0.88, 1.48);
  hoodCrease.rotation.x = 0.14;
  bodyGroup.add(hoodCrease);

  // Rocker sills & side door panels
  const lowerSill = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.16, 1.82), bodyMat);
  lowerSill.position.set(0, 0.38, -0.02);
  lowerSill.castShadow = true;
  bodyGroup.add(lowerSill);

  const leftDoors = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.55, 1.86), bodyMat);
  leftDoors.position.set(-0.79, 0.69, -0.03);
  leftDoors.castShadow = true;
  bodyGroup.add(leftDoors);

  const rightRearDoor = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.55, 0.84), bodyMat);
  rightRearDoor.position.set(0.79, 0.69, -0.58);
  rightRearDoor.castShadow = true;
  bodyGroup.add(rightRearDoor);

  // Sculpted Rear Quarter & Trunk with wheel arch cutouts
  const rearPts: [number, number][] = [[-2.14, 0.32]];
  addWheelArchPts(rearPts, -1.28, 0.38);
  rearPts.push([-0.90, 0.32], [-0.90, 0.98], [-1.58, 0.99], [-2.10, 0.94], [-2.16, 0.60]);
  const rearClip = new THREE.Mesh(makeExtrudedBodySide(rearPts, 1.54, 0.04), bodyMat);
  rearClip.castShadow = true;
  rearClip.receiveShadow = true;
  bodyGroup.add(rearClip);

  // Fender Flare Rings
  for (const sx of [-0.79, 0.79]) {
    for (const wz of [1.32, -1.28]) {
      const archRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.385, 0.04, 8, 18, Math.PI),
        bodyMat,
      );
      archRing.rotation.y = Math.PI / 2;
      archRing.position.set(sx, 0.33, wz);
      bodyGroup.add(archRing);
    }
  }

  // Front Bumper Chin + Lower Air Intake + Fog Lamps
  const lowerDam = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 0.06), sharedMatteBlackMat);
  lowerDam.position.set(0, 0.41, 2.20);
  bodyGroup.add(lowerDam);

  for (const sx of [-1, 1]) {
    const fogPod = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.06), sharedMatteBlackMat);
    fogPod.position.set(sx * 0.62, 0.42, 2.18);
    fogPod.rotation.y = sx * -0.14;
    bodyGroup.add(fogPod);

    const fogLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.035, 12), hlMat);
    fogLamp.rotation.x = Math.PI / 2;
    fogLamp.position.set(sx * 0.65, 0.42, 2.205);
    bodyGroup.add(fogLamp);

    const fogTrim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, 6, 14), mats.chromeMetal);
    fogTrim.position.set(sx * 0.65, 0.42, 2.218);
    bodyGroup.add(fogTrim);
  }

  // Signature Allion Horizontal 3-Bar Chrome Grille + Oval Crest
  const grilleFace = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.04), allionGrilleMatCached);
  grilleFace.position.set(0, 0.66, 2.225);
  grilleFace.rotation.x = -0.06;
  bodyGroup.add(grilleFace);

  const grilleFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.025, 0.05), mats.chromeMetal);
  grilleFrameTop.position.set(0, 0.785, 2.22);
  bodyGroup.add(grilleFrameTop);

  const grilleFrameBot = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.024, 0.05), mats.chromeMetal);
  grilleFrameBot.position.set(0, 0.535, 2.235);
  bodyGroup.add(grilleFrameBot);

  const frontEmblem = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.011, 8, 18), mats.chromeMetal);
  frontEmblem.scale.set(1.25, 0.88, 1);
  frontEmblem.position.set(0, 0.67, 2.25);
  bodyGroup.add(frontEmblem);

  // Swept-back Sharp Projector Headlights + Amber Signal Corners
  for (const sx of [-1, 1]) {
    const hlGrp = new THREE.Group();
    hlGrp.position.set(sx * 0.60, 0.73, 2.13);
    hlGrp.rotation.y = sx * 0.34;
    hlGrp.rotation.x = -0.06;
    bodyGroup.add(hlGrp);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.145, 0.075), sharedGlossBlackMat);
    hlGrp.add(housing);

    const lowBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 14), hlMat);
    lowBeam.rotation.x = Math.PI / 2;
    lowBeam.position.set(sx * -0.06, 0.0, 0.032);
    hlGrp.add(lowBeam);

    const highBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 12), hlMat);
    highBeam.rotation.x = Math.PI / 2;
    highBeam.position.set(sx * 0.04, 0.005, 0.032);
    hlGrp.add(highBeam);

    const cornerAmber = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.04), sharedAmberMat);
    cornerAmber.position.set(sx * 0.145, -0.01, 0.028);
    hlGrp.add(cornerAmber);

    const lensGlass = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.155, 0.09), clearGlass);
    lensGlass.position.z = 0.008;
    hlGrp.add(lensGlass);
  }

  // Front & Rear Custom Plates
  const plateTex = createCustomPlateTexture(custom?.plateText ?? 'DHAKA METRO GA 21', false);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.38 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.022), plateMat);
  frontPlate.position.set(0, 0.45, 2.245);
  bodyGroup.add(frontPlate);

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.165, 0.02), plateMat);
  rearPlate.position.set(0, 0.70, -2.20);
  bodyGroup.add(rearPlate);

  // Rear End: Full-Width Chrome Trunk Garnish + Toyota Emblem + Wide Allion Taillights + Exhaust
  const trunkGarnish = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.034, 0.034), mats.chromeMetal);
  trunkGarnish.position.set(0, 0.805, -2.198);
  bodyGroup.add(trunkGarnish);

  const rearEmblem = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 8, 16), mats.chromeMetal);
  rearEmblem.scale.set(1.25, 0.88, 1);
  rearEmblem.position.set(0, 0.89, -2.198);
  bodyGroup.add(rearEmblem);

  for (const sx of [-1, 1]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.05), allionTailMatCached);
    tl.position.set(sx * 0.56, 0.785, -2.185);
    tl.rotation.y = sx * -0.07;
    bodyGroup.add(tl);

    const tlSide = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.145, 0.22), allionTailMatCached);
    tlSide.position.set(sx * 0.805, 0.79, -2.06);
    bodyGroup.add(tlSide);
  }

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.24, 12), mats.chromeMetal);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(-0.54, 0.265, -2.13);
  bodyGroup.add(exhaust);

  // Upper Cabin, Roof, Pillars, Windows, Wipers, Mirrors
  const roofArchGeo = makeExtrudedBodySide(
    [
      [-0.98, 1.42],
      [-0.44, 1.48],
      [0.14, 1.48],
      [0.44, 1.43],
      [0.44, 1.39],
      [-0.98, 1.38],
    ],
    1.38,
    0.035,
  );
  const roofArch = new THREE.Mesh(roofArchGeo, bodyMat);
  roofArch.castShadow = true;
  bodyGroup.add(roofArch);

  const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), bodyMat);
  antenna.rotation.x = -Math.PI / 3;
  antenna.scale.set(0.65, 1, 1.4);
  antenna.position.set(0, 1.48, -0.84);
  bodyGroup.add(antenna);

  for (const sx of [-0.73, 0.73]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.62, 0.075), bodyMat);
    aPillar.position.set(sx, 1.19, 0.65);
    aPillar.rotation.x = -0.76;
    aPillar.rotation.z = sx > 0 ? 0.14 : -0.14;
    bodyGroup.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.48, 0.105), sharedGlossBlackMat);
    bPillar.position.set(sx * 1.03, 1.195, -0.22);
    bPillar.rotation.z = sx > 0 ? 0.12 : -0.12;
    bodyGroup.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.67, 0.12), bodyMat);
    cPillar.position.set(sx, 1.195, -1.24);
    cPillar.rotation.x = 0.90;
    cPillar.rotation.z = sx > 0 ? 0.14 : -0.14;
    bodyGroup.add(cPillar);

    const beltChrome = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.022, 2.24), mats.chromeMetal);
    beltChrome.position.set(sx * 1.08, 0.985, -0.32);
    bodyGroup.add(beltChrome);
  }

  // Side & Front/Rear Windows (trapezoidal solid panes aligned flush with A/B/C pillars)
  const frontSideWinGeo = makeExtrudedBodySide(
    [
      [-0.19, -0.205],
      [0.80, -0.205],
      [0.43, 0.205],
      [-0.19, 0.205],
    ],
    0.024,
    0.004,
  );
  const leftFrontWin = new THREE.Mesh(frontSideWinGeo, clearGlass);
  leftFrontWin.position.set(-0.76, 1.195, 0);
  leftFrontWin.rotation.z = -0.14;
  bodyGroup.add(leftFrontWin);

  const rearWinGeo = makeExtrudedBodySide(
    [
      [-1.44, -0.205],
      [-0.25, -0.205],
      [-0.25, 0.205],
      [-0.98, 0.205],
    ],
    0.024,
    0.004,
  );
  const leftRearWin = new THREE.Mesh(rearWinGeo, privacyGlass);
  leftRearWin.position.set(-0.76, 1.195, 0);
  leftRearWin.rotation.z = -0.14;
  bodyGroup.add(leftRearWin);

  const rightRearWin = new THREE.Mesh(rearWinGeo, privacyGlass);
  rightRearWin.position.set(0.76, 1.195, 0);
  rightRearWin.rotation.z = 0.14;
  bodyGroup.add(rightRearWin);

  const frontWs = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.61, 0.032), clearGlass);
  frontWs.position.set(0, 1.19, 0.65);
  frontWs.rotation.x = -0.76;
  bodyGroup.add(frontWs);

  const rearWs = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.66, 0.034), privacyGlass);
  rearWs.position.set(0, 1.195, -1.24);
  rearWs.rotation.x = 0.90;
  bodyGroup.add(rearWs);

  // Windshield Wipers, Window Seals & Door Shutlines
  for (const wx of [-0.24, 0.24]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.018, 0.022), sharedMatteBlackMat);
    wiper.position.set(wx, 0.99, 0.89);
    wiper.rotation.y = 0.08;
    bodyGroup.add(wiper);
  }
  attachWindowSealsAndShutlines(bodyGroup, {
    frontWsPos: [0, 1.19, 0.65],
    frontWsRotX: -0.76,
    rearWsPos: [0, 1.195, -1.24],
    rearWsRotX: 0.90,
    wsWidth: 1.34,
    sideX: 0.84,
    shutZPositions: [0.64, -0.18, -0.96],
    shutY: 0.68,
    shutH: 0.54,
  });

  // Side Handles & Wing Mirrors
  for (const [hx, hz] of [[-0.855, 0.02], [-0.855, -0.74], [0.855, -0.74]]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.038, 0.165), mats.chromeMetal);
    h.position.set(hx, 0.87, hz);
    bodyGroup.add(h);
  }

  for (const sx of [-1, 1]) {
    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.095, 0.085), bodyMat);
    mirrorCap.position.set(sx * 0.89, 1.03, 0.56);
    mirrorCap.rotation.y = sx * -0.18;
    bodyGroup.add(mirrorCap);

    const signal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.014, 0.016), sharedAmberMat);
    signal.position.set(sx * 0.90, 1.03, 0.605);
    bodyGroup.add(signal);
  }

  // Interior Cabin: Dashboard, Infotainment, Tachometer, Multi-Spoke Steering, Shifter, Seats
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.24, 0.38), sharedMatteBlackMat);
  dash.position.set(0, 0.86, 0.72);
  bodyGroup.add(dash);

  const gaugeCluster = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.11, 0.04),
    createHeadlightBeamMat('hid'),
  );
  gaugeCluster.position.set(0.35, 0.96, 0.54);
  bodyGroup.add(gaugeCluster);

  const centerNav = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.13, 0.03),
    createHeadlightBeamMat('xenon'),
  );
  centerNav.position.set(0, 0.88, 0.52);
  bodyGroup.add(centerNav);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 18), sharedMatteBlackMat);
  steeringWheel.rotation.x = 0.45;
  steeringWheel.position.set(0.35, 0.98, 0.48);
  bodyGroup.add(steeringWheel);

  for (const sx of [-0.35, 0.35]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.44), seatMat);
    cushion.position.set(sx, 0.48, 0.06);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.46, 0.10), seatMat);
    backrest.position.set(sx, 0.72, -0.14);
    backrest.rotation.x = -0.14;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.16, 0.08), seatMat);
    headrest.position.set(sx, 1.03, -0.18);
    bodyGroup.add(cushion, backrest, headrest);
  }

  attachCarInteriorDetails(bodyGroup, {
    steeringPos: [0.35, 0.98, 0.48],
    consolePos: [0, 0.51, 0.22],
    mirrorPos: [0, 1.33, 0.42],
    chromeMat: mats.chromeMetal,
    seatMat,
    rearBenchPos: [0, 0.62, -0.78],
  });

  // Accessories
  attachCarAccessories(bodyGroup, bodyMat, custom, {
    roofY: 1.48,
    roofZ: -0.24,
    roofW: 1.24,
    trunkY: 0.99,
    trunkZ: -1.96,
    width: 1.62,
    sideX: 0.79,
    beltY: 0.98,
  });

  // Articulated Opening Driver Door (+X)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0.80, 0.34, 0.65);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.55, 0.96), bodyMat);
  doorPanel.position.set(0, 0.35, -0.48);
  doorPanel.castShadow = true;

  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.038, 0.165), mats.chromeMetal);
  doorHandle.position.set(0.055, 0.53, -0.63);

  const doorGlassGeo = makeExtrudedBodySide(
    [
      [-0.84, -0.205],
      [0.15, -0.205],
      [-0.22, 0.205],
      [-0.84, 0.205],
    ],
    0.024,
    0.004,
  );
  const doorGlass = new THREE.Mesh(doorGlassGeo, clearGlass);
  doorGlass.position.set(-0.04, 0.855, 0);
  doorGlass.rotation.z = 0.14;

  doorPivot.add(doorPanel, doorHandle, doorGlass);
  attachInnerDoorCard(doorPivot, 0.96, 0.55, mats.chromeMetal);
  bodyGroup.add(doorPivot);

  const driver = createCharacterFn(mats, { role: 'office_worker', variant });
  driver.group.position.set(0.35, 0.24, 0.05);
  driver.group.scale.setScalar(0.82);
  animateCharacterFn(driver, 0, true, true, 0, 1);
  bodyGroup.add(driver.group);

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
