import * as THREE from 'three';
import { findClearGroundSpot, GANG_FACTION_MAP } from './gangSystem';
import { MaterialLibrary } from './materials';
import { animateCharacterRig, CharacterRig, createCharacterModel } from './models';
import { slideAgainstColliders } from './policeSystem';
import {
  BoxCollider,
  PLAYER_NAME,
  StoryMissionBlip,
  StoryMissionChoiceState,
  StoryMissionDialogueLine,
  StoryMissionHudState,
  StoryMissionPhase,
  StoryMissionResolution,
  TargetNpcHudInfo,
  WaypointTarget,
} from './types';
import { WORLD_BOUNDS } from './worldMapData';

const MISSION_ID = 'story_01_first_move';
const MISSION_TITLE_EN = 'THE FIRST MOVE';
const MISSION_TITLE_BN = 'প্রথম পদক্ষেপ';
const TOTAL_STEPS = 7;

const FIRST_REWARD_TAKA = 2500;
const FIRST_REWARD_XP = 150;
const FIRST_REWARD_REP = 50;
const REPLAY_REWARD_TAKA = 0;
const REPLAY_REWARD_XP = 50;
const REPLAY_REWARD_REP = 15;

const INTRO_AUTO_DURATION = 5.4;

interface DialogueEntry {
  speaker: string;
  role: 'green' | 'player' | 'red';
  bn: string;
  en: string;
}

interface RivalActor {
  id: string;
  nameBn: string;
  roleLabelBn: string;
  rig: CharacterRig;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackCooldown: number;
  punchTimer: number;
  knockedDown: boolean;
  knockTimer: number;
  defeated: boolean;
  retreatDirX: number;
  retreatDirZ: number;
  lastHitAt: number;
}

interface GuideActor {
  rig: CharacterRig;
  x: number;
  z: number;
  yaw: number;
  waypointIdx: number;
  stuckTimer: number;
  lastCheckX: number;
  lastCheckZ: number;
  attackCooldown: number;
  punchTimer: number;
  meetTimer: number;
}

export interface MissionCombatHitResult {
  hit: boolean;
  hitCount: number;
  hitPos: THREE.Vector3;
  defeatedAny: boolean;
  targetNameBn: string;
}

export interface FirstMoveMissionHost {
  getGroundHeight: (x: number, z: number) => number;
  getPlayerPosition: () => THREE.Vector3;
  getPlayerYaw: () => number;
  setPlayerYaw: (yaw: number) => void;
  exitVehicleIfDriving: () => void;
  damagePlayer: (rawDamage: number, attackerNameBn: string) => void;
  spawnHitBurst: (pos: THREE.Vector3) => void;
  addCameraShake: (amount: number) => void;
  awardReward: (taka: number, xp: number, rep: number) => void;
  markStoryMissionOneDone: () => void;
  setWaypoint: (target: WaypointTarget | null, silent?: boolean) => void;
  showToast: (msg: string) => void;
  playMissionStart: () => void;
  playMissionComplete: () => void;
  playCheckpoint: () => void;
  playPunchImpact: () => void;
  saveGame: () => void;
  onHudDirty: () => void;
}

export const INITIAL_STORY_MISSION_HUD: StoryMissionHudState = {
  id: MISSION_ID,
  titleEn: MISSION_TITLE_EN,
  titleBn: MISSION_TITLE_BN,
  phase: 'idle',
  active: false,
  completed: false,
  showStartMarker: true,
  startX: 14.5,
  startZ: 27.5,
  step: 0,
  totalSteps: TOTAL_STEPS,
  objectiveBn: '',
  objectiveEn: '',
  hintBn: null,
  hintEn: null,
  distanceMeters: null,
  objectiveTarget: null,
  rivalsRemaining: 0,
  rivalsTotal: 0,
  blips: [],
  inputLocked: false,
  cinematicActive: false,
  introProgress: 0,
  dialogue: null,
  choice: null,
  resolution: null,
  elapsedSec: 0,
  rewardTaka: FIRST_REWARD_TAKA,
  rewardXp: FIRST_REWARD_XP,
  rewardRep: FIRST_REWARD_REP,
  isReplay: false,
};

const TEA_DIALOGUE: readonly DialogueEntry[] = [
  {
    speaker: 'সাজিদ (গ্রিন স্কোয়াড)',
    role: 'green',
    bn: `এই যে ${PLAYER_NAME}! ভালো সময়েই এলে। মামার দোকানে এক কাপ চা খেতে এসেছিলাম, ঠিক তখনই একটা খারাপ খবর পেলাম।`,
    en: `Hey ${PLAYER_NAME}! Good timing. Stopped by Mama's stall for tea and just heard some bad news.`,
  },
  {
    speaker: PLAYER_NAME,
    role: 'player',
    bn: 'কী হয়েছে সাজিদ ভাই? আমাদের পাড়ায় আবার কোনো ঝামেলা?',
    en: 'What happened, Sajid? Trouble in our neighborhood again?',
  },
  {
    speaker: 'সাজিদ (গ্রিন স্কোয়াড)',
    role: 'green',
    bn: 'মেট্রো সুপার মার্কেটের সামনে কয়েকজন রেড টাইগার্স ছেলে এসে দোকানদারদের ভয় দেখাচ্ছে আর পথচারীদের বিরক্ত করছে।',
    en: 'A few Red Tigers showed up outside Metro Supermarket — hassling shopkeepers and pushing folks around.',
  },
  {
    speaker: 'সাজিদ (গ্রিন স্কোয়াড)',
    role: 'green',
    bn: 'চলো আমার সাথে যাই। আগে শান্তভাবে কথা বলবো—না শুনলে নিজেদের পাড়া নিজেরাই সামলাবো।',
    en: "Come with me. We'll talk it out calmly first — and if they won't listen, we stand our ground.",
  },
];

const RIVAL_DIALOGUE: readonly DialogueEntry[] = [
  {
    speaker: 'রিপন (রেড টাইগার্স)',
    role: 'red',
    bn: 'আরে বাহ, সবুজ জার্সি পরে কে এসেছে! এই মার্কেট এখন থেকে আমাদের আড্ডা—তোমরা এখানে নাক গলাবে না।',
    en: "Well look who showed up in green. This market's our turf now — stay out of our way.",
  },
  {
    speaker: 'সাজিদ (গ্রিন স্কোয়াড)',
    role: 'green',
    bn: 'রিপন, সীমা ছাড়াস না। এই বাজার সদর মোড়ের সাধারণ মানুষের—এখানে দাদাগিরি চলবে না।',
    en: "Don't push your luck, Ripon. This market belongs to local folks — no bullying here.",
  },
  {
    speaker: PLAYER_NAME,
    role: 'player',
    bn: 'আমরা অকারণে ঝামেলা চাই না, রিপন। কিন্তু পাড়ার মানুষদেরও একা ছাড়বো না।',
    en: "We don't want pointless trouble, Ripon. But we're not leaving our neighborhood alone either.",
  },
];

const OUTRO_PEACEFUL: readonly DialogueEntry[] = [
  {
    speaker: 'সাজিদ (গ্রিন স্কোয়াড)',
    role: 'green',
    bn: `দারুণ মাথা ঠান্ডা রেখেছো, ${PLAYER_NAME}! কোনো ঝামেলা ছাড়াই ওদের ফিরিয়ে দিলে। পুরো সদর মোড় আজ তোমার কথা বলবে।`,
    en: `Cool head out there, ${PLAYER_NAME}! You got them to leave without a single punch thrown. The whole block will hear about this.`,
  },
  {
    speaker: PLAYER_NAME,
    role: 'player',
    bn: 'এটা তো মাত্র শুরু, সাজিদ ভাই। আমাদের পাড়া আর গ্রিন স্কোয়াডকে আমরা আরও শক্তিশালী করবো।',
    en: "This is only the beginning, Sajid. We'll make our block and Green Squad even stronger.",
  },
];

const OUTRO_CONFRONTATION: readonly DialogueEntry[] = [
  {
    speaker: 'সাজিদ (গ্রিন স্কোয়াড)',
    role: 'green',
    bn: `দারুণ সাহস দেখিয়েছো, ${PLAYER_NAME}! রেড টাইগার্স বুঝে গেছে সদর মোড়ের গ্রিন স্কোয়াডের সাথে পাঙ্গা নেওয়া সহজ নয়।`,
    en: `Pure courage out there, ${PLAYER_NAME}! Red Tigers just learned you don't mess with Green Squad on Sadar Mor.`,
  },
  {
    speaker: PLAYER_NAME,
    role: 'player',
    bn: 'এটা তো মাত্র শুরু, সাজিদ ভাই। আমাদের পাড়া আর গ্রিন স্কোয়াডকে আমরা আরও শক্তিশালী করবো।',
    en: "This is only the beginning, Sajid. We'll make our block and Green Squad even stronger.",
  },
];

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function createBeamGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 128, 0, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.62)');
    grad.addColorStop(0.42, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMissionBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    // Soft outer halo
    const glow = ctx.createRadialGradient(64, 64, 28, 64, 64, 60);
    glow.addColorStop(0, 'rgba(245, 158, 11, 0.55)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    // Crisp outer rim
    ctx.fillStyle = '#0c0a09';
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.fill();

    // Gold disc
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(64, 64, 37, 0, Math.PI * 2);
    ctx.fill();

    // White ring stroke
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 37, 0, Math.PI * 2);
    ctx.stroke();

    // Bold "M" letter
    ctx.fillStyle = '#0c0a09';
    ctx.font = '900 50px "Barlow Condensed", "Impact", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', 64, 67);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface RingMarkerRig {
  group: THREE.Group;
  ring: THREE.Mesh;
  disc: THREE.Mesh;
  beam: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  discMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
  badge?: THREE.Sprite;
}

function createRingMarker(
  beamTex: THREE.CanvasTexture,
  colorHex: number,
  radius: number,
  badgeTex?: THREE.CanvasTexture,
): RingMarkerRig {
  const group = new THREE.Group();

  const ringGeo = new THREE.TorusGeometry(radius, 0.085, 10, 40);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.1;
  group.add(ring);

  const discGeo = new THREE.CircleGeometry(radius - 0.08, 32);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.y = 0.05;
  group.add(disc);

  const beamGeo = new THREE.CylinderGeometry(radius * 0.78, radius * 0.96, 4.8, 24, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    map: beamTex,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.y = 2.4;
  group.add(beam);

  let badge: THREE.Sprite | undefined;
  if (badgeTex) {
    const spriteMat = new THREE.SpriteMaterial({
      map: badgeTex,
      transparent: true,
      depthWrite: false,
    });
    badge = new THREE.Sprite(spriteMat);
    badge.scale.set(1.5, 1.5, 1);
    badge.position.y = 2.55;
    group.add(badge);
  }

  return { group, ring, disc, beam, ringMat, discMat, beamMat, badge };
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) m.dispose();
      } else {
        obj.material.dispose();
      }
    } else if (obj instanceof THREE.Sprite) {
      obj.material.dispose();
    }
  });
}

export class FirstMoveMissionController {
  private readonly scene: THREE.Scene;
  private readonly colliders: readonly BoxCollider[];
  private readonly host: FirstMoveMissionHost;

  private readonly beamTex: THREE.CanvasTexture;
  private readonly badgeTex: THREE.CanvasTexture;
  private readonly startMarker: RingMarkerRig;
  private readonly objectiveMarker: RingMarkerRig;
  private readonly guideArrow: THREE.Mesh;

  private readonly guide: GuideActor;
  private readonly rivals: RivalActor[] = [];

  private readonly startSpot = { x: 14.5, z: 27.5 };
  private readonly teaSpot = { x: 13.2, z: 11.2 };
  private readonly sajidWaitSpot = { x: 14.8, z: 10.6 };
  private readonly marketSpot = { x: 83.5, z: -31.5 };
  private readonly rivalAnchor = { x: 88.5, z: -34.0 };
  private readonly hideoutSpot = { x: 22.0, z: 18.0 };
  private readonly escortWaypoints: Array<{ x: number; z: number }> = [];

  private phase: StoryMissionPhase = 'idle';
  private completed = false;
  private hasClaimedFirstReward = false;
  private isReplay = false;
  private lastAwardedTaka = FIRST_REWARD_TAKA;
  private lastAwardedXp = FIRST_REWARD_XP;
  private lastAwardedRep = FIRST_REWARD_REP;
  private resolution: StoryMissionResolution = null;
  private elapsedSec = 0;
  private phaseTimer = 0;
  private lastDrivePromptAt = -99;
  private lastWaypointSyncX = -9999;
  private lastWaypointSyncZ = -9999;
  private waypointSyncTimer = 0;
  private worldElapsed = 0;

  private dialogueScript: readonly DialogueEntry[] = [];
  private dialogueIndex = 0;
  private negotiationRound = 0;
  private negotiationFeedbackBn: string | null = null;
  private negotiationFeedbackEn: string | null = null;
  private hintBn: string | null = null;
  private hintEn: string | null = null;

  // Scratch vectors/objects (zero per-frame allocations)
  private readonly scratchSlide = { x: 0, z: 0, hit: false };
  private readonly scratchCamPos = new THREE.Vector3();
  private readonly scratchCamLook = new THREE.Vector3();
  private readonly scratchHitPos = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    mats: MaterialLibrary,
    colliders: readonly BoxCollider[],
    host: FirstMoveMissionHost,
  ) {
    this.scene = scene;
    this.colliders = colliders;
    this.host = host;

    // Resolve guaranteed obstacle-free coordinates matching the open world
    findClearGroundSpot(14.5, 27.5, 1.5, colliders, this.startSpot, true);
    // Guarantee the start marker never sits right on the default player spawn (10, 14)
    if (Math.hypot(this.startSpot.x - 10, this.startSpot.z - 14) < 8.5) {
      findClearGroundSpot(21.5, 29.0, 1.5, colliders, this.startSpot, true);
    }

    findClearGroundSpot(13.2, 11.2, 1.3, colliders, this.teaSpot, true);
    findClearGroundSpot(this.teaSpot.x + 1.8, this.teaSpot.z - 0.8, 1.0, colliders, this.sajidWaitSpot, true);
    findClearGroundSpot(83.5, -31.5, 1.5, colliders, this.marketSpot, true);
    findClearGroundSpot(88.5, -34.0, 1.5, colliders, this.rivalAnchor, true);
    findClearGroundSpot(22.0, 18.0, 1.4, colliders, this.hideoutSpot, true);

    // Safe road-side escort route from Sadar Mor Tea Stall to Metro Supermarket
    const rawRoute: Array<{ x: number; z: number; avoidRoads: boolean }> = [
      { x: 13.2, z: 8.4, avoidRoads: false },
      { x: 13.2, z: -7.4, avoidRoads: false },
      { x: 34.0, z: -7.4, avoidRoads: true },
      { x: 55.2, z: -7.4, avoidRoads: true },
      { x: 55.2, z: -22.0, avoidRoads: true },
      { x: 55.2, z: -31.5, avoidRoads: false },
      { x: 69.5, z: -31.5, avoidRoads: false },
      { x: this.marketSpot.x, z: this.marketSpot.z, avoidRoads: false },
    ];
    for (let i = 0; i < rawRoute.length; i++) {
      const pt = { x: rawRoute[i].x, z: rawRoute[i].z };
      findClearGroundSpot(rawRoute[i].x, rawRoute[i].z, 0.9, colliders, pt, rawRoute[i].avoidRoads);
      this.escortWaypoints.push(pt);
    }

    // Shared procedural textures & glowing 3D circular markers (zero PointLights)
    this.beamTex = createBeamGradientTexture();
    this.badgeTex = createMissionBadgeTexture();

    this.startMarker = createRingMarker(this.beamTex, 0xf59e0b, 1.85, this.badgeTex);
    this.startMarker.group.position.set(
      this.startSpot.x,
      host.getGroundHeight(this.startSpot.x, this.startSpot.z),
      this.startSpot.z,
    );
    scene.add(this.startMarker.group);

    this.objectiveMarker = createRingMarker(this.beamTex, 0x10b981, 2.05);
    this.objectiveMarker.group.visible = false;
    scene.add(this.objectiveMarker.group);

    // Subtle overhead diamond marker on Sajid during the escort walk
    const arrowGeo = new THREE.OctahedronGeometry(0.24, 0);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    this.guideArrow = new THREE.Mesh(arrowGeo, arrowMat);
    this.guideArrow.visible = false;
    scene.add(this.guideArrow);

    // Friendly Green Gang guide NPC: Sajid
    const guideRig = createCharacterModel(mats, {
      role: 'gang_member',
      variant: 2,
      gangColorHex: GANG_FACTION_MAP.green.colorNum,
    });
    guideRig.group.visible = false;
    scene.add(guideRig.group);
    this.guide = {
      rig: guideRig,
      x: this.sajidWaitSpot.x,
      z: this.sajidWaitSpot.z,
      yaw: 0,
      waypointIdx: 0,
      stuckTimer: 0,
      lastCheckX: this.sajidWaitSpot.x,
      lastCheckZ: this.sajidWaitSpot.z,
      attackCooldown: 0,
      punchTimer: 0,
      meetTimer: 0,
    };

    // 3 Rival Red Tigers troublemakers (beginner-friendly stats)
    const rivalSpecs = [
      { id: 'fm_ripon', nameBn: 'রিপন', roleLabelBn: 'রেড টাইগার্স লিডার', maxHp: 50, variant: 0, isLeader: true, ox: 0, oz: 0 },
      { id: 'fm_babu', nameBn: 'বাবু', roleLabelBn: 'রেড টাইগার্স', maxHp: 42, variant: 1, isLeader: false, ox: -2.0, oz: 1.4 },
      { id: 'fm_shamim', nameBn: 'শামীম', roleLabelBn: 'রেড টাইগার্স', maxHp: 42, variant: 3, isLeader: false, ox: 2.0, oz: 1.2 },
    ];
    for (let i = 0; i < rivalSpecs.length; i++) {
      const s = rivalSpecs[i];
      const rig = createCharacterModel(mats, {
        role: 'gang_member',
        variant: s.variant,
        gangColorHex: GANG_FACTION_MAP.red.colorNum,
        isGangLeader: s.isLeader,
      });
      rig.group.visible = false;
      scene.add(rig.group);
      this.rivals.push({
        id: s.id,
        nameBn: s.nameBn,
        roleLabelBn: s.roleLabelBn,
        rig,
        x: this.rivalAnchor.x + s.ox,
        z: this.rivalAnchor.z + s.oz,
        yaw: 0,
        hp: s.maxHp,
        maxHp: s.maxHp,
        speed: s.isLeader ? 3.2 : 3.0,
        damage: s.isLeader ? 6 : 5,
        attackCooldown: 0.9 + i * 0.35,
        punchTimer: 0,
        knockedDown: false,
        knockTimer: 0,
        defeated: false,
        retreatDirX: 0.72 + (i - 1) * 0.16,
        retreatDirZ: -0.68,
        lastHitAt: -999,
      });
    }
  }

  public isActive(): boolean {
    return this.phase !== 'idle';
  }

  public isCompleted(): boolean {
    return this.completed;
  }

  public isCombatActive(): boolean {
    return this.phase === 'confront_combat';
  }

  public isCinematicActive(): boolean {
    return this.phase === 'intro' || this.phase === 'completed';
  }

  public isInputLocked(): boolean {
    return (
      this.phase === 'intro' ||
      this.phase === 'tea_dialogue' ||
      this.phase === 'rival_dialogue' ||
      this.phase === 'choice' ||
      this.phase === 'negotiate' ||
      this.phase === 'outro_dialogue' ||
      this.phase === 'completed'
    );
  }

  public hasInteractiveDialogue(): boolean {
    return (
      this.phase === 'intro' ||
      this.phase === 'tea_dialogue' ||
      this.phase === 'rival_dialogue' ||
      this.phase === 'outro_dialogue' ||
      this.phase === 'completed'
    );
  }

  public getStartPosition(): { x: number; z: number } {
    return { x: this.startSpot.x, z: this.startSpot.z };
  }

  public resetForNewGame(): void {
    this.completed = false;
    this.hasClaimedFirstReward = false;
    this.isReplay = false;
    this.cleanupActiveEntities();
    this.phase = 'idle';
    this.resolution = null;
    this.startMarker.group.visible = true;
    this.host.onHudDirty();
  }

  public loadSaved(firstMoveCompleted?: boolean): void {
    this.cleanupActiveEntities();
    this.phase = 'idle';
    this.resolution = null;
    this.completed = Boolean(firstMoveCompleted);
    this.hasClaimedFirstReward = this.completed;
    this.isReplay = false;
    this.startMarker.group.visible = !this.completed;
    this.host.onHudDirty();
  }

  public replayMission(): boolean {
    if (this.phase !== 'idle') {
      return false;
    }
    this.beginMission(true);
    return true;
  }

  public abandonMission(): void {
    if (this.phase === 'idle') return;
    const wasReplay = this.isReplay;
    this.cleanupActiveEntities();
    this.phase = 'idle';
    this.resolution = null;
    this.completed = wasReplay ? true : false;
    this.startMarker.group.visible = !this.completed;
    this.host.setWaypoint(null, true);
    this.host.showToast('Mission cancelled');
    this.host.onHudDirty();
  }

  public cancelForInterruption(reasonBn: string): void {
    if (this.phase === 'idle' || this.phase === 'completed') return;
    const wasReplay = this.isReplay;
    this.cleanupActiveEntities();
    this.phase = 'idle';
    this.resolution = null;
    this.completed = wasReplay ? true : false;
    this.startMarker.group.visible = !this.completed;
    this.host.setWaypoint(null, true);
    this.host.showToast(reasonBn);
    this.host.onHudDirty();
  }

  public advanceDialogue(): void {
    if (this.phase === 'intro') {
      this.enterGoTeaStall();
      return;
    }
    if (this.phase === 'completed') {
      this.dismissComplete();
      return;
    }
    if (
      this.phase === 'tea_dialogue' ||
      this.phase === 'rival_dialogue' ||
      this.phase === 'outro_dialogue'
    ) {
      if (this.dialogueIndex + 1 < this.dialogueScript.length) {
        this.dialogueIndex += 1;
        this.host.onHudDirty();
      } else {
        this.finishCurrentDialogue();
      }
    }
  }

  public skipDialogue(): void {
    if (this.phase === 'intro') {
      this.enterGoTeaStall();
    } else if (this.phase === 'completed') {
      this.dismissComplete();
    } else if (
      this.phase === 'tea_dialogue' ||
      this.phase === 'rival_dialogue' ||
      this.phase === 'outro_dialogue'
    ) {
      this.finishCurrentDialogue();
    }
  }

  public selectChoice(choiceId: string): void {
    if (this.phase === 'choice') {
      if (choiceId === 'peaceful') {
        this.phase = 'negotiate';
        this.negotiationRound = 0;
        this.negotiationFeedbackBn = null;
        this.negotiationFeedbackEn = null;
        this.host.playCheckpoint();
        this.host.onHudDirty();
      } else if (choiceId === 'confront') {
        this.enterConfrontCombat();
      }
      return;
    }

    if (this.phase === 'negotiate') {
      if (this.negotiationRound === 0) {
        if (choiceId === 'neg_0_firm') {
          this.negotiationRound = 1;
          this.negotiationFeedbackBn = null;
          this.negotiationFeedbackEn = null;
          this.host.playCheckpoint();
          this.host.onHudDirty();
        } else if (choiceId === 'neg_0_bluff') {
          this.negotiationFeedbackBn = 'রিপন হেসে উড়িয়ে দিল—হুমকি না দিয়ে শান্ত ও দৃঢ় যুক্তি দাও।';
          this.negotiationFeedbackEn = 'Ripon scoffs — skip threats and give a calm, steady reason.';
          this.host.onHudDirty();
        } else if (choiceId === 'neg_switch_fight') {
          this.enterConfrontCombat();
        }
      } else if (this.negotiationRound === 1) {
        if (choiceId === 'neg_1_respect') {
          this.resolution = 'peaceful';
          this.host.playCheckpoint();
          this.host.showToast('রিপন ও তার দল শান্তভাবে সরে যেতে রাজি হয়েছে! · Rivals agreed to leave');
          this.enterRivalsRetreat();
        } else if (choiceId === 'neg_1_fight') {
          this.enterConfrontCombat();
        }
      }
    }
  }

  public dismissComplete(): void {
    if (this.phase !== 'completed') return;
    this.cleanupActiveEntities();
    this.phase = 'idle';
    this.startMarker.group.visible = false;
    this.host.onHudDirty();
  }

  private beginMission(replay: boolean): void {
    this.isReplay = replay;
    this.resolution = null;
    this.elapsedSec = 0;
    this.phaseTimer = 0;
    this.hintBn = null;
    this.hintEn = null;
    this.negotiationRound = 0;
    this.negotiationFeedbackBn = null;
    this.negotiationFeedbackEn = null;

    this.host.exitVehicleIfDriving();
    this.startMarker.group.visible = false;
    this.objectiveMarker.group.visible = false;
    this.guideArrow.visible = false;
    this.guide.rig.group.visible = false;
    for (let i = 0; i < this.rivals.length; i++) {
      this.rivals[i].rig.group.visible = false;
    }

    this.host.setWaypoint(null, true);
    this.phase = 'intro';
    this.host.playMissionStart();
    this.host.onHudDirty();
  }

  private enterGoTeaStall(): void {
    this.phase = 'go_tea_stall';
    this.phaseTimer = 0;
    this.hintBn = null;
    this.hintEn = null;

    // Position Sajid waiting near the tea stall
    this.guide.x = this.sajidWaitSpot.x;
    this.guide.z = this.sajidWaitSpot.z;
    this.guide.yaw = Math.atan2(this.teaSpot.x - this.guide.x, this.teaSpot.z - this.guide.z);
    this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
    this.guide.rig.group.visible = true;
    this.guideArrow.visible = true;

    this.setObjectiveRing(this.teaSpot.x, this.teaSpot.z, 0x10b981);
    this.syncWaypoint(this.teaSpot.x, this.teaSpot.z, 'মামার চায়ের দোকান', "Mama's Tea Stall", true);
    this.host.onHudDirty();
  }

  private enterMeetFriend(): void {
    this.phase = 'meet_friend';
    this.phaseTimer = 0;
    this.guide.meetTimer = 0;
    this.objectiveMarker.group.visible = false;
    this.host.playCheckpoint();
    this.host.onHudDirty();
  }

  private startDialogue(
    phase: 'tea_dialogue' | 'rival_dialogue' | 'outro_dialogue',
    script: readonly DialogueEntry[],
  ): void {
    this.host.exitVehicleIfDriving();
    this.phase = phase;
    this.phaseTimer = 0;
    this.dialogueScript = script;
    this.dialogueIndex = 0;
    this.hintBn = null;
    this.hintEn = null;
    this.objectiveMarker.group.visible = false;
    this.host.setWaypoint(null, true);
    this.host.onHudDirty();
  }

  private finishCurrentDialogue(): void {
    if (this.phase === 'tea_dialogue') {
      this.enterFollowGuide();
    } else if (this.phase === 'rival_dialogue') {
      this.phase = 'choice';
      this.phaseTimer = 0;
      this.host.onHudDirty();
    } else if (this.phase === 'outro_dialogue') {
      this.enterCompleted();
    }
  }

  private enterFollowGuide(): void {
    this.phase = 'follow_guide';
    this.phaseTimer = 0;
    this.guide.waypointIdx = 0;
    this.guide.stuckTimer = 0;
    this.guide.lastCheckX = this.guide.x;
    this.guide.lastCheckZ = this.guide.z;
    this.guide.rig.group.visible = true;
    this.guideArrow.visible = true;
    this.objectiveMarker.group.visible = false;
    this.hintBn = 'সাজিদের সাথে হাঁটুন বা দৌড়ান';
    this.hintEn = 'Stay with Sajid to the market';
    this.lastWaypointSyncX = -9999;
    this.lastWaypointSyncZ = -9999;
    this.syncWaypoint(this.guide.x, this.guide.z, 'সাজিদকে অনুসরণ করুন', 'Follow Sajid', true);
    this.host.playCheckpoint();
    this.host.onHudDirty();
  }

  private spawnRivalsAtMarket(): void {
    const offsets = [
      { ox: 0, oz: 0 },
      { ox: -2.1, oz: 1.5 },
      { ox: 2.1, oz: 1.2 },
    ];
    const tmp = { x: 0, z: 0 };
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      findClearGroundSpot(
        this.rivalAnchor.x + offsets[i].ox,
        this.rivalAnchor.z + offsets[i].oz,
        0.9,
        this.colliders,
        tmp,
        false,
      );
      r.x = tmp.x;
      r.z = tmp.z;
      r.yaw = Math.atan2(this.marketSpot.x - r.x, this.marketSpot.z - r.z);
      r.hp = r.maxHp;
      r.knockedDown = false;
      r.knockTimer = 0;
      r.defeated = false;
      r.punchTimer = 0;
      r.attackCooldown = 0.8 + i * 0.4;
      r.lastHitAt = -999;
      this.placeCharacterOnGround(r.rig, r.x, r.z, r.yaw);
      r.rig.group.visible = true;
    }
  }

  private enterConfrontCombat(): void {
    this.phase = 'confront_combat';
    this.phaseTimer = 0;
    this.resolution = 'confrontation';
    this.hintBn = '[J] বা পাঞ্চ বাটন দিয়ে প্রতিদ্বন্দ্বীদের হটাও · সাজিদ তোমাকে সাহায্য করছে';
    this.hintEn = 'Use [J] or punch to push rivals back — Sajid has your back';
    this.setObjectiveRing(this.rivalAnchor.x, this.rivalAnchor.z, 0xef4444);
    this.host.playCheckpoint();
    this.host.onHudDirty();
  }

  private enterRivalsRetreat(): void {
    this.phase = 'rivals_retreat';
    this.phaseTimer = 0;
    this.objectiveMarker.group.visible = false;
    this.hintBn = null;
    this.hintEn = null;
    this.host.onHudDirty();
  }

  private enterReturnHideout(): void {
    this.phase = 'return_hideout';
    this.phaseTimer = 0;
    for (let i = 0; i < this.rivals.length; i++) {
      this.rivals[i].rig.group.visible = false;
    }
    this.hintBn = 'হেঁটে বা যেকোনো গাড়িতে করে ফিরতে পারো';
    this.hintEn = 'Walk, sprint, or drive back to the hideout';
    this.guideArrow.visible = false;
    this.setObjectiveRing(this.hideoutSpot.x, this.hideoutSpot.z, 0x10b981);
    this.syncWaypoint(this.hideoutSpot.x, this.hideoutSpot.z, 'গ্রিন গ্যাং হাইডআউট', 'Green Gang Hideout', true);
    this.host.playCheckpoint();
    this.host.onHudDirty();
  }

  private enterCompleted(): void {
    this.phase = 'completed';
    this.phaseTimer = 0;
    this.objectiveMarker.group.visible = false;
    this.guideArrow.visible = false;
    this.host.setWaypoint(null, true);

    const firstTime = !this.hasClaimedFirstReward;
    const taka = firstTime ? FIRST_REWARD_TAKA : REPLAY_REWARD_TAKA;
    const xp = firstTime ? FIRST_REWARD_XP : REPLAY_REWARD_XP;
    const rep = firstTime ? FIRST_REWARD_REP : REPLAY_REWARD_REP;

    this.completed = true;
    this.hasClaimedFirstReward = true;
    this.isReplay = !firstTime;
    this.lastAwardedTaka = taka;
    this.lastAwardedXp = xp;
    this.lastAwardedRep = rep;

    this.host.awardReward(taka, xp, rep);
    this.host.markStoryMissionOneDone();
    this.host.playMissionComplete();
    this.host.saveGame();
    this.host.onHudDirty();
  }

  private cleanupActiveEntities(): void {
    this.objectiveMarker.group.visible = false;
    this.guideArrow.visible = false;
    this.guide.rig.group.visible = false;
    for (let i = 0; i < this.rivals.length; i++) {
      this.rivals[i].rig.group.visible = false;
    }
    this.dialogueScript = [];
    this.dialogueIndex = 0;
    this.hintBn = null;
    this.hintEn = null;
    this.negotiationFeedbackBn = null;
    this.negotiationFeedbackEn = null;
  }

  private setObjectiveRing(x: number, z: number, colorHex: number): void {
    this.objectiveMarker.ringMat.color.setHex(colorHex);
    this.objectiveMarker.discMat.color.setHex(colorHex);
    this.objectiveMarker.beamMat.color.setHex(colorHex);
    this.objectiveMarker.group.position.set(x, this.host.getGroundHeight(x, z), z);
    this.objectiveMarker.group.visible = true;
  }

  private syncWaypoint(x: number, z: number, labelBn: string, labelEn: string, force = false): void {
    if (!force && Math.hypot(x - this.lastWaypointSyncX, z - this.lastWaypointSyncZ) < 2.8) return;
    this.lastWaypointSyncX = x;
    this.lastWaypointSyncZ = z;
    this.host.setWaypoint({ x, z, labelBn, labelEn }, true);
  }

  private placeCharacterOnGround(rig: CharacterRig, x: number, z: number, yaw: number): void {
    rig.group.position.set(x, this.host.getGroundHeight(x, z), z);
    rig.group.rotation.set(0, yaw, 0);
  }

  private moveCharacterToward(
    curX: number,
    curZ: number,
    targetX: number,
    targetZ: number,
    speed: number,
    dt: number,
  ): { x: number; z: number; yaw: number; moved: boolean } {
    const dx = targetX - curX;
    const dz = targetZ - curZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05 || speed <= 0) {
      return { x: curX, z: curZ, yaw: dist >= 0.05 ? Math.atan2(dx, dz) : 0, moved: false };
    }
    const step = Math.min(dist, speed * dt);
    const nx = THREE.MathUtils.clamp(curX + (dx / dist) * step, WORLD_BOUNDS.minX + 3, WORLD_BOUNDS.maxX - 3);
    const nz = THREE.MathUtils.clamp(curZ + (dz / dist) * step, WORLD_BOUNDS.minZ + 3, WORLD_BOUNDS.maxZ - 3);
    slideAgainstColliders(curX, curZ, nx, nz, 0.45, this.colliders, this.scratchSlide);
    return {
      x: this.scratchSlide.x,
      z: this.scratchSlide.z,
      yaw: Math.atan2(dx, dz),
      moved: Math.hypot(this.scratchSlide.x - curX, this.scratchSlide.z - curZ) > 0.005,
    };
  }

  private pulseMarker(rig: RingMarkerRig, elapsed: number): void {
    if (!rig.group.visible) return;
    const s = 1 + Math.sin(elapsed * 3.4) * 0.08;
    rig.ring.scale.set(s, 1, s);
    rig.discMat.opacity = 0.18 + Math.sin(elapsed * 3.4) * 0.07;
    rig.beamMat.opacity = 0.34 + Math.sin(elapsed * 2.2) * 0.1;
    if (rig.badge) {
      rig.badge.position.y = 2.55 + Math.sin(elapsed * 2.6) * 0.16;
    }
  }

  public update(
    dt: number,
    elapsed: number,
    ctx: {
      isPlaying: boolean;
      playerDead: boolean;
      isDriving: boolean;
      inActivity: boolean;
      inStreetFood: boolean;
      inShop: boolean;
      playerX: number;
      playerZ: number;
    },
  ): void {
    this.worldElapsed = elapsed;
    this.pulseMarker(this.startMarker, elapsed);
    this.pulseMarker(this.objectiveMarker, elapsed);

    if (!ctx.isPlaying || ctx.playerDead) return;

    if (this.phase === 'idle') {
      const shouldShow = !this.completed && !ctx.inActivity;
      this.startMarker.group.visible = shouldShow;
      if (!shouldShow || ctx.inStreetFood || ctx.inShop) return;

      const dist = Math.hypot(ctx.playerX - this.startSpot.x, ctx.playerZ - this.startSpot.z);
      if (dist <= 2.35) {
        if (ctx.isDriving) {
          if (elapsed - this.lastDrivePromptAt > 4.2) {
            this.lastDrivePromptAt = elapsed;
            this.host.showToast('Exit vehicle to start mission');
          }
        } else {
          this.beginMission(false);
        }
      }
      return;
    }

    this.phaseTimer += dt;
    if (this.phase !== 'completed') {
      this.elapsedSec += dt;
    }

    // Update guide floating indicator
    if (this.guideArrow.visible && this.guide.rig.group.visible) {
      const gy = this.guide.rig.group.position.y;
      this.guideArrow.position.set(this.guide.x, gy + 2.32 + Math.sin(elapsed * 4.2) * 0.12, this.guide.z);
      this.guideArrow.rotation.y += dt * 2.6;
    }

    if (this.phase === 'intro') {
      if (this.phaseTimer >= INTRO_AUTO_DURATION) {
        this.enterGoTeaStall();
      }
      return;
    }

    if (this.phase === 'go_tea_stall') {
      // Sajid faces toward KAIRO and waves/idles calmly
      const lookYaw = Math.atan2(ctx.playerX - this.guide.x, ctx.playerZ - this.guide.z);
      this.guide.yaw += normalizeAngle(lookYaw - this.guide.yaw) * Math.min(1, dt * 6);
      this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
      animateCharacterRig(this.guide.rig, 0, true, false, elapsed, dt, 0, false, 0, 'none');

      const distTea = Math.hypot(ctx.playerX - this.teaSpot.x, ctx.playerZ - this.teaSpot.z);
      const distGuide = Math.hypot(ctx.playerX - this.guide.x, ctx.playerZ - this.guide.z);
      if (distTea <= 4.6 || distGuide <= 4.0) {
        this.enterMeetFriend();
      }
      return;
    }

    if (this.phase === 'meet_friend') {
      this.guide.meetTimer += dt;
      const dist = Math.hypot(ctx.playerX - this.guide.x, ctx.playerZ - this.guide.z);
      if (dist > 2.3 && this.guide.meetTimer < 2.6) {
        const res = this.moveCharacterToward(this.guide.x, this.guide.z, ctx.playerX, ctx.playerZ, 2.7, dt);
        this.guide.x = res.x;
        this.guide.z = res.z;
        this.guide.yaw = res.yaw;
        this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
        animateCharacterRig(this.guide.rig, res.moved ? 2.7 : 0, true, false, elapsed, dt);
      } else {
        const toPlayer = Math.atan2(ctx.playerX - this.guide.x, ctx.playerZ - this.guide.z);
        this.guide.yaw = toPlayer;
        this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
        this.host.setPlayerYaw(Math.atan2(this.guide.x - ctx.playerX, this.guide.z - ctx.playerZ));
        this.startDialogue('tea_dialogue', TEA_DIALOGUE);
      }
      return;
    }

    if (this.phase === 'tea_dialogue' || this.phase === 'outro_dialogue') {
      const currentLine = this.dialogueScript[this.dialogueIndex];
      const sajidTalking = currentLine?.role === 'green';
      const toPlayer = Math.atan2(ctx.playerX - this.guide.x, ctx.playerZ - this.guide.z);
      this.guide.yaw = toPlayer;
      this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
      animateCharacterRig(this.guide.rig, 0, true, false, elapsed, dt, 0, false, 0, sajidTalking ? 'talking' : 'none');
      return;
    }

    if (this.phase === 'follow_guide') {
      this.updateFollowGuide(dt, elapsed, ctx.playerX, ctx.playerZ);
      return;
    }

    if (this.phase === 'rival_dialogue' || this.phase === 'choice' || this.phase === 'negotiate') {
      const line = this.phase === 'rival_dialogue' ? this.dialogueScript[this.dialogueIndex] : null;
      const toRivals = Math.atan2(this.rivalAnchor.x - this.guide.x, this.rivalAnchor.z - this.guide.z);
      this.guide.yaw = toRivals;
      this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
      animateCharacterRig(
        this.guide.rig,
        0,
        true,
        false,
        elapsed,
        dt,
        0,
        false,
        0,
        line?.role === 'green' ? 'talking' : 'none',
      );

      for (let i = 0; i < this.rivals.length; i++) {
        const r = this.rivals[i];
        r.yaw = Math.atan2(ctx.playerX - r.x, ctx.playerZ - r.z);
        this.placeCharacterOnGround(r.rig, r.x, r.z, r.yaw);
        const pose = i === 0 && (line?.role === 'red' || this.phase === 'negotiate') ? 'talking' : 'none';
        animateCharacterRig(r.rig, 0, true, false, elapsed, dt, 0, false, 0, pose);
      }
      return;
    }

    if (this.phase === 'confront_combat') {
      this.updateConfrontCombat(dt, elapsed, ctx.playerX, ctx.playerZ);
      return;
    }

    if (this.phase === 'rivals_retreat') {
      for (let i = 0; i < this.rivals.length; i++) {
        const r = this.rivals[i];
        if (!r.rig.group.visible) continue;
        if (r.knockedDown) {
          animateCharacterRig(r.rig, 0, true, false, elapsed, dt, 0, true);
          continue;
        }
        const tx = r.x + r.retreatDirX * 6;
        const tz = r.z + r.retreatDirZ * 6;
        const res = this.moveCharacterToward(r.x, r.z, tx, tz, 4.1, dt);
        r.x = res.x;
        r.z = res.z;
        r.yaw = res.yaw;
        this.placeCharacterOnGround(r.rig, r.x, r.z, r.yaw);
        animateCharacterRig(r.rig, res.moved ? 4.1 : 0, true, false, elapsed, dt);
      }
      animateCharacterRig(this.guide.rig, 0, true, false, elapsed, dt);
      if (this.phaseTimer >= 2.2) {
        this.enterReturnHideout();
      }
      return;
    }

    if (this.phase === 'return_hideout') {
      this.updateReturnHideout(dt, elapsed, ctx.playerX, ctx.playerZ);
      return;
    }

    if (this.phase === 'completed') {
      const toPlayer = Math.atan2(ctx.playerX - this.guide.x, ctx.playerZ - this.guide.z);
      this.guide.yaw = toPlayer;
      this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
      animateCharacterRig(this.guide.rig, 0, true, false, elapsed, dt);
    }
  }

  private updateFollowGuide(dt: number, elapsed: number, playerX: number, playerZ: number): void {
    const playerToMarket = Math.hypot(playerX - this.marketSpot.x, playerZ - this.marketSpot.z);
    const playerToGuide = Math.hypot(playerX - this.guide.x, playerZ - this.guide.z);
    const guideToMarket = Math.hypot(this.guide.x - this.marketSpot.x, this.guide.z - this.marketSpot.z);

    // If player drove straight ahead to the market, bring Sajid up smoothly
    if (playerToMarket < 18 && playerToGuide > 38) {
      const catchSpot = { x: 75.0, z: -31.5 };
      findClearGroundSpot(75.0, -31.5, 1.0, this.colliders, catchSpot, false);
      this.guide.x = catchSpot.x;
      this.guide.z = catchSpot.z;
      this.guide.waypointIdx = this.escortWaypoints.length - 1;
    }

    // Arrival check
    if (guideToMarket < 3.4 && playerToMarket < 15.5) {
      this.spawnRivalsAtMarket();
      this.guideArrow.visible = false;
      this.host.setPlayerYaw(Math.atan2(this.rivalAnchor.x - playerX, this.rivalAnchor.z - playerZ));
      this.host.playCheckpoint();
      this.startDialogue('rival_dialogue', RIVAL_DIALOGUE);
      return;
    }

    const wp = this.escortWaypoints[Math.min(this.guide.waypointIdx, this.escortWaypoints.length - 1)];
    const distWp = Math.hypot(wp.x - this.guide.x, wp.z - this.guide.z);
    if (distWp < 2.2 && this.guide.waypointIdx < this.escortWaypoints.length - 1) {
      this.guide.waypointIdx += 1;
      this.guide.stuckTimer = 0;
    }

    let speed = 3.9;
    let waitingForPlayer = false;
    if (guideToMarket < 3.2) {
      speed = 0;
      waitingForPlayer = true;
      this.hintBn = 'সাজিদ মার্কেটের সামনে অপেক্ষা করছে';
      this.hintEn = 'Sajid is waiting outside the market';
    } else if (playerToMarket < guideToMarket - 4) {
      // Player is ahead — Sajid jogs briskly to catch up
      speed = 6.8;
      this.hintBn = 'মেট্রো সুপার মার্কেটের দিকে এগিয়ে যান';
      this.hintEn = 'Head toward Metro Supermarket';
    } else if (playerToGuide > 22) {
      speed = 0;
      waitingForPlayer = true;
      this.hintBn = 'সাজিদের কাছাকাছি থাকুন — সে অপেক্ষা করছে';
      this.hintEn = 'Stay close to Sajid — he is waiting';
    } else if (playerToGuide > 14) {
      speed = 2.3;
      this.hintBn = 'সাজিদের কাছাকাছি থাকুন';
      this.hintEn = 'Keep up with Sajid';
    } else {
      speed = 3.9;
      this.hintBn = 'সাজিদকে অনুসরণ করে মার্কেটে যান';
      this.hintEn = 'Follow Sajid to Metro Supermarket';
    }

    if (speed > 0) {
      const target = this.escortWaypoints[Math.min(this.guide.waypointIdx, this.escortWaypoints.length - 1)];
      const res = this.moveCharacterToward(this.guide.x, this.guide.z, target.x, target.z, speed, dt);
      this.guide.x = res.x;
      this.guide.z = res.z;
      this.guide.yaw += normalizeAngle(res.yaw - this.guide.yaw) * Math.min(1, dt * 8);
      this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
      animateCharacterRig(this.guide.rig, res.moved ? speed : 0, true, false, elapsed, dt);

      // Anti-stuck safeguard so Sajid never wedges behind a prop
      this.guide.stuckTimer += dt;
      if (this.guide.stuckTimer >= 1.5) {
        const progress = Math.hypot(this.guide.x - this.guide.lastCheckX, this.guide.z - this.guide.lastCheckZ);
        this.guide.lastCheckX = this.guide.x;
        this.guide.lastCheckZ = this.guide.z;
        this.guide.stuckTimer = 0;
        if (progress < 0.35) {
          if (this.guide.waypointIdx < this.escortWaypoints.length - 1) {
            this.guide.waypointIdx += 1;
          } else {
            this.guide.x = this.marketSpot.x - 1.5;
            this.guide.z = this.marketSpot.z;
          }
        }
      }
    } else {
      const lookYaw = Math.atan2(playerX - this.guide.x, playerZ - this.guide.z);
      this.guide.yaw += normalizeAngle(lookYaw - this.guide.yaw) * Math.min(1, dt * 6);
      this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
      animateCharacterRig(this.guide.rig, 0, true, false, elapsed, dt, 0, false, 0, waitingForPlayer ? 'none' : 'none');
    }

    // Periodically keep GPS route tracking Sajid
    this.waypointSyncTimer -= dt;
    if (this.waypointSyncTimer <= 0) {
      this.waypointSyncTimer = 0.65;
      this.syncWaypoint(this.guide.x, this.guide.z, 'সাজিদকে অনুসরণ করুন', 'Follow Sajid', false);
    }
  }

  private updateConfrontCombat(dt: number, elapsed: number, playerX: number, playerZ: number): void {
    let aliveCount = 0;
    let nearestAliveForGuide: RivalActor | null = null;
    let nearestGuideDist = Infinity;

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (r.punchTimer > 0) r.punchTimer = Math.max(0, r.punchTimer - dt);

      if (r.defeated) {
        if (r.rig.group.visible) {
          r.knockTimer += dt;
          animateCharacterRig(r.rig, 0, true, false, elapsed, dt, 0, true);
          if (r.knockTimer >= 1.8) {
            r.rig.group.visible = false;
          }
        }
        continue;
      }

      aliveCount += 1;
      const dg = Math.hypot(r.x - this.guide.x, r.z - this.guide.z);
      if (dg < nearestGuideDist) {
        nearestGuideDist = dg;
        nearestAliveForGuide = r;
      }

      const dp = Math.hypot(r.x - playerX, r.z - playerZ);
      // Third rival naturally engages Sajid so combat feels balanced (2v1 + 1v1)
      const targetGuide = i === 2 && dg < dp + 5;
      const tx = targetGuide ? this.guide.x : playerX;
      const tz = targetGuide ? this.guide.z : playerZ;
      const dist = targetGuide ? dg : dp;

      // Stay near the market plaza if player sprints very far away
      if (dist > 34) {
        animateCharacterRig(r.rig, 0, true, false, elapsed, dt);
        continue;
      }

      if (dist > 1.75) {
        const res = this.moveCharacterToward(r.x, r.z, tx, tz, r.speed, dt);
        r.x = res.x;
        r.z = res.z;
        r.yaw += normalizeAngle(res.yaw - r.yaw) * Math.min(1, dt * 8);
        this.placeCharacterOnGround(r.rig, r.x, r.z, r.yaw);
        animateCharacterRig(r.rig, res.moved ? r.speed : 0, true, false, elapsed, dt, r.punchTimer > 0 ? 1 - r.punchTimer / 0.28 : 0);
      } else {
        const lookYaw = Math.atan2(tx - r.x, tz - r.z);
        r.yaw += normalizeAngle(lookYaw - r.yaw) * Math.min(1, dt * 10);
        this.placeCharacterOnGround(r.rig, r.x, r.z, r.yaw);
        r.attackCooldown -= dt;
        if (r.attackCooldown <= 0) {
          r.attackCooldown = 1.45;
          r.punchTimer = 0.28;
          if (!targetGuide) {
            this.host.damagePlayer(r.damage, r.nameBn);
          }
        }
        animateCharacterRig(r.rig, 0, true, false, elapsed, dt, r.punchTimer > 0 ? 1 - r.punchTimer / 0.28 : 0);
      }
    }

    // Friendly guide Sajid fights alongside KAIRO
    if (this.guide.punchTimer > 0) this.guide.punchTimer = Math.max(0, this.guide.punchTimer - dt);
    if (nearestAliveForGuide) {
      if (nearestGuideDist > 1.7) {
        const res = this.moveCharacterToward(
          this.guide.x,
          this.guide.z,
          nearestAliveForGuide.x,
          nearestAliveForGuide.z,
          4.1,
          dt,
        );
        this.guide.x = res.x;
        this.guide.z = res.z;
        this.guide.yaw += normalizeAngle(res.yaw - this.guide.yaw) * Math.min(1, dt * 9);
        this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
        animateCharacterRig(this.guide.rig, res.moved ? 4.1 : 0, true, false, elapsed, dt);
      } else {
        this.guide.yaw = Math.atan2(
          nearestAliveForGuide.x - this.guide.x,
          nearestAliveForGuide.z - this.guide.z,
        );
        this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
        this.guide.attackCooldown -= dt;
        if (this.guide.attackCooldown <= 0) {
          this.guide.attackCooldown = 1.15;
          this.guide.punchTimer = 0.26;
          this.damageRival(nearestAliveForGuide, 11);
        }
        animateCharacterRig(
          this.guide.rig,
          0,
          true,
          false,
          elapsed,
          dt,
          this.guide.punchTimer > 0 ? 1 - this.guide.punchTimer / 0.26 : 0,
        );
      }
    } else {
      animateCharacterRig(this.guide.rig, 0, true, false, elapsed, dt);
    }

    if (aliveCount === 0) {
      this.host.showToast('সব প্রতিদ্বন্দ্বী পিছু হটেছে! · All rivals backed down!');
      this.enterReturnHideout();
    } else if (Math.hypot(playerX - this.rivalAnchor.x, playerZ - this.rivalAnchor.z) > 42) {
      this.hintBn = 'মার্কেটে ফিরে প্রতিদ্বন্দ্বীদের সামাল দিন';
      this.hintEn = 'Return to the market to finish the confrontation';
    }
  }

  private updateReturnHideout(dt: number, elapsed: number, playerX: number, playerZ: number): void {
    const distHideout = Math.hypot(playerX - this.hideoutSpot.x, playerZ - this.hideoutSpot.z);
    const distGuide = Math.hypot(playerX - this.guide.x, playerZ - this.guide.z);

    if (distGuide > 44 && distHideout < 30) {
      const side = { x: this.hideoutSpot.x + 2.0, z: this.hideoutSpot.z - 1.2 };
      findClearGroundSpot(side.x, side.z, 1.0, this.colliders, side, true);
      this.guide.x = side.x;
      this.guide.z = side.z;
    } else if (distGuide > 3.6 && distGuide <= 44) {
      const res = this.moveCharacterToward(this.guide.x, this.guide.z, playerX, playerZ, 4.7, dt);
      this.guide.x = res.x;
      this.guide.z = res.z;
      this.guide.yaw += normalizeAngle(res.yaw - this.guide.yaw) * Math.min(1, dt * 8);
      this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
      animateCharacterRig(this.guide.rig, res.moved ? 4.7 : 0, true, false, elapsed, dt);
    } else {
      animateCharacterRig(this.guide.rig, 0, true, false, elapsed, dt);
    }

    if (distHideout <= 4.2) {
      // Bring Sajid right next to KAIRO for the closing conversation
      const side = { x: this.hideoutSpot.x + 2.1, z: this.hideoutSpot.z - 1.1 };
      findClearGroundSpot(side.x, side.z, 0.9, this.colliders, side, true);
      this.guide.x = side.x;
      this.guide.z = side.z;
      this.guide.yaw = Math.atan2(playerX - this.guide.x, playerZ - this.guide.z);
      this.placeCharacterOnGround(this.guide.rig, this.guide.x, this.guide.z, this.guide.yaw);
      this.host.setPlayerYaw(Math.atan2(this.guide.x - playerX, this.guide.z - playerZ));
      this.host.playCheckpoint();
      this.startDialogue(
        'outro_dialogue',
        this.resolution === 'peaceful' ? OUTRO_PEACEFUL : OUTRO_CONFRONTATION,
      );
    }
  }

  private damageRival(r: RivalActor, dmg: number): boolean {
    if (r.defeated) return false;
    r.hp = Math.max(0, r.hp - dmg);
    r.lastHitAt = this.worldElapsed;
    this.scratchHitPos.set(r.x, this.host.getGroundHeight(r.x, r.z) + 1.15, r.z);
    this.host.spawnHitBurst(this.scratchHitPos);
    if (r.hp <= 0) {
      r.defeated = true;
      r.knockedDown = true;
      r.knockTimer = 0;
      this.host.showToast(`${r.nameBn} পিছু হটেছে! · ${r.nameBn} backed down`);
      this.host.onHudDirty();
      return true;
    }
    this.host.onHudDirty();
    return false;
  }

  public tryPunch(
    playerPos: THREE.Vector3,
    playerYaw: number,
    damage: number,
    range: number,
  ): MissionCombatHitResult | null {
    if (this.phase !== 'confront_combat') return null;
    const fx = Math.sin(playerYaw);
    const fz = Math.cos(playerYaw);
    const reach = Math.max(range, 2.35);

    let best: RivalActor | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (r.defeated) continue;
      const dx = r.x - playerPos.x;
      const dz = r.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach) continue;
      const dot = dist > 0.01 ? (dx * fx + dz * fz) / dist : 1;
      if (dot < -0.15 && dist > 1.2) continue;
      if (dist < bestDist) {
        bestDist = dist;
        best = r;
      }
    }

    if (!best) return null;
    const defeated = this.damageRival(best, Math.max(18, damage));
    this.host.playPunchImpact();
    this.host.addCameraShake(defeated ? 0.2 : 0.12);
    return {
      hit: true,
      hitCount: 1,
      hitPos: this.scratchHitPos,
      defeatedAny: defeated,
      targetNameBn: best.nameBn,
    };
  }

  public applyProjectileHit(pos: THREE.Vector3, damage: number): MissionCombatHitResult | null {
    if (this.phase !== 'confront_combat') return null;
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (r.defeated) continue;
      const dx = r.x - pos.x;
      const dz = r.z - pos.z;
      const gy = this.host.getGroundHeight(r.x, r.z);
      if (dx * dx + dz * dz <= 0.95 * 0.95 && pos.y >= gy && pos.y <= gy + 2.0) {
        const defeated = this.damageRival(r, damage);
        this.host.playPunchImpact();
        this.host.addCameraShake(defeated ? 0.22 : 0.12);
        return {
          hit: true,
          hitCount: 1,
          hitPos: this.scratchHitPos,
          defeatedAny: defeated,
          targetNameBn: r.nameBn,
        };
      }
    }
    return null;
  }

  public applyBlastDamage(origin: THREE.Vector3, radius: number, damage: number): number {
    if (this.phase !== 'confront_combat') return 0;
    let hits = 0;
    const rSq = radius * radius;
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (r.defeated) continue;
      const dx = r.x - origin.x;
      const dz = r.z - origin.z;
      if (dx * dx + dz * dz <= rSq) {
        this.damageRival(r, damage);
        hits += 1;
      }
    }
    return hits;
  }

  public getTargetNpcHud(playerPos: THREE.Vector3): TargetNpcHudInfo | null {
    if (this.phase !== 'confront_combat') return null;
    let chosen: RivalActor | null = null;
    let bestScore = -Infinity;
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (r.defeated) continue;
      const dist = Math.hypot(r.x - playerPos.x, r.z - playerPos.z);
      if (dist > 14) continue;
      const recentlyHit = this.worldElapsed - r.lastHitAt < 4.5 ? 25 : 0;
      const score = recentlyHit - dist;
      if (score > bestScore) {
        bestScore = score;
        chosen = r;
      }
    }
    if (!chosen) return null;
    return {
      id: chosen.id,
      nameBn: chosen.nameBn,
      roleLabelBn: chosen.roleLabelBn,
      hp: Math.ceil(chosen.hp),
      maxHp: chosen.maxHp,
      personality: 'gang_member',
      gangColorHex: GANG_FACTION_MAP.red.colorHex,
    };
  }

  public updateCamera(camera: THREE.PerspectiveCamera, dt: number): void {
    const p = this.host.getPlayerPosition();
    const baseYaw = this.host.getPlayerYaw();
    const damp = 1 - Math.exp(-3.4 * dt);

    if (this.phase === 'intro') {
      const orbit = baseYaw + 0.55 + this.phaseTimer * 0.24;
      const radius = 6.2 - Math.min(1.4, this.phaseTimer * 0.28);
      this.scratchCamPos.set(p.x + Math.sin(orbit) * radius, p.y + 2.45 + Math.sin(this.phaseTimer * 0.6) * 0.18, p.z + Math.cos(orbit) * radius);
      this.scratchCamLook.set(p.x, p.y + 1.35, p.z);
    } else {
      // Completed victory pull-back around KAIRO & Sajid
      const cx = (p.x + this.guide.x) * 0.5;
      const cz = (p.z + this.guide.z) * 0.5;
      const orbit = baseYaw + Math.PI * 0.35 + this.phaseTimer * 0.18;
      const radius = 6.8 + Math.min(2.6, this.phaseTimer * 0.45);
      this.scratchCamPos.set(cx + Math.sin(orbit) * radius, p.y + 3.1, cz + Math.cos(orbit) * radius);
      this.scratchCamLook.set(cx, p.y + 1.35, cz);
    }

    camera.position.lerp(this.scratchCamPos, damp);
    camera.lookAt(this.scratchCamLook);
  }

  private buildChoiceState(): StoryMissionChoiceState | null {
    if (this.phase === 'choice') {
      return {
        promptBn: 'রিপন ও তার দল সরে যেতে চাইছে না। কীভাবে পরিস্থিতি সামলাবে?',
        promptEn: "Ripon and his crew aren't backing down yet. How do you handle it?",
        options: [
          {
            id: 'peaceful',
            labelBn: 'শান্তিপূর্ণ সমাধান',
            labelEn: 'Talk It Out',
            descBn: 'শান্ত ও দৃঢ় কথায় তাদের বুঝিয়ে বাজার ছাড়তে রাজি করাও।',
            descEn: 'Use calm, steady words to make them leave peacefully.',
            tone: 'emerald',
          },
          {
            id: 'confront',
            labelBn: 'মুখোমুখি লড়াই',
            labelEn: 'Stand Your Ground',
            descBn: 'সাজিদের সাথে মিলে সহজ নন-গ্রাফিক লড়াইয়ে তাদের হটাও।',
            descEn: 'Team up with Sajid to push them back in a street brawl.',
            tone: 'amber',
          },
        ],
      };
    }

    if (this.phase === 'negotiate') {
      if (this.negotiationRound === 0) {
        return {
          speaker: 'রিপন (রেড টাইগার্স)',
          speakerRole: 'red',
          promptBn: 'বড় বড় কথা! মাত্র দু’জন এসে আমাদের তিনজনকে সরাতে পারবে ভেবেছিস?',
          promptEn: 'Big talk! Think just the two of you can tell the three of us to walk away?',
          feedbackBn: this.negotiationFeedbackBn,
          feedbackEn: this.negotiationFeedbackEn,
          options: [
            {
              id: 'neg_0_firm',
              labelBn: 'দৃঢ় ও শান্ত যুক্তি',
              labelEn: 'Stay Calm & Firm',
              descBn: '“সংখ্যা বড় কথা নয়—পুরো সদর মোড় আমাদের পাশে, আর ঝামেলা হলে পুলিশ আসবে।”',
              descEn: '“Numbers don’t matter — the whole block backs us, and trouble only draws police.”',
              tone: 'emerald',
            },
            {
              id: 'neg_0_bluff',
              labelBn: 'হুমকি দাও',
              labelEn: 'Threaten Them',
              descBn: '“এখনই পালাও, নইলে মজা টের পাবে!”',
              descEn: '“Run away right now or else!”',
              tone: 'neutral',
            },
            {
              id: 'neg_switch_fight',
              labelBn: 'কথা বাদ দাও — লড়াই করো',
              labelEn: 'Switch to Brawl',
              descBn: 'সরাসরি মুখোমুখি লড়াই শুরু করো।',
              descEn: 'Skip negotiating and stand your ground.',
              tone: 'amber',
            },
          ],
        };
      }

      return {
        speaker: 'রিপন (রেড টাইগার্স)',
        speakerRole: 'red',
        promptBn: 'হুম... পুলিশ ঝামেলা আমরাও চাই না। কিন্তু খালি হাতে ফিরলে আমাদের সম্মান থাকবে কীভাবে?',
        promptEn: "Hmm... we don't want police heat either. Still, how do we leave without losing face?",
        options: [
          {
            id: 'neg_1_respect',
            labelBn: 'সম্মানজনক সমঝোতা',
            labelEn: 'Offer Mutual Respect',
            descBn: '“রেড টাইগার্সকে সম্মান করি—আজ শান্তভাবে যাও, বাজারটা সাধারণ মানুষের থাকুক।”',
            descEn: '“We respect Red Tigers — walk away calmly today and leave the market in peace.”',
            tone: 'emerald',
          },
          {
            id: 'neg_1_fight',
            labelBn: 'মুখোমুখি ফয়সালা',
            labelEn: 'Settle It Now',
            descBn: '“এত কথা বলার সময় নেই—সরে দাঁড়াও নইলে লড়াই করো!”',
            descEn: '“No more talk — step aside or fight!”',
            tone: 'amber',
          },
        ],
      };
    }

    return null;
  }

  public getHudState(playerX: number, playerZ: number, inActivity: boolean): StoryMissionHudState {
    const active = this.phase !== 'idle';
    let step = 0;
    let objectiveBn = '';
    let objectiveEn = '';
    let target: { x: number; z: number; colorHex: string; labelBn: string } | null = null;
    const blips: StoryMissionBlip[] = [];

    if (active) {
      if (this.guide.rig.group.visible && this.phase !== 'completed') {
        blips.push({ x: this.guide.x, z: this.guide.z, kind: 'guide', colorHex: '#34d399' });
      }
      if (this.phase === 'confront_combat' || this.phase === 'rival_dialogue' || this.phase === 'choice' || this.phase === 'negotiate') {
        for (let i = 0; i < this.rivals.length; i++) {
          const r = this.rivals[i];
          if (!r.defeated && r.rig.group.visible) {
            blips.push({ x: r.x, z: r.z, kind: 'rival', colorHex: '#ef4444' });
          }
        }
      }
    }

    switch (this.phase) {
      case 'go_tea_stall':
        step = 1;
        objectiveBn = 'মামার চায়ের দোকানে যান';
        objectiveEn = "Go to Mama's Tea Stall.";
        target = { x: this.teaSpot.x, z: this.teaSpot.z, colorHex: '#10b981', labelBn: 'মামার চায়ের দোকান' };
        break;
      case 'meet_friend':
      case 'tea_dialogue':
        step = 2;
        objectiveBn = 'গ্রিন গ্যাং সদস্য সাজিদের সাথে কথা বলুন';
        objectiveEn = 'Talk to Sajid at the tea stall.';
        target = { x: this.guide.x, z: this.guide.z, colorHex: '#10b981', labelBn: 'সাজিদ' };
        break;
      case 'follow_guide':
        step = 3;
        objectiveBn = 'সাজিদকে অনুসরণ করে মেট্রো সুপার মার্কেটে যান';
        objectiveEn = 'Follow Sajid to the market.';
        target = { x: this.guide.x, z: this.guide.z, colorHex: '#f59e0b', labelBn: 'সাজিদ' };
        break;
      case 'rival_dialogue':
        step = 4;
        objectiveBn = 'প্রতিদ্বন্দ্বী দলের মুখোমুখি হোন';
        objectiveEn = 'Confront the rivals.';
        target = { x: this.rivalAnchor.x, z: this.rivalAnchor.z, colorHex: '#ef4444', labelBn: 'রেড টাইগার্স' };
        break;
      case 'choice':
      case 'negotiate':
      case 'confront_combat':
      case 'rivals_retreat':
        step = 5;
        objectiveBn =
          this.phase === 'confront_combat'
            ? 'প্রতিদ্বন্দ্বী দলকে মার্কেট থেকে হটাও'
            : this.phase === 'rivals_retreat'
              ? 'প্রতিদ্বন্দ্বীরা সরে যাচ্ছে...'
              : 'শান্তিপূর্ণ সমাধান বা মুখোমুখি লড়াই বেছে নাও';
        objectiveEn =
          this.phase === 'confront_combat'
            ? 'Clear the rivals from the market.'
            : this.phase === 'rivals_retreat'
              ? 'Wait for the rivals to leave.'
              : 'Choose how to handle the rivals.';
        target =
          this.phase === 'rivals_retreat'
            ? null
            : { x: this.rivalAnchor.x, z: this.rivalAnchor.z, colorHex: '#ef4444', labelBn: 'রেড টাইগার্স' };
        break;
      case 'return_hideout':
        step = 6;
        objectiveBn = 'গ্রিন গ্যাং হাইডআউটে ফিরে যান';
        objectiveEn = 'Return to the hideout.';
        target = { x: this.hideoutSpot.x, z: this.hideoutSpot.z, colorHex: '#10b981', labelBn: 'গ্রিন হাইডআউট' };
        break;
      case 'outro_dialogue':
      case 'completed':
        step = 7;
        objectiveBn = 'মিশন সম্পন্ন';
        objectiveEn = 'Mission complete';
        break;
      default:
        break;
    }

    let dialogue: StoryMissionDialogueLine | null = null;
    if (
      (this.phase === 'tea_dialogue' || this.phase === 'rival_dialogue' || this.phase === 'outro_dialogue') &&
      this.dialogueScript.length > 0
    ) {
      const entry = this.dialogueScript[Math.min(this.dialogueIndex, this.dialogueScript.length - 1)];
      dialogue = {
        speaker: entry.speaker,
        role: entry.role,
        bn: entry.bn,
        en: entry.en,
        index: this.dialogueIndex + 1,
        total: this.dialogueScript.length,
      };
    }

    let rivalsRemaining = 0;
    if (this.phase === 'confront_combat') {
      for (let i = 0; i < this.rivals.length; i++) {
        if (!this.rivals[i].defeated) rivalsRemaining += 1;
      }
    }

    const showEarned = this.phase === 'completed';
    const rewardTaka = showEarned
      ? this.lastAwardedTaka
      : !this.hasClaimedFirstReward && !this.isReplay
        ? FIRST_REWARD_TAKA
        : REPLAY_REWARD_TAKA;
    const rewardXp = showEarned
      ? this.lastAwardedXp
      : !this.hasClaimedFirstReward && !this.isReplay
        ? FIRST_REWARD_XP
        : REPLAY_REWARD_XP;
    const rewardRep = showEarned
      ? this.lastAwardedRep
      : !this.hasClaimedFirstReward && !this.isReplay
        ? FIRST_REWARD_REP
        : REPLAY_REWARD_REP;

    return {
      id: MISSION_ID,
      titleEn: MISSION_TITLE_EN,
      titleBn: MISSION_TITLE_BN,
      phase: this.phase,
      active,
      completed: this.completed,
      showStartMarker: !active && !this.completed && !inActivity,
      startX: this.startSpot.x,
      startZ: this.startSpot.z,
      step,
      totalSteps: TOTAL_STEPS,
      objectiveBn,
      objectiveEn,
      hintBn: this.hintBn,
      hintEn: this.hintEn,
      distanceMeters: target ? Math.round(Math.hypot(target.x - playerX, target.z - playerZ)) : null,
      objectiveTarget: target,
      rivalsRemaining,
      rivalsTotal: this.rivals.length,
      blips,
      inputLocked: this.isInputLocked(),
      cinematicActive: this.isCinematicActive(),
      introProgress: this.phase === 'intro' ? Math.min(1, this.phaseTimer / INTRO_AUTO_DURATION) : 0,
      dialogue,
      choice: this.buildChoiceState(),
      resolution: this.resolution,
      elapsedSec: Math.round(this.elapsedSec),
      rewardTaka,
      rewardXp,
      rewardRep,
      isReplay: this.isReplay,
    };
  }

  public dispose(): void {
    this.scene.remove(this.startMarker.group);
    this.scene.remove(this.objectiveMarker.group);
    this.scene.remove(this.guideArrow);
    this.scene.remove(this.guide.rig.group);
    disposeObject3D(this.startMarker.group);
    disposeObject3D(this.objectiveMarker.group);
    this.guideArrow.geometry.dispose();
    (this.guideArrow.material as THREE.Material).dispose();
    disposeObject3D(this.guide.rig.group);
    for (let i = 0; i < this.rivals.length; i++) {
      this.scene.remove(this.rivals[i].rig.group);
      disposeObject3D(this.rivals[i].rig.group);
    }
    this.beamTex.dispose();
    this.badgeTex.dispose();
  }
}
