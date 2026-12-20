import * as THREE from 'three';
import { DhakaAudioEngine } from './audio';
import { MaterialLibrary } from './materials';
import { mergeStaticGroupMeshes } from './meshOptimizer';
import {
  animateCharacterRig,
  CharacterRig,
  createCharacterModel,
  setPlayerHeldFood,
} from './models';
import {
  BoxCollider,
  InteractableTarget,
  LandmarkMarker,
  StreetFoodHudState,
  StreetFoodItem,
  StreetFoodItemId,
} from './types';

export const STREET_FOOD_MENU: StreetFoodItem[] = [
  {
    id: 'fuchka',
    nameBn: 'ফুচকা প্লেট',
    nameEn: 'Fuchka Plate',
    taglineBn: 'মচমচে ফুচকা, আলু ভর্তা ও তেঁতুলের টক',
    taglineEn: 'Crispy shells with spiced potato & tamarind tok',
    price: 30,
    healthGain: 22,
    energyGain: 18,
    hungerGain: 28,
    xpGain: 15,
    durationSec: 2.0,
    kind: 'eat',
    vendorServeLineBn: 'মামা: "এই নিন গরম মচমচে ফুচকা! ঝাল-টক একদম পারফেক্ট।"',
    vendorServeLineEn: 'Vendor: "Here is your crisp Fuchka! Tangy and spiced just right."',
    enjoyLineBn: 'আহ! ফুচকার টক-ঝাল স্বাদে মন ভরে গেল!',
    enjoyLineEn: 'That tangy, crispy Fuchka hit the spot!',
  },
  {
    id: 'jilapi',
    nameBn: 'গরম জিলাপি',
    nameEn: 'Hot Jilapi',
    taglineBn: 'এলাচ সিরায় ভেজানো মুচমুচে সোনালি প্যাঁচ',
    taglineEn: 'Warm golden spirals dipped in cardamom syrup',
    price: 25,
    healthGain: 18,
    energyGain: 30,
    hungerGain: 22,
    xpGain: 15,
    durationSec: 1.9,
    kind: 'eat',
    vendorServeLineBn: 'মামা: "একদম কড়াই থেকে নামানো টাটকা রসে ভরা জিলাপি!"',
    vendorServeLineEn: 'Vendor: "Fresh out of the wok, soaked in warm syrup!"',
    enjoyLineBn: 'দারুণ মিষ্টি ও মচমচে! সাথে সাথে শক্তি ফিরে এলো।',
    enjoyLineEn: 'Sweet, crisp, and warm — instant energy boost!',
  },
  {
    id: 'cha',
    nameBn: 'গরম দুধ চা',
    nameEn: 'Hot Milk Cha',
    taglineBn: 'মাটির কাপে ঘন দুধ ও এলাচের ধোঁয়া ওঠা চা',
    taglineEn: 'Steaming sweet cardamom milk tea in a clay cup',
    price: 15,
    healthGain: 15,
    energyGain: 28,
    hungerGain: 10,
    xpGain: 12,
    durationSec: 1.85,
    kind: 'drink',
    vendorServeLineBn: 'মামা: "ধোঁয়া ওঠা কড়া মালাই চা, এক চুমুকেই ক্লান্তি দূর!"',
    vendorServeLineEn: 'Vendor: "Steaming strong milk cha — melts tiredness away!"',
    enjoyLineBn: 'উফ! গরম চায়ের চুমুকে শরীরটা একদম চাঙ্গা!',
    enjoyLineEn: 'That steaming cup of cha feels refreshing!',
  },
];

interface VendorSpotConfig {
  id: string;
  landmarkId: string;
  vendorNameBn: string;
  vendorNameEn: string;
  signBn: string;
  signEn: string;
  locationBn: string;
  locationEn: string;
  greetingBn: string;
  greetingEn: string;
  x: number;
  z: number;
  rotY: number;
  bodyHex: number;
  stripeA: string;
  stripeB: string;
  signBg: string;
  signAccent: string;
  npcVariant: number;
}

const VENDOR_SPOTS: VendorSpotConfig[] = [
  {
    id: 'street_food_sadar_plaza',
    landmarkId: 'street_food_sadar_plaza',
    vendorNameBn: 'রহিম মামার স্ট্রিট ফুড',
    vendorNameEn: "Rahim Mama's Street Food",
    signBn: 'ফুচকা · জিলাপি · চা',
    signEn: 'RAHIM MAMA · STREET FOOD',
    locationBn: 'সদর মোড় চত্বর',
    locationEn: 'Sadar Plaza',
    greetingBn: 'আসসালামু আলাইকুম, KAIRO! গরম ফুচকা, জিলাপি না চা দেবো?',
    greetingEn: 'Welcome, KAIRO! Fresh Fuchka, hot Jilapi, or steaming Cha?',
    x: 17.5,
    z: 19.8,
    rotY: -Math.PI / 2,
    bodyHex: 0x991b1b,
    stripeA: '#dc2626',
    stripeB: '#fef3c7',
    signBg: '#7f1d1d',
    signAccent: '#fde047',
    npcVariant: 1,
  },
  {
    id: 'street_food_sadar_moor',
    landmarkId: 'fuchka_cart',
    vendorNameBn: 'মামা ফুচকা, জিলাপি ও চা',
    vendorNameEn: "Mama's Fuchka, Jilapi & Cha",
    signBn: 'ফুচকা · জিলাপি · চা',
    signEn: 'MAMA STREET FOOD VAN',
    locationBn: 'সদর বাজার মোড়',
    locationEn: 'Sadar Bazaar Moor',
    greetingBn: 'আসেন আসেন! আজকের তেঁতুলের টক আর জিলাপি দারুণ হয়েছে।',
    greetingEn: 'Step right up! Today’s tamarind tok and Jilapi are extra fresh.',
    x: -14,
    z: -12,
    rotY: 0,
    bodyHex: 0x065f46,
    stripeA: '#047857',
    stripeB: '#fde68a',
    signBg: '#064e3b',
    signAccent: '#fcd34d',
    npcVariant: 0,
  },
  {
    id: 'street_food_boro_dighi',
    landmarkId: 'street_food_boro_dighi',
    vendorNameBn: 'বড় দীঘি স্ট্রিট ফুড',
    vendorNameEn: 'Boro Dighi Lakeside Cart',
    signBn: 'ফুচকা · জিলাপি · চা',
    signEn: 'BORO DIGHI SNACK CART',
    locationBn: 'বড় দীঘি পার্ক',
    locationEn: 'Boro Dighi Park',
    greetingBn: 'দীঘির বাতাসে এক কাপ চা আর ফুচকা হলে কেমন হয়?',
    greetingEn: 'How about hot Cha and Fuchka by the lakeside breeze?',
    x: 23.2,
    z: 26.8,
    rotY: Math.PI / 2,
    bodyHex: 0x7c2d12,
    stripeA: '#c2410c',
    stripeB: '#fffbeb',
    signBg: '#451a03',
    signAccent: '#fbbf24',
    npcVariant: 2,
  },
];

interface VendorInstance {
  config: VendorSpotConfig;
  root: THREE.Group;
  vendorRig: CharacterRig;
  markerRing: THREE.Mesh;
  markerRingMat: THREE.MeshBasicMaterial;
  frontX: number;
  frontZ: number;
  rightX: number;
  rightZ: number;
  standX: number;
  standZ: number;
  customerYaw: number;
  vendorYaw: number;
  kettleWorld: THREE.Vector3;
  kadhaiWorld: THREE.Vector3;
  groundY: number;
}

export interface StreetFoodHost {
  scene: THREE.Scene;
  mats: MaterialLibrary;
  audio: DhakaAudioEngine;
  playerRig: CharacterRig;
  colliders: BoxCollider[];
  groundHeightAt: (x: number, z: number) => number;
  forceExitVehicle: () => void;
  setPlayerPose: (x: number, z: number, yaw: number) => void;
  setWeaponHidden: (hidden: boolean) => void;
  getTaka: () => number;
  spendTaka: (amount: number) => boolean;
  restoreVitals: (health: number, energy: number, hunger: number) => {
    healthAdded: number;
    energyAdded: number;
    hungerAdded: number;
  };
  awardReward: (taka: number, xp: number) => void;
  onUnlockAchievement: (id: string) => void;
  onMarkCompleted: (activityId: string) => void;
  showToast: (msg: string) => void;
  onHudDirty: () => void;
}

const STEAM_COUNT = 32;
const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();

function createSignTexture(
  bg: string,
  accent: string,
  titleBn: string,
  subtitleEn: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = 'bold 46px "Noto Sans Bengali", system-ui, sans-serif';
    ctx.fillText(titleBn, canvas.width / 2, 56);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(subtitleEn, canvas.width / 2, 106);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createAwningTexture(stripeA: string, stripeB: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const stripes = 8;
    const sw = canvas.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
      ctx.fillRect(i * sw, 0, sw, canvas.height);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, canvas.height - 18, canvas.width, 18);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSteamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 250, 240, 0.85)');
    grad.addColorStop(0.5, 'rgba(245, 240, 232, 0.35)');
    grad.addColorStop(1, 'rgba(245, 240, 232, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createJilapiSpiralGeometry(outerRadius: number, tubeRadius: number): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 2.6;
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    const r = outerRadius * (0.14 + t * 0.86);
    const y = Math.sin(t * Math.PI) * 0.008;
    pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 30, tubeRadius, 6, false);
}

export class StreetFoodVendorController {
  private host: StreetFoodHost;
  private vendors: VendorInstance[] = [];
  private interactables: InteractableTarget[] = [];
  private landmarks: LandmarkMarker[] = [];

  private ownedGeometries: THREE.BufferGeometry[] = [];
  private ownedMaterials: THREE.Material[] = [];
  private ownedTextures: THREE.Texture[] = [];

  private steamPoints: THREE.Points;
  private steamPositions: Float32Array;
  private steamSeeds: Float32Array;

  private activeVendor: VendorInstance | null = null;
  private sampledIds = new Set<StreetFoodItemId>();
  private eatingItem: StreetFoodItem | null = null;
  private eatingElapsed = 0;
  private sfxPlayedCount = 0;
  private hudSyncTimer = 0;
  private lastFeedback: StreetFoodHudState['lastFeedback'] = null;

  constructor(host: StreetFoodHost) {
    this.host = host;
    this.buildVendors();

    // Pre-allocated lightweight steam particle pool for the nearest active vendor cart
    this.steamPositions = new Float32Array(STEAM_COUNT * 3);
    this.steamSeeds = new Float32Array(STEAM_COUNT * 3);
    for (let i = 0; i < STEAM_COUNT; i++) {
      this.steamSeeds[i * 3 + 0] = Math.random(); // phase
      this.steamSeeds[i * 3 + 1] = 0.45 + Math.random() * 0.45; // speed
      this.steamSeeds[i * 3 + 2] = i % 2; // 0 = kettle, 1 = kadhai
    }
    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute('position', new THREE.BufferAttribute(this.steamPositions, 3));
    const steamTex = createSteamTexture();
    const steamMat = new THREE.PointsMaterial({
      map: steamTex,
      color: 0xfef7ec,
      size: 0.34,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.ownedGeometries.push(steamGeo);
    this.ownedTextures.push(steamTex);
    this.ownedMaterials.push(steamMat);

    this.steamPoints = new THREE.Points(steamGeo, steamMat);
    this.steamPoints.frustumCulled = false;
    this.steamPoints.visible = false;
    this.host.scene.add(this.steamPoints);
  }

  private buildVendors(): void {
    const { mats, scene, colliders, groundHeightAt } = this.host;

    // Shared street-food PBR materials (varied roughness/metalness between adjacent parts)
    const counterWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78, metalness: 0.04 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.28, metalness: 0.84 });
    const ironKadhaiMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.56, metalness: 0.62 });
    const burnerGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.25,
      roughness: 0.35,
    });
    const oilMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.14, metalness: 0.05 });
    const fuchkaMat = new THREE.MeshStandardMaterial({ color: 0xd98a2b, roughness: 0.68, metalness: 0.0 });
    const tokPotMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.86, metalness: 0.02 });
    const tokLiquidMat = new THREE.MeshStandardMaterial({ color: 0x3b1706, roughness: 0.12, metalness: 0.04 });
    const garnishMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 });
    const jilapiMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x9a3412,
      emissiveIntensity: 0.2,
      roughness: 0.16,
      metalness: 0.05,
    });
    const clayCupMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.84, metalness: 0.02 });
    const milkTeaMat = new THREE.MeshStandardMaterial({ color: 0xc27c3e, roughness: 0.14 });
    const paperPlateMat = new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.88 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const trimGoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.36, metalness: 0.45 });

    this.ownedMaterials.push(
      counterWoodMat,
      steelMat,
      ironKadhaiMat,
      burnerGlowMat,
      oilMat,
      fuchkaMat,
      tokPotMat,
      tokLiquidMat,
      garnishMat,
      jilapiMat,
      clayCupMat,
      milkTeaMat,
      paperPlateMat,
      glassMat,
      trimGoldMat,
    );

    // Lathe profiles for authentic vessels
    const potPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.11, 0.01),
      new THREE.Vector2(0.175, 0.09),
      new THREE.Vector2(0.18, 0.19),
      new THREE.Vector2(0.135, 0.26),
      new THREE.Vector2(0.155, 0.29),
    ];
    const kadhaiPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.16, 0.02),
      new THREE.Vector2(0.28, 0.1),
      new THREE.Vector2(0.32, 0.18),
      new THREE.Vector2(0.30, 0.18),
      new THREE.Vector2(0.25, 0.11),
      new THREE.Vector2(0.14, 0.04),
      new THREE.Vector2(0.0, 0.03),
    ];
    const kettlePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.145, 0.0),
      new THREE.Vector2(0.17, 0.08),
      new THREE.Vector2(0.16, 0.19),
      new THREE.Vector2(0.11, 0.26),
      new THREE.Vector2(0.12, 0.28),
      new THREE.Vector2(0.0, 0.29),
    ];

    for (const cfg of VENDOR_SPOTS) {
      const groundY = groundHeightAt(cfg.x, cfg.z);
      const root = new THREE.Group();
      root.position.set(cfg.x, groundY, cfg.z);
      root.rotation.y = cfg.rotY;
      scene.add(root);

      const staticGroup = new THREE.Group();
      root.add(staticGroup);

      // Contact shadow
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.3), mats.contactShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.015;
      root.add(shadow);
      this.ownedGeometries.push(shadow.geometry);

      // Per-vendor painted cabinet & textures
      const bodyMat = new THREE.MeshStandardMaterial({
        color: cfg.bodyHex,
        roughness: 0.62,
        metalness: 0.08,
      });
      const awningTex = createAwningTexture(cfg.stripeA, cfg.stripeB);
      const awningMat = new THREE.MeshStandardMaterial({
        map: awningTex,
        roughness: 0.9,
        metalness: 0.0,
        side: THREE.DoubleSide,
      });
      const signTex = createSignTexture(cfg.signBg, cfg.signAccent, cfg.signBn, cfg.signEn);
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        roughness: 0.42,
        metalness: 0.05,
      });
      this.ownedMaterials.push(bodyMat, awningMat, signMat);
      this.ownedTextures.push(awningTex, signTex);

      // Steel undercarriage & axles
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.08, 1.38), mats.ironMetal);
      chassis.position.y = 0.36;
      staticGroup.add(chassis);
      for (const ax of [-1.06, 1.06]) {
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.62, 8), mats.ironMetal);
        axle.rotation.x = Math.PI / 2;
        axle.position.set(ax, 0.355, 0);
        staticGroup.add(axle);
      }

      // 4 spoked bicycle/van cart wheels resting cleanly on y = 0 (radius 0.31 + tube 0.045 = 0.355)
      for (const wx of [-1.06, 1.06]) {
        for (const wz of [-0.74, 0.74]) {
          const tire = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 8, 18), mats.rubberTire);
          tire.position.set(wx, 0.355, wz);
          tire.castShadow = true;
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.018, 6, 16), steelMat);
          rim.position.set(wx, 0.355, wz);
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.09, 8), steelMat);
          hub.rotation.x = Math.PI / 2;
          hub.position.set(wx, 0.355, wz);
          staticGroup.add(tire, rim, hub);
          for (let sp = 0; sp < 4; sp++) {
            const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.54, 4), steelMat);
            spoke.rotation.z = (sp * Math.PI) / 4;
            spoke.position.set(wx, 0.355, wz);
            staticGroup.add(spoke);
          }
        }
      }

      // Painted wooden lower cabinet + brass/gold trim bands + lower storage shelf detail
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.82, 1.24), bodyMat);
      cabinet.position.y = 0.81;
      cabinet.castShadow = true;
      cabinet.receiveShadow = true;
      staticGroup.add(cabinet);

      const trimTop = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.05, 1.3), trimGoldMat);
      trimTop.position.y = 1.19;
      const trimBot = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.05, 1.3), trimGoldMat);
      trimBot.position.y = 0.43;
      staticGroup.add(trimTop, trimBot);

      // Matte wood countertop + brushed steel serving lip
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.075, 1.42), counterWoodMat);
      counter.position.y = 1.255;
      counter.castShadow = true;
      counter.receiveShadow = true;
      staticGroup.add(counter);

      const frontLip = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.085, 0.06), steelMat);
      frontLip.position.set(0, 1.26, 0.72);
      staticGroup.add(frontLip);

      // Chrome side push handle
      for (const hz of [-0.46, 0.46]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 6), steelMat);
        arm.rotation.z = Math.PI / 2;
        arm.position.set(-1.62, 1.12, hz);
        staticGroup.add(arm);
      }
      const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.02, 8), steelMat);
      handleBar.rotation.x = Math.PI / 2;
      handleBar.position.set(-1.8, 1.12, 0);
      staticGroup.add(handleBar);

      // --- LEFT STATION (x ≈ -0.82): FUCHKA PYRAMID + TAMARIND TOK POT ---
      const counterTopY = 1.295;
      // Stainless frame rails for glass showcase (glass panels kept unmerged)
      const caseW = 1.02;
      const caseH = 0.56;
      const caseD = 0.88;
      const caseX = -0.82;
      const caseZ = 0.04;
      for (const cx of [-caseW / 2, caseW / 2]) {
        for (const cz of [-caseD / 2, caseD / 2]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.028, caseH, 0.028), steelMat);
          post.position.set(caseX + cx, counterTopY + caseH / 2, caseZ + cz);
          staticGroup.add(post);
        }
      }
      const topRailF = new THREE.Mesh(new THREE.BoxGeometry(caseW + 0.03, 0.028, 0.028), steelMat);
      topRailF.position.set(caseX, counterTopY + caseH, caseZ + caseD / 2);
      const topRailB = topRailF.clone();
      topRailB.position.z = caseZ - caseD / 2;
      const topRailL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, caseD), steelMat);
      topRailL.position.set(caseX - caseW / 2, counterTopY + caseH, caseZ);
      const topRailR = topRailL.clone();
      topRailR.position.x = caseX + caseW / 2;
      staticGroup.add(topRailF, topRailB, topRailL, topRailR);

      // Clear glass panes (separate from merged opaque batch)
      const glassFront = new THREE.Mesh(new THREE.PlaneGeometry(caseW, caseH), glassMat);
      glassFront.position.set(caseX, counterTopY + caseH / 2, caseZ + caseD / 2);
      const glassLeft = new THREE.Mesh(new THREE.PlaneGeometry(caseD, caseH), glassMat);
      glassLeft.rotation.y = -Math.PI / 2;
      glassLeft.position.set(caseX - caseW / 2, counterTopY + caseH / 2, caseZ);
      const glassRight = new THREE.Mesh(new THREE.PlaneGeometry(caseD, caseH), glassMat);
      glassRight.rotation.y = Math.PI / 2;
      glassRight.position.set(caseX + caseW / 2, counterTopY + caseH / 2, caseZ);
      const glassTop = new THREE.Mesh(new THREE.PlaneGeometry(caseW, caseD), glassMat);
      glassTop.rotation.x = -Math.PI / 2;
      glassTop.position.set(caseX, counterTopY + caseH, caseZ);
      root.add(glassFront, glassLeft, glassRight, glassTop);
      this.ownedGeometries.push(glassFront.geometry, glassLeft.geometry, glassRight.geometry, glassTop.geometry);

      // Fuchka stainless bowl + dome of golden crispy puris
      const fuchkaBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.19, 0.09, 14), steelMat);
      fuchkaBowl.position.set(caseX - 0.14, counterTopY + 0.045, caseZ + 0.02);
      staticGroup.add(fuchkaBowl);

      const layers: { r: number; y: number; count: number }[] = [
        { r: 0.17, y: 0.11, count: 7 },
        { r: 0.105, y: 0.195, count: 5 },
        { r: 0.042, y: 0.275, count: 3 },
      ];
      for (const layer of layers) {
        for (let i = 0; i < layer.count; i++) {
          const a = (i / layer.count) * Math.PI * 2 + layer.y * 5;
          const puri = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 7), fuchkaMat);
          puri.position.set(
            caseX - 0.14 + Math.cos(a) * layer.r,
            counterTopY + layer.y,
            caseZ + 0.02 + Math.sin(a) * layer.r,
          );
          staticGroup.add(puri);
        }
      }
      const topPuri = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 7), fuchkaMat);
      topPuri.position.set(caseX - 0.14, counterTopY + 0.34, caseZ + 0.02);
      staticGroup.add(topPuri);

      // Terracotta tamarind tok pot (LatheGeometry) + ladle
      const tokPot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 14), tokPotMat);
      tokPot.position.set(caseX + 0.27, counterTopY, caseZ + 0.1);
      const tokLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.014, 12), tokLiquidMat);
      tokLiquid.position.set(caseX + 0.27, counterTopY + 0.26, caseZ + 0.1);
      const ladle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6), steelMat);
      ladle.position.set(caseX + 0.31, counterTopY + 0.3, caseZ + 0.08);
      ladle.rotation.z = -0.35;
      staticGroup.add(tokPot, tokLiquid, ladle);

      // Small mashed potato / coriander garnish bowl + stack of paper plates
      const garnishBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.06, 10), steelMat);
      garnishBowl.position.set(caseX + 0.26, counterTopY + 0.03, caseZ - 0.24);
      const garnishMound = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), garnishMat);
      garnishMound.position.set(caseX + 0.26, counterTopY + 0.058, caseZ - 0.24);
      const plateStack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.09, 10), paperPlateMat);
      plateStack.position.set(caseX - 0.32, counterTopY + 0.045, caseZ - 0.3);
      staticGroup.add(garnishBowl, garnishMound, plateStack);

      // --- CENTER STATION (x ≈ +0.08): HOT JILAPI KADHAI + SYRUPY SPIRAL TRAY ---
      const kadhaiX = 0.08;
      const kadhaiZ = -0.1;
      const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.07, 12), mats.ironMetal);
      burnerBase.position.set(kadhaiX, counterTopY + 0.035, kadhaiZ);
      const burnerFlame = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 6, 14), burnerGlowMat);
      burnerFlame.rotation.x = Math.PI / 2;
      burnerFlame.position.set(kadhaiX, counterTopY + 0.075, kadhaiZ);
      const kadhai = new THREE.Mesh(new THREE.LatheGeometry(kadhaiPts, 18), ironKadhaiMat);
      kadhai.position.set(kadhaiX, counterTopY + 0.07, kadhaiZ);
      const hotOil = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.016, 14), oilMat);
      hotOil.position.set(kadhaiX, counterTopY + 0.195, kadhaiZ);
      staticGroup.add(burnerBase, burnerFlame, kadhai, hotOil);

      // Two sizzling jilapis inside the kadhai
      for (const [jx, jz, jr] of [
        [-0.08, -0.02, 0.095],
        [0.09, 0.04, 0.085],
      ]) {
        const jil = new THREE.Mesh(createJilapiSpiralGeometry(jr, 0.016), jilapiMat);
        jil.position.set(kadhaiX + jx, counterTopY + 0.21, kadhaiZ + jz);
        staticGroup.add(jil);
      }

      // Stainless serving tray in front of kadhai stacked with glossy coiled Jilapis
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.34), steelMat);
      tray.position.set(0.08, counterTopY + 0.015, 0.4);
      staticGroup.add(tray);
      for (const [tx, ty, tz, tr] of [
        [-0.14, 0.045, 0.02, 0.095],
        [0.01, 0.045, -0.01, 0.095],
        [0.15, 0.045, 0.02, 0.092],
        [-0.06, 0.08, 0.01, 0.09],
        [0.08, 0.08, 0.0, 0.088],
      ]) {
        const jil = new THREE.Mesh(createJilapiSpiralGeometry(tr, 0.016), jilapiMat);
        jil.position.set(0.08 + tx, counterTopY + ty, 0.4 + tz);
        staticGroup.add(jil);
      }

      // --- RIGHT STATION (x ≈ +0.92): STEAMING CHA KETTLE + CLAY CUPS ---
      const kettleX = 0.92;
      const kettleZ = -0.08;
      const chaBurner = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.06, 12), mats.ironMetal);
      chaBurner.position.set(kettleX, counterTopY + 0.03, kettleZ);
      const chaFlame = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 12), burnerGlowMat);
      chaFlame.rotation.x = Math.PI / 2;
      chaFlame.position.set(kettleX, counterTopY + 0.065, kettleZ);
      const kettle = new THREE.Mesh(new THREE.LatheGeometry(kettlePts, 16), steelMat);
      kettle.position.set(kettleX, counterTopY + 0.065, kettleZ);
      const kettleKnob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), ironKadhaiMat);
      kettleKnob.position.set(kettleX, counterTopY + 0.37, kettleZ);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.16, 8), steelMat);
      spout.position.set(kettleX - 0.18, counterTopY + 0.21, kettleZ);
      spout.rotation.z = 0.85;
      const kHandle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, 12, Math.PI), ironKadhaiMat);
      kHandle.position.set(kettleX, counterTopY + 0.33, kettleZ);
      staticGroup.add(chaBurner, chaFlame, kettle, kettleKnob, spout, kHandle);

      // Clay tea cups lined up along the front right counter
      const cupPositions: [number, number][] = [
        [0.68, 0.38],
        [0.82, 0.42],
        [0.96, 0.37],
        [1.1, 0.42],
        [1.16, 0.22],
      ];
      for (const [cx, cz] of cupPositions) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.032, 0.085, 10), clayCupMat);
        cup.position.set(cx, counterTopY + 0.042, cz);
        const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.008, 10), milkTeaMat);
        tea.position.set(cx, counterTopY + 0.082, cz);
        staticGroup.add(cup, tea);
      }
      // Sugar & condensed milk tins
      for (const [tx, tz] of [
        [1.22, -0.22],
        [1.22, -0.02],
      ]) {
        const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 10), steelMat);
        tin.position.set(tx, counterTopY + 0.08, tz);
        staticGroup.add(tin);
      }

      // --- 4 CANOPY POLES + STRIPED AWNING + SIGNBOARDS + HANGING BULB ---
      for (const px of [-1.34, 1.34]) {
        for (const pz of [-0.58, 0.58]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 1.48, 8), mats.ironMetal);
          pole.position.set(px, counterTopY + 0.74, pz);
          pole.castShadow = true;
          staticGroup.add(pole);
        }
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.06, 1.98), awningMat);
      roof.position.set(0, counterTopY + 1.52, 0.06);
      roof.rotation.x = 0.09;
      roof.castShadow = true;
      staticGroup.add(roof);

      // Front fascia valance + side valances
      const valanceF = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.22, 0.04), awningMat);
      valanceF.position.set(0, counterTopY + 1.34, 1.03);
      const valanceB = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.18, 0.04), awningMat);
      valanceB.position.set(0, counterTopY + 1.5, -0.92);
      staticGroup.add(valanceF, valanceB);

      // Crisp Bangla + English signboards (upper header + front cabinet panel)
      const upperSign = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 0.62), signMat);
      upperSign.position.set(0, counterTopY + 1.88, 0.92);
      const upperSignBack = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 0.62), signMat);
      upperSignBack.rotation.y = Math.PI;
      upperSignBack.position.set(0, counterTopY + 1.88, 0.88);
      const signFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.66, 0.04), mats.ironMetal);
      signFrame.position.set(0, counterTopY + 1.88, 0.9);
      staticGroup.add(upperSign, upperSignBack, signFrame);

      const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 0.62), signMat);
      frontSign.position.set(0, 0.81, 0.635);
      staticGroup.add(frontSign);

      // Hanging warm tungsten bulbs under the awning
      for (const bx of [-0.72, 0.08, 0.88]) {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 4), mats.ironMetal);
        cord.position.set(bx, counterTopY + 1.38, 0.42);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.07, 10, 1, true), trimGoldMat);
        shade.position.set(bx, counterTopY + 1.27, 0.42);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mats.warmBulb);
        bulb.position.set(bx, counterTopY + 1.22, 0.42);
        staticGroup.add(cord, shade, bulb);
      }

      // Merge all static cart meshes into minimal draw calls
      const merged = mergeStaticGroupMeshes(staticGroup, { disposeSourceGeometries: true });
      for (const m of merged) {
        this.ownedGeometries.push(m.geometry);
      }

      // Register world AABB collider for the cart
      const cosR = Math.cos(cfg.rotY);
      const sinR = Math.sin(cfg.rotY);
      const hw = 1.5;
      const hd = 0.74;
      const wx = Math.abs(cosR) * hw + Math.abs(sinR) * hd;
      const wz = Math.abs(sinR) * hw + Math.abs(cosR) * hd;
      colliders.push({
        minX: cfg.x - wx,
        maxX: cfg.x + wx,
        minZ: cfg.z - wz,
        maxZ: cfg.z + wz,
        maxY: groundY + 2.2,
      });

      // World orientation vectors (local +Z is cart front)
      const frontX = sinR;
      const frontZ = cosR;
      const rightX = cosR;
      const rightZ = -sinR;

      const standX = cfg.x + frontX * 1.95;
      const standZ = cfg.z + frontZ * 1.95;
      const customerYaw = Math.atan2(-frontX, -frontZ);
      const vendorX = cfg.x - frontX * 1.28;
      const vendorZ = cfg.z - frontZ * 1.28;
      const vendorYaw = Math.atan2(frontX, frontZ);

      // Standing animated Vendor NPC behind the counter
      const vendorRig = createCharacterModel(mats, { role: 'vendor', variant: cfg.npcVariant });
      vendorRig.group.position.set(vendorX, groundHeightAt(vendorX, vendorZ), vendorZ);
      vendorRig.group.rotation.y = vendorYaw;
      scene.add(vendorRig.group);

      // Soft warm amber-gold ground interaction ring on customer stand spot
      const ringGeo = new THREE.RingGeometry(0.62, 0.84, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const markerRing = new THREE.Mesh(ringGeo, ringMat);
      markerRing.rotation.x = -Math.PI / 2;
      markerRing.position.set(standX, groundHeightAt(standX, standZ) + 0.035, standZ);
      scene.add(markerRing);
      this.ownedGeometries.push(ringGeo);
      this.ownedMaterials.push(ringMat);

      // World emitter coordinates for rising steam (Cha kettle + Jilapi kadhai)
      const kettleWorld = new THREE.Vector3(
        cfg.x + rightX * (kettleX - 0.12) + frontX * kettleZ,
        groundY + counterTopY + 0.34,
        cfg.z + rightZ * (kettleX - 0.12) + frontZ * kettleZ,
      );
      const kadhaiWorld = new THREE.Vector3(
        cfg.x + rightX * kadhaiX + frontX * kadhaiZ,
        groundY + counterTopY + 0.25,
        cfg.z + rightZ * kadhaiX + frontZ * kadhaiZ,
      );

      this.vendors.push({
        config: cfg,
        root,
        vendorRig,
        markerRing,
        markerRingMat: ringMat,
        frontX,
        frontZ,
        rightX,
        rightZ,
        standX,
        standZ,
        customerYaw,
        vendorYaw,
        kettleWorld,
        kadhaiWorld,
        groundY,
      });

      this.interactables.push({
        id: `interact_${cfg.id}`,
        type: 'street_food',
        vendorId: cfg.id,
        labelBn: cfg.vendorNameBn,
        labelEn: cfg.vendorNameEn,
        promptText: 'Eat Fuchka, Jilapi & Cha',
        position: new THREE.Vector3(standX, groundY, standZ),
        radius: 3.1,
        landmarkId: cfg.landmarkId,
      });

      this.landmarks.push({
        id: cfg.landmarkId,
        nameBn: cfg.vendorNameBn,
        nameEn: cfg.vendorNameEn,
        x: cfg.x,
        z: cfg.z,
        category: 'street_food',
      });
    }
  }

  public getInteractables(): InteractableTarget[] {
    return this.interactables;
  }

  public getLandmarks(): LandmarkMarker[] {
    return this.landmarks;
  }

  public isOpen(): boolean {
    return this.activeVendor !== null;
  }

  public getSampledIds(): StreetFoodItemId[] {
    return Array.from(this.sampledIds);
  }

  public syncSampledIds(ids?: StreetFoodItemId[]): void {
    this.sampledIds.clear();
    if (Array.isArray(ids)) {
      for (const id of ids) {
        if (id === 'fuchka' || id === 'jilapi' || id === 'cha') {
          this.sampledIds.add(id);
        }
      }
    }
  }

  public resetForNewGame(): void {
    this.close();
    this.sampledIds.clear();
    this.lastFeedback = null;
  }

  public openVendor(vendorId?: string): boolean {
    const target = vendorId
      ? this.vendors.find((v) => v.config.id === vendorId)
      : this.vendors[0];
    if (!target) return false;

    this.host.forceExitVehicle();
    this.activeVendor = target;
    this.eatingItem = null;
    this.eatingElapsed = 0;
    this.sfxPlayedCount = 0;
    this.lastFeedback = null;
    this.hudSyncTimer = 0;
    setPlayerHeldFood(this.host.playerRig, 'none');
    this.host.setWeaponHidden(false);
    this.host.setPlayerPose(target.standX, target.standZ, target.customerYaw);

    this.host.audio.playVendorBell();
    this.host.onHudDirty();
    return true;
  }

  public close(): void {
    if (!this.activeVendor && !this.eatingItem) return;
    // If closed mid-bite, finish granting the already-paid item so player never loses Taka
    if (this.eatingItem && this.activeVendor) {
      this.finishEatingItem(this.eatingItem, this.activeVendor, true);
    }
    this.activeVendor = null;
    this.eatingItem = null;
    this.eatingElapsed = 0;
    this.sfxPlayedCount = 0;
    setPlayerHeldFood(this.host.playerRig, 'none');
    this.host.setWeaponHidden(false);
    this.host.onHudDirty();
  }

  public orderItem(itemId: StreetFoodItemId): boolean {
    if (!this.activeVendor || this.eatingItem) return false;
    const item = STREET_FOOD_MENU.find((m) => m.id === itemId);
    if (!item) return false;

    if (this.host.getTaka() < item.price || !this.host.spendTaka(item.price)) {
      this.host.showToast(`পর্যাপ্ত টাকা নেই! প্রয়োজন ৳${item.price}`);
      this.host.onHudDirty();
      return false;
    }

    this.eatingItem = item;
    this.eatingElapsed = 0;
    this.sfxPlayedCount = 0;
    this.hudSyncTimer = 0;
    this.lastFeedback = null;

    this.host.setWeaponHidden(true);
    setPlayerHeldFood(this.host.playerRig, item.id);
    this.host.audio.playPurchase();
    this.host.onHudDirty();
    return true;
  }

  private finishEatingItem(item: StreetFoodItem, vendor: VendorInstance, silentClose = false): void {
    const added = this.host.restoreVitals(item.healthGain, item.energyGain, item.hungerGain);
    this.host.awardReward(0, item.xpGain);
    this.host.onMarkCompleted(vendor.config.id);

    const wasAllSampled = this.sampledIds.size >= STREET_FOOD_MENU.length;
    this.sampledIds.add(item.id);
    const comboUnlocked = !wasAllSampled && this.sampledIds.size >= STREET_FOOD_MENU.length;

    if (comboUnlocked) {
      this.host.awardReward(50, 40);
      this.host.onUnlockAchievement('street_foodie');
      this.host.audio.playLevelUp();
      this.host.showToast('খাদ্যরসিক! ফুচকা, জিলাপি ও চা সব খেয়ে বোনাস +৳50 ও +40 XP!');
    } else if (!silentClose) {
      this.host.audio.playHealthRestore();
      const gains = [
        added.healthAdded > 0 ? `+${added.healthAdded} HP` : null,
        added.energyAdded > 0 ? `+${added.energyAdded} Energy` : null,
        added.hungerAdded > 0 ? `+${added.hungerAdded} Food` : null,
      ].filter(Boolean);
      this.host.showToast(
        gains.length > 0
          ? `${item.nameBn}: ${gains.join(' · ')}`
          : `${item.nameBn} উপভোগ করেছেন! (+${item.xpGain} XP)`,
      );
    }

    this.lastFeedback = {
      itemNameBn: item.nameBn,
      itemNameEn: item.nameEn,
      healthAdded: added.healthAdded,
      energyAdded: added.energyAdded,
      hungerAdded: added.hungerAdded,
      xpAdded: item.xpGain + (comboUnlocked ? 40 : 0),
      enjoyLineBn: item.enjoyLineBn,
      enjoyLineEn: item.enjoyLineEn,
      comboUnlocked,
    };

    this.eatingItem = null;
    this.eatingElapsed = 0;
    setPlayerHeldFood(this.host.playerRig, 'none');
    this.host.setWeaponHidden(false);
    this.host.onHudDirty();
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    let nearest: VendorInstance | null = null;
    let nearestDistSq = Infinity;

    for (const v of this.vendors) {
      const dx = v.config.x - playerPos.x;
      const dz = v.config.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < nearestDistSq) {
        nearestDistSq = dSq;
        nearest = v;
      }

      const isActive = this.activeVendor === v;
      const nearRing = dSq < 42 * 42;
      v.markerRing.visible = nearRing && !isActive;
      if (v.markerRing.visible) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.1 + v.config.x * 0.2);
        v.markerRing.scale.setScalar(0.95 + pulse * 0.1);
        v.markerRingMat.opacity = 0.34 + pulse * 0.32;
      }

      // Distance-cull vendor NPC animation updates for performance
      if (dSq < 58 * 58) {
        const pose =
          isActive && this.eatingItem
            ? 'talking'
            : dSq < 7 * 7
              ? 'talking'
              : 'none';
        animateCharacterRig(v.vendorRig, 0, true, false, elapsed, dt, 0, false, 0, pose);
      }
    }

    // Update rising steam wisps for the nearest vendor cart
    if (nearest && nearestDistSq < 38 * 38) {
      this.steamPoints.visible = true;
      for (let i = 0; i < STEAM_COUNT; i++) {
        const phase = this.steamSeeds[i * 3 + 0];
        const spd = this.steamSeeds[i * 3 + 1];
        const isKadhai = this.steamSeeds[i * 3 + 2] > 0.5;
        const life = (elapsed * spd + phase) % 1;
        const origin = isKadhai ? nearest.kadhaiWorld : nearest.kettleWorld;
        const spread = isKadhai ? 0.14 : 0.06;
        const driftX = Math.sin(elapsed * 1.9 + phase * 12) * (0.04 + life * 0.09);
        const driftZ = Math.cos(elapsed * 1.5 + phase * 9) * (0.03 + life * 0.07);
        this.steamPositions[i * 3 + 0] = origin.x + Math.cos(phase * 18) * spread * (1 - life * 0.4) + driftX;
        this.steamPositions[i * 3 + 1] = origin.y + life * (isKadhai ? 0.62 : 0.78);
        this.steamPositions[i * 3 + 2] = origin.z + Math.sin(phase * 18) * spread * (1 - life * 0.4) + driftZ;
      }
      const attr = this.steamPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.needsUpdate = true;
    } else {
      this.steamPoints.visible = false;
    }

    // Animate player while standing at the vendor cart
    if (this.activeVendor) {
      this.host.playerRig.group.position.set(
        this.activeVendor.standX,
        this.host.groundHeightAt(this.activeVendor.standX, this.activeVendor.standZ),
        this.activeVendor.standZ,
      );
      this.host.playerRig.group.rotation.set(0, this.activeVendor.customerYaw, 0);

      if (this.eatingItem) {
        this.eatingElapsed += dt;
        const pose = this.eatingItem.kind === 'drink' ? 'drink' : 'eat';
        animateCharacterRig(this.host.playerRig, 0, true, false, elapsed, dt, 0, false, 0, pose);

        // Trigger procedural eating/sipping SFX mid-animation
        if (this.sfxPlayedCount === 0 && this.eatingElapsed >= 0.28) {
          this.sfxPlayedCount = 1;
          if (this.eatingItem.kind === 'drink') {
            this.host.audio.playTeaSip();
          } else {
            this.host.audio.playFoodCrunch(3);
          }
        } else if (this.sfxPlayedCount === 1 && this.eatingElapsed >= 1.05) {
          this.sfxPlayedCount = 2;
          if (this.eatingItem.kind === 'drink') {
            this.host.audio.playTeaSip();
          } else {
            this.host.audio.playFoodCrunch(2);
          }
        }

        if (this.eatingElapsed >= this.eatingItem.durationSec) {
          this.finishEatingItem(this.eatingItem, this.activeVendor, false);
        } else {
          this.hudSyncTimer += dt;
          if (this.hudSyncTimer >= 0.08) {
            this.hudSyncTimer = 0;
            this.host.onHudDirty();
          }
        }
      } else {
        animateCharacterRig(this.host.playerRig, 0, true, false, elapsed, dt, 0, false, 0, 'none');
      }
    }
  }

  public updateCamera(camera: THREE.PerspectiveCamera, dt: number): void {
    const v = this.activeVendor;
    if (!v) return;

    const targetFov = 50;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-7 * dt));
      camera.updateProjectionMatrix();
    }

    // 3/4 cozy framing showing both player and steaming cart cleanly above the bottom dock
    const zoom = this.eatingItem ? 0.88 : 1.0;
    _camDesired.set(
      v.config.x + v.frontX * (4.45 * zoom) + v.rightX * (2.35 * zoom),
      v.groundY + 2.08,
      v.config.z + v.frontZ * (4.45 * zoom) + v.rightZ * (2.35 * zoom),
    );
    _camTarget.set(
      v.config.x + v.frontX * 0.78,
      v.groundY + 0.96,
      v.config.z + v.frontZ * 0.78,
    );

    const damp = 1 - Math.exp(-6.5 * dt);
    camera.position.lerp(_camDesired, damp);
    camera.lookAt(_camTarget);
  }

  public getHudState(): StreetFoodHudState | null {
    if (!this.activeVendor) return null;
    const cfg = this.activeVendor.config;
    return {
      open: true,
      vendorId: cfg.id,
      vendorNameBn: cfg.vendorNameBn,
      vendorNameEn: cfg.vendorNameEn,
      locationBn: cfg.locationBn,
      locationEn: cfg.locationEn,
      greetingBn: cfg.greetingBn,
      greetingEn: cfg.greetingEn,
      items: STREET_FOOD_MENU,
      sampledIds: Array.from(this.sampledIds),
      comboCompleted: this.sampledIds.size >= STREET_FOOD_MENU.length,
      eatingItem: this.eatingItem,
      eatingProgress: this.eatingItem
        ? Math.min(1, this.eatingElapsed / Math.max(0.1, this.eatingItem.durationSec))
        : 0,
      lastFeedback: this.lastFeedback ? { ...this.lastFeedback } : null,
    };
  }

  public dispose(): void {
    this.host.scene.remove(this.steamPoints);
    for (const v of this.vendors) {
      this.host.scene.remove(v.root);
      this.host.scene.remove(v.vendorRig.group);
      this.host.scene.remove(v.markerRing);
    }
    this.vendors = [];
    for (const g of this.ownedGeometries) g.dispose();
    for (const m of this.ownedMaterials) m.dispose();
    for (const t of this.ownedTextures) t.dispose();
    this.ownedGeometries = [];
    this.ownedMaterials = [];
    this.ownedTextures = [];
  }
}
