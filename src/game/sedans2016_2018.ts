import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { mergeStaticGroupMeshes } from './meshOptimizer';
import type { CharacterRig, CharacterStyle, VehicleModel } from './models';
import { VehicleCustomization } from './types';
import { INTERIOR_COLOR_LABELS } from './vehicleCatalog';
import {
  attachCarAccessories,
  createAutomotivePaintMat,
  createCustomPlateTexture,
  createHeadlightBeamMat,
  makeCustomWheel,
  makeExtrudedBodySide,
} from './vehicleShared';

type CreateCharFn = (mats: MaterialLibrary, style: CharacterStyle) => CharacterRig;
type AnimateCharFn = (
  rig: CharacterRig,
  speed: number,
  isGrounded: boolean,
  isSitting: boolean,
  elapsed: number,
  dt: number,
) => void;

interface SedanSpec {
  id: 'corolla_axio_2018' | 'premio_2016';
  length: number;
  width: number;
  bodyW: number;
  wheelbaseHalf: number;
  wheelX: number;
  wheelR: number;
  wheelW: number;
  roofY: number;
  hoodZ: number;
  frontZ: number;
  rearZ: number;
  beltY: number;
  defaultPaint: string;
  defaultPlate: string;
  defaultInterior: number;
  spokeCount: number;
  badgeText: string;
}

const AXIO_2018_SPEC: SedanSpec = {
  id: 'corolla_axio_2018',
  length: 4.40,
  width: 1.78,
  bodyW: 1.56,
  wheelbaseHalf: 1.30,
  wheelX: 0.77,
  wheelR: 0.305,
  wheelW: 0.18,
  roofY: 1.44,
  hoodZ: 0.84,
  frontZ: 2.12,
  rearZ: -2.14,
  beltY: 0.94,
  defaultPaint: '#cbd5e1',
  defaultPlate: 'DHAKA METRO GA 37',
  defaultInterior: 0x1f242b,
  spokeCount: 10,
  badgeText: 'AXIO',
};

const PREMIO_2016_SPEC: SedanSpec = {
  id: 'premio_2016',
  length: 4.60,
  width: 1.82,
  bodyW: 1.60,
  wheelbaseHalf: 1.35,
  wheelX: 0.795,
  wheelR: 0.315,
  wheelW: 0.19,
  roofY: 1.465,
  hoodZ: 0.88,
  frontZ: 2.24,
  rearZ: -2.24,
  beltY: 0.955,
  defaultPaint: '#f4f4f1',
  defaultPlate: 'DHAKA METRO GA 42',
  defaultInterior: 0xd6c7b2,
  spokeCount: 10,
  badgeText: 'PREMIO',
};

// Shared cached non-dynamic PBR trim materials (memory-optimized for Android)
const sedanShared = {
  chrome: new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.11, metalness: 0.96, envMapIntensity: 1.7 }),
  brushedChrome: new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.4 }),
  glossBlack: new THREE.MeshPhysicalMaterial({ color: 0x0f1115, roughness: 0.13, metalness: 0.25, clearcoat: 0.95 }),
  matteBlack: new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.86, metalness: 0.08 }),
  grilleDark: new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.55, metalness: 0.3 }),
  darkGlass: new THREE.MeshPhysicalMaterial({
    color: 0x0f1722,
    roughness: 0.05,
    metalness: 0.12,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    clearcoat: 1.0,
    reflectivity: 0.95,
    envMapIntensity: 1.6,
  }),
  frontGlass: new THREE.MeshPhysicalMaterial({
    color: 0x152232,
    roughness: 0.04,
    metalness: 0.1,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    clearcoat: 1.0,
    reflectivity: 0.95,
    envMapIntensity: 1.65,
  }),
  clearLampLens: new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.06,
    metalness: 0.05,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    clearcoat: 1.0,
  }),
  tailCrystal: new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0xffffff,
    emissiveIntensity: 0.12,
    roughness: 0.15,
    metalness: 0.2,
  }),
  reflectorRed: new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.25,
    roughness: 0.22,
  }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92, metalness: 0.04 }),
  alloyBright: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92, envMapIntensity: 1.6 }),
  alloyDark: new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.28, metalness: 0.78 }),
  rotor: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.34, metalness: 0.88 }),
  caliper: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.6 }),
  woodTrim: new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.26, metalness: 0.12 }),
  dashDark: new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.78, metalness: 0.05 }),
};

const badgeMatCache = new Map<string, THREE.MeshStandardMaterial>();
function getBadgeMat(text: string): THREE.MeshStandardMaterial {
  const existing = badgeMatCache.get(text);
  if (existing) return existing;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 56;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.font = '800 34px "Inter", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeText(text, 128, 30);
  ctx.fillText(text, 128, 30);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.18,
    metalness: 0.88,
  });
  badgeMatCache.set(text, mat);
  return mat;
}

const emblemTexCache = { mat: null as THREE.MeshStandardMaterial | null };
function getOvalEmblemMat(): THREE.MeshStandardMaterial {
  if (emblemTexCache.mat) return emblemTexCache.mat;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 84;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 84);
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(64, 42, 54, 34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(64, 42, 16, 32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(64, 30, 46, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.14,
    metalness: 0.92,
  });
  emblemTexCache.mat = mat;
  return mat;
}

function addWheelArchPts(pts: [number, number][], cz: number, r: number, baseY: number, dir: 1 | -1): void {
  const steps = 9;
  for (let i = 0; i <= steps; i++) {
    const a = dir > 0 ? (i / steps) * Math.PI : Math.PI - (i / steps) * Math.PI;
    pts.push([cz - Math.cos(a) * r, baseY + Math.sin(a) * r]);
  }
}

function makeDetailedAlloyWheel(radius: number, width: number, isAxio: boolean): THREE.Group {
  const g = new THREE.Group();

  // Tire carcass with curved shoulder bevel
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), sedanShared.rubber);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);

  const sidewall = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.042, 0.042, 8, 24), sedanShared.rubber);
  sidewall.rotation.y = Math.PI / 2;
  sidewall.position.x = width * 0.42;
  const sidewallIn = sidewall.clone();
  sidewallIn.position.x = -width * 0.42;
  g.add(sidewall, sidewallIn);

  // Outer alloy barrel & rim flange
  const rimR = radius * 0.67;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, width * 0.86, 20), sedanShared.alloyDark);
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);

  const lip = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.017, 6, 24), sedanShared.alloyBright);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = width * 0.455;
  g.add(lip);

  // Ventilated disc brake rotor + caliper inside wheel
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.72, rimR * 0.72, 0.025, 18), sedanShared.rotor);
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = width * 0.14;
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.068), sedanShared.caliper);
  caliper.position.set(width * 0.19, rimR * 0.46, 0.06);
  g.add(rotor, caliper);

  // Spokes: 5-twin-spoke machined (2018 Axio) vs 10-spoke luxury multi-V (2016 Premio)
  const spokeMat = sedanShared.alloyBright;
  if (isAxio) {
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      for (const delta of [-0.11, 0.11]) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.022, rimR * 0.82, 0.024), spokeMat);
        const ang = baseAngle + delta;
        spoke.position.set(
          width * 0.44,
          Math.sin(ang) * rimR * 0.48,
          Math.cos(ang) * rimR * 0.48,
        );
        spoke.rotation.x = -ang + Math.PI / 2;
        g.add(spoke);
      }
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, rimR * 0.86, 0.02), spokeMat);
      spoke.position.set(
        width * 0.445,
        Math.sin(ang) * rimR * 0.48,
        Math.cos(ang) * rimR * 0.48,
      );
      spoke.rotation.x = -ang + Math.PI / 2;
      g.add(spoke);
    }
  }

  // Center hub cap + 5 lug nuts
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.032, 12), sedanShared.chrome);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = width * 0.455;
  g.add(hub);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.022, 6), sedanShared.chrome);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(width * 0.45, Math.sin(ang) * 0.088, Math.cos(ang) * 0.088);
    g.add(lug);
  }

  return g;
}

function buildRealisticSedan(
  spec: SedanSpec,
  mats: MaterialLibrary,
  variant: number,
  createCharacterFn: CreateCharFn,
  animateCharacterFn: AnimateCharFn,
  custom?: VehicleCustomization,
): VehicleModel {
  const isAxio = spec.id === 'corolla_axio_2018';
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  // Dynamic per-vehicle lighting materials (kept OUT of mesh merge so they respond to braking/turns/night)
  const paintHex = custom?.paintColor || spec.defaultPaint;
  const bodyMat = createAutomotivePaintMat(paintHex);
  const interiorHex =
    custom && custom.interiorColor
      ? INTERIOR_COLOR_LABELS[custom.interiorColor].hex
      : spec.defaultInterior;
  const seatMat = new THREE.MeshStandardMaterial({ color: interiorHex, roughness: 0.84 });

  const headlightMat =
    custom?.headlightStyle && custom.headlightStyle !== 'halogen'
      ? createHeadlightBeamMat(custom.headlightStyle).clone()
      : new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          emissive: isAxio ? 0xe0f2fe : 0xfff3cc,
          emissiveIntensity: 0.45,
          roughness: 0.1,
          metalness: 0.18,
        });
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.65,
    roughness: 0.12,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xdc2626,
    emissiveIntensity: 0.28,
    roughness: 0.16,
    metalness: 0.15,
  });
  const leftIndMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.08,
    roughness: 0.2,
  });
  const rightIndMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.08,
    roughness: 0.2,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width + 0.28, spec.length + 0.34),
    mats.contactShadow,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  // 4x Realistic wheels (front pair inside steering knuckle pivots!)
  const wheelCoords: [number, number, boolean][] = [
    [-spec.wheelX, spec.wheelbaseHalf, true],
    [spec.wheelX, spec.wheelbaseHalf, true],
    [-spec.wheelX, -spec.wheelbaseHalf, false],
    [spec.wheelX, -spec.wheelbaseHalf, false],
  ];
  const useCustomWheels = Boolean(custom && custom.wheelStyle !== 'stock');
  for (const [wx, wz, isFront] of wheelCoords) {
    const wheelObj = useCustomWheels
      ? makeCustomWheel(mats, spec.wheelR, spec.wheelW, custom!.wheelStyle, false)
      : makeDetailedAlloyWheel(spec.wheelR, spec.wheelW, isAxio);
    if (wx < 0) wheelObj.rotation.y = Math.PI;
    wheels.push(wheelObj);

    if (isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, spec.wheelR, wz);
      steerPivot.add(wheelObj);
      frontSteerPivots.push(steerPivot);
      group.add(steerPivot);
    } else {
      wheelObj.position.set(wx, spec.wheelR, wz);
      group.add(wheelObj);
    }
  }

  // Underbody floor pan & recessed wheel-well liners
  const floorPan = new THREE.Mesh(
    new THREE.BoxGeometry(spec.bodyW - 0.14, 0.09, spec.length - 0.36),
    sedanShared.matteBlack,
  );
  floorPan.position.set(0, 0.26, 0);
  bodyGroup.add(floorPan);

  const archR = spec.wheelR + 0.065;
  for (const [wx, wz] of wheelCoords) {
    const sx = Math.sign(wx);
    const liner = new THREE.Mesh(
      new THREE.CylinderGeometry(archR, archR, 0.25, 18, 1, false, 0, Math.PI),
      sedanShared.matteBlack,
    );
    liner.rotation.z = Math.PI / 2;
    liner.position.set(wx - sx * 0.03, spec.wheelR, wz);
    bodyGroup.add(liner);

    const innerWall = new THREE.Mesh(
      new THREE.CircleGeometry(archR, 16, 0, Math.PI),
      sedanShared.matteBlack,
    );
    innerWall.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    innerWall.position.set(wx - sx * 0.16, spec.wheelR, wz);
    bodyGroup.add(innerWall);
  }

  // ==================== SCULPTED BODY SHELL ====================
  // 1) Front Engine Bay & Sloped Hood with curved wheel arch cutout
  const fPts: [number, number][] = [[spec.wheelbaseHalf - archR - 0.04, 0.30]];
  addWheelArchPts(fPts, spec.wheelbaseHalf, archR, 0.30, 1);
  fPts.push(
    [spec.frontZ - 0.06, 0.30],
    [spec.frontZ + 0.01, isAxio ? 0.54 : 0.58],
    [spec.frontZ - 0.08, isAxio ? 0.72 : 0.76],
    [spec.frontZ - 0.52, isAxio ? 0.85 : 0.885],
    [spec.hoodZ, spec.beltY],
    [spec.wheelbaseHalf - archR - 0.04, spec.beltY],
  );
  const frontClip = new THREE.Mesh(makeExtrudedBodySide(fPts, spec.bodyW - 0.04, 0.045), bodyMat);
  frontClip.castShadow = true;
  frontClip.receiveShadow = true;
  bodyGroup.add(frontClip);

  // Subtle hood character creases (distinctive Axio V-creases vs Premio center executive bulge)
  if (isAxio) {
    for (const sx of [-1, 1]) {
      const crease = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 1.02), bodyMat);
      crease.position.set(sx * 0.38, 0.86, 1.44);
      crease.rotation.x = 0.135;
      crease.rotation.y = sx * -0.09;
      bodyGroup.add(crease);
    }
  } else {
    const bulge = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.036, 1.18), bodyMat);
    bulge.position.set(0, 0.875, 1.50);
    bulge.rotation.x = 0.12;
    bodyGroup.add(bulge);
  }

  // 2) Lower Rocker Sills & Body Side Panels
  const rockerLen = spec.wheelbaseHalf * 2 - archR * 2 + 0.08;
  const lowerSill = new THREE.Mesh(new THREE.BoxGeometry(spec.bodyW + 0.06, 0.15, rockerLen), bodyMat);
  lowerSill.position.set(0, 0.365, 0);
  lowerSill.castShadow = true;
  bodyGroup.add(lowerSill);

  // Side matte-black lower skirt accent
  const skirtAccent = new THREE.Mesh(new THREE.BoxGeometry(spec.bodyW + 0.075, 0.035, rockerLen - 0.04), sedanShared.matteBlack);
  skirtAccent.position.set(0, 0.295, 0);
  bodyGroup.add(skirtAccent);

  // Side Doors (fixed Left -X side + rear-right +X panel)
  const leftSide = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, rockerLen + 0.06), bodyMat);
  leftSide.position.set(-spec.bodyW / 2 + 0.01, 0.67, 0);
  leftSide.castShadow = true;
  bodyGroup.add(leftSide);

  // Side sculpted character crease lines
  for (const sx of [-1, 1]) {
    const sideX = sx * (spec.bodyW / 2 + 0.052);
    const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.52, 0.014), sedanShared.matteBlack);
    doorSeam.position.set(sideX, 0.67, -0.14);
    bodyGroup.add(doorSeam);

    if (!isAxio) {
      // 2016 Premio signature lower door chrome protective strip
      const chromeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, rockerLen - 0.12), sedanShared.chrome);
      chromeStrip.position.set(sideX + sx * 0.005, 0.43, 0);
      bodyGroup.add(chromeStrip);
    }

    // Rear door & left front pull handles
    const handleMat = isAxio ? bodyMat : sedanShared.chrome;
    const hRear = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.155), handleMat);
    hRear.position.set(sideX + sx * 0.012, 0.85, -0.62);
    bodyGroup.add(hRear);
    if (sx < 0) {
      const hFront = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.155), handleMat);
      hFront.position.set(sideX + sx * 0.012, 0.85, 0.16);
      bodyGroup.add(hFront);
    }
  }

  // Right rear quarter door (+X behind opening driver door)
  const rightRearDoor = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.92), bodyMat);
  rightRearDoor.position.set(spec.bodyW / 2 - 0.01, 0.67, -0.58);
  rightRearDoor.castShadow = true;
  bodyGroup.add(rightRearDoor);

  // 3) Rear Quarter Fenders & Sculpted Trunk Deck (with rear wheel arch cutout!)
  const rPts: [number, number][] = [[spec.rearZ + 0.06, 0.30]];
  addWheelArchPts(rPts, -spec.wheelbaseHalf, archR, 0.30, 1);
  rPts.push(
    [-spec.wheelbaseHalf + archR + 0.04, 0.30],
    [-spec.wheelbaseHalf + archR + 0.04, spec.beltY + 0.03],
    [spec.rearZ + 0.56, spec.beltY + 0.03],
    [spec.rearZ + 0.12, isAxio ? 0.92 : 0.955],
    [spec.rearZ + 0.02, 0.72],
    [spec.rearZ, 0.42],
  );
  const rearClip = new THREE.Mesh(makeExtrudedBodySide(rPts, spec.bodyW - 0.02, 0.045), bodyMat);
  rearClip.castShadow = true;
  rearClip.receiveShadow = true;
  bodyGroup.add(rearClip);

  // Flared wheel-arch fender lips (gives crisp realistic shoulder width)
  for (const [wx, wz] of wheelCoords) {
    const sx = Math.sign(wx);
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(archR + 0.015, 0.022, 6, 18, Math.PI),
      bodyMat,
    );
    lip.rotation.y = Math.PI / 2;
    lip.position.set(wx - sx * 0.005, spec.wheelR + 0.01, wz);
    bodyGroup.add(lip);
  }

  // ==================== GREENHOUSE, ROOF, PILLARS & GLASS ====================
  const greenhouseW = spec.bodyW - 0.24;
  // Slightly arched sedan roof shell
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(greenhouseW, 0.09, isAxio ? 1.56 : 1.72),
    bodyMat,
  );
  roof.position.set(0, spec.roofY, -0.22);
  roof.castShadow = true;
  roof.receiveShadow = true;
  bodyGroup.add(roof);

  // Roofline drip-channel strips + shark-fin antenna
  for (const sx of [-1, 1]) {
    const drip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.02, isAxio ? 1.48 : 1.64), sedanShared.glossBlack);
    drip.position.set(sx * (greenhouseW * 0.45), spec.roofY + 0.048, -0.22);
    bodyGroup.add(drip);
  }
  const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.075, 0.17), bodyMat);
  sharkFin.position.set(0, spec.roofY + 0.068, -0.86);
  sharkFin.rotation.x = 0.26;
  bodyGroup.add(sharkFin);

  // Unified roof / cowl / trunk coordinates so glass & pillars align 100% flush with zero cross-angle mismatch
  const roofLen = isAxio ? 1.56 : 1.72;
  const roofFrontZ = -0.22 + roofLen * 0.5;
  const roofRearZ = -0.22 - roofLen * 0.5;
  const roofEdgeY = spec.roofY - 0.02;

  const wsBotZ = spec.hoodZ + 0.08;
  const wsBotY = spec.beltY;
  const fDy = roofEdgeY - wsBotY;
  const fDz = roofFrontZ - wsBotZ;
  const fLen = Math.hypot(fDy, fDz);
  const fRotX = Math.atan2(fDz, fDy); // negative -> top leans back toward -Z
  const fMidY = (roofEdgeY + wsBotY) * 0.5;
  const fMidZ = (roofFrontZ + wsBotZ) * 0.5;

  const rBotZ = isAxio ? -1.46 : -1.56;
  const rBotY = spec.beltY + 0.02;
  const rDy = roofEdgeY - rBotY;
  const rDz = roofRearZ - rBotZ;
  const rLen = Math.hypot(rDy, rDz);
  const rRotX = Math.atan2(rDz, rDy); // positive -> top leans forward toward +Z
  const rMidY = (roofEdgeY + rBotY) * 0.5;
  const rMidZ = (roofRearZ + rBotZ) * 0.5;

  // Sloped laminated front windshield & rear glass (vertical slabs matching pillar axes exactly)
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(greenhouseW - 0.04, fLen, 0.032),
    sedanShared.frontGlass,
  );
  windshield.position.set(0, fMidY, fMidZ);
  windshield.rotation.x = fRotX;
  bodyGroup.add(windshield);

  // Twin windshield wiper blades parked cleanly along lower cowl
  for (const wx of [-0.26, 0.24]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.018, 0.022), sedanShared.matteBlack);
    wiper.position.set(wx, wsBotY + 0.022, wsBotZ - 0.01);
    wiper.rotation.y = 0.12;
    bodyGroup.add(wiper);
  }

  const rearGlass = new THREE.Mesh(
    new THREE.BoxGeometry(greenhouseW - 0.08, rLen, 0.032),
    sedanShared.darkGlass,
  );
  rearGlass.position.set(0, rMidY, rMidZ);
  rearGlass.rotation.x = rRotX;
  bodyGroup.add(rearGlass);

  // High-mount center LED brake stop lamp inside top of rear glass
  const chmsl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.028, 0.04), brakeMat);
  chmsl.position.set(0, roofEdgeY - 0.03, roofRearZ + 0.02);
  bodyGroup.add(chmsl);

  const sideWinH = roofEdgeY - spec.beltY;
  const sideWinMidY = (roofEdgeY + spec.beltY) * 0.5;
  const sideWinHalfH = sideWinH * 0.5 - 0.015;

  // A, B, C pillars + trapezoidal tinted side windows + chrome beltline garnish
  for (const sx of [-1, 1]) {
    const pxTop = sx * (greenhouseW / 2 - 0.01);
    const pxBot = sx * (spec.bodyW / 2 - 0.04);
    const sideMidX = (pxTop + pxBot) * 0.5;
    const tumbleZ = sx * Math.atan2(Math.abs(pxBot - pxTop), sideWinH);

    // A-pillar
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.068, fLen + 0.03, 0.075), bodyMat);
    aPillar.position.set(sideMidX, fMidY, fMidZ);
    aPillar.rotation.x = fRotX;
    aPillar.rotation.z = tumbleZ;
    bodyGroup.add(aPillar);

    // B-pillar (gloss black modern flush pillar)
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, sideWinH + 0.02, 0.10), sedanShared.glossBlack);
    bPillar.position.set(sideMidX + sx * 0.01, sideWinMidY, -0.14);
    bPillar.rotation.z = tumbleZ;
    bodyGroup.add(bPillar);

    // C-pillar
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, rLen + 0.03, 0.14), bodyMat);
    cPillar.position.set(sideMidX, rMidY, rMidZ);
    cPillar.rotation.x = rRotX;
    cPillar.rotation.z = tumbleZ;
    bodyGroup.add(cPillar);

    // Fixed side window glass (solid extruded trapezoids aligned flush to A/B/C pillars)
    if (sx < 0) {
      const fullLeftGeo = makeExtrudedBodySide(
        [
          [rBotZ + 0.06, -sideWinHalfH],
          [wsBotZ - 0.05, -sideWinHalfH],
          [roofFrontZ - 0.02, sideWinHalfH],
          [roofRearZ + 0.02, sideWinHalfH],
        ],
        0.024,
        0.004,
      );
      const sideGlass = new THREE.Mesh(fullLeftGeo, sedanShared.darkGlass);
      sideGlass.position.set(sideMidX, sideWinMidY, 0);
      sideGlass.rotation.z = tumbleZ;
      bodyGroup.add(sideGlass);
    } else {
      const rearRightGeo = makeExtrudedBodySide(
        [
          [rBotZ + 0.06, -sideWinHalfH],
          [-0.17, -sideWinHalfH],
          [-0.17, sideWinHalfH],
          [roofRearZ + 0.02, sideWinHalfH],
        ],
        0.024,
        0.004,
      );
      const rearSideGlass = new THREE.Mesh(rearRightGeo, sedanShared.darkGlass);
      rearSideGlass.position.set(sideMidX, sideWinMidY, 0);
      rearSideGlass.rotation.z = tumbleZ;
      bodyGroup.add(rearSideGlass);
    }

    // Window beltline chrome trim (full wrap on 2016 Premio, clean bottom line on 2018 Axio)
    const beltChrome = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, isAxio ? 0.02 : 0.028, wsBotZ - rBotZ - 0.08),
      sedanShared.chrome,
    );
    beltChrome.position.set(pxBot + sx * 0.055, spec.beltY + 0.025, (wsBotZ + rBotZ) * 0.5);
    bodyGroup.add(beltChrome);

    // Side power-folding wing mirrors with integrated amber LED turn signal strip!
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(pxBot + sx * 0.145, spec.beltY + 0.06, 0.56);
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.06), sedanShared.matteBlack);
    stalk.position.x = -sx * 0.05;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.105, 0.12), bodyMat);
    const glassM = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.082), sedanShared.chrome);
    glassM.position.z = -0.062;
    glassM.rotation.y = Math.PI;
    const indStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.018, 0.018),
      sx < 0 ? leftIndMat : rightIndMat,
    );
    indStrip.position.set(sx * 0.015, 0.0, 0.062);
    mirrorGroup.add(stalk, cap, glassM, indStrip);
    bodyGroup.add(mirrorGroup);
  }

  // ==================== FRONT FASCIA (MODEL-AUTHENTIC!) ====================
  const plateStr = custom?.plateText?.trim() || spec.defaultPlate;
  const plateMat = new THREE.MeshStandardMaterial({
    map: createCustomPlateTexture(plateStr, false),
    roughness: 0.36,
  });

  if (isAxio) {
    // --- 2018 TOYOTA COROLLA AXIO FACELIFT ---
    // Sleek narrow upper gloss-black grille with signature chrome eyebrow bar
    const upperGrille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.11, 0.06), sedanShared.glossBlack);
    upperGrille.position.set(0, 0.675, spec.frontZ - 0.02);
    const browBar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.028, 0.045), sedanShared.chrome);
    browBar.position.set(0, 0.725, spec.frontZ - 0.01);
    const emblem = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.098), getOvalEmblemMat());
    emblem.position.set(0, 0.68, spec.frontZ + 0.025);
    bodyGroup.add(upperGrille, browBar, emblem);

    // Wide trapezoidal aggressive lower honeycomb intake + chin spoiler
    const lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.21, 0.07), sedanShared.grilleDark);
    lowerIntake.position.set(0, 0.415, spec.frontZ - 0.01);
    bodyGroup.add(lowerIntake);
    for (let bar = -1; bar <= 1; bar++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.016, 0.04), sedanShared.glossBlack);
      slat.position.set(0, 0.415 + bar * 0.06, spec.frontZ + 0.022);
      bodyGroup.add(slat);
    }
    const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.04, 0.09), sedanShared.matteBlack);
    lowerLip.position.set(0, 0.285, spec.frontZ - 0.01);
    bodyGroup.add(lowerLip);

    // Bi-beam LED trapezoidal headlights + L-shaped DRL + boomerang fog bezels
    for (const sx of [-1, 1]) {
      const hlBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.125, 0.14), sedanShared.glossBlack);
      hlBox.position.set(sx * 0.57, 0.68, spec.frontZ - 0.06);
      hlBox.rotation.y = sx * -0.22;

      const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 14), headlightMat);
      proj.rotation.x = Math.PI / 2;
      proj.position.set(sx * 0.53, 0.68, spec.frontZ + 0.01);

      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.03), drlMat);
      drl.position.set(sx * 0.56, 0.63, spec.frontZ + 0.005);
      drl.rotation.y = sx * -0.22;

      const ind = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.04), sx < 0 ? leftIndMat : rightIndMat);
      ind.position.set(sx * 0.70, 0.68, spec.frontZ - 0.04);
      ind.rotation.y = sx * -0.35;

      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.135, 0.03), sedanShared.clearLampLens);
      lens.position.set(sx * 0.57, 0.68, spec.frontZ + 0.016);
      lens.rotation.y = sx * -0.22;

      // Angular fog housing
      const fogBezel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.06), sedanShared.glossBlack);
      fogBezel.position.set(sx * 0.67, 0.43, spec.frontZ - 0.03);
      fogBezel.rotation.y = sx * -0.2;
      const fogLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12), drlMat);
      fogLamp.rotation.x = Math.PI / 2;
      fogLamp.position.set(sx * 0.67, 0.43, spec.frontZ + 0.006);

      bodyGroup.add(hlBox, proj, drl, ind, lens, fogBezel, fogLamp);
    }
  } else {
    // --- 2016 TOYOTA PREMIO FACELIFT (Signature Executive Chrome Grille!) ---
    const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.25, 0.06), sedanShared.chrome);
    grilleFrame.position.set(0, 0.655, spec.frontZ - 0.015);
    const grilleBack = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.20, 0.055), sedanShared.grilleDark);
    grilleBack.position.set(0, 0.655, spec.frontZ + 0.002);
    bodyGroup.add(grilleFrame, grilleBack);

    // 4 crisp horizontal executive chrome slats
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.018, 0.035), sedanShared.chrome);
      slat.position.set(0, 0.585 + i * 0.048, spec.frontZ + 0.025);
      bodyGroup.add(slat);
    }
    const emblem = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.105), getOvalEmblemMat());
    emblem.position.set(0, 0.725, spec.frontZ + 0.045);
    bodyGroup.add(emblem);

    // Lower executive intake with full-width chrome mustache accent bar
    const lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.16, 0.065), sedanShared.grilleDark);
    lowerIntake.position.set(0, 0.405, spec.frontZ - 0.015);
    const chromeLower = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.024, 0.04), sedanShared.chrome);
    chromeLower.position.set(0, 0.47, spec.frontZ + 0.018);
    bodyGroup.add(lowerIntake, chromeLower);

    // Swept-back HID projector headlamps + round chrome-ringed fog lamps
    for (const sx of [-1, 1]) {
      const hlBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.145, 0.16), sedanShared.brushedChrome);
      hlBox.position.set(sx * 0.60, 0.69, spec.frontZ - 0.07);
      hlBox.rotation.y = sx * -0.24;

      const projOut = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.04, 14), headlightMat);
      projOut.rotation.x = Math.PI / 2;
      projOut.position.set(sx * 0.54, 0.69, spec.frontZ + 0.015);

      const projIn = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12), drlMat);
      projIn.rotation.x = Math.PI / 2;
      projIn.position.set(sx * 0.63, 0.685, spec.frontZ - 0.01);

      const ind = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.04), sx < 0 ? leftIndMat : rightIndMat);
      ind.position.set(sx * 0.72, 0.69, spec.frontZ - 0.05);
      ind.rotation.y = sx * -0.36;

      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.155, 0.032), sedanShared.clearLampLens);
      lens.position.set(sx * 0.60, 0.69, spec.frontZ + 0.02);
      lens.rotation.y = sx * -0.24;

      // Round fog lamp inside trapezoidal black bezel
      const fogHousing = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.125, 0.06), sedanShared.glossBlack);
      fogHousing.position.set(sx * 0.66, 0.405, spec.frontZ - 0.03);
      fogHousing.rotation.y = sx * -0.18;
      const fogRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 14), sedanShared.chrome);
      fogRing.position.set(sx * 0.66, 0.405, spec.frontZ + 0.01);
      const fogGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.028, 12), drlMat);
      fogGlow.rotation.x = Math.PI / 2;
      fogGlow.position.set(sx * 0.66, 0.405, spec.frontZ + 0.002);

      bodyGroup.add(hlBox, projOut, projIn, ind, lens, fogHousing, fogRing, fogGlow);
    }
  }

  // Front Number Plate
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.135, 0.024), plateMat);
  fPlate.position.set(0, isAxio ? 0.50 : 0.495, spec.frontZ + 0.03);
  bodyGroup.add(fPlate);

  // ==================== REAR FASCIA (MODEL-AUTHENTIC!) ====================
  // Trunk chrome garnish bar + oval emblem + rear wordmark badge
  const garnishW = isAxio ? 0.92 : 1.06;
  const garnish = new THREE.Mesh(new THREE.BoxGeometry(garnishW, isAxio ? 0.04 : 0.052, 0.04), sedanShared.chrome);
  garnish.position.set(0, isAxio ? 0.80 : 0.825, spec.rearZ - 0.015);
  bodyGroup.add(garnish);

  const rearEmblem = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.088), getOvalEmblemMat());
  rearEmblem.rotation.y = Math.PI;
  rearEmblem.position.set(0, isAxio ? 0.88 : 0.91, spec.rearZ - 0.03);
  bodyGroup.add(rearEmblem);

  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.07), getBadgeMat(spec.badgeText));
  badge.rotation.y = Math.PI;
  badge.position.set(isAxio ? 0.52 : 0.55, isAxio ? 0.84 : 0.86, spec.rearZ - 0.028);
  bodyGroup.add(badge);

  // Rear Number Plate pocket
  const platePocket = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.03), sedanShared.glossBlack);
  platePocket.position.set(0, 0.695, spec.rearZ - 0.006);
  const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.135, 0.024), plateMat);
  rPlate.rotation.y = Math.PI;
  rPlate.position.set(0, 0.695, spec.rearZ - 0.028);
  bodyGroup.add(platePocket, rPlate);

  // Multi-element horizontal LED Taillights + Brake + Rear Turn Signals
  for (const sx of [-1, 1]) {
    const outerW = isAxio ? 0.34 : 0.38;
    const outerH = isAxio ? 0.15 : 0.185;
    const tlY = isAxio ? 0.80 : 0.82;

    // Ruby red brake / running lamp body wrapping slightly around rear corner
    const tlOuter = new THREE.Mesh(new THREE.BoxGeometry(outerW, outerH, 0.09), brakeMat);
    tlOuter.position.set(sx * (spec.bodyW / 2 - outerW * 0.48), tlY, spec.rearZ + 0.015);
    tlOuter.rotation.y = sx * 0.14;

    // Crystal clear reverse / indicator horizontal inner stripe
    const tlClear = new THREE.Mesh(new THREE.BoxGeometry(outerW * 0.65, 0.045, 0.035), sedanShared.tailCrystal);
    tlClear.position.set(sx * (spec.bodyW / 2 - outerW * 0.52), tlY - 0.02, spec.rearZ - 0.024);

    // Amber rear turn-signal segment
    const tlInd = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.052, 0.038),
      sx < 0 ? leftIndMat : rightIndMat,
    );
    tlInd.position.set(sx * (spec.bodyW / 2 - 0.09), tlY - 0.02, spec.rearZ - 0.026);

    // Trunk-lid inner ruby extension
    const tlInner = new THREE.Mesh(
      new THREE.BoxGeometry(isAxio ? 0.22 : 0.26, outerH * 0.72, 0.045),
      brakeMat,
    );
    tlInner.position.set(sx * (isAxio ? 0.38 : 0.40), tlY, spec.rearZ - 0.016);

    // Bumper lower red reflector
    const ref = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.036, 0.024), sedanShared.reflectorRed);
    ref.position.set(sx * 0.56, 0.38, spec.rearZ - 0.015);

    bodyGroup.add(tlOuter, tlClear, tlInd, tlInner, ref);
  }

  // Lower black rear diffuser valance + polished chrome exhaust tip
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(spec.bodyW - 0.22, 0.095, 0.08), sedanShared.matteBlack);
  diffuser.position.set(0, 0.315, spec.rearZ + 0.01);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 12), sedanShared.chrome);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.46, 0.285, spec.rearZ - 0.05);
  bodyGroup.add(diffuser, exhaust);

  // ==================== CABIN INTERIOR (RHD Dashboard, Console & Seats) ====================
  const dash = new THREE.Mesh(new THREE.BoxGeometry(spec.bodyW - 0.18, 0.24, 0.44), sedanShared.dashDark);
  dash.position.set(0, 0.85, 0.48);
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.92), isAxio ? sedanShared.dashDark : sedanShared.woodTrim);
  consoleBox.position.set(0, 0.56, 0.05);
  bodyGroup.add(dash, consoleBox);

  // RHD Steering wheel
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 6, 16), sedanShared.matteBlack);
  steeringWheel.position.set(0.35, 0.91, 0.27);
  steeringWheel.rotation.x = -0.35;
  bodyGroup.add(steeringWheel);

  // Front contoured seats & headrests
  for (const sx of [-0.36, 0.36]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.46), seatMat);
    cushion.position.set(sx, 0.54, 0.02);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.46, 0.10), seatMat);
    backrest.position.set(sx, 0.75, -0.17);
    backrest.rotation.x = -0.14;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.15, 0.08), seatMat);
    headrest.position.set(sx, 1.04, -0.21);
    bodyGroup.add(cushion, backrest, headrest);
  }

  // Rear executive bench
  const rearBench = new THREE.Mesh(new THREE.BoxGeometry(spec.bodyW - 0.26, 0.34, 0.46), seatMat);
  rearBench.position.set(0, 0.61, -0.82);
  bodyGroup.add(rearBench);
  for (const hx of [-0.40, 0, 0.40]) {
    const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.075), seatMat);
    rHead.position.set(hx, 1.01, -0.99);
    bodyGroup.add(rHead);
  }

  // ==================== ARTICULATED OPENING DRIVER DOOR (+X SIDE) ====================
  const doorPivot = new THREE.Group();
  doorPivot.position.set(spec.bodyW / 2 - 0.01, 0.34, 0.62);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.56, 0.94), bodyMat);
  doorPanel.position.set(0, 0.33, -0.47);
  doorPanel.castShadow = true;
  const doorHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.036, 0.155),
    isAxio ? bodyMat : sedanShared.chrome,
  );
  doorHandle.position.set(0.06, 0.51, -0.62);
  const doorGlassGeo = makeExtrudedBodySide(
    [
      [-0.76, -sideWinHalfH],
      [wsBotZ - 0.62 - 0.05, -sideWinHalfH],
      [roofFrontZ - 0.62 - 0.02, sideWinHalfH],
      [-0.76, sideWinHalfH],
    ],
    0.024,
    0.004,
  );
  const doorGlass = new THREE.Mesh(doorGlassGeo, sedanShared.frontGlass);
  doorGlass.position.set(-0.045, sideWinMidY - 0.34, 0);
  doorGlass.rotation.z = Math.atan2((spec.bodyW / 2 - 0.04) - (greenhouseW / 2 - 0.01), sideWinH);
  doorPivot.add(doorPanel, doorHandle, doorGlass);
  if (!isAxio) {
    const dChrome = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.024, 0.88), sedanShared.chrome);
    dChrome.position.set(0.052, 0.09, -0.47);
    doorPivot.add(dChrome);
  }
  bodyGroup.add(doorPivot);

  // ==================== AI DRIVER INSIDE CABIN ====================
  const driver = createCharacterFn(mats, { role: 'office_worker', variant });
  driver.group.position.set(0.35, 0.23, 0.02);
  driver.group.scale.setScalar(0.81);
  animateCharacterFn(driver, 0, true, true, 0, 1);
  bodyGroup.add(driver.group);

  // Optional garage accessories (spoiler, rain visors)
  if (custom && custom.accessory !== 'none') {
    attachCarAccessories(bodyGroup, bodyMat, custom, {
      roofY: spec.roofY + 0.04,
      roofZ: -0.22,
      roofW: greenhouseW - 0.06,
      trunkY: isAxio ? 0.96 : 0.985,
      trunkZ: spec.rearZ + 0.22,
      width: spec.bodyW,
      sideX: spec.bodyW / 2 - 0.02,
      beltY: spec.beltY + 0.02,
    });
  }

  // Merge static non-emissive meshes inside door & body (keeping dynamic lights intact!)
  const dynamicLightMeshes: THREE.Object3D[] = [];
  bodyGroup.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (
      obj.material === headlightMat ||
      obj.material === drlMat ||
      obj.material === brakeMat ||
      obj.material === leftIndMat ||
      obj.material === rightIndMat
    ) {
      dynamicLightMeshes.push(obj);
    }
  });
  mergeStaticGroupMeshes(doorPivot, { disposeSourceGeometries: true });
  mergeStaticGroupMeshes(bodyGroup, {
    exclude: [doorPivot, driver.group, ...dynamicLightMeshes],
    disposeSourceGeometries: true,
  });

  return {
    group,
    bodyGroup,
    wheels,
    frontSteerPivots,
    headlightMats: [headlightMat, drlMat],
    brakeLightMats: [brakeMat],
    leftIndicatorMats: [leftIndMat],
    rightIndicatorMats: [rightIndMat],
    doorPivot,
    driverGroup: driver.group,
    length: spec.length,
    width: spec.width,
  };
}

export function buildToyotaCorollaAxio2018Model(
  mats: MaterialLibrary,
  variant: number,
  createCharacterFn: CreateCharFn,
  animateCharacterFn: AnimateCharFn,
  custom?: VehicleCustomization,
): VehicleModel {
  return buildRealisticSedan(AXIO_2018_SPEC, mats, variant, createCharacterFn, animateCharacterFn, custom);
}

export function buildToyotaPremio2016Model(
  mats: MaterialLibrary,
  variant: number,
  createCharacterFn: CreateCharFn,
  animateCharacterFn: AnimateCharFn,
  custom?: VehicleCustomization,
): VehicleModel {
  return buildRealisticSedan(PREMIO_2016_SPEC, mats, variant, createCharacterFn, animateCharacterFn, custom);
}
