import * as THREE from 'three';
import { CITY_GANGS_DEFAULT } from './crimeData';
import { isInRiver, ROAD_XS, ROAD_ZS } from './policeSystem';
import { WORLD_BOUNDS } from './worldMapData';
import {
  ActiveTurfEventHud,
  BoxCollider,
  CityGangId,
  CityGangInfo,
  GangRadarBlip,
  GangStoryMissionHud,
  GangSymbolId,
  GangSystemHudState,
  GangTerritoryHudInfo,
  InteractableTarget,
  PLAYER_NAME,
  SavedGangSystemState,
  WaypointTarget,
} from './types';

export const GANG_FACTION_MAP: Record<CityGangId, CityGangInfo> = {
  green: CITY_GANGS_DEFAULT[0],
  red: CITY_GANGS_DEFAULT[1],
  yellow: CITY_GANGS_DEFAULT[2],
};

export interface GangTerritoryDef {
  id: string;
  nameBn: string;
  nameEn: string;
  initialOwner: CityGangId;
  x: number;
  z: number;
  markerX: number;
  markerZ: number;
  radius: number;
  isHideout: boolean;
  rewardTaka: number;
  rewardRep: number;
  waves: [number, number];
}

export const INITIAL_TERRITORIES: readonly GangTerritoryDef[] = [
  {
    id: 'green_home',
    nameBn: 'সদর মোড় হোম ব্লক',
    nameEn: 'Sadar Mor Home Block',
    initialOwner: 'green',
    x: 20,
    z: 22,
    markerX: 22,
    markerZ: 18,
    radius: 24,
    isHideout: true,
    rewardTaka: 0,
    rewardRep: 0,
    waves: [2, 3],
  },
  {
    id: 'red_townhall',
    nameBn: 'টাউন হল প্লাজা',
    nameEn: 'Town Hall Plaza',
    initialOwner: 'red',
    x: 32,
    z: -40,
    markerX: 28,
    markerZ: -38,
    radius: 25,
    isHideout: true,
    rewardTaka: 320,
    rewardRep: 95,
    waves: [3, 3],
  },
  {
    id: 'red_north_terminal',
    nameBn: 'উত্তর বাস টার্মিনাল',
    nameEn: 'North Bus Terminal',
    initialOwner: 'red',
    x: 30,
    z: -116,
    markerX: 26,
    markerZ: -112,
    radius: 29,
    isHideout: false,
    rewardTaka: 240,
    rewardRep: 65,
    waves: [2, 3],
  },
  {
    id: 'red_east_bazaar',
    nameBn: 'পূর্ব বাণিজ্যিক চত্বর',
    nameEn: 'East Commercial Plaza',
    initialOwner: 'red',
    x: 112,
    z: -26,
    markerX: 108,
    markerZ: -26,
    radius: 28,
    isHideout: false,
    rewardTaka: 260,
    rewardRep: 70,
    waves: [2, 3],
  },
  {
    id: 'yellow_pondside',
    nameBn: 'দক্ষিণ পুকুরপাড়',
    nameEn: 'South Pondside',
    initialOwner: 'yellow',
    x: -36,
    z: 42,
    markerX: -32,
    markerZ: 38,
    radius: 24,
    isHideout: true,
    rewardTaka: 320,
    rewardRep: 95,
    waves: [3, 3],
  },
  {
    id: 'yellow_west_station',
    nameBn: 'পশ্চিম স্টেশন রোড',
    nameEn: 'West Station Road',
    initialOwner: 'yellow',
    x: -102,
    z: -24,
    markerX: -98,
    markerZ: -22,
    radius: 28,
    isHideout: false,
    rewardTaka: 240,
    rewardRep: 65,
    waves: [2, 3],
  },
  {
    id: 'yellow_south_colony',
    nameBn: 'দক্ষিণ কলোনি মাঠ',
    nameEn: 'South Colony Field',
    initialOwner: 'yellow',
    x: 98,
    z: 98,
    markerX: 94,
    markerZ: 96,
    radius: 30,
    isHideout: false,
    rewardTaka: 260,
    rewardRep: 70,
    waves: [2, 3],
  },
];

export interface StoryMissionDef {
  id: string;
  index: number;
  titleBn: string;
  titleEn: string;
  objectiveBn: string;
  objectiveEn: string;
  targetX: number;
  targetZ: number;
  rewardTaka: number;
  rewardXp: number;
  rewardRep: number;
  completeSpeaker: string;
  completeLineBn: string;
  completeLineEn: string;
}

export const STORY_MISSIONS: readonly StoryMissionDef[] = [
  {
    id: 'story_01_block',
    index: 1,
    titleBn: 'প্রথম পদক্ষেপ',
    titleEn: 'The First Move',
    objectiveBn: 'বাসার পাশে উজ্জ্বল "M" চিহ্নে প্রবেশ করে মিশন শুরু করুন',
    objectiveEn: 'Enter the glowing "M" marker near your home to begin',
    targetX: 14.5,
    targetZ: 27.5,
    rewardTaka: 500,
    rewardXp: 150,
    rewardRep: 50,
    completeSpeaker: 'সাজিদ (গ্রিন স্কোয়াড)',
    completeLineBn: `দারুণ করেছো, ${PLAYER_NAME}! সদর মোড়ের মানুষ এখন তোমাকে চেনে।`,
    completeLineEn: `Great work, ${PLAYER_NAME}! The block knows you have their back.`,
  },
  {
    id: 'story_02_word',
    index: 2,
    titleBn: 'চা ও পাড়ার খবর',
    titleEn: 'Tea & Street Word',
    objectiveBn: 'মামার চা-স্টল, আরিফ স্টোর বা যেকোনো স্ট্রিট ফুড ভেন্ডরে যান',
    objectiveEn: 'Visit a tea stall, Arif Store, or any street food vendor',
    targetX: 15.3,
    targetZ: 13.8,
    rewardTaka: 90,
    rewardXp: 50,
    rewardRep: 20,
    completeSpeaker: 'চা মামা (সদর মোড়)',
    completeLineBn: `শোন ${PLAYER_NAME}, উত্তরের টাউন হলে রেড টাইগার্স খুব তৎপর। দূর থেকে একটু দেখে আয়, ঝামেলা করিস না।`,
    completeLineEn: `Listen ${PLAYER_NAME}, Red Tigers are active near Town Hall Plaza. Take a quiet look first.`,
  },
  {
    id: 'story_03_scout_red',
    index: 3,
    titleBn: 'লাল শিবিরের খোঁজ',
    titleEn: 'Scout the Red Block',
    objectiveBn: 'টাউন হল প্লাজায় গিয়ে রেড টাইগার্সের এলাকা পর্যবেক্ষণ করুন',
    objectiveEn: 'Head to Town Hall Plaza and observe the Red Tigers turf',
    targetX: 32,
    targetZ: -40,
    rewardTaka: 110,
    rewardXp: 65,
    rewardRep: 25,
    completeSpeaker: 'রেড টাইগার্স গার্ড',
    completeLineBn: `এই যে ${PLAYER_NAME}, সবুজ জার্সি পরে লাল এলাকায় ঘুরছিস কেন? এবারের মতো যা, পরে হিসাব হবে!`,
    completeLineEn: `Hey ${PLAYER_NAME}, wearing green on Red turf? Walk away for now — we'll remember you.`,
  },
  {
    id: 'story_04_scout_yellow',
    index: 4,
    titleBn: 'হলুদ ফ্যালকনসের পাড়া',
    titleEn: 'Scout the Yellow Strip',
    objectiveBn: 'দক্ষিণ পুকুরপাড়ে গিয়ে ইয়েলো ফ্যালকনসের এলাকা দেখুন',
    objectiveEn: 'Head to South Pondside and scout the Yellow Falcons turf',
    targetX: -36,
    targetZ: 42,
    rewardTaka: 110,
    rewardXp: 65,
    rewardRep: 25,
    completeSpeaker: 'ইয়েলো ফ্যালকনস সদস্য',
    completeLineBn: `ওহ, সদর মোড়ের ${PLAYER_NAME}! দক্ষিণ পুকুরপাড় ইয়েলো ফ্যালকনসের। তোর দল নিয়ে প্রস্তুত থাকিস!`,
    completeLineEn: `Oh, ${PLAYER_NAME} from Sadar Mor! Pondside belongs to Yellow Falcons. Stay ready.`,
  },
  {
    id: 'story_05_rally',
    index: 5,
    titleBn: 'সবুজের ডাক',
    titleEn: 'Rally the Green Crew',
    objectiveBn: 'একজন গ্রিন সদস্যকে দলে নিন [R] এবং সবুজ পতাকার কাছে ফিরুন',
    objectiveEn: 'Recruit a Green member [R] and return to your Green flag',
    targetX: 20,
    targetZ: 22,
    rewardTaka: 180,
    rewardXp: 100,
    rewardRep: 45,
    completeSpeaker: 'রাকিব ভাই (গ্রিন স্কোয়াড)',
    completeLineBn: `শাবাশ ${PLAYER_NAME}! গ্রিন স্কোয়াড এখন সম্পূর্ণ প্রস্তুত! শহরের লাল ও হলুদ এলাকাগুলো দখলের সময় এসে গেছে!`,
    completeLineEn: `Solid work, ${PLAYER_NAME}! Green Squad is ready — rival territories across the city are now open to challenge!`,
  },
];

function isPointBlocked(
  x: number,
  z: number,
  clearance: number,
  colliders: readonly BoxCollider[],
  avoidRoads: boolean,
): boolean {
  if (
    x < WORLD_BOUNDS.minX + 12 ||
    x > WORLD_BOUNDS.maxX - 12 ||
    z < WORLD_BOUNDS.minZ + 12 ||
    z > WORLD_BOUNDS.maxZ - 12
  ) {
    return true;
  }
  if (isInRiver(x, z, false)) return true;
  if (avoidRoads) {
    for (let i = 0; i < ROAD_XS.length; i++) {
      if (Math.abs(x - ROAD_XS[i]) < 5.2 + clearance * 0.5) return true;
    }
    for (let i = 0; i < ROAD_ZS.length; i++) {
      if (Math.abs(z - ROAD_ZS[i]) < 4.8 + clearance * 0.5) return true;
    }
  }
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (
      x >= c.minX - clearance &&
      x <= c.maxX + clearance &&
      z >= c.minZ - clearance &&
      z <= c.maxZ + clearance
    ) {
      return true;
    }
  }
  return false;
}

export function findClearGroundSpot(
  originX: number,
  originZ: number,
  clearance: number,
  colliders: readonly BoxCollider[],
  out: { x: number; z: number },
  avoidRoads = true,
): void {
  if (!isPointBlocked(originX, originZ, clearance, colliders, avoidRoads)) {
    out.x = originX;
    out.z = originZ;
    return;
  }
  for (let r = 2.0; r <= 18.0; r += 2.0) {
    const steps = 12;
    for (let s = 0; s < steps; s++) {
      const ang = (s / steps) * Math.PI * 2 + r * 0.35;
      const tx = originX + Math.cos(ang) * r;
      const tz = originZ + Math.sin(ang) * r;
      if (!isPointBlocked(tx, tz, clearance, colliders, avoidRoads)) {
        out.x = tx;
        out.z = tz;
        return;
      }
    }
  }
  // Fallback allowing closer to road edge if still blocked
  if (avoidRoads) {
    findClearGroundSpot(originX, originZ, Math.max(0.6, clearance * 0.6), colliders, out, false);
    return;
  }
  out.x = originX;
  out.z = originZ;
}

function createFactionEmblemTexture(
  symbolId: GangSymbolId,
  primaryHex: string,
  accentHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich dark-tinted fabric background
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, primaryHex);
    grad.addColorStop(1, '#09090b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle diagonal woven stripes
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 6;
    for (let i = -256; i < 512; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }

    // Crisp outer and inner banner border
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 228, 228);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, 200, 200);

    // Dark emblem medallion
    ctx.fillStyle = 'rgba(9,13,22,0.78)';
    ctx.beginPath();
    ctx.arc(128, 126, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;

    if (symbolId === 'leaf_shield') {
      // Emerald Shield + Stylized Leaf Crest
      ctx.beginPath();
      ctx.moveTo(128, 72);
      ctx.lineTo(172, 92);
      ctx.lineTo(164, 142);
      ctx.lineTo(128, 178);
      ctx.lineTo(92, 142);
      ctx.lineTo(84, 92);
      ctx.closePath();
      ctx.fillStyle = primaryHex;
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ecfdf5';
      ctx.beginPath();
      ctx.moveTo(128, 92);
      ctx.quadraticCurveTo(154, 114, 128, 158);
      ctx.quadraticCurveTo(102, 114, 128, 92);
      ctx.fill();
      ctx.strokeStyle = primaryHex;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(128, 98);
      ctx.lineTo(128, 154);
      ctx.stroke();
    } else if (symbolId === 'tiger_claw') {
      // Three Fierce Tiger Claw Slashes
      ctx.fillStyle = accentHex;
      for (const offset of [-26, 0, 26]) {
        ctx.beginPath();
        ctx.moveTo(128 + offset - 10, 82);
        ctx.quadraticCurveTo(128 + offset + 12, 124, 128 + offset + 4, 172);
        ctx.quadraticCurveTo(128 + offset - 8, 128, 128 + offset - 18, 86);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fef2f2';
      ctx.beginPath();
      ctx.arc(128, 126, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Winged Lightning Bolt (Yellow Falcons)
      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.moveTo(138, 74);
      ctx.lineTo(96, 130);
      ctx.lineTo(124, 130);
      ctx.lineTo(114, 178);
      ctx.lineTo(162, 118);
      ctx.lineTo(132, 118);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fefce8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(72, 114);
      ctx.lineTo(100, 102);
      ctx.moveTo(184, 114);
      ctx.lineTo(156, 102);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

interface TerritoryVisualNode {
  id: string;
  markerX: number;
  markerZ: number;
  baseY: number;
  isHideout: boolean;
  owner: CityGangId;
  contested: boolean;
  flagPivot: THREE.Group;
  flagMesh: THREE.Mesh;
  bannerMesh: THREE.Mesh;
  outerRing: THREE.Mesh;
  innerDisc: THREE.Mesh;
  plinthTrim: THREE.Mesh;
  canopyMesh?: THREE.Mesh;
  interactable: InteractableTarget;
}

export class GangWorldVisuals {
  private root = new THREE.Group();
  private nodes = new Map<string, TerritoryVisualNode>();
  private nodeList: TerritoryVisualNode[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private flagMats: Record<CityGangId, THREE.MeshStandardMaterial>;
  private paintMats: Record<CityGangId, THREE.MeshStandardMaterial>;
  private ringMats: Record<CityGangId, THREE.MeshBasicMaterial>;
  private discMats: Record<CityGangId, THREE.MeshBasicMaterial>;
  private activeRingMat: THREE.MeshBasicMaterial;
  private reusableInteractables: InteractableTarget[] = [];

  constructor(
    private scene: THREE.Scene,
    colliders: readonly BoxCollider[],
    groundHeightAt: (x: number, z: number) => number,
    anisotropy: number,
  ) {
    this.root.name = 'GangTerritoryVisuals';

    const makeFlagMat = (id: CityGangId) => {
      const info = GANG_FACTION_MAP[id];
      const tex = createFactionEmblemTexture(info.symbolId, info.colorHex, info.accentHex, anisotropy);
      this.textures.push(tex);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.62,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });
      this.materials.push(mat);
      return mat;
    };

    const makePaintMat = (hex: number) => {
      const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.48, metalness: 0.16 });
      this.materials.push(mat);
      return mat;
    };

    const makeRingMat = (hex: number, opacity: number) => {
      const mat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      this.materials.push(mat);
      return mat;
    };

    this.flagMats = {
      green: makeFlagMat('green'),
      red: makeFlagMat('red'),
      yellow: makeFlagMat('yellow'),
    };
    this.paintMats = {
      green: makePaintMat(0x16a34a),
      red: makePaintMat(0xdc2626),
      yellow: makePaintMat(0xeab308),
    };
    this.ringMats = {
      green: makeRingMat(0x22c55e, 0.72),
      red: makeRingMat(0xef4444, 0.76),
      yellow: makeRingMat(0xfacc15, 0.76),
    };
    this.discMats = {
      green: makeRingMat(0x16a34a, 0.16),
      red: makeRingMat(0xdc2626, 0.18),
      yellow: makeRingMat(0xeab308, 0.18),
    };
    this.activeRingMat = makeRingMat(0xf8fafc, 0.9);

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, metalness: 0.04 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.78 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82, metalness: 0.02 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.65 });
    this.materials.push(concreteMat, poleMat, goldMat, woodMat, darkSteelMat);

    // Shared geometries (strict mobile optimization)
    const plinthBaseGeo = new THREE.CylinderGeometry(0.68, 0.86, 0.24, 8);
    const plinthTrimGeo = new THREE.CylinderGeometry(0.56, 0.62, 0.1, 8);
    const collarGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.22, 8);
    const poleGeo = new THREE.CylinderGeometry(0.055, 0.085, 5.2, 8);
    const finialGeo = new THREE.SphereGeometry(0.12, 8, 8);
    const crossArmGeo = new THREE.BoxGeometry(1.15, 0.06, 0.06);
    const flagGeo = new THREE.PlaneGeometry(1.7, 1.08, 1, 1);
    flagGeo.translate(0.85, 0, 0);
    const bannerGeo = new THREE.PlaneGeometry(0.96, 1.55, 1, 1);
    const outerRingGeo = new THREE.RingGeometry(2.05, 2.38, 28);
    outerRingGeo.rotateX(-Math.PI / 2);
    const innerDiscGeo = new THREE.CircleGeometry(2.02, 24);
    innerDiscGeo.rotateX(-Math.PI / 2);

    // Hideout structure shared geometries
    const postGeo = new THREE.CylinderGeometry(0.075, 0.085, 3.0, 7);
    const canopyGeo = new THREE.BoxGeometry(4.4, 0.18, 2.4);
    const beamGeo = new THREE.BoxGeometry(4.5, 0.14, 0.16);
    const crateGeo = new THREE.BoxGeometry(0.82, 0.72, 0.72);
    const barrelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.88, 10);
    const benchSeatGeo = new THREE.BoxGeometry(1.65, 0.09, 0.46);
    const benchLegGeo = new THREE.BoxGeometry(0.1, 0.42, 0.38);

    this.geometries.push(
      plinthBaseGeo,
      plinthTrimGeo,
      collarGeo,
      poleGeo,
      finialGeo,
      crossArmGeo,
      flagGeo,
      bannerGeo,
      outerRingGeo,
      innerDiscGeo,
      postGeo,
      canopyGeo,
      beamGeo,
      crateGeo,
      barrelGeo,
      benchSeatGeo,
      benchLegGeo,
    );

    const resolved = { x: 0, z: 0 };

    for (let i = 0; i < INITIAL_TERRITORIES.length; i++) {
      const def = INITIAL_TERRITORIES[i];
      findClearGroundSpot(def.markerX, def.markerZ, def.isHideout ? 2.6 : 1.6, colliders, resolved, true);
      const mx = Number(resolved.x.toFixed(1));
      const mz = Number(resolved.z.toFixed(1));
      const gy = groundHeightAt(mx, mz);

      const group = new THREE.Group();
      group.position.set(mx, gy, mz);

      // Composite Flagpole Stand (8 parts)
      const plinth = new THREE.Mesh(plinthBaseGeo, concreteMat);
      plinth.position.y = 0.12;
      plinth.receiveShadow = true;

      const plinthTrim = new THREE.Mesh(plinthTrimGeo, this.paintMats[def.initialOwner]);
      plinthTrim.position.y = 0.29;

      const collar = new THREE.Mesh(collarGeo, poleMat);
      collar.position.y = 0.44;

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 2.95;
      pole.castShadow = true;

      const finial = new THREE.Mesh(finialGeo, goldMat);
      finial.position.y = 5.62;

      const crossArm = new THREE.Mesh(crossArmGeo, poleMat);
      crossArm.position.set(0, 3.85, 0);

      const bannerMesh = new THREE.Mesh(bannerGeo, this.flagMats[def.initialOwner]);
      bannerMesh.position.set(0, 3.04, 0.08);

      const flagPivot = new THREE.Group();
      flagPivot.position.set(0, 4.92, 0);
      const flagMesh = new THREE.Mesh(flagGeo, this.flagMats[def.initialOwner]);
      flagPivot.add(flagMesh);

      // Ground Turf Marker Ring
      const outerRing = new THREE.Mesh(outerRingGeo, this.ringMats[def.initialOwner]);
      outerRing.position.y = 0.04;
      const innerDisc = new THREE.Mesh(innerDiscGeo, this.discMats[def.initialOwner]);
      innerDisc.position.y = 0.035;

      group.add(plinth, plinthTrim, collar, pole, finial, crossArm, bannerMesh, flagPivot, outerRing, innerDisc);

      let canopyMesh: THREE.Mesh | undefined;
      if (def.isHideout) {
        // Check a clear offset right behind the flagpole for the hideout canopy
        const shed = new THREE.Group();
        shed.position.set(0, 0, -2.55);
        for (const sx of [-1.95, 1.95]) {
          for (const sz of [-0.95, 0.95]) {
            const p = new THREE.Mesh(postGeo, darkSteelMat);
            p.position.set(sx, 1.5, sz);
            p.castShadow = true;
            shed.add(p);
          }
        }
        canopyMesh = new THREE.Mesh(canopyGeo, this.paintMats[def.initialOwner]);
        canopyMesh.position.set(0, 3.02, 0);
        canopyMesh.rotation.x = 0.06;
        canopyMesh.castShadow = true;

        const frontBeam = new THREE.Mesh(beamGeo, darkSteelMat);
        frontBeam.position.set(0, 2.86, 1.08);

        const crate1 = new THREE.Mesh(crateGeo, woodMat);
        crate1.position.set(-1.35, 0.36, -0.35);
        crate1.rotation.y = 0.22;
        const barrel = new THREE.Mesh(barrelGeo, this.paintMats[def.initialOwner]);
        barrel.position.set(1.42, 0.44, -0.3);

        const benchSeat = new THREE.Mesh(benchSeatGeo, woodMat);
        benchSeat.position.set(0, 0.46, 0.05);
        const legL = new THREE.Mesh(benchLegGeo, darkSteelMat);
        legL.position.set(-0.66, 0.21, 0.05);
        const legR = new THREE.Mesh(benchLegGeo, darkSteelMat);
        legR.position.set(0.66, 0.21, 0.05);

        shed.add(canopyMesh, frontBeam, crate1, barrel, benchSeat, legL, legR);
        group.add(shed);
      }

      this.root.add(group);

      const interactable: InteractableTarget = {
        id: `turf_${def.id}`,
        type: 'turf_challenge',
        labelBn: `${def.nameBn} (দখল চ্যালেঞ্জ)`,
        labelEn: `Challenge ${def.nameEn}`,
        promptText: `[E] ${def.nameBn} দখলের চ্যালেঞ্জ শুরু করুন`,
        position: new THREE.Vector3(mx, gy, mz),
        radius: 4.2,
        territoryId: def.id,
      };

      const node: TerritoryVisualNode = {
        id: def.id,
        markerX: mx,
        markerZ: mz,
        baseY: gy,
        isHideout: def.isHideout,
        owner: def.initialOwner,
        contested: false,
        flagPivot,
        flagMesh,
        bannerMesh,
        outerRing,
        innerDisc,
        plinthTrim,
        canopyMesh,
        interactable,
      };
      this.nodes.set(def.id, node);
      this.nodeList.push(node);
    }

    this.scene.add(this.root);
  }

  public getMarkerPosition(territoryId: string): { x: number; z: number } | null {
    const n = this.nodes.get(territoryId);
    return n ? { x: n.markerX, z: n.markerZ } : null;
  }

  public sync(
    owners: Record<string, CityGangId>,
    activeTurfId: string | null,
    rivalryUnlocked: boolean,
    elapsed: number,
  ): void {
    // Only Mission 1 and Mission 2 remain active; hide turf challenge beacons & rings
    this.root.visible = false;
    void owners;
    void activeTurfId;
    void rivalryUnlocked;
    void elapsed;
  }

  public getInteractables(
    owners: Record<string, CityGangId>,
    rivalryUnlocked: boolean,
    activeTurfId: string | null,
  ): InteractableTarget[] {
    this.reusableInteractables.length = 0;
    void owners;
    void rivalryUnlocked;
    void activeTurfId;
    return this.reusableInteractables;
    for (let i = 0; i < this.nodeList.length; i++) {
      const node = this.nodeList[i];
      const owner = owners[node.id] ?? node.owner;
      if (owner !== 'green') {
        this.reusableInteractables.push(node.interactable);
      }
    }
    return this.reusableInteractables;
  }

  public dispose(): void {
    this.scene.remove(this.root);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    for (let i = 0; i < this.textures.length; i++) this.textures[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
    this.nodeList.length = 0;
    this.nodes.clear();
  }
}

export interface GangControllerHost {
  showToast: (msg: string) => void;
  showDialogue: (speaker: string, bn: string, en: string, duration?: number) => void;
  awardReward: (taka: number, xp: number, rep: number) => void;
  playUnlockChime: () => void;
  playRecruitChime: () => void;
  setWaypoint: (wp: WaypointTarget | null, silent?: boolean) => void;
  spawnTurfWave: (
    faction: CityGangId,
    centerX: number,
    centerZ: number,
    count: number,
    includeLeader: boolean,
  ) => number;
  clearTurfWave: () => void;
  getAliveTurfCount: () => number;
  spawnStreetEncounter: (
    faction: CityGangId,
    playerX: number,
    playerZ: number,
    playerYaw: number,
    aggressive: boolean,
  ) => boolean;
  onOwnershipChanged: (territoryId: string, newOwner: CityGangId, markerX: number, markerZ: number) => void;
  getRecruitedCount: () => number;
  getMarkerPosition: (territoryId: string) => { x: number; z: number } | null;
}

interface ActiveTurfInternal {
  def: GangTerritoryDef;
  markerX: number;
  markerZ: number;
  defenderFaction: CityGangId;
  wave: number;
  totalWaves: number;
  leavingZoneSec: number;
  waveDelayTimer: number;
}

export const BLOCK_GREET_NPC_IDS = new Set([
  'tea_mama',
  'tea_guest_1',
  'tea_guest_2',
  'arif_uncle',
  'cit_1',
  'gang_green_leader',
  'gang_green_m1',
  'gang_green_m2',
  'gang_green_m3',
]);

export class GangRivalryController {
  private owners: Record<string, CityGangId> = {};
  private completedStoryIds = new Set<string>();
  private activeTurf: ActiveTurfInternal | null = null;
  private scoutHoldTimer = 0;
  private encounterCooldown = 42;
  private lastTerritoryId: string | null = null;

  constructor(private host: GangControllerHost) {
    this.reset(true);
  }

  public getOwners(): Record<string, CityGangId> {
    return this.owners;
  }

  public isRivalryUnlocked(): boolean {
    return this.completedStoryIds.size >= STORY_MISSIONS.length;
  }

  public isTurfChallengeActive(): boolean {
    return this.activeTurf !== null;
  }

  public getActiveTurfId(): string | null {
    return this.activeTurf ? this.activeTurf.def.id : null;
  }

  public getTerritoryAt(x: number, z: number): { def: GangTerritoryDef; owner: CityGangId } | null {
    for (let i = 0; i < INITIAL_TERRITORIES.length; i++) {
      const def = INITIAL_TERRITORIES[i];
      const dx = x - def.x;
      const dz = z - def.z;
      if (dx * dx + dz * dz <= def.radius * def.radius) {
        return { def, owner: this.owners[def.id] ?? def.initialOwner };
      }
    }
    return null;
  }

  public reset(silent = false): void {
    this.owners = {};
    for (const def of INITIAL_TERRITORIES) {
      this.owners[def.id] = def.initialOwner;
    }
    this.completedStoryIds.clear();
    if (this.activeTurf) {
      this.activeTurf = null;
      if (!silent) this.host.clearTurfWave();
    }
    this.scoutHoldTimer = 0;
    this.encounterCooldown = 42;
    this.lastTerritoryId = null;
  }

  public serialize(): SavedGangSystemState {
    return {
      territoryOwners: { ...this.owners },
      completedStoryIds: Array.from(this.completedStoryIds),
      rivalryUnlocked: this.isRivalryUnlocked(),
    };
  }

  public deserialize(saved?: SavedGangSystemState): void {
    this.reset(true);
    if (!saved) return;
    if (saved.territoryOwners) {
      for (const def of INITIAL_TERRITORIES) {
        const val = saved.territoryOwners[def.id];
        if (val === 'green' || val === 'red' || val === 'yellow') {
          this.owners[def.id] = val;
        }
      }
    }
    if (Array.isArray(saved.completedStoryIds)) {
      for (const id of saved.completedStoryIds) {
        if (STORY_MISSIONS.some((m) => m.id === id)) {
          this.completedStoryIds.add(id);
        }
      }
    }
  }

  public getActiveStoryMission(): StoryMissionDef | null {
    for (let i = 0; i < STORY_MISSIONS.length; i++) {
      const m = STORY_MISSIONS[i];
      if (!this.completedStoryIds.has(m.id)) return m;
    }
    return null;
  }

  public trackActiveStoryMission(): void {
    const active = this.getActiveStoryMission();
    if (!active) {
      this.host.showToast('সব ৫টি স্টোরি মিশন সম্পন্ন! এখন যেকোনো প্রতিদ্বন্দ্বী এলাকা চ্যালেঞ্জ করুন।');
      return;
    }
    const homeMarker = active.id === 'story_05_rally' ? this.host.getMarkerPosition('green_home') : null;
    this.host.setWaypoint({
      x: homeMarker ? homeMarker.x : active.targetX,
      z: homeMarker ? homeMarker.z : active.targetZ,
      labelBn: `মিশন ${active.index}: ${active.titleBn}`,
      labelEn: `Mission ${active.index}: ${active.titleEn}`,
    });
  }

  private completeStoryMission(def: StoryMissionDef): void {
    if (this.completedStoryIds.has(def.id)) return;
    this.completedStoryIds.add(def.id);
    this.scoutHoldTimer = 0;
    this.host.awardReward(def.rewardTaka, def.rewardXp, def.rewardRep);
    this.host.showDialogue(def.completeSpeaker, def.completeLineBn, def.completeLineEn, 6.2);

    if (this.isRivalryUnlocked()) {
      this.host.playUnlockChime();
      this.host.showToast(
        `মিশন ${def.index}/5 সম্পন্ন! গ্যাং টেরিটরি ও প্রতিদ্বন্দ্বিতা আনলকড! (+৳${def.rewardTaka})`,
      );
      this.host.setWaypoint(null, true);
    } else {
      this.host.playRecruitChime();
      this.host.showToast(`মিশন ${def.index}/5 সম্পন্ন: ${def.titleBn} (+৳${def.rewardTaka})`);
    }
  }

  public markStoryMissionCompleted(id: string): void {
    if (STORY_MISSIONS.some((m) => m.id === id)) {
      this.completedStoryIds.add(id);
    }
  }

  public onTalkedToNpc(rawTargetId: string): void {
    const npcId = rawTargetId.startsWith('npc_') ? rawTargetId.slice(4) : rawTargetId;
    const active = this.getActiveStoryMission();
    if (!active) return;
    if (active.id === 'story_02_word' && (npcId === 'tea_mama' || npcId === 'arif_uncle' || npcId === 'fuchka_mama')) {
      this.completeStoryMission(active);
    }
  }

  public onVisitedShopOrFood(): void {
    const active = this.getActiveStoryMission();
    if (active && active.id === 'story_02_word') {
      this.completeStoryMission(active);
    }
  }

  public onRecruitedMember(): void {
    const active = this.getActiveStoryMission();
    if (active && active.id === 'story_05_rally') {
      this.host.showToast('সদস্য যুক্ত হয়েছে! এবার সবুজ পতাকার (হোম ব্লক) কাছে ফিরে যান।');
    }
  }

  public startTurfChallenge(territoryId: string, playerX: number, playerZ: number): boolean {
    void territoryId;
    void playerX;
    void playerZ;
    return false;
  }

  private _disabledStartTurfChallenge(territoryId: string, playerX: number, playerZ: number): boolean {
    if (!this.isRivalryUnlocked()) {
      const done = this.completedStoryIds.size;
      this.host.showToast(
        `গ্যাং প্রতিদ্বন্দ্বিতা আনলক করতে আরও ${STORY_MISSIONS.length - done}টি স্টোরি মিশন সম্পন্ন করুন (${done}/${STORY_MISSIONS.length})`,
      );
      return false;
    }
    if (this.activeTurf) {
      this.host.showToast('ইতিমধ্যে একটি এলাকা দখলের চ্যালেঞ্জ চলছে!');
      return false;
    }
    const def = INITIAL_TERRITORIES.find((t) => t.id === territoryId);
    if (!def) return false;
    const owner = this.owners[def.id] ?? def.initialOwner;
    if (owner === 'green') {
      this.host.showToast(`${def.nameBn} ইতিমধ্যে গ্রিন স্কোয়াডের দখলে আছে!`);
      return false;
    }

    const marker = this.host.getMarkerPosition(def.id) ?? { x: def.markerX, z: def.markerZ };
    const dist = Math.hypot(playerX - marker.x, playerZ - marker.z);
    if (dist > def.radius + 14) {
      this.host.setWaypoint({
        x: marker.x,
        z: marker.z,
        labelBn: `${def.nameBn} চ্যালেঞ্জ`,
        labelEn: `Challenge ${def.nameEn}`,
      });
      this.host.showToast(`চ্যালেঞ্জ শুরু করতে আগে ${def.nameBn}-এর পতাকার কাছে যান!`);
      return false;
    }

    this.activeTurf = {
      def,
      markerX: marker.x,
      markerZ: marker.z,
      defenderFaction: owner,
      wave: 1,
      totalWaves: 2,
      leavingZoneSec: 0,
      waveDelayTimer: 0,
    };
    const spawned = this.host.spawnTurfWave(owner, marker.x, marker.z, def.waves[0], false);
    if (spawned <= 0) {
      this.activeTurf = null;
      return false;
    }
    const fInfo = GANG_FACTION_MAP[owner];
    this.host.playRecruitChime();
    this.host.showToast(`টার্ফ চ্যালেঞ্জ শুরু: ${def.nameBn} (ওয়েভ ১/২)`);
    this.host.showDialogue(
      `${fInfo.nameBn} গার্ড`,
      `${PLAYER_NAME}! ${def.nameBn} এত সহজে ছাড়বো না—মুখোমুখি হও!`,
      `${PLAYER_NAME}! ${def.nameEn} won't go down easy — step up!`,
      4.5,
    );
    return true;
  }

  public cancelTurfChallenge(reasonBn?: string): void {
    if (!this.activeTurf) return;
    this.activeTurf = null;
    this.host.clearTurfWave();
    if (reasonBn) {
      this.host.showToast(reasonBn);
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerYaw: number,
    ctx: {
      isPlaying: boolean;
      playerDead: boolean;
      inActivity: boolean;
      inStreetFood: boolean;
      wantedStars: number;
    },
  ): void {
    // Extra missions, turf challenges, and zone notifications disabled — only Mission 1 & Mission 2 remain
    void dt;
    void playerX;
    void playerZ;
    void playerYaw;
    void ctx;
  }

  public getCounts(): Record<CityGangId, number> {
    const counts: Record<CityGangId, number> = { green: 0, red: 0, yellow: 0 };
    for (let i = 0; i < INITIAL_TERRITORIES.length; i++) {
      const id = INITIAL_TERRITORIES[i].id;
      const owner = this.owners[id] ?? INITIAL_TERRITORIES[i].initialOwner;
      counts[owner] += 1;
    }
    return counts;
  }

  public getHudState(playerX: number, playerZ: number, blips: GangRadarBlip[]): GangSystemHudState {
    const activeStory = this.getActiveStoryMission();
    const recruitedCount = this.host.getRecruitedCount();
    const storyMissions: GangStoryMissionHud[] = STORY_MISSIONS.map((m) => {
      let objectiveBn = m.objectiveBn;
      let objectiveEn = m.objectiveEn;
      if (m.id === 'story_05_rally' && !this.completedStoryIds.has(m.id) && recruitedCount >= 1) {
        objectiveBn = 'হোম ব্লকের সবুজ পতাকার কাছে ফিরে যান';
        objectiveEn = 'Return to the Green flag at your home block';
      }
      return {
        id: m.id,
        index: m.index,
        titleBn: m.titleBn,
        titleEn: m.titleEn,
        objectiveBn,
        objectiveEn,
        targetX: m.targetX,
        targetZ: m.targetZ,
        rewardTaka: m.rewardTaka,
        completed: this.completedStoryIds.has(m.id),
        active: activeStory?.id === m.id,
      };
    });

    const territories: GangTerritoryHudInfo[] = INITIAL_TERRITORIES.map((def) => {
      const marker = this.host.getMarkerPosition(def.id);
      return {
        id: def.id,
        nameBn: def.nameBn,
        nameEn: def.nameEn,
        initialOwner: def.initialOwner,
        owner: this.owners[def.id] ?? def.initialOwner,
        x: def.x,
        z: def.z,
        markerX: marker ? marker.x : def.markerX,
        markerZ: marker ? marker.z : def.markerZ,
        radius: def.radius,
        isHideout: def.isHideout,
        rewardTaka: def.rewardTaka,
        rewardRep: def.rewardRep,
        contested: this.activeTurf?.def.id === def.id,
      };
    });

    const current = this.getTerritoryAt(playerX, playerZ);
    const activeTurfEvent: ActiveTurfEventHud | null = this.activeTurf
      ? {
          territoryId: this.activeTurf.def.id,
          territoryNameBn: this.activeTurf.def.nameBn,
          territoryNameEn: this.activeTurf.def.nameEn,
          defenderFaction: this.activeTurf.defenderFaction,
          wave: this.activeTurf.wave,
          totalWaves: this.activeTurf.totalWaves,
          remainingRivals: this.host.getAliveTurfCount(),
          leavingZoneSec:
            this.activeTurf.leavingZoneSec > 0
              ? Math.max(0, Math.ceil(12 - this.activeTurf.leavingZoneSec))
              : 0,
        }
      : null;

    return {
      rivalryUnlocked: false,
      completedStoryCount: this.completedStoryIds.has('story_01_block') ? 1 : 0,
      totalStoryCount: 1,
      activeStoryMission: null,
      storyMissions: storyMissions.slice(0, 1),
      territories: [],
      counts: this.getCounts(),
      currentTerritoryId: null,
      currentTerritoryNameBn: null,
      currentTerritoryNameEn: null,
      currentTerritoryOwner: null,
      activeTurfEvent: null,
      blips: [],
    };
  }
}

export function createInitialGangSystemHud(): GangSystemHudState {
  return {
    rivalryUnlocked: false,
    completedStoryCount: 0,
    totalStoryCount: STORY_MISSIONS.length,
    activeStoryMission: {
      id: STORY_MISSIONS[0].id,
      index: STORY_MISSIONS[0].index,
      titleBn: STORY_MISSIONS[0].titleBn,
      titleEn: STORY_MISSIONS[0].titleEn,
      objectiveBn: STORY_MISSIONS[0].objectiveBn,
      objectiveEn: STORY_MISSIONS[0].objectiveEn,
      targetX: STORY_MISSIONS[0].targetX,
      targetZ: STORY_MISSIONS[0].targetZ,
      rewardTaka: STORY_MISSIONS[0].rewardTaka,
      completed: false,
      active: true,
    },
    storyMissions: STORY_MISSIONS.map((m, idx) => ({
      id: m.id,
      index: m.index,
      titleBn: m.titleBn,
      titleEn: m.titleEn,
      objectiveBn: m.objectiveBn,
      objectiveEn: m.objectiveEn,
      targetX: m.targetX,
      targetZ: m.targetZ,
      rewardTaka: m.rewardTaka,
      completed: false,
      active: idx === 0,
    })),
    territories: INITIAL_TERRITORIES.map((def) => ({
      id: def.id,
      nameBn: def.nameBn,
      nameEn: def.nameEn,
      initialOwner: def.initialOwner,
      owner: def.initialOwner,
      x: def.x,
      z: def.z,
      markerX: def.markerX,
      markerZ: def.markerZ,
      radius: def.radius,
      isHideout: def.isHideout,
      rewardTaka: def.rewardTaka,
      rewardRep: def.rewardRep,
      contested: false,
    })),
    counts: { green: 1, red: 3, yellow: 3 },
    currentTerritoryId: 'green_home',
    currentTerritoryNameBn: INITIAL_TERRITORIES[0].nameBn,
    currentTerritoryNameEn: INITIAL_TERRITORIES[0].nameEn,
    currentTerritoryOwner: 'green',
    activeTurfEvent: null,
    blips: [],
  };
}
