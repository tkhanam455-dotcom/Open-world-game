import * as THREE from 'three';
import {
  buildClassicHondaCarModel,
  buildDetailedMotorcycleParts,
  buildToyotaChrModel,
} from './extraVehicles';
import { MaterialLibrary } from './materials';
import { mergeStaticGroupMeshes } from './meshOptimizer';
import { buildToyotaPremioModel } from './premioModel';
import { buildHondaHornet160R, buildYamahaR15V4 } from './motorcyclesDetailed';
import {
  buildToyotaCorollaAxio2018Model,
  buildToyotaPremio2016Model,
} from './sedans2016_2018';
import {
  NpcRole,
  PlayerWardrobe,
  VehicleCustomization,
  VehicleKind,
  VehicleVariantName,
  WeaponId,
} from './types';
import {
  buildToyotaAllionModel,
  createAutomotivePaintMat,
  createCustomPlateTexture,
  createHeadlightBeamMat,
  makeCustomWheel,
} from './vehicleShared';

const sharedStdMatCache = new Map<string, THREE.MeshStandardMaterial>();
function getSharedStdMat(
  key: string,
  params: THREE.MeshStandardMaterialParameters,
): THREE.MeshStandardMaterial {
  let mat = sharedStdMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial(params);
    mat.userData.sharedAsset = true;
    sharedStdMatCache.set(key, mat);
  }
  return mat;
}

const sharedBasicMatCache = new Map<string, THREE.MeshBasicMaterial>();
function getSharedBasicMat(
  key: string,
  params: THREE.MeshBasicMaterialParameters,
): THREE.MeshBasicMaterial {
  let mat = sharedBasicMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial(params);
    mat.userData.sharedAsset = true;
    sharedBasicMatCache.set(key, mat);
  }
  return mat;
}

const sharedPhysMatCache = new Map<string, THREE.MeshPhysicalMaterial>();
function getSharedPhysMat(
  key: string,
  params: THREE.MeshPhysicalMaterialParameters,
): THREE.MeshPhysicalMaterial {
  let mat = sharedPhysMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshPhysicalMaterial(params);
    mat.userData.sharedAsset = true;
    sharedPhysMatCache.set(key, mat);
  }
  return mat;
}

function getSharedPlateBasicMat(plateTex: THREE.CanvasTexture): THREE.MeshBasicMaterial {
  return getSharedBasicMat(`plate:${plateTex.uuid}`, { map: plateTex });
}

interface MergedMeshBucket {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
}

export interface CharacterRig {
  group: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  phaseOffset: number;
  shirtMat?: THREE.MeshStandardMaterial;
  pantsMat?: THREE.MeshStandardMaterial;
  panjabiSkirt?: THREE.Mesh;
  cricketCap?: THREE.Group;
  whiteTopi?: THREE.Mesh;
  racingHelmet?: THREE.Group;
  sunglasses?: THREE.Group;
  courierBag?: THREE.Group;
  sportsPack?: THREE.Group;
  fishingRod?: THREE.Group;
  carryBox?: THREE.Mesh;
  armorVest?: THREE.Mesh;
  gangBandana?: THREE.Mesh;
  batonHolster?: THREE.Mesh;
  lathiMesh?: THREE.Group;
  batMesh?: THREE.Group;
  stunnerMesh?: THREE.Group;
  blasterMesh?: THREE.Group;
  launcherMesh?: THREE.Group;
  heldFood?: {
    fuchka: THREE.Group;
    jilapi: THREE.Group;
    cha: THREE.Group;
  };
  heldPhone?: THREE.Group;
}

export interface CharacterStyle {
  role: NpcRole | 'player';
  variant?: number;
  gangColorHex?: number;
  isGangLeader?: boolean;
}

const SKIN_TONES = [0xa67352, 0x946143, 0xb88462, 0x82543a];
const SHIRT_COLORS = [0x2b6cb0, 0xd97706, 0x15803d, 0xb91c1c, 0x6d28d9, 0x0f766e, 0xe5e7eb];
const PANTS_COLORS = [0x1f2937, 0x334155, 0x451a03, 0x1e3a5f, 0x3f3f46];

export function createCharacterModel(
  mats: MaterialLibrary,
  style: CharacterStyle,
): CharacterRig {
  const v = style.variant ?? 0;
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  group.add(shadow);

  const skinColor = SKIN_TONES[v % SKIN_TONES.length];
  let shirtColor = SHIRT_COLORS[v % SHIRT_COLORS.length];
  let pantsColor = PANTS_COLORS[v % PANTS_COLORS.length];

  if (style.role === 'player') {
    shirtColor = 0x14532d;
    pantsColor = 0x1e293b;
  } else if (style.role === 'police') {
    shirtColor = 0x1e3a8a;
    pantsColor = 0x0f172a;
  } else if (style.role === 'bodybuilder') {
    shirtColor = [0xdc2626, 0x18181b, 0x0284c7, 0xea580c][v % 4];
    pantsColor = 0x111827;
  } else if (style.role === 'gang_member') {
    shirtColor = style.gangColorHex ?? 0xe11d48;
    pantsColor = 0x111827;
  } else if (style.role === 'student') {
    shirtColor = 0xf3f4f6;
    pantsColor = 0x172554;
  } else if (style.role === 'office_worker') {
    shirtColor = [0xbfdbfe, 0xf8fafc, 0xd1d5db][v % 3];
    pantsColor = 0x111827;
  } else if (style.role === 'rickshaw_puller') {
    shirtColor = [0xe2e8f0, 0x93c5fd, 0xfde047][v % 3];
    pantsColor = [0x1e3a8a, 0x7f1d1d, 0x064e3b][v % 3];
  }

  const isPlayer = style.role === 'player';
  const skinMat = getSharedStdMat(`skin:${skinColor}`, { color: skinColor, roughness: 0.58, metalness: 0.02 });
  const shirtMat = isPlayer
    ? new THREE.MeshStandardMaterial({
        color: shirtColor,
        map: mats.fabricSet.map,
        normalMap: mats.fabricSet.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: mats.fabricSet.roughnessMap,
        roughness: 0.92,
        metalness: 0.01,
      })
    : getSharedStdMat(`shirt:${shirtColor}:${mats.fabricSet.map.uuid}`, {
        color: shirtColor,
        map: mats.fabricSet.map,
        normalMap: mats.fabricSet.normalMap,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughness: 0.9,
        metalness: 0.01,
      });
  const pantsMat = isPlayer
    ? new THREE.MeshStandardMaterial({
        color: pantsColor,
        map: mats.fabricSet.map,
        normalMap: mats.fabricSet.normalMap,
        normalScale: new THREE.Vector2(0.6, 0.6),
        roughnessMap: mats.fabricSet.roughnessMap,
        roughness: 0.95,
        metalness: 0.01,
      })
    : getSharedStdMat(`pants:${pantsColor}:${mats.fabricSet.map.uuid}`, {
        color: pantsColor,
        map: mats.fabricSet.map,
        normalMap: mats.fabricSet.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.94,
        metalness: 0.01,
      });
  const shoeMat = getSharedStdMat('char:shoe', { color: 0x18181b, roughness: 0.52, metalness: 0.12 });
  const soleMat = getSharedStdMat('char:sole', { color: 0x3f3f46, roughness: 0.88 });
  const buckleMat = getSharedStdMat('char:buckle', { color: 0xd4af37, roughness: 0.25, metalness: 0.88 });
  const hairMat = getSharedStdMat('char:hair', { color: 0x151417, roughness: 0.78, metalness: 0.05 });

  const hips = new THREE.Group();
  hips.position.y = 0.88;
  group.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.14, 4, 8), pantsMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.85, 1, 0.72);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Waistband belt & metallic buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.045, 10), shoeMat);
  belt.scale.set(1.06, 1, 0.7);
  belt.position.y = 0.055;
  hips.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.04, 0.02), buckleMat);
  buckle.position.set(0, 0.055, 0.122);
  hips.add(buckle);

  const torso = new THREE.Group();
  torso.position.y = 0.07;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.155, 0.5, 10), shirtMat);
  chest.scale.set(1.12, 1, 0.68);
  chest.position.y = 0.27;
  chest.castShadow = true;
  torso.add(chest);

  // Shirt front button placket + small buttons + tucked hem crease
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.012), shirtMat);
  placket.position.set(0, 0.28, 0.13);
  torso.add(placket);
  for (let b = 0; b < 4; b++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 5), soleMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.15 + b * 0.1, 0.138);
    torso.add(btn);
  }

  const shoulderBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.28, 4, 7), shirtMat);
  shoulderBar.rotation.z = Math.PI / 2;
  shoulderBar.position.y = 0.48;
  shoulderBar.castShadow = true;
  torso.add(shoulderBar);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 5, 10), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.53;
  torso.add(collar);
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.022), shirtMat);
    lapel.position.set(side * 0.045, 0.505, 0.082);
    lapel.rotation.z = side * -0.45;
    torso.add(lapel);
  }

  let batonHolster: THREE.Mesh | undefined;
  if (style.role === 'student') {
    const packColor = v % 2 === 0 ? 0xdc2626 : 0x2563eb;
    const packMat = getSharedStdMat(`char:pack:${packColor}`, {
      color: packColor,
      roughness: 0.72,
    });
    const backpack = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.18, 4, 7), packMat);
    backpack.scale.set(1.1, 1, 0.55);
    backpack.position.set(0, 0.29, -0.15);
    backpack.castShadow = true;
    torso.add(backpack);
  } else if (style.role === 'rickshaw_puller' || style.role === 'vendor') {
    const gamchaMat = getSharedStdMat('char:gamcha', { color: 0xc81e1e, roughness: 0.9 });
    const gamcha = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.34, 4, 6), gamchaMat);
    gamcha.position.set(0.13, 0.33, 0.04);
    gamcha.rotation.z = 0.12;
    torso.add(gamcha);
  } else if (style.role === 'office_worker') {
    const bagMat = getSharedStdMat('char:officeBag', { color: 0x292524, roughness: 0.45, metalness: 0.15 });
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.016, 5, 12), bagMat);
    strap.rotation.y = Math.PI / 4;
    strap.position.set(0, 0.27, 0);
    torso.add(strap);
  } else if (style.role === 'police') {
    const badgeChest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.02), buckleMat);
    badgeChest.position.set(-0.085, 0.36, 0.132);
    batonHolster = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.26, 6), shoeMat);
    batonHolster.position.set(0.185, -0.04, 0.02);
    hips.add(batonHolster);
    const epL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.055), buckleMat);
    epL.position.set(-0.17, 0.54, 0);
    const epR = epL.clone();
    epR.position.x = 0.17;
    torso.add(badgeChest, epL, epR);
  } else if (style.role === 'bodybuilder') {
    torso.scale.set(1.24, 1.05, 1.2);
  } else if (style.role === 'gang_member') {
    if (style.isGangLeader) {
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 5, 12), buckleMat);
      chain.rotation.x = Math.PI / 2.4;
      chain.position.set(0, 0.48, 0.04);
      torso.add(chain);
    }
  }

  const head = new THREE.Group();
  head.position.y = 0.56;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.1, 8), skinMat);
  neck.position.y = 0.03;
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.128, 10, 8), skinMat);
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.position.y = 0.195;
  cranium.castShadow = true;
  head.add(cranium);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), skinMat);
  jaw.scale.set(0.92, 0.85, 0.96);
  jaw.position.set(0, 0.13, 0.025);
  head.add(jaw);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), skinMat);
    ear.scale.set(0.45, 0.95, 0.7);
    ear.position.set(side * 0.118, 0.185, -0.005);
    head.add(ear);
  }

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.052, 5), skinMat);
  nose.rotation.x = Math.PI / 2.2;
  nose.position.set(0, 0.185, 0.125);
  head.add(nose);

  const scleraMat = getSharedBasicMat('char:sclera', { color: 0xf8fafc });
  const irisMat = getSharedBasicMat('char:iris', { color: 0x1c1411 });

  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 5), scleraMat);
    sclera.scale.set(1.15, 0.75, 0.55);
    sclera.position.set(side * 0.044, 0.21, 0.112);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.009, 5, 4), irisMat);
    iris.position.set(side * 0.044, 0.21, 0.121);
    head.add(iris);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.032, 3, 5), hairMat);
    brow.rotation.z = Math.PI / 2 + side * -0.08;
    brow.position.set(side * 0.045, 0.236, 0.114);
    head.add(brow);
  }

  const lipMat = getSharedStdMat('char:lip', { color: 0x733c36, roughness: 0.65 });
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.036, 3, 5), lipMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, 0.132, 0.113);
  head.add(mouth);

  if ((style.role === 'shopkeeper' || style.role === 'rickshaw_puller') && v % 2 === 0) {
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.042, 3, 5), hairMat);
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, 0.15, 0.118);
    head.add(stache);
  }

  // Sculpted layered hair cap + side temples + top hair crest
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.134, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hairCap.scale.set(0.94, 1.05, 1.0);
  hairCap.rotation.x = -0.18;
  hairCap.position.set(0, 0.205, -0.006);
  const hairCrest = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), hairMat);
  hairCrest.scale.set(0.92, 0.55, 1.15);
  hairCrest.position.set(0, 0.295, 0.02);
  head.add(hairCap, hairCrest);
  for (const side of [-1, 1]) {
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.075, 0.055), hairMat);
    temple.position.set(side * 0.114, 0.215, 0.025);
    head.add(temple);
  }

  if (style.role === 'shopkeeper' && v % 2 === 0) {
    const topiMat = getSharedStdMat('char:topi', { color: 0xf8fafc, roughness: 0.8 });
    const topi = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.125, 0.075, 10), topiMat);
    topi.position.set(0, 0.305, -0.005);
    head.add(topi);
  } else if (style.role === 'police') {
    const capNavyMat = getSharedStdMat('char:policeCap', { color: 0x0f172a, roughness: 0.6 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.122, 0.085, 12), capNavyMat);
    crown.position.set(0, 0.31, 0);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.016, 12, 1, false, -0.85, 1.7), shoeMat);
    visor.position.set(0, 0.27, 0.04);
    const capBadge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.018), buckleMat);
    capBadge.position.set(0, 0.31, 0.135);
    head.add(crown, visor, capBadge);
  } else if (style.role === 'gang_member') {
    const bandColor = style.gangColorHex ?? 0xe11d48;
    const bandMat = getSharedStdMat(`char:gangBand:${bandColor}`, { color: bandColor, roughness: 0.72 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.02, 5, 14), bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.255, 0);
    head.add(band);
    if (style.isGangLeader) {
      const shadeMat = getSharedStdMat('char:leaderShades', { color: 0x09090b, roughness: 0.2, metalness: 0.7 });
      for (const sx of [-0.044, 0.044]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.034, 0.014), shadeMat);
        lens.position.set(sx, 0.208, 0.125);
        head.add(lens);
      }
    }
  }

  const makeArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * (style.role === 'bodybuilder' ? 0.28 : 0.255), 0.47, 0);
    if (style.role === 'bodybuilder') {
      armPivot.scale.set(1.24, 1.02, 1.24);
    }
    torso.add(armPivot);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.056, 0.16, 4, 7),
      style.role === 'bodybuilder' ? skinMat : shirtMat,
    );
    upperArm.position.y = -0.11;
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    // Rolled sleeve cuff ring + spherical elbow joint cap
    const sleeveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.059, 0.032, 8), shirtMat);
    sleeveCuff.position.y = -0.18;
    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 5), skinMat);
    elbowCap.position.y = -0.215;
    armPivot.add(sleeveCuff, elbowCap);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.2, 4, 7), skinMat);
    forearm.position.y = -0.32;
    forearm.castShadow = true;
    armPivot.add(forearm);

    if (side === -1) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.022, 8), shoeMat);
      watch.position.y = -0.41;
      armPivot.add(watch);
    }

    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), skinMat);
    fist.position.y = -0.46;
    armPivot.add(fist);

    return armPivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.115, -0.04, 0);
    hips.add(legPivot);

    const legR = style.role === 'rickshaw_puller' ? 0.074 : 0.07;
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(legR, 0.28, 4, 7), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    legPivot.add(thigh);

    // Knee joint cap + cuffed hem / lungi fold
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 6, 5), style.role === 'rickshaw_puller' ? skinMat : pantsMat);
    kneeCap.position.y = -0.375;
    legPivot.add(kneeCap);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.056, 0.27, 4, 7),
      style.role === 'rickshaw_puller' ? skinMat : pantsMat,
    );
    shin.position.y = -0.54;
    shin.castShadow = true;
    legPivot.add(shin);

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.1, 4, 7), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.775, 0.045);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.024, 0.21), soleMat);
    sole.position.set(0, -0.82, 0.045);
    legPivot.add(shoe, sole);

    return legPivot;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Player-specific wearable wardrobe props & interactive activity props (fishing rod + delivery box)
  let panjabiSkirt: THREE.Mesh | undefined;
  let cricketCap: THREE.Group | undefined;
  let whiteTopi: THREE.Mesh | undefined;
  let racingHelmet: THREE.Group | undefined;
  let sunglasses: THREE.Group | undefined;
  let courierBag: THREE.Group | undefined;
  let sportsPack: THREE.Group | undefined;
  let fishingRod: THREE.Group | undefined;
  let carryBox: THREE.Mesh | undefined;

  if (style.role === 'player') {
    panjabiSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.215, 0.34, 14), shirtMat);
    panjabiSkirt.scale.set(1.08, 1, 0.72);
    panjabiSkirt.position.y = -0.09;
    panjabiSkirt.visible = false;
    torso.add(panjabiSkirt);

    // 1. Cricket / Street Cap
    cricketCap = new THREE.Group();
    const capMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.7 });
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.139, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capMat,
    );
    capCrown.position.set(0, 0.215, 0);
    const capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.018, 12, 1, false, -0.9, 1.8), capMat);
    capVisor.position.set(0, 0.23, 0.05);
    cricketCap.add(capCrown, capVisor);
    cricketCap.visible = false;
    head.add(cricketCap);

    // 2. White Topi
    const topiMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
    whiteTopi = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.128, 0.08, 16), topiMat);
    whiteTopi.position.set(0, 0.31, -0.005);
    whiteTopi.visible = false;
    head.add(whiteTopi);

    // 3. Racing / Motorbike Helmet
    racingHelmet = new THREE.Group();
    const helmShellMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      roughness: 0.18,
      metalness: 0.25,
      clearcoat: 0.9,
    });
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.7,
      clearcoat: 1.0,
    });
    const helmShell = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), helmShellMat);
    helmShell.position.set(0, 0.215, 0);
    const helmVisor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.162, 0.162, 0.095, 14, 1, true, -0.85, 1.7),
      visorMat,
    );
    helmVisor.position.set(0, 0.21, 0.015);
    racingHelmet.add(helmShell, helmVisor);
    racingHelmet.visible = false;
    head.add(racingHelmet);

    // 4. Aviator Sunglasses
    sunglasses = new THREE.Group();
    const shadeMat = new THREE.MeshPhysicalMaterial({ color: 0x09090b, roughness: 0.12, metalness: 0.65, clearcoat: 0.9 });
    for (const sx of [-0.044, 0.044]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.036, 0.014), shadeMat);
      lens.position.set(sx, 0.208, 0.126);
      sunglasses.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.01), buckleMat);
    bridge.position.set(0, 0.215, 0.128);
    sunglasses.add(bridge);
    sunglasses.visible = false;
    head.add(sunglasses);

    // 5. Courier Sling Bag
    courierBag = new THREE.Group();
    const cBagMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 });
    const cPack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.18), cBagMat);
    cPack.position.set(0, 0.27, -0.2);
    cPack.castShadow = true;
    const cStrap = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.016, 6, 16), shoeMat);
    cStrap.rotation.y = Math.PI / 4;
    cStrap.position.set(0, 0.28, 0);
    courierBag.add(cPack, cStrap);
    courierBag.visible = false;
    torso.add(courierBag);

    // 6. Sports Backpack
    sportsPack = new THREE.Group();
    const sPackMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.68 });
    const sPack = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.19, 6, 10), sPackMat);
    sPack.scale.set(1.12, 1, 0.56);
    sPack.position.set(0, 0.29, -0.155);
    sPack.castShadow = true;
    sportsPack.add(sPack);
    sportsPack.visible = false;
    torso.add(sportsPack);

    // 7. Fishing Rod attached to Right Hand
    fishingRod = new THREE.Group();
    fishingRod.position.set(0, -0.46, 0.04);
    const rodHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.35, 8), shoeMat);
    rodHandle.rotation.x = Math.PI / 2.6;
    rodHandle.position.set(0, 0.04, 0.12);
    const rodBlank = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.014, 1.9, 8), buckleMat);
    rodBlank.rotation.x = Math.PI / 2.6;
    rodBlank.position.set(0, 0.36, 0.92);
    fishingRod.add(rodHandle, rodBlank);
    fishingRod.visible = false;
    rightArm.add(fishingRod);

    // 8. Carried Delivery Parcel Box
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xc28e5c, roughness: 0.8 });
    carryBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.28), boxMat);
    carryBox.position.set(0, 0.22, 0.26);
    carryBox.castShadow = true;
    carryBox.visible = false;
    torso.add(carryBox);
  }

  let armorVest: THREE.Mesh | undefined;
  let gangBandana: THREE.Mesh | undefined;
  let lathiMesh: THREE.Group | undefined;
  let batMesh: THREE.Group | undefined;
  let stunnerMesh: THREE.Group | undefined;
  let blasterMesh: THREE.Group | undefined;
  let launcherMesh: THREE.Group | undefined;

  if (style.role === 'player') {
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.18 });
    armorVest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.3), vestMat);
    armorVest.position.set(0, 0.29, 0.005);
    armorVest.visible = false;
    torso.add(armorVest);

    const gangBandMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 });
    gangBandana = new THREE.Mesh(new THREE.TorusGeometry(0.129, 0.018, 5, 14), gangBandMat);
    gangBandana.rotation.x = Math.PI / 2;
    gangBandana.position.set(0, 0.252, 0);
    gangBandana.visible = false;
    head.add(gangBandana);

    // Arcade Weapon Props (attached to rightArm at hand level, hidden until equipped)
    lathiMesh = new THREE.Group();
    lathiMesh.position.set(0, -0.45, 0.04);
    const lathiStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.022, 1.08, 8),
      getSharedStdMat('wpn:bamboo', { color: 0xb48a46, roughness: 0.72 }),
    );
    lathiStick.rotation.x = Math.PI / 2.2;
    lathiStick.position.set(0, 0.06, 0.42);
    lathiMesh.add(lathiStick);
    lathiMesh.visible = false;
    rightArm.add(lathiMesh);

    batMesh = new THREE.Group();
    batMesh.position.set(0, -0.45, 0.04);
    const batGrip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, 0.28, 7),
      getSharedStdMat('wpn:grip', { color: 0x18181b, roughness: 0.85 }),
    );
    batGrip.rotation.x = Math.PI / 2.1;
    batGrip.position.set(0, 0.02, 0.12);
    const batBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.105, 0.038, 0.62),
      getSharedStdMat('wpn:willow', { color: 0xd6b077, roughness: 0.64 }),
    );
    batBlade.rotation.x = -0.14;
    batBlade.position.set(0, 0.09, 0.54);
    batMesh.add(batGrip, batBlade);
    batMesh.visible = false;
    rightArm.add(batMesh);

    stunnerMesh = new THREE.Group();
    stunnerMesh.position.set(0, -0.45, 0.04);
    const stunShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.026, 0.68, 8),
      getSharedStdMat('wpn:stunDark', { color: 0x0f172a, roughness: 0.4, metalness: 0.6 }),
    );
    stunShaft.rotation.x = Math.PI / 2.1;
    stunShaft.position.set(0, 0.04, 0.28);
    const stunTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.14, 8),
      getSharedStdMat('wpn:stunTip', { color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9 }),
    );
    stunTip.rotation.x = Math.PI / 2.1;
    stunTip.position.set(0, 0.09, 0.62);
    stunnerMesh.add(stunShaft, stunTip);
    stunnerMesh.visible = false;
    rightArm.add(stunnerMesh);

    blasterMesh = new THREE.Group();
    blasterMesh.position.set(0, -0.46, 0.05);
    const blasterBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.11, 0.34),
      getSharedStdMat('wpn:blaster', { color: 0x0284c7, roughness: 0.36, metalness: 0.45 }),
    );
    blasterBody.position.set(0, 0.05, 0.16);
    const blasterGrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.065), shoeMat);
    blasterGrip.position.set(0, -0.02, 0.04);
    const blasterMuzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.08, 8),
      getSharedStdMat('wpn:blasterGlow', { color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.8 }),
    );
    blasterMuzzle.rotation.x = Math.PI / 2;
    blasterMuzzle.position.set(0, 0.06, 0.35);
    blasterMesh.add(blasterBody, blasterGrip, blasterMuzzle);
    blasterMesh.visible = false;
    rightArm.add(blasterMesh);

    launcherMesh = new THREE.Group();
    launcherMesh.position.set(0, -0.44, 0.05);
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.56, 10),
      getSharedStdMat('wpn:launcher', { color: 0xb91c1c, roughness: 0.4, metalness: 0.4 }),
    );
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.08, 0.24);
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.064, 0.07, 10),
      getSharedStdMat('wpn:launcherRing', { color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.65 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.08, 0.5);
    launcherMesh.add(tube, ring);
    launcherMesh.visible = false;
    rightArm.add(launcherMesh);
  } else if (style.role === 'police') {
    // Non-graphic patrol baton (lathi) for 1-3★ enforcement
    lathiMesh = new THREE.Group();
    lathiMesh.position.set(0, -0.45, 0.04);
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.18, 6),
      getSharedStdMat('police:batonGrip', { color: 0x09090b, roughness: 0.9 }),
    );
    grip.rotation.x = Math.PI / 2.15;
    grip.position.set(0, 0.02, 0.09);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.019, 0.021, 0.62, 7),
      getSharedStdMat('police:batonShaft', { color: 0x1e293b, roughness: 0.42, metalness: 0.45 }),
    );
    shaft.rotation.x = Math.PI / 2.15;
    shaft.position.set(0, 0.06, 0.42);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.021, 6, 6),
      getSharedStdMat('police:batonCap', { color: 0x64748b, roughness: 0.3, metalness: 0.7 }),
    );
    cap.position.set(0, 0.095, 0.72);
    lathiMesh.add(grip, shaft, cap);
    lathiMesh.visible = false;
    rightArm.add(lathiMesh);

    // Non-lethal glowing shock baton for 4-5★ rapid-response enforcement
    stunnerMesh = new THREE.Group();
    stunnerMesh.position.set(0, -0.45, 0.04);
    const sShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.023, 0.025, 0.56, 7),
      getSharedStdMat('wpn:stunDark', { color: 0x0f172a, roughness: 0.4, metalness: 0.6 }),
    );
    sShaft.rotation.x = Math.PI / 2.12;
    sShaft.position.set(0, 0.04, 0.28);
    const sTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.14, 7),
      getSharedStdMat('wpn:stunTip', { color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.0 }),
    );
    sTip.rotation.x = Math.PI / 2.12;
    sTip.position.set(0, 0.085, 0.58);
    stunnerMesh.add(sShaft, sTip);
    stunnerMesh.visible = false;
    rightArm.add(stunnerMesh);
  } else {
    // Lightweight shared-material bandana accent for gang members (and revealed when a civilian is recruited)
    const bandColorNum = style.role === 'gang_member' ? (style.gangColorHex ?? 0x16a34a) : 0x16a34a;
    const npcBandMat = getSharedStdMat(`gangBand:${bandColorNum.toString(16)}`, {
      color: bandColorNum,
      roughness: 0.55,
      metalness: 0.08,
    });
    gangBandana = new THREE.Mesh(
      new THREE.TorusGeometry(0.132, style.isGangLeader ? 0.022 : 0.017, 5, 12),
      npcBandMat,
    );
    gangBandana.rotation.x = Math.PI / 2;
    gangBandana.position.set(0, 0.252, 0);
    gangBandana.visible = style.role === 'gang_member';
    head.add(gangBandana);

    if (style.role === 'gang_member' && style.isGangLeader) {
      const crest = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.04, 0.02),
        getSharedStdMat('gangBand:leaderGold', { color: 0xfacc15, roughness: 0.28, metalness: 0.78 }),
      );
      crest.position.set(0, 0.134, 0);
      gangBandana.add(crest);
    }
  }

  // Held Street Food Props (Fuchka plate, Jilapi spiral plate, Cha cup) attached to player's right hand
  let heldFood: CharacterRig['heldFood'];
  if (style.role === 'player') {
    const foodAnchor = new THREE.Group();
    foodAnchor.position.set(0.0, -0.54, 0.08);
    const plateMat = getSharedStdMat('food:plate', { color: 0xf5f0e6, roughness: 0.85 });
    const fuchkaMat = getSharedStdMat('food:fuchka', { color: 0xd98a2b, roughness: 0.68 });
    const tokMat = getSharedStdMat('food:tok', { color: 0x451a03, roughness: 0.18 });
    const jilapiMat = getSharedStdMat('food:jilapi', {
      color: 0xf97316,
      emissive: 0x9a3412,
      emissiveIntensity: 0.16,
      roughness: 0.18,
    });
    const cupMat = getSharedStdMat('food:clayCup', { color: 0xb45309, roughness: 0.82 });
    const teaMat = getSharedStdMat('food:milkTea', { color: 0xc27c3e, roughness: 0.14 });

    const fuchkaGroup = new THREE.Group();
    const fPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.022, 10), plateMat);
    fuchkaGroup.add(fPlate);
    const fOffsets: [number, number, number][] = [
      [-0.036, 0.03, -0.024],
      [0.036, 0.03, -0.022],
      [-0.03, 0.03, 0.032],
      [0.034, 0.03, 0.03],
      [0, 0.062, 0.004],
    ];
    for (const [fx, fy, fz] of fOffsets) {
      const puri = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 7), fuchkaMat);
      puri.position.set(fx, fy, fz);
      fuchkaGroup.add(puri);
    }
    const tokCup = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.032, 8), tokMat);
    tokCup.position.set(0, 0.026, -0.06);
    fuchkaGroup.add(tokCup);
    fuchkaGroup.visible = false;

    const jilapiGroup = new THREE.Group();
    const jPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.075, 0.02, 10), plateMat);
    jilapiGroup.add(jPlate);
    for (const [r, tube, jy] of [
      [0.052, 0.014, 0.028],
      [0.028, 0.013, 0.034],
      [0.044, 0.013, 0.052],
    ]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 7, 14), jilapiMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = jy;
      jilapiGroup.add(ring);
    }
    jilapiGroup.visible = false;

    const chaGroup = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.034, 0.098, 10), cupMat);
    cup.position.y = 0.03;
    const teaTop = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.008, 10), teaMat);
    teaTop.position.y = 0.078;
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.052, 0.012, 10), plateMat);
    saucer.position.y = -0.02;
    chaGroup.add(cup, teaTop, saucer);
    chaGroup.visible = false;

    foodAnchor.add(fuchkaGroup, jilapiGroup, chaGroup);
    rightArm.add(foodAnchor);
    heldFood = { fuchka: fuchkaGroup, jilapi: jilapiGroup, cha: chaGroup };
  }

  let heldPhone: THREE.Group | undefined;
  if (style.role === 'player') {
    heldPhone = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.014, 0.165),
      getSharedStdMat('phone:body', { color: 0x111827, roughness: 0.25, metalness: 0.65 }),
    );
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.073, 0.148),
      getSharedBasicMat('phone:screen', { color: 0x38bdf8 }),
    );
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.008;
    const camBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.004, 0.022),
      getSharedStdMat('phone:camBar', { color: 0x090d16, roughness: 0.2, metalness: 0.8 }),
    );
    camBar.position.set(-0.015, -0.008, -0.055);
    heldPhone.add(body, screen, camBar);
    heldPhone.position.set(-0.02, -0.58, 0.08);
    heldPhone.rotation.set(0.35, -0.15, 0.12);
    heldPhone.visible = false;
    rightArm.add(heldPhone);
  }

  // Merge static sub-parts inside each articulated limb while keeping animation & wardrobe toggles intact
  mergeStaticGroupMeshes(leftArm, { disposeSourceGeometries: true });
  mergeStaticGroupMeshes(rightArm, {
    exclude: [
      fishingRod,
      lathiMesh,
      batMesh,
      stunnerMesh,
      blasterMesh,
      launcherMesh,
      heldFood?.fuchka.parent,
      heldPhone,
    ].filter(Boolean) as THREE.Object3D[],
    disposeSourceGeometries: true,
  });
  mergeStaticGroupMeshes(leftLeg, { disposeSourceGeometries: true });
  mergeStaticGroupMeshes(rightLeg, { disposeSourceGeometries: true });
  mergeStaticGroupMeshes(head, {
    exclude: [cricketCap, whiteTopi, racingHelmet, sunglasses, gangBandana].filter(Boolean) as THREE.Object3D[],
    disposeSourceGeometries: true,
  });
  mergeStaticGroupMeshes(torso, {
    exclude: [
      head,
      leftArm,
      rightArm,
      panjabiSkirt,
      courierBag,
      sportsPack,
      carryBox,
      armorVest,
    ].filter(Boolean) as THREE.Object3D[],
    disposeSourceGeometries: true,
  });
  mergeStaticGroupMeshes(hips, {
    exclude: [torso, leftLeg, rightLeg, batonHolster].filter(Boolean) as THREE.Object3D[],
    disposeSourceGeometries: true,
  });

  return {
    group,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    phaseOffset: Math.random() * Math.PI * 2,
    shirtMat,
    pantsMat,
    panjabiSkirt,
    cricketCap,
    whiteTopi,
    racingHelmet,
    sunglasses,
    courierBag,
    sportsPack,
    fishingRod,
    carryBox,
    armorVest,
    gangBandana,
    batonHolster,
    lathiMesh,
    batMesh,
    stunnerMesh,
    blasterMesh,
    launcherMesh,
    heldFood,
    heldPhone,
  };
}

export function applyPlayerWardrobe(rig: CharacterRig, wardrobe: PlayerWardrobe): void {
  if (!rig.shirtMat || !rig.pantsMat) return;
  let shirtHex = 0x14532d;
  let pantsHex = 0x1e293b;
  let showSkirt = false;

  if (wardrobe.outfit === 'white_panjabi') {
    shirtHex = 0xf8fafc;
    pantsHex = 0xe2e8f0;
    showSkirt = true;
  } else if (wardrobe.outfit === 'royal_blue_panjabi') {
    shirtHex = 0x1d4ed8;
    pantsHex = 0xf1f5f9;
    showSkirt = true;
  } else if (wardrobe.outfit === 'crimson_jersey') {
    shirtHex = 0xdc2626;
    pantsHex = 0x0f172a;
  } else if (wardrobe.outfit === 'emerald_jersey') {
    shirtHex = 0x059669;
    pantsHex = 0x111827;
  } else if (wardrobe.outfit === 'denim_jacket') {
    shirtHex = 0x2563eb;
    pantsHex = 0x1e293b;
  }

  rig.shirtMat.color.setHex(shirtHex);
  rig.pantsMat.color.setHex(pantsHex);
  if (rig.panjabiSkirt) rig.panjabiSkirt.visible = showSkirt;
  if (rig.cricketCap) rig.cricketCap.visible = wardrobe.hat === 'cricket_cap';
  if (rig.whiteTopi) rig.whiteTopi.visible = wardrobe.hat === 'white_topi';
  if (rig.racingHelmet) rig.racingHelmet.visible = wardrobe.hat === 'racing_helmet';
  if (rig.sunglasses) rig.sunglasses.visible = wardrobe.eyewear === 'aviator_shades';
  if (rig.courierBag) rig.courierBag.visible = wardrobe.backpack === 'courier_bag';
  if (rig.sportsPack) rig.sportsPack.visible = wardrobe.backpack === 'sports_pack';
}

export function applyPlayerWeaponVisual(
  rig: CharacterRig,
  weaponId: WeaponId,
  hasArmor: boolean,
): void {
  if (rig.armorVest) rig.armorVest.visible = hasArmor;
  if (rig.lathiMesh) rig.lathiMesh.visible = weaponId === 'bamboo_lathi';
  if (rig.batMesh) rig.batMesh.visible = weaponId === 'cricket_bat';
  if (rig.stunnerMesh) rig.stunnerMesh.visible = weaponId === 'shock_baton';
  if (rig.blasterMesh) {
    rig.blasterMesh.visible =
      weaponId === 'foam_blaster' ||
      weaponId === 'pulse_sidearm' ||
      weaponId === 'chrono_smg' ||
      weaponId === 'nova_scatter' ||
      weaponId === 'cobalt_carbine' ||
      weaponId === 'aero_marksman';
  }
  if (rig.launcherMesh) {
    rig.launcherMesh.visible =
      weaponId === 'pataka_launcher' || weaponId === 'zenith_launcher';
  }
}

export function setPoliceEquipment(
  rig: CharacterRig,
  mode: 'holstered' | 'baton' | 'shock_baton',
): void {
  if (rig.batonHolster) rig.batonHolster.visible = mode === 'holstered';
  if (rig.lathiMesh) rig.lathiMesh.visible = mode === 'baton';
  if (rig.stunnerMesh) rig.stunnerMesh.visible = mode === 'shock_baton';
}

export function applyPlayerGangAccent(
  rig: CharacterRig,
  created: boolean,
  colorHex: string,
  cosmeticTier: number,
): void {
  if (rig.gangBandana) {
    rig.gangBandana.visible = created && cosmeticTier >= 1;
    const mat = rig.gangBandana.material as THREE.MeshStandardMaterial;
    if (mat && mat.color) mat.color.set(colorHex);
  }
}

export function setNpcGangAccent(
  rig: CharacterRig,
  visible: boolean,
  colorHex: string,
): void {
  if (!rig.gangBandana) return;
  rig.gangBandana.visible = visible;
  const cleanKey = colorHex.replace('#', '').toLowerCase();
  rig.gangBandana.material = getSharedStdMat(`gangBand:${cleanKey}`, {
    color: new THREE.Color(colorHex).getHex(),
    roughness: 0.55,
    metalness: 0.08,
  });
}

export function setPlayerHeldFood(
  rig: CharacterRig,
  item: 'none' | 'fuchka' | 'jilapi' | 'cha',
): void {
  if (!rig.heldFood) return;
  rig.heldFood.fuchka.visible = item === 'fuchka';
  rig.heldFood.jilapi.visible = item === 'jilapi';
  rig.heldFood.cha.visible = item === 'cha';
}

export function setPlayerPhoneHeld(rig: CharacterRig, visible: boolean): void {
  if (rig.heldPhone) {
    rig.heldPhone.visible = visible;
  }
}

export function animateCharacterRig(
  rig: CharacterRig,
  speed: number,
  isGrounded: boolean,
  isSitting: boolean,
  elapsed: number,
  dt: number,
  punchProgress = 0,
  knockedDown = false,
  kickProgress = 0,
  cinematicPose:
    | 'none'
    | 'phone'
    | 'browse_phone'
    | 'talking'
    | 'surrender'
    | 'crouch'
    | 'eat'
    | 'drink'
    | 'sweep'
    | 'wave' = 'none',
  blockActive = false,
): void {
  const t = elapsed + rig.phaseOffset;
  const damp = 1 - Math.exp(-14 * dt);

  if (knockedDown) {
    rig.group.rotation.x = THREE.MathUtils.lerp(rig.group.rotation.x, -Math.PI / 2.1, damp);
    rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.25, damp);
    return;
  } else {
    rig.group.rotation.x = THREE.MathUtils.lerp(rig.group.rotation.x, 0, damp);
  }

  if (isSitting) {
    rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.56, damp);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, -1.42, damp);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, -1.42, damp);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.45, damp);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.45, damp);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.06, damp);
    rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, 0, damp);
    return;
  }

  if (!isGrounded) {
    rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.88, damp);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, -0.45, damp);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, 0.35, damp);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.9, damp);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.9, damp);
    return;
  }

  if (speed > 0.25) {
    const isRunning = speed > 4.6;
    const freq = isRunning ? 11.2 : 7.2;
    const amp = isRunning ? 0.84 : 0.54;
    const swing = Math.sin(elapsed * freq + rig.phaseOffset) * amp;
    const sway = Math.cos(elapsed * freq + rig.phaseOffset);

    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.82;
    rig.rightArm.rotation.x = swing * 0.82;
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, isRunning ? -0.14 : -0.06, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, isRunning ? 0.14 : 0.06, damp);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, isRunning ? 0.17 : 0.06, damp);
    rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, -swing * (isRunning ? 0.2 : 0.11), damp);
    rig.torso.rotation.z = THREE.MathUtils.lerp(rig.torso.rotation.z, sway * (isRunning ? 0.045 : 0.028), damp);
    rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, swing * 0.09, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, isRunning ? -0.08 : -0.02, damp);
    rig.hips.position.y = 0.88 + Math.abs(sway) * (isRunning ? 0.065 : 0.032);
    rig.hips.rotation.z = THREE.MathUtils.lerp(rig.hips.rotation.z, -sway * (isRunning ? 0.04 : 0.024), damp);
  } else {
    rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.88 + Math.sin(t * 2.0) * 0.014, damp);
    rig.hips.rotation.z = THREE.MathUtils.lerp(rig.hips.rotation.z, Math.sin(t * 0.9) * 0.012, damp);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, 0, damp);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, 0, damp);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, Math.sin(t * 1.6) * 0.035, damp);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -Math.sin(t * 1.6) * 0.035, damp);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, -0.06, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, 0.06, damp);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, Math.sin(t * 2.0) * 0.012, damp);
    rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, Math.sin(t * 0.7) * 0.025, damp);
    rig.torso.rotation.z = THREE.MathUtils.lerp(rig.torso.rotation.z, 0, damp);
    rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, Math.sin(t * 0.85) * 0.06, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, 0, damp);
  }

  if (punchProgress > 0) {
    const arc = Math.sin(punchProgress * Math.PI);
    rig.rightArm.rotation.x = -1.65 * arc;
    rig.rightArm.rotation.z = -0.32 * arc;
    rig.leftArm.rotation.x = -0.95 * arc;
    rig.torso.rotation.y = 0.58 * arc;
  } else if (blockActive) {
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -1.45, damp);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, -0.45, damp);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -1.45, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, 0.45, damp);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.14, damp);
  } else if (kickProgress > 0) {
    const arc = Math.sin(kickProgress * Math.PI);
    rig.rightLeg.rotation.x = -1.35 * arc;
    rig.torso.rotation.x = -0.24 * arc;
    rig.leftArm.rotation.x = -0.6 * arc;
  } else if (cinematicPose === 'phone') {
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -2.05, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, 0.25, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, -0.08 + Math.sin(t * 5) * 0.04, damp);
  } else if (cinematicPose === 'browse_phone') {
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -1.08 + Math.sin(t * 2.4) * 0.04, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, 0.22, damp);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.85, damp);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, -0.18, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, 0.28 + Math.sin(t * 1.8) * 0.03, damp);
  } else if (cinematicPose === 'sweep') {
    const sw = Math.sin(t * 3.8);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.92 + sw * 0.16, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, -0.15 + sw * 0.36, damp);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.78 - sw * 0.12, damp);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, 0.1 + sw * 0.26, damp);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.2, damp);
    rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, sw * 0.18, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, 0.22, damp);
  } else if (cinematicPose === 'wave') {
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -2.45, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, -0.45 + Math.sin(t * 9.5) * 0.32, damp);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.15, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, -0.04, damp);
  } else if (cinematicPose === 'talking') {
    const gesture = Math.sin(t * 4.5) * 0.25;
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.65 + gesture, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, -0.18, damp);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.35 - gesture * 0.5, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, Math.sin(t * 6) * 0.06, damp);
  } else if (cinematicPose === 'surrender') {
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -2.75, damp);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -2.75, damp);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, 0.28, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, -0.28, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, 0.14, damp);
  } else if (cinematicPose === 'eat') {
    const biteWave = Math.sin(t * 7.2) * 0.5 + 0.5;
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -1.35 - biteWave * 0.72, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, 0.28 + biteWave * 0.14, damp);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.58, damp);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, -0.14, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, 0.08 - biteWave * 0.12 + Math.sin(t * 14) * 0.025, damp);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.04, damp);
  } else if (cinematicPose === 'drink') {
    const sipWave = Math.sin(t * 4.0) * 0.5 + 0.5;
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -1.55 - sipWave * 0.52, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, 0.34, damp);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.25, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, -0.05 - sipWave * 0.14, damp);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, -0.03 * sipWave, damp);
  } else if (cinematicPose === 'crouch') {
    rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.62, damp);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, -0.85, damp);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, -0.85, damp);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.28, damp);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.9, damp);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.9, damp);
  } else {
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, 0, damp);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, 0, damp);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, 0, damp);
    if (speed <= 0.25) rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, 0, damp);
  }
}

export interface VehicleModel {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots?: THREE.Group[];
  headlightMats?: THREE.MeshStandardMaterial[];
  brakeLightMats?: THREE.MeshStandardMaterial[];
  leftIndicatorMats?: THREE.MeshStandardMaterial[];
  rightIndicatorMats?: THREE.MeshStandardMaterial[];
  doorPivot?: THREE.Group;
  driverGroup?: THREE.Group;
  policeLightbar?: {
    red: THREE.Mesh;
    blue: THREE.Mesh;
    redGlow?: THREE.Mesh;
    blueGlow?: THREE.Mesh;
  };
  length: number;
  width: number;
}

function extrudeSideProfile(
  points: [number, number][],
  width: number,
  bevel = 0.06,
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

/**
 * Solid manifold arched canopy shell extruded along Z (centered on X and Z, y=0 at bottom eaves).
 * Guarantees outward-facing normals and full thickness from every camera angle.
 */
function createArchedCanopyGeometry(
  width: number,
  archHeight: number,
  length: number,
  thickness = 0.045,
  segments = 16,
): THREE.ExtrudeGeometry {
  const halfW = width * 0.5;
  const innerHalfW = Math.max(0.05, halfW - thickness);
  const innerH = Math.max(0.03, archHeight - thickness);
  const shape = new THREE.Shape();

  // Outer arch from left eave (-halfW, 0) over crown (0, archHeight) to right eave (+halfW, 0)
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = Math.PI * (1 - t); // PI -> 0
    const x = Math.cos(a) * halfW;
    const y = Math.sin(a) * archHeight;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  // Return along inner ceiling surface from right (+innerHalfW, 0) to left (-innerHalfW, 0)
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const a = Math.PI * (1 - t);
    shape.lineTo(Math.cos(a) * innerHalfW, Math.sin(a) * innerH);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 2,
    steps: 1,
  });
  geo.translate(0, 0, -length * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Solid curved wheel fender wrapping over a tire whose axle runs along X.
 * Angles are in the Z-Y plane: 0 = +Z (front), PI/2 = +Y (top), PI = -Z (rear).
 */
function createWheelFenderGeometry(
  radius: number,
  width: number,
  thickness: number,
  startAngle: number,
  endAngle: number,
  segments = 12,
): THREE.ExtrudeGeometry {
  const outerR = radius + thickness;
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const a = startAngle + (i / segments) * (endAngle - startAngle);
    const px = Math.cos(a) * outerR;
    const py = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  for (let i = segments; i >= 0; i--) {
    const a = startAngle + (i / segments) * (endAngle - startAngle);
    shape.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 4-bar perimeter rubber/metal frame around a windshield so glass never z-fights with a solid backing slab.
 */
function createWindshieldFrameGroup(
  width: number,
  height: number,
  border: number,
  depth: number,
  material: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(width + border * 2, border, depth), material);
  top.position.y = (height + border) * 0.5;
  const bot = new THREE.Mesh(new THREE.BoxGeometry(width + border * 2, border, depth), material);
  bot.position.y = -(height + border) * 0.5;
  const left = new THREE.Mesh(new THREE.BoxGeometry(border, height, depth), material);
  left.position.x = -(width + border) * 0.5;
  const right = new THREE.Mesh(new THREE.BoxGeometry(border, height, depth), material);
  right.position.x = (width + border) * 0.5;
  g.add(top, bot, left, right);
  return g;
}

export function createVehicleModel(
  mats: MaterialLibrary,
  kind: VehicleKind,
  variant = 0,
  variantName?: VehicleVariantName,
  custom?: VehicleCustomization,
  isPolice = false,
): VehicleModel {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const wheels: THREE.Object3D[] = [];
  const hlBeamMat = custom ? createHeadlightBeamMat(custom.headlightStyle) : mats.headlightGlow;

  // 1. BANGLADESHI AUTO / MISHUK
  if (kind === 'mishuk' || variantName === 'mishuk') {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 2.75), mats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    group.add(shadow);

    const wStyle = custom?.wheelStyle ?? 'stock';
    const fw = makeCustomWheel(mats, 0.24, 0.12, wStyle, false);
    fw.position.set(0, 0.24, 0.98);
    const rl = makeCustomWheel(mats, 0.25, 0.13, wStyle, false);
    rl.position.set(-0.62, 0.25, -0.78);
    const rr = makeCustomWheel(mats, 0.25, 0.13, wStyle, false);
    rr.position.set(0.62, 0.25, -0.78);
    wheels.push(fw, rl, rr);
    group.add(fw, rl, rr);

    const mishukColors = ['#166534', '#1d4ed8', '#b91c1c', '#ca8a04'];
    const bodyMat = createAutomotivePaintMat(custom?.paintColor ?? mishukColors[variant % mishukColors.length]);

    const hullGeo = extrudeSideProfile(
      [
        [-1.08, 0.3],
        [1.12, 0.3],
        [1.24, 0.78],
        [0.92, 1.02],
        [0.4, 1.02],
        [0.2, 0.56],
        [-0.95, 0.56],
        [-1.12, 1.08],
      ],
      1.18,
      0.05,
    );
    const hull = new THREE.Mesh(hullGeo, bodyMat);
    hull.castShadow = true;
    bodyGroup.add(hull);

    // Solid manifold arched yellow canopy covering passenger & driver cabin (replaces sideways CylinderGeometry)
    const roof = new THREE.Mesh(
      createArchedCanopyGeometry(1.30, 0.19, 2.08, 0.044, 14),
      mats.cngYellow,
    );
    roof.position.set(0, 1.56, -0.06);
    roof.castShadow = true;
    roof.receiveShadow = true;
    bodyGroup.add(roof);

    // Rear canopy back panel + framed mini rear viewing window closing cabin cleanly
    const rearCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.50, 0.05), mats.cngYellow);
    rearCanopy.position.set(0, 1.33, -1.04);
    rearCanopy.castShadow = true;
    const rearWinFrame = createWindshieldFrameGroup(0.46, 0.22, 0.026, 0.062, mats.rubberTire);
    rearWinFrame.position.set(0, 1.35, -1.04);
    const rearWinGlass = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.20, 0.056), mats.glassTinted);
    rearWinGlass.position.set(0, 1.35, -1.04);
    bodyGroup.add(rearCanopy, rearWinFrame, rearWinGlass);

    // Solid front wheel fender aligned properly across X-axis + handlebar grips + analog speedometer pod + rear bench cushion
    const fFender = new THREE.Mesh(
      createWheelFenderGeometry(0.27, 0.165, 0.024, 0.22, 1.95, 12),
      bodyMat,
    );
    fFender.position.set(0, 0.24, 0.98);
    fFender.castShadow = true;
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 6), mats.chromeMetal);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.98, 0.68);
    const meterPod = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.06), mats.ironMetal);
    meterPod.position.set(0, 1.04, 0.72);
    const seatBench = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.14, 0.42), mats.rubberTire);
    seatBench.position.set(0, 0.58, -0.58);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.42, 0.1), mats.rubberTire);
    seatBack.position.set(0, 0.82, -0.82);
    const rearLouver = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.05), mats.ironMetal);
    rearLouver.position.set(0, 0.45, -1.11);
    bodyGroup.add(fFender, handlebar, meterPod, seatBench, seatBack, rearLouver);

    // Connected steel cage: vertical posts + top longitudinal rails + transverse roof ribs
    for (const sx of [-0.58, 0.58]) {
      for (const sz of [-0.9, 0.08, 0.84]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 6), mats.chromeMetal);
        post.position.set(sx, 1.24, sz);
        bodyGroup.add(post);
      }
      const sideRail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.88, 6), mats.chromeMetal);
      sideRail.rotation.x = Math.PI / 2;
      sideRail.position.set(sx, 1.57, -0.03);
      bodyGroup.add(sideRail);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.04), mats.ironMetal);
      mirror.position.set(sx * 1.08, 1.22, 0.86);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.04), mats.taillightGlow);
      tl.position.set(sx * 0.82, 0.62, -1.14);
      const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.02), mats.rubberTire);
      mudflap.position.set(sx * 1.04, 0.16, -0.98);
      bodyGroup.add(mirror, tl, mudflap);
    }
    for (const sz of [-0.9, 0.08, 0.84]) {
      const crossBow = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.16, 6), mats.chromeMetal);
      crossBow.rotation.z = Math.PI / 2;
      crossBow.position.set(0, 1.58, sz);
      bodyGroup.add(crossBow);
    }

    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.5, 0.032), mats.glassTinted);
    ws.position.set(0, 1.29, 0.90);
    ws.rotation.x = -0.25;
    const wsFrame = createWindshieldFrameGroup(0.94, 0.5, 0.034, 0.048, mats.rubberTire);
    wsFrame.position.set(0, 1.29, 0.90);
    wsFrame.rotation.x = -0.25;
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.02), mats.rubberTire);
    wiper.position.set(0, 1.12, 0.96);
    bodyGroup.add(wsFrame, ws, wiper);

    const hlBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 12), mats.chromeMetal);
    hlBezel.rotation.x = Math.PI / 2;
    hlBezel.position.set(0, 0.70, 1.25);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 12), hlBeamMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.70, 1.28);
    bodyGroup.add(hlBezel, hl);

    const plateTex = createCustomPlateTexture(custom?.plateText ?? 'MISHUK-204', true);
    const plateMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.13),
      getSharedPlateBasicMat(plateTex),
    );
    plateMesh.rotation.y = Math.PI;
    plateMesh.position.set(0, 0.55, -1.15);
    bodyGroup.add(plateMesh);

    if (custom?.accessory === 'roofrack') {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 1.35), mats.ironMetal);
      rack.position.set(0, 1.77, -0.08);
      bodyGroup.add(rack);
    }

    const driver = createCharacterModel(mats, { role: 'rickshaw_puller', variant });
    driver.group.position.set(0, 0.16, 0.34);
    driver.group.scale.setScalar(0.84);
    bodyGroup.add(driver.group);

    mergeStaticGroupMeshes(bodyGroup, {
      exclude: [driver.group],
      disposeSourceGeometries: true,
    });

    return { group, bodyGroup, wheels, driverGroup: driver.group, length: 2.6, width: 1.38 };
  }

  // 2. CYCLE RICKSHAW
  if (kind === 'rickshaw') {
    const canopyMat = mats.rickshawCanopies[variant % mats.rickshawCanopies.length];

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.7), mats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    group.add(shadow);

    const wStyle = custom?.wheelStyle ?? 'wire';
    const frontWheel = makeCustomWheel(mats, 0.36, 0.075, wStyle, true);
    frontWheel.position.set(0, 0.36, 0.95);
    const rearL = makeCustomWheel(mats, 0.4, 0.075, wStyle, true);
    rearL.position.set(-0.56, 0.4, -0.68);
    const rearR = makeCustomWheel(mats, 0.4, 0.075, wStyle, true);
    rearR.position.set(0.56, 0.4, -0.68);
    wheels.push(frontWheel, rearL, rearR);
    group.add(frontWheel, rearL, rearR);

    const frameMat = custom?.paintColor ? createAutomotivePaintMat(custom.paintColor) : mats.ironMetal;
    const frameCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.42, 0.92),
      new THREE.Vector3(0, 0.65, 0.42),
      new THREE.Vector3(0, 0.42, -0.05),
      new THREE.Vector3(0, 0.45, -0.82),
    ]);
    const frameTube = new THREE.Mesh(new THREE.TubeGeometry(frameCurve, 14, 0.032, 6, false), frameMat);
    bodyGroup.add(frameTube);

    // Rear axle carriage, padded seat backrest & side armrests connecting wheels to canopy
    const rearAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.14, 8), mats.ironMetal);
    rearAxle.rotation.z = Math.PI / 2;
    rearAxle.position.set(0, 0.40, -0.68);
    const carriageBox = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.58), frameMat);
    carriageBox.position.set(0, 0.52, -0.64);
    bodyGroup.add(rearAxle, carriageBox);

    const seatBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.56, 6, 10), canopyMat);
    seatBase.rotation.z = Math.PI / 2;
    seatBase.position.set(0, 0.66, -0.62);
    seatBase.castShadow = true;
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.46, 0.09), canopyMat);
    seatBack.position.set(0, 0.90, -0.94);
    seatBack.rotation.x = -0.14;
    seatBack.castShadow = true;
    const backApron = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.24, 0.06), canopyMat);
    backApron.position.set(0, 1.14, -1.03);
    bodyGroup.add(seatBase, seatBack, backApron);

    for (const sx of [-0.49, 0.49]) {
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.62), frameMat);
      sidePanel.position.set(sx, 0.72, -0.66);
      // Connecting scissor support struts from hinge bracket up into hood canopy bows
      const hingePos = new THREE.Vector3(sx, 0.80, -0.78);
      for (const target of [
        new THREE.Vector3(sx, 1.32, -0.10),
        new THREE.Vector3(sx, 1.68, -0.44),
        new THREE.Vector3(sx, 1.56, -0.96),
      ]) {
        const len = hingePos.distanceTo(target);
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 6), mats.chromeMetal);
        strut.position.copy(hingePos).add(target).multiplyScalar(0.5);
        strut.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          target.clone().sub(hingePos).normalize(),
        );
        bodyGroup.add(strut);
      }
      bodyGroup.add(sidePanel);
    }

    // Solid curved folding rickshaw canopy hood spanning front-to-rear over passenger bench
    const hoodGeo = createWheelFenderGeometry(0.54, 1.04, 0.036, 0.22, Math.PI + 0.26, 16);
    const hood = new THREE.Mesh(hoodGeo, canopyMat);
    hood.position.set(0, 1.22, -0.58);
    hood.castShadow = true;
    hood.receiveShadow = true;
    bodyGroup.add(hood);

    // Side canopy fan closure flaps connecting hood curve down to seat armrests
    const flapShape = new THREE.Shape();
    flapShape.moveTo(-0.78, 0.80);
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + 0.24 - (i / 10) * (Math.PI + 0.02);
      flapShape.lineTo(-0.58 + Math.cos(a) * 0.54, 1.22 + Math.sin(a) * 0.54);
    }
    flapShape.closePath();
    const flapGeo = new THREE.ExtrudeGeometry(flapShape, { depth: 0.024, bevelEnabled: false });
    flapGeo.translate(0, 0, -0.012);
    flapGeo.rotateY(-Math.PI / 2);
    flapGeo.computeVertexNormals();
    for (const sx of [-0.51, 0.51]) {
      const flap = new THREE.Mesh(flapGeo, canopyMat);
      flap.position.x = sx;
      flap.castShadow = true;
      bodyGroup.add(flap);
    }

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6), mats.chromeMetal);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.08, 0.68);
    bodyGroup.add(handlebar);

    const fFork = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 6), frameMat);
    fFork.position.set(0, 0.68, 0.80);
    fFork.rotation.x = -0.35;
    const fGuard = new THREE.Mesh(
      createWheelFenderGeometry(0.37, 0.095, 0.02, 0.25, 2.0, 12),
      frameMat,
    );
    fGuard.position.set(0, 0.36, 0.95);
    const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12), mats.chromeMetal);
    crank.rotation.z = Math.PI / 2;
    crank.position.set(0.05, 0.36, 0.12);
    bodyGroup.add(fFork, fGuard, crank);

    const puller = createCharacterModel(mats, { role: 'rickshaw_puller', variant });
    puller.group.position.set(0, 0.35, 0.22);
    puller.torso.rotation.x = 0.22;
    puller.leftArm.rotation.x = -0.78;
    puller.rightArm.rotation.x = -0.78;
    bodyGroup.add(puller.group);

    mergeStaticGroupMeshes(bodyGroup, {
      exclude: [puller.group],
      disposeSourceGeometries: true,
    });

    return { group, bodyGroup, wheels, driverGroup: puller.group, length: 2.5, width: 1.25 };
  }

  // 3. CNG AUTO-RICKSHAW
  if (kind === 'cng') {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.0), mats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    group.add(shadow);

    const wStyle = custom?.wheelStyle ?? 'stock';
    const fw = makeCustomWheel(mats, 0.26, 0.14, wStyle, false);
    fw.position.set(0, 0.26, 1.08);
    const rl = makeCustomWheel(mats, 0.26, 0.14, wStyle, false);
    rl.position.set(-0.66, 0.26, -0.82);
    const rr = makeCustomWheel(mats, 0.26, 0.14, wStyle, false);
    rr.position.set(0.66, 0.26, -0.82);
    wheels.push(fw, rl, rr);
    group.add(fw, rl, rr);

    const cngMat = custom?.paintColor ? createAutomotivePaintMat(custom.paintColor) : mats.cngGreen;
    const cngGeo = extrudeSideProfile(
      [
        [-1.12, 0.32],
        [1.15, 0.32],
        [1.36, 0.72],
        [1.15, 1.06],
        [0.45, 1.06],
        [0.25, 0.62],
        [-0.95, 0.62],
        [-1.15, 1.15],
      ],
      1.26,
      0.06,
    );
    const cngBody = new THREE.Mesh(cngGeo, cngMat);
    cngBody.castShadow = true;
    bodyGroup.add(cngBody);

    const wsFrame = createWindshieldFrameGroup(0.96, 0.56, 0.036, 0.052, mats.rubberTire);
    wsFrame.position.set(0, 1.32, 0.95);
    wsFrame.rotation.x = -0.26;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 0.034), mats.glassTinted);
    windshield.position.set(0, 1.32, 0.95);
    windshield.rotation.x = -0.26;
    const wsWiper = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.02), mats.rubberTire);
    wsWiper.position.set(0, 1.15, 1.02);
    bodyGroup.add(wsFrame, windshield, wsWiper);

    // CNG front mudguard (properly aligned over X-axis), handlebar & meter cluster, digital fare meter, rear cushioned bench & engine louvers
    const cngFender = new THREE.Mesh(
      createWheelFenderGeometry(0.285, 0.175, 0.025, 0.22, 1.95, 12),
      cngMat,
    );
    cngFender.position.set(0, 0.26, 1.08);
    cngFender.castShadow = true;
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 6), mats.chromeMetal);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.98, 0.72);
    const meterPod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.06), mats.ironMetal);
    meterPod.position.set(0, 1.05, 0.76);
    const fareMeter = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.08, 0.08),
      getSharedStdMat('veh:cngMeter', { color: 0x0f172a, emissive: 0x22c55e, emissiveIntensity: 0.45 }),
    );
    fareMeter.position.set(0.34, 1.04, 0.86);
    const seatBench = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.15, 0.44), mats.rubberTire);
    seatBench.position.set(0, 0.62, -0.62);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.44, 0.1), mats.rubberTire);
    seatBack.position.set(0, 0.88, -0.88);
    const engineGrille = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, 0.05), mats.ironMetal);
    engineGrille.position.set(0, 0.46, -1.16);
    bodyGroup.add(cngFender, handlebar, meterPod, fareMeter, seatBench, seatBack, engineGrille);

    // Solid manifold arched yellow CNG canopy covering full passenger & driver cabin
    const roof = new THREE.Mesh(
      createArchedCanopyGeometry(1.38, 0.21, 2.18, 0.048, 16),
      mats.cngYellow,
    );
    roof.position.set(0, 1.56, -0.08);
    roof.castShadow = true;
    roof.receiveShadow = true;
    bodyGroup.add(roof);

    // Solid rear canopy back curtain closing behind passenger bench with framed rear window
    const rearCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.46, 0.055), mats.cngYellow);
    rearCanopy.position.set(0, 1.36, -1.11);
    rearCanopy.castShadow = true;
    const rearWinFrame = createWindshieldFrameGroup(0.50, 0.20, 0.028, 0.068, mats.rubberTire);
    rearWinFrame.position.set(0, 1.38, -1.11);
    const rearWinGlass = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.06), mats.glassTinted);
    rearWinGlass.position.set(0, 1.38, -1.11);
    bodyGroup.add(rearCanopy, rearWinFrame, rearWinGlass);

    for (const sx of [-0.62, 0.62]) {
      for (const sz of [-0.95, 0.05, 0.78]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.68, 6), mats.ironMetal);
        post.position.set(sx, 1.24, sz);
        bodyGroup.add(post);
      }
      // Top longitudinal roof side rail connecting all 3 vertical posts into the canopy eaves
      const sideRail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.98, 6), mats.ironMetal);
      sideRail.rotation.x = Math.PI / 2;
      sideRail.position.set(sx, 1.57, -0.08);
      bodyGroup.add(sideRail);

      // Side protective steel safety grille bars authentic to Bangladeshi CNGs
      const safetyBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.85, 6), mats.ironMetal);
      safetyBar.rotation.x = Math.PI / 2;
      safetyBar.position.set(sx, 0.95, -0.45);
      bodyGroup.add(safetyBar);
    }
    for (const sz of [-0.95, 0.05, 0.78]) {
      const crossBow = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.24, 6), mats.ironMetal);
      crossBow.rotation.z = Math.PI / 2;
      crossBow.position.set(0, 1.58, sz);
      bodyGroup.add(crossBow);
    }

    const hlBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 12), mats.chromeMetal);
    hlBezel.rotation.x = Math.PI / 2;
    hlBezel.position.set(0, 0.68, 1.36);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 12), hlBeamMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.68, 1.39);
    bodyGroup.add(hlBezel, hl);

    const plateTex = createCustomPlateTexture(custom?.plateText ?? 'DHAKA THA 11', true);
    const plateMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.14),
      getSharedPlateBasicMat(plateTex),
    );
    plateMesh.rotation.y = Math.PI;
    plateMesh.position.set(0, 0.54, -1.19);
    bodyGroup.add(plateMesh);

    if (custom?.accessory === 'roofrack') {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 1.45), mats.ironMetal);
      rack.position.set(0, 1.79, -0.1);
      bodyGroup.add(rack);
    }

    for (const sx of [-0.66, 0.66]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.04), mats.ironMetal);
      mirror.position.set(sx, 1.28, 0.86);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.05), mats.taillightGlow);
      tl.position.set(sx * 0.82, 0.62, -1.16);
      const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.02), mats.rubberTire);
      mudflap.position.set(sx, 0.18, -1.02);
      bodyGroup.add(mirror, tl, mudflap);
    }

    const driver = createCharacterModel(mats, { role: 'office_worker', variant });
    driver.group.position.set(0, 0.16, 0.36);
    driver.group.scale.setScalar(0.84);
    bodyGroup.add(driver.group);

    mergeStaticGroupMeshes(bodyGroup, {
      exclude: [driver.group],
      disposeSourceGeometries: true,
    });

    return { group, bodyGroup, wheels, driverGroup: driver.group, length: 2.8, width: 1.45 };
  }

  // 4. BANGLADESHI BUSES (Variant 0: Local Metro Transit, 1: Green Intercity Highway, 2: Executive AC Coach)
  if (kind === 'bus') {
    const busType = variant % 3; // 0 = Local Metro, 1 = Highway Intercity, 2 = Executive AC
    const isAcCoach = busType === 2;
    const bodyMat = custom?.paintColor
      ? createAutomotivePaintMat(custom.paintColor)
      : busType === 0
        ? mats.busBodyRed
        : busType === 1
          ? mats.busBodyGreen
          : createAutomotivePaintMat('#1e3a8a');
    const liveryColor = busType === 0 ? 0xf8fafc : busType === 1 ? 0xfacc15 : 0x38bdf8;
    const liveryTrimMat = getSharedStdMat(`bus:livery:${liveryColor}`, {
      color: liveryColor,
      roughness: 0.38,
      metalness: 0.2,
    });
    const seatColor = isAcCoach ? 0x1e40af : 0x7c2d12;
    const seatFabricMat = getSharedStdMat(`bus:seat:${seatColor}`, {
      color: seatColor,
      roughness: 0.85,
    });

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 8.2), mats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    group.add(shadow);

    const wStyle = custom?.wheelStyle ?? (isAcCoach ? 'deepdish' : 'stock');
    const wheelPositions: [number, number, boolean][] = [
      [-1.12, 2.35, false],
      [1.12, 2.35, false],
      [-1.1, -2.2, true],
      [1.1, -2.2, true],
    ];
    for (const [wx, wz, isRearDual] of wheelPositions) {
      const w = makeCustomWheel(mats, 0.5, isRearDual ? 0.36 : 0.26, wStyle, false);
      w.position.set(wx, 0.5, wz);
      wheels.push(w);
      group.add(w);
    }

    // Lower hull with wheel-well skirt reliefs + livery stripe
    const busGeo = extrudeSideProfile(
      [
        [-3.75, 0.52],
        [3.78, 0.52],
        [3.82, 1.42],
        [3.68, 1.48],
        [-3.72, 1.48],
        [-3.8, 1.32],
      ],
      2.28,
      0.08,
    );
    const hull = new THREE.Mesh(busGeo, bodyMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    bodyGroup.add(hull);

    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.22, 7.36), liveryTrimMat);
    sideStripe.position.set(0, 1.25, -0.02);
    bodyGroup.add(sideStripe);

    // Lower luggage compartment seams on highway/AC coaches
    if (busType >= 1) {
      for (const sx of [-1.18, 1.18]) {
        for (const lz of [-0.95, 0.45]) {
          const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.58, 1.25), mats.ironMetal);
          bayDoor.position.set(sx, 0.84, lz);
          bodyGroup.add(bayDoor);
        }
      }
    }

    const busRoof = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.16, 7.28), bodyMat);
    busRoof.position.set(0, 2.86, -0.04);
    busRoof.castShadow = true;
    bodyGroup.add(busRoof);

    // Rooftop AC condenser pod on AC Express Coach, or tubular roof luggage rack on Local/Intercity
    if (isAcCoach) {
      const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 3.6), liveryTrimMat);
      acPod.position.set(0, 3.1, -0.35);
      acPod.castShadow = true;
      bodyGroup.add(acPod);
      for (const fz of [-1.3, 0.6]) {
        const fanGrille = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 12), mats.ironMetal);
        fanGrille.position.set(0, 3.29, fz);
        bodyGroup.add(fanGrille);
      }
    } else if (custom?.accessory === 'roofrack' || busType === 1) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.16, 4.8), mats.ironMetal);
      rack.position.set(0, 3.02, -0.45);
      bodyGroup.add(rack);
    }

    // Back bulkhead wall + rear engine bay cooling grille + twin exhaust pipes
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.38, 0.14), bodyMat);
    backWall.position.set(0, 2.12, -3.65);
    const engineGrille = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.56, 0.06), mats.ironMetal);
    engineGrille.position.set(0, 0.88, -3.82);
    const exhaustL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.28, 8), mats.chromeMetal);
    exhaustL.rotation.x = Math.PI / 2;
    exhaustL.position.set(-0.78, 0.44, -3.76);
    bodyGroup.add(backWall, engineGrille, exhaustL);

    // Individual Rubber-Gasketed Side Passenger Windows + Aluminum Mullions & Sliding Transom Sash
    const busWinZs = [-2.9, -1.75, -0.6, 0.55, 1.7];
    for (const sx of [-1.17, 1.17]) {
      for (const pz of [-3.52, -2.32, -1.18, -0.02, 1.12, 2.28, 3.48]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.38, 0.16), bodyMat);
        pillar.position.set(sx, 2.14, pz);
        bodyGroup.add(pillar);
      }
      for (const wz of busWinZs) {
        const gasket = createWindshieldFrameGroup(0.92, 1.02, 0.05, 0.055, mats.rubberTire);
        gasket.rotation.y = Math.PI / 2;
        gasket.position.set(sx * 0.99, 2.12, wz);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.036, 1.02, 0.92), mats.glassTinted);
        glass.position.set(sx * 0.995, 2.12, wz);
        const sash = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.94), mats.chromeMetal);
        sash.position.set(sx * 1.0, 2.34, wz);
        bodyGroup.add(gasket, glass, sash);
      }
    }
    // Interior 2x2 passenger seat rows + overhead grab poles + driver binnacle
    for (let r = 0; r < 6; r++) {
      const sz = -2.8 + r * 0.85;
      for (const sx of [-0.66, 0.66]) {
        const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.44), seatFabricMat);
        seatBase.position.set(sx, 1.18, sz);
        const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.12), seatFabricMat);
        seatBack.position.set(sx, 1.62, sz - 0.18);
        bodyGroup.add(seatBase, seatBack);
      }
    }
    for (const gx of [-0.36, 0.36]) {
      const handRail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 5.2, 6), mats.chromeMetal);
      handRail.rotation.x = Math.PI / 2;
      handRail.position.set(gx, 2.66, -0.4);
      bodyGroup.add(handRail);
    }

    // Front Windshield + Open Rubber Frame Seal + Twin Wipers + Illuminated Route Header + Steering Column
    const frontSeal = createWindshieldFrameGroup(2.12, 1.22, 0.05, 0.068, mats.rubberTire);
    frontSeal.position.set(0, 2.12, 3.54);
    frontSeal.rotation.x = -0.1;
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.22, 0.04), mats.glassTinted);
    frontGlass.position.set(0, 2.12, 3.54);
    frontGlass.rotation.x = -0.1;
    bodyGroup.add(frontSeal, frontGlass);
    for (const wx of [-0.52, 0.52]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.03), mats.rubberTire);
      wiper.position.set(wx, 1.62, 3.64);
      wiper.rotation.z = 0.25;
      bodyGroup.add(wiper);
    }

    // Destination Route Display Header Box above windshield
    const destBox = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.26, 0.14), mats.ironMetal);
    destBox.position.set(0, 2.8, 3.52);
    const destEmissive = busType === 0 ? 0xfacc15 : 0x38bdf8;
    const destGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 0.18),
      getSharedStdMat(`bus:destGlow:${destEmissive}`, {
        color: 0x052e16,
        emissive: destEmissive,
        emissiveIntensity: 0.65,
      }),
    );
    destGlow.position.set(0, 2.8, 3.6);
    bodyGroup.add(destBox, destGlow);

    const busWheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 14), mats.rubberTire);
    busWheel.rotation.x = Math.PI / 3;
    busWheel.position.set(0.55, 1.56, 3.18);
    const busDash = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.34, 0.45), mats.rubberTire);
    busDash.position.set(0, 1.36, 3.32);
    bodyGroup.add(busWheel, busDash);

    // Front Bumper + Chrome Bull Grille + Recessed Headlight Housings & Fog Lamps + Clearance Markers
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.24, 0.22), mats.ironMetal);
    bumper.position.set(0, 0.56, 3.84);
    const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.42, 0.06), mats.chromeMetal);
    frontGrille.position.set(0, 1.05, 3.82);
    bodyGroup.add(bumper, frontGrille);

    for (const sx of [-1.25, 1.25]) {
      const mArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), mats.ironMetal);
      mArm.position.set(sx, 2.15, 3.52);
      const mGlass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.07), mats.chromeMetal);
      mGlass.position.set(sx + Math.sign(sx) * 0.07, 2.08, 3.55);
      bodyGroup.add(mArm, mGlass);
    }

    const plateTex = createCustomPlateTexture(custom?.plateText ?? 'DHAKA BA 11', false);
    const plateBasicMat = getSharedPlateBasicMat(plateTex);
    const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.18), plateBasicMat);
    fPlate.position.set(0, 0.72, 3.88);
    const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.18), plateBasicMat);
    rPlate.rotation.y = Math.PI;
    rPlate.position.set(0, 0.62, -3.86);
    bodyGroup.add(fPlate, rPlate);

    // Articulated Dual-Panel Folding Passenger Door inside doorPivot (exact (1.22, 0.55, 2.45))
    const doorPivot = new THREE.Group();
    doorPivot.position.set(1.22, 0.55, 2.45);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.88, 0.88), bodyMat);
    doorPanel.position.set(0, 0.94, -0.44);
    const doorGlassTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.68), mats.glassTinted);
    doorGlassTop.position.set(0, 1.38, -0.44);
    const doorDivider = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.88, 0.05), mats.rubberTire);
    doorDivider.position.set(0, 0.94, -0.44);
    doorPivot.add(doorPanel, doorGlassTop, doorDivider);
    bodyGroup.add(doorPivot);

    const conductor = createCharacterModel(mats, { role: 'vendor', variant: variant + 1 });
    conductor.group.position.set(1.02, 0.45, 1.9);
    conductor.group.rotation.y = Math.PI / 2;
    conductor.group.scale.setScalar(0.88);
    bodyGroup.add(conductor.group);

    for (const sx of [-0.84, 0.84]) {
      const hlBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.08), mats.ironMetal);
      hlBox.position.set(sx, 0.92, 3.82);
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), hlBeamMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(sx, 0.92, 3.86);
      const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), hlBeamMat);
      fog.rotation.x = Math.PI / 2;
      fog.position.set(sx, 0.58, 3.93);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.08), mats.taillightGlow);
      tl.position.set(sx, 0.92, -3.86);
      bodyGroup.add(hlBox, hl, fog, tl);
    }

    mergeStaticGroupMeshes(doorPivot, { disposeSourceGeometries: true });
    mergeStaticGroupMeshes(bodyGroup, {
      exclude: [doorPivot, conductor.group],
      disposeSourceGeometries: true,
    });

    return { group, bodyGroup, wheels, doorPivot, driverGroup: conductor.group, length: 7.9, width: 2.55 };
  }

  // 5. CARS: TOYOTA PREMIO, TOYOTA PREMIO (2016), TOYOTA COROLLA AXIO (2018), C-HR, HONDA CIVIC & ALLION
  if (kind === 'car') {
    const model =
      variantName === 'corolla_axio_2018'
        ? buildToyotaCorollaAxio2018Model(mats, variant, createCharacterModel, animateCharacterRig, custom)
        : variantName === 'premio_2016'
          ? buildToyotaPremio2016Model(mats, variant, createCharacterModel, animateCharacterRig, custom)
          : variantName === 'premio'
            ? buildToyotaPremioModel(mats, variant, createCharacterModel, animateCharacterRig, custom)
            : variantName === 'chr'
              ? buildToyotaChrModel(mats, variant, createCharacterModel, animateCharacterRig, custom)
              : variantName === 'honda_civic'
                ? buildClassicHondaCarModel(mats, variant, createCharacterModel, animateCharacterRig, custom)
                : buildToyotaAllionModel(mats, variant, createCharacterModel, animateCharacterRig, custom);

    if (isPolice) {
      const isSuv = variantName === 'chr';
      const barY = isSuv ? 1.605 : 1.46;
      const barZ = isSuv ? -0.1 : 0.02;
      const sideX = isSuv ? 0.875 : 0.945;
      const sideY = isSuv ? 0.74 : 0.67;
      const bullZ = isSuv ? 2.25 : 2.34;
      const antZ = isSuv ? -1.86 : -1.96;
      const antY = isSuv ? 1.04 : 0.96;

      // Cached procedural Bangladesh Police side badge texture
      if (!sharedBasicMatCache.has('police:liveryMat')) {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 112;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#0f2557';
        ctx.fillRect(0, 0, 512, 112);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 8, 512, 12);
        ctx.fillRect(0, 92, 512, 12);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 22, 512, 3);
        ctx.fillRect(0, 87, 512, 3);
        // Crest medallion
        ctx.beginPath();
        ctx.arc(62, 56, 22, 0, Math.PI * 2);
        ctx.fillStyle = '#1d4ed8';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#facc15';
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 62, 57);
        // Title
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 34px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('POLICE  ·  ৯৯৯', 102, 57);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        getSharedBasicMat('police:liveryMat', { map: tex });
      }
      const liveryMat = sharedBasicMatCache.get('police:liveryMat')!;

      // Shared soft radial glow texture for lightweight strobe halos (no PointLights)
      const getGlowMat = (key: string, innerHex: string) => {
        if (!sharedBasicMatCache.has(key)) {
          const gc = document.createElement('canvas');
          gc.width = 64;
          gc.height = 64;
          const gctx = gc.getContext('2d')!;
          const grad = gctx.createRadialGradient(32, 32, 2, 32, 32, 30);
          grad.addColorStop(0, innerHex);
          grad.addColorStop(0.45, innerHex + '88');
          grad.addColorStop(1, innerHex + '00');
          gctx.fillStyle = grad;
          gctx.fillRect(0, 0, 64, 64);
          const gtex = new THREE.CanvasTexture(gc);
          gtex.colorSpace = THREE.SRGBColorSpace;
          gtex.needsUpdate = true;
          getSharedBasicMat(key, {
            map: gtex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
        }
        return sharedBasicMatCache.get(key)!;
      };

      // 5-part roof lightbar (aluminum rail, dual mounting feet, red/white/blue lenses, additive halos)
      const barGroup = new THREE.Group();
      barGroup.position.set(0, barY, barZ);
      const railMat = getSharedStdMat('police:barBase', { color: 0xe2e8f0, roughness: 0.28, metalness: 0.65 });
      const darkSteelMat = getSharedStdMat('police:darkSteel', { color: 0x1e293b, roughness: 0.44, metalness: 0.68 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.045, 0.24), railMat);
      base.position.y = 0.025;
      for (const fx of [-0.46, 0.46]) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.26), darkSteelMat);
        foot.position.set(fx, 0.005, 0);
        barGroup.add(foot);
      }
      const centerLens = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.082, 0.2),
        getSharedStdMat('police:whiteLens', { color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.45, roughness: 0.18 }),
      );
      centerLens.position.set(0, 0.072, 0);
      const redBeacon = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.085, 0.21),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.35, roughness: 0.18 }),
      );
      redBeacon.position.set(-0.33, 0.072, 0);
      const blueBeacon = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.085, 0.21),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x3b82f6, emissiveIntensity: 0.35, roughness: 0.18 }),
      );
      blueBeacon.position.set(0.33, 0.072, 0);

      const haloGeo = new THREE.PlaneGeometry(0.95, 0.95);
      const redGlow = new THREE.Mesh(haloGeo, getGlowMat('police:glowRed', '#ff3b3b'));
      redGlow.position.set(-0.33, 0.11, 0);
      redGlow.rotation.x = -Math.PI / 2;
      redGlow.visible = false;
      const blueGlow = new THREE.Mesh(haloGeo, getGlowMat('police:glowBlue', '#3b82f6'));
      blueGlow.position.set(0.33, 0.11, 0);
      blueGlow.rotation.x = -Math.PI / 2;
      blueGlow.visible = false;

      barGroup.add(base, centerLens, redBeacon, blueBeacon, redGlow, blueGlow);
      model.bodyGroup.add(barGroup);
      model.policeLightbar = { red: redBeacon, blue: blueBeacon, redGlow, blueGlow };

      // Side livery panels (POLICE · ৯৯৯)
      const panelGeo = new THREE.PlaneGeometry(1.76, 0.26);
      const leftPanel = new THREE.Mesh(panelGeo, liveryMat);
      leftPanel.position.set(-sideX, sideY, -0.02);
      leftPanel.rotation.y = -Math.PI / 2;
      const rightPanel = new THREE.Mesh(panelGeo, liveryMat);
      rightPanel.position.set(sideX, sideY, -0.02);
      rightPanel.rotation.y = Math.PI / 2;
      model.bodyGroup.add(leftPanel, rightPanel);

      // Lower navy trim strips along body sides & hood accent stripes
      const navyMat = getSharedStdMat('police:navy', { color: 0x0f2557, roughness: 0.36, metalness: 0.22 });
      const redMat = getSharedStdMat('police:red', { color: 0xdc2626, roughness: 0.34, metalness: 0.18 });
      const hoodY = isSuv ? 1.07 : 0.96;
      const hoodNavy = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.88), navyMat);
      hoodNavy.position.set(0, hoodY, 1.48);
      hoodNavy.rotation.x = isSuv ? 0.14 : 0.12;
      const hoodRedL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.88), redMat);
      hoodRedL.position.set(-0.26, hoodY - 0.002, 1.48);
      hoodRedL.rotation.x = hoodNavy.rotation.x;
      const hoodRedR = hoodRedL.clone();
      hoodRedR.position.x = 0.26;
      model.bodyGroup.add(hoodNavy, hoodRedL, hoodRedR);

      // Front push bullbar (2 vertical uprights + 2 horizontal crossbars)
      const bullGroup = new THREE.Group();
      bullGroup.position.set(0, 0.56, bullZ);
      for (const bx of [-0.36, 0.36]) {
        const up = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.44, 0.12), darkSteelMat);
        up.position.set(bx, 0, 0);
        bullGroup.add(up);
      }
      const crossTop = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.07), darkSteelMat);
      crossTop.position.set(0, 0.14, 0.02);
      const crossBot = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.07), darkSteelMat);
      crossBot.position.set(0, -0.1, 0.02);
      bullGroup.add(crossTop, crossBot);
      model.bodyGroup.add(bullGroup);

      // Rear radio whip antenna
      const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.04, 6), darkSteelMat);
      antBase.position.set(-0.48, antY, antZ);
      const antWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.92, 5), darkSteelMat);
      antWhip.position.set(-0.48, antY + 0.46, antZ - 0.04);
      antWhip.rotation.x = -0.09;
      model.bodyGroup.add(antBase, antWhip);
    }

    return model;
  }

  // 6. TRUCK & DELIVERY VAN
  if (kind === 'truck') {
    const cabMat = createAutomotivePaintMat(
      custom?.paintColor ?? (variant % 2 === 0 ? '#166534' : '#b45309'),
    );
    const bedColor = variant % 2 === 0 ? 0x991b1b : 0x1e40af;
    const bedMat = getSharedStdMat(`truck:bed:${bedColor}`, {
      color: bedColor,
      roughness: 0.72,
      metalness: 0.15,
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 6.8), mats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    group.add(shadow);

    const wStyle = custom?.wheelStyle ?? 'stock';
    const wCoords: [number, number][] = [
      [-1.06, 2.0],
      [1.06, 2.0],
      [-1.02, -1.8],
      [1.02, -1.8],
    ];
    for (const [wx, wz] of wCoords) {
      const w = makeCustomWheel(mats, 0.48, wz < 0 ? 0.34 : 0.24, wStyle, false);
      w.position.set(wx, 0.48, wz);
      wheels.push(w);
      group.add(w);
    }

    // Twin Steel C-Channel Chassis Rails + Saddle Fuel Tank + Mudflaps
    for (const rx of [-0.52, 0.52]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 5.8), mats.ironMetal);
      rail.position.set(rx, 0.62, -0.1);
      const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.03), mats.rubberTire);
      mudflap.position.set(rx * 1.9, 0.36, -2.6);
      bodyGroup.add(rail, mudflap);
    }
    const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.95, 12), mats.ironMetal);
    fuelTank.rotation.x = Math.PI / 2;
    fuelTank.position.set(-0.88, 0.58, 0.25);
    bodyGroup.add(fuelTank);

    const cabGeo = extrudeSideProfile(
      [
        [1.1, 0.55],
        [2.95, 0.55],
        [2.98, 1.4],
        [2.65, 2.28],
        [1.1, 2.28],
      ],
      2.05,
      0.08,
    );
    const cab = new THREE.Mesh(cabGeo, cabMat);
    cab.castShadow = true;
    bodyGroup.add(cab);

    // Windshield + open rubber seal frame + cab interior wheel
    const wsSeal = createWindshieldFrameGroup(1.88, 0.66, 0.045, 0.075, mats.rubberTire);
    wsSeal.position.set(0, 1.78, 2.83);
    wsSeal.rotation.x = -0.35;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.66, 0.045), mats.glassTinted);
    windshield.position.set(0, 1.78, 2.83);
    windshield.rotation.x = -0.35;
    const cabSteering = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 12), mats.rubberTire);
    cabSteering.rotation.x = Math.PI / 3;
    cabSteering.position.set(0.55, 1.46, 2.38);
    bodyGroup.add(wsSeal, windshield, cabSteering);

    for (const sx of [-1.14, 1.14]) {
      const mArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), mats.ironMetal);
      mArm.position.set(sx, 1.92, 2.65);
      const mHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.06), mats.ironMetal);
      mHead.position.set(sx + Math.sign(sx) * 0.07, 1.84, 2.68);
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.85), mats.glassTinted);
      sideWin.position.set(Math.sign(sx) * 1.04, 1.82, 2.1);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.42), mats.chromeMetal);
      step.position.set(Math.sign(sx) * 1.04, 0.62, 2.1);
      bodyGroup.add(mArm, mHead, sideWin, step);
    }

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 0.05), mats.chromeMetal);
    grille.position.set(0, 1.08, 2.99);
    const truckBumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.22, 0.16), mats.ironMetal);
    truckBumper.position.set(0, 0.62, 3.04);
    bodyGroup.add(grille, truckBumper);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.45, 4.15), bedMat);
    bed.position.set(0, 1.55, -1.1);
    bed.castShadow = true;
    bodyGroup.add(bed);

    // Timber side stake ribs along cargo bed walls
    for (let bz = -2.8; bz <= 0.6; bz += 0.85) {
      for (const sx of [-1.17, 1.17]) {
        const stake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.48, 0.09), mats.woodDark);
        stake.position.set(sx, 1.55, bz);
        bodyGroup.add(stake);
      }
    }

    const tarp = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 4.05, 10, 1, false, 0, Math.PI), mats.cngYellow);
    tarp.rotation.z = Math.PI / 2;
    tarp.rotation.y = Math.PI / 2;
    tarp.position.set(0, 2.25, -1.1);
    bodyGroup.add(tarp);

    const plateTex = createCustomPlateTexture(custom?.plateText ?? 'DHAKA TA 16', false);
    const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), getSharedPlateBasicMat(plateTex));
    fPlate.position.set(0, 0.72, 3.05);
    bodyGroup.add(fPlate);

    for (const sx of [-0.75, 0.75]) {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), hlBeamMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(sx, 0.85, 3.0);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.06), mats.taillightGlow);
      tl.position.set(sx, 0.86, -3.18);
      bodyGroup.add(hl, tl);
    }
    mergeStaticGroupMeshes(bodyGroup, { disposeSourceGeometries: true });
    return { group, bodyGroup, wheels, length: 6.5, width: 2.4 };
  }

  if (kind === 'van') {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 4.8), mats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    group.add(shadow);

    const wStyle = custom?.wheelStyle ?? 'stock';
    const wCoords: [number, number][] = [
      [-0.85, 1.4],
      [0.85, 1.4],
      [-0.85, -1.35],
      [0.85, -1.35],
    ];
    for (const [wx, wz] of wCoords) {
      const w = makeCustomWheel(mats, 0.34, 0.2, wStyle, false);
      w.position.set(wx, 0.34, wz);
      wheels.push(w);
      group.add(w);
    }

    const cabMat = createAutomotivePaintMat(custom?.paintColor ?? '#1d4ed8');
    const boxMat = getSharedStdMat('van:box', { color: 0xe5e7eb, roughness: 0.56, metalness: 0.15 });

    const cabGeo = extrudeSideProfile(
      [
        [0.65, 0.42],
        [2.05, 0.42],
        [2.12, 1.0],
        [1.75, 1.72],
        [0.65, 1.72],
      ],
      1.66,
      0.07,
    );
    const cab = new THREE.Mesh(cabGeo, cabMat);
    cab.castShadow = true;
    bodyGroup.add(cab);

    // Aerodynamic roof wind deflector + corrugated cargo box ribs + rear shutter + mudflaps
    const aero = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.26, 0.65), cabMat);
    aero.position.set(0, 1.84, 1.02);
    aero.rotation.x = 0.32;
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.65, 2.6), boxMat);
    cargo.position.set(0, 1.25, -0.75);
    cargo.castShadow = true;
    bodyGroup.add(aero, cargo);

    for (let rz = -1.8; rz <= 0.3; rz += 0.52) {
      for (const sx of [-0.94, 0.94]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.56, 0.06), mats.chromeMetal);
        rib.position.set(sx, 1.25, rz);
        bodyGroup.add(rib);
      }
    }
    const rearShutter = new THREE.Mesh(new THREE.BoxGeometry(1.54, 1.42, 0.05), mats.ironMetal);
    rearShutter.position.set(0, 1.22, -2.06);
    bodyGroup.add(rearShutter);

    const wsSeal = createWindshieldFrameGroup(1.56, 0.56, 0.036, 0.065, mats.rubberTire);
    wsSeal.position.set(0, 1.35, 1.94);
    wsSeal.rotation.x = -0.45;
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 0.04), mats.glassTinted);
    ws.position.set(0, 1.35, 1.94);
    ws.rotation.x = -0.45;
    const vanGrille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.26, 0.05), mats.ironMetal);
    vanGrille.position.set(0, 0.78, 2.13);
    bodyGroup.add(wsSeal, ws, vanGrille);

    for (const sx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.05), hlBeamMat);
      hl.position.set(sx, 0.78, 2.12);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.05), mats.taillightGlow);
      tl.position.set(sx, 0.72, -2.06);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.05), mats.ironMetal);
      mirror.position.set(Math.sign(sx) * 0.96, 1.34, 1.65);
      const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.02), mats.rubberTire);
      mudflap.position.set(Math.sign(sx) * 0.85, 0.22, -1.72);
      bodyGroup.add(hl, tl, mirror, mudflap);
    }

    const plateTex = createCustomPlateTexture(custom?.plateText ?? 'DHAKA DA 14', false);
    const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.15), getSharedPlateBasicMat(plateTex));
    fPlate.position.set(0, 0.56, 2.14);
    bodyGroup.add(fPlate);

    mergeStaticGroupMeshes(bodyGroup, { disposeSourceGeometries: true });
    return { group, bodyGroup, wheels, length: 4.5, width: 1.95 };
  }

  // 7. MOTORCYCLES: HONDA CB HORNET 160R, YAMAHA R15 V4 + EXISTING BIKES
  if (kind === 'motorcycle') {
    if (variantName === 'cb_hornet_160r') {
      return buildHondaHornet160R(mats, variant, custom);
    }
    if (variantName === 'yamaha_r15_v4') {
      return buildYamahaR15V4(mats, variant, custom);
    }

    const bikeType: 'r15' | 'fzs' | 'classic_honda' | 'commuter_bike' =
      variantName === 'r15' ||
      variantName === 'fzs' ||
      variantName === 'classic_honda' ||
      variantName === 'commuter_bike'
        ? variantName
        : variant % 4 === 0
          ? 'r15'
          : variant % 4 === 1
            ? 'fzs'
            : variant % 4 === 2
              ? 'classic_honda'
              : 'commuter_bike';

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.2), mats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    group.add(shadow);

    const defaultWStyle = bikeType === 'classic_honda' ? 'wire' : 'sport5';
    const wStyle = custom?.wheelStyle && custom.wheelStyle !== 'stock' ? custom.wheelStyle : defaultWStyle;

    const fw = makeCustomWheel(mats, 0.3, bikeType === 'classic_honda' ? 0.085 : 0.11, wStyle, true);
    fw.position.set(0, 0.3, 0.7);
    const rw = makeCustomWheel(mats, 0.3, bikeType === 'fzs' ? 0.16 : 0.125, wStyle, true);
    rw.position.set(0, 0.3, -0.68);
    wheels.push(fw, rw);
    group.add(fw, rw);

    // Detailed Engine Block + Cooling Fins + Crankcase
    const engineBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.28, 12), mats.ironMetal);
    engineBlock.position.set(0, 0.45, 0.02);
    bodyGroup.add(engineBlock);

    const crankcase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.32), mats.chromeMetal);
    crankcase.position.set(0, 0.36, 0.02);
    bodyGroup.add(crankcase);

    if (bikeType === 'r15') {
      // Yamaha YZF-R15: Full Aero Fairing, Sculpted Fuel Tank, Split Step Seat, Twin Sharp LED Eyes, Belly Pan
      const r15Mat = createAutomotivePaintMat(custom?.paintColor ?? '#1d4ed8');
      const accentDark = getSharedStdMat('bike:r15Dark', { color: 0x0f172a, roughness: 0.35, metalness: 0.4 });
      const fairing = new THREE.Mesh(
        extrudeSideProfile(
          [
            [-0.1, 0.46],
            [0.65, 0.46],
            [0.85, 0.88],
            [0.52, 1.06],
            [0.12, 0.92],
            [-0.82, 0.98],
            [-0.45, 0.72],
          ],
          0.34,
          0.04,
        ),
        r15Mat,
      );
      fairing.castShadow = true;
      bodyGroup.add(fairing);

      // Sculpted knee-recessed tank hump + lower aero belly pan
      const tankTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.28, 8, 12), r15Mat);
      tankTop.rotation.x = Math.PI / 2;
      tankTop.scale.set(1.18, 0.82, 1);
      tankTop.position.set(0, 0.86, 0.22);
      bodyGroup.add(tankTop);

      const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.54), accentDark);
      bellyPan.position.set(0, 0.32, 0.12);
      bodyGroup.add(bellyPan);

      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.04), mats.glassTinted);
      visor.position.set(0, 1.05, 0.62);
      visor.rotation.x = -0.65;
      bodyGroup.add(visor);

      for (const sx of [-0.085, 0.085]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.045, 0.04), hlBeamMat);
        eye.position.set(sx, 0.85, 0.85);
        eye.rotation.y = sx * -0.8;
        bodyGroup.add(eye);
      }

      // Split step rider + pillion seat
      const riderSeat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.32), mats.rubberTire);
      riderSeat.position.set(0, 0.78, -0.18);
      const pillionSeat = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.09, 0.28), mats.rubberTire);
      pillionSeat.position.set(0, 0.89, -0.52);
      pillionSeat.rotation.x = -0.18;
      bodyGroup.add(riderSeat, pillionSeat);

      // Upswept carbon/chrome sport exhaust
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.68, 10), mats.chromeMetal);
      exhaust.rotation.x = Math.PI / 2 - 0.34;
      exhaust.position.set(0.18, 0.48, -0.55);
      bodyGroup.add(exhaust);
    } else if (bikeType === 'fzs') {
      // Yamaha FZ-S FI V3: Muscular Tank + Twin Air Scoops, Angular Streetfighter LED Cowl, Belly Pan, Stepped Seat, Midship Muffler
      const fzMat = createAutomotivePaintMat(custom?.paintColor ?? '#27272a');
      const scoopMat = getSharedStdMat('bike:fzsScoop', { color: 0x94a3b8, roughness: 0.25, metalness: 0.78 });

      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 8, 12), fzMat);
      tank.rotation.x = Math.PI / 2;
      tank.scale.set(1.26, 1, 0.94);
      tank.position.set(0, 0.8, 0.16);
      tank.castShadow = true;
      bodyGroup.add(tank);

      // Sculpted muscular twin radiator air-scoops
      for (const sx of [-0.20, 0.20]) {
        const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.20, 0.28), scoopMat);
        scoop.position.set(sx, 0.74, 0.32);
        scoop.rotation.y = Math.sign(sx) * -0.18;
        bodyGroup.add(scoop);
      }

      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.40), fzMat);
      belly.position.set(0, 0.32, 0.16);
      bodyGroup.add(belly);

      const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.48, 6, 8), mats.rubberTire);
      seat.rotation.x = Math.PI / 2;
      seat.position.set(0, 0.74, -0.30);
      bodyGroup.add(seat);

      const pillionRail = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 6, 12, Math.PI), mats.ironMetal);
      pillionRail.rotation.x = Math.PI / 2;
      pillionRail.position.set(0, 0.79, -0.68);
      bodyGroup.add(pillionRail);

      // Angular Streetfighter Diamond LED Headlamp Cowl (NO sphere!)
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.18), fzMat);
      cowl.position.set(0, 0.87, 0.65);
      cowl.rotation.x = -0.22;
      bodyGroup.add(cowl);

      const ledLens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.04), hlBeamMat);
      ledLens.position.set(0, 0.86, 0.74);
      bodyGroup.add(ledLens);

      // Stubby midship muffler + silver heat shield
      const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.64, 10), mats.ironMetal);
      muffler.rotation.x = Math.PI / 2 - 0.18;
      muffler.position.set(0.17, 0.40, -0.44);
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.075, 0.36), scoopMat);
      shield.position.set(0.21, 0.40, -0.44);
      bodyGroup.add(muffler, shield);
    } else if (bikeType === 'classic_honda') {
      // Classic Vintage Honda (CD70 / CG125): Rounded Teardrop Tank + Silver Wing Stripe, Round Chrome Headlamp, Twin Rear Springs, Ribbed Seat
      const hondaMat = createAutomotivePaintMat(custom?.paintColor ?? '#991b1b');
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.32, 8, 14), hondaMat);
      tank.rotation.x = Math.PI / 2;
      tank.scale.set(1.12, 0.92, 0.96);
      tank.position.set(0, 0.80, 0.18);
      tank.castShadow = true;
      bodyGroup.add(tank);

      // Heritage Silver Tank Wing Stripes
      for (const sx of [-0.15, 0.15]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.038, 0.28), mats.chromeMetal);
        stripe.position.set(sx, 0.80, 0.18);
        bodyGroup.add(stripe);
      }

      // Flat ribbed leather vintage seat
      const flatSeat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.64), mats.rubberTire);
      flatSeat.position.set(0, 0.72, -0.35);
      bodyGroup.add(flatSeat);

      // Classic round chrome headlamp + lens
      const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.14, 14), mats.chromeMetal);
      lampHousing.rotation.x = Math.PI / 2;
      lampHousing.position.set(0, 0.88, 0.62);
      bodyGroup.add(lampHousing);

      const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.095, 14), hlBeamMat);
      lampLens.position.set(0, 0.88, 0.695);
      bodyGroup.add(lampLens);

      // Twin coil-over chrome rear shock absorbers + straight chrome peashooter muffler
      for (const sx of [-0.11, 0.11]) {
        const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 8), mats.chromeMetal);
        shock.position.set(sx, 0.50, -0.56);
        shock.rotation.x = 0.28;
        bodyGroup.add(shock);
      }

      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.96, 10), mats.chromeMetal);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(0.16, 0.34, -0.38);
      bodyGroup.add(pipe);
    }

    buildDetailedMotorcycleParts(bodyGroup, fw, rw, mats, bikeType, custom);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 6), mats.chromeMetal);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.98, 0.48);
    bodyGroup.add(handle);

    const rider = createCharacterModel(mats, { role: 'citizen', variant });
    rider.group.position.set(0, 0.26, -0.15);
    rider.torso.rotation.x = bikeType === 'r15' ? 0.42 : 0.22;
    rider.leftArm.rotation.x = -0.74;
    rider.rightArm.rotation.x = -0.74;
    rider.leftLeg.rotation.x = -0.6;
    rider.rightLeg.rotation.x = -0.6;
    if (bikeType !== 'classic_honda') {
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.155, 10, 8),
        getSharedPhysMat('bike:riderHelmet', { color: 0x1e293b, roughness: 0.2, metalness: 0.4, clearcoat: 0.8 }),
      );
      helmet.position.y = 0.2;
      rider.head.add(helmet);
    }
    bodyGroup.add(rider.group);

    mergeStaticGroupMeshes(bodyGroup, {
      exclude: [rider.group],
      disposeSourceGeometries: true,
    });

    return { group, bodyGroup, wheels, driverGroup: rider.group, length: 2.05, width: 0.75 };
  }

  // Bicycle
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.9), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  const wStyle = custom?.wheelStyle ?? 'wire';
  const fw = makeCustomWheel(mats, 0.34, 0.05, wStyle, true);
  fw.position.set(0, 0.34, 0.58);
  const rw = makeCustomWheel(mats, 0.34, 0.05, wStyle, true);
  rw.position.set(0, 0.34, -0.58);
  wheels.push(fw, rw);
  group.add(fw, rw);

  const bikeFrameMat = custom?.paintColor ? createAutomotivePaintMat(custom.paintColor) : mats.ironMetal;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 6), bikeFrameMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0, 0.68, 0);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 6), mats.chromeMetal);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 0.92, 0.44);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.24), mats.rubberTire);
  saddle.position.set(0, 0.86, -0.22);
  bodyGroup.add(bar, handle, saddle);

  const rider = createCharacterModel(mats, { role: 'student', variant });
  rider.group.position.set(0, 0.24, -0.1);
  rider.torso.rotation.x = 0.25;
  rider.leftArm.rotation.x = -0.75;
  rider.rightArm.rotation.x = -0.75;
  bodyGroup.add(rider.group);

  mergeStaticGroupMeshes(bodyGroup, {
    exclude: [rider.group],
    disposeSourceGeometries: true,
  });

  return { group, bodyGroup, wheels, driverGroup: rider.group, length: 1.85, width: 0.65 };
}

const palmTreeCache = new Map<string, MergedMeshBucket[]>();
const shadeTreeCache = new Map<string, MergedMeshBucket[]>();
let bananaTreeCache: MergedMeshBucket[] | null = null;

function buildInstancedBuckets(buckets: MergedMeshBucket[]): THREE.Group {
  const g = new THREE.Group();
  for (const b of buckets) {
    const m = new THREE.Mesh(b.geometry, b.material);
    m.castShadow = b.castShadow;
    m.receiveShadow = b.receiveShadow;
    g.add(m);
  }
  return g;
}

function extractMergedBuckets(proto: THREE.Group): MergedMeshBucket[] {
  mergeStaticGroupMeshes(proto, { disposeSourceGeometries: true });
  const buckets: MergedMeshBucket[] = [];
  proto.traverse((child) => {
    if (child instanceof THREE.Mesh && !Array.isArray(child.material)) {
      child.geometry.userData.sharedAsset = true;
      child.material.userData.sharedAsset = true;
      buckets.push({
        geometry: child.geometry,
        material: child.material,
        castShadow: child.castShadow,
        receiveShadow: child.receiveShadow,
      });
    }
  });
  return buckets;
}

export function createPalmTree(mats: MaterialLibrary, height = 7.5): THREE.Group {
  const hBucket = Math.round(height * 2) / 2;
  const key = `${mats.treeBark.uuid}|${hBucket}`;
  let buckets = palmTreeCache.get(key);
  if (!buckets) {
    const proto = new THREE.Group();
    const trunkMat = mats.treeBark;
    const cocoMat = getSharedStdMat('tree:palmCoco', { color: 0x4b5320, roughness: 0.76 });

    const palmBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.45, 8), trunkMat);
    palmBase.position.y = 0.22;
    proto.add(palmBase);

    const segs = 7;
    let curY = 0;
    let curX = 0;
    for (let i = 0; i < segs; i++) {
      const segH = hBucket / segs;
      const rBot = 0.29 - i * 0.022;
      const rTop = 0.25 - i * 0.022;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.14, 8), trunkMat);
      seg.position.set(curX, curY + segH * 0.5, 0);
      seg.rotation.z = -0.045 * (i % 2 === 0 ? 1 : 0.45);
      seg.castShadow = true;
      seg.receiveShadow = true;
      proto.add(seg);
      curY += segH;
      curX += 0.095;
    }

    for (let f = 0; f < 11; f++) {
      const angle = (f / 11) * Math.PI * 2 + (f % 2) * 0.18;
      const frondGroup = new THREE.Group();
      frondGroup.position.set(curX, curY, 0);
      frondGroup.rotation.y = angle;

      const droop = f % 3 === 0 ? -0.68 : f % 2 === 0 ? -0.35 : -0.05;
      const frondCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0.56, 1.25),
        new THREE.Vector3(0, droop, 2.95),
      ]);
      const rib = new THREE.Mesh(new THREE.TubeGeometry(frondCurve, 6, 0.032, 4, false), trunkMat);
      frondGroup.add(rib);

      // Feathered alpha-cutout arched palm leaflet blade
      const bladeGeo = new THREE.PlaneGeometry(1.18, 3.1, 2, 7);
      const bPos = bladeGeo.attributes.position;
      for (let vi = 0; vi < bPos.count; vi++) {
        const vx = bPos.getX(vi);
        const vy = bPos.getY(vi);
        const t = (vy + 1.55) / 3.1; // 0 base -> 1 tip
        const p = frondCurve.getPoint(THREE.MathUtils.clamp(t, 0, 1));
        const foldDrop = Math.abs(vx) * (0.28 + t * 0.22);
        bPos.setXYZ(vi, vx, p.y - foldDrop, p.z);
      }
      bladeGeo.computeVertexNormals();
      const blade = new THREE.Mesh(bladeGeo, mats.palmFrond);
      blade.castShadow = true;
      blade.receiveShadow = true;
      frondGroup.add(blade);
      proto.add(frondGroup);
    }

    for (let c = 0; c < 5; c++) {
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), cocoMat);
      coco.position.set(curX + Math.cos(c * 1.26) * 0.24, curY - 0.24, Math.sin(c * 1.26) * 0.24);
      proto.add(coco);
    }

    buckets = extractMergedBuckets(proto);
    palmTreeCache.set(key, buckets);
  }

  return buildInstancedBuckets(buckets);
}

export function createShadeTree(mats: MaterialLibrary, scale = 1): THREE.Group {
  const key = `${mats.treeBark.uuid}|${mats.leafCluster.uuid}`;
  let buckets = shadeTreeCache.get(key);
  if (!buckets) {
    const proto = new THREE.Group();
    const trunkMat = mats.treeBark;

    const rootBase = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.72, 0.88, 8), trunkMat);
    rootBase.position.y = 0.44;
    rootBase.castShadow = true;
    rootBase.receiveShadow = true;
    proto.add(rootBase);
    for (let r = 0; r < 5; r++) {
      const ang = (r * Math.PI * 2) / 5 + 0.25;
      const rootSpur = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.65, 0.6), trunkMat);
      rootSpur.position.set(Math.cos(ang) * 0.4, 0.25, Math.sin(ang) * 0.4);
      rootSpur.rotation.y = -ang;
      rootSpur.rotation.x = 0.45;
      proto.add(rootSpur);
    }

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 3.1, 8), trunkMat);
    trunk.position.y = 2.0;
    trunk.rotation.z = 0.04;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    proto.add(trunk);

    // Gnarled branching boughs reaching naturally into the layered leaf canopy
    const boughs: [number, number, number, number, number, number][] = [
      [-0.68, 3.35, 0.24, 0.22, 0.62, 2.3],
      [0.72, 3.45, -0.22, -0.22, -0.58, 2.35],
      [0.24, 3.55, 0.7, 0.58, -0.18, 2.2],
      [-0.32, 3.4, -0.62, -0.55, 0.28, 2.15],
      [0.05, 4.15, -0.05, 0.12, -0.1, 1.9],
    ];
    for (const [bx, by, bz, rx, rz, len] of boughs) {
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.19, len, 6), trunkMat);
      branch.position.set(bx, by, bz);
      branch.rotation.set(rx, 0, rz);
      branch.castShadow = true;
      proto.add(branch);
    }

    // Botanical crossed alpha-cutout leaf-cluster sprays (replaces solid plastic icosahedrons)
    const leafCardMat = mats.leafCluster;
    const clusters: [number, number, number, number][] = [
      [0.0, 4.65, 0.0, 2.65],
      [-1.45, 3.95, 0.72, 2.15],
      [1.48, 4.05, -0.68, 2.2],
      [0.32, 5.15, 0.92, 2.05],
      [-0.82, 4.75, -1.05, 2.05],
      [0.92, 3.85, 1.15, 1.95],
      [-1.02, 3.72, -0.82, 1.85],
      [0.08, 5.65, -0.12, 1.9],
      [-0.45, 4.35, 1.45, 1.75],
      [1.52, 4.45, 0.35, 1.7],
      [-1.58, 4.38, -0.12, 1.65],
    ];
    clusters.forEach(([cx, cy, cz, cSize], idx) => {
      const sprayCount = idx < 4 ? 3 : 2;
      for (let s = 0; s < sprayCount; s++) {
        const card = new THREE.Mesh(new THREE.PlaneGeometry(cSize, cSize * 0.88), leafCardMat);
        card.position.set(
          cx + (s - 1) * 0.14,
          cy + (s % 2) * 0.12,
          cz + (s % 2 === 0 ? -0.1 : 0.1),
        );
        card.rotation.set(
          0.22 + ((idx + s) % 3) * 0.28 - 0.25,
          idx * 0.9 + (s * Math.PI) / sprayCount,
          ((idx * 7 + s * 3) % 5 - 2) * 0.14,
        );
        card.castShadow = true;
        card.receiveShadow = true;
        proto.add(card);
      }
      // One horizontal canopy cap card for lush overhead shadow & top silhouette
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(cSize * 0.92, cSize * 0.92), leafCardMat);
      cap.position.set(cx, cy + 0.22, cz);
      cap.rotation.set(-Math.PI / 2 + ((idx % 3) - 1) * 0.18, idx * 1.15, 0);
      cap.castShadow = true;
      cap.receiveShadow = true;
      proto.add(cap);
    });

    buckets = extractMergedBuckets(proto);
    shadeTreeCache.set(key, buckets);
  }

  const tree = buildInstancedBuckets(buckets);
  tree.scale.setScalar(scale);
  return tree;
}

export function createBananaTree(): THREE.Group {
  if (!bananaTreeCache) {
    const proto = new THREE.Group();
    const stemMat = getSharedStdMat('tree:bananaStem', { color: 0x5c7c38, roughness: 0.78 });
    const leafMat = getSharedStdMat('tree:bananaLeaf', {
      color: 0x3f8c36,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    const blossomMat = getSharedStdMat('tree:bananaBlossom', { color: 0x7f1d1d, roughness: 0.6 });

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 2.25, 7), stemMat);
    stem.position.y = 1.12;
    stem.castShadow = true;
    proto.add(stem);

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.55, 5), stemMat);
    stalk.position.set(0.22, 1.75, 0);
    stalk.rotation.z = -0.35;
    const flower = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), blossomMat);
    flower.rotation.x = Math.PI;
    flower.position.set(0.32, 1.48, 0);
    proto.add(stalk, flower);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.y = 2.0 + (i % 2) * 0.22;
      pivot.rotation.y = a;
      const leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.25, 1.55, 6), leafMat);
      leaf.rotation.x = Math.PI / 2 + 0.34;
      leaf.scale.set(1.65, 1, 0.14);
      leaf.position.set(0, 0.08, 0.76);
      leaf.castShadow = true;
      const midrib = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.028, 1.4, 5), stemMat);
      midrib.rotation.x = Math.PI / 2 + 0.34;
      midrib.position.set(0, 0.09, 0.72);
      pivot.add(leaf, midrib);
      proto.add(pivot);
    }

    bananaTreeCache = extractMergedBuckets(proto);
  }
  return buildInstancedBuckets(bananaTreeCache);
}

export function createCountryBoat(mats: MaterialLibrary): THREE.Group {
  const boat = new THREE.Group();
  const hullGeo = extrudeSideProfile(
    [
      [-2.3, 0.48],
      [-1.7, 0.05],
      [1.7, 0.05],
      [2.3, 0.52],
      [1.75, 0.36],
      [-1.75, 0.36],
    ],
    1.1,
    0.05,
  );
  const hull = new THREE.Mesh(hullGeo, mats.woodDark);
  hull.castShadow = true;
  boat.add(hull);

  const chhai = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 1.75, 10, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
    mats.bamboo,
  );
  chhai.rotation.z = Math.PI / 2;
  chhai.rotation.y = Math.PI / 2;
  chhai.position.set(0, 0.48, -0.15);
  boat.add(chhai);
  return boat;
}

export function createTubeWell(mats: MaterialLibrary): THREE.Group {
  const tw = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.14, 14), mats.concreteWall);
  base.position.y = 0.07;
  tw.add(base);

  const pumpMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42, metalness: 0.6 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.92, 10), pumpMat);
  body.position.y = 0.54;
  body.castShadow = true;
  tw.add(body);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.28, 8), pumpMat);
  spout.rotation.z = Math.PI / 3;
  spout.position.set(0.14, 0.72, 0);
  tw.add(spout);

  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.42, 4, 8), mats.ironMetal);
  handle.rotation.z = Math.PI / 2.6;
  handle.position.set(-0.18, 0.98, 0);
  tw.add(handle);
  return tw;
}

export function createRflChair(mats: MaterialLibrary, isRed = true): THREE.Group {
  const chair = new THREE.Group();
  const mat = isRed ? mats.rflRed : mats.rflBlue;

  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.05, 12), mat);
  seat.position.y = 0.44;
  chair.add(seat);

  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 10, 1, true, -Math.PI * 0.35, Math.PI * 0.7), mat);
  back.position.set(0, 0.65, -0.02);
  chair.add(back);

  for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.44, 6), mat);
    leg.position.set(lx, 0.22, lz);
    chair.add(leg);
  }
  return chair;
}

export function createVillageCow(): THREE.Group {
  const cow = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x9c6638, roughness: 0.85 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.82, 8, 12), coatMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.78, 0);
  body.castShadow = true;
  cow.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.42, 10), coatMat);
  neck.rotation.x = 0.65;
  neck.position.set(0, 0.92, 0.55);
  cow.add(neck);

  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.22, 6, 10), coatMat);
  head.rotation.x = Math.PI / 2.6;
  head.position.set(0, 0.96, 0.78);
  cow.add(head);

  for (const sx of [-0.09, 0.09]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.16, 6), hornMat);
    horn.position.set(sx, 1.12, 0.72);
    horn.rotation.z = sx * -2.2;
    cow.add(horn);
  }

  for (const [lx, lz] of [[-0.16, 0.34], [0.16, 0.34], [-0.16, -0.34], [0.16, -0.34]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.62, 8), coatMat);
    leg.position.set(lx, 0.31, lz);
    leg.castShadow = true;
    cow.add(leg);
  }
  return cow;
}
