import * as THREE from 'three';
import { bengaliVoice } from './bengaliVoice';
import { findClearGroundSpot } from './gangSystem';
import { MaterialLibrary } from './materials';
import {
  animateCharacterRig,
  CharacterRig,
  createCharacterModel,
  createVehicleModel,
  VehicleModel,
} from './models';
import {
  BoxCollider,
  LastSignalEvidenceId,
  LastSignalHudState,
  LastSignalPhase,
  LastSignalSubtitle,
  LastSignalWarehouseClueId,
  PLAYER_NAME,
  WaypointTarget,
} from './types';

export const LAST_SIGNAL_MISSION_ID = 'story_03_last_signal';
const MISSION_TITLE_EN = 'THE LAST SIGNAL';
const MISSION_TITLE_BN = 'শেষ সংকেত';
const TOTAL_STEPS = 7;

const FIRST_REWARD_TAKA = 8500;
const FIRST_REWARD_XP = 380;
const FIRST_REWARD_REP = 120;
const REPLAY_REWARD_TAKA = 0;
const REPLAY_REWARD_XP = 120;
const REPLAY_REWARD_REP = 40;

const WAREHOUSE_CENTER = { x: 332, z: 248 };
const WAREHOUSE_W = 20;
const WAREHOUSE_D = 18;
const WAREHOUSE_H = 6.2;

const PURSUIT_ROUTE: readonly { x: number; z: number }[] = [
  { x: 145, z: -206 },
  { x: 145, z: -145 },
  { x: 215, z: -145 },
  { x: 215, z: -58 },
  { x: 295, z: -58 },
  { x: 295, z: 58 },
  { x: 295, z: 145 },
  { x: 295, z: 210 },
  { x: 332, z: 210 },
  { x: 332, z: 232 },
];

const ALL_EVIDENCE_IDS: readonly LastSignalEvidenceId[] = [
  'usb_photo',
  'usb_video',
  'usb_plate',
  'usb_route',
];

const CALL_1_LINES: readonly LastSignalSubtitle[] = [
  {
    speaker: 'অচেনা কণ্ঠ',
    role: 'unknown',
    bn: 'কাইরো... চিনতে পারছিস না? আমি রহিম। এখনই একলা কথা বলতে হবে।',
    en: "Kairo... don't recognize my voice? It's Rahim. We need to talk alone, right now.",
  },
  {
    speaker: PLAYER_NAME,
    role: 'player',
    bn: 'রহিম? এত রাতে হঠাৎ ফোন কেন? কী হয়েছে বলো!',
    en: 'Rahim? Why are you calling this late? What happened?',
  },
  {
    speaker: 'রহিম',
    role: 'rahim',
    bn: 'ফোনে বলা যাবে না! তোর খুব কাছের একজনের নাম জড়িয়ে গেছে... দক্ষিণ লেকের নির্জন মোড়ে আয়।',
    en: "I can't say it over the phone! Someone close to you is tied to this... come to the quiet lane by South Lake.",
  },
  {
    speaker: 'রহিম',
    role: 'rahim',
    bn: 'কেউ যেন তোকে অনুসরণ না করে। দেরি করলে সব হারিয়ে যাবে!',
    en: "Make sure nobody follows you. If you're late, we lose everything!",
  },
];

const CALL_2_LINES: readonly LastSignalSubtitle[] = [
  {
    speaker: 'গোপন নম্বর',
    role: 'unknown',
    bn: 'ভালো খুঁজেছিস, কাইরো। গুদামের ভেতর যা দেখলি... সেটা শুধু শুরু।',
    en: "You searched well, Kairo. What you saw inside that warehouse... that's only the beginning.",
  },
  {
    speaker: PLAYER_NAME,
    role: 'player',
    bn: 'কে আপনি?! আমার ছবি ওই দেয়ালে কেন ছিল?!',
    en: 'Who are you?! Why was my photo pinned on that wall?!',
  },
  {
    speaker: 'গোপন নম্বর',
    role: 'unknown',
    bn: 'এই শহরের সব ছায়া একই হাতের ইশারায় চলে। রহিম বা তারিক কেউই শেষ নাম নয়।',
    en: 'Every shadow in this city answers to the same hand. Neither Rahim nor Tariq is the final name.',
  },
  {
    speaker: 'গোপন নম্বর',
    role: 'unknown',
    bn: 'চারপাশের সবাইকে অন্ধভাবে বিশ্বাস করিস না, কাইরো... সংকেতটা এখনও বন্ধ হয়নি।',
    en: "Don't trust everyone around you blindly, Kairo... the signal isn't over yet.",
  },
];

interface WarehouseClueDef {
  id: LastSignalWarehouseClueId;
  offsetX: number;
  offsetZ: number;
  labelBn: string;
  labelEn: string;
  titleBn: string;
  titleEn: string;
  imageUrl: string;
  bodyBn: string;
  bodyEn: string;
}

const WAREHOUSE_CLUES: readonly WarehouseClueDef[] = [
  {
    id: 'crates',
    offsetX: -6.2,
    offsetZ: -1.8,
    labelBn: 'সিলভাঙা কার্গো বাক্স পরীক্ষা করুন',
    labelEn: 'Examine Sealed Cargo Crates',
    titleBn: 'সিলভাঙা ধাতব বাক্স',
    titleEn: 'Forced Metal Cargo Case',
    imageUrl: '/assets/last_signal/missing_crate.jpg',
    bodyBn:
      'স্ট্র্যাপ কেটে ভেতরের মূল পার্সেল সরিয়ে ফেলা হয়েছে। ঢাকনায় লাল রঙে লেখা: "কুমিল্লা নর্থ — রাত ২:১৫"।',
    bodyEn:
      'Cut steel straps and an empty foam tray. Stenciled inside the lid in faded red: "CUMILLA NORTH — 02:15".',
  },
  {
    id: 'vehicle',
    offsetX: 5.5,
    offsetZ: -3.2,
    labelBn: 'কালো গাড়ি ও নম্বর প্লেট দেখুন',
    labelEn: 'Inspect Parked Vehicle & Plates',
    titleBn: 'সন্দেহজনক কালো প্রিমিও',
    titleEn: 'Getaway Sedan · CM-GHA-47-92',
    imageUrl: '/assets/last_signal/license_plate.jpg',
    bodyBn:
      'নম্বর প্লেট CM-GHA-47-92। ইঞ্জিন এখনও গরম—তারিক কিছুক্ষণ আগেই ভেতরে পালিয়ে গেছে!',
    bodyEn:
      'Plate CM-GHA-47-92 matches the USB photo. The hood is still warm — Tariq slipped through minutes ago.',
  },
  {
    id: 'city_photos',
    offsetX: -5.6,
    offsetZ: 5.4,
    labelBn: 'নজরদারি ম্যাপ ও ছবি দেখুন',
    labelEn: 'Examine Surveillance Board',
    titleBn: 'শহরের গোপন নজরদারি ম্যাপ',
    titleEn: 'Marked Cumilla Surveillance Map',
    imageUrl: '/assets/last_signal/city_map_clues.jpg',
    bodyBn:
      'সদর মোড়, বাস টার্মিনাল আর এই গুদামের মধ্যে লাল দাগ টানা। কেউ মাসখানেক ধরে পুরো শহরের গতিবিধি নোট করছে।',
    bodyEn:
      'Red grease-pencil links Sadar Mor, the Bus Terminal, and this warehouse. Someone has tracked routes across Cumilla for months.',
  },
  {
    id: 'kairo_photo',
    offsetX: 0.4,
    offsetZ: 6.4,
    labelBn: 'দেয়ালে লাগানো গোপন ছবিটি দেখুন',
    labelEn: 'Examine Pinned Dossier Photo',
    titleBn: 'কাইরোর গোপন নজরদারি ছবি',
    titleEn: 'Surveillance Photo of KAIRO',
    imageUrl: '/assets/last_signal/kairo_photo.jpg',
    bodyBn:
      'ছবিটা তোলা হয়েছে গতকাল রাতেই—কাইরোর নিজের বাড়ির গলির সামনে! পেছনে লেখা: "লক্ষ্য প্রস্তুত — পরের সংকেতের অপেক্ষায়"।',
    bodyEn:
      'Taken last night right outside KAIRO’s own alley. Written on the back: "SUBJECT READY — WAIT FOR THE NEXT SIGNAL".',
  },
];

interface CutsceneShot {
  duration: number;
  camFrom: THREE.Vector3;
  camTo: THREE.Vector3;
  lookFrom: THREE.Vector3;
  lookTo: THREE.Vector3;
  subtitle?: LastSignalSubtitle;
  rahimPose?: 'none' | 'talking' | 'wave' | 'phone' | 'surrender';
  tariqPose?: 'none' | 'talking' | 'wave' | 'surrender';
  kairoPose?: 'none' | 'talking' | 'phone';
  sting?: 'low' | 'high';
  showSedanAt?: { x: number; z: number; yaw: number; beam: number };
  rahimMove?: { fromX: number; fromZ: number; toX: number; toZ: number; yaw: number; speed: number };
  tariqVisible?: boolean;
  tariqPos?: { x: number; z: number; yaw: number };
  usbVisible?: boolean;
}

export interface LastSignalHost {
  getGroundHeight: (x: number, z: number) => number;
  getPlayerPosition: () => THREE.Vector3;
  setPlayerPosition: (x: number, z: number) => void;
  setPlayerYaw: (yaw: number) => void;
  exitVehicleIfDriving: () => void;
  awardReward: (taka: number, xp: number, rep: number) => void;
  setWaypoint: (target: WaypointTarget | null, silent?: boolean) => void;
  showToast: (msg: string) => void;
  playMissionStart: () => void;
  playMissionComplete: () => void;
  playCheckpoint: () => void;
  playPhoneRing: () => void;
  playPhoneEndCall: () => void;
  playSuspenseSting: (intensity: 'low' | 'high') => void;
  playSignalBeep: () => void;
  playCinematicMood: (mood: 'mystery' | 'clue' | 'reveal' | 'emotional') => void;
  stopCinematicMood: () => void;
  setNightMood: (active: boolean) => void;
  saveGame: () => void;
  onHudDirty: () => void;
}

export const INITIAL_LAST_SIGNAL_HUD: LastSignalHudState = {
  id: LAST_SIGNAL_MISSION_ID,
  titleEn: MISSION_TITLE_EN,
  titleBn: MISSION_TITLE_BN,
  phase: 'idle',
  active: false,
  completed: false,
  showStartMarker: true,
  startX: 14.5,
  startZ: 41.0,
  step: 0,
  totalSteps: TOTAL_STEPS,
  objectiveBn: '',
  objectiveEn: '',
  distanceMeters: null,
  objectiveTarget: null,
  pursuitActive: false,
  pursuitTargetPos: null,
  pursuitDistanceMeters: null,
  pursuitSignalLost: false,
  lastKnownPos: null,
  inputLocked: false,
  cinematicActive: false,
  cutsceneProgress: 0,
  cutsceneLabel: null,
  subtitle: null,
  call: null,
  laptopOpen: false,
  inspectedEvidence: [],
  nearLaptop: false,
  warehouseCluesFound: [],
  warehouseCluesTotal: WAREHOUSE_CLUES.length,
  nearClue: null,
  cluePopup: null,
  elapsedSec: 0,
  rewardTaka: FIRST_REWARD_TAKA,
  rewardXp: FIRST_REWARD_XP,
  rewardRep: FIRST_REWARD_REP,
  isReplay: false,
};

function makeBeamCone(colorHex: number, length = 16, radius = 3.2, opacity = 0.2): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, length, 16, 1, true);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, length * 0.5);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(geo, mat);
}

function makeMarkerGroup(colorHex: number, diamondHeight = 2.6): {
  group: THREE.Group;
  ring: THREE.Mesh;
  diamond: THREE.Mesh;
  pillar: THREE.Mesh;
} {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.75, 28),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.3,
    }),
  );
  diamond.position.y = diamondHeight;
  group.add(diamond);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 1.3, 6.2, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  pillar.position.y = 3.1;
  group.add(pillar);

  return { group, ring, diamond, pillar };
}

export class LastSignalMissionController {
  private readonly scene: THREE.Scene;
  private readonly mats: MaterialLibrary;
  private readonly host: LastSignalHost;
  private readonly colliders: readonly BoxCollider[];

  private phase: LastSignalPhase = 'idle';
  private completed = false;
  private isReplay = false;
  private elapsedSec = 0;
  private phaseTimer = 0;
  private animTime = 0;
  private ringTimer = 0;
  private signalLostBeepCooldown = 0;

  private readonly startPos = { x: 14.5, z: 41.0 };
  private readonly meetingPos = { x: 165.0, z: 122.0 };
  private readonly laptopPos = { x: 19.2, z: 31.2 };
  private readonly betrayalPos = { x: 145.0, z: -206.0 };

  // World groups & props
  private readonly root = new THREE.Group();
  private readonly startMarker = makeMarkerGroup(0xf43f5e, 2.5);
  private readonly objectiveMarker = makeMarkerGroup(0xf43f5e, 2.6);
  private readonly pursuitDiamond: THREE.Mesh;
  private readonly laptopGroup = new THREE.Group();
  private readonly warehouseGroup = new THREE.Group();
  private warehouseLight: THREE.PointLight | null = null;
  private warehouseLampBulb: THREE.Mesh | null = null;
  private readonly clueNodes: Map<
    LastSignalWarehouseClueId,
    { pos: THREE.Vector3; ring: THREE.Mesh; diamond: THREE.Mesh }
  > = new Map();

  // Characters & vehicle
  private readonly rahimRig: CharacterRig;
  private readonly tariqRig: CharacterRig;
  private readonly sedan: VehicleModel;
  private readonly beamL: THREE.Mesh;
  private readonly beamR: THREE.Mesh;
  private readonly usbMesh: THREE.Mesh;

  // Call / Cutscene state
  private callLineIndex = 0;
  private callLineTimer = 0;
  private shots: CutsceneShot[] = [];
  private shotIndex = 0;
  private shotElapsed = 0;
  private totalShotDuration = 1;
  private cutsceneLabel = '';
  private activeSubtitle: LastSignalSubtitle | null = null;
  private lastSpokenKey = '';
  private onCutsceneComplete: (() => void) | null = null;

  // Evidence / Clues
  private inspectedEvidence = new Set<LastSignalEvidenceId>();
  private warehouseCluesFound = new Set<LastSignalWarehouseClueId>();
  private activeClueId: LastSignalWarehouseClueId | null = null;
  private pendingScene7AfterClue = false;
  private nearLaptop = false;
  private nearClueId: LastSignalWarehouseClueId | null = null;

  // Pursuit state
  private pursuitWaypointIdx = 1;
  private pursuitPos = new THREE.Vector3(145, 0, -206);
  private pursuitYaw = 0;
  private pursuitSignalLost = false;
  private lastKnownPos: { x: number; z: number } | null = null;
  private lastKnownUpdateTimer = 0;

  // Camera scratch
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpLook = new THREE.Vector3();
  private lastHudEmit = 0;
  private hudDirty = true;

  constructor(
    scene: THREE.Scene,
    mats: MaterialLibrary,
    colliders: readonly BoxCollider[],
    host: LastSignalHost,
  ) {
    this.scene = scene;
    this.mats = mats;
    this.colliders = colliders;
    this.host = host;

    // Resolve safe start spot near KAIRO's house courtyard
    const tmpOut = { x: this.startPos.x, z: this.startPos.z };
    findClearGroundSpot(this.startPos.x, this.startPos.z, 1.4, this.colliders, tmpOut, false);
    this.startPos.x = tmpOut.x;
    this.startPos.z = tmpOut.z;

    const startY = this.host.getGroundHeight(this.startPos.x, this.startPos.z);
    this.startMarker.group.position.set(this.startPos.x, startY, this.startPos.z);
    this.root.add(this.startMarker.group);

    this.objectiveMarker.group.visible = false;
    this.root.add(this.objectiveMarker.group);

    // Build RAHIM & TARIQ rigs
    this.rahimRig = createCharacterModel(this.mats, { role: 'citizen', variant: 5 });
    this.rahimRig.group.visible = false;
    this.root.add(this.rahimRig.group);

    this.tariqRig = createCharacterModel(this.mats, {
      role: 'gang_member',
      variant: 3,
      gangColorHex: 0x0f172a,
      isGangLeader: true,
    });
    this.tariqRig.group.visible = false;
    this.root.add(this.tariqRig.group);

    // Build obsidian black Premio getaway sedan
    this.sedan = createVehicleModel(this.mats, 'car', 0, 'premio', {
      paintColor: '#0b0f17',
      wheelStyle: 'sport5',
      headlightStyle: 'xenon',
      plateText: 'CM-GHA-47-92',
      accessory: 'none',
      interiorColor: 'charcoal',
    });
    this.sedan.group.visible = false;
    this.root.add(this.sedan.group);

    this.beamL = makeBeamCone(0xfef9c3, 18, 3.0, 0.22);
    this.beamL.position.set(-0.68, 0.72, 2.25);
    this.beamR = makeBeamCone(0xfef9c3, 18, 3.0, 0.22);
    this.beamR.position.set(0.68, 0.72, 2.25);
    this.sedan.group.add(this.beamL, this.beamR);

    this.pursuitDiamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
    );
    this.pursuitDiamond.position.set(0, 3.6, 0);
    this.pursuitDiamond.visible = false;
    this.sedan.group.add(this.pursuitDiamond);

    // Glowing USB drive handoff prop
    this.usbMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.05, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x38bdf8,
        emissiveIntensity: 2.2,
        roughness: 0.2,
        metalness: 0.8,
      }),
    );
    this.usbMesh.visible = false;
    this.root.add(this.usbMesh);

    this.buildPorchLaptop();
    this.buildSecretWarehouse();

    this.scene.add(this.root);
    this.refreshStartMarker();
  }

  private buildPorchLaptop(): void {
    const deskMat = new THREE.MeshStandardMaterial({ color: 0x3f2d20, roughness: 0.8 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    const table = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.68), deskMat);
    table.position.y = 0.78;
    const legGeo = new THREE.BoxGeometry(0.08, 0.78, 0.08);
    for (const [lx, lz] of [
      [-0.5, -0.26],
      [0.5, -0.26],
      [-0.5, 0.26],
      [0.5, 0.26],
    ]) {
      const leg = new THREE.Mesh(legGeo, metalMat);
      leg.position.set(lx, 0.39, lz);
      this.laptopGroup.add(leg);
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.32), metalMat);
    base.position.set(0, 0.835, 0.02);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.31, 0.025), metalMat);
    lid.position.set(0, 0.99, -0.13);
    lid.rotation.x = -0.2;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.25), screenMat);
    screen.position.set(0, 0.99, -0.114);
    screen.rotation.x = -0.2;

    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = 0.07;

    this.laptopGroup.add(table, base, lid, screen, beaconRing);
    const ly = this.host.getGroundHeight(this.laptopPos.x, this.laptopPos.z);
    this.laptopGroup.position.set(this.laptopPos.x, ly, this.laptopPos.z);
    this.laptopGroup.visible = false;
    this.root.add(this.laptopGroup);
  }

  private buildSecretWarehouse(): void {
    const wy = this.host.getGroundHeight(WAREHOUSE_CENTER.x, WAREHOUSE_CENTER.z);
    this.warehouseGroup.position.set(WAREHOUSE_CENTER.x, wy, WAREHOUSE_CENTER.z);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.92, metalness: 0.05 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x353942, roughness: 0.88, metalness: 0.25 });
    const rustMat = new THREE.MeshStandardMaterial({ color: 0x4b2f24, roughness: 0.9, metalness: 0.35 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.78, metalness: 0.45 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x5f462d, roughness: 0.86 });
    const steelCrateMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.42, metalness: 0.7 });

    // Concrete slab + apron driveway
    const floor = new THREE.Mesh(new THREE.BoxGeometry(WAREHOUSE_W + 1.2, 0.16, WAREHOUSE_D + 1.2), floorMat);
    floor.position.y = 0.02;
    floor.receiveShadow = true;
    this.warehouseGroup.add(floor);

    const apron = new THREE.Mesh(new THREE.PlaneGeometry(14, 15), floorMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, 0.03, -WAREHOUSE_D * 0.5 - 7.5);
    this.warehouseGroup.add(apron);

    // Back wall (+Z)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(WAREHOUSE_W, WAREHOUSE_H, 0.4), wallMat);
    backWall.position.set(0, WAREHOUSE_H * 0.5, WAREHOUSE_D * 0.5);
    this.warehouseGroup.add(backWall);

    // Side walls (-X, +X)
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.4, WAREHOUSE_H, WAREHOUSE_D), wallMat);
    sideL.position.set(-WAREHOUSE_W * 0.5, WAREHOUSE_H * 0.5, 0);
    const sideR = sideL.clone();
    sideR.position.x = WAREHOUSE_W * 0.5;
    this.warehouseGroup.add(sideL, sideR);

    // Front wall (-Z) split wide open (9.6m doorway so mobile navigation is effortless)
    const wingW = (WAREHOUSE_W - 9.6) * 0.5;
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(wingW, WAREHOUSE_H, 0.4), wallMat);
    frontL.position.set(-WAREHOUSE_W * 0.5 + wingW * 0.5, WAREHOUSE_H * 0.5, -WAREHOUSE_D * 0.5);
    const frontR = frontL.clone();
    frontR.position.x = WAREHOUSE_W * 0.5 - wingW * 0.5;
    const header = new THREE.Mesh(new THREE.BoxGeometry(9.8, 1.5, 0.45), rustMat);
    header.position.set(0, WAREHOUSE_H - 0.75, -WAREHOUSE_D * 0.5);
    this.warehouseGroup.add(frontL, frontR, header);

    // Corrugated steel roof with skylight gap glow
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(WAREHOUSE_W * 0.44, 0.25, WAREHOUSE_D + 0.8), roofMat);
    roofL.position.set(-WAREHOUSE_W * 0.29, WAREHOUSE_H + 0.15, 0);
    const roofR = roofL.clone();
    roofR.position.x = WAREHOUSE_W * 0.29;
    const skylight = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, WAREHOUSE_D - 1.5),
      new THREE.MeshBasicMaterial({
        color: 0x334155,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      }),
    );
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(0, WAREHOUSE_H + 0.2, 0);
    this.warehouseGroup.add(roofL, roofR, skylight);

    // Steel truss beams
    for (const tz of [-5.5, 0, 5.5]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(WAREHOUSE_W - 0.5, 0.32, 0.32), rustMat);
      beam.position.set(0, WAREHOUSE_H - 0.25, tz);
      this.warehouseGroup.add(beam);
    }

    // Hanging emissive sodium work lamp + single low-cost PointLight (distance-gated for Android FPS)
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), roofMat);
    cord.position.set(0, WAREHOUSE_H - 1.0, 2.2);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.35, 10, 1, true), rustMat);
    shade.position.set(0, WAREHOUSE_H - 1.85, 2.2);
    this.warehouseLampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.8,
        roughness: 0.2,
      }),
    );
    this.warehouseLampBulb.position.set(0, WAREHOUSE_H - 1.98, 2.2);
    this.warehouseLight = new THREE.PointLight(0xfbbf24, 1.8, 26, 1.6);
    this.warehouseLight.position.set(0, WAREHOUSE_H - 2.3, 2.2);
    this.warehouseLight.visible = false;
    this.warehouseGroup.add(cord, shade, this.warehouseLampBulb, this.warehouseLight);

    // Environmental stacked crates & drums
    const crateStackPositions: [number, number, number, number, number, number, boolean][] = [
      [-6.8, 0.65, -2.0, 1.6, 1.3, 1.3, true],
      [-5.3, 0.5, -1.6, 1.1, 1.0, 1.1, false],
      [-6.7, 1.65, -2.0, 1.0, 0.7, 0.9, true],
      [-7.8, 0.6, 2.4, 1.5, 1.2, 2.2, false],
      [7.6, 0.6, 2.8, 1.6, 1.2, 1.8, true],
      [7.3, 0.6, 5.8, 1.8, 1.2, 1.6, false],
    ];
    for (const [cx, cy, cz, cw, ch, cd, metallic] of crateStackPositions) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), metallic ? steelCrateMat : crateMat);
      m.position.set(cx, cy, cz);
      m.rotation.y = (cx + cz) * 0.08;
      this.warehouseGroup.add(m);
    }

    // Surveillance corkboard on left-back area
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 0.14), crateMat);
    board.position.set(-5.6, 1.95, 7.2);
    const mapPaper = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 1.45),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x0f172a, emissiveIntensity: 0.3, roughness: 0.9 }),
    );
    mapPaper.position.set(-5.6, 1.95, 7.12);
    mapPaper.rotation.y = Math.PI;
    this.warehouseGroup.add(board, mapPaper);

    // Pinned photo frame on back wall (KAIRO's dossier)
    const dossierBoard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.12), rustMat);
    dossierBoard.position.set(0.4, 1.95, WAREHOUSE_D * 0.5 - 0.25);
    const dossierCard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.15),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xf43f5e, emissiveIntensity: 0.25, roughness: 0.7 }),
    );
    dossierCard.position.set(0.4, 1.95, WAREHOUSE_D * 0.5 - 0.32);
    dossierCard.rotation.y = Math.PI;
    this.warehouseGroup.add(dossierBoard, dossierCard);

    // Exterior signboard above entrance
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.0, 0.2),
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.45,
        roughness: 0.6,
      }),
    );
    signBoard.position.set(0, WAREHOUSE_H - 0.75, -WAREHOUSE_D * 0.5 - 0.28);
    this.warehouseGroup.add(signBoard);

    // Build interactive clue beacon rings
    for (const def of WAREHOUSE_CLUES) {
      const clueRing = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.35, 22),
        new THREE.MeshBasicMaterial({
          color: def.id === 'kairo_photo' ? 0xf43f5e : 0xfbbf24,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        }),
      );
      clueRing.rotation.x = -Math.PI / 2;
      clueRing.position.set(def.offsetX, 0.12, def.offsetZ);
      clueRing.visible = false;

      const clueDiamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: def.id === 'kairo_photo' ? 0xf43f5e : 0xfbbf24,
          emissive: def.id === 'kairo_photo' ? 0xf43f5e : 0xfbbf24,
          emissiveIntensity: 1.8,
          roughness: 0.2,
        }),
      );
      clueDiamond.position.set(def.offsetX, 1.55, def.offsetZ);
      clueDiamond.visible = false;

      this.warehouseGroup.add(clueRing, clueDiamond);
      this.clueNodes.set(def.id, {
        pos: new THREE.Vector3(WAREHOUSE_CENTER.x + def.offsetX, wy, WAREHOUSE_CENTER.z + def.offsetZ),
        ring: clueRing,
        diamond: clueDiamond,
      });
    }

    this.scene.add(this.warehouseGroup);
  }

  public isActive(): boolean {
    return this.phase !== 'idle' && this.phase !== 'completed';
  }

  public isCompleted(): boolean {
    return this.completed;
  }

  public isCinematicActive(): boolean {
    return (
      this.phase === 'meeting_cutscene' ||
      this.phase === 'betrayal_cutscene' ||
      this.phase === 'ending_cutscene'
    );
  }

  public isInputLocked(): boolean {
    return (
      this.phase === 'incoming_call_1' ||
      this.phase === 'call_1_active' ||
      this.phase === 'meeting_cutscene' ||
      this.phase === 'inspect_usb' ||
      this.phase === 'betrayal_cutscene' ||
      this.phase === 'clue_inspect' ||
      this.phase === 'incoming_call_2' ||
      this.phase === 'call_2_active' ||
      this.phase === 'ending_cutscene' ||
      this.phase === 'completed'
    );
  }

  public getStartPosition(): { x: number; z: number } {
    return { x: this.startPos.x, z: this.startPos.z };
  }

  public resetForNewGame(): void {
    this.completed = false;
    this.cleanupActiveEntities();
    this.phase = 'idle';
    this.elapsedSec = 0;
    this.isReplay = false;
    this.refreshStartMarker();
    this.hudDirty = true;
  }

  public loadSaved(completedFlag?: boolean): void {
    this.completed = Boolean(completedFlag);
    this.cleanupActiveEntities();
    this.phase = 'idle';
    this.refreshStartMarker();
    this.hudDirty = true;
  }

  public abandonMission(): void {
    if (!this.isActive() && this.phase !== 'completed') return;
    this.cleanupActiveEntities();
    this.phase = 'idle';
    this.host.setWaypoint(null, true);
    this.host.setNightMood(false);
    this.refreshStartMarker();
    this.host.showToast('শেষ সংকেত মিশন বাতিল করা হয়েছে · Mission 3 abandoned');
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  public cancelForInterruption(): void {
    if (!this.isActive()) return;
    this.cleanupActiveEntities();
    this.phase = 'idle';
    this.host.setWaypoint(null, true);
    this.host.setNightMood(false);
    this.refreshStartMarker();
    this.hudDirty = true;
  }

  private cleanupActiveEntities(): void {
    bengaliVoice.stop();
    this.host.stopCinematicMood();
    this.shots = [];
    this.shotIndex = 0;
    this.shotElapsed = 0;
    this.onCutsceneComplete = null;
    this.activeSubtitle = null;
    this.lastSpokenKey = '';
    this.inspectedEvidence.clear();
    this.warehouseCluesFound.clear();
    this.activeClueId = null;
    this.pendingScene7AfterClue = false;
    this.nearLaptop = false;
    this.nearClueId = null;
    this.pursuitSignalLost = false;
    this.lastKnownPos = null;
    this.rahimRig.group.visible = false;
    this.tariqRig.group.visible = false;
    this.sedan.group.visible = false;
    this.pursuitDiamond.visible = false;
    this.usbMesh.visible = false;
    this.laptopGroup.visible = false;
    this.objectiveMarker.group.visible = false;
    this.setSedanLights(false);
    this.updateClueNodeVisibility(false);
  }

  private setSedanLights(on: boolean): void {
    this.beamL.visible = on;
    this.beamR.visible = on;
    if (this.sedan.headlightMats) {
      for (const m of this.sedan.headlightMats) {
        m.emissiveIntensity = on ? 3.2 : 0.4;
      }
    }
    if (this.sedan.brakeLightMats) {
      for (const m of this.sedan.brakeLightMats) {
        m.emissiveIntensity = on ? 2.4 : 0.25;
      }
    }
  }

  private updateClueNodeVisibility(showActive: boolean): void {
    for (const [id, node] of this.clueNodes.entries()) {
      const visible = showActive && !this.warehouseCluesFound.has(id);
      node.ring.visible = visible;
      node.diamond.visible = visible;
    }
  }

  private refreshStartMarker(): void {
    this.startMarker.group.visible = this.phase === 'idle';
  }

  private setObjectiveWaypoint(x: number, z: number, labelBn: string): void {
    const y = this.host.getGroundHeight(x, z);
    this.objectiveMarker.group.position.set(x, y, z);
    this.objectiveMarker.group.visible = true;
    this.host.setWaypoint({ x, z, labelBn, labelEn: MISSION_TITLE_EN }, true);
  }

  private startMission(): void {
    this.isReplay = this.completed;
    this.elapsedSec = 0;
    this.inspectedEvidence.clear();
    this.warehouseCluesFound.clear();
    this.activeClueId = null;
    this.pendingScene7AfterClue = false;
    this.pursuitSignalLost = false;
    this.lastKnownPos = null;
    this.host.exitVehicleIfDriving();
    this.host.setNightMood(true);
    this.host.playMissionStart();
    this.host.playCinematicMood('mystery');
    this.phase = 'incoming_call_1';
    this.phaseTimer = 0;
    this.ringTimer = 0.05;
    this.refreshStartMarker();
    this.objectiveMarker.group.visible = false;
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  public answerCall(): void {
    if (this.phase === 'incoming_call_1') {
      this.host.playSuspenseSting('low');
      this.phase = 'call_1_active';
      this.callLineIndex = 0;
      this.callLineTimer = 0;
      this.speakCallLine(CALL_1_LINES[0], 'c1_0');
      this.hudDirty = true;
      this.host.onHudDirty();
    } else if (this.phase === 'incoming_call_2') {
      this.host.playSuspenseSting('high');
      this.phase = 'call_2_active';
      this.callLineIndex = 0;
      this.callLineTimer = 0;
      this.speakCallLine(CALL_2_LINES[0], 'c2_0');
      this.hudDirty = true;
      this.host.onHudDirty();
    }
  }

  private speakCallLine(line: LastSignalSubtitle, key: string): void {
    this.activeSubtitle = line;
    if (this.lastSpokenKey !== key) {
      this.lastSpokenKey = key;
      bengaliVoice.speak(line.bn, line.role);
    }
  }

  public advance(): void {
    if (this.phase === 'incoming_call_1' || this.phase === 'incoming_call_2') {
      this.answerCall();
      return;
    }
    if (this.phase === 'call_1_active') {
      this.callLineIndex += 1;
      if (this.callLineIndex >= CALL_1_LINES.length) {
        this.finishCall1();
      } else {
        this.callLineTimer = 0;
        this.speakCallLine(CALL_1_LINES[this.callLineIndex], `c1_${this.callLineIndex}`);
      }
      this.hudDirty = true;
      this.host.onHudDirty();
      return;
    }
    if (this.phase === 'call_2_active') {
      this.callLineIndex += 1;
      if (this.callLineIndex >= CALL_2_LINES.length) {
        this.finishCall2();
      } else {
        this.callLineTimer = 0;
        this.speakCallLine(CALL_2_LINES[this.callLineIndex], `c2_${this.callLineIndex}`);
      }
      this.hudDirty = true;
      this.host.onHudDirty();
      return;
    }
    if (this.isCinematicActive()) {
      this.shotIndex += 1;
      this.shotElapsed = 0;
      if (this.shotIndex >= this.shots.length) {
        const done = this.onCutsceneComplete;
        this.onCutsceneComplete = null;
        if (done) done();
      } else {
        this.enterShot(this.shots[this.shotIndex], this.shotIndex);
      }
      this.hudDirty = true;
      this.host.onHudDirty();
    }
  }

  public skip(): void {
    bengaliVoice.stop();
    if (this.phase === 'incoming_call_1' || this.phase === 'call_1_active') {
      this.finishCall1();
      return;
    }
    if (this.phase === 'incoming_call_2' || this.phase === 'call_2_active') {
      this.finishCall2();
      return;
    }
    if (this.isCinematicActive()) {
      const done = this.onCutsceneComplete;
      this.onCutsceneComplete = null;
      if (done) done();
      this.hudDirty = true;
      this.host.onHudDirty();
    }
  }

  private finishCall1(): void {
    bengaliVoice.stop();
    this.host.playPhoneEndCall();
    this.activeSubtitle = null;
    this.phase = 'go_meeting';
    this.phaseTimer = 0;
    this.rahimRig.group.visible = true;
    const my = this.host.getGroundHeight(this.meetingPos.x, this.meetingPos.z);
    this.rahimRig.group.position.set(this.meetingPos.x + 2.4, my, this.meetingPos.z);
    this.rahimRig.group.rotation.y = -Math.PI * 0.5;
    this.setObjectiveWaypoint(this.meetingPos.x, this.meetingPos.z, 'রহিমের সাথে দেখা · South Lake');
    this.host.showToast('দক্ষিণ লেকের নির্জন মোড়ে রহিমের সাথে দেখা করুন');
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  private beginMeetingCutscene(): void {
    this.host.exitVehicleIfDriving();
    this.host.stopCinematicMood();
    this.host.playCinematicMood('mystery');
    this.host.playSuspenseSting('low');
    this.objectiveMarker.group.visible = false;

    const my = this.host.getGroundHeight(this.meetingPos.x, this.meetingPos.z);
    const kx = this.meetingPos.x - 1.4;
    const kz = this.meetingPos.z + 0.3;
    const rx = this.meetingPos.x + 1.5;
    const rz = this.meetingPos.z - 0.1;

    this.host.setPlayerPosition(kx, kz);
    this.host.setPlayerYaw(Math.atan2(rx - kx, rz - kz));
    this.rahimRig.group.visible = true;
    this.rahimRig.group.position.set(rx, my, rz);
    this.rahimRig.group.rotation.y = Math.atan2(kx - rx, kz - rz);
    this.usbMesh.position.set((kx + rx) * 0.5, my + 1.25, (kz + rz) * 0.5);
    this.usbMesh.visible = false;
    this.sedan.group.visible = true;
    this.setSedanLights(true);

    this.phase = 'meeting_cutscene';
    this.cutsceneLabel = 'SCENE 2 · THE FIRST MEETING';
    this.shots = [
      {
        duration: 4.5,
        camFrom: new THREE.Vector3(kx - 5.2, my + 2.8, kz + 6.4),
        camTo: new THREE.Vector3(kx - 2.6, my + 2.0, kz + 4.4),
        lookFrom: new THREE.Vector3(rx - 0.8, my + 1.35, rz),
        lookTo: new THREE.Vector3(rx, my + 1.45, rz),
        rahimPose: 'talking',
        showSedanAt: { x: this.meetingPos.x + 38, z: this.meetingPos.z - 12, yaw: -Math.PI * 0.42, beam: 1 },
        subtitle: {
          speaker: 'রহিম',
          role: 'rahim',
          bn: 'শোন কাইরো, গুরুত্বপূর্ণ একটা জিনিস উধাও হয়েছে... আর এর সাথে তোর চেনা কেউ জড়িয়ে আছে।',
          en: "Listen Kairo, something critical vanished... and someone connected to you is involved.",
        },
      },
      {
        duration: 4.0,
        camFrom: new THREE.Vector3(kx + 0.9, my + 1.65, kz + 2.8),
        camTo: new THREE.Vector3(kx + 0.4, my + 1.55, kz + 2.1),
        lookFrom: new THREE.Vector3(rx, my + 1.5, rz),
        lookTo: new THREE.Vector3(rx, my + 1.48, rz),
        rahimPose: 'talking',
        kairoPose: 'talking',
        showSedanAt: { x: this.meetingPos.x + 28, z: this.meetingPos.z - 9, yaw: -Math.PI * 0.42, beam: 1 },
        subtitle: {
          speaker: PLAYER_NAME,
          role: 'player',
          bn: 'কার কথা বলছো রহিম? পরিষ্কার করে বলো!',
          en: 'Who are you talking about, Rahim? Tell me clearly!',
        },
      },
      {
        duration: 3.4,
        camFrom: new THREE.Vector3(rx - 2.6, my + 1.9, rz + 5.8),
        camTo: new THREE.Vector3(rx - 0.8, my + 1.6, rz + 4.8),
        lookFrom: new THREE.Vector3(this.meetingPos.x + 18, my + 1.1, this.meetingPos.z - 6),
        lookTo: new THREE.Vector3(this.meetingPos.x + 14, my + 1.1, this.meetingPos.z - 4.5),
        rahimPose: 'none',
        sting: 'high',
        showSedanAt: { x: this.meetingPos.x + 22, z: this.meetingPos.z - 7, yaw: -Math.PI * 0.44, beam: 1 },
        subtitle: {
          speaker: 'রহিম',
          role: 'rahim',
          bn: 'চুপ কর! ওই হেডলাইট দেখ... ওরা চলে এসেছে!',
          en: "Be quiet! Those headlights... they're already here!",
        },
      },
      {
        duration: 3.6,
        camFrom: new THREE.Vector3(kx + 0.2, my + 1.75, kz + 3.1),
        camTo: new THREE.Vector3(kx + 0.5, my + 1.55, kz + 2.4),
        lookFrom: new THREE.Vector3((kx + rx) * 0.5, my + 1.28, (kz + rz) * 0.5),
        lookTo: new THREE.Vector3((kx + rx) * 0.5, my + 1.25, (kz + rz) * 0.5),
        rahimPose: 'wave',
        usbVisible: true,
        showSedanAt: { x: this.meetingPos.x + 18, z: this.meetingPos.z - 6, yaw: -Math.PI * 0.45, beam: 1 },
        subtitle: {
          speaker: 'রহিম',
          role: 'rahim',
          bn: 'এই USB ড্রাইভটা ধর! নিরাপদ জায়গায় গিয়ে ল্যাপটপে দেখিস... আমি এখন যাচ্ছি!',
          en: "Take this USB drive! Open it on a laptop somewhere safe... I have to go!",
        },
      },
      {
        duration: 3.2,
        camFrom: new THREE.Vector3(kx - 2.0, my + 2.4, kz + 4.8),
        camTo: new THREE.Vector3(kx - 3.0, my + 2.8, kz + 6.2),
        lookFrom: new THREE.Vector3(rx + 2, my + 1.3, rz + 3),
        lookTo: new THREE.Vector3(rx + 5, my + 1.3, rz + 9),
        rahimMove: { fromX: rx, fromZ: rz, toX: rx + 6, toZ: rz + 14, yaw: 0.4, speed: 5.5 },
        showSedanAt: { x: this.meetingPos.x + 26, z: this.meetingPos.z - 8, yaw: -Math.PI * 0.45, beam: 1 },
      },
    ];
    this.startShots(() => {
      this.rahimRig.group.visible = false;
      this.sedan.group.visible = false;
      this.usbMesh.visible = false;
      this.setSedanLights(false);
      this.activeSubtitle = null;
      this.phase = 'go_laptop';
      this.laptopGroup.visible = true;
      this.setObjectiveWaypoint(this.laptopPos.x, this.laptopPos.z, 'কাইরোর বাড়ির ল্যাপটপ · Safe House');
      this.host.showToast('নিরাপদ স্থানে গিয়ে ল্যাপটপে USB ড্রাইভটি পরীক্ষা করুন');
      this.hudDirty = true;
      this.host.onHudDirty();
    });
  }

  public inspectEvidence(id: LastSignalEvidenceId): void {
    if (this.phase !== 'inspect_usb') return;
    if (!this.inspectedEvidence.has(id)) {
      this.inspectedEvidence.add(id);
      this.host.playSignalBeep();
      this.hudDirty = true;
      this.host.onHudDirty();
    }
  }

  public closeLaptopAndContinue(): void {
    if (this.phase !== 'inspect_usb') return;
    if (this.inspectedEvidence.size < ALL_EVIDENCE_IDS.length) {
      this.host.showToast('সবগুলো প্রমাণ পরীক্ষা করে নিন');
      return;
    }
    this.host.playCheckpoint();
    this.laptopGroup.visible = false;
    this.phase = 'go_betrayal';
    this.rahimRig.group.visible = true;
    const by = this.host.getGroundHeight(this.betrayalPos.x, this.betrayalPos.z);
    this.rahimRig.group.position.set(this.betrayalPos.x + 1.8, by, this.betrayalPos.z - 1.5);
    this.rahimRig.group.rotation.y = Math.PI;
    this.setObjectiveWaypoint(this.betrayalPos.x, this.betrayalPos.z, 'নর্থ বুলেভার্ড · Rahim');
    this.host.showToast('রহিমের মুখোমুখি হতে নর্থ বুলেভার্ডে যান');
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  private beginBetrayalCutscene(): void {
    this.host.exitVehicleIfDriving();
    this.host.stopCinematicMood();
    this.host.playCinematicMood('reveal');
    this.host.playSuspenseSting('low');
    this.objectiveMarker.group.visible = false;

    const by = this.host.getGroundHeight(this.betrayalPos.x, this.betrayalPos.z);
    const kx = this.betrayalPos.x - 1.6;
    const kz = this.betrayalPos.z - 2.4;
    const rx = this.betrayalPos.x + 1.6;
    const rz = this.betrayalPos.z - 1.2;

    this.host.setPlayerPosition(kx, kz);
    this.host.setPlayerYaw(Math.atan2(rx - kx, rz - kz));
    this.rahimRig.group.visible = true;
    this.rahimRig.group.position.set(rx, by, rz);
    this.rahimRig.group.rotation.y = Math.atan2(kx - rx, kz - rz);
    this.tariqRig.group.visible = false;
    this.sedan.group.visible = true;
    this.setSedanLights(true);

    this.phase = 'betrayal_cutscene';
    this.cutsceneLabel = 'SCENE 4 · THE UNEXPECTED BETRAYAL';
    this.shots = [
      {
        duration: 4.2,
        camFrom: new THREE.Vector3(kx - 4.0, by + 2.3, kz - 4.8),
        camTo: new THREE.Vector3(kx - 2.4, by + 1.85, kz - 3.6),
        lookFrom: new THREE.Vector3(rx, by + 1.4, rz),
        lookTo: new THREE.Vector3(rx, by + 1.45, rz),
        rahimPose: 'talking',
        showSedanAt: { x: this.betrayalPos.x + 28, z: this.betrayalPos.z + 2.6, yaw: -Math.PI * 0.5, beam: 1 },
        subtitle: {
          speaker: PLAYER_NAME,
          role: 'player',
          bn: 'ভিডিওটা দেখেছি, রহিম! গুদামে সেদিন তুমি নিজেও ছিলে! সত্যিটা বলো!',
          en: 'I watched the video, Rahim! You were inside that warehouse too! Tell me the truth!',
        },
      },
      {
        duration: 4.2,
        camFrom: new THREE.Vector3(rx - 0.8, by + 1.6, rz - 3.2),
        camTo: new THREE.Vector3(rx - 0.3, by + 1.5, rz - 2.5),
        lookFrom: new THREE.Vector3(rx, by + 1.48, rz),
        lookTo: new THREE.Vector3(rx, by + 1.48, rz),
        rahimPose: 'surrender',
        sting: 'high',
        showSedanAt: { x: this.betrayalPos.x + 14, z: this.betrayalPos.z + 2.6, yaw: -Math.PI * 0.5, beam: 1 },
        subtitle: {
          speaker: 'রহিম',
          role: 'rahim',
          bn: 'ক্ষমা করিস, কাইরো... আমি তোকে ব্যবহার করেছি। আমার আর কোনো উপায় ছিল না!',
          en: 'Forgive me, Kairo... I used you. I had no other choice left!',
        },
      },
      {
        duration: 4.0,
        camFrom: new THREE.Vector3(this.betrayalPos.x - 3.5, by + 1.9, this.betrayalPos.z - 6.8),
        camTo: new THREE.Vector3(this.betrayalPos.x + 0.2, by + 1.65, this.betrayalPos.z - 5.2),
        lookFrom: new THREE.Vector3(this.betrayalPos.x + 5.0, by + 1.25, this.betrayalPos.z + 2.2),
        lookTo: new THREE.Vector3(this.betrayalPos.x + 2.8, by + 1.35, this.betrayalPos.z + 1.4),
        showSedanAt: { x: this.betrayalPos.x + 2.8, z: this.betrayalPos.z + 2.6, yaw: -Math.PI * 0.5, beam: 1 },
        tariqVisible: true,
        tariqPos: { x: this.betrayalPos.x + 3.2, z: this.betrayalPos.z + 0.4, yaw: Math.PI },
        tariqPose: 'none',
        subtitle: {
          speaker: 'তারিক',
          role: 'tariq',
          bn: 'দারুণ কাজ করেছো, রহিম। আর কাইরো... তুমি অনেক আগেই এই খেলায় ঢুকে পড়েছো।',
          en: "Well done, Rahim. And Kairo... you stepped into this game long before tonight.",
        },
      },
      {
        duration: 4.2,
        camFrom: new THREE.Vector3(this.betrayalPos.x + 1.4, by + 1.65, this.betrayalPos.z - 2.6),
        camTo: new THREE.Vector3(this.betrayalPos.x + 2.0, by + 1.55, this.betrayalPos.z - 1.9),
        lookFrom: new THREE.Vector3(this.betrayalPos.x + 3.2, by + 1.48, this.betrayalPos.z + 0.4),
        lookTo: new THREE.Vector3(this.betrayalPos.x + 3.2, by + 1.48, this.betrayalPos.z + 0.4),
        showSedanAt: { x: this.betrayalPos.x + 2.8, z: this.betrayalPos.z + 2.6, yaw: -Math.PI * 0.5, beam: 1 },
        tariqVisible: true,
        tariqPos: { x: this.betrayalPos.x + 3.2, z: this.betrayalPos.z + 0.4, yaw: Math.PI },
        tariqPose: 'talking',
        sting: 'high',
        subtitle: {
          speaker: 'তারিক',
          role: 'tariq',
          bn: 'যদি সত্যিটা জানতে চাও... সাহস থাকলে আমাকে ধরো!',
          en: 'If you really want the truth... catch me if you can!',
        },
      },
      {
        duration: 2.6,
        camFrom: new THREE.Vector3(this.betrayalPos.x - 4.2, by + 2.5, this.betrayalPos.z - 6.0),
        camTo: new THREE.Vector3(this.betrayalPos.x - 5.5, by + 2.9, this.betrayalPos.z - 5.0),
        lookFrom: new THREE.Vector3(this.betrayalPos.x + 2.0, by + 1.2, this.betrayalPos.z + 2.0),
        lookTo: new THREE.Vector3(this.betrayalPos.x, by + 1.2, this.betrayalPos.z + 18.0),
        showSedanAt: { x: this.betrayalPos.x, z: this.betrayalPos.z + 12.0, yaw: 0, beam: 1 },
        tariqVisible: false,
        rahimPose: 'surrender',
      },
    ];
    this.startShots(() => {
      this.rahimRig.group.visible = false;
      this.tariqRig.group.visible = false;
      this.activeSubtitle = null;
      this.beginPursuit();
    });
  }

  private beginPursuit(): void {
    this.phase = 'pursuit_drive';
    this.pursuitWaypointIdx = 1;
    this.pursuitPos.set(PURSUIT_ROUTE[0].x, this.host.getGroundHeight(PURSUIT_ROUTE[0].x, PURSUIT_ROUTE[0].z), PURSUIT_ROUTE[0].z + 8);
    this.pursuitYaw = 0;
    this.pursuitSignalLost = false;
    this.lastKnownPos = { x: this.pursuitPos.x, z: this.pursuitPos.z };
    this.lastKnownUpdateTimer = 0;
    this.sedan.group.visible = true;
    this.sedan.group.position.copy(this.pursuitPos);
    this.sedan.group.rotation.y = this.pursuitYaw;
    this.pursuitDiamond.visible = true;
    this.setSedanLights(true);
    this.host.setWaypoint(
      { x: this.pursuitPos.x, z: this.pursuitPos.z, labelBn: 'তারিকের কালো গাড়ি', labelEn: "Tariq's Sedan" },
      true,
    );
    this.host.showToast('তারিকের কালো গাড়িটি অনুসরণ করুন! গাড়ি বা বাইক নিয়ে পিছু নিন');
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  private enterWarehousePhase(): void {
    this.phase = 'explore_warehouse';
    this.pursuitDiamond.visible = false;
    this.pursuitSignalLost = false;
    this.lastKnownPos = null;
    // Park sedan inside right side of the warehouse as clue #2
    const wy = this.host.getGroundHeight(WAREHOUSE_CENTER.x, WAREHOUSE_CENTER.z);
    this.sedan.group.visible = true;
    this.sedan.group.position.set(WAREHOUSE_CENTER.x + 5.2, wy + 0.08, WAREHOUSE_CENTER.z - 2.6);
    this.sedan.group.rotation.y = Math.PI - 0.14;
    this.setSedanLights(false);
    this.updateClueNodeVisibility(true);
    this.host.stopCinematicMood();
    this.host.playCinematicMood('clue');
    this.host.playSuspenseSting('low');
    this.setObjectiveWaypoint(WAREHOUSE_CENTER.x, WAREHOUSE_CENTER.z - 8, 'গোপন গুদাম · Secret Warehouse');
    this.host.showToast('গোপন গুদামের ভেতর ঢুকে ৪টি প্রমাণ পরীক্ষা করুন');
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  public examineNearestClue(): void {
    if (this.phase !== 'explore_warehouse' || !this.nearClueId) return;
    const id = this.nearClueId;
    if (this.warehouseCluesFound.has(id)) return;
    this.warehouseCluesFound.add(id);
    this.activeClueId = id;
    this.phase = 'clue_inspect';
    this.updateClueNodeVisibility(true);
    this.host.playSuspenseSting(id === 'kairo_photo' ? 'high' : 'low');
    this.host.playSignalBeep();
    if (this.warehouseCluesFound.size >= WAREHOUSE_CLUES.length) {
      this.pendingScene7AfterClue = true;
      this.objectiveMarker.group.visible = false;
    }
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  public dismissCluePopup(): void {
    if (this.phase !== 'clue_inspect') return;
    this.activeClueId = null;
    if (this.pendingScene7AfterClue) {
      this.pendingScene7AfterClue = false;
      this.beginScene7Call();
    } else {
      this.phase = 'explore_warehouse';
    }
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  private beginScene7Call(): void {
    this.host.stopCinematicMood();
    this.host.playCinematicMood('mystery');
    this.host.playSuspenseSting('high');
    this.phase = 'incoming_call_2';
    this.ringTimer = 0.05;
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  private finishCall2(): void {
    bengaliVoice.stop();
    this.host.playSignalBeep();
    this.host.playPhoneEndCall();
    this.host.playSuspenseSting('high');
    this.activeSubtitle = null;

    const wy = this.host.getGroundHeight(WAREHOUSE_CENTER.x, WAREHOUSE_CENTER.z);
    const p = this.host.getPlayerPosition();
    this.phase = 'ending_cutscene';
    this.cutsceneLabel = 'SCENE 7 · THE LAST SIGNAL';
    this.shots = [
      {
        duration: 4.5,
        camFrom: new THREE.Vector3(p.x + 1.8, wy + 1.8, p.z - 2.8),
        camTo: new THREE.Vector3(WAREHOUSE_CENTER.x, wy + 4.8, WAREHOUSE_CENTER.z - 16),
        lookFrom: new THREE.Vector3(p.x, wy + 1.4, p.z),
        lookTo: new THREE.Vector3(WAREHOUSE_CENTER.x, wy + 2.5, WAREHOUSE_CENTER.z + 2),
        subtitle: {
          speaker: 'গোপন নম্বর',
          role: 'unknown',
          bn: 'এটা শেষ নয়, কাইরো... আসল গল্প সবে শুরু হলো।',
          en: "This isn't over, Kairo... the real story has only just begun.",
        },
      },
      {
        duration: 5.0,
        camFrom: new THREE.Vector3(WAREHOUSE_CENTER.x - 10, wy + 8.5, WAREHOUSE_CENTER.z - 24),
        camTo: new THREE.Vector3(WAREHOUSE_CENTER.x + 14, wy + 18.0, WAREHOUSE_CENTER.z - 42),
        lookFrom: new THREE.Vector3(WAREHOUSE_CENTER.x, wy + 2.4, WAREHOUSE_CENTER.z),
        lookTo: new THREE.Vector3(WAREHOUSE_CENTER.x - 8, wy + 1.0, WAREHOUSE_CENTER.z + 6),
        sting: 'high',
      },
    ];
    this.startShots(() => this.completeMission());
  }

  private completeMission(): void {
    bengaliVoice.stop();
    this.host.stopCinematicMood();
    this.activeSubtitle = null;
    const rewardTaka = this.isReplay ? REPLAY_REWARD_TAKA : FIRST_REWARD_TAKA;
    const rewardXp = this.isReplay ? REPLAY_REWARD_XP : FIRST_REWARD_XP;
    const rewardRep = this.isReplay ? REPLAY_REWARD_REP : FIRST_REWARD_REP;
    this.completed = true;
    this.phase = 'completed';
    this.host.setWaypoint(null, true);
    this.host.awardReward(rewardTaka, rewardXp, rewardRep);
    this.host.playMissionComplete();
    this.host.saveGame();
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  public dismissComplete(): void {
    if (this.phase !== 'completed') return;
    this.cleanupActiveEntities();
    this.phase = 'idle';
    this.host.setNightMood(false);
    this.refreshStartMarker();
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  private startShots(onDone: () => void): void {
    this.shotIndex = 0;
    this.shotElapsed = 0;
    this.totalShotDuration = Math.max(0.5, this.shots.reduce((acc, s) => acc + s.duration, 0));
    this.onCutsceneComplete = onDone;
    if (this.shots.length > 0) {
      this.enterShot(this.shots[0], 0);
    }
    this.hudDirty = true;
    this.host.onHudDirty();
  }

  private enterShot(shot: CutsceneShot, idx: number): void {
    if (shot.sting) {
      this.host.playSuspenseSting(shot.sting);
    }
    this.activeSubtitle = shot.subtitle ?? null;
    if (shot.subtitle) {
      const key = `${this.phase}_${idx}`;
      if (this.lastSpokenKey !== key) {
        this.lastSpokenKey = key;
        bengaliVoice.speak(shot.subtitle.bn, shot.subtitle.role);
      }
    }
  }

  public tryInteract(): boolean {
    if (this.phase === 'go_laptop' && this.nearLaptop) {
      this.host.exitVehicleIfDriving();
      this.phase = 'inspect_usb';
      this.host.playSignalBeep();
      this.objectiveMarker.group.visible = false;
      this.hudDirty = true;
      this.host.onHudDirty();
      return true;
    }
    if (this.phase === 'explore_warehouse' && this.nearClueId) {
      this.examineNearestClue();
      return true;
    }
    return false;
  }

  public update(dt: number, elapsed: number, playerRig: CharacterRig | null, inOtherActivity: boolean): void {
    this.animTime = elapsed;
    const p = this.host.getPlayerPosition();

    // Gentle pulse for markers
    const pulse = 1 + Math.sin(elapsed * 3.4) * 0.1;
    if (this.startMarker.group.visible) {
      this.startMarker.ring.scale.setScalar(pulse);
      this.startMarker.diamond.rotation.y = elapsed * 1.9;
      this.startMarker.diamond.position.y = 2.4 + Math.sin(elapsed * 2.5) * 0.18;
    }
    if (this.objectiveMarker.group.visible) {
      this.objectiveMarker.ring.scale.setScalar(pulse);
      this.objectiveMarker.diamond.rotation.y = elapsed * 2.2;
      this.objectiveMarker.diamond.position.y = 2.5 + Math.sin(elapsed * 2.8) * 0.2;
    }
    if (this.pursuitDiamond.visible) {
      this.pursuitDiamond.rotation.y = elapsed * 3.2;
      this.pursuitDiamond.position.y = 3.5 + Math.sin(elapsed * 4.5) * 0.25;
    }

    // Distance-gate warehouse PointLight for smooth Android FPS
    if (this.warehouseLight) {
      const distW = Math.hypot(p.x - WAREHOUSE_CENTER.x, p.z - WAREHOUSE_CENTER.z);
      const activeLight = distW < 42 || this.phase === 'explore_warehouse' || this.phase === 'clue_inspect' || this.phase === 'ending_cutscene';
      this.warehouseLight.visible = activeLight;
      if (activeLight) {
        const flicker = Math.sin(elapsed * 11.3) > 0.92 ? 0.65 : 1.0;
        this.warehouseLight.intensity = 1.9 * flicker;
        if (this.warehouseLampBulb) {
          (this.warehouseLampBulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.6 * flicker;
        }
      }
    }

    // Rotate active warehouse clue beacons
    for (const [id, node] of this.clueNodes.entries()) {
      if (node.diamond.visible && !this.warehouseCluesFound.has(id)) {
        node.diamond.rotation.y = elapsed * 2.4;
        node.ring.scale.setScalar(1 + Math.sin(elapsed * 3.6 + node.pos.x) * 0.08);
      }
    }

    // Idle start trigger
    if (this.phase === 'idle') {
      if (!inOtherActivity) {
        const dist = Math.hypot(p.x - this.startPos.x, p.z - this.startPos.z);
        if (dist < 2.9) {
          this.startMission();
        }
      }
      return;
    }

    if (this.isActive()) {
      this.elapsedSec += dt;
    }

    // Phase ticks
    if (this.phase === 'incoming_call_1' || this.phase === 'incoming_call_2') {
      this.ringTimer -= dt;
      if (this.ringTimer <= 0) {
        this.host.playPhoneRing();
        this.ringTimer = 2.1;
      }
    } else if (this.phase === 'call_1_active') {
      this.callLineTimer += dt;
      if (this.callLineTimer >= 6.8) {
        this.advance();
      }
    } else if (this.phase === 'call_2_active') {
      this.callLineTimer += dt;
      if (this.callLineTimer >= 6.6) {
        this.advance();
      }
    } else if (this.phase === 'go_meeting') {
      if (this.rahimRig.group.visible) {
        animateCharacterRig(this.rahimRig, 0, true, false, elapsed, dt, 0, false, 0, 'phone');
      }
      const dist = Math.hypot(p.x - this.meetingPos.x, p.z - this.meetingPos.z);
      if (dist < 7.5) {
        this.beginMeetingCutscene();
      }
    } else if (this.phase === 'go_laptop') {
      const dist = Math.hypot(p.x - this.laptopPos.x, p.z - this.laptopPos.z);
      const nextNear = dist < 3.4;
      if (nextNear !== this.nearLaptop) {
        this.nearLaptop = nextNear;
        this.hudDirty = true;
      }
    } else if (this.phase === 'go_betrayal') {
      if (this.rahimRig.group.visible) {
        animateCharacterRig(this.rahimRig, 0, true, false, elapsed, dt, 0, false, 0, 'none');
      }
      const dist = Math.hypot(p.x - this.betrayalPos.x, p.z - this.betrayalPos.z);
      if (dist < 10.5) {
        this.beginBetrayalCutscene();
      }
    } else if (this.phase === 'pursuit_drive') {
      this.updatePursuit(dt, elapsed, p);
    } else if (this.phase === 'explore_warehouse') {
      let closestId: LastSignalWarehouseClueId | null = null;
      let closestDist = 3.2;
      for (const [id, node] of this.clueNodes.entries()) {
        if (this.warehouseCluesFound.has(id)) continue;
        const d = Math.hypot(p.x - node.pos.x, p.z - node.pos.z);
        if (d < closestDist) {
          closestDist = d;
          closestId = id;
        }
      }
      if (closestId !== this.nearClueId) {
        this.nearClueId = closestId;
        this.hudDirty = true;
      }
    } else if (this.isCinematicActive()) {
      this.updateCutscene(dt, elapsed, playerRig);
    }

    if (elapsed - this.lastHudEmit > 0.18 || this.hudDirty) {
      this.lastHudEmit = elapsed;
      this.hudDirty = false;
      this.host.onHudDirty();
    }
  }

  private updatePursuit(dt: number, elapsed: number, p: THREE.Vector3): void {
    const target = PURSUIT_ROUTE[this.pursuitWaypointIdx];
    const distPlayerToSedan = Math.hypot(p.x - this.pursuitPos.x, p.z - this.pursuitPos.z);
    const distPlayerToWarehouse = Math.hypot(p.x - WAREHOUSE_CENTER.x, p.z - (WAREHOUSE_CENTER.z - 12));

    // Adaptive rubber-banding so chase feels thrilling on car or bike
    let speed = 18.5;
    if (distPlayerToSedan > 95) speed = 11.5;
    else if (distPlayerToSedan > 65) speed = 14.2;
    else if (distPlayerToSedan < 22) speed = 22.0;

    if (target) {
      const dx = target.x - this.pursuitPos.x;
      const dz = target.z - this.pursuitPos.z;
      const d = Math.hypot(dx, dz);
      if (d < 4.5) {
        this.pursuitWaypointIdx += 1;
      } else {
        const step = Math.min(d, speed * dt);
        this.pursuitPos.x += (dx / d) * step;
        this.pursuitPos.z += (dz / d) * step;
        this.pursuitPos.y = this.host.getGroundHeight(this.pursuitPos.x, this.pursuitPos.z);
        this.pursuitYaw = Math.atan2(dx, dz);
      }
    }

    this.sedan.group.position.copy(this.pursuitPos);
    this.sedan.group.rotation.y = this.pursuitYaw;
    for (const w of this.sedan.wheels) {
      w.rotation.x += speed * dt * 2.2;
    }

    // Track signal-lost / last-known-location fallback
    this.lastKnownUpdateTimer += dt;
    this.signalLostBeepCooldown = Math.max(0, this.signalLostBeepCooldown - dt);
    if (distPlayerToSedan > 135) {
      if (!this.pursuitSignalLost) {
        this.pursuitSignalLost = true;
        this.lastKnownPos = { x: this.pursuitPos.x, z: this.pursuitPos.z };
        if (this.signalLostBeepCooldown <= 0) {
          this.host.playSignalBeep();
          this.signalLostBeepCooldown = 6;
        }
        this.host.showToast('সিগন্যাল দুর্বল! শেষ লোকেশন অনুসরণ করুন');
      } else if (this.lastKnownUpdateTimer > 5.0) {
        this.lastKnownUpdateTimer = 0;
        this.lastKnownPos = { x: this.pursuitPos.x, z: this.pursuitPos.z };
      }
    } else if (this.pursuitSignalLost && distPlayerToSedan < 105) {
      this.pursuitSignalLost = false;
      this.host.showToast('গাড়িটি আবার নজরে এসেছে!');
    }

    const wpPos = this.pursuitSignalLost && this.lastKnownPos ? this.lastKnownPos : this.pursuitPos;
    this.host.setWaypoint(
      {
        x: wpPos.x,
        z: wpPos.z,
        labelBn: this.pursuitSignalLost ? 'শেষ জানা লোকেশন' : 'তারিকের কালো গাড়ি',
        labelEn: this.pursuitSignalLost ? 'Last Known Location' : "Tariq's Sedan",
      },
      true,
    );

    // Arrival condition
    if (
      this.pursuitWaypointIdx >= PURSUIT_ROUTE.length ||
      (this.pursuitWaypointIdx >= 6 && distPlayerToWarehouse < 22)
    ) {
      this.enterWarehousePhase();
    }
    void elapsed;
  }

  private updateCutscene(dt: number, elapsed: number, playerRig: CharacterRig | null): void {
    const shot = this.shots[this.shotIndex];
    if (!shot) return;
    this.shotElapsed += dt;
    const t = Math.min(1, this.shotElapsed / Math.max(0.1, shot.duration));

    if (shot.showSedanAt) {
      const sy = this.host.getGroundHeight(shot.showSedanAt.x, shot.showSedanAt.z);
      this.sedan.group.visible = true;
      this.sedan.group.position.set(shot.showSedanAt.x, sy, shot.showSedanAt.z);
      this.sedan.group.rotation.y = shot.showSedanAt.yaw;
      this.setSedanLights(shot.showSedanAt.beam > 0.2);
    }

    if (shot.rahimMove) {
      const rx = THREE.MathUtils.lerp(shot.rahimMove.fromX, shot.rahimMove.toX, t);
      const rz = THREE.MathUtils.lerp(shot.rahimMove.fromZ, shot.rahimMove.toZ, t);
      this.rahimRig.group.visible = true;
      this.rahimRig.group.position.set(rx, this.host.getGroundHeight(rx, rz), rz);
      this.rahimRig.group.rotation.y = shot.rahimMove.yaw;
      animateCharacterRig(this.rahimRig, shot.rahimMove.speed, true, false, elapsed, dt);
    } else if (this.rahimRig.group.visible) {
      animateCharacterRig(this.rahimRig, 0, true, false, elapsed, dt, 0, false, 0, shot.rahimPose ?? 'none');
    }

    if (shot.tariqVisible !== undefined) {
      this.tariqRig.group.visible = shot.tariqVisible;
    }
    if (shot.tariqPos && this.tariqRig.group.visible) {
      const ty = this.host.getGroundHeight(shot.tariqPos.x, shot.tariqPos.z);
      this.tariqRig.group.position.set(shot.tariqPos.x, ty, shot.tariqPos.z);
      this.tariqRig.group.rotation.y = shot.tariqPos.yaw;
      animateCharacterRig(this.tariqRig, 0, true, false, elapsed, dt, 0, false, 0, shot.tariqPose ?? 'none');
    }

    this.usbMesh.visible = Boolean(shot.usbVisible);
    if (this.usbMesh.visible) {
      this.usbMesh.rotation.y = elapsed * 2.5;
    }

    if (playerRig) {
      animateCharacterRig(playerRig, 0, true, false, elapsed, dt, 0, false, 0, shot.kairoPose ?? 'none');
    }

    if (this.shotElapsed >= shot.duration) {
      this.shotIndex += 1;
      this.shotElapsed = 0;
      if (this.shotIndex >= this.shots.length) {
        const done = this.onCutsceneComplete;
        this.onCutsceneComplete = null;
        if (done) done();
      } else {
        this.enterShot(this.shots[this.shotIndex], this.shotIndex);
      }
      this.hudDirty = true;
      this.host.onHudDirty();
    }
  }

  public updateCamera(camera: THREE.PerspectiveCamera): boolean {
    if (!this.isCinematicActive()) return false;
    const shot = this.shots[this.shotIndex];
    if (!shot) return false;
    const rawT = Math.min(1, this.shotElapsed / Math.max(0.1, shot.duration));
    const smoothT = rawT * rawT * (3 - 2 * rawT);
    this.tmpVec.lerpVectors(shot.camFrom, shot.camTo, smoothT);
    this.tmpLook.lerpVectors(shot.lookFrom, shot.lookTo, smoothT);
    camera.position.copy(this.tmpVec);
    camera.lookAt(this.tmpLook);
    return true;
  }

  private getCurrentStep(): number {
    switch (this.phase) {
      case 'incoming_call_1':
      case 'call_1_active':
        return 1;
      case 'go_meeting':
      case 'meeting_cutscene':
        return 2;
      case 'go_laptop':
      case 'inspect_usb':
        return 3;
      case 'go_betrayal':
      case 'betrayal_cutscene':
        return 4;
      case 'pursuit_drive':
        return 5;
      case 'explore_warehouse':
      case 'clue_inspect':
        return 6;
      case 'incoming_call_2':
      case 'call_2_active':
      case 'ending_cutscene':
      case 'completed':
        return 7;
      default:
        return 0;
    }
  }

  public getHudState(): LastSignalHudState {
    const p = this.host.getPlayerPosition();
    let objectiveBn = '';
    let objectiveEn = '';
    let objectiveTarget: LastSignalHudState['objectiveTarget'] = null;

    if (this.phase === 'incoming_call_1' || this.phase === 'call_1_active') {
      objectiveBn = 'অচেনা কলারের ফোন কল ধরুন';
      objectiveEn = 'Answer the incoming call';
    } else if (this.phase === 'go_meeting') {
      objectiveBn = 'দক্ষিণ লেকের নির্জন মোড়ে রহিমের সাথে দেখা করুন';
      objectiveEn = 'Meet Rahim near South Lake';
      objectiveTarget = { x: this.meetingPos.x, z: this.meetingPos.z, colorHex: '#f43f5e', labelBn: 'রহিমের সাথে দেখা' };
    } else if (this.phase === 'go_laptop') {
      objectiveBn = 'কাইরোর বাড়ির ল্যাপটপে USB ড্রাইভ পরীক্ষা করুন';
      objectiveEn = 'Examine the USB at your safe-house laptop';
      objectiveTarget = { x: this.laptopPos.x, z: this.laptopPos.z, colorHex: '#38bdf8', labelBn: 'ল্যাপটপ' };
    } else if (this.phase === 'inspect_usb') {
      objectiveBn = `USB প্রমাণ পরীক্ষা করুন (${this.inspectedEvidence.size}/4)`;
      objectiveEn = `Inspect USB evidence (${this.inspectedEvidence.size}/4)`;
    } else if (this.phase === 'go_betrayal') {
      objectiveBn = 'নর্থ বুলেভার্ডে রহিমের মুখোমুখি হন';
      objectiveEn = 'Confront Rahim at North Boulevard';
      objectiveTarget = { x: this.betrayalPos.x, z: this.betrayalPos.z, colorHex: '#f43f5e', labelBn: 'নর্থ বুলেভার্ড' };
    } else if (this.phase === 'pursuit_drive') {
      objectiveBn = this.pursuitSignalLost
        ? 'সিগন্যাল দুর্বল — শেষ জানা লোকেশন অনুসরণ করুন'
        : 'তারিকের কালো প্রিমিও গাড়ি অনুসরণ করুন';
      objectiveEn = this.pursuitSignalLost
        ? 'Signal weak — head to last known location'
        : "Pursue Tariq's black sedan";
      const tgt = this.pursuitSignalLost && this.lastKnownPos ? this.lastKnownPos : this.pursuitPos;
      objectiveTarget = { x: tgt.x, z: tgt.z, colorHex: '#ef4444', labelBn: this.pursuitSignalLost ? 'শেষ লোকেশন' : 'তারিক' };
    } else if (this.phase === 'explore_warehouse' || this.phase === 'clue_inspect') {
      objectiveBn = `গোপন গুদামে প্রমাণ খুঁজুন (${this.warehouseCluesFound.size}/${WAREHOUSE_CLUES.length})`;
      objectiveEn = `Search the warehouse (${this.warehouseCluesFound.size}/${WAREHOUSE_CLUES.length})`;
      objectiveTarget = { x: WAREHOUSE_CENTER.x, z: WAREHOUSE_CENTER.z, colorHex: '#fbbf24', labelBn: 'গোপন গুদাম' };
    } else if (this.phase === 'incoming_call_2' || this.phase === 'call_2_active') {
      objectiveBn = 'গোপন নম্বরের কলটি রিসিভ করুন';
      objectiveEn = 'Answer the private number call';
    }

    const distanceMeters = objectiveTarget
      ? Math.round(Math.hypot(p.x - objectiveTarget.x, p.z - objectiveTarget.z))
      : null;

    let cutsceneProgress = 0;
    if (this.isCinematicActive() && this.shots.length > 0) {
      let acc = 0;
      for (let i = 0; i < this.shotIndex; i++) acc += this.shots[i].duration;
      acc += this.shotElapsed;
      cutsceneProgress = Math.min(1, acc / this.totalShotDuration);
    }

    const call: LastSignalHudState['call'] =
      this.phase === 'incoming_call_1'
        ? {
            kind: 'rahim_intro',
            state: 'ringing',
            callerNameBn: 'অচেনা নম্বর',
            callerNameEn: 'Unknown Number',
            numberLabel: '+880 17XX-XX4912',
            line: null,
            lineIndex: 0,
            lineTotal: CALL_1_LINES.length,
            durationSec: 0,
          }
        : this.phase === 'call_1_active'
          ? {
              kind: 'rahim_intro',
              state: 'connected',
              callerNameBn: 'রহিম',
              callerNameEn: 'RAHIM',
              numberLabel: '+880 17XX-XX4912',
              line: CALL_1_LINES[this.callLineIndex] ?? null,
              lineIndex: this.callLineIndex,
              lineTotal: CALL_1_LINES.length,
              durationSec: Math.round(this.elapsedSec),
            }
          : this.phase === 'incoming_call_2'
            ? {
                kind: 'unknown_final',
                state: 'ringing',
                callerNameBn: 'গোপন নম্বর',
                callerNameEn: 'PRIVATE NUMBER',
                numberLabel: 'CALLER ID BLOCKED',
                line: null,
                lineIndex: 0,
                lineTotal: CALL_2_LINES.length,
                durationSec: 0,
              }
            : this.phase === 'call_2_active'
              ? {
                  kind: 'unknown_final',
                  state: 'connected',
                  callerNameBn: 'গোপন নম্বর',
                  callerNameEn: 'PRIVATE NUMBER',
                  numberLabel: 'ENCRYPTED LINE',
                  line: CALL_2_LINES[this.callLineIndex] ?? null,
                  lineIndex: this.callLineIndex,
                  lineTotal: CALL_2_LINES.length,
                  durationSec: Math.round(this.elapsedSec),
                }
              : null;

    const activeClueDef = this.activeClueId
      ? WAREHOUSE_CLUES.find((c) => c.id === this.activeClueId) ?? null
      : null;

    const nearClueDef = this.nearClueId
      ? WAREHOUSE_CLUES.find((c) => c.id === this.nearClueId) ?? null
      : null;

    return {
      id: LAST_SIGNAL_MISSION_ID,
      titleEn: MISSION_TITLE_EN,
      titleBn: MISSION_TITLE_BN,
      phase: this.phase,
      active: this.isActive(),
      completed: this.completed,
      showStartMarker: this.phase === 'idle',
      startX: this.startPos.x,
      startZ: this.startPos.z,
      step: this.getCurrentStep(),
      totalSteps: TOTAL_STEPS,
      objectiveBn,
      objectiveEn,
      distanceMeters,
      objectiveTarget,
      pursuitActive: this.phase === 'pursuit_drive',
      pursuitTargetPos:
        this.phase === 'pursuit_drive' ? { x: this.pursuitPos.x, z: this.pursuitPos.z } : null,
      pursuitDistanceMeters:
        this.phase === 'pursuit_drive'
          ? Math.round(Math.hypot(p.x - this.pursuitPos.x, p.z - this.pursuitPos.z))
          : null,
      pursuitSignalLost: this.pursuitSignalLost,
      lastKnownPos: this.lastKnownPos ? { ...this.lastKnownPos } : null,
      inputLocked: this.isInputLocked(),
      cinematicActive: this.isCinematicActive(),
      cutsceneProgress,
      cutsceneLabel: this.isCinematicActive() ? this.cutsceneLabel : null,
      subtitle: this.activeSubtitle,
      call,
      laptopOpen: this.phase === 'inspect_usb',
      inspectedEvidence: Array.from(this.inspectedEvidence),
      nearLaptop: this.phase === 'go_laptop' && this.nearLaptop,
      warehouseCluesFound: Array.from(this.warehouseCluesFound),
      warehouseCluesTotal: WAREHOUSE_CLUES.length,
      nearClue:
        this.phase === 'explore_warehouse' && nearClueDef
          ? { id: nearClueDef.id, labelBn: nearClueDef.labelBn, labelEn: nearClueDef.labelEn }
          : null,
      cluePopup:
        this.phase === 'clue_inspect' && activeClueDef
          ? {
              id: activeClueDef.id,
              titleBn: activeClueDef.titleBn,
              titleEn: activeClueDef.titleEn,
              imageUrl: activeClueDef.imageUrl,
              bodyBn: activeClueDef.bodyBn,
              bodyEn: activeClueDef.bodyEn,
              index: this.warehouseCluesFound.size,
              total: WAREHOUSE_CLUES.length,
            }
          : null,
      elapsedSec: this.elapsedSec,
      rewardTaka: this.isReplay ? REPLAY_REWARD_TAKA : FIRST_REWARD_TAKA,
      rewardXp: this.isReplay ? REPLAY_REWARD_XP : FIRST_REWARD_XP,
      rewardRep: this.isReplay ? REPLAY_REWARD_REP : FIRST_REWARD_REP,
      isReplay: this.isReplay,
    };
  }

  public dispose(): void {
    bengaliVoice.stop();
    this.host.stopCinematicMood();
    this.scene.remove(this.root);
    this.scene.remove(this.warehouseGroup);
  }
}
