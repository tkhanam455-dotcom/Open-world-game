import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { mergeStaticGroupMeshes } from './meshOptimizer';
import type { CharacterRig, CharacterStyle, VehicleModel } from './models';
import { VehicleCustomization } from './types';
import { INTERIOR_COLOR_LABELS } from './vehicleCatalog';
import {
  attachBikeCrashGuard,
  attachCarAccessories,
  attachCarInteriorDetails,
  attachInnerDoorCard,
  attachWindowSealsAndShutlines,
  createAutomotivePaintMat,
  createCustomPlateTexture,
  createHeadlightBeamMat,
  makeCustomWheel,
} from './vehicleShared';

interface ExtraVehicleCache {
  chromeMat: THREE.MeshStandardMaterial;
  glossBlackMat: THREE.MeshPhysicalMaterial;
  matteBlackMat: THREE.MeshStandardMaterial;
  alloyMat: THREE.MeshStandardMaterial;
  brakeDiscMat: THREE.MeshStandardMaterial;
  caliperRedMat: THREE.MeshStandardMaterial;
  clearFrontGlassMat: THREE.MeshPhysicalMaterial;
  privacyGlassMat: THREE.MeshPhysicalMaterial;
  interiorDarkMat: THREE.MeshStandardMaterial;
  interiorTanMat: THREE.MeshStandardMaterial;
  amberIndicatorMat: THREE.MeshStandardMaterial;
  chrHeadlightMat: THREE.MeshStandardMaterial;
  chrTaillightMat: THREE.MeshStandardMaterial;
  hondaGrilleMat: THREE.MeshStandardMaterial;
  hondaTaillightMat: THREE.MeshStandardMaterial;
  lcdClusterMat: THREE.MeshStandardMaterial;
}

let cachedExtra: ExtraVehicleCache | null = null;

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

function getExtraCache(mats: MaterialLibrary): ExtraVehicleCache {
  if (cachedExtra) return cachedExtra;
  const aniso = mats.asphaltRoad.map?.anisotropy ?? 8;

  // Honda Civic H-emblem horizontal bar grille texture
  const hgC = document.createElement('canvas');
  hgC.width = 256;
  hgC.height = 96;
  const hgCtx = hgC.getContext('2d')!;
  hgCtx.fillStyle = '#14161a';
  hgCtx.fillRect(0, 0, 256, 96);
  hgCtx.fillStyle = '#94a3b8';
  hgCtx.fillRect(8, 12, 240, 8);
  hgCtx.fillRect(8, 76, 240, 8);
  hgCtx.fillStyle = '#e2e8f0';
  hgCtx.fillRect(108, 22, 40, 52);
  hgCtx.fillStyle = '#14161a';
  hgCtx.fillRect(113, 27, 30, 42);
  hgCtx.fillStyle = '#f8fafc';
  hgCtx.fillRect(118, 30, 5, 36);
  hgCtx.fillRect(133, 30, 5, 36);
  hgCtx.fillRect(120, 45, 16, 6);
  const hgTex = new THREE.CanvasTexture(hgC);
  hgTex.colorSpace = THREE.SRGBColorSpace;
  hgTex.anisotropy = aniso;

  // Honda 90s/2000s red & amber horizontal taillight texture
  const htC = document.createElement('canvas');
  htC.width = 256;
  htC.height = 96;
  const htCtx = htC.getContext('2d')!;
  htCtx.fillStyle = '#b91c1c';
  htCtx.fillRect(0, 0, 256, 56);
  htCtx.fillStyle = '#f59e0b';
  htCtx.fillRect(0, 56, 136, 40);
  htCtx.fillStyle = '#f8fafc';
  htCtx.fillRect(136, 56, 120, 40);
  htCtx.strokeStyle = '#1e293b';
  htCtx.lineWidth = 4;
  htCtx.strokeRect(2, 2, 252, 92);
  const htTex = new THREE.CanvasTexture(htC);
  htTex.colorSpace = THREE.SRGBColorSpace;
  htTex.anisotropy = aniso;

  // C-HR LED headlight strip texture
  const chC = document.createElement('canvas');
  chC.width = 256;
  chC.height = 96;
  const chCtx = chC.getContext('2d')!;
  chCtx.fillStyle = '#0f172a';
  chCtx.fillRect(0, 0, 256, 96);
  chCtx.fillStyle = '#bae6fd';
  chCtx.beginPath();
  chCtx.arc(92, 44, 24, 0, Math.PI * 2);
  chCtx.arc(170, 44, 22, 0, Math.PI * 2);
  chCtx.fill();
  chCtx.fillStyle = '#ffffff';
  chCtx.fillRect(16, 72, 224, 10);
  const chTex = new THREE.CanvasTexture(chC);
  chTex.colorSpace = THREE.SRGBColorSpace;
  chTex.anisotropy = aniso;

  // C-HR Boomerang LED taillight texture
  const ctC = document.createElement('canvas');
  ctC.width = 256;
  ctC.height = 128;
  const ctCtx = ctC.getContext('2d')!;
  ctCtx.fillStyle = '#18181b';
  ctCtx.fillRect(0, 0, 256, 128);
  ctCtx.strokeStyle = '#ef4444';
  ctCtx.lineWidth = 18;
  ctCtx.lineCap = 'round';
  ctCtx.beginPath();
  ctCtx.moveTo(24, 26);
  ctCtx.lineTo(185, 32);
  ctCtx.lineTo(222, 96);
  ctCtx.stroke();
  ctCtx.strokeStyle = '#fecaca';
  ctCtx.lineWidth = 6;
  ctCtx.stroke();
  ctCtx.fillStyle = '#f8fafc';
  ctCtx.fillRect(54, 72, 90, 22);
  const ctTex = new THREE.CanvasTexture(ctC);
  ctTex.colorSpace = THREE.SRGBColorSpace;
  ctTex.anisotropy = aniso;

  cachedExtra = {
    chromeMat: new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.12,
      metalness: 0.94,
      envMapIntensity: 1.7,
    }),
    glossBlackMat: new THREE.MeshPhysicalMaterial({
      color: 0x111419,
      roughness: 0.12,
      metalness: 0.36,
      clearcoat: 0.95,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.45,
    }),
    matteBlackMat: new THREE.MeshStandardMaterial({
      color: 0x191c22,
      roughness: 0.86,
      metalness: 0.08,
    }),
    alloyMat: new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.18,
      metalness: 0.88,
      envMapIntensity: 1.6,
    }),
    brakeDiscMat: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.36,
      metalness: 0.86,
    }),
    caliperRedMat: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.35,
      metalness: 0.4,
    }),
    clearFrontGlassMat: new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.04,
      metalness: 0.08,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.7,
    }),
    privacyGlassMat: new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.04,
      metalness: 0.14,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.8,
    }),
    interiorDarkMat: new THREE.MeshStandardMaterial({
      color: 0x1e222a,
      roughness: 0.72,
      metalness: 0.08,
    }),
    interiorTanMat: new THREE.MeshStandardMaterial({
      color: 0xc2b29b,
      roughness: 0.84,
      metalness: 0.02,
    }),
    amberIndicatorMat: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    }),
    chrHeadlightMat: new THREE.MeshStandardMaterial({
      map: chTex,
      emissiveMap: chTex,
      emissive: new THREE.Color(0xe0f2fe),
      emissiveIntensity: 0.4,
      roughness: 0.15,
    }),
    chrTaillightMat: new THREE.MeshStandardMaterial({
      map: ctTex,
      emissiveMap: ctTex,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.5,
      roughness: 0.16,
    }),
    hondaGrilleMat: new THREE.MeshStandardMaterial({
      map: hgTex,
      roughness: 0.28,
      metalness: 0.68,
    }),
    hondaTaillightMat: new THREE.MeshStandardMaterial({
      map: htTex,
      emissiveMap: htTex,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.42,
      roughness: 0.18,
    }),
    lcdClusterMat: new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    }),
  };

  return cachedExtra;
}

// ==================== 1. TOYOTA C-HR COMPACT CROSSOVER ====================
export function buildToyotaChrModel(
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
  const c = getExtraCache(mats);
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const wheels: THREE.Object3D[] = [];

  const chrPalette = ['#0f766e', '#f8fafc', '#991b1b', '#475569'];
  const paintHex = custom?.paintColor ?? chrPalette[variant % chrPalette.length];
  const bodyMat = createAutomotivePaintMat(paintHex);
  const wheelStyle = custom?.wheelStyle ?? 'sport5';
  const hlBeamMat = custom ? createHeadlightBeamMat(custom.headlightStyle) : c.chrHeadlightMat;
  const seatHex = INTERIOR_COLOR_LABELS[custom?.interiorColor ?? 'charcoal'].hex;
  const seatMat = new THREE.MeshStandardMaterial({ color: seatHex, roughness: 0.8 });

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 4.7), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  // Larger 18" Crossover Wheels with Tire Tread + Brake Rotors & Calipers
  const wCoords: [number, number][] = [
    [-0.84, 1.32],
    [0.84, 1.32],
    [-0.84, -1.26],
    [0.84, -1.26],
  ];
  for (const [wx, wz] of wCoords) {
    const w = makeCustomWheel(mats, 0.35, 0.2, wheelStyle, false);
    w.position.set(wx, 0.35, wz);
    wheels.push(w);
    group.add(w);

    const sx = Math.sign(wx);
    const cladding = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.052, 8, 16, Math.PI),
      c.matteBlackMat,
    );
    cladding.rotation.y = Math.PI / 2;
    cladding.position.set(sx * 0.82, 0.36, wz);
    bodyGroup.add(cladding);
  }

  // Aggressive crossover ground clearance & lower matte cladding skirt
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 4.1), c.matteBlackMat);
  floorPan.position.set(0, 0.34, 0.02);
  bodyGroup.add(floorPan);

  const addWheelArchPts = (pts: [number, number][], cz: number, r: number) => {
    for (let i = 0; i <= 7; i++) {
      const a = (i / 7) * Math.PI;
      pts.push([cz - Math.cos(a) * r, 0.36 + Math.sin(a) * r]);
    }
  };

  // Sculpted Front Crossover Nose
  const frontPts: [number, number][] = [[0.82, 0.36]];
  addWheelArchPts(frontPts, 1.32, 0.41);
  frontPts.push([2.14, 0.36], [2.20, 0.72], [2.04, 0.94], [1.46, 1.04], [0.82, 1.08]);
  const frontClip = new THREE.Mesh(makeExtrudedSide(frontPts, 1.56, 0.045), bodyMat);
  frontClip.castShadow = true;
  bodyGroup.add(frontClip);

  // Sculpted Side Doors & Diamond Cladding
  const leftDoors = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.62, 1.82), bodyMat);
  leftDoors.position.set(-0.80, 0.76, -0.02);
  leftDoors.castShadow = true;
  bodyGroup.add(leftDoors);

  const rightRearDoor = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.62, 0.84), bodyMat);
  rightRearDoor.position.set(0.80, 0.76, -0.56);
  rightRearDoor.castShadow = true;
  bodyGroup.add(rightRearDoor);

  for (const sx of [-0.84, 0.84]) {
    const sideClad = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 1.76), c.matteBlackMat);
    sideClad.position.set(sx, 0.42, -0.02);
    bodyGroup.add(sideClad);
  }

  // Left Front Door Handle (+X front handle is on doorPivot)
  const leftHandle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.038, 0.16), bodyMat);
  leftHandle.position.set(-0.86, 0.94, 0.02);
  bodyGroup.add(leftHandle);

  // Sloping Coupe Fastback Rear Clip
  const rearPts: [number, number][] = [[-2.08, 0.40]];
  addWheelArchPts(rearPts, -1.26, 0.41);
  rearPts.push([-0.86, 0.36], [-0.86, 1.08], [-1.52, 1.12], [-2.06, 1.02], [-2.12, 0.66]);
  const rearClip = new THREE.Mesh(makeExtrudedSide(rearPts, 1.56, 0.045), bodyMat);
  rearClip.castShadow = true;
  bodyGroup.add(rearClip);

  // Signature Floating Gloss-Black Coupe Roof + Bold Rear Wing Spoiler!
  const roof = new THREE.Mesh(
    makeExtrudedSide(
      [
        [-1.12, 1.52],
        [-0.45, 1.60],
        [0.18, 1.59],
        [0.48, 1.51],
        [0.48, 1.46],
        [-1.12, 1.46],
      ],
      1.38,
      0.035,
    ),
    c.glossBlackMat,
  );
  roof.castShadow = true;
  bodyGroup.add(roof);

  // Iconic C-HR Rear Roof Wing Spoiler
  const roofSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.34), c.glossBlackMat);
  roofSpoiler.position.set(0, 1.53, -1.48);
  roofSpoiler.rotation.x = 0.18;
  roofSpoiler.castShadow = true;
  bodyGroup.add(roofSpoiler);

  // Gloss Black A/B/C Pillars + Signature High-Mounted Rear Door Handles
  for (const sx of [-0.74, 0.74]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.56, 0.08), c.glossBlackMat);
    aPillar.position.set(sx, 1.28, 0.66);
    aPillar.rotation.x = -0.733;
    aPillar.rotation.z = sx > 0 ? 0.14 : -0.14;
    bodyGroup.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.44, 0.11), c.glossBlackMat);
    bPillar.position.set(sx * 1.02, 1.29, -0.20);
    bPillar.rotation.z = sx > 0 ? 0.12 : -0.12;
    bodyGroup.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.57, 0.18), bodyMat);
    cPillar.position.set(sx, 1.305, -1.32);
    cPillar.rotation.x = 0.824;
    cPillar.rotation.z = sx > 0 ? 0.14 : -0.14;
    bodyGroup.add(cPillar);

    const highHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.14), c.matteBlackMat);
    highHandle.position.set(sx * 1.06, 1.31, -1.04);
    highHandle.rotation.x = 0.68;
    bodyGroup.add(highHandle);
  }

  // Individual Side Glass Windows (trapezoidal solid panes aligned with A/B/C pillars)
  const chrFrontWinGeo = makeExtrudedSide(
    [
      [-0.18, -0.19],
      [0.78, -0.19],
      [0.46, 0.19],
      [-0.18, 0.19],
    ],
    0.024,
    0.004,
  );
  const leftFrontWin = new THREE.Mesh(chrFrontWinGeo, c.clearFrontGlassMat);
  leftFrontWin.position.set(-0.77, 1.29, 0);
  leftFrontWin.rotation.z = -0.14;
  bodyGroup.add(leftFrontWin);

  const rearWinGeo = makeExtrudedSide(
    [
      [-1.46, -0.19],
      [-0.24, -0.19],
      [-0.24, 0.19],
      [-1.10, 0.19],
    ],
    0.024,
    0.004,
  );
  const leftRearWin = new THREE.Mesh(rearWinGeo, c.privacyGlassMat);
  leftRearWin.position.set(-0.77, 1.29, 0);
  leftRearWin.rotation.z = -0.14;
  bodyGroup.add(leftRearWin);

  const rightRearWin = new THREE.Mesh(rearWinGeo, c.privacyGlassMat);
  rightRearWin.position.set(0.77, 1.29, 0);
  rightRearWin.rotation.z = 0.14;
  bodyGroup.add(rightRearWin);

  // Front Aggressive Diamond Grille + Toyota Chrome Emblem + Swept LED Headlights + Fog Pods
  const lowerMesh = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.06), c.matteBlackMat);
  lowerMesh.position.set(0, 0.56, 2.21);
  bodyGroup.add(lowerMesh);

  const upperBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.06), c.glossBlackMat);
  upperBar.position.set(0, 0.85, 2.18);
  bodyGroup.add(upperBar);

  const frontBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 14), c.chromeMat);
  frontBadge.rotation.x = Math.PI / 2;
  frontBadge.position.set(0, 0.85, 2.215);
  bodyGroup.add(frontBadge);

  const plateTex = createCustomPlateTexture(custom?.plateText ?? 'DHAKA GHA 15-88', false);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.38 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.022), plateMat);
  frontPlate.position.set(0, 0.54, 2.24);
  bodyGroup.add(frontPlate);

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.155, 0.02), plateMat);
  rearPlate.position.set(0, 0.72, -2.14);
  bodyGroup.add(rearPlate);

  for (const sx of [-1, 1]) {
    const hlGrp = new THREE.Group();
    hlGrp.position.set(sx * 0.58, 0.84, 2.10);
    hlGrp.rotation.y = sx * 0.38;
    bodyGroup.add(hlGrp);

    const hlBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.07), c.chrHeadlightMat);
    hlGrp.add(hlBase);

    const hlProjector = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.04, 12), hlBeamMat);
    hlProjector.rotation.x = Math.PI / 2;
    hlProjector.position.set(sx * -0.06, 0.01, 0.025);
    hlGrp.add(hlProjector);

    // Fog lamps in front bumper corners
    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 12), hlBeamMat);
    fog.rotation.x = Math.PI / 2;
    fog.position.set(sx * 0.65, 0.54, 2.19);
    bodyGroup.add(fog);

    // Boomerang LED Taillight sticking outward sharply
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.10), c.chrTaillightMat);
    tl.position.set(sx * 0.58, 0.96, -2.14);
    tl.rotation.y = sx * -0.18;
    bodyGroup.add(tl);

    // Wing Mirrors with LED Turn Signal
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.08), c.glossBlackMat);
    mirror.position.set(sx * 0.88, 1.12, 0.56);
    bodyGroup.add(mirror);

    const mirrorSig = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.014, 0.018), c.amberIndicatorMat);
    mirrorSig.position.set(sx * 0.89, 1.12, 0.602);
    bodyGroup.add(mirrorSig);
  }

  // Rear Emblem, Wiper & Bumper Diffuser
  const rearBadge = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.01, 8, 14), c.chromeMat);
  rearBadge.scale.set(1.25, 0.85, 1);
  rearBadge.position.set(0, 0.96, -2.13);
  bodyGroup.add(rearBadge);

  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 0.12), c.matteBlackMat);
  rearDiffuser.position.set(0, 0.42, -2.12);
  bodyGroup.add(rearDiffuser);

  const frontWs = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.56, 0.032), c.clearFrontGlassMat);
  frontWs.position.set(0, 1.28, 0.66);
  frontWs.rotation.x = -0.733;
  bodyGroup.add(frontWs);

  for (const wx of [-0.25, 0.25]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.016, 0.02), c.matteBlackMat);
    wiper.position.set(wx, 1.10, 0.87);
    bodyGroup.add(wiper);
  }

  const rearWs = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.56, 0.032), c.privacyGlassMat);
  rearWs.position.set(0, 1.305, -1.32);
  rearWs.rotation.x = 0.824;
  bodyGroup.add(rearWs);

  const rearWiper = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.024, 0.024), c.matteBlackMat);
  rearWiper.position.set(0.12, 1.15, -1.50);
  bodyGroup.add(rearWiper);

  // Window Seals, Shutlines & Interior Cabin (compatible with player seat at (0.35, 0.28, 0.05))
  attachWindowSealsAndShutlines(bodyGroup, {
    frontWsPos: [0, 1.28, 0.66],
    frontWsRotX: -0.733,
    rearWsPos: [0, 1.305, -1.32],
    rearWsRotX: 0.824,
    wsWidth: 1.34,
    sideX: 0.85,
    shutZPositions: [0.64, -0.18, -0.98],
    shutY: 0.76,
    shutH: 0.58,
  });

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.24, 0.36), c.interiorDarkMat);
  dash.position.set(0, 0.94, 0.72);
  bodyGroup.add(dash);

  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.025), c.lcdClusterMat);
  tablet.position.set(0, 1.07, 0.56);
  bodyGroup.add(tablet);

  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 16), c.matteBlackMat);
  steering.rotation.x = 0.45;
  steering.position.set(0.35, 1.02, 0.48);
  bodyGroup.add(steering);

  for (const sx of [-0.35, 0.35]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.42), seatMat);
    cushion.position.set(sx, 0.50, 0.04);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.48, 0.10), seatMat);
    back.position.set(sx, 0.75, -0.14);
    back.rotation.x = -0.14;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.16, 0.08), seatMat);
    headrest.position.set(sx, 1.05, -0.18);
    bodyGroup.add(cushion, back, headrest);
  }

  attachCarInteriorDetails(bodyGroup, {
    steeringPos: [0.35, 1.02, 0.48],
    consolePos: [0, 0.54, 0.22],
    mirrorPos: [0, 1.43, 0.44],
    chromeMat: c.chromeMat,
    seatMat,
    rearBenchPos: [0, 0.65, -0.78],
  });

  // Accessories (Spoiler / Roof Rack / Visors)
  attachCarAccessories(bodyGroup, bodyMat, custom, {
    roofY: 1.59,
    roofZ: -0.32,
    roofW: 1.24,
    trunkY: 1.04,
    trunkZ: -1.94,
    width: 1.60,
    sideX: 0.79,
    beltY: 1.08,
  });

  // Opening Driver Door (+X)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0.80, 0.40, 0.65);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.62, 0.94), bodyMat);
  doorPanel.position.set(0, 0.36, -0.47);
  doorPanel.castShadow = true;
  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.036, 0.16), bodyMat);
  doorHandle.position.set(0.055, 0.54, -0.62);
  const chrDoorGlassGeo = makeExtrudedSide(
    [
      [-0.83, -0.19],
      [0.13, -0.19],
      [-0.19, 0.19],
      [-0.83, 0.19],
    ],
    0.024,
    0.004,
  );
  const doorGlass = new THREE.Mesh(chrDoorGlassGeo, c.clearFrontGlassMat);
  doorGlass.position.set(-0.04, 0.89, 0);
  doorGlass.rotation.z = 0.14;
  doorPivot.add(doorPanel, doorHandle, doorGlass);
  attachInnerDoorCard(doorPivot, 0.94, 0.62, c.chromeMat);
  bodyGroup.add(doorPivot);

  const driver = createCharacterFn(mats, { role: 'office_worker', variant });
  driver.group.position.set(0.35, 0.28, 0.05);
  driver.group.scale.setScalar(0.82);
  animateCharacterFn(driver, 0, true, true, 0, 1);
  bodyGroup.add(driver.group);

  mergeStaticGroupMeshes(doorPivot, { disposeSourceGeometries: true });
  mergeStaticGroupMeshes(bodyGroup, {
    exclude: [doorPivot, driver.group],
    disposeSourceGeometries: true,
  });

  return { group, bodyGroup, wheels, doorPivot, driverGroup: driver.group, length: 4.38, width: 1.86 };
}

// ==================== 2. OLDER-GENERATION HONDA CIVIC / ACCORD SEDAN ====================
export function buildClassicHondaCarModel(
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
  const c = getExtraCache(mats);
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const wheels: THREE.Object3D[] = [];

  const hondaColors = ['#991b1b', '#14532d', '#9ca3af', '#e2e8f0'];
  const paintHex = custom?.paintColor ?? hondaColors[variant % hondaColors.length];
  const bodyMat = createAutomotivePaintMat(paintHex);
  const wheelStyle = custom?.wheelStyle ?? 'stock';
  const hlMat = createHeadlightBeamMat(custom?.headlightStyle ?? 'halogen');
  const seatHex = INTERIOR_COLOR_LABELS[custom?.interiorColor ?? 'tan'].hex;
  const seatMat = new THREE.MeshStandardMaterial({ color: seatHex, roughness: 0.84 });

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 4.6), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  const wCoords: [number, number][] = [
    [-0.80, 1.30],
    [0.80, 1.30],
    [-0.80, -1.26],
    [0.80, -1.26],
  ];
  for (const [wx, wz] of wCoords) {
    const w = makeCustomWheel(mats, 0.30, 0.175, wheelStyle, false);
    w.position.set(wx, 0.30, wz);
    wheels.push(w);
    group.add(w);
  }

  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 4.10), c.matteBlackMat);
  floorPan.position.set(0, 0.25, 0.02);
  bodyGroup.add(floorPan);

  const addWheelArchPts = (pts: [number, number][], cz: number, r: number) => {
    for (let i = 0; i <= 7; i++) {
      const a = (i / 7) * Math.PI;
      pts.push([cz - Math.cos(a) * r, 0.30 + Math.sin(a) * r]);
    }
  };

  // Low-slung sleek 90s Honda hood & nose
  const frontPts: [number, number][] = [[0.84, 0.28]];
  addWheelArchPts(frontPts, 1.30, 0.36);
  frontPts.push([2.10, 0.28], [2.14, 0.58], [1.96, 0.72], [0.84, 0.90]);
  const frontClip = new THREE.Mesh(makeExtrudedSide(frontPts, 1.50, 0.038), bodyMat);
  frontClip.castShadow = true;
  bodyGroup.add(frontClip);

  // Classic side bump-strip molding + doors
  const leftDoors = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.52, 1.82), bodyMat);
  leftDoors.position.set(-0.77, 0.62, -0.02);
  leftDoors.castShadow = true;
  bodyGroup.add(leftDoors);

  const rightRearDoor = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.52, 0.82), bodyMat);
  rightRearDoor.position.set(0.77, 0.62, -0.56);
  rightRearDoor.castShadow = true;
  bodyGroup.add(rightRearDoor);

  for (const sx of [-0.82, 0.82]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 1.78), c.matteBlackMat);
    strip.position.set(sx, 0.58, -0.02);
    bodyGroup.add(strip);
  }
  for (const [hx, hz] of [[-0.825, 0.02], [-0.825, -0.72], [0.825, -0.72]]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.034, 0.14), c.matteBlackMat);
    handle.position.set(hx, 0.80, hz);
    bodyGroup.add(handle);
  }

  const rearPts: [number, number][] = [[-2.08, 0.28]];
  addWheelArchPts(rearPts, -1.26, 0.36);
  rearPts.push([-0.88, 0.28], [-0.88, 0.92], [-1.52, 0.94], [-2.06, 0.88], [-2.10, 0.56]);
  const rearClip = new THREE.Mesh(makeExtrudedSide(rearPts, 1.50, 0.038), bodyMat);
  rearClip.castShadow = true;
  bodyGroup.add(rearClip);

  // Classic slim roof + thin A/B/C pillars + individual side windows
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 1.44), bodyMat);
  roof.position.set(0, 1.38, -0.26);
  roof.castShadow = true;
  bodyGroup.add(roof);

  for (const sx of [-0.70, 0.70]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.62, 0.065), bodyMat);
    aPillar.position.set(sx, 1.14, 0.65);
    aPillar.rotation.x = -0.669;
    bodyGroup.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.48, 0.08), c.matteBlackMat);
    bPillar.position.set(sx, 1.14, -0.20);
    bodyGroup.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.70, 0.09), bodyMat);
    cPillar.position.set(sx, 1.16, -1.25);
    cPillar.rotation.x = 0.887;
    bodyGroup.add(cPillar);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.07), c.matteBlackMat);
    mirror.position.set(sx * 1.14, 0.94, 0.56);
    bodyGroup.add(mirror);
  }

  const civicFrontWinGeo = makeExtrudedSide(
    [
      [-0.18, -0.21],
      [0.80, -0.21],
      [0.44, 0.21],
      [-0.18, 0.21],
    ],
    0.022,
    0.004,
  );
  const leftFrontWin = new THREE.Mesh(civicFrontWinGeo, c.clearFrontGlassMat);
  leftFrontWin.position.set(-0.71, 1.14, 0);
  bodyGroup.add(leftFrontWin);

  const civicRearWinGeo = makeExtrudedSide(
    [
      [-1.46, -0.21],
      [-0.22, -0.21],
      [-0.22, 0.21],
      [-0.98, 0.21],
    ],
    0.022,
    0.004,
  );
  const leftRearWin = new THREE.Mesh(civicRearWinGeo, c.clearFrontGlassMat);
  leftRearWin.position.set(-0.71, 1.14, 0);
  bodyGroup.add(leftRearWin);

  const rightRearWin = new THREE.Mesh(civicRearWinGeo, c.clearFrontGlassMat);
  rightRearWin.position.set(0.71, 1.14, 0);
  bodyGroup.add(rightRearWin);

  // Front Slim Honda H-Emblem Grille + Crystal Headlights + Amber Corners + Plates
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.04), c.hondaGrilleMat);
  grille.position.set(0, 0.62, 2.155);
  bodyGroup.add(grille);

  const lowerBumperIntake = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.05), c.matteBlackMat);
  lowerBumperIntake.position.set(0, 0.39, 2.15);
  bodyGroup.add(lowerBumperIntake);

  const plateTex = createCustomPlateTexture(custom?.plateText ?? 'DHAKA KA 11-409', false);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.02), plateMat);
  frontPlate.position.set(0, 0.40, 2.17);
  bodyGroup.add(frontPlate);

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.02), plateMat);
  rearPlate.position.set(0, 0.56, -2.14);
  bodyGroup.add(rearPlate);

  const rearEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.02), c.chromeMat);
  rearEmblem.position.set(0, 0.79, -2.14);
  bodyGroup.add(rearEmblem);

  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.05), hlMat);
    hl.position.set(sx * 0.54, 0.62, 2.14);
    bodyGroup.add(hl);

    const amb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.05), c.amberIndicatorMat);
    amb.position.set(sx * 0.72, 0.62, 2.11);
    amb.rotation.y = sx * 0.25;
    bodyGroup.add(amb);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.04), c.hondaTaillightMat);
    tl.position.set(sx * 0.48, 0.74, -2.14);
    bodyGroup.add(tl);
  }

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.22, 10), c.chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(-0.50, 0.24, -2.09);
  bodyGroup.add(exhaust);

  const frontWs = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.61, 0.03), c.clearFrontGlassMat);
  frontWs.position.set(0, 1.14, 0.65);
  frontWs.rotation.x = -0.669;
  bodyGroup.add(frontWs);

  const rearWs = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.69, 0.03), c.clearFrontGlassMat);
  rearWs.position.set(0, 1.16, -1.25);
  rearWs.rotation.x = 0.887;
  bodyGroup.add(rearWs);

  // Windshield Wipers, Window Seals & Door Shutlines
  for (const wx of [-0.24, 0.24]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.016, 0.018), c.matteBlackMat);
    wiper.position.set(wx, 0.93, 0.86);
    wiper.rotation.y = 0.08;
    bodyGroup.add(wiper);
  }
  attachWindowSealsAndShutlines(bodyGroup, {
    frontWsPos: [0, 1.14, 0.65],
    frontWsRotX: -0.669,
    rearWsPos: [0, 1.16, -1.25],
    rearWsRotX: 0.887,
    wsWidth: 1.34,
    sideX: 0.81,
    shutZPositions: [0.64, -0.16, -0.94],
    shutY: 0.62,
    shutH: 0.50,
  });

  // Interior + Gauge Binnacle + Multi-Spoke Steering Wheel + Shifter + Bench
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.20, 0.34), c.interiorDarkMat);
  dash.position.set(0, 0.82, 0.70);
  bodyGroup.add(dash);

  const tachoPod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.04), c.lcdClusterMat);
  tachoPod.position.set(0.35, 0.92, 0.54);
  bodyGroup.add(tachoPod);

  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 16), c.matteBlackMat);
  steering.rotation.x = 0.45;
  steering.position.set(0.35, 0.94, 0.48);
  bodyGroup.add(steering);

  for (const sx of [-0.35, 0.35]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.10, 0.40), seatMat);
    cushion.position.set(sx, 0.42, 0.04);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.10), seatMat);
    back.position.set(sx, 0.65, -0.14);
    back.rotation.x = -0.14;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.07), seatMat);
    head.position.set(sx, 0.92, -0.18);
    bodyGroup.add(cushion, back, head);
  }

  attachCarInteriorDetails(bodyGroup, {
    steeringPos: [0.35, 0.94, 0.48],
    consolePos: [0, 0.46, 0.22],
    mirrorPos: [0, 1.25, 0.42],
    chromeMat: c.chromeMat,
    seatMat,
    rearBenchPos: [0, 0.56, -0.76],
  });

  attachCarAccessories(bodyGroup, bodyMat, custom, {
    roofY: 1.40,
    roofZ: -0.26,
    roofW: 1.20,
    trunkY: 0.93,
    trunkZ: -1.94,
    width: 1.54,
    sideX: 0.76,
    beltY: 0.90,
  });

  // Opening Driver Door (+X)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0.77, 0.34, 0.65);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.52, 0.92), bodyMat);
  doorPanel.position.set(0, 0.28, -0.46);
  doorPanel.castShadow = true;
  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.034, 0.14), c.matteBlackMat);
  doorHandle.position.set(0.05, 0.46, -0.62);
  const civicDoorGlassGeo = makeExtrudedSide(
    [
      [-0.83, -0.21],
      [0.15, -0.21],
      [-0.21, 0.21],
      [-0.83, 0.21],
    ],
    0.022,
    0.004,
  );
  const doorGlass = new THREE.Mesh(civicDoorGlassGeo, c.clearFrontGlassMat);
  doorGlass.position.set(-0.06, 0.80, 0);
  doorPivot.add(doorPanel, doorHandle, doorGlass);
  attachInnerDoorCard(doorPivot, 0.92, 0.52, c.chromeMat);
  bodyGroup.add(doorPivot);

  const driver = createCharacterFn(mats, { role: 'office_worker', variant });
  driver.group.position.set(0.35, 0.22, 0.05);
  driver.group.scale.setScalar(0.82);
  animateCharacterFn(driver, 0, true, true, 0, 1);
  bodyGroup.add(driver.group);

  mergeStaticGroupMeshes(doorPivot, { disposeSourceGeometries: true });
  mergeStaticGroupMeshes(bodyGroup, {
    exclude: [doorPivot, driver.group],
    disposeSourceGeometries: true,
  });

  return { group, bodyGroup, wheels, doorPivot, driverGroup: driver.group, length: 4.30, width: 1.80 };
}

// ==================== 3. HIGH-DETAIL MOTORCYCLE SHARED PARTS & COMMUTER 110 ====================
export function buildDetailedMotorcycleParts(
  bodyGroup: THREE.Group,
  fw: THREE.Object3D,
  rw: THREE.Object3D,
  mats: MaterialLibrary,
  bikeType: 'r15' | 'fzs' | 'classic_honda' | 'commuter_bike',
  custom?: VehicleCustomization,
): void {
  const c = getExtraCache(mats);

  const plateTex = createCustomPlateTexture(
    custom?.plateText ??
      (bikeType === 'r15' ? 'DHAKA LA 44-15' : bikeType === 'fzs' ? 'DHAKA LA 38-92' : 'DHAKA HA 07-12'),
    false,
  );
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 });
  const hlMat = custom ? createHeadlightBeamMat(custom.headlightStyle) : mats.headlightGlow;

  // Ventilated Disc Brakes & Calipers (already present in makeCustomWheel, plus extra outer brake disk detail for bikes)
  const addDisc = (wheel: THREE.Object3D, radius: number, hasCaliper: boolean) => {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.015, 16),
      c.brakeDiscMat,
    );
    disc.rotation.z = Math.PI / 2;
    disc.position.x = 0.068;
    wheel.add(disc);
    if (hasCaliper) {
      const cal = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.075, 0.06),
        bikeType === 'r15' ? c.caliperRedMat : c.alloyMat,
      );
      cal.position.set(0.072, 0.08, -0.09);
      wheel.add(cal);
    }
  };
  addDisc(fw, bikeType === 'r15' ? 0.145 : 0.125, bikeType !== 'classic_honda');
  if (bikeType === 'r15' || bikeType === 'fzs') {
    addDisc(rw, 0.115, true);
  }

  // Twin Front Forks (USD Gold on R15, Chrome/Matte on others)
  const forkMat =
    bikeType === 'r15'
      ? new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.24, metalness: 0.85 })
      : bikeType === 'classic_honda'
        ? c.chromeMat
        : c.matteBlackMat;
  for (const sx of [-0.088, 0.088]) {
    const fork = new THREE.Mesh(
      new THREE.CylinderGeometry(bikeType === 'r15' ? 0.025 : 0.021, 0.022, 0.72, 8),
      forkMat,
    );
    fork.position.set(sx, 0.64, 0.56);
    fork.rotation.x = -0.34;
    bodyGroup.add(fork);
  }

  // Solid curved motorcycle front fender wrapping cleanly over X-axis front tire
  const fFenderShape = new THREE.Shape();
  for (let i = 0; i <= 12; i++) {
    const a = 0.25 + (i / 12) * 1.75;
    const px = Math.cos(a) * 0.34;
    const py = Math.sin(a) * 0.34;
    if (i === 0) fFenderShape.moveTo(px, py);
    else fFenderShape.lineTo(px, py);
  }
  for (let i = 12; i >= 0; i--) {
    const a = 0.25 + (i / 12) * 1.75;
    fFenderShape.lineTo(Math.cos(a) * 0.315, Math.sin(a) * 0.315);
  }
  fFenderShape.closePath();
  const fFenderGeo = new THREE.ExtrudeGeometry(fFenderShape, { depth: 0.145, bevelEnabled: false });
  fFenderGeo.translate(0, 0, -0.0725);
  fFenderGeo.rotateY(-Math.PI / 2);
  fFenderGeo.computeVertexNormals();
  const frontFender = new THREE.Mesh(
    fFenderGeo,
    bikeType === 'classic_honda' ? c.chromeMat : c.glossBlackMat,
  );
  frontFender.position.set(0, 0.30, 0.70);
  bodyGroup.add(frontFender);

  const rearFender = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.24, 0.04),
    c.matteBlackMat,
  );
  rearFender.position.set(0, 0.62, -0.94);
  rearFender.rotation.x = 0.45;
  bodyGroup.add(rearFender);

  // Rear Tail Light & Number Plate
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.04), mats.taillightGlow);
  tailLight.position.set(0, 0.80, -0.88);
  bodyGroup.add(tailLight);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.015), plateMat);
  plate.position.set(0, 0.61, -0.985);
  plate.rotation.x = 0.4;
  bodyGroup.add(plate);

  // Rear Swingarm + Chain Guard + Drive Sprocket & Chain + Engine Cooling Fins + Header Pipe + Levers & Indicators
  for (const sx of [-0.10, 0.10]) {
    const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.05, 0.52), c.alloyMat);
    swingarm.position.set(sx, 0.31, -0.44);
    bodyGroup.add(swingarm);
  }

  // Rear sprocket + chain loop along left swingarm
  const rearSprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.014, 16), c.alloyMat);
  rearSprocket.rotation.z = Math.PI / 2;
  rearSprocket.position.set(-0.088, 0.3, -0.68);
  const chainUpper = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 0.54), c.matteBlackMat);
  chainUpper.position.set(-0.092, 0.37, -0.4);
  const chainLower = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 0.54), c.matteBlackMat);
  chainLower.position.set(-0.092, 0.24, -0.4);
  bodyGroup.add(rearSprocket, chainUpper, chainLower);

  const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.55), c.matteBlackMat);
  chainGuard.position.set(-0.11, 0.35, -0.35);
  bodyGroup.add(chainGuard);

  // Stacked engine cooling fins + exhaust header bend from cylinder port
  for (let fy = 0; fy < 4; fy++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 0.18), c.alloyMat);
    fin.position.set(0, 0.44 + fy * 0.036, 0.05);
    bodyGroup.add(fin);
  }
  const headerDown = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.28, 8), c.chromeMat);
  headerDown.position.set(0.08, 0.37, 0.2);
  headerDown.rotation.x = 0.48;
  const headerMid = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.32, 8), c.chromeMat);
  headerMid.rotation.x = Math.PI / 2;
  headerMid.position.set(0.12, 0.27, 0.01);
  bodyGroup.add(headerDown, headerMid);

  // Front master cylinder + braided brake line along right fork + handlebar grips & levers
  const brakeMaster = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.036, 0.045), c.matteBlackMat);
  brakeMaster.position.set(0.22, 1.0, 0.49);
  const brakeHose = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.64, 6), c.matteBlackMat);
  brakeHose.position.set(0.105, 0.66, 0.57);
  brakeHose.rotation.x = -0.34;
  bodyGroup.add(brakeMaster, brakeHose);

  for (const sx of [-0.18, 0.18]) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.10, 6), c.chromeMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(sx, 0.35, 0.02);
    const pillionPeg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 6), c.alloyMat);
    pillionPeg.rotation.z = Math.PI / 2;
    pillionPeg.position.set(sx * 0.85, 0.5, -0.38);
    bodyGroup.add(peg, pillionPeg);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.13, 8), mats.rubberTire);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(Math.sign(sx) * 0.27, 0.98, 0.48);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.022), c.alloyMat);
    lever.position.set(Math.sign(sx) * 0.23, 0.97, 0.52);
    lever.rotation.y = Math.sign(sx) * -0.15;
    bodyGroup.add(grip, lever);

    const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 5), c.matteBlackMat);
    mirrorStem.position.set(sx * 1.55, 1.07, 0.48);
    mirrorStem.rotation.z = sx * -0.4;
    bodyGroup.add(mirrorStem);

    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.025), c.glossBlackMat);
    mirrorHead.position.set(sx * 1.82, 1.13, 0.46);
    bodyGroup.add(mirrorHead);

    const indicatorF = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.03), c.amberIndicatorMat);
    indicatorF.position.set(sx * 0.92, 0.84, 0.68);
    const indicatorR = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.03, 0.028), c.amberIndicatorMat);
    indicatorR.position.set(sx * 0.72, 0.72, -0.9);
    bodyGroup.add(indicatorF, indicatorR);
  }

  // Digital or Dual Analog Instrument Cluster
  if (bikeType === 'classic_honda') {
    for (const sx of [-0.055, 0.055]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.038, 0.05, 12), c.chromeMat);
      pod.rotation.x = -0.65;
      pod.position.set(sx, 1.04, 0.56);
      bodyGroup.add(pod);
    }
  } else {
    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.075, 0.04), c.glossBlackMat);
    cluster.position.set(0, 1.03, 0.56);
    cluster.rotation.x = -0.6;
    bodyGroup.add(cluster);

    const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.055), c.lcdClusterMat);
    lcd.position.set(0, 1.045, 0.545);
    lcd.rotation.x = -0.6;
    bodyGroup.add(lcd);
  }

  // Optional Steel Crash Guard
  if (custom?.accessory === 'crashguard') {
    attachBikeCrashGuard(bodyGroup, 0.56, 0.34, c.chromeMat);
  }

  if (bikeType === 'commuter_bike') {
    const paintHex = custom?.paintColor ?? '#1e293b';
    const tankMat = createAutomotivePaintMat(paintHex);
    const accentRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });

    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 6, 12), tankMat);
    tank.rotation.x = Math.PI / 2;
    tank.scale.set(1.12, 1, 0.88);
    tank.position.set(0, 0.80, 0.18);
    tank.castShadow = true;
    bodyGroup.add(tank);

    // Tank Wing Stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.24), accentRed);
    stripe.position.set(0, 0.81, 0.18);
    bodyGroup.add(stripe);

    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.22), tankMat);
    cowl.position.set(0, 0.90, 0.64);
    cowl.rotation.x = -0.25;
    bodyGroup.add(cowl);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 0.025), c.privacyGlassMat);
    visor.position.set(0, 1.03, 0.62);
    visor.rotation.x = -0.45;
    bodyGroup.add(visor);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.04), hlMat);
    lamp.position.set(0, 0.89, 0.76);
    bodyGroup.add(lamp);

    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.42), tankMat);
    sidePanel.position.set(0, 0.64, -0.22);
    bodyGroup.add(sidePanel);

    // Twin Coil-Over Rear Shocks
    for (const sx of [-0.11, 0.11]) {
      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 8), c.chromeMat);
      shock.position.set(sx, 0.50, -0.56);
      shock.rotation.x = 0.28;
      bodyGroup.add(shock);
    }

    // Authentic Bangladeshi Saree Guard on Left Rear
    const sareeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.34), c.matteBlackMat);
    sareeGuard.position.set(-0.14, 0.48, -0.58);
    bodyGroup.add(sareeGuard);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.11, 0.66), mats.rubberTire);
    seat.position.set(0, 0.74, -0.34);
    bodyGroup.add(seat);

    const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 6, 12, Math.PI), c.chromeMat);
    grabRail.rotation.x = Math.PI / 2;
    grabRail.position.set(0, 0.78, -0.72);
    bodyGroup.add(grabRail);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.88, 8), c.glossBlackMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.16, 0.36, -0.38);
    bodyGroup.add(exhaust);

    const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.42), c.chromeMat);
    heatShield.position.set(0.195, 0.36, -0.40);
    bodyGroup.add(heatShield);
  }
}
