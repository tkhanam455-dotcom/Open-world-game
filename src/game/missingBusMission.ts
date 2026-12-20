import * as THREE from 'three';
import { findClearGroundSpot } from './gangSystem';
import { MaterialLibrary } from './materials';
import { animateCharacterRig, CharacterRig, createCharacterModel, createVehicleModel, VehicleModel } from './models';
import {
  BoxCollider,
  MissingBusHudState,
  MissingBusPhase,
  MissingBusSubtitle,
  PLAYER_NAME,
  WaypointTarget,
} from './types';

export const MISSING_BUS_MISSION_ID = 'story_02_missing_bus';
const MISSION_TITLE_EN = 'THE MISSING BUS';
const MISSION_TITLE_BN = 'হারিয়ে যাওয়া বাস';
const TOTAL_STEPS = 8;

const FIRST_REWARD_TAKA = 5000;
const FIRST_REWARD_XP = 240;
const FIRST_REWARD_REP = 80;
const REPLAY_REWARD_TAKA = 0;
const REPLAY_REWARD_XP = 80;
const REPLAY_REWARD_REP = 25;

interface DialogueEntry {
  speaker: string;
  role: 'rafi' | 'player' | 'jalal' | 'rahima' | 'npc';
  bn: string;
  en: string;
}

interface CutsceneShot {
  duration: number;
  camFrom: THREE.Vector3;
  camTo: THREE.Vector3;
  lookFrom: THREE.Vector3;
  lookTo: THREE.Vector3;
  subtitle?: MissingBusSubtitle;
  rafiPose?: 'none' | 'talking' | 'wave';
  jalalPose?: 'none' | 'talking' | 'wave';
  rahimaPose?: 'none' | 'talking';
  kairoPose?: 'none' | 'talking';
  hazardFlash?: boolean;
  headlightOn?: boolean;
}

export interface MissingBusHost {
  getGroundHeight: (x: number, z: number) => number;
  getPlayerPosition: () => THREE.Vector3;
  setPlayerPosition: (x: number, z: number) => void;
  setPlayerYaw: (yaw: number) => void;
  exitVehicleIfDriving: () => void;
  isDrivingMissionBus: () => boolean;
  spawnMissionBus: (x: number, z: number, yaw: number) => string;
  removeMissionBus: () => void;
  awardReward: (taka: number, xp: number, rep: number) => void;
  setWaypoint: (target: WaypointTarget | null, silent?: boolean) => void;
  showToast: (msg: string) => void;
  playMissionStart: () => void;
  playMissionComplete: () => void;
  playCheckpoint: () => void;
  playToolFix: () => void;
  playCinematicMood: (mood: 'mystery' | 'clue' | 'reveal' | 'emotional') => void;
  stopCinematicMood: () => void;
  saveGame: () => void;
  onHudDirty: () => void;
}

export const INITIAL_MISSING_BUS_HUD: MissingBusHudState = {
  id: MISSING_BUS_MISSION_ID,
  titleEn: MISSION_TITLE_EN,
  titleBn: MISSION_TITLE_BN,
  phase: 'idle',
  active: false,
  completed: false,
  showStartMarker: true,
  startX: 11.2,
  startZ: -72.0,
  step: 0,
  totalSteps: TOTAL_STEPS,
  cluesFound: 0,
  cluesTotal: 3,
  repairStep: 0,
  repairTotal: 3,
  nearRepairBus: false,
  repairLabelBn: null,
  objectiveBn: '',
  objectiveEn: '',
  distanceMeters: null,
  objectiveTarget: null,
  inputLocked: false,
  cinematicActive: false,
  cutsceneProgress: 0,
  cutsceneLabel: null,
  subtitle: null,
  dialogue: null,
  missionBusVehicleId: null,
  elapsedSec: 0,
  rewardTaka: FIRST_REWARD_TAKA,
  rewardXp: FIRST_REWARD_XP,
  rewardRep: FIRST_REWARD_REP,
  isReplay: false,
};

const REPAIR_STEPS = [
  'চাকার নাট টাইট করুন · Tighten Wheel',
  'ব্যাটারির তার যুক্ত করুন · Connect Battery',
  'হেডলাইট পরীক্ষা করুন · Test Headlights',
] as const;

const HELPER_DIALOGUE: readonly DialogueEntry[] = [
  {
    speaker: 'হেলপার করিম',
    role: 'npc',
    bn: 'কাইরো ভাই, কাল সন্ধ্যায় একজন অচেনা লোক জালাল চাচার সাথে খুব তর্ক করছিল... মনে হয় বাসের কিস্তি নিয়ে!',
    en: 'Kairo, a stranger argued fiercely with Jalal Chacha last dusk — probably about the bus debt.',
  },
  {
    speaker: PLAYER_NAME,
    role: 'player',
    bn: 'তারপর বাসটা কোন দিকে গেল?',
    en: 'Which way did the bus go after that?',
  },
  {
    speaker: 'হেলপার করিম',
    role: 'npc',
    bn: 'চাচা তাড়াহুড়ো করে ফুল ট্যাংক নিয়ে দক্ষিণের রাস্তায় বেরিয়ে গেছেন। সদর মোড়ের মামার চায়ের দোকানে জিজ্ঞেস করুন!',
    en: "Chacha rushed out south on a full tank. Ask Mama at the Sadar Mor tea stall!",
  },
];

const MAMA_DIALOGUE: readonly DialogueEntry[] = [
  {
    speaker: 'চা মামা',
    role: 'npc',
    bn: 'রাত বারোটার দিকে একটা ভারী বাস খুব হর্ন বাজিয়ে পশ্চিম দিকে ছুটে গেল! ঠিক তখনই এই কাগজটা রাস্তায় পড়েছিল।',
    en: 'Around midnight a heavy bus blew its horn furiously heading west! This slip dropped right by the stall.',
  },
  {
    speaker: PLAYER_NAME,
    role: 'player',
    bn: 'দেখি তো... এতে তো চাচার হাতের লেখা! আরিফ ভাইয়ের দোকানে একবার খোঁজ নিই।',
    en: "Wait — that's Chacha's handwriting! Let me check Arif Bhai's store next.",
  },
];

const ARIF_DIALOGUE: readonly DialogueEntry[] = [
  {
    speaker: 'আরিফ ভাই',
    role: 'npc',
    bn: 'হ্যাঁ কাইরো, জালাল চাচা গভীর রাতে এসেছিলেন—খুব তাড়াহুড়োয় বিস্কুট, পানির বোতল আর একটা টর্চলাইট কিনলেন!',
    en: 'Yes Kairo, Jalal Chacha stopped by late — hurriedly bought biscuits, water bottles, and a flashlight!',
  },
  {
    speaker: PLAYER_NAME,
    role: 'player',
    bn: 'পালিয়ে যাওয়া মানুষ তো বিস্কুট আর পানি কিনবে না... নিশ্চয়ই বাসে কেউ বিপদে আছে!',
    en: "Someone running away wouldn't buy biscuits and water... someone on that bus must need help!",
  },
  {
    speaker: 'আরিফ ভাই',
    role: 'npc',
    bn: 'ঠিক বলেছো! যাওয়ার সময় বলছিলেন দক্ষিণের সিটি গ্যারেজ থেকে জ্যাক নেবেন।',
    en: 'True! On his way out he mentioned grabbing a jack from the South City Garage.',
  },
];

const KABIR_DIALOGUE: readonly DialogueEntry[] = [
  {
    speaker: 'কবির মেকানিক',
    role: 'npc',
    bn: 'আরে কাইরো! হ্যাঁ, চাচা এসেছিলেন! সামনের চাকার বোল্টটা ভেঙে গিয়েছিল আর হেডলাইটের ব্যাটারিও দুর্বল ছিল।',
    en: 'Hey Kairo! Yes, Chacha came by! His front wheel bolt snapped and the headlight battery was weak.',
  },
  {
    speaker: 'কবির মেকানিক',
    role: 'npc',
    bn: 'উনি হাইওয়ে না নিয়ে পূর্ব দিকের শান্ত পুকুরপাড়ের রাস্তা ধরলেন—সাথে এই অতিরিক্ত বোল্ট আর রেঞ্চ নিয়ে যাও, কাজে লাগবে!',
    en: 'He avoided the highway and took the quiet east pondside road — take this spare bolt and wrench!',
  },
];

function createBeamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.65)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createM2BadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const glow = ctx.createRadialGradient(64, 64, 24, 64, 64, 60);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.58)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(64, 64, 37, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 37, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px "Barlow Condensed", "Impact", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M2', 64, 66);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMarkerGroup(beamTex: THREE.CanvasTexture, colorHex: number, radius: number, badgeTex?: THREE.CanvasTexture) {
  const group = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(radius, 0.085, 10, 36);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.1;
  group.add(ring);

  const discGeo = new THREE.CircleGeometry(radius - 0.08, 28);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.y = 0.05;
  group.add(disc);

  const beamGeo = new THREE.CylinderGeometry(radius * 0.72, radius * 0.92, 4.4, 20, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    map: beamTex,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.y = 2.2;
  group.add(beam);

  let badge: THREE.Sprite | undefined;
  if (badgeTex) {
    badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthWrite: false }));
    badge.scale.set(1.5, 1.5, 1);
    badge.position.y = 2.5;
    group.add(badge);
  }
  return { group, ring, discMat, beamMat, badge };
}

function disposeTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    } else if (child instanceof THREE.Sprite) {
      child.material.dispose();
    }
  });
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export class MissingBusMissionController {
  private readonly scene: THREE.Scene;
  private readonly host: MissingBusHost;

  private readonly beamTex: THREE.CanvasTexture;
  private readonly badgeTex: THREE.CanvasTexture;
  private readonly startMarker: ReturnType<typeof makeMarkerGroup>;
  private readonly objectiveMarker: ReturnType<typeof makeMarkerGroup>;

  // Key mission characters
  private readonly rafiRig: CharacterRig;
  private readonly helperRig: CharacterRig;
  private readonly jalalRig: CharacterRig;
  private readonly rahimaRig: CharacterRig;

  // Clue props & prop bus for reveal/repair
  private readonly slipProp: THREE.Group;
  private readonly receiptProp: THREE.Group;
  private readonly keyringProp: THREE.Group;
  private readonly busProp: VehicleModel;
  private readonly hazardGlowL: THREE.Mesh;
  private readonly hazardGlowR: THREE.Mesh;
  private readonly headlightCone: THREE.Mesh;

  // World spots (resolved safely against colliders)
  private readonly startSpot = { x: 11.2, z: -72.0 };
  private readonly rafiSpot = { x: 13.0, z: -74.6 };
  private readonly helperSpot = { x: 12.6, z: -78.8 };
  private readonly teaClueSpot = { x: 16.5, z: 12.4 };
  private readonly storeClueSpot = { x: -16.8, z: 16.8 };
  private readonly garageSpot = { x: -18.2, z: 71.2 };
  private readonly keyringSpot = { x: 12.0, z: 66.5 };
  private readonly busSpot = { x: 42.5, z: 66.2 };
  private readonly busYaw = -Math.PI * 0.58;
  private readonly returnBaySpot = { x: 8.6, z: -75.5 };

  // State machine
  private phase: MissingBusPhase = 'idle';
  private completed = false;
  private hasClaimedFirstReward = false;
  private isReplay = false;
  private elapsedSec = 0;
  private phaseTimer = 0;
  private cluesFound = 0;
  private repairStep = 0;
  private missionBusVehicleId: string | null = null;
  private lastDrivePromptAt = -99;
  private worldElapsed = 0;

  // Cutscene sequencer
  private shots: CutsceneShot[] = [];
  private shotIndex = 0;
  private shotTimer = 0;
  private activeCutsceneLabel: string | null = null;
  private totalCutsceneDuration = 1;
  private cutsceneElapsed = 0;

  // Interactive dialogue
  private dialogueScript: readonly DialogueEntry[] = [];
  private dialogueIndex = 0;

  // Scratch vectors (zero per-frame allocations)
  private readonly scratchCamPos = new THREE.Vector3();
  private readonly scratchCamLook = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    mats: MaterialLibrary,
    colliders: readonly BoxCollider[],
    host: MissingBusHost,
  ) {
    this.scene = scene;
    this.host = host;

    findClearGroundSpot(11.2, -72.0, 1.2, colliders, this.startSpot, false);
    findClearGroundSpot(13.0, -74.6, 1.0, colliders, this.rafiSpot, false);
    findClearGroundSpot(12.6, -78.8, 1.0, colliders, this.helperSpot, false);
    findClearGroundSpot(16.5, 12.4, 1.0, colliders, this.teaClueSpot, false);
    findClearGroundSpot(-16.8, 16.8, 1.0, colliders, this.storeClueSpot, false);
    findClearGroundSpot(-18.2, 71.2, 1.1, colliders, this.garageSpot, false);
    findClearGroundSpot(12.0, 66.5, 1.1, colliders, this.keyringSpot, false);
    findClearGroundSpot(42.5, 66.2, 2.2, colliders, this.busSpot, false);
    findClearGroundSpot(8.6, -75.5, 1.6, colliders, this.returnBaySpot, false);

    this.beamTex = createBeamTexture();
    this.badgeTex = createM2BadgeTexture();

    this.startMarker = makeMarkerGroup(this.beamTex, 0x0ea5e9, 1.9, this.badgeTex);
    this.startMarker.group.position.set(
      this.startSpot.x,
      host.getGroundHeight(this.startSpot.x, this.startSpot.z),
      this.startSpot.z,
    );
    scene.add(this.startMarker.group);

    this.objectiveMarker = makeMarkerGroup(this.beamTex, 0x38bdf8, 1.95);
    this.objectiveMarker.group.visible = false;
    scene.add(this.objectiveMarker.group);

    // Characters (reusing existing lightweight rigs — zero extra textures)
    this.rafiRig = createCharacterModel(mats, { role: 'citizen', variant: 5 });
    this.rafiRig.group.visible = false;
    scene.add(this.rafiRig.group);

    this.helperRig = createCharacterModel(mats, { role: 'vendor', variant: 2 });
    this.helperRig.group.visible = false;
    scene.add(this.helperRig.group);

    this.jalalRig = createCharacterModel(mats, { role: 'shopkeeper', variant: 3 });
    this.jalalRig.group.visible = false;
    scene.add(this.jalalRig.group);

    this.rahimaRig = createCharacterModel(mats, { role: 'citizen', variant: 8 });
    this.rahimaRig.group.visible = false;
    scene.add(this.rahimaRig.group);

    // Clue 1: Crumpled Route Slip near Mama's Tea Stall
    this.slipProp = new THREE.Group();
    const slipMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.03, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72, emissive: 0xd97706, emissiveIntensity: 0.28 }),
    );
    slipMesh.position.y = 0.05;
    slipMesh.rotation.y = 0.42;
    this.slipProp.add(slipMesh);
    const inkLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.035, 0.05),
      new THREE.MeshBasicMaterial({ color: 0x1e293b }),
    );
    inkLine.position.set(0, 0.055, -0.08);
    inkLine.rotation.y = 0.42;
    this.slipProp.add(inkLine);
    this.slipProp.visible = false;
    scene.add(this.slipProp);

    // Clue 2: Store Receipt + Flashlight near Arif General Store
    this.receiptProp = new THREE.Group();
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.025, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65, emissive: 0x38bdf8, emissiveIntensity: 0.25 }),
    );
    paper.position.set(-0.1, 0.05, 0);
    paper.rotation.y = -0.35;
    const torch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.075, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.75 }),
    );
    torch.rotation.z = Math.PI / 2;
    torch.position.set(0.18, 0.09, 0.08);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.055, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    lens.position.set(0.355, 0.09, 0.08);
    lens.rotation.y = Math.PI / 2;
    this.receiptProp.add(paper, torch, lens);
    this.receiptProp.visible = false;
    scene.add(this.receiptProp);

    // Clue 3: Muddy Tyre Track + Brass Keyring with Green Ribbon
    this.keyringProp = new THREE.Group();
    const skidMat = new THREE.MeshBasicMaterial({ color: 0x292524, transparent: true, opacity: 0.72, depthWrite: false });
    const skid1 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 5.2), skidMat);
    skid1.rotation.x = -Math.PI / 2;
    skid1.rotation.z = -0.62;
    skid1.position.set(-0.85, 0.03, 0);
    const skid2 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 5.2), skidMat);
    skid2.rotation.x = -Math.PI / 2;
    skid2.rotation.z = -0.62;
    skid2.position.set(0.85, 0.03, 0);
    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.028, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.88, emissive: 0xd97706, emissiveIntensity: 0.35 }),
    );
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.set(0, 0.06, 0.15);
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.025, 0.07),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.55, emissive: 0x059669, emissiveIntensity: 0.35 }),
    );
    ribbon.position.set(0.16, 0.065, 0.26);
    ribbon.rotation.y = 0.55;
    this.keyringProp.add(skid1, skid2, ringMesh, ribbon);
    this.keyringProp.visible = false;
    scene.add(this.keyringProp);

    // Scenic hidden bus prop for reveal & repair phases
    this.busProp = createVehicleModel(mats, 'bus', 1, 'bus');
    if (this.busProp.driverGroup) this.busProp.driverGroup.visible = false;
    this.busProp.group.visible = false;
    scene.add(this.busProp.group);

    // Blinking hazard glow spheres (zero extra PointLights for Android FPS!)
    const hzMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    this.hazardGlowL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), hzMat);
    this.hazardGlowL.position.set(-0.98, 0.92, 3.65);
    this.hazardGlowR = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), hzMat);
    this.hazardGlowR.position.set(0.98, 0.92, 3.65);
    this.busProp.group.add(this.hazardGlowL, this.hazardGlowR);

    // Soft additive headlight cone shown when headlights are fixed
    const coneGeo = new THREE.ConeGeometry(2.2, 8.5, 16, 1, true);
    coneGeo.rotateX(Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.headlightCone = new THREE.Mesh(coneGeo, coneMat);
    this.headlightCone.position.set(0, 1.0, 7.8);
    this.headlightCone.visible = false;
    this.busProp.group.add(this.headlightCone);
  }

  public isActive(): boolean {
    return this.phase !== 'idle';
  }

  public isCompleted(): boolean {
    return this.completed;
  }

  public isCinematicActive(): boolean {
    return (
      this.phase === 'intro_cutscene' ||
      this.phase === 'clue_tea_inspect' ||
      this.phase === 'clue_store_inspect' ||
      this.phase === 'clue_keyring_cutscene' ||
      this.phase === 'reveal_cutscene' ||
      this.phase === 'ending_cutscene' ||
      this.phase === 'completed'
    );
  }

  public isInputLocked(): boolean {
    return (
      this.isCinematicActive() ||
      this.dialogueScript.length > 0
    );
  }

  public getStartPosition(): { x: number; z: number } {
    return { x: this.startSpot.x, z: this.startSpot.z };
  }

  public resetForNewGame(): void {
    this.host.stopCinematicMood();
    this.cleanupEntities();
    this.phase = 'idle';
    this.completed = false;
    this.hasClaimedFirstReward = false;
    this.isReplay = false;
    this.startMarker.group.visible = true;
    this.host.onHudDirty();
  }

  public loadSaved(completedFlag?: boolean): void {
    this.host.stopCinematicMood();
    this.cleanupEntities();
    this.phase = 'idle';
    this.completed = Boolean(completedFlag);
    this.hasClaimedFirstReward = this.completed;
    this.isReplay = false;
    this.startMarker.group.visible = !this.completed;
    this.host.onHudDirty();
  }

  public replayMission(): boolean {
    if (this.phase !== 'idle') return false;
    this.beginMission(true);
    return true;
  }

  public abandonMission(): void {
    if (this.phase === 'idle') return;
    const wasReplay = this.isReplay;
    this.host.stopCinematicMood();
    this.cleanupEntities();
    this.phase = 'idle';
    this.completed = wasReplay;
    this.startMarker.group.visible = !this.completed;
    this.host.setWaypoint(null, true);
    this.host.showToast('Mission cancelled');
    this.host.onHudDirty();
  }

  public cancelForInterruption(reasonBn: string): void {
    if (this.phase === 'idle' || this.phase === 'completed') return;
    const wasReplay = this.isReplay;
    this.host.stopCinematicMood();
    this.cleanupEntities();
    this.phase = 'idle';
    this.completed = wasReplay;
    this.startMarker.group.visible = !this.completed;
    this.host.setWaypoint(null, true);
    this.host.showToast(reasonBn);
    this.host.onHudDirty();
  }

  public skipCutscene(): void {
    if (this.isCinematicActive() && this.phase !== 'completed') {
      this.host.stopCinematicMood();
      this.finishCurrentCutscene();
      return;
    }
    if (this.dialogueScript.length > 0) {
      this.finishDialogue();
    }
  }

  public advanceDialogue(): void {
    if (this.phase === 'completed') {
      this.dismissComplete();
      return;
    }
    if (this.isCinematicActive()) {
      this.advanceCutsceneShot();
      return;
    }
    if (this.dialogueScript.length > 0) {
      if (this.dialogueIndex + 1 < this.dialogueScript.length) {
        this.dialogueIndex += 1;
        this.host.onHudDirty();
      } else {
        this.finishDialogue();
      }
    }
  }

  public performRepairStep(): boolean {
    if (this.phase !== 'repair_bus') return false;
    const p = this.host.getPlayerPosition();
    if (Math.hypot(p.x - this.busSpot.x, p.z - this.busSpot.z) > 6.5) return false;

    this.host.playToolFix();
    this.repairStep += 1;
    if (this.repairStep >= REPAIR_STEPS.length) {
      this.headlightCone.visible = true;
      this.host.playCheckpoint();
      this.host.showToast('বাস মেরামত সম্পন্ন! · Bus Ready');
      this.enterDriveReturn();
    } else {
      this.host.showToast(REPAIR_STEPS[this.repairStep - 1]);
      this.host.onHudDirty();
    }
    return true;
  }

  public tryInteract(): boolean {
    if (this.phase === 'idle') return false;
    if (this.isInputLocked()) {
      this.advanceDialogue();
      return true;
    }

    const p = this.host.getPlayerPosition();

    if (this.phase === 'talk_helper' && Math.hypot(p.x - this.helperSpot.x, p.z - this.helperSpot.z) <= 4.6) {
      this.openDialogue(HELPER_DIALOGUE);
      return true;
    }
    if (this.phase === 'go_tea_stall' && Math.hypot(p.x - this.teaClueSpot.x, p.z - this.teaClueSpot.z) <= 4.8) {
      this.openDialogue(MAMA_DIALOGUE);
      return true;
    }
    if (this.phase === 'go_store' && Math.hypot(p.x - this.storeClueSpot.x, p.z - this.storeClueSpot.z) <= 4.8) {
      this.openDialogue(ARIF_DIALOGUE);
      return true;
    }
    if (this.phase === 'go_garage' && Math.hypot(p.x - this.garageSpot.x, p.z - this.garageSpot.z) <= 5.2) {
      this.openDialogue(KABIR_DIALOGUE);
      return true;
    }
    if (this.phase === 'repair_bus') {
      return this.performRepairStep();
    }
    return false;
  }

  public dismissComplete(): void {
    if (this.phase !== 'completed') return;
    this.host.stopCinematicMood();
    this.cleanupEntities();
    this.phase = 'idle';
    this.startMarker.group.visible = false;
    this.host.onHudDirty();
  }

  private placeRig(rig: CharacterRig, x: number, z: number, yaw: number): void {
    rig.group.position.set(x, this.host.getGroundHeight(x, z), z);
    rig.group.rotation.set(0, yaw, 0);
  }

  private setObjective(x: number, z: number, colorHex: number, labelBn: string, labelEn: string): void {
    this.objectiveMarker.ring.material.color.setHex(colorHex);
    this.objectiveMarker.discMat.color.setHex(colorHex);
    this.objectiveMarker.beamMat.color.setHex(colorHex);
    this.objectiveMarker.group.position.set(x, this.host.getGroundHeight(x, z), z);
    this.objectiveMarker.group.visible = true;
    this.host.setWaypoint({ x, z, labelBn, labelEn }, true);
  }

  private beginMission(replay: boolean): void {
    this.isReplay = replay;
    this.elapsedSec = 0;
    this.phaseTimer = 0;
    this.cluesFound = 0;
    this.repairStep = 0;
    this.dialogueScript = [];
    this.dialogueIndex = 0;

    this.host.exitVehicleIfDriving();
    this.startMarker.group.visible = false;
    this.objectiveMarker.group.visible = false;

    // Position KAIRO and Rafi Bhai at Cumilla Bus Terminal for opening cinematic
    this.host.setPlayerPosition(this.startSpot.x, this.startSpot.z);
    this.host.setPlayerYaw(Math.atan2(this.rafiSpot.x - this.startSpot.x, this.rafiSpot.z - this.startSpot.z));
    this.placeRig(
      this.rafiRig,
      this.rafiSpot.x,
      this.rafiSpot.z,
      Math.atan2(this.startSpot.x - this.rafiSpot.x, this.startSpot.z - this.rafiSpot.z),
    );
    this.rafiRig.group.visible = true;

    const px = this.startSpot.x;
    const pz = this.startSpot.z;
    const py = this.host.getGroundHeight(px, pz);
    const rx = this.rafiSpot.x;
    const rz = this.rafiSpot.z;

    this.host.playMissionStart();
    this.host.playCinematicMood('mystery');

    this.startCutscene('intro_cutscene', 'MISSION 02 · THE MISSING BUS', [
      {
        duration: 3.6,
        camFrom: new THREE.Vector3(px - 10, py + 7.5, pz + 13),
        camTo: new THREE.Vector3(px - 4.5, py + 3.2, pz + 7.2),
        lookFrom: new THREE.Vector3(rx, py + 1.6, rz - 2.0),
        lookTo: new THREE.Vector3(rx, py + 1.4, rz),
        rafiPose: 'wave',
        subtitle: {
          speaker: 'কুমিল্লা বাস টার্মিনাল',
          role: 'clue',
          bn: 'রাতের ঝড় শেষে সকালের বাস টার্মিনালে অস্বাভাবিক নীরবতা...',
          en: 'An unusual silence lingers over Cumilla Bus Terminal after last night.',
        },
      },
      {
        duration: 3.8,
        camFrom: new THREE.Vector3(px - 2.6, py + 1.75, pz + 2.8),
        camTo: new THREE.Vector3(px - 1.4, py + 1.62, pz + 1.9),
        lookFrom: new THREE.Vector3(rx, py + 1.45, rz),
        lookTo: new THREE.Vector3(rx, py + 1.5, rz),
        rafiPose: 'talking',
        subtitle: {
          speaker: 'রাফি ভাই',
          role: 'rafi',
          bn: `কাইরো! ভালো সময়ে এলি—গত রাত থেকে "মেঘনা এক্সপ্রেস" বাস আর জালাল চাচা দু’জনেই নিখোঁজ!`,
          en: 'Kairo! Thank goodness you came — since last night, the Meghna Express bus and Jalal Chacha vanished!',
        },
      },
      {
        duration: 3.2,
        camFrom: new THREE.Vector3(rx + 1.8, py + 1.62, rz - 1.4),
        camTo: new THREE.Vector3(rx + 1.2, py + 1.55, rz - 0.8),
        lookFrom: new THREE.Vector3(px, py + 1.48, pz),
        lookTo: new THREE.Vector3(px, py + 1.5, pz),
        kairoPose: 'talking',
        subtitle: {
          speaker: PLAYER_NAME,
          role: 'player',
          bn: 'জালাল চাচা? উনি তো আমার বাবার বয়সী... বাসের হেলপারের সাথে কথা বলে এখনই খুঁজতে বের হচ্ছি!',
          en: "Jalal Chacha? He's like a father to me... I'll question the helper and find him myself!",
        },
      },
      {
        duration: 2.6,
        camFrom: new THREE.Vector3(px + 3.4, py + 2.3, pz + 3.6),
        camTo: new THREE.Vector3(px + 2.2, py + 1.95, pz + 2.6),
        lookFrom: new THREE.Vector3(rx, py + 1.4, rz),
        lookTo: new THREE.Vector3(this.helperSpot.x, py + 1.3, this.helperSpot.z),
        rafiPose: 'talking',
        subtitle: {
          speaker: 'রাফি ভাই',
          role: 'rafi',
          bn: 'ওই যে বেঞ্চের পাশে হেলপার করিম বসে আছে। আগে ওর কাছে জিজ্ঞেস কর!',
          en: 'Helper Karim is right there by the bench. Talk to him first!',
        },
      },
    ]);
  }

  private startCutscene(phase: MissingBusPhase, label: string, shots: CutsceneShot[]): void {
    this.phase = phase;
    this.phaseTimer = 0;
    this.activeCutsceneLabel = label;
    this.shots = shots;
    this.shotIndex = 0;
    this.shotTimer = 0;
    this.cutsceneElapsed = 0;
    this.totalCutsceneDuration = shots.reduce((sum, s) => sum + s.duration, 0);
    this.host.onHudDirty();
  }

  private advanceCutsceneShot(): void {
    if (this.shotIndex + 1 < this.shots.length) {
      this.cutsceneElapsed += Math.max(0, this.shots[this.shotIndex].duration - this.shotTimer);
      this.shotIndex += 1;
      this.shotTimer = 0;
      this.host.onHudDirty();
    } else {
      this.finishCurrentCutscene();
    }
  }

  private finishCurrentCutscene(): void {
    this.host.stopCinematicMood();
    this.shots = [];
    this.activeCutsceneLabel = null;

    if (this.phase === 'intro_cutscene') {
      this.phase = 'talk_helper';
      this.placeRig(this.helperRig, this.helperSpot.x, this.helperSpot.z, 0.35);
      this.helperRig.group.visible = true;
      this.setObjective(this.helperSpot.x, this.helperSpot.z, 0x38bdf8, 'হেলপার করিম', 'Helper Karim');
      this.host.onHudDirty();
      return;
    }

    if (this.phase === 'clue_tea_inspect') {
      this.slipProp.visible = false;
      this.cluesFound = Math.max(this.cluesFound, 1);
      this.phase = 'go_store';
      this.receiptProp.position.set(
        this.storeClueSpot.x,
        this.host.getGroundHeight(this.storeClueSpot.x, this.storeClueSpot.z),
        this.storeClueSpot.z,
      );
      this.receiptProp.visible = true;
      this.setObjective(this.storeClueSpot.x, this.storeClueSpot.z, 0x38bdf8, 'আরিফ জেনারেল স্টোর', 'Arif General Store');
      this.host.onHudDirty();
      return;
    }

    if (this.phase === 'clue_store_inspect') {
      this.receiptProp.visible = false;
      this.cluesFound = Math.max(this.cluesFound, 2);
      this.phase = 'go_garage';
      this.setObjective(this.garageSpot.x, this.garageSpot.z, 0x38bdf8, 'সিটি রিকশা গ্যারেজ', 'City Garage');
      this.host.onHudDirty();
      return;
    }

    if (this.phase === 'clue_keyring_cutscene') {
      this.keyringProp.visible = false;
      this.cluesFound = 3;
      this.phase = 'find_bus';
      this.spawnHiddenBusScene();
      this.setObjective(this.busSpot.x, this.busSpot.z, 0xf59e0b, 'নিখোঁজ বাস', 'Missing Bus');
      this.host.onHudDirty();
      return;
    }

    if (this.phase === 'reveal_cutscene') {
      this.phase = 'repair_bus';
      this.repairStep = 0;
      this.objectiveMarker.group.visible = false;
      this.host.setWaypoint(null, true);
      this.host.showToast('বাসের কাছে গিয়ে মেরামত করুন');
      this.host.onHudDirty();
      return;
    }

    if (this.phase === 'ending_cutscene') {
      this.enterCompleted();
    }
  }

  private openDialogue(script: readonly DialogueEntry[]): void {
    this.dialogueScript = script;
    this.dialogueIndex = 0;
    this.host.onHudDirty();
  }

  private finishDialogue(): void {
    this.dialogueScript = [];
    this.dialogueIndex = 0;

    if (this.phase === 'talk_helper') {
      this.helperRig.group.visible = false;
      this.phase = 'go_tea_stall';
      this.slipProp.position.set(
        this.teaClueSpot.x,
        this.host.getGroundHeight(this.teaClueSpot.x, this.teaClueSpot.z),
        this.teaClueSpot.z,
      );
      this.slipProp.visible = true;
      this.setObjective(this.teaClueSpot.x, this.teaClueSpot.z, 0xf59e0b, 'মামার চায়ের দোকান', "Mama's Tea Stall");
      this.host.playCheckpoint();
      this.host.onHudDirty();
      return;
    }

    if (this.phase === 'go_tea_stall') {
      const tx = this.teaClueSpot.x;
      const tz = this.teaClueSpot.z;
      const ty = this.host.getGroundHeight(tx, tz);
      this.host.playCinematicMood('clue');
      this.startCutscene('clue_tea_inspect', 'CLUE 1 · ROUTE SLIP', [
        {
          duration: 2.9,
          camFrom: new THREE.Vector3(tx + 1.4, ty + 0.9, tz + 1.6),
          camTo: new THREE.Vector3(tx + 0.55, ty + 0.42, tz + 0.65),
          lookFrom: new THREE.Vector3(tx, ty + 0.08, tz),
          lookTo: new THREE.Vector3(tx, ty + 0.05, tz),
          subtitle: {
            speaker: 'ছেঁড়া রুট স্লিপ',
            role: 'clue',
            bn: 'পেছনে কাঁপা হাতে লেখা: "রোগী নিয়ে নদীপাড় · ফোন পড়ে গেছে..."',
            en: 'Shaky note on the back: "Patient on board near east bank · lost phone..."',
          },
        },
        {
          duration: 2.5,
          camFrom: new THREE.Vector3(tx - 1.6, ty + 1.6, tz + 2.0),
          camTo: new THREE.Vector3(tx - 1.2, ty + 1.5, tz + 1.5),
          lookFrom: new THREE.Vector3(this.host.getPlayerPosition().x, ty + 1.4, this.host.getPlayerPosition().z),
          lookTo: new THREE.Vector3(this.host.getPlayerPosition().x, ty + 1.45, this.host.getPlayerPosition().z),
          kairoPose: 'talking',
          subtitle: {
            speaker: PLAYER_NAME,
            role: 'player',
            bn: 'এটা তো হাইজ্যাকের মতো লাগছে না... আরিফ ভাইয়ের দোকানে খোঁজ নিই।',
            en: "This doesn't look like a hijacking... I'll check Arif Bhai's store.",
          },
        },
      ]);
      return;
    }

    if (this.phase === 'go_store') {
      const sx = this.storeClueSpot.x;
      const sz = this.storeClueSpot.z;
      const sy = this.host.getGroundHeight(sx, sz);
      this.host.playCinematicMood('clue');
      this.startCutscene('clue_store_inspect', 'CLUE 2 · STORE RECEIPT', [
        {
          duration: 3.0,
          camFrom: new THREE.Vector3(sx + 1.3, sy + 0.88, sz + 1.5),
          camTo: new THREE.Vector3(sx + 0.5, sy + 0.45, sz + 0.65),
          lookFrom: new THREE.Vector3(sx, sy + 0.08, sz),
          lookTo: new THREE.Vector3(sx, sy + 0.06, sz),
          subtitle: {
            speaker: 'দোকানের রসিদ ও টর্চলাইট',
            role: 'clue',
            bn: 'বিস্কুট, পানি আর টর্চলাইট — জালাল চাচা নিজের টাকাতেই কিনেছেন।',
            en: 'Biscuits, water, and a flashlight — paid from Jalal Chacha’s own pocket.',
          },
        },
        {
          duration: 2.5,
          camFrom: new THREE.Vector3(sx - 1.5, sy + 1.65, sz - 1.8),
          camTo: new THREE.Vector3(sx - 1.0, sy + 1.55, sz - 1.3),
          lookFrom: new THREE.Vector3(this.host.getPlayerPosition().x, sy + 1.4, this.host.getPlayerPosition().z),
          lookTo: new THREE.Vector3(this.host.getPlayerPosition().x, sy + 1.45, this.host.getPlayerPosition().z),
          kairoPose: 'talking',
          subtitle: {
            speaker: PLAYER_NAME,
            role: 'player',
            bn: 'চাচা কারো সাহায্য করছিলেন! এবার সিটি গ্যারেজে কবির ভাইকে জিজ্ঞেস করি।',
            en: 'Chacha was helping someone! Let me talk to Kabir at City Garage.',
          },
        },
      ]);
      return;
    }

    if (this.phase === 'go_garage') {
      this.phase = 'go_keyring';
      this.keyringProp.position.set(
        this.keyringSpot.x,
        this.host.getGroundHeight(this.keyringSpot.x, this.keyringSpot.z),
        this.keyringSpot.z,
      );
      this.keyringProp.visible = true;
      this.setObjective(this.keyringSpot.x, this.keyringSpot.z, 0xf59e0b, 'পুকুরপাড়ের রাস্তা', 'East Pondside Road');
      this.host.playCheckpoint();
      this.host.onHudDirty();
    }
  }

  private triggerKeyringCutscene(): void {
    const kx = this.keyringSpot.x;
    const kz = this.keyringSpot.z;
    const ky = this.host.getGroundHeight(kx, kz);
    this.host.exitVehicleIfDriving();
    this.host.playCinematicMood('clue');
    this.startCutscene('clue_keyring_cutscene', 'CLUE 3 · THE GREEN RIBBON', [
      {
        duration: 3.3,
        camFrom: new THREE.Vector3(kx - 1.6, ky + 0.85, kz + 1.9),
        camTo: new THREE.Vector3(kx - 0.55, ky + 0.36, kz + 0.72),
        lookFrom: new THREE.Vector3(kx + 0.08, ky + 0.06, kz + 0.16),
        lookTo: new THREE.Vector3(kx + 0.12, ky + 0.06, kz + 0.2),
        subtitle: {
          speaker: 'চাবির রিং ও সবুজ ফিতা',
          role: 'clue',
          bn: 'কাদায় পড়ে আছে পিতলের চাবির রিং — সাথে জালাল চাচার নাতনির বাঁধা সবুজ ফিতা!',
          en: "Lying in the mud is a brass keyring — tied with his granddaughter's green ribbon!",
        },
      },
      {
        duration: 3.3,
        camFrom: new THREE.Vector3(kx - 2.6, ky + 1.25, kz + 2.5),
        camTo: new THREE.Vector3(kx + 3.2, ky + 2.2, kz + 0.8),
        lookFrom: new THREE.Vector3(kx + 0.5, ky + 0.1, kz),
        lookTo: new THREE.Vector3(this.busSpot.x, ky + 0.6, this.busSpot.z),
        subtitle: {
          speaker: 'টায়ারের দাগ',
          role: 'clue',
          bn: 'কাঁদা মাখা গভীর টায়ারের দাগ সোজা দক্ষিণ পুকুরপাড়ের নির্জন দিকে গেছে...',
          en: 'Deep muddy tyre tracks lead straight toward the quiet South Pondside clearing...',
        },
      },
      {
        duration: 3.0,
        camFrom: new THREE.Vector3(kx + 1.5, ky + 1.6, kz - 1.6),
        camTo: new THREE.Vector3(kx + 0.9, ky + 1.5, kz - 1.0),
        lookFrom: new THREE.Vector3(this.host.getPlayerPosition().x, ky + 1.45, this.host.getPlayerPosition().z),
        lookTo: new THREE.Vector3(this.host.getPlayerPosition().x, ky + 1.5, this.host.getPlayerPosition().z),
        kairoPose: 'talking',
        subtitle: {
          speaker: PLAYER_NAME,
          role: 'player',
          bn: 'বাসটা খুব কাছেই! আমি এখনই ওখানে যাচ্ছি!',
          en: 'The bus is right ahead! I’m heading there now!',
        },
      },
    ]);
  }

  private spawnHiddenBusScene(): void {
    const by = this.host.getGroundHeight(this.busSpot.x, this.busSpot.z);
    this.busProp.group.position.set(this.busSpot.x, by, this.busSpot.z);
    this.busProp.group.rotation.set(0, this.busYaw, 0);
    this.busProp.group.visible = true;
    this.headlightCone.visible = false;

    this.placeRig(this.jalalRig, this.busSpot.x - 2.4, this.busSpot.z + 2.1, Math.PI * 0.25);
    this.placeRig(this.rahimaRig, this.busSpot.x - 3.6, this.busSpot.z + 1.4, Math.PI * 0.35);
    this.jalalRig.group.visible = true;
    this.rahimaRig.group.visible = true;
  }

  private triggerRevealCutscene(): void {
    this.host.exitVehicleIfDriving();
    const bx = this.busSpot.x;
    const bz = this.busSpot.z;
    const by = this.host.getGroundHeight(bx, bz);
    const jx = this.jalalRig.group.position.x;
    const jz = this.jalalRig.group.position.z;
    const rx = this.rahimaRig.group.position.x;
    const rz = this.rahimaRig.group.position.z;

    this.host.setPlayerPosition(bx - 1.2, bz + 4.4);
    this.host.setPlayerYaw(Math.atan2(jx - (bx - 1.2), jz - (bz + 4.4)));
    this.host.playCinematicMood('reveal');

    this.startCutscene('reveal_cutscene', 'THE TRUTH REVEALED', [
      {
        duration: 3.8,
        camFrom: new THREE.Vector3(bx - 8.5, by + 3.4, bz + 8.5),
        camTo: new THREE.Vector3(bx - 4.8, by + 2.1, bz + 5.8),
        lookFrom: new THREE.Vector3(bx, by + 1.5, bz),
        lookTo: new THREE.Vector3(jx, by + 1.4, jz),
        hazardFlash: true,
        subtitle: {
          speaker: 'মেঘনা এক্সপ্রেস',
          role: 'clue',
          bn: 'পুকুরপাড়ের নির্জন আলোয় দাঁড়িয়ে আছে নিখোঁজ সবুজ-সোনালি বাস — হ্যাজার্ড লাইট নিভু নিভু!',
          en: 'Standing quiet by the pondside is the missing bus — its hazard lights blinking weakly.',
        },
      },
      {
        duration: 3.8,
        camFrom: new THREE.Vector3(jx + 1.9, by + 1.68, jz + 2.4),
        camTo: new THREE.Vector3(jx + 0.9, by + 1.55, jz + 1.7),
        lookFrom: new THREE.Vector3(jx, by + 1.45, jz),
        lookTo: new THREE.Vector3(rx, by + 1.38, rz),
        jalalPose: 'talking',
        hazardFlash: true,
        subtitle: {
          speaker: 'জালাল চাচা',
          role: 'jalal',
          bn: 'কাইরো রে! আমি পালাইনি... ঝড়ের রাতে রহিমা খালা অসুস্থ বাচ্চা নিয়ে হাসপাতালে যাচ্ছিলেন, ঠিক তখনই চাকা আর লাইট নষ্ট হয়ে যায়।',
          en: 'Kairo! I never ran away... Rahima Khala was rushing a sick child to the hospital when the wheel and lights gave out.',
        },
      },
      {
        duration: 3.4,
        camFrom: new THREE.Vector3(rx + 2.2, by + 1.52, rz + 2.1),
        camTo: new THREE.Vector3(rx + 1.2, by + 1.48, rz + 1.5),
        lookFrom: new THREE.Vector3(rx, by + 1.35, rz),
        lookTo: new THREE.Vector3(jx, by + 1.4, jz),
        rahimaPose: 'talking',
        hazardFlash: true,
        subtitle: {
          speaker: 'রহিমা খালা',
          role: 'rahima',
          bn: 'চাচার ফোনটা কাদায় পড়ে গিয়েছিল... তবু সারারাত আমাদের ফেলে যাননি, নিজের টাকায় পানি আর বিস্কুট কিনে খাইয়েছেন!',
          en: 'His phone fell in the mud... yet he stayed all night guarding us and sharing food he bought himself!',
        },
      },
      {
        duration: 3.0,
        camFrom: new THREE.Vector3(jx - 1.5, by + 1.65, jz - 1.2),
        camTo: new THREE.Vector3(jx - 0.8, by + 1.58, jz - 0.6),
        lookFrom: new THREE.Vector3(bx - 1.2, by + 1.45, bz + 4.4),
        lookTo: new THREE.Vector3(bx - 1.2, by + 1.48, bz + 4.4),
        kairoPose: 'talking',
        jalalPose: 'wave',
        hazardFlash: true,
        subtitle: {
          speaker: PLAYER_NAME,
          role: 'player',
          bn: 'চাচা, কবির ভাইয়ের স্পেয়ার বোল্ট এনেছি — এখনই বাসটা ঠিক করে সবাইকে টার্মিনালে পৌঁছে দেব!',
          en: "Chacha, I brought Kabir's spare bolt — let's fix the bus and get everyone safely back!",
        },
      },
    ]);
  }

  private enterDriveReturn(): void {
    this.busProp.group.visible = false;
    this.jalalRig.group.visible = false;
    this.rahimaRig.group.visible = false;
    this.missionBusVehicleId = this.host.spawnMissionBus(this.busSpot.x, this.busSpot.z, this.busYaw);
    this.phase = 'drive_return';
    this.setObjective(
      this.returnBaySpot.x,
      this.returnBaySpot.z,
      0x10b981,
      'কুমিল্লা বাস টার্মিনাল',
      'Cumilla Bus Terminal',
    );
    this.host.onHudDirty();
  }

  private triggerEndingCutscene(): void {
    this.host.exitVehicleIfDriving();
    this.host.removeMissionBus();
    this.missionBusVehicleId = null;

    const tx = this.returnBaySpot.x;
    const tz = this.returnBaySpot.z;
    const ty = this.host.getGroundHeight(tx, tz);

    this.busProp.group.position.set(tx - 1.4, ty, tz - 1.2);
    this.busProp.group.rotation.set(0, Math.PI * 0.1, 0);
    this.busProp.group.visible = true;
    this.headlightCone.visible = true;

    this.host.setPlayerPosition(tx + 2.2, tz + 1.8);
    this.placeRig(this.jalalRig, tx + 3.2, tz + 0.6, -Math.PI * 0.4);
    this.placeRig(this.rafiRig, tx + 4.4, tz + 2.0, -Math.PI * 0.72);
    this.placeRig(this.rahimaRig, tx + 1.8, tz - 0.5, 0.35);
    this.jalalRig.group.visible = true;
    this.rafiRig.group.visible = true;
    this.rahimaRig.group.visible = true;
    this.host.setPlayerYaw(Math.atan2(3.2 - 2.2, 0.6 - 1.8));

    this.objectiveMarker.group.visible = false;
    this.host.setWaypoint(null, true);
    this.host.playCinematicMood('emotional');

    this.startCutscene('ending_cutscene', 'SAFE RETURN', [
      {
        duration: 3.6,
        camFrom: new THREE.Vector3(tx + 10.5, ty + 4.8, tz + 9.0),
        camTo: new THREE.Vector3(tx + 6.4, ty + 2.5, tz + 5.8),
        lookFrom: new THREE.Vector3(tx + 1.0, ty + 1.5, tz),
        lookTo: new THREE.Vector3(tx + 2.6, ty + 1.45, tz + 1.0),
        rafiPose: 'wave',
        headlightOn: true,
        subtitle: {
          speaker: 'কুমিল্লা বাস টার্মিনাল',
          role: 'clue',
          bn: 'সুরক্ষিতভাবে ফিরে এসেছে "মেঘনা এক্সপ্রেস" — আর সাথে অক্ষত জালাল চাচা!',
          en: 'The Meghna Express returns safely to Cumilla Bus Terminal — with Jalal Chacha unharmed.',
        },
      },
      {
        duration: 3.4,
        camFrom: new THREE.Vector3(tx + 5.8, ty + 1.72, tz + 4.2),
        camTo: new THREE.Vector3(tx + 4.6, ty + 1.62, tz + 3.2),
        lookFrom: new THREE.Vector3(tx + 3.6, ty + 1.48, tz + 1.2),
        lookTo: new THREE.Vector3(tx + 3.2, ty + 1.5, tz + 0.8),
        rafiPose: 'talking',
        jalalPose: 'wave',
        headlightOn: true,
        subtitle: {
          speaker: 'রাফি ভাই',
          role: 'rafi',
          bn: 'আলহামদুলিল্লাহ! আমি ভেবেছিলাম বাসটা চিরতরে হারিয়ে গেছে... কাইরো, তুই আজ পুরো টার্মিনালটাকে বাঁচিয়ে দিলি!',
          en: 'Thank God! I thought we lost him for good... Kairo, you saved the entire terminal today!',
        },
      },
      {
        duration: 3.6,
        camFrom: new THREE.Vector3(tx + 1.4, ty + 1.62, tz + 3.2),
        camTo: new THREE.Vector3(tx + 2.0, ty + 1.54, tz + 2.4),
        lookFrom: new THREE.Vector3(tx + 3.2, ty + 1.48, tz + 0.6),
        lookTo: new THREE.Vector3(tx + 3.2, ty + 1.5, tz + 0.6),
        jalalPose: 'talking',
        headlightOn: true,
        subtitle: {
          speaker: 'জালাল চাচা',
          role: 'jalal',
          bn: 'তুই আমার শুধু পরিচিত না কাইরো, তুই আমার ছেলের মতো। মানুষের পাশে দাঁড়ানোই আসল শক্তি।',
          en: "You're not just a friend, Kairo — you're like a son to me. Standing by people is real strength.",
        },
      },
      {
        duration: 2.8,
        camFrom: new THREE.Vector3(tx + 5.2, ty + 2.4, tz + 5.2),
        camTo: new THREE.Vector3(tx + 9.5, ty + 6.8, tz + 11.5),
        lookFrom: new THREE.Vector3(tx + 2.8, ty + 1.5, tz + 1.0),
        lookTo: new THREE.Vector3(tx + 1.5, ty + 1.2, tz - 0.5),
        jalalPose: 'wave',
        rafiPose: 'wave',
        headlightOn: true,
        subtitle: {
          speaker: PLAYER_NAME,
          role: 'player',
          bn: 'ভালো থাকবেন চাচা — এই শহরটা আমাদের সবার।',
          en: 'Stay well, Chacha — this city belongs to all of us.',
        },
      },
    ]);
  }

  private enterCompleted(): void {
    this.phase = 'completed';
    this.phaseTimer = 0;
    const firstTime = !this.hasClaimedFirstReward;
    this.completed = true;
    this.hasClaimedFirstReward = true;
    this.isReplay = !firstTime;

    this.host.awardReward(
      firstTime ? FIRST_REWARD_TAKA : REPLAY_REWARD_TAKA,
      firstTime ? FIRST_REWARD_XP : REPLAY_REWARD_XP,
      firstTime ? FIRST_REWARD_REP : REPLAY_REWARD_REP,
    );
    this.host.playMissionComplete();
    this.host.saveGame();
    this.host.onHudDirty();
  }

  private cleanupEntities(): void {
    this.objectiveMarker.group.visible = false;
    this.rafiRig.group.visible = false;
    this.helperRig.group.visible = false;
    this.jalalRig.group.visible = false;
    this.rahimaRig.group.visible = false;
    this.slipProp.visible = false;
    this.receiptProp.visible = false;
    this.keyringProp.visible = false;
    this.busProp.group.visible = false;
    this.headlightCone.visible = false;
    if (this.missionBusVehicleId) {
      this.host.removeMissionBus();
      this.missionBusVehicleId = null;
    }
    this.shots = [];
    this.activeCutsceneLabel = null;
    this.dialogueScript = [];
    this.dialogueIndex = 0;
  }

  public update(
    dt: number,
    elapsed: number,
    ctx: {
      isPlaying: boolean;
      playerDead: boolean;
      isDriving: boolean;
      inActivity: boolean;
      otherMissionActive: boolean;
      inShop: boolean;
      playerX: number;
      playerZ: number;
    },
  ): void {
    this.worldElapsed = elapsed;

    // Pulse markers cheaply
    if (this.startMarker.group.visible) {
      const s = 1 + Math.sin(elapsed * 3.2) * 0.08;
      this.startMarker.ring.scale.set(s, 1, s);
      if (this.startMarker.badge) this.startMarker.badge.position.y = 2.5 + Math.sin(elapsed * 2.5) * 0.14;
    }
    if (this.objectiveMarker.group.visible) {
      const s = 1 + Math.sin(elapsed * 3.5) * 0.08;
      this.objectiveMarker.ring.scale.set(s, 1, s);
    }

    if (!ctx.isPlaying || ctx.playerDead) return;

    if (this.phase === 'idle') {
      const show = !this.completed && !ctx.inActivity && !ctx.otherMissionActive;
      this.startMarker.group.visible = show;
      if (!show || ctx.inShop) return;

      const dist = Math.hypot(ctx.playerX - this.startSpot.x, ctx.playerZ - this.startSpot.z);
      if (dist <= 2.4) {
        if (ctx.isDriving) {
          if (elapsed - this.lastDrivePromptAt > 4.0) {
            this.lastDrivePromptAt = elapsed;
            this.host.showToast('মিশন শুরু করতে গাড়ি থেকে নামুন');
          }
        } else {
          this.beginMission(false);
        }
      }
      return;
    }

    this.phaseTimer += dt;
    if (this.phase !== 'completed') this.elapsedSec += dt;

    // Hazard light pulse while hidden bus prop is visible
    if (this.busProp.group.visible) {
      const flash = this.phase === 'repair_bus' || this.phase === 'reveal_cutscene'
        ? Math.sin(elapsed * 6.5) > 0
        : false;
      this.hazardGlowL.visible = flash;
      this.hazardGlowR.visible = flash;
    }

    // Active cutscene playback
    if (this.isCinematicActive() && this.phase !== 'completed' && this.shots.length > 0) {
      const shot = this.shots[Math.min(this.shotIndex, this.shots.length - 1)];
      this.shotTimer += dt;
      this.cutsceneElapsed += dt;

      if (this.rafiRig.group.visible) {
        animateCharacterRig(this.rafiRig, 0, true, false, elapsed, dt, 0, false, 0, shot.rafiPose === 'talking' ? 'talking' : 'none');
      }
      if (this.jalalRig.group.visible) {
        animateCharacterRig(this.jalalRig, 0, true, false, elapsed, dt, 0, false, 0, shot.jalalPose === 'talking' ? 'talking' : 'none');
      }
      if (this.rahimaRig.group.visible) {
        animateCharacterRig(this.rahimaRig, 0, true, false, elapsed, dt, 0, false, 0, shot.rahimaPose === 'talking' ? 'talking' : 'none');
      }
      if (typeof shot.headlightOn === 'boolean') {
        this.headlightCone.visible = shot.headlightOn;
      }

      if (this.shotTimer >= shot.duration) {
        this.advanceCutsceneShot();
      }
      return;
    }

    // Idle character animations for active NPCs
    if (this.rafiRig.group.visible) animateCharacterRig(this.rafiRig, 0, true, false, elapsed, dt);
    if (this.helperRig.group.visible) animateCharacterRig(this.helperRig, 0, true, false, elapsed, dt);
    if (this.jalalRig.group.visible) animateCharacterRig(this.jalalRig, 0, true, false, elapsed, dt);
    if (this.rahimaRig.group.visible) animateCharacterRig(this.rahimaRig, 0, true, false, elapsed, dt);

    // Subtle floating glow on active clue props
    if (this.slipProp.visible) this.slipProp.rotation.y = Math.sin(elapsed * 2.1) * 0.08;
    if (this.receiptProp.visible) this.receiptProp.rotation.y = Math.sin(elapsed * 1.9) * 0.06;

    // Proximity triggers for seamless mobile/desktop progression
    if (this.dialogueScript.length === 0) {
      if (this.phase === 'talk_helper' && Math.hypot(ctx.playerX - this.helperSpot.x, ctx.playerZ - this.helperSpot.z) < 2.8) {
        this.openDialogue(HELPER_DIALOGUE);
      } else if (this.phase === 'go_tea_stall' && Math.hypot(ctx.playerX - this.teaClueSpot.x, ctx.playerZ - this.teaClueSpot.z) < 3.0) {
        this.openDialogue(MAMA_DIALOGUE);
      } else if (this.phase === 'go_store' && Math.hypot(ctx.playerX - this.storeClueSpot.x, ctx.playerZ - this.storeClueSpot.z) < 3.0) {
        this.openDialogue(ARIF_DIALOGUE);
      } else if (this.phase === 'go_garage' && Math.hypot(ctx.playerX - this.garageSpot.x, ctx.playerZ - this.garageSpot.z) < 3.2) {
        this.openDialogue(KABIR_DIALOGUE);
      } else if (this.phase === 'go_keyring' && Math.hypot(ctx.playerX - this.keyringSpot.x, ctx.playerZ - this.keyringSpot.z) < 3.6) {
        this.triggerKeyringCutscene();
      } else if (this.phase === 'find_bus' && Math.hypot(ctx.playerX - this.busSpot.x, ctx.playerZ - this.busSpot.z) < 8.5) {
        this.triggerRevealCutscene();
      } else if (this.phase === 'drive_return' && Math.hypot(ctx.playerX - this.returnBaySpot.x, ctx.playerZ - this.returnBaySpot.z) < 7.2) {
        this.triggerEndingCutscene();
      }
    }
  }

  public updateCamera(camera: THREE.PerspectiveCamera, dt: number): void {
    if (this.phase === 'completed') {
      const tx = this.returnBaySpot.x;
      const tz = this.returnBaySpot.z;
      const ty = this.host.getGroundHeight(tx, tz);
      const a = this.worldElapsed * 0.22;
      this.scratchCamPos.set(tx + Math.cos(a) * 12, ty + 6.5, tz + Math.sin(a) * 12);
      this.scratchCamLook.set(tx + 2.5, ty + 1.4, tz + 1.0);
      camera.position.lerp(this.scratchCamPos, 1 - Math.exp(-3.5 * dt));
      camera.lookAt(this.scratchCamLook);
      return;
    }

    if (this.shots.length === 0) return;
    const shot = this.shots[Math.min(this.shotIndex, this.shots.length - 1)];
    const u = easeInOut(Math.min(1, Math.max(0, this.shotTimer / Math.max(0.1, shot.duration))));
    this.scratchCamPos.lerpVectors(shot.camFrom, shot.camTo, u);
    this.scratchCamLook.lerpVectors(shot.lookFrom, shot.lookTo, u);
    const damp = 1 - Math.exp(-7.5 * dt);
    camera.position.lerp(this.scratchCamPos, damp);
    camera.lookAt(this.scratchCamLook);
  }

  public getHudState(playerX: number, playerZ: number, otherActive: boolean): MissingBusHudState {
    const active = this.phase !== 'idle';
    let step = 0;
    let objectiveBn = '';
    let objectiveEn = '';
    let target: { x: number; z: number; colorHex: string; labelBn: string } | null = null;

    switch (this.phase) {
      case 'talk_helper':
        step = 1;
        objectiveBn = 'হেলপার করিমের সাথে কথা বলুন';
        objectiveEn = 'Talk to Helper Karim at the bus stand.';
        target = { x: this.helperSpot.x, z: this.helperSpot.z, colorHex: '#38bdf8', labelBn: 'হেলপার করিম' };
        break;
      case 'go_tea_stall':
        step = 2;
        objectiveBn = 'মামার চায়ের দোকানে খোঁজ নিন';
        objectiveEn = "Investigate Mama's Tea Stall.";
        target = { x: this.teaClueSpot.x, z: this.teaClueSpot.z, colorHex: '#f59e0b', labelBn: 'মামার চায়ের দোকান' };
        break;
      case 'go_store':
        step = 3;
        objectiveBn = 'আরিফ জেনারেল স্টোরে যান';
        objectiveEn = 'Check Arif General Store for clues.';
        target = { x: this.storeClueSpot.x, z: this.storeClueSpot.z, colorHex: '#38bdf8', labelBn: 'আরিফ জেনারেল স্টোর' };
        break;
      case 'go_garage':
        step = 4;
        objectiveBn = 'সিটি গ্যারেজে কবিরের সাথে কথা বলুন';
        objectiveEn = 'Ask Kabir at City Garage.';
        target = { x: this.garageSpot.x, z: this.garageSpot.z, colorHex: '#38bdf8', labelBn: 'সিটি গ্যারেজ' };
        break;
      case 'go_keyring':
        step = 5;
        objectiveBn = 'পুকুরপাড়ের রাস্তায় সূত্র খুঁজুন';
        objectiveEn = 'Search the east pondside road.';
        target = { x: this.keyringSpot.x, z: this.keyringSpot.z, colorHex: '#f59e0b', labelBn: 'টায়ারের দাগ' };
        break;
      case 'find_bus':
        step = 6;
        objectiveBn = 'দক্ষিণ পুকুরপাড়ে বাসটি খুঁজুন';
        objectiveEn = 'Follow the tracks to the missing bus.';
        target = { x: this.busSpot.x, z: this.busSpot.z, colorHex: '#f59e0b', labelBn: 'নিখোঁজ বাস' };
        break;
      case 'repair_bus':
        step = 7;
        objectiveBn = 'জালাল চাচার বাসটি মেরামত করুন';
        objectiveEn = 'Repair the stranded bus.';
        target = { x: this.busSpot.x, z: this.busSpot.z, colorHex: '#10b981', labelBn: 'মেরামত' };
        break;
      case 'drive_return':
        step = 8;
        objectiveBn = 'বাসটি কুমিল্লা বাস টার্মিনালে ফিরিয়ে নিন';
        objectiveEn = 'Drive the bus back to Cumilla Bus Terminal.';
        target = { x: this.returnBaySpot.x, z: this.returnBaySpot.z, colorHex: '#10b981', labelBn: 'বাস টার্মিনাল' };
        break;
      case 'completed':
        step = TOTAL_STEPS;
        objectiveBn = 'মিশন সম্পন্ন';
        objectiveEn = 'Mission complete';
        break;
      default:
        break;
    }

    const activeShot =
      this.isCinematicActive() && this.phase !== 'completed' && this.shots.length > 0
        ? this.shots[Math.min(this.shotIndex, this.shots.length - 1)]
        : null;

    const nearRepairBus =
      this.phase === 'repair_bus' &&
      Math.hypot(playerX - this.busSpot.x, playerZ - this.busSpot.z) <= 6.2;

    const dialogueEntry =
      this.dialogueScript.length > 0
        ? this.dialogueScript[Math.min(this.dialogueIndex, this.dialogueScript.length - 1)]
        : null;

    return {
      id: MISSING_BUS_MISSION_ID,
      titleEn: MISSION_TITLE_EN,
      titleBn: MISSION_TITLE_BN,
      phase: this.phase,
      active,
      completed: this.completed,
      showStartMarker: !active && !this.completed && !otherActive,
      startX: this.startSpot.x,
      startZ: this.startSpot.z,
      step,
      totalSteps: TOTAL_STEPS,
      cluesFound: this.cluesFound,
      cluesTotal: 3,
      repairStep: this.repairStep,
      repairTotal: REPAIR_STEPS.length,
      nearRepairBus,
      repairLabelBn: nearRepairBus ? REPAIR_STEPS[Math.min(this.repairStep, REPAIR_STEPS.length - 1)] : null,
      objectiveBn,
      objectiveEn,
      distanceMeters: target ? Math.round(Math.hypot(target.x - playerX, target.z - playerZ)) : null,
      objectiveTarget: target,
      inputLocked: this.isInputLocked(),
      cinematicActive: this.isCinematicActive(),
      cutsceneProgress:
        this.totalCutsceneDuration > 0
          ? Math.min(1, this.cutsceneElapsed / this.totalCutsceneDuration)
          : 0,
      cutsceneLabel: this.activeCutsceneLabel,
      subtitle: activeShot?.subtitle ?? null,
      dialogue: dialogueEntry
        ? {
            speaker: dialogueEntry.speaker,
            role: dialogueEntry.role,
            bn: dialogueEntry.bn,
            en: dialogueEntry.en,
            index: this.dialogueIndex + 1,
            total: this.dialogueScript.length,
          }
        : null,
      missionBusVehicleId: this.missionBusVehicleId,
      elapsedSec: Math.round(this.elapsedSec),
      rewardTaka: this.isReplay ? REPLAY_REWARD_TAKA : FIRST_REWARD_TAKA,
      rewardXp: this.isReplay ? REPLAY_REWARD_XP : FIRST_REWARD_XP,
      rewardRep: this.isReplay ? REPLAY_REWARD_REP : FIRST_REWARD_REP,
      isReplay: this.isReplay,
    };
  }

  public dispose(): void {
    this.host.stopCinematicMood();
    this.cleanupEntities();
    // Owned markers and clue props can be fully disposed
    [
      this.startMarker.group,
      this.objectiveMarker.group,
      this.slipProp,
      this.receiptProp,
      this.keyringProp,
    ].forEach((obj) => {
      this.scene.remove(obj);
      disposeTree(obj);
    });
    // Shared-material rigs and bus model: remove from scene only
    [
      this.rafiRig.group,
      this.helperRig.group,
      this.jalalRig.group,
      this.rahimaRig.group,
      this.busProp.group,
    ].forEach((obj) => {
      this.scene.remove(obj);
    });
    // Dispose owned headlight cone and hazard glow meshes attached to busProp
    this.hazardGlowL.geometry.dispose();
    (this.hazardGlowL.material as THREE.Material).dispose();
    this.headlightCone.geometry.dispose();
    (this.headlightCone.material as THREE.Material).dispose();
    this.beamTex.dispose();
    this.badgeTex.dispose();
  }
}
