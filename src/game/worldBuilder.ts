import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { applyBoxWorldUVs, mergeStaticGroupMeshes, scaleGeometryUVs } from './meshOptimizer';
import {
  createBananaTree,
  createCountryBoat,
  createPalmTree,
  createRflChair,
  createShadeTree,
  createTubeWell,
  createVillageCow,
} from './models';
import { createPosterTexture, createSignboardTexture } from './textures';
import {
  BoxCollider,
  InteractableTarget,
  LandmarkMarker,
  MapBuildingFootprint,
  NeighborhoodZone,
  ShopItem,
  WalkableRamp,
} from './types';

import {
  addArchitecturalWindow,
  addDetailedAcUnit,
  addDownpipeAndMeter,
  addPaneledDoorWithSteps,
  addPoliceOutpost,
  addRooftopEquipment,
  addWeaponGearShop,
  BuildingBuilderContext,
} from './worldBuildings';
import { POLICE_STATION_POS, WEAPON_SHOP_POS } from './crimeData';
import { buildWorldExpansion } from './worldExpansion';
import {
  extractBuildingFootprints,
  isPointOnRiverBridge,
  MAP_URBAN_ZONES,
  RIVER_BOUNDS,
} from './worldMapData';
import { buildWorldOuterExpansion } from './worldOuterExpansion';

export interface WorldData {
  colliders: BoxCollider[];
  buildingFootprints: MapBuildingFootprint[];
  ramps: WalkableRamp[];
  interactables: InteractableTarget[];
  zones: NeighborhoodZone[];
  landmarks: LandmarkMarker[];
  streetLampMeshes: THREE.Mesh[];
  nightLights: THREE.PointLight[];
  puddleMeshes: THREE.Mesh[];
  boats: THREE.Group[];
  flagMesh: THREE.Mesh | null;
  worldGroup: THREE.Group;
  groundHeightAt: (x: number, z: number) => number;
  updateStreaming?: (px: number, pz: number, viewDistance: number) => void;
  dispose: () => void;
}

const TEA_STALL_ITEMS: ShopItem[] = [
  { id: 'cha', nameBn: 'গরম দুধ চা', nameEn: 'Hot Milk Cha', price: 10, healthGain: 10, energyGain: 22, hungerGain: 8, description: 'Steaming sweet Bangladeshi street milk tea' },
  { id: 'rong_cha', nameBn: 'আদা রং চা', nameEn: 'Ginger Black Tea', price: 8, healthGain: 8, energyGain: 20, hungerGain: 5, description: 'Spiced ginger-lemon cha' },
  { id: 'singara', nameBn: 'গরম সিঙ্গারা', nameEn: 'Crispy Singara', price: 15, healthGain: 12, energyGain: 15, hungerGain: 26, description: 'Spiced potato & peanut pastry' },
  { id: 'biscuit', nameBn: 'টোস্ট বিস্কুট', nameEn: 'Bakery Toast Biscuit', price: 10, healthGain: 6, energyGain: 10, hungerGain: 16, description: 'Crunchy dipping biscuit' },
];

const GROCERY_ITEMS: ShopItem[] = [
  { id: 'water', nameBn: 'মিনারেল পানি', nameEn: 'Bottled Water', price: 20, healthGain: 10, energyGain: 25, hungerGain: 5, description: 'Cool drinking water' },
  { id: 'mango_juice', nameBn: 'আমের জুস', nameEn: 'Mango Juice', price: 30, healthGain: 15, energyGain: 28, hungerGain: 15, description: 'Sweet Bangladeshi mango drink' },
  { id: 'chanachur', nameBn: 'ঝাল চানাচুর', nameEn: 'Spicy Chanachur', price: 20, healthGain: 8, energyGain: 12, hungerGain: 24, description: 'Crunchy spicy street mix' },
  { id: 'biryani', nameBn: 'প্যাকেট বিরিয়ানি', nameEn: 'Kacchi Biryani Pack', price: 120, healthGain: 40, energyGain: 45, hungerGain: 65, description: 'Fragrant Bangladeshi kacchi biryani' },
];

const SWEET_SHOP_ITEMS: ShopItem[] = [
  { id: 'rosmalai', nameBn: 'খাঁটি রসমালাই', nameEn: 'Authentic Rosmalai', price: 150, healthGain: 35, energyGain: 55, hungerGain: 50, description: 'Rich traditional malai-soaked sweets' },
  { id: 'mishti_doi', nameBn: 'মাটির হাঁড়ির মিষ্টি দই', nameEn: 'Earthen-Pot Sweet Curd', price: 90, healthGain: 24, energyGain: 35, hungerGain: 36, description: 'Creamy earthen-pot sweet yogurt' },
  { id: 'shondesh', nameBn: 'ক্ষীর সন্দেশ', nameEn: 'Khir Shondesh', price: 60, healthGain: 18, energyGain: 28, hungerGain: 24, description: 'Rich condensed milk sweet' },
];

export function groundHeightAt(x: number, z: number): number {
  // Concrete River Bridge deck corridors spanning western river (z = -210, 0, +210)
  if (isPointOnRiverBridge(x, z, 6.8)) return 0.04;
  // Western canal/riverbed trough (x = -188..-132 outside the bridges)
  if (x <= -132 && x >= -188) {
    const depth = Math.min(Math.abs(x + 132), Math.abs(x + 188));
    return Math.max(-1.6, -depth * 0.14);
  }
  // Keep expanded playable city, outer districts, trans-river villages, and east airport corridor level at y = 0
  if (x > -420 && x < 420 && z > -400 && z < 400) return 0;
  if (x >= 380 && x <= 710 && z >= -260 && z <= 260) return 0;
  // Gentle natural outskirts undulations beyond playable bounds
  const distX = x > 0 ? Math.max(0, x - 710) : Math.max(0, -x - 420);
  const blend = THREE.MathUtils.clamp(
    Math.max(distX, Math.max(0, Math.abs(z) - 400)) / 36,
    0,
    1,
  );
  const wave = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 0.9 + Math.sin(x * 0.1 + z * 0.07) * 0.28;
  return wave * blend;
}

export function buildBangladeshWorld(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  mats: MaterialLibrary,
  isSoftwareGl: boolean,
): WorldData {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const colliders: BoxCollider[] = [];
  const ramps: WalkableRamp[] = [];
  const interactables: InteractableTarget[] = [];
  const streetLampMeshes: THREE.Mesh[] = [];
  const nightLights: THREE.PointLight[] = [];
  const puddleMeshes: THREE.Mesh[] = [];
  const boats: THREE.Group[] = [];
  const extraTextures: THREE.Texture[] = [];
  const extraMaterials: THREE.Material[] = [];
  const extraGeometries: THREE.BufferGeometry[] = [];
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const regCollider = (cx: number, cz: number, w: number, d: number, h = 6) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY: h,
    });
  };

  const makeSign = (
    bg: string,
    border: string,
    text: string,
    bn: string,
    en: string,
    w: number,
    h: number,
  ): THREE.Mesh => {
    const tex = createSignboardTexture(maxAniso, bg, border, text, bn, en);
    extraTextures.push(tex);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.08 });
    extraMaterials.push(mat);
    const geo = new THREE.BoxGeometry(w, h, 0.09);
    extraGeometries.push(geo);
    return new THREE.Mesh(geo, mat);
  };

  const bCtx: BuildingBuilderContext = {
    worldGroup,
    mats,
    extraMaterials,
    extraGeometries,
    interactables,
    nightLights,
    streetLampMeshes,
    isSoftwareGl,
    regCollider,
    makeSign,
  };

  const trackMerged = (meshes: THREE.Mesh[]) => {
    for (const m of meshes) extraGeometries.push(m.geometry);
  };

  const innerChunks: { cx: number; cz: number; radius: number; group: THREE.Group }[] = [];
  const makeInnerChunk = (name: string, cx: number, cz: number, radius: number): THREE.Group => {
    const grp = new THREE.Group();
    grp.name = `inner_${name}`;
    worldGroup.add(grp);
    innerChunks.push({ cx, cz, radius, group: grp });
    return grp;
  };
  const innerEastDighi = makeInnerChunk('east_dighi_mosque', 52, 16, 66);
  const innerWestSchoolVillage = makeInnerChunk('west_school_village', -88, 0, 74);
  const innerNorthBus = makeInnerChunk('north_town_bus', 4, -64, 56);
  const innerSouthMinar = makeInnerChunk('south_pond_minar', -14, 56, 60);

  const makeWallPoster = (bg: string, bn: string, sub: string): THREE.Mesh => {
    const tex = createPosterTexture(maxAniso, bg, bn, sub);
    extraTextures.push(tex);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    extraMaterials.push(mat);
    const geo = new THREE.PlaneGeometry(0.85, 1.05);
    extraGeometries.push(geo);
    return new THREE.Mesh(geo, mat);
  };

  // 1. REALISTIC SCULPTED SOIL & TERRAIN BASE (Expanded Open World + Regional Airport)
  const terrainShiftX = 120;
  const terrainGeo = new THREE.PlaneGeometry(1820, 1620, 108, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i) + terrainShiftX;
    const vz = posAttr.getZ(i);
    // Depress terrain cleanly underneath all urban concrete aprons to prevent Z-fighting
    let underCity = false;
    for (let u = 0; u < MAP_URBAN_ZONES.length; u++) {
      const a = MAP_URBAN_ZONES[u];
      if (vx > a.x + 2 && vx < a.x + a.w - 2 && vz > a.z + 2 && vz < a.z + a.h - 2) {
        underCity = true;
        break;
      }
    }
    posAttr.setY(i, underCity ? -0.10 : groundHeightAt(vx, vz));
  }
  terrainGeo.computeVertexNormals();
  scaleGeometryUVs(terrainGeo, 224, 202);
  const terrain = new THREE.Mesh(terrainGeo, mats.grass);
  terrain.position.x = terrainShiftX;
  terrain.receiveShadow = true;
  worldGroup.add(terrain);
  extraGeometries.push(terrainGeo);

  // Urban concrete ground apron (sits cleanly at y = 0.00 across core urban city)
  const cityGroundGeo = scaleGeometryUVs(new THREE.PlaneGeometry(324, 476), 54, 79);
  const cityGround = new THREE.Mesh(cityGroundGeo, mats.sidewalk);
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.set(88, 0.0, 0);
  cityGround.receiveShadow = true;
  worldGroup.add(cityGround);
  extraGeometries.push(cityGroundGeo);

  // Western Canal / River (extended across the full expanded map)
  const canalGeo = new THREE.PlaneGeometry(54, RIVER_BOUNDS.length);
  const canal = new THREE.Mesh(canalGeo, mats.water);
  canal.rotation.x = -Math.PI / 2;
  canal.position.set(RIVER_BOUNDS.centerX, -0.35, 0);
  worldGroup.add(canal);
  extraGeometries.push(canalGeo);

  // Concrete River Bridge spanning the Western River (x = -190..-132, z = 0)
  const riverBridge = new THREE.Group();
  riverBridge.position.set(-161, 0, 0);
  worldGroup.add(riverBridge);
  const rBridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(60, 0.28, 13.6), mats.concreteWall);
  rBridgeDeck.position.set(0, -0.11, 0);
  rBridgeDeck.receiveShadow = true;
  riverBridge.add(rBridgeDeck);
  for (const px of [-20, -7, 7, 20]) {
    for (const pz of [-5.2, 5.2]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 2.2, 10), mats.concreteDrain);
      pier.position.set(px, -1.2, pz);
      riverBridge.add(pier);
    }
  }
  const bridgeCurbGeo = applyBoxWorldUVs(new THREE.BoxGeometry(59, 0.28, 1.5), 59, 0.28, 1.5, 3.2);
  const bridgeRailGeo = new THREE.BoxGeometry(59, 0.95, 0.18);
  extraGeometries.push(bridgeCurbGeo, bridgeRailGeo);
  for (const rz of [-5.9, 5.9]) {
    const curb = new THREE.Mesh(bridgeCurbGeo, mats.sidewalk);
    curb.position.set(0, 0.14, rz);
    const rail = new THREE.Mesh(bridgeRailGeo, mats.ironMetal);
    rail.position.set(0, 0.65, rz > 0 ? 6.5 : -6.5);
    riverBridge.add(curb, rail);
    regCollider(-161, rz > 0 ? 6.5 : -6.5, 59, 0.4, 2.5);
  }
  const rBridgeSign = makeSign('#065f46', '#fde047', '#ffffff', 'নদী সেতু · ওপার বাংলা সংযোগ', 'RIVER BRIDGE · VILLAGE LINK', 5.8, 1.0);
  rBridgeSign.position.set(27, 2.6, -6.2);
  rBridgeSign.rotation.y = Math.PI / 2;
  riverBridge.add(rBridgeSign);

  // River Ghat (বাঁশের ও কংক্রিটের ঘাট) + Country Boats (নৌকা) at (-134, 16)
  const ghatPlatform = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 7), mats.concreteWall);
  ghatPlatform.position.set(-133, 0.05, 16);
  ghatPlatform.receiveShadow = true;
  worldGroup.add(ghatPlatform);

  const boat1 = createCountryBoat(mats);
  boat1.position.set(-140, -0.32, 13);
  boat1.rotation.y = 0.2;
  worldGroup.add(boat1);
  boats.push(boat1);

  const boat2 = createCountryBoat(mats);
  boat2.position.set(-142, -0.32, 21);
  boat2.rotation.y = -0.35;
  worldGroup.add(boat2);
  boats.push(boat2);

  // 2. ROAD NETWORK (Non-overlapping distinct Y tiers + intersection-segmented curbs & drains)
  const buildSegmentedIntervals = (
    start: number,
    end: number,
    cuts: [number, number][],
  ): [number, number][] => {
    let segs: [number, number][] = [[start, end]];
    for (const [cStart, cEnd] of cuts) {
      const next: [number, number][] = [];
      for (const [s, e] of segs) {
        if (cEnd <= s || cStart >= e) {
          next.push([s, e]);
        } else {
          if (cStart > s + 0.2) next.push([s, cStart]);
          if (cEnd < e - 0.2) next.push([cEnd, e]);
        }
      }
      segs = next;
    }
    return segs;
  };

  const addRoad = (
    x: number,
    z: number,
    w: number,
    len: number,
    rotY: number,
    mat: THREE.Material,
    hasSidewalks = true,
    yLevel = 0.04,
    cutIntervals: [number, number][] = [],
  ) => {
    const geo = new THREE.PlaneGeometry(w, len);
    if (mat === mats.asphaltRoad) {
      scaleGeometryUVs(geo, 1, Math.max(1, len / 18));
    } else if (mat === mats.asphaltPlain) {
      scaleGeometryUVs(geo, Math.max(1, w / 9), Math.max(1, len / 14));
    } else if (mat === mats.brickRoad) {
      scaleGeometryUVs(geo, Math.max(1, w / 5), Math.max(1, len / 7));
    } else if (mat === mats.villageDirt) {
      scaleGeometryUVs(geo, Math.max(1, w / 6), Math.max(1, len / 6));
    }
    const road = new THREE.Mesh(geo, mat);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = rotY;
    road.position.set(x, yLevel, z);
    road.receiveShadow = true;
    worldGroup.add(road);
    extraGeometries.push(geo);

    if (hasSidewalks) {
      const isNS = Math.abs(rotY) < 0.1;
      const axisCenter = isNS ? z : x;
      const segs = buildSegmentedIntervals(axisCenter - len / 2, axisCenter + len / 2, cutIntervals);

      for (const [segStart, segEnd] of segs) {
        const segLen = segEnd - segStart;
        if (segLen < 0.5) continue;
        const segMid = (segStart + segEnd) * 0.5;
        const curbGeo = applyBoxWorldUVs(new THREE.BoxGeometry(1.8, 0.14, segLen), 1.8, 0.14, segLen, 2.8);
        const drainGeo = new THREE.BoxGeometry(0.6, 0.06, segLen);
        extraGeometries.push(curbGeo, drainGeo);

        for (const side of [-1, 1]) {
          const curb = new THREE.Mesh(curbGeo, mats.sidewalk);
          const offset = side * (w / 2 + 0.9);
          if (isNS) {
            curb.position.set(x + offset, 0.075, segMid);
          } else {
            curb.rotation.y = rotY;
            curb.position.set(segMid, 0.075, z + offset);
          }
          curb.receiveShadow = true;
          worldGroup.add(curb);

          const drain = new THREE.Mesh(drainGeo, mats.concreteDrain);
          const dOffset = side * (w / 2 + 0.15);
          if (isNS) {
            drain.position.set(x + dOffset, 0.032, segMid);
          } else {
            drain.rotation.y = rotY;
            drain.position.set(segMid, 0.032, z + dOffset);
          }
          worldGroup.add(drain);
        }
      }
    }
  };

  const ewRoadCutsForNS: [number, number][] = [
    [-214.5, -205.5],
    [-151.0, -139.0],
    [-62.8, -53.2],
    [-5.8, 5.8],
    [53.2, 62.8],
    [139.5, 150.5],
    [205.5, 214.5],
  ];
  const nsRoadCutsForEW: [number, number][] = [
    [-218.5, -211.5],
    [-68.6, -61.4],
    [-7.5, 7.5],
    [57.5, 66.5],
    [139.0, 151.0],
    [210.0, 220.0],
  ];

  // Distinct vertical tiers eliminate 100% of intersection Z-fighting across the 4x city grid
  addRoad(0, 0, 14, 460, 0, mats.asphaltRoad, true, 0.058, ewRoadCutsForNS);
  addRoad(145, 0, 11, 440, 0, mats.asphaltRoad, true, 0.054, ewRoadCutsForNS);
  addRoad(62, 0, 8, 430, 0, mats.asphaltPlain, true, 0.050, ewRoadCutsForNS);
  addRoad(215, 0, 9, 430, 0, mats.asphaltPlain, true, 0.046, ewRoadCutsForNS);
  addRoad(-65, 0, 6.5, 430, 0, mats.brickRoad, false, 0.042);
  addRoad(-215, 0, 6, 300, 0, mats.brickRoad, false, 0.014);

  addRoad(-5, 0, 11, 460, Math.PI / 2, mats.asphaltRoad, true, 0.034, nsRoadCutsForEW);
  addRoad(74, -145, 11, 310, Math.PI / 2, mats.asphaltRoad, true, 0.030, nsRoadCutsForEW);
  addRoad(74, -58, 9, 310, Math.PI / 2, mats.asphaltPlain, true, 0.026, nsRoadCutsForEW);
  addRoad(74, 58, 9, 310, Math.PI / 2, mats.asphaltPlain, true, 0.020, nsRoadCutsForEW);
  addRoad(74, 145, 10, 310, Math.PI / 2, mats.asphaltPlain, true, 0.018, nsRoadCutsForEW);
  addRoad(74, -210, 8, 310, Math.PI / 2, mats.asphaltPlain, false, 0.016);
  addRoad(74, 210, 8, 310, Math.PI / 2, mats.asphaltPlain, false, 0.015);
  addRoad(-98, 18, 5, 68, Math.PI / 2, mats.villageDirt, false, 0.012);

  // Zebra Crossings (with polygonOffset + clean elevation above their respective roads)
  const zebraMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  extraMaterials.push(zebraMat);
  const zebraGeo = new THREE.PlaneGeometry(0.75, 3.2);
  extraGeometries.push(zebraGeo);
  for (let s = -5.5; s <= 5.5; s += 1.55) {
    for (const zPos of [-8.5, 8.5]) {
      const stripe = new THREE.Mesh(zebraGeo, zebraMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(s, 0.068, zPos);
      worldGroup.add(stripe);
    }
    for (const xPos of [-9.5, 9.5]) {
      const stripe = new THREE.Mesh(zebraGeo, zebraMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.rotation.z = Math.PI / 2;
      stripe.position.set(xPos, 0.044, s * 0.72);
      worldGroup.add(stripe);
    }
  }

  // Cast-iron Road Manhole Covers & Curb Storm-Drain Grates
  const manholeGeo = new THREE.CylinderGeometry(0.46, 0.48, 0.025, 16);
  const manholeRimGeo = new THREE.TorusGeometry(0.45, 0.03, 6, 16);
  const grateGeo = new THREE.BoxGeometry(0.48, 0.02, 0.78);
  extraGeometries.push(manholeGeo, manholeRimGeo, grateGeo);
  for (const mz of [-68, -34, -18, 22, 42, 72]) {
    for (const mx of [-3.4, 3.4]) {
      const cover = new THREE.Mesh(manholeGeo, mats.ironMetal);
      cover.position.set(mx, 0.064, mz);
      const rim = new THREE.Mesh(manholeRimGeo, mats.concreteDrain);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(mx, 0.068, mz);
      worldGroup.add(cover, rim);
    }
    for (const dxSide of [-7.15, 7.15]) {
      const grate = new THREE.Mesh(grateGeo, mats.ironMetal);
      grate.position.set(dxSide, 0.065, mz + 3.2);
      worldGroup.add(grate);
    }
  }

  // Painted Black-and-White Concrete Road Dividers (রোড ডিভাইডার) along main Highway (Instanced)
  const dividerWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.8 });
  const dividerBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const speedYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.75 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x2f6b2c, roughness: 0.88 });
  extraMaterials.push(dividerWhiteMat, dividerBlackMat, speedYellowMat, shrubMat);

  const divBlockGeo = new THREE.BoxGeometry(0.42, 0.28, 1.5);
  extraGeometries.push(divBlockGeo);
  const medianSegments: [number, number][] = [
    [-112, -66],
    [-48, -14],
    [14, 48],
    [66, 112],
  ];
  const whiteDividerMatrices: THREE.Matrix4[] = [];
  const blackDividerMatrices: THREE.Matrix4[] = [];
  const shrubMatrices: THREE.Matrix4[] = [];
  const tmpMat4 = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();

  for (const [zStart, zEnd] of medianSegments) {
    let idx = 0;
    for (let mz = zStart; mz <= zEnd; mz += 1.55) {
      tmpPos.set(0, 0.19, mz);
      tmpScale.set(1, 1, 1);
      tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
      if (idx % 2 === 0) {
        whiteDividerMatrices.push(tmpMat4.clone());
      } else {
        blackDividerMatrices.push(tmpMat4.clone());
      }
      if (idx % 4 === 1) {
        tmpPos.set(0, 0.45, mz);
        tmpScale.set(0.85 * 0.55, 0.9 * 0.55, 1.1 * 0.55);
        tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
        shrubMatrices.push(tmpMat4.clone());
      }
      idx++;
    }
  }
  if (whiteDividerMatrices.length > 0) {
    const whiteInst = new THREE.InstancedMesh(divBlockGeo, dividerWhiteMat, whiteDividerMatrices.length);
    whiteInst.receiveShadow = true;
    whiteDividerMatrices.forEach((m, i) => whiteInst.setMatrixAt(i, m));
    whiteInst.instanceMatrix.needsUpdate = true;
    whiteInst.computeBoundingSphere();
    worldGroup.add(whiteInst);
  }
  if (blackDividerMatrices.length > 0) {
    const blackInst = new THREE.InstancedMesh(divBlockGeo, dividerBlackMat, blackDividerMatrices.length);
    blackInst.receiveShadow = true;
    blackDividerMatrices.forEach((m, i) => blackInst.setMatrixAt(i, m));
    blackInst.instanceMatrix.needsUpdate = true;
    blackInst.computeBoundingSphere();
    worldGroup.add(blackInst);
  }

  // Yellow & Black Speed Breakers (স্পিড ব্রেকার)
  const addSpeedBreaker = (sx: number, sz: number, width: number, rotY = 0, baseY = 0.058) => {
    const sbGroup = new THREE.Group();
    sbGroup.position.set(sx, baseY, sz);
    sbGroup.rotation.y = rotY;
    const count = Math.floor(width / 0.8);
    for (let i = 0; i < count; i++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.78, 8, 1, false, 0, Math.PI),
        i % 2 === 0 ? speedYellowMat : dividerBlackMat,
      );
      seg.rotation.z = Math.PI / 2;
      seg.position.set((i - (count - 1) / 2) * 0.8, 0.005, 0);
      sbGroup.add(seg);
    }
    worldGroup.add(sbGroup);
  };
  addSpeedBreaker(0, -14.5, 13.0, 0, 0.058);
  addSpeedBreaker(0, 14.5, 13.0, 0, 0.058);
  addSpeedBreaker(-28, 0, 10.0, Math.PI / 2, 0.034);
  addSpeedBreaker(28, 0, 10.0, Math.PI / 2, 0.034);

  // Potholes & Rain Puddles (each positioned cleanly above its specific road tier)
  const potholeMat = new THREE.MeshStandardMaterial({
    color: 0x1e2022,
    roughness: 0.96,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x263842,
    normalMap: mats.water.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.025,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 2.2,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  mats.attachPuddleReflectionShader(puddleMat);
  extraMaterials.push(potholeMat, puddleMat);

  const roadSurfaceYAt = (rx: number, rz: number): number => {
    if (Math.abs(rx) <= 7.2) return 0.058;
    if (Math.abs(rx - 145) <= 5.8) return 0.054;
    if (Math.abs(rx - 62) <= 4.2) return 0.050;
    if (Math.abs(rx - 215) <= 4.6) return 0.046;
    if (Math.abs(rx + 65) <= 3.5) return 0.042;
    if (Math.abs(rz) <= 5.8) return 0.034;
    if (Math.abs(rz + 145) <= 5.8) return 0.030;
    if (Math.abs(rz + 58) <= 4.8) return 0.026;
    if (Math.abs(rz - 58) <= 4.8) return 0.020;
    if (Math.abs(rz - 145) <= 5.2) return 0.018;
    if (Math.abs(rz + 210) <= 4.2) return 0.016;
    if (Math.abs(rz - 210) <= 4.2) return 0.015;
    if (Math.abs(rx + 215) <= 3.2) return 0.014;
    if (Math.abs(rz - 18) <= 2.8 && rx < -64) return 0.012;
    return 0.015;
  };

  const puddleCoords: [number, number, number][] = [
    [-4.2, 16, 1.5], [3.8, -22, 1.8], [-3.2, -42, 1.4], [22, 3.2, 1.7],
    [-25, -3.5, 1.6], [4.4, 38, 1.9], [-64, 24, 2.2], [61, -16, 1.5],
    [-12, 55, 1.7], [28, -56, 1.6], [-85, 18, 2.0], [3.1, 74, 1.5],
  ];
  for (const [px, pz, rad] of puddleCoords) {
    const rBaseY = roadSurfaceYAt(px, pz);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.65, 12), potholeMat);
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(px, rBaseY + 0.008, pz);
    worldGroup.add(hole);

    const puddle = new THREE.Mesh(new THREE.CircleGeometry(rad, 16), puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(px, rBaseY + 0.015, pz);
    worldGroup.add(puddle);
    puddleMeshes.push(puddle);
  }

  // 2B. WALKABLE PEDESTRIAN FOOTOVER BRIDGE (ফুটওভার ব্রিজ) at z = -26
  const bridgeZ = -26;
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, 0, bridgeZ);
  worldGroup.add(bridgeGroup);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.25, 2.6), mats.concreteWall);
  deck.position.set(0, 4.4, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);

  // Side steel railings & overhead truss arch
  for (const rz of [-1.25, 1.25]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(19.6, 1.0, 0.08), mats.ironMetal);
    rail.position.set(0, 5.0, rz);
    bridgeGroup.add(rail);
  }
  const bridgeSign = makeSign('#065f46', '#fde047', '#ffffff', 'ফুটওভার ব্রিজ · সদর মোড়', 'CITY FOOTOVER BRIDGE · BANGLADESH', 6.4, 1.05);
  bridgeSign.position.set(0, 5.4, 1.35);
  bridgeGroup.add(bridgeSign);

  // Support pillars (outside road curb, below bridge deck maxY = 4.35 so top walkway stays unobstructed)
  for (const sx of [-8.2, 8.2]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4.35, 10), mats.concreteWall);
    pillar.position.set(sx, 2.18, 0);
    pillar.castShadow = true;
    bridgeGroup.add(pillar);
    regCollider(sx, bridgeZ, 0.72, 0.72, 4.35);
  }

  // Walkable sloped ramps on both sides (from ground/sidewalk y=0.14 up to deck y=4.52) with handrails
  const makeRampSide = (side: -1 | 1) => {
    const rampLen = 9.0;
    const rampGeo = new THREE.BoxGeometry(2.4, 0.24, rampLen);
    const rampMesh = new THREE.Mesh(rampGeo, mats.concreteWall);
    const angle = Math.atan2(4.38, 7.8);
    rampMesh.rotation.x = angle;
    rampMesh.position.set(side * 9.6, 2.24, 4.1);
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    bridgeGroup.add(rampMesh);
    extraGeometries.push(rampGeo);

    for (const rSide of [-1.14, 1.14]) {
      const rampRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, rampLen), mats.ironMetal);
      rampRail.rotation.x = angle;
      rampRail.position.set(side * 9.6 + rSide, 2.74, 4.1);
      bridgeGroup.add(rampRail);
    }

    ramps.push({
      minX: side * 9.6 - 1.25,
      maxX: side * 9.6 + 1.25,
      minZ: bridgeZ + 0.1,
      maxZ: bridgeZ + 8.3,
      yStart: 4.52,
      yEnd: 0.08,
      axis: 'z',
    });
  };
  makeRampSide(-1);
  makeRampSide(1);
  // Top deck walkable zone
  ramps.push({
    minX: -10.8,
    maxX: 10.8,
    minZ: bridgeZ - 1.35,
    maxZ: bridgeZ + 1.35,
    yStart: 4.52,
    yEnd: 4.52,
    axis: 'x',
  });
  trackMerged(mergeStaticGroupMeshes(bridgeGroup, { disposeSourceGeometries: false }));

  // 3. ELECTRIC POLES, TANGLED WIRES & WALL POSTERS
  const polePositions: [number, number][] = [
    [9, -75], [9, -40], [9, -15], [9, 18], [9, 45], [9, 75],
    [-9, -75], [-9, -40], [-9, -15], [-9, 18], [-9, 45], [-9, 75],
    [26, 8], [48, 8], [-26, 8], [-48, 8],
  ];
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x16171a });
  const insulatorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.08 });
  extraMaterials.push(wireMat, insulatorMat);

  polePositions.forEach(([px, pz], idx) => {
    const pole = new THREE.Group();
    pole.position.set(px, 0, pz);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 7.6, 10), mats.concreteWall);
    mast.position.y = 3.8;
    mast.castShadow = true;
    pole.add(mast);

    // Twin galvanized steel cross-arms + 3 ceramic suspension insulator bells
    for (const armY of [6.9, 6.45]) {
      const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.09, 0.12), mats.ironMetal);
      crossArm.position.y = armY;
      pole.add(crossArm);
    }
    for (const ix of [-0.68, 0, 0.68]) {
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.18, 8), insulatorMat);
      bell.position.set(ix, 7.03, 0);
      pole.add(bell);
    }

    const armDir = px > 0 ? -1 : 1;
    const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 1.75, 6), mats.ironMetal);
    lampArm.rotation.z = (Math.PI / 2.4) * armDir;
    lampArm.position.set(armDir * 0.72, 6.1, 0);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.28), mats.ironMetal);
    hood.position.set(armDir * 1.45, 6.42, 0);
    pole.add(lampArm, hood);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), mats.streetLampGlow);
    bulb.position.set(armDir * 1.45, 6.32, 0);
    pole.add(bulb);
    streetLampMeshes.push(bulb);

    // Coiled fiber telecom loop hanging below cross-arm
    const fiberCoil = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 14), mats.rubberTire);
    fiberCoil.position.set(0.24, 4.35, 0.16);
    pole.add(fiberCoil);

    if (!isSoftwareGl && idx % 3 === 0) {
      const pt = new THREE.PointLight(0xffb95c, 0, 22, 1.8);
      pt.position.set(px + armDir * 1.45, 6.1, pz);
      pt.visible = false;
      scene.add(pt);
      nightLights.push(pt);
    }

    if (idx % 4 === 0) {
      // Finned cylindrical pole-mounted transformer + HV bushings
      const xformer = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.88, 12), mats.ironMetal);
      xformer.position.set(0, 5.05, 0.42);
      pole.add(xformer);
      for (const bx of [-0.14, 0, 0.14]) {
        const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.2, 6), insulatorMat);
        bush.position.set(bx, 5.58, 0.42);
        pole.add(bush);
      }
    }

    // Authentic coaching/tuition posters wrapped on poles
    if (idx % 3 === 1) {
      const poster = makeWallPoster(idx % 2 === 0 ? '#fef08a' : '#bae6fd', 'ভর্তি চলছে!', 'ম্যাথ ও ইংরেজি');
      poster.position.set(0, 2.2, 0.21);
      pole.add(poster);
    }

    worldGroup.add(pole);
    trackMerged(mergeStaticGroupMeshes(pole, { exclude: streetLampMeshes, disposeSourceGeometries: false }));
    regCollider(px, pz, 0.55, 0.55, 7.6);
  });

  const wiresGroup = new THREE.Group();
  worldGroup.add(wiresGroup);
  const addWireSpan = (x1: number, z1: number, x2: number, z2: number, strands = 3) => {
    for (let s = 0; s < strands; s++) {
      const off = (s - 1) * 0.32;
      const midX = (x1 + x2) / 2 + off * 0.4;
      const midZ = (z1 + z2) / 2;
      const sag = 5.75 - (s % 2) * 0.42;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x1 + off, 6.85 - s * 0.15, z1),
        new THREE.Vector3(midX, sag, midZ),
        new THREE.Vector3(x2 + off, 6.85 - s * 0.15, z2),
      ]);
      const geo = new THREE.TubeGeometry(curve, 10, 0.024, 4, false);
      extraGeometries.push(geo);
      const wire = new THREE.Mesh(geo, wireMat);
      wiresGroup.add(wire);
    }
  };
  for (let i = 0; i < 5; i++) {
    addWireSpan(polePositions[i][0], polePositions[i][1], polePositions[i + 1][0], polePositions[i + 1][1], 4);
    addWireSpan(polePositions[i + 6][0], polePositions[i + 6][1], polePositions[i + 7][0], polePositions[i + 7][1], 4);
  }
  addWireSpan(9, -15, 26, 8, 3);
  addWireSpan(26, 8, 48, 8, 3);
  addWireSpan(-9, -15, -26, 8, 3);
  addWireSpan(-26, 8, -48, 8, 3);
  trackMerged(mergeStaticGroupMeshes(wiresGroup, { disposeSourceGeometries: false }));

  // Bangladeshi Road Signs
  const addRoadSign = (x: number, z: number, rotY: number, bn: string, en: string) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), mats.ironMetal);
    post.position.y = 1.6;
    g.add(post);
    const board = makeSign('#065f46', '#ffffff', '#ffffff', bn, en, 2.5, 0.95);
    board.position.y = 3.1;
    g.add(board);
    worldGroup.add(g);
  };
  addRoadSign(8.5, -10.5, -Math.PI / 4, 'সদর মোড় ↑  দক্ষিণ পুকুরপাড় ↓', 'City Center · South Pondside');
  addRoadSign(-8.5, 10.5, Math.PI * 0.75, '← পশ্চিম পাড়া · সবুজ গ্রাম  |  বড় দীঘি →', 'West Para / Village ← | Dighi Park →');

  const addBench = (
    wx: number,
    wz: number,
    rotY: number,
    labelBn: string,
    labelEn: string,
    isPark = false,
    targetParent: THREE.Group = worldGroup,
  ) => {
    const bg = new THREE.Group();
    bg.position.set(wx, 0, wz);
    bg.rotation.y = rotY;
    const mat = isPark ? mats.concreteWall : mats.woodWarm;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.55), mat);
    seat.position.y = 0.48;
    bg.add(seat);
    for (const lx of [-0.85, 0.85]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.48), mats.woodDark);
      leg.position.set(lx, 0.23, 0);
      bg.add(leg);
    }
    if (isPark) {
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.48, 0.1), mat);
      back.position.set(0, 0.78, -0.24);
      bg.add(back);
    }
    targetParent.add(bg);

    interactables.push({
      id: `bench_${wx}_${wz}`,
      type: 'bench',
      labelBn,
      labelEn,
      promptText: `Sit on ${labelEn}`,
      position: new THREE.Vector3(wx, 0, wz),
      radius: 2.3,
      seatRotationY: rotY,
      seatOffsetY: 0.48,
    });
  };

  // 4. MAMA'S TEA STALL (মামার চায়ের দোকান) + "বাকি চেয়ে লজ্জা দিবেন না" + RFL Chairs
  const teaGroup = new THREE.Group();
  teaGroup.position.set(16, 0, 12);
  worldGroup.add(teaGroup);

  const teaFloor = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 5.6), mats.concreteWall);
  teaFloor.position.y = 0.07;
  teaFloor.receiveShadow = true;
  teaGroup.add(teaFloor);

  const teaBack = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.7, 0.25), mats.woodDark);
  teaBack.position.set(0, 1.35, 2.4);
  teaBack.castShadow = true;
  teaGroup.add(teaBack);
  regCollider(16, 14.4, 6.8, 0.35, 2.8);

  for (const [px, pz] of [[-3.2, -2.4], [3.2, -2.4], [-3.2, 2.4], [3.2, 2.4]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 2.85, 8), mats.bamboo);
    p.position.set(px, 1.42, pz);
    p.castShadow = true;
    teaGroup.add(p);
  }

  const teaRoof = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.12, 6.2), mats.tinRoofBlue);
  teaRoof.position.set(0, 2.95, 0);
  teaRoof.rotation.x = 0.08;
  teaRoof.castShadow = true;
  teaGroup.add(teaRoof);

  const teaCounter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 0.85), mats.woodWarm);
  teaCounter.position.set(-0.6, 0.52, 1.1);
  teaCounter.castShadow = true;
  teaGroup.add(teaCounter);
  regCollider(15.4, 13.1, 3.4, 0.9, 1.2);

  const burnerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.45 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const bananaYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
  const biscuitMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 });
  const ceramicWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
  extraMaterials.push(burnerMat, flameMat, bananaYellowMat, biscuitMat, ceramicWhiteMat);

  const teaCounterTop = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.08, 0.94), mats.concreteWall);
  teaCounterTop.position.set(-0.6, 1.02, 1.1);
  teaGroup.add(teaCounterTop);

  // Gas burner stove + blue flame + brass/steel kettle with spout & handle
  const stove = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.56), burnerMat);
  stove.position.set(-1.55, 1.13, 1.05);
  const flameRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 14), flameMat);
  flameRing.rotation.x = Math.PI / 2;
  flameRing.position.set(-1.55, 1.21, 1.05);
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.32, 12), mats.chromeMetal);
  kettle.position.set(-1.55, 1.37, 1.05);
  const kettleLid = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mats.ironMetal);
  kettleLid.position.set(-1.55, 1.55, 1.05);
  const kettleSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.24, 8), mats.chromeMetal);
  kettleSpout.rotation.z = -0.65;
  kettleSpout.position.set(-1.37, 1.4, 1.05);
  const kettleHandle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 10, Math.PI), mats.ironMetal);
  kettleHandle.rotation.z = Math.PI / 2;
  kettleHandle.position.set(-1.72, 1.37, 1.05);
  teaGroup.add(stove, flameRing, kettle, kettleLid, kettleSpout, kettleHandle);

  // Glass biscuit jars filled with biscuits & condensed milk tins + ceramic cups
  for (let j = 0; j < 3; j++) {
    const jx = -0.75 + j * 0.44;
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.32, 12), mats.glassTinted);
    jar.position.set(jx, 1.22, 1.05);
    const jarLid = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 12), mats.busBodyRed);
    jarLid.position.set(jx, 1.39, 1.05);
    const jarContents = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 10), biscuitMat);
    jarContents.position.set(jx, 1.18, 1.05);
    teaGroup.add(jar, jarLid, jarContents);
  }
  for (let c = 0; c < 4; c++) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.08, 8), ceramicWhiteMat);
    cup.position.set(0.55 + (c % 2) * 0.14, 1.1 + Math.floor(c / 2) * 0.07, 1.05);
    teaGroup.add(cup);
  }

  // Hanging ripe banana bunch (কলার ছড়ি) from bamboo rafter
  const bananaStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6), mats.bamboo);
  bananaStem.position.set(1.75, 2.55, -1.65);
  teaGroup.add(bananaStem);
  for (let b = 0; b < 8; b++) {
    const ang = (b * Math.PI * 2) / 4;
    const ban = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.16, 6), bananaYellowMat);
    ban.position.set(1.75 + Math.cos(ang) * 0.06, 2.38 - Math.floor(b / 4) * 0.12, -1.65 + Math.sin(ang) * 0.06);
    ban.rotation.z = Math.cos(ang) * 0.45;
    teaGroup.add(ban);
  }

  const teaBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mats.warmBulb);
  teaBulb.position.set(0, 2.65, 0);
  teaGroup.add(teaBulb);
  if (!isSoftwareGl) {
    const teaLight = new THREE.PointLight(0xffb558, 0, 11, 1.8);
    teaLight.position.set(16, 2.5, 12);
    teaLight.visible = false;
    scene.add(teaLight);
    nightLights.push(teaLight);
  }

  const teaSign = makeSign('#0b5345', '#f59e0b', '#fef08a', 'মামার চায়ের দোকান', 'MAMA TEA STALL · CHA & SINGARA', 4.6, 1.15);
  teaSign.position.set(0, 3.35, -2.75);
  teaSign.rotation.y = Math.PI;
  teaGroup.add(teaSign);

  // Classic Bangladeshi Wall Plaque: "বাকি চেয়ে লজ্জা দিবেন না"
  const bakiTea = makeSign('#fef08a', '#b91c1c', '#991b1b', 'বাকি চেয়ে লজ্জা দিবেন না', 'NO CREDIT · CASH ONLY', 2.8, 0.72);
  bakiTea.position.set(0, 2.15, 2.25);
  bakiTea.rotation.y = Math.PI;
  teaGroup.add(bakiTea);
  trackMerged(mergeStaticGroupMeshes(teaGroup, { disposeSourceGeometries: false }));

  // Classic RFL Red & Blue Plastic Chairs outside tea stall
  const chair1 = createRflChair(mats, true);
  chair1.position.set(13.6, 0, 9.6);
  chair1.rotation.y = 0.4;
  const chair2 = createRflChair(mats, false);
  chair2.position.set(14.6, 0, 9.4);
  chair2.rotation.y = -0.3;
  worldGroup.add(chair1, chair2);

  addBench(16.8, 9.8, Math.PI, 'চায়ের বেঞ্চ', 'Tea Stall Bench');
  addBench(19.6, 11.5, -Math.PI / 2, 'চায়ের বেঞ্চ', 'Tea Stall Bench');

  interactables.push({
    id: 'shop_tea',
    type: 'shop',
    labelBn: 'মামার চায়ের দোকান',
    labelEn: "Mama's Tea Stall",
    promptText: 'Order Cha & Snacks',
    position: new THREE.Vector3(15.4, 0, 11.4),
    radius: 3.2,
    shopItems: TEA_STALL_ITEMS,
    shopTitleBn: 'মামার চায়ের দোকান',
    shopTitleEn: "Mama's Tea Stall",
    landmarkId: 'tea_stall',
  });

  // 5. WALK-IN SHOPS WITH AUTHENTIC REQUESTED BANGLA SIGNS
  const shopTileMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.45,
  });
  const shopTubeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const shopMoldingMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 });
  const walkInProdMats = [0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b].map(
    (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45 }),
  );
  const sackMat = new THREE.MeshStandardMaterial({ color: 0xc2a878, roughness: 0.95 });
  extraMaterials.push(shopTileMat, shopTubeMat, shopMoldingMat, sackMat, ...walkInProdMats);

  const buildWalkInShop = (
    cx: number,
    cz: number,
    rotY: number,
    titleBn: string,
    titleEn: string,
    bgHex: string,
    facadeIdx: number,
    landmarkId: string,
    shopItems: ShopItem[],
    hasNoCreditSign: boolean,
  ) => {
    const sg = new THREE.Group();
    sg.position.set(cx, 0, cz);
    sg.rotation.y = rotY;
    worldGroup.add(sg);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.16, 7.6), shopTileMat);
    floor.position.y = 0.08;
    floor.receiveShadow = true;
    sg.add(floor);

    const back = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.6, 0.3), mats.facades[facadeIdx]);
    back.position.set(0, 1.8, 3.65);
    back.castShadow = true;
    back.receiveShadow = true;
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.6, 7.6), mats.facades[facadeIdx]);
    left.position.set(-4.05, 1.8, 0);
    left.castShadow = true;
    left.receiveShadow = true;
    const right = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.6, 7.6), mats.facades[facadeIdx]);
    right.position.set(4.05, 1.8, 0);
    right.castShadow = true;
    right.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.34, 8.3), mats.concreteWall);
    roof.position.set(0, 3.7, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;

    // Baseboard skirting & rolled metal shutter housing + steel side tracks at front (-Z)
    const moldB = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.14, 0.06), shopMoldingMat);
    moldB.position.set(0, 0.23, 3.47);
    const shutterHood = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.44, 0.44), mats.ironMetal);
    shutterHood.position.set(0, 3.22, -3.65);
    const shutterSlat = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.38, 0.07), mats.tinRoofSilver);
    shutterSlat.position.set(0, 2.84, -3.65);
    sg.add(moldB, shutterHood, shutterSlat);
    for (const cxRail of [-3.84, 3.84]) {
      const railChannel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.95, 0.12), mats.ironMetal);
      railChannel.position.set(cxRail, 1.62, -3.65);
      sg.add(railChannel);
    }

    // Rooftop parapet trim + front corrugated metal awning overhang + steel tension struts & support posts
    const shopParapet = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.32, 8.4), mats.concreteDrain);
    shopParapet.position.set(0, 4.02, 0);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(8.7, 0.08, 1.85),
      facadeIdx % 2 === 0 ? mats.tinRoofBlue : mats.tinRoofRust,
    );
    awning.position.set(0, 2.78, -4.65);
    awning.rotation.x = -0.22;
    for (const px of [-3.9, 3.9]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.55, 8), mats.ironMetal);
      post.position.set(px, 1.32, -5.35);
      sg.add(post);
    }
    // Ceiling fan + glowing tube light fixture
    const fanShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), mats.chromeMetal);
    fanShaft.position.set(0, 3.34, -0.4);
    const fanMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10), shopTileMat);
    fanMotor.position.set(0, 3.14, -0.4);
    sg.add(fanShaft, fanMotor);
    for (let fb = 0; fb < 3; fb++) {
      const ang = (fb * Math.PI * 2) / 3;
      const fBlade = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.12), shopTileMat);
      fBlade.position.set(Math.cos(ang) * 0.4, 3.14, -0.4 + Math.sin(ang) * 0.4);
      fBlade.rotation.y = -ang;
      fBlade.rotation.x = 0.12;
      sg.add(fBlade);
    }
    const tubeRail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.12), mats.chromeMetal);
    tubeRail.position.set(0, 3.48, 1.3);
    const tubeGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.42, 8), shopTubeMat);
    tubeGlow.rotation.z = Math.PI / 2;
    tubeGlow.position.set(0, 3.42, 1.3);
    const shopBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mats.warmBulb);
    shopBulb.position.set(0, 3.35, -2.1);
    sg.add(back, left, right, roof, shopParapet, awning, tubeRail, tubeGlow, shopBulb);

    // Transform local wall boxes into world colliders based on rotY (supports 0 or PI or +-PI/2)
    const addLocalCol = (lx: number, lz: number, w: number, d: number) => {
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const wx = cx + lx * cos + lz * sin;
      const wz = cz - lx * sin + lz * cos;
      const ww = Math.abs(w * cos) + Math.abs(d * sin);
      const dd = Math.abs(w * sin) + Math.abs(d * cos);
      regCollider(wx, wz, ww, dd, 3.8);
    };

    addLocalCol(0, 3.65, 8.4, 0.4);
    addLocalCol(-4.05, 0, 0.4, 7.6);
    addLocalCol(4.05, 0, 0.4, 7.6);
    addLocalCol(1.2, 0.2, 3.8, 0.9);

    // Stocked Multi-Tier Back Shelf Unit with colorful jars & cartons
    const shelfBackPanel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.3, 0.08), mats.woodDark);
    shelfBackPanel.position.set(0, 1.3, 3.34);
    sg.add(shelfBackPanel);
    for (const sx of [-3.35, -1.1, 1.1, 3.35]) {
      const div = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 0.56), mats.woodDark);
      div.position.set(sx, 1.3, 3.08);
      sg.add(div);
    }
    const gMats = walkInProdMats;
    for (const [ti, sy] of [0.52, 1.1, 1.68, 2.22].entries()) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(6.75, 0.06, 0.54), mats.woodWarm);
      plank.position.set(0, sy, 3.08);
      sg.add(plank);
      for (let px = -2.9; px <= 2.9; px += 0.56) {
        if (Math.abs(px + 1.1) < 0.18 || Math.abs(px - 1.1) < 0.18) continue;
        const gm = gMats[(ti + Math.abs(Math.round(px * 3))) % gMats.length];
        const prod =
          ti % 2 === 0
            ? new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.26), gm)
            : new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.28, 8), gm);
        prod.position.set(px, sy + 0.18, 3.06);
        sg.add(prod);
      }
    }

    // See-through Beverage Cooler on left side with 3D bottles inside
    const coolerCab = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.15, 0.9), shopMoldingMat);
    coolerCab.position.set(-3.2, 1.18, 2.2);
    const coolerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.72, 0.06), mats.glassTinted);
    coolerGlass.position.set(-3.2, 1.22, 1.72);
    const coolerTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.08), shopTubeMat);
    coolerTop.position.set(-3.2, 2.14, 1.73);
    sg.add(coolerCab, coolerGlass, coolerTop);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const btl = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.23, 8), gMats[(r + c) % 3]);
        btl.position.set(-3.42 + c * 0.22, 0.65 + r * 0.48, 1.94);
        sg.add(btl);
      }
    }

    for (let s = 0; s < 4; s++) {
      const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.44, 0.72, 10), sackMat);
      sack.position.set(-2.6 + s * 0.92, 0.45, 0.35);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 10), mats.woodDark);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(-2.6 + s * 0.92, 0.8, 0.35);
      sg.add(sack, collar);
    }

    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.96, 0.82), mats.woodDark);
    counter.position.set(1.2, 0.56, 0.2);
    const counterGlass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 0.72), mats.glassTinted);
    counterGlass.position.set(0.75, 1.26, 0.2);
    const counterTrim = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.04, 0.74), mats.chromeMetal);
    counterTrim.position.set(0.75, 1.48, 0.2);
    const counterTray = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.45), mats.chromeMetal);
    counterTray.position.set(2.45, 1.08, 0.2);
    sg.add(counter, counterGlass, counterTrim, counterTray);
    for (let dc = -0.15; dc <= 1.65; dc += 0.45) {
      const trayItem = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.42), gMats[Math.round(dc * 4) % gMats.length]);
      trayItem.position.set(dc, 1.14, 0.2);
      sg.add(trayItem);
    }

    const sign = makeSign(bgHex, '#facc15', '#ffffff', titleBn, titleEn, 6.8, 1.35);
    sign.position.set(0, 3.9, -4.26);
    sign.rotation.y = Math.PI;
    sg.add(sign);

    if (hasNoCreditSign) {
      const baki = makeSign('#ffffff', '#dc2626', '#991b1b', 'বাকি চেয়ে লজ্জা দিবেন না', 'বাকি চাহিয়া লজ্জা দিবেন না', 3.4, 0.82);
      baki.position.set(0, 2.65, 3.44);
      baki.rotation.y = Math.PI;
      sg.add(baki);

      const frontBaki = makeSign('#fef08a', '#991b1b', '#7f1d1d', 'বাকি চেয়ে লজ্জা দিবেন না', 'CASH ONLY', 2.8, 0.65);
      frontBaki.position.set(2.2, 2.25, -3.96);
      frontBaki.rotation.y = Math.PI;
      sg.add(frontBaki);
    }

    trackMerged(mergeStaticGroupMeshes(sg, { disposeSourceGeometries: false }));

    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const ix = cx + 0 * cos - 1.2 * sin;
    const iz = cz - 0 * sin - 1.2 * cos;

    interactables.push({
      id: `shop_${landmarkId}`,
      type: 'shop',
      labelBn: titleBn,
      labelEn: titleEn,
      promptText: `Enter ${titleEn}`,
      position: new THREE.Vector3(ix, 0, iz),
      radius: 3.5,
      shopItems,
      shopTitleBn: titleBn,
      shopTitleEn: titleEn,
      landmarkId,
    });
  };

  // আরিফ জেনারেল স্টোর (Arif General Store)
  buildWalkInShop(
    -18,
    15,
    0,
    'আরিফ জেনারেল স্টোর',
    'ARIF GENERAL STORE',
    '#1e3a8a',
    0,
    'arif_store',
    GROCERY_ITEMS,
    true,
  );

  // আমতলী ডিপার্টমেন্টাল স্টোর (Amtoli Departmental Store)
  buildWalkInShop(
    19,
    -15,
    Math.PI,
    'আমতলী ডিপার্টমেন্টাল স্টোর',
    'AMTOLI DEPARTMENTAL STORE',
    '#065f46',
    2,
    'amtoli_store',
    GROCERY_ITEMS,
    true,
  );

  // খাঁটি মিষ্টি ভাণ্ডার - Traditional Rosmalai & Sweet Shop
  buildWalkInShop(
    32,
    -15,
    Math.PI,
    'খাঁটি মিষ্টি ভাণ্ডার · রসমালাই',
    'AUTHENTIC MISHTI BHANDAR · SWEETS',
    '#881337',
    1,
    'mishti_bhandar',
    SWEET_SHOP_ITEMS,
    false,
  );

  // মা-বাবার দোয়া স্টোর (Ma-Babar Doa Store)
  buildWalkInShop(
    24,
    43,
    0,
    'মা-বাবার দোয়া স্টোর',
    'MA-BABAR DOA STORE · BANGLADESH',
    '#7c2d12',
    3,
    'mababar_doa_store',
    GROCERY_ITEMS,
    true,
  );

  // 6. KACHA BAZAR (কাঁচাবাজার) — Note: Interactive Fuchka/Jilapi/Cha vendor cart at (-14, -12) is built by StreetFoodVendorController
  // Vegetable Kacha Bazar Stalls at (-29, -13)
  const kachaGroup = new THREE.Group();
  kachaGroup.position.set(-29, 0, -13);
  worldGroup.add(kachaGroup);

  const kTarp = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 6.8, 10, 1, true, -0.45, Math.PI * 0.9), mats.tinRoofBlue);
  kTarp.rotation.z = Math.PI / 2;
  kTarp.position.set(0, 2.75, 0);
  kTarp.castShadow = true;
  kachaGroup.add(kTarp);

  for (const px of [-3.1, 0, 3.1]) {
    for (const pz of [-1.25, 1.25]) {
      const bPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.65, 6), mats.bamboo);
      bPost.position.set(px, 1.32, pz);
      bPost.castShadow = true;
      kachaGroup.add(bPost);
    }
  }
  const kTable = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.12, 1.65), mats.bamboo);
  kTable.position.set(0, 0.76, 0);
  kTable.castShadow = true;
  kachaGroup.add(kTable);
  for (const lx of [-2.7, 0, 2.7]) {
    for (const lz of [-0.65, 0.65]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.76, 6), mats.woodDark);
      leg.position.set(lx, 0.38, lz);
      kachaGroup.add(leg);
    }
  }
  regCollider(-29, -13, 6.0, 1.7, 1.3);

  const produceColors = [0xdc2626, 0x16a34a, 0xeab308, 0x9a3412, 0xf97316];
  for (let b = 0; b < 5; b++) {
    const bx = -2.3 + b * 1.15;
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.3, 12), mats.bamboo);
    basket.position.set(bx, 0.96, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 6, 12), mats.woodDark);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(bx, 1.1, 0);
    kachaGroup.add(basket, rim);
    const vegMat = new THREE.MeshStandardMaterial({ color: produceColors[b], roughness: 0.72 });
    extraMaterials.push(vegMat);
    for (let p = 0; p < 7; p++) {
      const ang = (p / 6) * Math.PI * 2;
      const rad = p === 0 ? 0 : 0.18;
      const veg = new THREE.Mesh(new THREE.SphereGeometry(b === 4 ? 0.16 : 0.13, 8, 8), vegMat);
      veg.scale.y = b === 1 ? 1.35 : 0.92;
      veg.position.set(bx + Math.cos(ang) * rad, 1.12 + (p === 0 ? 0.08 : 0), Math.sin(ang) * rad);
      kachaGroup.add(veg);
    }
  }

  // Hanging brass balance weighing scale (দাঁড়িপাল্লা) & market bulb
  const scaleCord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 5), mats.ironMetal);
  scaleCord.position.set(2.2, 2.25, 0.4);
  const scaleBeam = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.04), mats.chromeMetal);
  scaleBeam.position.set(2.2, 1.9, 0.4);
  const marketBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mats.warmBulb);
  marketBulb.position.set(-0.6, 2.55, 0.3);
  kachaGroup.add(scaleCord, scaleBeam, marketBulb);

  const kSign = makeSign('#14532d', '#fde047', '#ffffff', 'তাজা কাঁচাবাজার', 'FRESH VEGETABLE BAZAAR', 4.4, 0.95);
  kSign.position.set(0, 2.75, 1.85);
  kachaGroup.add(kSign);
  trackMerged(mergeStaticGroupMeshes(kachaGroup, { disposeSourceGeometries: false }));

  // 7. SHAHEED MINAR CHATTAR (শহীদ মিনার চত্বর) at (-24, 42)
  const minarGroup = new THREE.Group();
  minarGroup.position.set(-24, 0, 42);
  innerSouthMinar.add(minarGroup);

  const mBase = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.4, 0.45, 18), mats.mosqueMarble);
  mBase.position.y = 0.22;
  mBase.receiveShadow = true;
  minarGroup.add(mBase);

  const mSunMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  extraMaterials.push(mSunMat);
  const mSun = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.15, 20), mSunMat);
  mSun.rotation.x = Math.PI / 2;
  mSun.position.set(0, 2.7, -1.3);
  minarGroup.add(mSun);

  const colHeights = [3.6, 4.8, 6.2, 4.8, 3.6];
  colHeights.forEach((ch, idx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, ch, 0.35), mats.mosqueMarble);
    col.position.set((idx - 2) * 1.15, ch / 2 + 0.4, 0.2);
    if (idx === 2) col.rotation.x = 0.18; // classic angled Shaheed Minar head
    col.castShadow = true;
    minarGroup.add(col);
  });
  trackMerged(mergeStaticGroupMeshes(minarGroup, { disposeSourceGeometries: false }));
  regCollider(-24, 42, 6.4, 3.2, 6.4);

  // 8. EVERYDAY BANGLADESH STREET PROPS (Construction Brick/Sand, Dustbins, Tube Well, Village Cow, Paddy Fields)
  const sandSiteMat = new THREE.MeshStandardMaterial({
    map: mats.villageDirt.map,
    normalMap: mats.villageDirt.normalMap,
    color: 0xe6c78c,
    roughness: 0.94,
  });
  extraMaterials.push(sandSiteMat);
  const addBrickSandSite = (bx: number, bz: number, targetParent: THREE.Group = worldGroup) => {
    const g = new THREE.Group();
    g.position.set(bx, 0, bz);
    const bricks = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.92, 1.4), mats.exposedBrick);
    bricks.position.set(-0.9, 0.46, 0);
    bricks.receiveShadow = true;
    const sand = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.12, 12), sandSiteMat);
    sand.position.set(1.1, 0.56, 0.2);
    sand.receiveShadow = true;
    g.add(bricks, sand);
    targetParent.add(g);
    regCollider(bx, bz, 3.4, 2.2, 1.2);
  };
  addBrickSandSite(12, 34, worldGroup);
  addBrickSandSite(-12, -48, innerNorthBus);

  // Roadside Concrete Dustbins
  for (const [dx, dz] of [[10.5, 5], [-10.5, -5], [10.5, -45], [26, 20]]) {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.88, 12), mats.concreteDrain);
    bin.position.set(dx, 0.44, dz);
    worldGroup.add(bin);
    regCollider(dx, dz, 0.85, 0.85, 0.9);
  }

  // Tube Well in Village & Residential Lane
  const tw1 = createTubeWell(mats);
  tw1.position.set(-83, 0, 14);
  const tw2 = createTubeWell(mats);
  tw2.position.set(27, 0, -24);
  innerWestSchoolVillage.add(tw1);
  innerEastDighi.add(tw2);

  // Village Cows (গরু) & Golden-Green Paddy Fields (ধানক্ষেত)
  const cow1 = createVillageCow();
  cow1.position.set(-103, 0, 26);
  cow1.rotation.y = 0.8;
  const cow2 = createVillageCow();
  cow2.position.set(-114, 0, -14);
  cow2.rotation.y = -1.2;
  innerWestSchoolVillage.add(cow1, cow2);

  const paddyPatch = new THREE.Mesh(new THREE.BoxGeometry(26, 0.35, 32), mats.paddyGreen);
  paddyPatch.position.set(-112, 0.16, 44);
  innerWestSchoolVillage.add(paddyPatch);

  // 9. ACCESSIBLE MOSQUE (বাইতুল আমান জামে মসজিদ) at (42, -32)
  const mosqueGroup = new THREE.Group();
  mosqueGroup.position.set(42, 0, -32);
  innerEastDighi.add(mosqueGroup);

  const mCourtyard = new THREE.Mesh(new THREE.BoxGeometry(18, 0.22, 16), mats.mosqueMarble);
  mCourtyard.position.y = 0.11;
  mCourtyard.receiveShadow = true;
  mosqueGroup.add(mCourtyard);

  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0x0f7648,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  extraMaterials.push(carpetMat);
  const prayerCarpet = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 9.5), carpetMat);
  prayerCarpet.rotation.x = -Math.PI / 2;
  prayerCarpet.position.set(0, 0.25, -1);
  mosqueGroup.add(prayerCarpet);

  const mqBack = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 0.45), mats.mosqueMarble);
  mqBack.position.set(0, 2.7, -6.2);
  mqBack.castShadow = true;
  const mqLeft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 11), mats.mosqueMarble);
  mqLeft.position.set(-6.8, 2.7, -0.9);
  mqLeft.castShadow = true;
  const mqRight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 11), mats.mosqueMarble);
  mqRight.position.set(6.8, 2.7, -0.9);
  mqRight.castShadow = true;
  const mqRoof = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.45, 11.4), mats.mosqueMarble);
  mqRoof.position.set(0, 5.4, -0.9);
  mqRoof.castShadow = true;
  mosqueGroup.add(mqBack, mqLeft, mqRight, mqRoof);

  regCollider(42, -38.2, 14, 0.5, 5.6);
  regCollider(35.2, -32.9, 0.5, 11, 5.6);
  regCollider(48.8, -32.9, 0.5, 11, 5.6);

  for (const px of [-5.2, -2.0, 2.0, 5.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 5.2, 12), mats.mosqueMarble);
    col.position.set(px, 2.7, 4.5);
    col.castShadow = true;
    mosqueGroup.add(col);
    regCollider(42 + px, -27.5, 0.6, 0.6, 5.2);
  }

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.mosqueMarble,
  );
  dome.position.set(0, 5.5, -1.0);
  dome.castShadow = true;
  mosqueGroup.add(dome);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.3, 8), mats.mosqueDomeGold);
  finial.position.set(0, 9.2, -1.0);
  mosqueGroup.add(finial);

  const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 13.5, 14), mats.mosqueMarble);
  minaret.position.set(-7.6, 6.75, 4.8);
  minaret.castShadow = true;
  mosqueGroup.add(minaret);
  regCollider(34.4, -27.2, 2.1, 2.1, 13.5);

  const minCap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 14), mats.mosqueDomeGold);
  minCap.position.set(-7.6, 14.5, 4.8);
  mosqueGroup.add(minCap);

  const mqSign = makeSign('#064e3b', '#eab308', '#fef9c3', 'কেন্দ্রীয় জামে মসজিদ', 'CENTRAL JAME MOSQUE · BANGLADESH', 5.8, 1.1);
  mqSign.position.set(0, 5.6, 4.7);
  mosqueGroup.add(mqSign);
  trackMerged(mergeStaticGroupMeshes(mosqueGroup, { disposeSourceGeometries: false }));

  interactables.push({
    id: 'landmark_mosque',
    type: 'landmark',
    labelBn: 'কেন্দ্রীয় জামে মসজিদ',
    labelEn: 'Central Jame Mosque',
    promptText: 'Visit Mosque Courtyard',
    position: new THREE.Vector3(42, 0, -25.5),
    radius: 3.6,
    landmarkId: 'mosque',
  });

  // 10. GOVT. HIGH SCHOOL (সরকারি উচ্চ বিদ্যালয়) at (-38, -36)
  const schoolGroup = new THREE.Group();
  schoolGroup.position.set(-38, 0, -36);
  innerWestSchoolVillage.add(schoolGroup);

  const sYardGeo = applyBoxWorldUVs(new THREE.BoxGeometry(22, 0.14, 18), 22, 0.14, 18, 4.5);
  extraGeometries.push(sYardGeo);
  const sYard = new THREE.Mesh(sYardGeo, mats.brickRoad);
  sYard.position.y = 0.07;
  sYard.receiveShadow = true;
  schoolGroup.add(sYard);

  const schoolBrickMat = new THREE.MeshStandardMaterial({
    map: mats.exposedBrick.map,
    normalMap: mats.exposedBrick.normalMap,
    roughnessMap: mats.exposedBrick.roughnessMap,
    color: 0xd88772,
    roughness: 0.88,
  });
  extraMaterials.push(schoolBrickMat);
  const sMain = new THREE.Mesh(new THREE.BoxGeometry(16.5, 6.8, 6.5), schoolBrickMat);
  sMain.position.set(0, 3.4, -4.5);
  sMain.castShadow = true;
  sMain.receiveShadow = true;
  const sPlinth = new THREE.Mesh(new THREE.BoxGeometry(16.9, 0.55, 6.9), mats.concreteDrain);
  sPlinth.position.set(0, 0.27, -4.5);
  const sMidBelt = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.22, 6.8), mats.mosqueMarble);
  sMidBelt.position.set(0, 3.4, -4.5);
  const sCornice = new THREE.Mesh(new THREE.BoxGeometry(17.1, 0.36, 7.1), mats.mosqueMarble);
  sCornice.position.set(0, 6.82, -4.5);
  const sParapet = new THREE.Mesh(new THREE.BoxGeometry(17.1, 0.65, 7.1), schoolBrickMat);
  sParapet.position.set(0, 7.25, -4.5);
  const sPediment = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.15, 0.36), mats.mosqueMarble);
  sPediment.position.set(0, 7.9, -1.15);
  schoolGroup.add(sMain, sPlinth, sMidBelt, sCornice, sParapet, sPediment);
  regCollider(-38, -40.5, 16.5, 6.5, 6.8);

  const sVeranda = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.28, 3.0), mats.mosqueMarble);
  sVeranda.position.set(0, 3.35, -0.1);
  const sVerandaFloor = new THREE.Mesh(new THREE.BoxGeometry(16.7, 0.36, 3.1), mats.concreteWall);
  sVerandaFloor.position.set(0, 0.18, -0.1);
  const sUpperRail = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.85, 0.14), mats.mosqueMarble);
  sUpperRail.position.set(0, 3.9, 1.3);
  schoolGroup.add(sVeranda, sVerandaFloor, sUpperRail);

  for (let x = -6.5; x <= 6.5; x += 3.25) {
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.45, 0.58), mats.mosqueMarble);
    colBase.position.set(x, 0.55, 0.9);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 3.2, 10), mats.mosqueMarble);
    col.position.set(x, 1.85, 0.9);
    const upperCol = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.2, 10), mats.mosqueMarble);
    upperCol.position.set(x, 5.15, 0.9);
    schoolGroup.add(colBase, col, upperCol);
  }
  addPaneledDoorWithSteps(bCtx, schoolGroup, 0, 0.36, -1.25, 0, mats.mosqueMarble, true);
  for (const wx of [-6.0, -3.1, 3.1, 6.0]) {
    addArchitecturalWindow(bCtx, schoolGroup, wx, 1.95, -1.24, 0, { w: 1.5, h: 1.55, frameMat: mats.mosqueMarble, hasShutters: true, shutterMat: mats.woodDark });
    addArchitecturalWindow(bCtx, schoolGroup, wx, 5.15, -1.24, 0, { w: 1.5, h: 1.45, frameMat: mats.mosqueMarble, hasShutters: true, shutterMat: mats.woodDark });
  }
  addArchitecturalWindow(bCtx, schoolGroup, 0, 5.15, -1.24, 0, { w: 1.6, h: 1.5, frameMat: mats.mosqueMarble, hasShutters: true, shutterMat: mats.woodDark });
  addRooftopEquipment(bCtx, schoolGroup, 14.5, 5.8, 7.55, schoolBrickMat, false);

  const sSign = makeSign('#7f1d1d', '#fde047', '#ffffff', 'সরকারি উচ্চ বিদ্যালয় · স্থাপিত ১৯০৫', 'GOVT. HIGH SCHOOL · CITY CENTER', 7.2, 1.35);
  sSign.position.set(0, 4.35, 1.38);
  schoolGroup.add(sSign);

  const flagBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 1.4), mats.mosqueMarble);
  flagBase.position.set(6.5, 0.22, 5.2);
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 7.2, 8), mats.chromeMetal);
  flagPole.position.set(6.5, 3.8, 5.2);
  schoolGroup.add(flagBase, flagPole);

  const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.15, 8, 4), mats.flagMat);
  flagMesh.position.set(7.45, 6.65, 5.2);
  schoolGroup.add(flagMesh);
  trackMerged(mergeStaticGroupMeshes(schoolGroup, { exclude: [flagMesh], disposeSourceGeometries: false }));

  addBench(-41, -32, 0, 'স্কুলের বেঞ্চ', 'High School Bench', false, innerWestSchoolVillage);

  interactables.push({
    id: 'landmark_school',
    type: 'landmark',
    labelBn: 'সরকারি উচ্চ বিদ্যালয়',
    labelEn: 'Govt. High School',
    promptText: 'Explore High School Campus',
    position: new THREE.Vector3(-38, 0, -29.5),
    radius: 3.5,
    landmarkId: 'school',
  });

  // 10B. GOVT. MODEL COLLEGE (সরকারি মডেল কলেজ) at (-84, -32)
  const vicGroup = new THREE.Group();
  vicGroup.position.set(-84, 0, -32);
  innerWestSchoolVillage.add(vicGroup);

  const vicLawnGeo = applyBoxWorldUVs(new THREE.BoxGeometry(24, 0.14, 20), 24, 0.14, 20, 6);
  extraGeometries.push(vicLawnGeo);
  const vicLawn = new THREE.Mesh(vicLawnGeo, mats.grass);
  vicLawn.position.y = 0.07;
  vicLawn.receiveShadow = true;
  vicGroup.add(vicLawn);

  const vicBuilding = new THREE.Mesh(new THREE.BoxGeometry(19, 8.2, 7.5), mats.facades[0]);
  vicBuilding.position.set(0, 4.1, -4.5);
  vicBuilding.castShadow = true;
  vicBuilding.receiveShadow = true;
  const vicPlinth = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.65, 7.9), mats.concreteDrain);
  vicPlinth.position.set(0, 0.32, -4.5);
  const vicBelt = new THREE.Mesh(new THREE.BoxGeometry(19.3, 0.24, 7.8), mats.mosqueMarble);
  vicBelt.position.set(0, 4.15, -4.5);
  const vicCornice = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.38, 8.1), mats.mosqueMarble);
  vicCornice.position.set(0, 8.25, -4.5);
  const vicParapet = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.72, 7.9), mats.facades[0]);
  vicParapet.position.set(0, 8.75, -4.5);
  vicGroup.add(vicBuilding, vicPlinth, vicBelt, vicCornice, vicParapet);
  regCollider(-84, -36.5, 19, 7.5, 8.2);

  // Columned grand college portico + stepped entrance + mullioned classroom windows
  const vicPorticoRoof = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.42, 3.4), mats.mosqueMarble);
  vicPorticoRoof.position.set(0, 3.85, 0.65);
  vicPorticoRoof.castShadow = true;
  const vicPorticoBase = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.45, 3.5), mats.concreteDrain);
  vicPorticoBase.position.set(0, 0.22, 0.65);
  vicGroup.add(vicPorticoRoof, vicPorticoBase);
  for (const px of [-3.6, -1.6, 1.6, 3.6]) {
    const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.4, 10), mats.mosqueMarble);
    pCol.position.set(px, 2.0, 2.05);
    pCol.castShadow = true;
    vicGroup.add(pCol);
  }
  addPaneledDoorWithSteps(bCtx, vicGroup, 0, 0.45, -0.74, 0, mats.mosqueMarble, true);
  for (const wx of [-7.4, -5.0, 5.0, 7.4]) {
    addArchitecturalWindow(bCtx, vicGroup, wx, 2.25, -0.74, 0, { w: 1.5, h: 1.65, frameMat: mats.mosqueMarble, litInterior: true });
    addArchitecturalWindow(bCtx, vicGroup, wx, 6.1, -0.74, 0, { w: 1.5, h: 1.65, frameMat: mats.mosqueMarble, litInterior: true });
  }
  for (const wx of [-2.4, 0, 2.4]) {
    addArchitecturalWindow(bCtx, vicGroup, wx, 6.1, -0.74, 0, { w: 1.55, h: 1.65, frameMat: mats.mosqueMarble, litInterior: true });
  }
  addDetailedAcUnit(bCtx, vicGroup, 9.55, 2.5, -4.5, Math.PI / 2);
  addRooftopEquipment(bCtx, vicGroup, 16.5, 6.5, 9.1, mats.facades[0], false);
  regCollider(-84, -31.6, 8, 3.0, 3.8);

  const vicSign = makeSign('#065f46', '#facc15', '#ffffff', 'সরকারি মডেল কলেজ', 'GOVT. MODEL COLLEGE · BANGLADESH', 8.2, 1.45);
  vicSign.position.set(0, 4.6, 2.15);
  vicGroup.add(vicSign);
  trackMerged(mergeStaticGroupMeshes(vicGroup, { disposeSourceGeometries: false }));

  interactables.push({
    id: 'landmark_college',
    type: 'landmark',
    labelBn: 'সরকারি মডেল কলেজ',
    labelEn: 'Govt. Model College',
    promptText: 'Visit Model College Campus',
    position: new THREE.Vector3(-84, 0, -26.5),
    radius: 4.0,
    landmarkId: 'model_college',
  });

  // 11. BORO DIGHI & CITY PARK (বড় দীঘি ও পার্ক) at (42, 26)
  const parkGroup = new THREE.Group();
  parkGroup.position.set(42, 0, 26);
  innerEastDighi.add(parkGroup);

  const parkLawnGeo = applyBoxWorldUVs(new THREE.BoxGeometry(30, 0.08, 28), 30, 0.08, 28, 6);
  extraGeometries.push(parkLawnGeo);
  const parkLawn = new THREE.Mesh(parkLawnGeo, mats.grass);
  parkLawn.position.y = 0.055;
  parkLawn.receiveShadow = true;
  parkGroup.add(parkLawn);

  const pond = new THREE.Mesh(new THREE.BoxGeometry(18, 0.14, 16), mats.water);
  pond.position.set(3, 0.065, 1);
  parkGroup.add(pond);

  // Masonry stone coping wall around Boro Dighi pond
  for (const czOff of [-7.1, 9.1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(18.7, 0.24, 0.42), mats.concreteDrain);
    wall.position.set(3, 0.12, czOff);
    parkGroup.add(wall);
  }
  for (const cxOff of [-6.1, 12.1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 16.5), mats.concreteDrain);
    wall.position.set(cxOff, 0.12, 1);
    parkGroup.add(wall);
  }

  // Multi-step Concrete Ghat Stairs & Stone Bollards
  for (let st = 0; st < 4; st++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.16, 0.55), mats.concreteWall);
    step.position.set(-5.8 + st * 0.42, 0.34 - st * 0.075, 1);
    step.rotation.y = Math.PI / 2;
    step.receiveShadow = true;
    parkGroup.add(step);
  }
  for (const bz of [-2.2, 4.2]) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.72, 8), mats.concreteWall);
    bollard.position.set(-6.35, 0.42, bz);
    parkGroup.add(bollard);
  }

  addBench(30, 22, Math.PI / 2, 'দীঘির পাড়ের বেঞ্চ', 'Dighi Park Bench', true, innerEastDighi);
  addBench(30, 31, Math.PI / 2, 'দীঘির পাড়ের বেঞ্চ', 'Dighi Park Bench', true, innerEastDighi);
  addBench(42, 14, 0, 'দীঘির পাড়ের বেঞ্চ', 'Dighi Park Bench', true, innerEastDighi);

  const parkSign = makeSign('#14532d', '#86efac', '#ffffff', 'বড় দীঘি ও পার্ক', 'BORO DIGHI & CITY PARK', 5.6, 1.15);
  parkSign.position.set(-12, 2.3, -12);
  parkSign.rotation.y = Math.PI * 0.75;
  parkGroup.add(parkSign);
  trackMerged(mergeStaticGroupMeshes(parkGroup, { disposeSourceGeometries: false }));

  // 11B. SOUTH PONDSIDE (দক্ষিণ পুকুরপাড়) at (40, 76)
  const talGroup = new THREE.Group();
  talGroup.position.set(40, 0, 76);
  innerEastDighi.add(talGroup);

  const talBankGeo = applyBoxWorldUVs(new THREE.BoxGeometry(28, 0.14, 24), 28, 0.14, 24, 6);
  extraGeometries.push(talBankGeo);
  const talBank = new THREE.Mesh(talBankGeo, mats.grass);
  talBank.position.y = 0.07;
  talBank.receiveShadow = true;
  talGroup.add(talBank);

  const talWater = new THREE.Mesh(new THREE.BoxGeometry(18, 0.16, 15), mats.water);
  talWater.position.set(0, 0.11, 0);
  talGroup.add(talWater);

  // Stone embankment coping & 4-tier concrete ghat stairs
  for (const tzOff of [-7.65, 7.65]) {
    const coping = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.24, 0.42), mats.concreteDrain);
    coping.position.set(0, 0.15, tzOff);
    talGroup.add(coping);
  }
  for (const txOff of [-9.15, 9.15]) {
    const coping = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 15.6), mats.concreteDrain);
    coping.position.set(txOff, 0.15, 0);
    talGroup.add(coping);
  }
  for (let st = 0; st < 4; st++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 0.56), mats.concreteWall);
    step.position.set(0, 0.36 - st * 0.075, -8.35 + st * 0.44);
    step.receiveShadow = true;
    talGroup.add(step);
  }

  const talSign = makeSign('#0f766e', '#fef08a', '#ffffff', 'দক্ষিণ পুকুরপাড় · গ্রিন পার্ক', 'SOUTH PONDSIDE · GREEN PARK', 5.2, 1.1);
  talSign.position.set(-10, 2.3, -10.5);
  talSign.rotation.y = Math.PI;
  talGroup.add(talSign);
  trackMerged(mergeStaticGroupMeshes(talGroup, { disposeSourceGeometries: false }));

  // Tall Palm Trees surrounding South Pondside
  for (const [px, pz] of [
    [28, 66], [40, 65], [52, 66], [53, 76], [52, 86], [40, 87], [28, 86], [27, 76],
  ]) {
    const tPalm = createPalmTree(mats, 8.8);
    tPalm.position.set(px, 0, pz);
    innerEastDighi.add(tPalm);
    regCollider(px, pz, 0.7, 0.7, 8.5);
  }
  addBench(38, 66.5, 0, 'পুকুরপাড় বেঞ্চ', 'Pondside Bench', true, innerEastDighi);

  interactables.push({
    id: 'landmark_pondside',
    type: 'landmark',
    labelBn: 'দক্ষিণ পুকুরপাড়',
    labelEn: 'South Pondside',
    promptText: 'Explore South Pondside',
    position: new THREE.Vector3(38, 0, 66.5),
    radius: 3.8,
    landmarkId: 'pondside',
  });

  // 12. CENTRAL BUS STAND, CITY RAILWAY STATION & RICKSHAW GARAGE
  const busStand = new THREE.Group();
  busStand.position.set(14, 0, -76);
  innerNorthBus.add(busStand);
  const bsPlatform = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 10.2), mats.concreteDrain);
  bsPlatform.position.y = 0.09;
  bsPlatform.receiveShadow = true;
  const bsBackWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.55, 8.8), mats.concreteWall);
  bsBackWall.position.set(1.75, 1.4, 0);
  const bsRoof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.12, 9.8), mats.tinRoofSilver);
  bsRoof.position.set(0.35, 2.86, 0);
  bsRoof.rotation.z = -0.06;
  bsRoof.castShadow = true;
  busStand.add(bsPlatform, bsBackWall, bsRoof);
  for (const bz of [-4.2, 0, 4.2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.8, 8), mats.ironMetal);
    post.position.set(1.6, 1.4, bz);
    busStand.add(post);
  }
  const bsSign = makeSign('#1d4ed8', '#ffffff', '#ffffff', 'কেন্দ্রীয় বাস স্ট্যান্ড', 'CENTRAL BUS STAND', 4.8, 1.0);
  bsSign.position.set(-1.55, 3.05, 0);
  bsSign.rotation.y = -Math.PI / 2;
  busStand.add(bsSign);
  trackMerged(mergeStaticGroupMeshes(busStand, { disposeSourceGeometries: false }));
  addBench(14.5, -76, -Math.PI / 2, 'বাস স্ট্যান্ড বেঞ্চ', 'Bus Stop Bench', false, innerNorthBus);

  // City Railway Station Canopy & Platform in Green Village West (-128, 16)
  const railGroup = new THREE.Group();
  railGroup.position.set(-128, 0, 16);
  innerWestSchoolVillage.add(railGroup);
  const railPlat = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.46, 22), mats.concreteWall);
  railPlat.position.y = 0.23;
  railPlat.receiveShadow = true;
  const yellowSafeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
  extraMaterials.push(yellowSafeMat);
  const tactileStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 21.8), yellowSafeMat);
  tactileStrip.position.set(-2.45, 0.24, 0);
  const railRoof = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.16, 18.8), mats.tinRoofBlue);
  railRoof.position.set(0, 3.65, 0);
  railRoof.castShadow = true;
  railGroup.add(railPlat, tactileStrip, railRoof);
  for (const rz of [-7.5, -2.5, 2.5, 7.5]) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.18, 0.16), mats.ironMetal);
    truss.position.set(0, 3.45, rz);
    railGroup.add(truss);
    for (const rx of [-1.6, 1.6]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.15, 8), mats.ironMetal);
      col.position.set(rx, 2.0, rz);
      col.castShadow = true;
      railGroup.add(col);
    }
  }
  // Station Ticket Counter Booth + Hanging Station Clock
  const railBooth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 4.4), mats.facades[2]);
  railBooth.position.set(1.4, 1.65, -4.5);
  railBooth.castShadow = true;
  railGroup.add(railBooth);
  addArchitecturalWindow(bCtx, railGroup, 0.28, 1.85, -4.5, -Math.PI / 2, { w: 1.4, h: 1.0, hasGrill: true, hasChajja: false, litInterior: true });
  const clockDial = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 16), mats.mosqueMarble);
  clockDial.rotation.z = Math.PI / 2;
  clockDial.position.set(-2.2, 3.15, 0);
  railGroup.add(clockDial);
  addBench(-127.5, 19.5, -Math.PI / 2, 'স্টেশন বেঞ্চ', 'Station Bench', false, innerWestSchoolVillage);

  const railSign = makeSign('#1e3a8a', '#facc15', '#ffffff', 'কেন্দ্রীয় রেলওয়ে স্টেশন · সবুজ গ্রাম', 'CITY RAILWAY STATION', 6.4, 1.15);
  railSign.position.set(2.55, 3.25, 0);
  railSign.rotation.y = Math.PI / 2;
  railGroup.add(railSign);
  trackMerged(mergeStaticGroupMeshes(railGroup, { disposeSourceGeometries: false }));

  const garageGroup = new THREE.Group();
  garageGroup.position.set(-20, 0, 74);
  innerSouthMinar.add(garageGroup);
  const gFloor = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.12, 8.2), mats.concreteDrain);
  gFloor.position.y = 0.06;
  const gRoof = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.12, 8.2), mats.tinRoofRust);
  gRoof.position.set(0, 3.1, 0);
  gRoof.rotation.z = 0.08;
  gRoof.castShadow = true;
  garageGroup.add(gFloor, gRoof);
  for (const [gx, gz] of [[-4.5, -3.5], [4.5, -3.5], [-4.5, 3.5], [4.5, 3.5]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.1, 8), mats.bamboo);
    p.position.set(gx, 1.55, gz);
    garageGroup.add(p);
  }
  const gSign = makeSign('#b45309', '#fef08a', '#ffffff', 'সিটি রিকশা গ্যারেজ', 'CITY RICKSHAW GARAGE', 4.8, 1.1);
  gSign.position.set(0, 3.25, -4.1);
  gSign.rotation.y = Math.PI;
  garageGroup.add(gSign);
  trackMerged(mergeStaticGroupMeshes(garageGroup, { disposeSourceGeometries: false }));

  // 13. BANGLADESHI MULTI-STORY APARTMENTS & COMMERCIAL BLOCKS
  const mossBaseMat = new THREE.MeshStandardMaterial({
    map: mats.concreteDrain.map,
    normalMap: mats.concreteDrain.normalMap,
    color: 0x626b54,
    roughness: 0.96,
  });
  const sharedClothColors = [0xdc2626, 0x2563eb, 0xfacc15, 0xf8fafc];
  const sharedClothMats = sharedClothColors.map(
    (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9 }),
  );
  const sharedClothGeo = new THREE.BoxGeometry(0.42, 0.55, 0.04);
  extraMaterials.push(mossBaseMat, ...sharedClothMats);
  extraGeometries.push(sharedClothGeo);

  const addApartmentBlock = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    floors: number,
    facadeIdx: number,
    shopBanner?: { bn: string; en: string; bg: string },
    targetParent: THREE.Group = worldGroup,
  ) => {
    const h = floors * 3.15;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const facadeMat = mats.facades[facadeIdx % mats.facades.length];
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    // Damp/mossy weathered concrete base trim authentic to Bangladeshi buildings
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.78, d + 0.22), mossBaseMat);
    basePlinth.position.y = 0.39;
    basePlinth.receiveShadow = true;
    grp.add(basePlinth);

    // 3D Floor slab cornice trims & perimeter parapet walls
    const corniceGeo = new THREE.BoxGeometry(w + 0.3, 0.22, d + 0.3);
    extraGeometries.push(corniceGeo);
    for (let f = 1; f <= floors; f++) {
      const slabY = f * 3.15;
      const cornice = new THREE.Mesh(corniceGeo, mats.concreteWall);
      cornice.position.y = slabY;
      cornice.receiveShadow = true;
      grp.add(cornice);
    }

    const parF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.32, 0.72, 0.2), mats.concreteWall);
    parF.position.set(0, h + 0.36, d / 2 + 0.04);
    const parB = new THREE.Mesh(new THREE.BoxGeometry(w + 0.32, 0.72, 0.2), mats.concreteWall);
    parB.position.set(0, h + 0.36, -d / 2 - 0.04);
    const parL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, d + 0.12), mats.concreteWall);
    parL.position.set(-w / 2 - 0.04, h + 0.36, 0);
    const parR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, d + 0.12), mats.concreteWall);
    parR.position.set(w / 2 + 0.04, h + 0.36, 0);
    grp.add(parF, parB, parL, parR);

    // Detailed rooftop equipment (stairhead tower with door, ribbed tank on pad + PVC manifold, TV dish)
    addRooftopEquipment(bCtx, grp, w, d, h + 0.05, facadeMat, true);

    // Ground floor entrance (collapsible metal lobby gate + steps if apartment, or shop shutter bays)
    if (!shopBanner) {
      addPaneledDoorWithSteps(bCtx, grp, 0, 0.35, d / 2 + 0.05, 0, mats.concreteWall, true);
      for (const wx of [-w * 0.32, w * 0.32]) {
        addArchitecturalWindow(bCtx, grp, wx, 1.85, d / 2 + 0.03, 0, { w: 1.45, h: 1.25, hasGrill: true, litInterior: true });
      }
    } else {
      for (const sx of [-w * 0.26, w * 0.26]) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, 2.35, 0.12), mats.ironMetal);
        shutter.position.set(sx, 1.35, d / 2 + 0.04);
        grp.add(shutter);
      }
    }

    // Rainwater downpipe + exterior electric meter box on corner
    addDownpipeAndMeter(bCtx, grp, -w / 2 + 0.35, d / 2 + 0.06, h, -w / 2 + 1.05, d / 2 + 0.06);

    const bw = w * 0.52;
    const balcSlabGeo = new THREE.BoxGeometry(bw, 0.16, 0.96);
    const wingGeo = new THREE.BoxGeometry(0.16, 0.92, 0.92);
    const topRailGeo = new THREE.BoxGeometry(bw - 0.2, 0.06, 0.08);
    const balcBarGeo = new THREE.BoxGeometry(0.045, 0.88, 0.045);
    extraGeometries.push(balcSlabGeo, wingGeo, topRailGeo, balcBarGeo);

    for (let f = 1; f < floors; f++) {
      const balcY = f * 3.15 + 0.12;
      const winY = balcY + 1.45;

      // Balcony floor slab + side masonry wing walls + grilled metal railing + sliding door behind
      const balcSlab = new THREE.Mesh(balcSlabGeo, mats.concreteWall);
      balcSlab.position.set(0, balcY, d / 2 + 0.48);
      const wingL = new THREE.Mesh(wingGeo, facadeMat);
      wingL.position.set(-bw / 2 + 0.08, balcY + 0.48, d / 2 + 0.46);
      const wingR = new THREE.Mesh(wingGeo, facadeMat);
      wingR.position.set(bw / 2 - 0.08, balcY + 0.48, d / 2 + 0.46);
      grp.add(balcSlab, wingL, wingR);

      const topRail = new THREE.Mesh(topRailGeo, mats.ironMetal);
      topRail.position.set(0, balcY + 0.92, d / 2 + 0.92);
      grp.add(topRail);

      const postCount = 6;
      for (let p = 0; p <= postCount; p++) {
        const px = -bw * 0.46 + (p / postCount) * (bw * 0.92);
        const bar = new THREE.Mesh(balcBarGeo, mats.ironMetal);
        bar.position.set(px, balcY + 0.48, d / 2 + 0.92);
        grp.add(bar);
      }

      // Sliding glass balcony door + side recessed grilled windows with chajjas
      addArchitecturalWindow(bCtx, grp, 0, balcY + 1.18, d / 2 + 0.02, 0, {
        w: Math.min(2.1, bw * 0.6),
        h: 2.05,
        hasGrill: false,
        hasChajja: false,
        litInterior: (f + facadeIdx) % 2 === 0,
      });
      addArchitecturalWindow(bCtx, grp, w * 0.35, winY, d / 2 + 0.02, 0, {
        w: 1.38,
        h: 1.25,
        hasGrill: true,
        hasChajja: true,
        litInterior: f % 2 === 1,
      });
      addArchitecturalWindow(bCtx, grp, -w * 0.35, winY, d / 2 + 0.02, 0, {
        w: 1.38,
        h: 1.25,
        hasGrill: true,
        hasChajja: true,
      });

      // Side & back windows for realistic 360-degree depth
      for (const sz of [-d * 0.24, d * 0.24]) {
        addArchitecturalWindow(bCtx, grp, -w / 2 - 0.02, winY, sz, -Math.PI / 2, { w: 1.25, h: 1.2, hasGrill: true });
        addArchitecturalWindow(bCtx, grp, w / 2 + 0.02, winY, sz, Math.PI / 2, { w: 1.25, h: 1.2, hasGrill: true });
      }
      addArchitecturalWindow(bCtx, grp, 0, winY, -d / 2 - 0.02, Math.PI, { w: 1.45, h: 1.25, hasGrill: true });

      // Detailed AC condenser unit on alternate floors
      if (f % 2 === 1) {
        addDetailedAcUnit(bCtx, grp, -w * 0.34, balcY + 0.55, d / 2 + 0.22, 0);
      }

      // Hanging laundry clothes on balcony rail
      if ((f + facadeIdx) % 2 === 0) {
        for (let c = 0; c < 3; c++) {
          const clothMat = sharedClothMats[(f + c) % sharedClothMats.length];
          const cloth = new THREE.Mesh(sharedClothGeo, clothMat);
          cloth.position.set((c - 1) * 0.62, balcY + 0.52, d / 2 + 0.95);
          grp.add(cloth);
        }
      }
    }

    if (shopBanner) {
      const sign = makeSign(shopBanner.bg, '#fde047', '#ffffff', shopBanner.bn, shopBanner.en, Math.min(w * 0.85, 6.2), 1.2);
      sign.position.set(0, 3.25, d / 2 + 0.2);
      grp.add(sign);

      const groundAwning = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.78, 6.0), 0.07, 1.15), mats.tinRoofBlue);
      groundAwning.position.set(0, 2.48, d / 2 + 0.56);
      groundAwning.rotation.x = 0.22;
      grp.add(groundAwning);
    }

    targetParent.add(grp);
    trackMerged(mergeStaticGroupMeshes(grp, { disposeSourceGeometries: false }));
    regCollider(cx, cz, w + 0.3, d + 0.3, h);
  };

  addApartmentBlock(40, 11, 14, 9, 5, 2, { bn: 'জনতা ফার্মেসি · সদর মোড়', en: 'JANATA PHARMACY · CITY CENTER', bg: '#065f46' }, innerEastDighi);
  addApartmentBlock(-38, 22, 14, 11, 4, 1, { bn: 'মডার্ন হাই স্কুল · পশ্চিম পাড়া', en: 'MODERN HIGH SCHOOL · WEST PARA', bg: '#1e3a8a' }, innerSouthMinar);
  addApartmentBlock(8, 74, 13, 10, 4, 0, { bn: 'পুকুরপাড় মডেল স্কুল', en: 'PONDSIDE MODEL SCHOOL', bg: '#7c2d12' }, innerSouthMinar);
  addApartmentBlock(-38, -14, 12, 9, 4, 4, { bn: 'সিটি শপিং কমপ্লেক্স', en: 'CITY SHOPPING COMPLEX', bg: '#0f172a' }, innerWestSchoolVillage);
  addApartmentBlock(78, 18, 13, 12, 5, 4, undefined, innerEastDighi);
  addApartmentBlock(78, 44, 12, 10, 4, 0, undefined, innerEastDighi);
  addApartmentBlock(20, -40, 13, 10, 3, 2, { bn: 'সিটি টাউন হল', en: 'CITY TOWN HALL · BANGLADESH', bg: '#991b1b' }, innerNorthBus);
  addApartmentBlock(-18, -78, 13, 10, 4, 1, { bn: 'সরকারি বালিকা বিদ্যালয়', en: 'GOVT. GIRLS HIGH SCHOOL', bg: '#581c87' }, innerNorthBus);

  // 13B. UNDER-CONSTRUCTION BUILDINGS (নির্মাণাধীন ভবন) with Bamboo Scaffolding, Exposed Brick, & Rebar Rods
  const rawBrickWallMat = mats.exposedBrick;
  const rawConcreteMat = mats.concreteWall;
  const safetyNetMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.85,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  extraMaterials.push(safetyNetMat);

  const addUnderConstructionBuilding = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    brickFloors: number,
    totalFloors: number,
    areaLabelBn: string,
    targetParent: THREE.Group = worldGroup,
  ) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    const floorH = 3.1;

    for (let f = 0; f < totalFloors; f++) {
      const yBase = f * floorH;
      // Floor concrete slab
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), rawConcreteMat);
      slab.position.y = yBase + floorH;
      slab.castShadow = true;
      slab.receiveShadow = true;
      cg.add(slab);

      // Corner & mid concrete columns
      for (const px of [-w / 2 + 0.25, 0, w / 2 - 0.25]) {
        for (const pz of [-d / 2 + 0.25, d / 2 - 0.25]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, floorH, 0.42), rawConcreteMat);
          col.position.set(px, yBase + floorH / 2, pz);
          cg.add(col);
        }
      }

      // Exposed red brick walls on lower finished levels, open on upper levels!
      if (f < brickFloors) {
        const brickBack = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, floorH - 0.25, 0.28), rawBrickWallMat);
        brickBack.position.set(0, yBase + floorH / 2, -d / 2 + 0.25);
        cg.add(brickBack);
        const brickSide = new THREE.Mesh(new THREE.BoxGeometry(0.28, floorH - 0.25, d - 0.5), rawBrickWallMat);
        brickSide.position.set(-w / 2 + 0.25, yBase + floorH / 2, 0);
        cg.add(brickSide);
      }
    }

    // Iron rebar rods sticking upward from the roof slab columns
    const topY = totalFloors * floorH + 0.55;
    for (const px of [-w / 2 + 0.25, 0, w / 2 - 0.25]) {
      for (const pz of [-d / 2 + 0.25, d / 2 - 0.25]) {
        for (let r = 0; r < 2; r++) {
          const rebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 5), mats.ironMetal);
          rebar.position.set(px + (r - 0.5) * 0.14, topY, pz);
          cg.add(rebar);
        }
      }
    }

    // Bamboo Scaffolding (বাঁশের মাচা) around front & right exterior
    const scaffH = totalFloors * floorH + 0.6;
    for (let sx = -w / 2 - 0.5; sx <= w / 2 + 0.5; sx += 2.2) {
      const vPole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, scaffH, 6), mats.bamboo);
      vPole.position.set(sx, scaffH / 2, d / 2 + 0.55);
      cg.add(vPole);
    }
    for (let f = 1; f <= totalFloors; f++) {
      const hPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, w + 1.4, 6), mats.bamboo);
      hPole.rotation.z = Math.PI / 2;
      hPole.position.set(0, f * floorH - 0.4, d / 2 + 0.55);
      cg.add(hPole);
    }

    // Timber formwork centering planks around upper slab + stacked concrete blocks + pulley hoist beam
    const formTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.28, 0.08), mats.woodWarm);
    formTop.position.set(0, totalFloors * floorH, d / 2 + 0.05);
    const hoistBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 2.8), mats.ironMetal);
    hoistBeam.position.set(w * 0.22, totalFloors * floorH + 0.95, d / 2 + 0.45);
    const hoistPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.16), mats.ironMetal);
    hoistPost.position.set(w * 0.22, totalFloors * floorH + 0.5, d / 2 - 0.3);
    const pulley = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), mats.chromeMetal);
    pulley.rotation.z = Math.PI / 2;
    pulley.position.set(w * 0.22, totalFloors * floorH + 0.8, d / 2 + 1.55);
    cg.add(formTop, hoistBeam, hoistPost, pulley);

    // Green Construction Safety Netting on upper floors
    const net = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.4, floorH * 1.4), safetyNetMat);
    net.position.set(0, (totalFloors - 0.7) * floorH, d / 2 + 0.62);
    cg.add(net);

    // Construction Banner & Brick/Sand Materials at entrance
    const cSign = makeSign('#b45309', '#fef08a', '#ffffff', `নির্মাণাধীন ভবন · ${areaLabelBn}`, 'UNDER CONSTRUCTION SITE', 4.6, 0.9);
    cSign.position.set(0, 2.3, d / 2 + 0.72);
    cg.add(cSign);

    targetParent.add(cg);
    trackMerged(mergeStaticGroupMeshes(cg, { disposeSourceGeometries: false }));
    regCollider(cx, cz, w + 0.9, d + 0.9, scaffH);
    addBrickSandSite(cx, cz + d / 2 + 2.4, targetParent);
  };

  addUnderConstructionBuilding(-40, 44, 11, 9, 2, 4, 'পশ্চিম পাড়া', innerSouthMinar);
  addUnderConstructionBuilding(-90, 34, 10, 8, 1, 3, 'সবুজ গ্রাম', innerWestSchoolVillage);
  addUnderConstructionBuilding(18, 52, 10, 8, 2, 4, 'দক্ষিণ পুকুরপাড়', innerSouthMinar);
  addUnderConstructionBuilding(78, -22, 12, 10, 2, 5, 'সদর এলাকা', innerEastDighi);

  // 14. BANGLADESHI VILLAGE TIN-ROOF HOMES
  const addTinHouse = (
    cx: number,
    cz: number,
    rotY: number,
    blueRoof = false,
    targetParent: THREE.Group = worldGroup,
  ) => {
    const hg = new THREE.Group();
    hg.position.set(cx, 0, cz);
    hg.rotation.y = rotY;

    const plinthGeo = applyBoxWorldUVs(new THREE.BoxGeometry(7.35, 0.36, 5.95), 7.35, 0.36, 5.95, 4.0);
    extraGeometries.push(plinthGeo);
    const plinth = new THREE.Mesh(plinthGeo, mats.villageDirt);
    plinth.position.y = 0.18;
    plinth.receiveShadow = true;
    const stepTrim = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.14, 6.1), mats.concreteDrain);
    stepTrim.position.y = 0.07;
    hg.add(plinth, stepTrim);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.4, 4.6), blueRoof ? mats.tinRoofBlue : mats.tinRoofSilver);
    wall.position.y = 1.54;
    wall.castShadow = true;
    wall.receiveShadow = true;
    hg.add(wall);

    // Corner & mid exposed timber posts bracing tin sheet walls
    for (const wx of [-3.08, 0, 3.08]) {
      for (const wz of [-2.28, 2.28]) {
        const stud = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.42, 0.11), mats.woodDark);
        stud.position.set(wx, 1.54, wz);
        hg.add(stud);
      }
    }

    const roofL = new THREE.Mesh(new THREE.BoxGeometry(7.25, 0.08, 3.25), blueRoof ? mats.tinRoofBlue : mats.tinRoofRust);
    roofL.position.set(0, 3.16, -1.35);
    roofL.rotation.x = -0.34;
    roofL.castShadow = true;
    const roofR = new THREE.Mesh(new THREE.BoxGeometry(7.25, 0.08, 3.25), blueRoof ? mats.tinRoofBlue : mats.tinRoofRust);
    roofR.position.set(0, 3.16, 1.35);
    roofR.rotation.x = 0.34;
    roofR.castShadow = true;
    const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7.3, 8, 1, false, 0, Math.PI), mats.tinRoofSilver);
    ridgeCap.rotation.z = Math.PI / 2;
    ridgeCap.position.set(0, 3.66, 0);
    // Veranda overhang awning roof
    const verandaRoof = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.06, 1.25), blueRoof ? mats.tinRoofBlue : mats.tinRoofRust);
    verandaRoof.position.set(0, 2.42, 2.75);
    verandaRoof.rotation.x = 0.2;
    verandaRoof.castShadow = true;
    hg.add(roofL, roofR, ridgeCap, verandaRoof);

    // Paneled wooden front door + shuttered windows on front and sides
    addPaneledDoorWithSteps(bCtx, hg, -0.45, 0.36, 2.32, 0, mats.woodDark, false);
    addArchitecturalWindow(bCtx, hg, 1.6, 1.65, 2.32, 0, { w: 1.05, h: 0.95, frameMat: mats.woodDark, hasShutters: true, shutterMat: mats.woodWarm, hasChajja: false });
    addArchitecturalWindow(bCtx, hg, -3.12, 1.65, 0, -Math.PI / 2, { w: 1.15, h: 0.95, frameMat: mats.woodDark, hasShutters: true, shutterMat: mats.woodWarm, hasChajja: false });
    addArchitecturalWindow(bCtx, hg, 3.12, 1.65, 0, Math.PI / 2, { w: 1.15, h: 0.95, frameMat: mats.woodDark, hasShutters: true, shutterMat: mats.woodWarm, hasChajja: false });

    for (const bx of [-3.1, -1.35, 1.35, 3.1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.35, 6), mats.bamboo);
      post.position.set(bx, 1.48, 3.12);
      hg.add(post);
    }

    targetParent.add(hg);
    trackMerged(mergeStaticGroupMeshes(hg, { disposeSourceGeometries: false }));
    regCollider(cx, cz, 6.4, 4.8, 3.5);
  };

  addTinHouse(-92, -14, 0, false, innerWestSchoolVillage);
  addTinHouse(-112, 8, Math.PI / 2, true, innerWestSchoolVillage);
  addTinHouse(-94, 34, Math.PI, false, innerWestSchoolVillage);
  addTinHouse(-116, -34, 0.2, true, innerWestSchoolVillage);
  addTinHouse(-88, 66, -0.3, false, innerWestSchoolVillage);

  addBench(-88, 12, Math.PI / 2, 'গ্রামের মাচা', 'Village Bamboo Bench', false, innerWestSchoolVillage);

  // 15. TROPICAL VEGETATION (assigned to streamed inner chunks for culling)
  const treeChunkFor = (tx: number, tz: number): THREE.Group => {
    if (tx < -42) return innerWestSchoolVillage;
    if (tx > 24 && tz > -55 && tz < 65) return innerEastDighi;
    if (tz < -38) return innerNorthBus;
    if (tz > 38) return innerSouthMinar;
    return worldGroup;
  };

  const palmSpots: [number, number][] = [
    [32, 22], [52, 22], [32, 44], [52, 46], [-78, -24], [-104, -18],
    [-124, 24], [-82, 48], [-128, -8], [-134, 48], [-132, -45], [56, -48],
    [-54, 18], [-54, -22], [14, 44], [-12, -44],
  ];
  palmSpots.forEach(([tx, tz], i) => {
    const palm = createPalmTree(mats, 6.8 + (i % 3) * 1.1);
    palm.position.set(tx, groundHeightAt(tx, tz), tz);
    palm.rotation.y = i * 1.1;
    treeChunkFor(tx, tz).add(palm);
    regCollider(tx, tz, 0.7, 0.7, 7);
  });

  const shadeSpots: [number, number, number][] = [
    [36, 24, 1.15], [50, 40, 1.0], [34, 42, 0.95], [-46, -24, 1.05],
    [-76, 20, 1.1], [-102, 44, 1.2], [-126, -24, 1.1], [68, -42, 1.0],
    [68, 56, 1.05], [-30, 78, 1.1],
  ];
  shadeSpots.forEach(([tx, tz, sc], i) => {
    const tree = createShadeTree(mats, sc);
    tree.position.set(tx, groundHeightAt(tx, tz), tz);
    tree.rotation.y = i * 0.9;
    treeChunkFor(tx, tz).add(tree);
    regCollider(tx, tz, 1.1, 1.1, 6);
  });

  const bananaSpots: [number, number][] = [
    [-84, -8], [-86, -12], [-106, 16], [-108, 20], [-98, 42], [-120, 4], [48, 24], [-48, -46],
  ];
  bananaSpots.forEach(([bx, bz], i) => {
    const b = createBananaTree();
    b.position.set(bx, groundHeightAt(bx, bz), bz);
    b.rotation.y = i * 0.8;
    treeChunkFor(bx, bz).add(b);
  });

  // Roadside Shrubs & Wild Grass Tufts (Instanced together with median bushes)
  const shrubSpots: [number, number][] = [
    [29, 22], [29, 36], [54, 24], [54, 42], [-69, -30], [-69, -12], [-69, 14],
    [-69, 38], [-78, 8], [-92, 24], [-116, 22], [-126, 6], [11.5, 28], [-11.5, -28],
    [11.5, -52], [-11.5, 48], [32, -22], [50, -24],
  ];
  shrubSpots.forEach(([sx, sz], i) => {
    const rad = 0.55 + (i % 3) * 0.18;
    tmpPos.set(sx, groundHeightAt(sx, sz) + 0.25, sz);
    tmpScale.set(1.2 * rad, 0.75 * rad, 1.1 * rad);
    tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
    shrubMatrices.push(tmpMat4.clone());
  });

  // Replace flat untextured dodecahedron shrubs with crossed botanical alpha-cutout leaf clusters
  if (shrubMatrices.length > 0) {
    const buildCrossedCardGeo = (w: number, h: number, yCenter: number): THREE.BufferGeometry => {
      const positions: number[] = [];
      const normals: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];
      angles.forEach((ang, idx) => {
        const hw = w * 0.5;
        const hh = h * 0.5;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        const base = idx * 4;
        positions.push(
          -hw * c, yCenter - hh, -hw * s,
          hw * c, yCenter - hh, hw * s,
          hw * c, yCenter + hh, hw * s,
          -hw * c, yCenter + hh, -hw * s,
        );
        for (let k = 0; k < 4; k++) normals.push(-s, 0.35, c);
        uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    };

    const shrubGeo = buildCrossedCardGeo(1.75, 1.45, 0.42);
    extraGeometries.push(shrubGeo);
    const shrubInst = new THREE.InstancedMesh(shrubGeo, mats.leafCluster, shrubMatrices.length);
    shrubInst.castShadow = !isSoftwareGl;
    shrubInst.receiveShadow = true;
    const tint = new THREE.Color();
    shrubMatrices.forEach((m, i) => {
      shrubInst.setMatrixAt(i, m);
      const shade = 0.82 + ((i * 37) % 100) / 330;
      tint.setRGB(shade * 0.96, shade * 1.04, shade * 0.86);
      shrubInst.setColorAt(i, tint);
    });
    shrubInst.instanceMatrix.needsUpdate = true;
    if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
    shrubInst.computeBoundingSphere();
    worldGroup.add(shrubInst);

    // Instanced wild tropical grass tufts & weeds across grassy yards, parks & rural shoulders
    const grassGeo = buildCrossedCardGeo(1.15, 0.72, 0.32);
    extraGeometries.push(grassGeo);
    const grassMatrices: THREE.Matrix4[] = [];
    const grassColors: THREE.Color[] = [];
    let gSeed = 1337;
    const gRand = () => {
      gSeed = (gSeed * 1664525 + 1013904223) >>> 0;
      return gSeed / 4294967296;
    };

    // Scatter lush tufts organically around village yards, parks, pond banks & roadside edges
    const grassCenters: [number, number, number, number][] = [
      [42, 26, 22, 65],    // Boro Dighi Park edges
      [34, 72, 24, 60],    // South Pondside
      [-94, 12, 38, 120],  // Green Village yards
      [-118, -24, 24, 60], // West village northern edge
      [-116, 46, 24, 60],  // West village southern edge
      [0, 0, 145, 95],     // Scattered natural roadside edges
    ];
    for (const [cx, cz, rad, count] of grassCenters) {
      for (let i = 0; i < count; i++) {
        const ang = gRand() * Math.PI * 2;
        const dist = Math.sqrt(gRand()) * rad;
        const gx = cx + Math.cos(ang) * dist;
        const gz = cz + Math.sin(ang) * dist;
        // Skip western river water and paved core roads/urban aprons
        if (gx > RIVER_BOUNDS.waterMinX - 3 && gx < RIVER_BOUNDS.waterMaxX + 3) continue;
        if (Math.abs(gx) < 9.5 || Math.abs(gz) < 8.5) continue;
        let onUrban = false;
        for (let u = 0; u < MAP_URBAN_ZONES.length; u++) {
          const a = MAP_URBAN_ZONES[u];
          if (gx > a.x + 1 && gx < a.x + a.w - 1 && gz > a.z + 1 && gz < a.z + a.h - 1) {
            onUrban = true;
            break;
          }
        }
        if (onUrban) continue;
        const gy = groundHeightAt(gx, gz);
        if (gy < -0.15) continue;

        const sc = 0.65 + gRand() * 0.85;
        tmpPos.set(gx, gy - 0.03, gz);
        tmpQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), gRand() * Math.PI * 2);
        tmpScale.set(sc * (0.85 + gRand() * 0.35), sc * (0.6 + gRand() * 0.65), sc * (0.85 + gRand() * 0.35));
        tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
        grassMatrices.push(tmpMat4.clone());

        const c = new THREE.Color();
        const warmth = gRand();
        if (warmth > 0.68) c.setRGB(1.08, 0.98, 0.72); // sun-dried straw tint
        else c.setRGB(0.76 + gRand() * 0.22, 0.86 + gRand() * 0.22, 0.68 + gRand() * 0.16);
        grassColors.push(c);
      }
    }

    if (grassMatrices.length > 0) {
      const grassInst = new THREE.InstancedMesh(grassGeo, mats.grassTuft, grassMatrices.length);
      grassInst.receiveShadow = true;
      grassInst.castShadow = false;
      grassMatrices.forEach((m, i) => {
        grassInst.setMatrixAt(i, m);
        grassInst.setColorAt(i, grassColors[i]);
      });
      grassInst.instanceMatrix.needsUpdate = true;
      if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
      grassInst.computeBoundingSphere();
      worldGroup.add(grassInst);
    }

    // Rustic weathered wooden/bamboo compound fences around village homes (matching grounded yard realism)
    const addRusticFence = (fx: number, fz: number, length: number, rotY: number) => {
      const fg = new THREE.Group();
      fg.position.set(fx, groundHeightAt(fx, fz), fz);
      fg.rotation.y = rotY;
      const railGeo = new THREE.BoxGeometry(length, 0.08, 0.05);
      extraGeometries.push(railGeo);
      for (const ry of [0.36, 0.82]) {
        const rail = new THREE.Mesh(railGeo, mats.woodWarm);
        rail.position.y = ry;
        fg.add(rail);
      }
      const picketCount = Math.max(4, Math.floor(length / 0.42));
      const picketGeo = new THREE.BoxGeometry(0.11, 1.08, 0.04);
      extraGeometries.push(picketGeo);
      for (let p = 0; p <= picketCount; p++) {
        const px = -length * 0.5 + (p / picketCount) * length;
        const picket = new THREE.Mesh(picketGeo, p % 3 === 0 ? mats.woodDark : mats.woodWarm);
        picket.position.set(px, 0.54 + ((p * 17) % 5 - 2) * 0.015, 0.025);
        picket.rotation.z = ((p * 29) % 7 - 3) * 0.014;
        picket.castShadow = true;
        picket.receiveShadow = true;
        fg.add(picket);
      }
      innerWestSchoolVillage.add(fg);
      trackMerged(mergeStaticGroupMeshes(fg, { disposeSourceGeometries: false }));
    };
    addRusticFence(-86, -8, 8.2, 0.08);
    addRusticFence(-97, -8, 6.4, -0.05);
    addRusticFence(-106, 12, 7.6, Math.PI * 0.48);
    addRusticFence(-90, 28, 8.0, 0.04);
    addRusticFence(-110, -28, 7.4, -0.12);

    // Authentic distant Cumilla Lalmai Hills forested horizon ring (enlarged east to frame airport runway)
    const hillRingGeo = new THREE.CylinderGeometry(840, 920, 110, 64, 6, true);
    const hPos = hillRingGeo.attributes.position;
    const hColors = new Float32Array(hPos.count * 3);
    for (let i = 0; i < hPos.count; i++) {
      const hx = hPos.getX(i);
      const hy = hPos.getY(i);
      const hz = hPos.getZ(i);
      const ang = Math.atan2(hz, hx);
      const isTop = hy > 0;
      const ridge =
        Math.sin(ang * 3 + 0.4) * 20 +
        Math.cos(ang * 7 - 0.9) * 12 +
        Math.sin(ang * 13 + 1.8) * 6 +
        Math.cos(ang * 21) * 3;
      if (isTop) {
        const heightNorm = THREE.MathUtils.clamp((hy + 55) / 110, 0, 1);
        hPos.setY(i, Math.max(4, 28 + ridge * heightNorm + (heightNorm - 0.5) * 48));
        // Sunlit forested hilltop olive/blue-green tint
        hColors[i * 3 + 0] = 0.28 + Math.sin(ang * 5) * 0.04;
        hColors[i * 3 + 1] = 0.34 + Math.cos(ang * 4) * 0.05;
        hColors[i * 3 + 2] = 0.27 + Math.sin(ang * 3) * 0.04;
      } else {
        hPos.setY(i, -12);
        // Darker earthy foothill base
        hColors[i * 3 + 0] = 0.22;
        hColors[i * 3 + 1] = 0.24;
        hColors[i * 3 + 2] = 0.18;
      }
    }
    hillRingGeo.setAttribute('color', new THREE.BufferAttribute(hColors, 3));
    hillRingGeo.computeVertexNormals();
    const hillRingMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.98,
      metalness: 0.0,
      side: THREE.BackSide,
      envMapIntensity: 0.3,
    });
    extraGeometries.push(hillRingGeo);
    extraMaterials.push(hillRingMat);
    const hillRing = new THREE.Mesh(hillRingGeo, hillRingMat);
    hillRing.position.set(120, 22, 0);
    worldGroup.add(hillRing);
  }

  // Group outer perimeter skyline trees well outside playable bounds (rx ~432m, rz ~412m)
  const ringQuadrants = [
    { cx: 300, cz: 290, radius: 220, group: new THREE.Group() },
    { cx: -300, cz: 290, radius: 220, group: new THREE.Group() },
    { cx: 300, cz: -290, radius: 220, group: new THREE.Group() },
    { cx: -300, cz: -290, radius: 220, group: new THREE.Group() },
  ];
  ringQuadrants.forEach((q) => worldGroup.add(q.group));

  for (let a = 0; a < 56; a++) {
    const ang = (a / 56) * Math.PI * 2;
    const rx = Math.cos(ang) * 432;
    const rz = Math.sin(ang) * 412;
    // Skip river corridor so trees never stand in water
    if (rx > RIVER_BOUNDS.waterMinX - 8 && rx < RIVER_BOUNDS.waterMaxX + 8) continue;
    // Skip Cumilla Regional Airport & access highway corridor
    if (rx >= 375 && rx <= 700 && Math.abs(rz) <= 270) continue;
    const tree = a % 2 === 0 ? createShadeTree(mats, 1.35) : createPalmTree(mats, 8.8);
    tree.position.set(rx, groundHeightAt(rx, rz), rz);
    const quadIdx = (rx >= 0 ? 0 : 1) + (rz >= 0 ? 0 : 2);
    ringQuadrants[quadIdx].group.add(tree);
  }
  for (const rq of ringQuadrants) {
    trackMerged(mergeStaticGroupMeshes(rq.group, { disposeSourceGeometries: false }));
  }

  // 16. BANGLADESHI CITY ZONES & LANDMARKS
  const zones: NeighborhoodZone[] = [
    { id: 'city_center', nameBn: 'সদর মোড় · বাজার', nameEn: 'City Center · Bangladesh', centerX: 0, centerZ: 0, radius: 34, ambience: 'bazaar' },
    { id: 'west_para', nameBn: 'পশ্চিম পাড়া', nameEn: 'West Para · Residential', centerX: -40, centerZ: 22, radius: 30, ambience: 'residential' },
    { id: 'green_village', nameBn: 'সবুজ গ্রাম', nameEn: 'Green Village · Station Road', centerX: -94, centerZ: 12, radius: 44, ambience: 'residential' },
    { id: 'pondside', nameBn: 'দক্ষিণ পুকুরপাড়', nameEn: 'South Pondside', centerX: 34, centerZ: 72, radius: 34, ambience: 'park' },
    { id: 'boro_dighi', nameBn: 'বড় দীঘি পাড়', nameEn: 'Boro Dighi Park', centerX: 42, centerZ: 26, radius: 28, ambience: 'park' },
    { id: 'mosque', nameBn: 'মসজিদ রোড', nameEn: 'Central Mosque Road', centerX: 44, centerZ: -32, radius: 28, ambience: 'mosque' },
    { id: 'school', nameBn: 'স্কুল রোড', nameEn: 'High School Road', centerX: -38, centerZ: -38, radius: 28, ambience: 'residential' },
    { id: 'bus_stand', nameBn: 'কেন্দ্রীয় বাস স্ট্যান্ড', nameEn: 'Central Bus Stand', centerX: 0, centerZ: -78, radius: 30, ambience: 'highway' },
  ];

  const landmarks: LandmarkMarker[] = [
    { id: 'tea_stall', nameBn: 'মামার চায়ের দোকান', nameEn: "Mama's Tea Stall", x: 16, z: 12, category: 'tea' },
    { id: 'mishti_bhandar', nameBn: 'খাঁটি মিষ্টি ভাণ্ডার', nameEn: 'Authentic Mishti Bhandar', x: 32, z: -15, category: 'shop' },
    { id: 'arif_store', nameBn: 'আরিফ জেনারেল স্টোর', nameEn: 'Arif General Store', x: -18, z: 15, category: 'shop' },
    { id: 'amtoli_store', nameBn: 'আমতলী ডিপার্টমেন্টাল স্টোর', nameEn: 'Amtoli Departmental Store', x: 19, z: -15, category: 'shop' },
    { id: 'mababar_doa_store', nameBn: 'মা-বাবার দোয়া স্টোর', nameEn: 'Ma-Babar Doa Store', x: 24, z: 43, category: 'shop' },
    { id: 'mosque', nameBn: 'কেন্দ্রীয় জামে মসজিদ', nameEn: 'Central Jame Mosque', x: 42, z: -32, category: 'mosque' },
    { id: 'school', nameBn: 'সরকারি উচ্চ বিদ্যালয়', nameEn: 'Govt. High School', x: -38, z: -36, category: 'school' },
    { id: 'model_college', nameBn: 'সরকারি মডেল কলেজ', nameEn: 'Govt. Model College', x: -84, z: -32, category: 'school' },
    { id: 'park', nameBn: 'বড় দীঘি ও পার্ক', nameEn: 'Boro Dighi Park', x: 42, z: 26, category: 'park' },
    { id: 'pondside', nameBn: 'দক্ষিণ পুকুরপাড়', nameEn: 'South Pondside', x: 38, z: 72, category: 'park' },
    { id: 'bus_stand', nameBn: 'কেন্দ্রীয় বাস স্ট্যান্ড', nameEn: 'Central Bus Stand', x: 14, z: -76, category: 'bus' },
    { id: 'garage', nameBn: 'সিটি রিকশা গ্যারেজ', nameEn: 'City Rickshaw Garage', x: -20, z: 74, category: 'garage' },
    { id: 'village', nameBn: 'সবুজ গ্রাম / রেলস্টেশন', nameEn: 'Green Village & Station', x: -96, z: 12, category: 'village' },
    { id: 'weapon_shop', nameBn: 'অ্যাকশন গিয়ার ও আর্মরি', nameEn: 'Cumilla Tactical Gear Shop', x: WEAPON_SHOP_POS.x, z: WEAPON_SHOP_POS.z, category: 'weapon_shop' },
    { id: 'police_station', nameBn: 'কুমিল্লা সদর পুলিশ ফাঁড়ি', nameEn: 'Sadar Police Station', x: POLICE_STATION_POS.x, z: POLICE_STATION_POS.z, category: 'police' },
  ];

  const cityBuildingsCtx: BuildingBuilderContext = {
    worldGroup,
    mats,
    extraMaterials,
    extraGeometries,
    interactables,
    nightLights,
    streetLampMeshes,
    isSoftwareGl,
    regCollider,
    makeSign,
  };
  addWeaponGearShop(cityBuildingsCtx, worldGroup, WEAPON_SHOP_POS.x, WEAPON_SHOP_POS.z, WEAPON_SHOP_POS.rotY);
  addPoliceOutpost(cityBuildingsCtx, worldGroup, POLICE_STATION_POS.x, POLICE_STATION_POS.z, POLICE_STATION_POS.rotY);

  // 16B. EXPANDED 4x OUTER DISTRICTS & STREAMED WORLD SECTORS
  const expansion = buildWorldExpansion(
    cityBuildingsCtx,
    addTinHouse,
    addBench,
  );
  zones.push(...expansion.zones);
  landmarks.push(...expansion.landmarks);

  // 16C. EXPANDED OUTER DISTRICTS, 2 NEW BRIDGES, ROADS & SAFE HOUSES (820x780m)
  const outerExpansion = buildWorldOuterExpansion(
    cityBuildingsCtx,
    colliders,
    addTinHouse,
    addBench,
  );
  zones.push(...outerExpansion.zones);
  landmarks.push(...outerExpansion.landmarks);

  const buildingFootprints = extractBuildingFootprints(colliders);

  // Freeze static world matrices so Three.js skips redundant per-frame matrix multiplication on Android CPUs
  const dynamicSkipSet = new Set<THREE.Object3D>([
    ...boats,
    ...puddleMeshes,
    ...nightLights,
  ]);
  if (flagMesh) dynamicSkipSet.add(flagMesh);
  for (const ch of innerChunks) dynamicSkipSet.add(ch.group);
  for (const rq of ringQuadrants) dynamicSkipSet.add(rq.group);
  worldGroup.updateMatrixWorld(true);
  const freezeSubtree = (node: THREE.Object3D) => {
    if (dynamicSkipSet.has(node)) return;
    if (node instanceof THREE.Mesh || node instanceof THREE.InstancedMesh) {
      node.matrixAutoUpdate = false;
      node.updateMatrix();
    }
    for (let i = 0; i < node.children.length; i++) {
      freezeSubtree(node.children[i]);
    }
  };
  freezeSubtree(worldGroup);

  const updateStreaming = (px: number, pz: number, viewDistance: number) => {
    expansion.updateStreaming(px, pz, viewDistance);
    outerExpansion.updateStreaming(px, pz, viewDistance);
    for (const ch of innerChunks) {
      const dx = px - ch.cx;
      const dz = pz - ch.cz;
      const maxR = viewDistance + ch.radius;
      ch.group.visible = dx * dx + dz * dz <= maxR * maxR;
    }
    for (const rq of ringQuadrants) {
      const dx = px - rq.cx;
      const dz = pz - rq.cz;
      const maxR = viewDistance + rq.radius;
      rq.group.visible = dx * dx + dz * dz <= maxR * maxR;
    }
  };

  return {
    colliders,
    buildingFootprints,
    ramps,
    interactables,
    zones,
    landmarks,
    streetLampMeshes,
    nightLights,
    puddleMeshes,
    boats,
    flagMesh,
    worldGroup,
    groundHeightAt,
    updateStreaming,
    dispose: () => {
      extraTextures.forEach((t) => t.dispose());
      extraMaterials.forEach((m) => m.dispose());
      extraGeometries.forEach((g) => g.dispose());
      scene.remove(worldGroup);
      nightLights.forEach((l) => scene.remove(l));
    },
  };
}
