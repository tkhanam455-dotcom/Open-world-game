import * as THREE from 'three';
import { DhakaAudioEngine } from './audio';
import { MaterialLibrary } from './materials';
import {
  animateCharacterRig,
  CharacterRig,
  createCharacterModel,
  createVehicleModel,
  setNpcGangAccent,
  setPoliceEquipment,
  VehicleModel,
} from './models';
import {
  computeRoadPursuitTarget,
  findRoadSpawnPoint,
  getWantedTierInfo,
  hasSegmentColliderOcclusion,
  PoliceRoadblockManager,
  shortestAngleDelta,
  slideAgainstColliders,
} from './policeSystem';
import {
  isPointOnRiverBridge,
  MAP_ROADS,
  MAP_WATER_BODIES,
  RIVER_BOUNDS,
  WORLD_BOUNDS,
} from './worldMapData';
import {
  BoxCollider,
  CityGangId,
  GangRadarBlip,
  InteractableTarget,
  NearbyRecruitNpcInfo,
  NearbyVehicleInfo,
  NpcPersonality,
  NpcRole,
  PLAYER_NAME,
  PoliceRadarBlip,
  TargetNpcHudInfo,
  VehicleCustomization,
  VehicleKind,
  VehicleVariantName,
  WeatherType,
} from './types';
import { CITY_GANGS_DEFAULT, POLICE_STATION_POS } from './crimeData';
import {
  DayPeriod,
  getDayPeriod,
  getDesiredCivilianCount,
  isRoleActiveAtPeriod,
  NpcLifeActivity,
  NpcPropKind,
  pickAmbientActivity,
  pickContextualGreeting,
} from './npcLifeSystem';
import { findClearGroundSpot, GANG_FACTION_MAP, INITIAL_TERRITORIES } from './gangSystem';
import { getVehicleCatalogEntry } from './vehicleCatalog';

interface RouteWaypoint {
  x: number;
  z: number;
}

export interface TrafficAgent {
  id: string;
  kind: VehicleKind;
  variantName: VehicleVariantName;
  labelBn: string;
  labelEn: string;
  model: VehicleModel;
  route: RouteWaypoint[];
  wpIndex: number;
  baseSpeed: number;
  currentSpeed: number;
  laneOffset: number;
  hornCooldown: number;
  isParked: boolean;
  hasDriver: boolean;
  playerControlled: boolean;
  doorOpenTimer: number;
  suspPitch: number;
  suspRoll: number;
  scriptedTimer: number;
  custom?: VehicleCustomization;
  culledByDistance?: boolean;
  isPoliceUnit?: boolean;
  isAmbientPolice?: boolean;
  policeActive?: boolean;
  policeRole?: 'trailer' | 'interceptor' | 'flanker_l' | 'flanker_r';
  policeStuckTimer?: number;
  policeDeployCooldown?: number;
  policeLastX?: number;
  policeLastZ?: number;
}

interface NpcAgent {
  id: string;
  role: NpcRole;
  personality: NpcPersonality;
  nameBn: string;
  rig: CharacterRig;
  waypoints: RouteWaypoint[];
  wpIndex: number;
  speed: number;
  isStatic: boolean;
  isSitting: boolean;
  fixedYaw?: number;
  knockdownTimer: number;
  fleeTimer: number;
  hitVelX: number;
  hitVelZ: number;
  hp: number;
  maxHp: number;
  respawnTimer: number;
  gangId?: CityGangId;
  isGangLeader?: boolean;
  gangColorHex?: string;
  recruitedToPlayerGang?: boolean;
  hostileTimer: number;
  attackCooldown: number;
  punchAnimTimer: number;
  callHelpCooldown: number;
  homeX: number;
  homeZ: number;
  aggressiveRetaliate: boolean;
  isPooledPolice?: boolean;
  policeActive?: boolean;
  policeWarned?: boolean;
  policeWarnTimer?: number;
  policeWarnCount?: number;
  policeEquipMode?: 'holstered' | 'baton' | 'shock_baton';
  complyTimer?: number;
  vehicleHitCooldown?: number;
  arrestProximityTimer: number;
  isNeighborhoodLocal?: boolean;
  isPooledGang?: boolean;
  gangActive?: boolean;
  poolTag?: 'turf' | 'encounter';
  encounterLifeTimer?: number;
  homeTerritoryId?: string;
  retreatedByTakeover?: boolean;
  greetCooldown?: number;
  chatTimer?: number;
  chatPartnerYaw?: number;
  isPooledCivilian?: boolean;
  civilianActive?: boolean;
  civilianActivity?: NpcLifeActivity;
  pauseTimer?: number;
  pauseYaw?: number;
  hasUmbrella?: boolean;
  umbrellaGroup?: THREE.Group;
  umbrellaOpenFactor?: number;
  lifeProp?: NpcPropKind;
  lifePropMesh?: THREE.Object3D;
  waveTimer?: number;
  shelterActive?: boolean;
  shelterTargetX?: number;
  shelterTargetZ?: number;
  shelterYaw?: number;
  originalRole?: NpcRole;
  originalPersonality?: NpcPersonality;
  interactable: InteractableTarget;
}

export interface CombatWorldContext {
  playerDead: boolean;
  playerDriving: boolean;
  playerSpeed?: number;
  playerVx?: number;
  playerVz?: number;
  playerYaw?: number;
  playerAttackingRecent?: boolean;
  wantedStars: number;
  playerGangCreated: boolean;
  playerGangColorHex: string;
  rivalryUnlocked?: boolean;
  turfChallengeActive?: boolean;
  weather?: WeatherType;
  isRaining?: boolean;
  rainIntensity?: number;
  windStrength?: number;
  timeOfDayNormalized?: number;
  onPlayerHit: (damage: number, attackerNameBn: string, isPolice: boolean) => void;
  onPoliceWitnessCrime: (heatAmount: number, reasonBn: string) => void;
  onArrestAttemptReady: (officerNameBn: string) => void;
  onPoliceWarning?: (officerNameBn: string, warningNum: number) => void;
  onMinorCompliance?: (officerNameBn: string) => void;
  onPoliceProgressUpdate?: (arrestProgress: number, complyProgress: number) => void;
  onPoliceBatonEscalation?: (officerNameBn: string) => void;
  onAmbientDialogue?: (speaker: string, bn: string, en: string) => void;
  onNpcDefeatedByAlly?: (npcId: string, gangId?: CityGangId) => void;
}

export interface CombatHitResult {
  hit: boolean;
  npcId: string;
  hitPos: THREE.Vector3;
  npcName: string;
  personality: NpcPersonality;
  defeated: boolean;
  rewardTaka: number;
  gangRepGain: number;
  gangId?: CityGangId;
  witnessCrimeHeat: number;
  witnessReasonBn: string;
  reactionBn: string;
  reactionEn: string;
}

export interface BlastDamageResult {
  hitCount: number;
  hitPolice: boolean;
  victimIds: string[];
}

export interface HijackResult {
  ejected: boolean;
  isTwoWheeler: boolean;
  isPoliceVehicle: boolean;
  hitPos: THREE.Vector3;
  driverNameBn: string;
}

export interface TrafficAndNpcSystem {
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    viewDistance?: number,
    combatCtx?: CombatWorldContext,
  ) => void;
  setVisible: (visible: boolean) => void;
  getVehicleAvoidancePush: (
    px: number,
    pz: number,
    ignoreVehicleId?: string | null,
  ) => { pushX: number; pushZ: number; hit: boolean };
  findNearestVehicle: (pos: THREE.Vector3, maxDist: number) => NearbyVehicleInfo | null;
  findParkedVehicleByVariant: (variantName: VehicleVariantName) => TrafficAgent | undefined;
  spawnCustomVehicle: (
    variantName: VehicleVariantName,
    custom: VehicleCustomization,
    x: number,
    z: number,
    yaw: number,
    customId?: string,
  ) => TrafficAgent;
  removeVehicle: (id: string) => boolean;
  placeVehicleAt: (id: string, x: number, z: number, yaw: number) => void;
  spawnMissionBus: (x: number, z: number, yaw: number) => TrafficAgent;
  removeMissionBus: () => void;
  getVehicleById: (id: string) => TrafficAgent | undefined;
  setVehiclePlayerControlled: (id: string, controlled: boolean) => void;
  ejectDriverFromVehicle: (id: string, playerPos: THREE.Vector3) => HijackResult | null;
  triggerBusAllionEvent: (playerPos: THREE.Vector3) => void;
  tryPunchNpc: (
    playerPos: THREE.Vector3,
    playerYaw: number,
    damage?: number,
    range?: number,
    isShock?: boolean,
  ) => CombatHitResult | null;
  applyProjectileHit: (
    pos: THREE.Vector3,
    damage: number,
    isBlast?: boolean,
  ) => CombatHitResult | null;
  applyBlastDamage: (origin: THREE.Vector3, radius: number, damage: number) => BlastDamageResult;
  hasPoliceLineOfSight: (playerPos: THREE.Vector3, wantedStars?: number) => boolean;
  getNearestPoliceDistance: (playerPos: THREE.Vector3) => number;
  getNearestPoliceCarDistance: (playerPos: THREE.Vector3) => number;
  getPoliceRoadblockColliders: () => readonly BoxCollider[];
  getPoliceCruiserCollisionPush: (
    px: number,
    pz: number,
    radius: number,
    ignoreVehicleId?: string | null,
  ) => { pushX: number; pushZ: number; hit: boolean; cruiserSpeed: number };
  getPoliceRadarBlips: (wantedStars: number) => PoliceRadarBlip[];
  getActivePoliceCounts: () => { cars: number; officers: number; roadblocks: number };
  checkVehicleHitNpc: (
    vx: number,
    vz: number,
    speed: number,
    radius: number,
  ) => { npcId: string; npcName: string; personality: NpcPersonality; defeated: boolean } | null;
  findNearestRecruitableNpc: (
    playerPos: THREE.Vector3,
    playerGangCreated: boolean,
    memberCount: number,
    maxMembers: number,
  ) => NearbyRecruitNpcInfo | null;
  recruitNpcById: (
    npcId: string,
    playerGangColorHex: string,
  ) => { ok: boolean; nameBn: string; personalityLabelBn: string; power: number } | null;
  dismissAllCompanions: () => number;
  syncRecruitedMembers: (memberIds: string[], playerGangColorHex: string) => void;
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
  syncTerritoryOwnership: (owners: Record<string, CityGangId>) => void;
  getGangRadarBlips: () => GangRadarBlip[];
  getTargetNpcHud: (playerPos: THREE.Vector3) => TargetNpcHudInfo | null;
  resetTransientCombatState: () => void;
  npcInteractables: InteractableTarget[];
  dispose: () => void;
}

const _delta = new THREE.Vector3();
const _punchHitPos = new THREE.Vector3();
const _spawnOut = { x: 0, z: 0, yaw: 0 };
const _navOut = { x: 0, z: 0 };
const _slideOut = { x: 0, z: 0, hit: false };
const _cruiserPushOut = { pushX: 0, pushZ: 0, hit: false, cruiserSpeed: 0 };
const _countsOut = { cars: 0, officers: 0, roadblocks: 0 };
const _clearSpotOut = { x: 0, z: 0 };
const _clearSpotOut2 = { x: 0, z: 0 };

function isPointInWater(x: number, z: number, pad = 2.0): boolean {
  if (x >= RIVER_BOUNDS.waterMinX - pad && x <= RIVER_BOUNDS.waterMaxX + pad) {
    if (!isPointOnRiverBridge(x, z)) return true;
  }
  for (let i = 0; i < MAP_WATER_BODIES.length; i++) {
    const wb = MAP_WATER_BODIES[i];
    if (wb.kind === 'river') continue;
    if (
      x >= wb.x - pad &&
      x <= wb.x + wb.w + pad &&
      z >= wb.z - pad &&
      z <= wb.z + wb.h + pad
    ) {
      return true;
    }
  }
  return false;
}

const detachPoliceLightbarMats = (model: VehicleModel) => {
  if (!model.policeLightbar) return;
  model.policeLightbar.red.material = (
    model.policeLightbar.red.material as THREE.MeshStandardMaterial
  ).clone();
  model.policeLightbar.blue.material = (
    model.policeLightbar.blue.material as THREE.MeshStandardMaterial
  ).clone();
};

const setPoliceLightbarDim = (model: VehicleModel, dim = 0.14) => {
  if (!model.policeLightbar) return;
  (model.policeLightbar.red.material as THREE.MeshStandardMaterial).emissiveIntensity = dim;
  (model.policeLightbar.blue.material as THREE.MeshStandardMaterial).emissiveIntensity = dim;
  if (model.policeLightbar.redGlow) model.policeLightbar.redGlow.visible = false;
  if (model.policeLightbar.blueGlow) model.policeLightbar.blueGlow.visible = false;
};

const setPoliceLightbarFlash = (model: VehicleModel, flash: boolean, peak = 2.5) => {
  if (!model.policeLightbar) return;
  (model.policeLightbar.red.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? peak : 0.2;
  (model.policeLightbar.blue.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.2 : peak;
  if (model.policeLightbar.redGlow) model.policeLightbar.redGlow.visible = flash;
  if (model.policeLightbar.blueGlow) model.policeLightbar.blueGlow.visible = !flash;
};

const VEHICLE_VARIANT_LABELS: Record<VehicleVariantName, { bn: string; en: string }> = {
  mishuk: { bn: 'অটো মিশুক', en: 'Auto Mishuk' },
  cng: { bn: 'সিএনজি অটো', en: 'CNG Auto' },
  allion: { bn: 'টয়োটা এলিয়ন', en: 'Toyota Allion' },
  premio: { bn: 'টয়োটা প্রিমিও', en: 'Toyota Premio' },
  premio_2016: { bn: 'টয়োটা প্রিমিও (২০১৬)', en: 'Toyota Premio (2016)' },
  corolla_axio_2018: { bn: 'টয়োটা করোলা অ্যাক্সিও (২০১৮)', en: 'Toyota Corolla Axio (2018)' },
  chr: { bn: 'টয়োটা C-HR (SUV)', en: 'Toyota C-HR' },
  honda_civic: { bn: 'ক্লাসিক হোন্ডা সিভিক', en: 'Classic Honda Civic' },
  r15: { bn: 'ইয়ামাহা R15', en: 'Yamaha R15' },
  yamaha_r15_v4: { bn: 'ইয়ামাহা R15 V4', en: 'Yamaha R15 V4' },
  fzs: { bn: 'ইয়ামাহা FZ-S', en: 'Yamaha FZ-S' },
  cb_hornet_160r: { bn: 'হোন্ডা CB হর্নেট ১৬০R', en: 'Honda CB Hornet 160R' },
  classic_honda: { bn: 'পুরনো আমলের হোন্ডা', en: 'Classic Vintage Honda' },
  commuter_bike: { bn: 'কমিউটার ১১০ বাইক', en: 'Commuter 110cc Bike' },
  rickshaw: { bn: 'সাইকেল রিকশা', en: 'Cycle Rickshaw' },
  bus: { bn: 'লোকাল সিটি বাস', en: 'Local City Bus' },
  van: { bn: 'ডেলিভারি ভ্যান', en: 'Delivery Van' },
  truck: { bn: 'কার্গো ট্রাক', en: 'Cargo Truck' },
  bicycle: { bn: 'বাইসাইকেল', en: 'Bicycle' },
};

const HIGHWAY_LOOP_EAST: RouteWaypoint[] = [
  { x: 3.4, z: 205 },
  { x: 3.4, z: -205 },
  { x: -3.4, z: -205 },
  { x: -3.4, z: 205 },
];

const BAZAAR_CROSS_LOOP: RouteWaypoint[] = [
  { x: -215, z: 2.8 },
  { x: 215, z: 2.8 },
  { x: 215, z: -2.8 },
  { x: -215, z: -2.8 },
];

const CITY_OUTER_LOOP: RouteWaypoint[] = [
  { x: 62, z: 58 },
  { x: 62, z: -58 },
  { x: -65, z: -58 },
  { x: -65, z: 58 },
];

const EAST_COMMERCIAL_LOOP: RouteWaypoint[] = [
  { x: 145, z: 145 },
  { x: 145, z: -145 },
  { x: 215, z: -145 },
  { x: 215, z: 145 },
];

const NORTH_TERMINAL_LOOP: RouteWaypoint[] = [
  { x: 3.0, z: -145 },
  { x: 145, z: -145 },
  { x: 145, z: -58 },
  { x: 3.0, z: -58 },
];

const SOUTH_COLONY_LOOP: RouteWaypoint[] = [
  { x: -65, z: 58 },
  { x: 145, z: 58 },
  { x: 145, z: 145 },
  { x: -65, z: 145 },
];

const VILLAGE_RICKSHAW_LOOP: RouteWaypoint[] = [
  { x: -65, z: -135 },
  { x: -65, z: 135 },
  { x: -3.6, z: 135 },
  { x: -3.6, z: -135 },
];

const VILLAGE_WEST_LOOP: RouteWaypoint[] = [
  { x: -213.7, z: -120 },
  { x: -213.7, z: 120 },
  { x: -216.3, z: 120 },
  { x: -216.3, z: -120 },
];

// Expanded Outer-District Traffic Loops (aligned with MAP_ROADS, avoiding Western River)
const OUTER_NORTH_LOOP: RouteWaypoint[] = [
  { x: -65, z: -210 },
  { x: 295, z: -210 },
  { x: 295, z: -285 },
  { x: -65, z: -285 },
];

const OUTER_EAST_LOOP: RouteWaypoint[] = [
  { x: 215, z: 210 },
  { x: 215, z: -210 },
  { x: 365, z: -210 },
  { x: 365, z: 210 },
];

const OUTER_SOUTH_LOOP: RouteWaypoint[] = [
  { x: -65, z: 210 },
  { x: 295, z: 210 },
  { x: 295, z: 285 },
  { x: -65, z: 285 },
];

const OUTER_WEST_VILLAGE_LOOP: RouteWaypoint[] = [
  { x: -215, z: -210 },
  { x: -295, z: -210 },
  { x: -295, z: 210 },
  { x: -215, z: 210 },
];

// Wide, sparse highway loops for the 2 occasional ambient police patrol cruisers (away from spawn)
const POLICE_PATROL_LOOP_EAST: RouteWaypoint[] = [
  { x: 145, z: -285 },
  { x: 295, z: -285 },
  { x: 295, z: 285 },
  { x: 145, z: 285 },
];

const POLICE_PATROL_LOOP_RING: RouteWaypoint[] = [
  { x: 215, z: 210 },
  { x: 215, z: -210 },
  { x: -65, z: -210 },
  { x: -65, z: 210 },
];

const DIALOGUES_BY_ROLE: Record<NpcRole, { bn: string; en: string }[]> = {
  shopkeeper: [
    {
      bn: 'আসসালামু আলাইকুম, KAIRO! এক কাপ গরম চা দেবো? বাকি চেয়ে লজ্জা দিবেন না!',
      en: 'Assalamu Alaikum, KAIRO! Want hot cha? No credit please!',
    },
    {
      bn: 'সদর বাজারের খাঁটি রসমালাই আর গরম চা খেয়ে যান!',
      en: 'Try authentic Rosmalai and hot tea!',
    },
  ],
  student: [
    {
      bn: 'আসসালামু আলাইকুম! স্কুল ছুটির পর একটু ফুচকা খাবো।',
      en: 'Hello! After school, I am grabbing some fuchka.',
    },
    {
      bn: 'আমাদের সরকারি হাই স্কুল আর মডেল কলেজ সামনেই!',
      en: 'The Govt. High School and Model College are right ahead!',
    },
  ],
  rickshaw_puller: [
    {
      bn: 'মামা, সদর মোড়, পশ্চিম পাড়া না পুকুরপাড় যাবেন? উঠে পড়েন!',
      en: 'Hop on, mama! Heading to City Center, West Para, or Pondside?',
    },
    {
      bn: 'সকাল থেকে সবুজ গ্রাম আর সদর মোড় চালাচ্ছি, একটু চা খেয়ে নিই।',
      en: 'Been riding around Green Village and City Center since morning!',
    },
  ],
  office_worker: [
    {
      bn: 'সদর মোড়ে আজ বেশ জ্যাম, মিশুক আর এলিয়ন-প্রিমিওর ভিড়!',
      en: 'City Center is busy today — Mishuks, Allions, and Premios everywhere!',
    },
    {
      bn: 'সন্ধ্যার পর শহরের রাস্তার আলো দেখতে দারুণ লাগে।',
      en: 'The city streets look lively when the evening lights come on.',
    },
  ],
  vendor: [
    {
      bn: 'এই যে ভাই! টাটকা ঝালমুড়ি আর ফুচকা আছে, নিয়ে যান!',
      en: 'Hey brother! Fresh jhalmuri and fuchka right here!',
    },
    {
      bn: 'একদম ঘরের তৈরি মসলা ও তেঁতুলের টক!',
      en: 'Homemade spice mix and fresh tamarind sauce!',
    },
  ],
  citizen: [
    {
      bn: 'কেমন আছেন, KAIRO? শহরে স্বাগতম — পশ্চিম পাড়া, সবুজ গ্রাম আর পুকুরপাড় ঘুরে দেখুন!',
      en: 'Welcome, KAIRO! Explore West Para, Green Village, and South Pondside!',
    },
    {
      bn: 'বড় দীঘি আর দক্ষিণ পুকুরপাড়ে বসলে খুব ভালো লাগে।',
      en: 'Sitting by Boro Dighi and South Pondside feels so peaceful.',
    },
  ],
  police: [
    {
      bn: 'আইনশৃঙ্খলা বজায় রাখুন নাগরিক। কোনো ঝামেলা দেখলে জানাবেন।',
      en: 'Keep the peace, citizen. Stay safe on Cumilla streets.',
    },
    {
      bn: 'সদর পুলিশ টহল চলছে—নিয়ম মেনে গাড়ি চালান।',
      en: 'Sadar Police patrol active. Drive responsibly.',
    },
  ],
  bodybuilder: [
    {
      bn: 'রোজ ব্যায়াম করি ভাই! গায়ে হাত তোলার আগে দুবার ভাববেন।',
      en: 'Hit the gym every day, bro! Think twice before messing around.',
    },
    {
      bn: 'শক্তিশালী দল গড়তে চাইলে আমাদের মতো ফিট লোক নিন!',
      en: 'If you want tough crew members, look for strong folks like us!',
    },
  ],
  gang_member: [
    {
      bn: 'এটা আমাদের এলাকা—সম্মান রেখে চলবেন।',
      en: 'You are walking on our turf—show some respect.',
    },
    {
      bn: 'দলের অনুমতি ছাড়া ঝামেলা করলে ভালো হবে না!',
      en: 'Do not start trouble on our street!',
    },
  ],
};

function defaultVariantForKind(kind: VehicleKind): VehicleVariantName {
  if (kind === 'car') return 'allion';
  if (kind === 'motorcycle') return 'r15';
  return kind;
}

export function createTrafficAndNpcs(
  scene: THREE.Scene,
  mats: MaterialLibrary,
  audio: DhakaAudioEngine,
  colliders: readonly BoxCollider[] = [],
  groundHeightAt?: (x: number, z: number) => number,
): TrafficAndNpcSystem {
  const actorGroup = new THREE.Group();
  scene.add(actorGroup);
  const roadblocks = new PoliceRoadblockManager(scene);

  // Shared lightweight umbrella assets (single geometry pair + 5 classic colors for low mobile memory)
  const umbrellaShaftGeo = new THREE.CylinderGeometry(0.014, 0.016, 0.62, 5);
  const umbrellaCanopyGeo = new THREE.ConeGeometry(0.56, 0.24, 8, 1, true);
  const umbrellaShaftMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.55, metalness: 0.45 });
  const umbrellaCanopyMats = [0x111827, 0x1e3a8a, 0x7f1d1d, 0x065f46, 0x78350f].map(
    (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.68, metalness: 0.05, side: THREE.DoubleSide }),
  );
  // Shared low-poly handheld props for daily life (phone, tea cup, broom)
  const phoneBodyGeo = new THREE.BoxGeometry(0.068, 0.125, 0.014);
  const phoneScreenGeo = new THREE.PlaneGeometry(0.054, 0.1);
  const phoneBodyMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.65 });
  const phoneScreenMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });
  const teaCupGeo = new THREE.CylinderGeometry(0.044, 0.032, 0.085, 7);
  const teaCupMat = new THREE.MeshStandardMaterial({ color: 0xc27c3e, roughness: 0.72, metalness: 0.04 });
  const broomHandleGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.05, 5);
  const broomHeadGeo = new THREE.BoxGeometry(0.24, 0.16, 0.08);
  const broomHandleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
  const broomHeadMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.94 });

  const createLifePropMesh = (kind: NpcPropKind): THREE.Object3D | undefined => {
    if (kind === 'phone') {
      const g = new THREE.Group();
      const body = new THREE.Mesh(phoneBodyGeo, phoneBodyMat);
      const screen = new THREE.Mesh(phoneScreenGeo, phoneScreenMat);
      screen.position.z = 0.008;
      g.add(body, screen);
      g.position.set(0.02, -0.44, 0.06);
      g.rotation.x = -0.35;
      return g;
    }
    if (kind === 'tea_cup') {
      const cup = new THREE.Mesh(teaCupGeo, teaCupMat);
      cup.position.set(0.02, -0.46, 0.07);
      return cup;
    }
    if (kind === 'broom') {
      const g = new THREE.Group();
      const handle = new THREE.Mesh(broomHandleGeo, broomHandleMat);
      handle.position.set(0, -0.38, 0.08);
      handle.rotation.x = 0.25;
      const head = new THREE.Mesh(broomHeadGeo, broomHeadMat);
      head.position.set(0, -0.88, 0.2);
      g.add(handle, head);
      return g;
    }
    return undefined;
  };
  const findNearestShelterSpot = (
    x: number,
    z: number,
    out: { x: number; z: number; yaw: number },
  ): boolean => {
    let bestDistSq = 18 * 18;
    let found = false;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const w = c.maxX - c.minX;
      const d = c.maxZ - c.minZ;
      if (w < 2.6 || d < 2.6 || c.maxY < 2.4) continue;
      const clampedX = Math.max(c.minX, Math.min(c.maxX, x));
      const clampedZ = Math.max(c.minZ, Math.min(c.maxZ, z));
      const dx = x - clampedX;
      const dz = z - clampedZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        const pad = 0.88;
        if (Math.abs(dx) >= Math.abs(dz)) {
          const sx = x >= c.maxX ? c.maxX + pad : c.minX - pad;
          out.x = sx;
          out.z = clampedZ;
          out.yaw = x >= c.maxX ? Math.PI * 0.5 : -Math.PI * 0.5;
        } else {
          const sz = z >= c.maxZ ? c.maxZ + pad : c.minZ - pad;
          out.x = clampedX;
          out.z = sz;
          out.yaw = z >= c.maxZ ? 0 : Math.PI;
        }
        found = true;
      }
    }
    return found;
  };
  const _shelterTmp = { x: 0, z: 0, yaw: 0 };
  const _npcSlideTmp = { x: 0, z: 0, hit: false };

  const vehicles: TrafficAgent[] = [];
  const npcs: NpcAgent[] = [];
  const npcInteractables: InteractableTarget[] = [];

  // Heavy Auto/Mishuk presence + Toyota Allion/Premio + R15/FZ-S/Classic Honda + Bus/Rickshaw
  const vehicleSpecs: {
    kind: VehicleKind;
    variantName: VehicleVariantName;
    route: RouteWaypoint[];
    wp: number;
    speed: number;
    offset: number;
  }[] = [
    // Auto / Mishuk (frequent neighborhood presence)
    { kind: 'mishuk', variantName: 'mishuk', route: HIGHWAY_LOOP_EAST, wp: 0, speed: 7.4, offset: 0.4 },
    { kind: 'mishuk', variantName: 'mishuk', route: HIGHWAY_LOOP_EAST, wp: 2, speed: 7.2, offset: -0.4 },
    { kind: 'mishuk', variantName: 'mishuk', route: BAZAAR_CROSS_LOOP, wp: 0, speed: 7.0, offset: 0.2 },
    { kind: 'mishuk', variantName: 'mishuk', route: BAZAAR_CROSS_LOOP, wp: 2, speed: 7.3, offset: -0.2 },
    { kind: 'mishuk', variantName: 'mishuk', route: CITY_OUTER_LOOP, wp: 0, speed: 7.1, offset: 0.4 },
    { kind: 'mishuk', variantName: 'mishuk', route: SOUTH_COLONY_LOOP, wp: 1, speed: 7.0, offset: 0.3 },
    { kind: 'mishuk', variantName: 'mishuk', route: NORTH_TERMINAL_LOOP, wp: 0, speed: 7.1, offset: -0.3 },
    { kind: 'mishuk', variantName: 'mishuk', route: VILLAGE_WEST_LOOP, wp: 0, speed: 6.4, offset: 0 },

    // CNG Auto-Rickshaws
    { kind: 'cng', variantName: 'cng', route: HIGHWAY_LOOP_EAST, wp: 1, speed: 8.4, offset: 0.3 },
    { kind: 'cng', variantName: 'cng', route: BAZAAR_CROSS_LOOP, wp: 1, speed: 8.1, offset: 0 },
    { kind: 'cng', variantName: 'cng', route: EAST_COMMERCIAL_LOOP, wp: 0, speed: 8.2, offset: 0.2 },
    { kind: 'cng', variantName: 'cng', route: SOUTH_COLONY_LOOP, wp: 2, speed: 7.9, offset: 0 },

    // Urban Cars: Toyota Allion, Toyota Premio, Toyota C-HR & Classic Honda Civic
    { kind: 'car', variantName: 'allion', route: HIGHWAY_LOOP_EAST, wp: 0, speed: 9.2, offset: -0.3 },
    { kind: 'car', variantName: 'premio', route: HIGHWAY_LOOP_EAST, wp: 2, speed: 9.0, offset: 0.3 },
    { kind: 'car', variantName: 'chr', route: EAST_COMMERCIAL_LOOP, wp: 1, speed: 9.4, offset: 0 },
    { kind: 'car', variantName: 'honda_civic', route: BAZAAR_CROSS_LOOP, wp: 0, speed: 9.1, offset: -0.2 },
    { kind: 'car', variantName: 'chr', route: NORTH_TERMINAL_LOOP, wp: 2, speed: 9.3, offset: 0.3 },
    { kind: 'car', variantName: 'honda_civic', route: SOUTH_COLONY_LOOP, wp: 0, speed: 8.7, offset: 0 },
    { kind: 'car', variantName: 'premio', route: EAST_COMMERCIAL_LOOP, wp: 3, speed: 8.9, offset: 0.2 },
    // Natural random city traffic additions: Toyota Corolla Axio (2018) & Toyota Premio (2016)
    { kind: 'car', variantName: 'corolla_axio_2018', route: HIGHWAY_LOOP_EAST, wp: 1, speed: 9.0, offset: -0.25 },
    { kind: 'car', variantName: 'corolla_axio_2018', route: BAZAAR_CROSS_LOOP, wp: 2, speed: 8.7, offset: 0.15 },
    { kind: 'car', variantName: 'corolla_axio_2018', route: NORTH_TERMINAL_LOOP, wp: 0, speed: 8.9, offset: -0.2 },
    { kind: 'car', variantName: 'premio_2016', route: HIGHWAY_LOOP_EAST, wp: 3, speed: 9.2, offset: 0.2 },
    { kind: 'car', variantName: 'premio_2016', route: EAST_COMMERCIAL_LOOP, wp: 2, speed: 9.1, offset: -0.25 },
    { kind: 'car', variantName: 'premio_2016', route: CITY_OUTER_LOOP, wp: 1, speed: 9.0, offset: 0.2 },

    // Motorcycles: Urban sportbikes (R15/FZ-S) & rural-friendly Classic Vintage Honda + Commuter 110cc
    { kind: 'motorcycle', variantName: 'r15', route: HIGHWAY_LOOP_EAST, wp: 1, speed: 10.6, offset: -1.1 },
    { kind: 'motorcycle', variantName: 'fzs', route: BAZAAR_CROSS_LOOP, wp: 0, speed: 10.1, offset: -0.9 },
    { kind: 'motorcycle', variantName: 'commuter_bike', route: NORTH_TERMINAL_LOOP, wp: 1, speed: 9.0, offset: -0.8 },
    { kind: 'motorcycle', variantName: 'classic_honda', route: VILLAGE_RICKSHAW_LOOP, wp: 0, speed: 8.1, offset: 0.6 },
    { kind: 'motorcycle', variantName: 'classic_honda', route: VILLAGE_WEST_LOOP, wp: 2, speed: 7.8, offset: 0 },
    { kind: 'motorcycle', variantName: 'commuter_bike', route: SOUTH_COLONY_LOOP, wp: 3, speed: 8.8, offset: 0.6 },
    { kind: 'motorcycle', variantName: 'r15', route: EAST_COMMERCIAL_LOOP, wp: 2, speed: 10.4, offset: -0.7 },
    { kind: 'motorcycle', variantName: 'fzs', route: CITY_OUTER_LOOP, wp: 2, speed: 9.8, offset: -0.8 },
    // Natural random city traffic additions: Honda CB Hornet 160R & Yamaha R15 V4
    { kind: 'motorcycle', variantName: 'cb_hornet_160r', route: HIGHWAY_LOOP_EAST, wp: 0, speed: 10.2, offset: -1.0 },
    { kind: 'motorcycle', variantName: 'cb_hornet_160r', route: BAZAAR_CROSS_LOOP, wp: 3, speed: 9.8, offset: -0.8 },
    { kind: 'motorcycle', variantName: 'cb_hornet_160r', route: SOUTH_COLONY_LOOP, wp: 1, speed: 9.6, offset: -0.6 },
    { kind: 'motorcycle', variantName: 'yamaha_r15_v4', route: HIGHWAY_LOOP_EAST, wp: 2, speed: 11.4, offset: -1.1 },
    { kind: 'motorcycle', variantName: 'yamaha_r15_v4', route: EAST_COMMERCIAL_LOOP, wp: 1, speed: 11.2, offset: -0.9 },
    { kind: 'motorcycle', variantName: 'yamaha_r15_v4', route: CITY_OUTER_LOOP, wp: 0, speed: 11.0, offset: -0.8 },

    // City Buses, Rural Rickshaws & Bicycles, Van & Trucks
    { kind: 'bus', variantName: 'bus', route: HIGHWAY_LOOP_EAST, wp: 1, speed: 7.3, offset: 0 },
    { kind: 'bus', variantName: 'bus', route: NORTH_TERMINAL_LOOP, wp: 0, speed: 7.2, offset: 0 },
    { kind: 'bus', variantName: 'bus', route: EAST_COMMERCIAL_LOOP, wp: 0, speed: 7.4, offset: 0 },
    { kind: 'rickshaw', variantName: 'rickshaw', route: BAZAAR_CROSS_LOOP, wp: 1, speed: 4.1, offset: 1.5 },
    { kind: 'rickshaw', variantName: 'rickshaw', route: CITY_OUTER_LOOP, wp: 0, speed: 4.0, offset: 1.3 },
    { kind: 'rickshaw', variantName: 'rickshaw', route: SOUTH_COLONY_LOOP, wp: 2, speed: 3.9, offset: 1.3 },
    { kind: 'rickshaw', variantName: 'rickshaw', route: VILLAGE_RICKSHAW_LOOP, wp: 2, speed: 3.9, offset: 1.0 },
    { kind: 'rickshaw', variantName: 'rickshaw', route: VILLAGE_WEST_LOOP, wp: 1, speed: 3.8, offset: 0 },
    { kind: 'van', variantName: 'van', route: CITY_OUTER_LOOP, wp: 3, speed: 6.9, offset: 0 },
    { kind: 'truck', variantName: 'truck', route: HIGHWAY_LOOP_EAST, wp: 3, speed: 6.2, offset: 0 },
    { kind: 'truck', variantName: 'truck', route: EAST_COMMERCIAL_LOOP, wp: 2, speed: 6.4, offset: 0 },
    { kind: 'bicycle', variantName: 'bicycle', route: VILLAGE_RICKSHAW_LOOP, wp: 1, speed: 4.6, offset: 1.4 },
    { kind: 'bicycle', variantName: 'bicycle', route: VILLAGE_WEST_LOOP, wp: 3, speed: 4.5, offset: 0 },
    { kind: 'bicycle', variantName: 'bicycle', route: CITY_OUTER_LOOP, wp: 1, speed: 4.8, offset: 1.7 },
    { kind: 'bicycle', variantName: 'bicycle', route: SOUTH_COLONY_LOOP, wp: 0, speed: 4.7, offset: 1.5 },

    // Expanded Outer-District Traffic (balanced mix across North, East, South & West Village)
    { kind: 'bus', variantName: 'bus', route: OUTER_NORTH_LOOP, wp: 0, speed: 7.4, offset: 0 },
    { kind: 'mishuk', variantName: 'mishuk', route: OUTER_NORTH_LOOP, wp: 1, speed: 7.1, offset: 0.4 },
    { kind: 'car', variantName: 'allion', route: OUTER_NORTH_LOOP, wp: 2, speed: 9.1, offset: -0.3 },
    { kind: 'car', variantName: 'corolla_axio_2018', route: OUTER_NORTH_LOOP, wp: 3, speed: 8.9, offset: 0.25 },
    { kind: 'motorcycle', variantName: 'fzs', route: OUTER_EAST_LOOP, wp: 0, speed: 10.0, offset: -0.9 },
    { kind: 'car', variantName: 'chr', route: OUTER_EAST_LOOP, wp: 1, speed: 9.3, offset: 0.2 },
    { kind: 'car', variantName: 'premio_2016', route: OUTER_SOUTH_LOOP, wp: 3, speed: 9.1, offset: -0.2 },
    { kind: 'cng', variantName: 'cng', route: OUTER_EAST_LOOP, wp: 2, speed: 8.2, offset: 0 },
    { kind: 'mishuk', variantName: 'mishuk', route: OUTER_SOUTH_LOOP, wp: 0, speed: 7.0, offset: 0.3 },
    { kind: 'motorcycle', variantName: 'commuter_bike', route: OUTER_SOUTH_LOOP, wp: 1, speed: 8.9, offset: -0.7 },
    { kind: 'rickshaw', variantName: 'rickshaw', route: OUTER_SOUTH_LOOP, wp: 2, speed: 3.9, offset: 1.2 },
    { kind: 'rickshaw', variantName: 'rickshaw', route: OUTER_WEST_VILLAGE_LOOP, wp: 1, speed: 3.8, offset: 0.9 },
  ];

  const axioTrafficColors = ['#cbd5e1', '#f4f4f2', '#18181b', '#334e68', '#5c4b3c'];
  const premio2016TrafficColors = ['#f4f4f1', '#d1cdc2', '#141619', '#6e1d26', '#172542'];
  const hornetTrafficColors = ['#2f9e1f', '#dc2626', '#ea580c', '#1d4ed8', '#18181b'];
  const r15v4TrafficColors = ['#1a45c8', '#b91c1c', '#1f2329', '#f4f4f2'];
  let axioColorIdx = 0;
  let premio16ColorIdx = 0;
  let hornetColorIdx = 0;
  let r15v4ColorIdx = 0;

  vehicleSpecs.forEach((spec, idx) => {
    let trafficCustom: VehicleCustomization | undefined;
    if (spec.variantName === 'corolla_axio_2018') {
      const hex = axioTrafficColors[axioColorIdx++ % axioTrafficColors.length];
      trafficCustom = {
        paintColor: hex,
        wheelStyle: 'stock',
        headlightStyle: 'hid',
        plateText: `DHAKA GA ${31 + axioColorIdx * 2}`,
        accessory: 'none',
        interiorColor: 'charcoal',
      };
    } else if (spec.variantName === 'premio_2016') {
      const hex = premio2016TrafficColors[premio16ColorIdx++ % premio2016TrafficColors.length];
      trafficCustom = {
        paintColor: hex,
        wheelStyle: 'stock',
        headlightStyle: 'hid',
        plateText: `DHAKA GA ${40 + premio16ColorIdx * 3}`,
        accessory: 'none',
        interiorColor: 'tan',
      };
    } else if (spec.variantName === 'cb_hornet_160r') {
      const hex = hornetTrafficColors[hornetColorIdx++ % hornetTrafficColors.length];
      trafficCustom = {
        paintColor: hex,
        wheelStyle: 'stock',
        headlightStyle: 'hid',
        plateText: `DHAKA LA ${48 + hornetColorIdx * 2}`,
        accessory: 'none',
        interiorColor: 'charcoal',
      };
    } else if (spec.variantName === 'yamaha_r15_v4') {
      const hex = r15v4TrafficColors[r15v4ColorIdx++ % r15v4TrafficColors.length];
      trafficCustom = {
        paintColor: hex,
        wheelStyle: 'stock',
        headlightStyle: 'hid',
        plateText: `DHAKA LA ${60 + r15v4ColorIdx * 3}`,
        accessory: 'none',
        interiorColor: 'charcoal',
      };
    }
    const model = createVehicleModel(mats, spec.kind, idx, spec.variantName, trafficCustom);
    const startWp = spec.route[spec.wp];
    const nextWp = spec.route[(spec.wp + 1) % spec.route.length];
    const t = 0.12 + ((idx * 0.29) % 0.76);
    model.group.position.set(
      THREE.MathUtils.lerp(startWp.x, nextWp.x, t) + spec.offset,
      0,
      THREE.MathUtils.lerp(startWp.z, nextWp.z, t),
    );
    actorGroup.add(model.group);
    const labels = VEHICLE_VARIANT_LABELS[spec.variantName];
    vehicles.push({
      id: `veh_${idx}`,
      kind: spec.kind,
      variantName: spec.variantName,
      labelBn: labels.bn,
      labelEn: labels.en,
      model,
      route: spec.route,
      wpIndex: (spec.wp + 1) % spec.route.length,
      baseSpeed: spec.speed,
      currentSpeed: spec.speed,
      laneOffset: spec.offset,
      hornCooldown: Math.random() * 5,
      isParked: false,
      hasDriver: true,
      playerControlled: false,
      doorOpenTimer: 0,
      suspPitch: 0,
      suspRoll: 0,
      scriptedTimer: 0,
    });
  });

  // Parked showcase vehicles near player start & main roads (Allion, Premio, R15, FZ-S, Vintage Honda, Mishuk)
  const parkedSpecs: {
    kind: VehicleKind;
    variantName: VehicleVariantName;
    x: number;
    z: number;
    yaw: number;
    variant: number;
  }[] = [
    { kind: 'car', variantName: 'allion', x: 11.8, z: -12.2, yaw: Math.PI, variant: 0 },
    { kind: 'car', variantName: 'premio', x: -11.8, z: -12.8, yaw: 0, variant: 1 },
    { kind: 'car', variantName: 'chr', x: 24.5, z: -8.2, yaw: -Math.PI / 2, variant: 0 },
    { kind: 'car', variantName: 'honda_civic', x: -24.5, z: -8.2, yaw: Math.PI / 2, variant: 1 },
    { kind: 'motorcycle', variantName: 'r15', x: 11.4, z: 9.2, yaw: -Math.PI / 2, variant: 0 },
    { kind: 'motorcycle', variantName: 'fzs', x: 11.4, z: 6.8, yaw: -Math.PI / 2, variant: 1 },
    { kind: 'motorcycle', variantName: 'commuter_bike', x: -11.4, z: 5.5, yaw: Math.PI / 2, variant: 0 },
    { kind: 'motorcycle', variantName: 'classic_honda', x: -11.4, z: 8.0, yaw: Math.PI / 2, variant: 2 },
    { kind: 'mishuk', variantName: 'mishuk', x: -11.4, z: 13.5, yaw: Math.PI / 2, variant: 1 },
    { kind: 'cng', variantName: 'cng', x: 11.8, z: 24.5, yaw: Math.PI, variant: 0 },
    { kind: 'rickshaw', variantName: 'rickshaw', x: -16.5, z: 69.0, yaw: 0.3, variant: 2 },
    // Showroom & Outer District Showcase Vehicles
    { kind: 'car', variantName: 'chr', x: 162, z: 21, yaw: -Math.PI / 2, variant: 1 },
    { kind: 'car', variantName: 'honda_civic', x: 162, z: 27, yaw: -Math.PI / 2, variant: 0 },
    { kind: 'car', variantName: 'premio', x: 162, z: 15, yaw: -Math.PI / 2, variant: 0 },
    { kind: 'motorcycle', variantName: 'cb_hornet_160r', x: 162, z: 32, yaw: -Math.PI / 2, variant: 0 },
    { kind: 'motorcycle', variantName: 'yamaha_r15_v4', x: 162, z: 34.5, yaw: -Math.PI / 2, variant: 1 },
    { kind: 'bus', variantName: 'bus', x: 24, z: -162, yaw: Math.PI / 2, variant: 0 },
    { kind: 'mishuk', variantName: 'mishuk', x: 122, z: -18, yaw: Math.PI, variant: 0 },
  ];

  parkedSpecs.forEach((p, idx) => {
    const model = createVehicleModel(mats, p.kind, p.variant, p.variantName);
    model.group.position.set(p.x, 0, p.z);
    model.group.rotation.y = p.yaw;
    if (model.driverGroup) model.driverGroup.visible = false;
    actorGroup.add(model.group);
    const labels = VEHICLE_VARIANT_LABELS[p.variantName];
    vehicles.push({
      id: `parked_${idx}`,
      kind: p.kind,
      variantName: p.variantName,
      labelBn: labels.bn,
      labelEn: labels.en,
      model,
      route: HIGHWAY_LOOP_EAST,
      wpIndex: 0,
      baseSpeed: 0,
      currentSpeed: 0,
      laneOffset: 0,
      hornCooldown: 4,
      isParked: true,
      hasDriver: false,
      playerControlled: false,
      doorOpenTimer: 0,
      suspPitch: 0,
      suspRoll: 0,
      scriptedTimer: 0,
    });
  });

  // Pre-build a dedicated scripted pair for the 1-minute event (hidden until t = 60s)
  const makeScriptAgent = (
    id: string,
    kind: VehicleKind,
    variantName: VehicleVariantName,
    variant: number,
    speed: number,
  ): TrafficAgent => {
    const model = createVehicleModel(mats, kind, variant, variantName);
    model.group.position.set(3.4, 0, -145);
    model.group.visible = false;
    actorGroup.add(model.group);
    const labels = VEHICLE_VARIANT_LABELS[variantName];
    const agent: TrafficAgent = {
      id,
      kind,
      variantName,
      labelBn: labels.bn,
      labelEn: labels.en,
      model,
      route: HIGHWAY_LOOP_EAST,
      wpIndex: 0,
      baseSpeed: speed,
      currentSpeed: speed,
      laneOffset: 0,
      hornCooldown: 1,
      isParked: true, // inactive until triggered
      hasDriver: true,
      playerControlled: false,
      doorOpenTimer: 0,
      suspPitch: 0,
      suspRoll: 0,
      scriptedTimer: 0,
    };
    vehicles.push(agent);
    return agent;
  };

  const scriptBus = makeScriptAgent('script_bus_60s', 'bus', 'bus', 0, 8.2);
  const scriptAllion = makeScriptAgent('script_allion_60s', 'car', 'allion', 0, 8.6);

  // Pooled Police Patrol Cruisers (2 Allion sedans + 2 C-HR rapid-response SUVs; hidden until Wanted >= 2★)
  const pooledPoliceCars: TrafficAgent[] = [];
  const policeFleetVariants: VehicleVariantName[] = ['allion', 'chr', 'allion', 'chr'];
  const policeFleetRoles: ('trailer' | 'interceptor' | 'flanker_l' | 'flanker_r')[] = [
    'trailer',
    'interceptor',
    'flanker_l',
    'flanker_r',
  ];
  for (let p = 0; p < 4; p++) {
    const fleetVariant = policeFleetVariants[p];
    const isSuv = fleetVariant === 'chr';
    const policeCustom: VehicleCustomization = {
      paintColor: '#f8fafc',
      wheelStyle: isSuv ? 'sport5' : 'stock',
      headlightStyle: 'xenon',
      plateText: `POLICE-0${p + 1}`,
      accessory: 'none',
      interiorColor: 'charcoal',
    };
    const model = createVehicleModel(mats, 'car', p, fleetVariant, policeCustom, true);
    model.group.position.set(POLICE_STATION_POS.x + 12, 0, POLICE_STATION_POS.z + p * 6);
    model.group.visible = false;
    actorGroup.add(model.group);
    const agent: TrafficAgent = {
      id: `police_pool_${p}`,
      kind: 'car',
      variantName: fleetVariant,
      labelBn: isSuv ? 'র‍্যাপিড পুলিশ SUV' : 'পুলিশ প্যাট্রোল কার',
      labelEn: isSuv ? 'Rapid Response SUV' : 'Police Patrol Cruiser',
      model,
      route: HIGHWAY_LOOP_EAST,
      wpIndex: 0,
      baseSpeed: isSuv ? 13.6 : 12.2,
      currentSpeed: 0,
      laneOffset: 0,
      hornCooldown: 3,
      isParked: true,
      hasDriver: true,
      playerControlled: false,
      doorOpenTimer: 0,
      suspPitch: 0,
      suspRoll: 0,
      scriptedTimer: 0,
      isPoliceUnit: true,
      policeActive: false,
      policeRole: policeFleetRoles[p],
      policeStuckTimer: 0,
      policeDeployCooldown: 0,
      policeLastX: 0,
      policeLastZ: 0,
    };
    vehicles.push(agent);
    pooledPoliceCars.push(agent);
  }

  // Only 2 occasional ambient police patrol cruisers cruising huge city-wide loops (~4% of traffic).
  // Lightbars stay dim & sirens stay off during normal play; they join pursuit only if a 2★+ chase passes nearby.
  const ambientPoliceCars: TrafficAgent[] = [];
  const ambientPatrolSpecs: {
    id: string;
    plate: string;
    route: RouteWaypoint[];
    wp: number;
    t: number;
  }[] = [
    { id: 'police_ambient_0', plate: 'PATROL-01', route: POLICE_PATROL_LOOP_EAST, wp: 2, t: 0.45 },
    { id: 'police_ambient_1', plate: 'PATROL-02', route: POLICE_PATROL_LOOP_RING, wp: 0, t: 0.35 },
  ];
  for (let ap = 0; ap < ambientPatrolSpecs.length; ap++) {
    const spec = ambientPatrolSpecs[ap];
    const custom: VehicleCustomization = {
      paintColor: '#f8fafc',
      wheelStyle: 'stock',
      headlightStyle: 'xenon',
      plateText: spec.plate,
      accessory: 'none',
      interiorColor: 'charcoal',
    };
    const model = createVehicleModel(mats, 'car', ap + 4, 'allion', custom, true);
    detachPoliceLightbarMats(model);
    setPoliceLightbarDim(model);
    const startWp = spec.route[spec.wp];
    const nextWp = spec.route[(spec.wp + 1) % spec.route.length];
    model.group.position.set(
      THREE.MathUtils.lerp(startWp.x, nextWp.x, spec.t),
      0,
      THREE.MathUtils.lerp(startWp.z, nextWp.z, spec.t),
    );
    model.group.rotation.y = Math.atan2(nextWp.x - startWp.x, nextWp.z - startWp.z);
    actorGroup.add(model.group);
    const agent: TrafficAgent = {
      id: spec.id,
      kind: 'car',
      variantName: 'allion',
      labelBn: 'পুলিশ টহল গাড়ি',
      labelEn: 'Police Patrol Car',
      model,
      route: spec.route,
      wpIndex: (spec.wp + 1) % spec.route.length,
      baseSpeed: 8.6,
      currentSpeed: 8.6,
      laneOffset: 0,
      hornCooldown: 5,
      isParked: false,
      hasDriver: true,
      playerControlled: false,
      doorOpenTimer: 0,
      suspPitch: 0,
      suspRoll: 0,
      scriptedTimer: 0,
      isPoliceUnit: false,
      isAmbientPolice: true,
      policeActive: false,
      policeRole: ap === 0 ? 'interceptor' : 'trailer',
      policeStuckTimer: 0,
      policeDeployCooldown: 0,
      policeLastX: model.group.position.x,
      policeLastZ: model.group.position.z,
    };
    vehicles.push(agent);
    ambientPoliceCars.push(agent);
  }

  // Signature Gang-Colored Parked Vehicles (1 per faction hideout: Green, Red, Yellow)
  for (let gi = 0; gi < CITY_GANGS_DEFAULT.length; gi++) {
    const g = CITY_GANGS_DEFAULT[gi];
    const hintX = g.id === 'green' ? 13.5 : g.id === 'red' ? 37.5 : -27.5;
    const hintZ = g.id === 'green' ? 23.5 : g.id === 'red' ? -34.5 : 44.5;
    findClearGroundSpot(hintX, hintZ, 2.4, colliders, _clearSpotOut, true);
    const catalog = getVehicleCatalogEntry(g.vehicleVariant);
    const custom: VehicleCustomization = {
      paintColor: g.colorHex,
      wheelStyle: 'sport5',
      headlightStyle: 'xenon',
      plateText: g.vehiclePlate,
      accessory: g.id === 'green' ? 'spoiler' : 'none',
      interiorColor: 'charcoal',
    };
    const model = createVehicleModel(mats, catalog.kind, gi, g.vehicleVariant, custom, false);
    const gy = groundHeightAt ? groundHeightAt(_clearSpotOut.x, _clearSpotOut.z) : 0;
    model.group.position.set(_clearSpotOut.x, gy, _clearSpotOut.z);
    model.group.rotation.y = g.id === 'green' ? Math.PI * 0.2 : g.id === 'red' ? -Math.PI * 0.45 : Math.PI * 0.7;
    if (model.driverGroup) model.driverGroup.visible = false;
    actorGroup.add(model.group);
    vehicles.push({
      id: `gang_car_${g.id}`,
      kind: catalog.kind,
      variantName: g.vehicleVariant,
      labelBn: `${g.nameBn} ${catalog.nameBn}`,
      labelEn: `${g.nameEn} ${catalog.nameEn}`,
      model,
      route: HIGHWAY_LOOP_EAST,
      wpIndex: 0,
      baseSpeed: 10.5,
      currentSpeed: 0,
      laneOffset: 0,
      hornCooldown: 4,
      isParked: true,
      hasDriver: false,
      playerControlled: false,
      doorOpenTimer: 0,
      suspPitch: 0,
      suspRoll: 0,
      scriptedTimer: 0,
    });
  }

  let lastTargetNpcId: string | null = null;
  let lastTargetTimer = 0;
  let globalAmbientCooldown = 4.5;
  const reusableGangBlips: GangRadarBlip[] = [];

  const isFriendlyToPlayer = (npc: NpcAgent): boolean =>
    Boolean(npc.recruitedToPlayerGang || npc.gangId === 'green');

  const personalityForRole = (role: NpcRole): NpcPersonality => {
    if (role === 'police') return 'police';
    if (role === 'bodybuilder') return 'bodybuilder';
    if (role === 'gang_member') return 'gang_member';
    return 'civilian';
  };

  const addNpc = (
    id: string,
    role: NpcRole,
    nameBn: string,
    waypoints: RouteWaypoint[],
    variant: number,
    options?: {
      isStatic?: boolean;
      isSitting?: boolean;
      fixedYaw?: number;
      speed?: number;
      gangId?: CityGangId;
      isGangLeader?: boolean;
      gangColorNum?: number;
      gangColorHex?: string;
      aggressiveRetaliate?: boolean;
      isPooledPolice?: boolean;
      isPooledGang?: boolean;
      isPooledCivilian?: boolean;
      civilianActivity?: NpcLifeActivity;
      lifeProp?: NpcPropKind;
      isNeighborhoodLocal?: boolean;
      homeTerritoryId?: string;
      dialogueLines?: { bn: string; en: string }[];
    },
  ) => {
    const rig = createCharacterModel(mats, {
      role,
      variant,
      gangColorHex: options?.gangColorNum,
      isGangLeader: options?.isGangLeader,
    });
    const startGy = groundHeightAt ? groundHeightAt(waypoints[0].x, waypoints[0].z) : 0;
    rig.group.position.set(waypoints[0].x, startGy, waypoints[0].z);
    if (options?.fixedYaw !== undefined) {
      rig.group.rotation.y = options.fixedYaw;
    }
    if (options?.isPooledPolice || options?.isPooledGang || options?.isPooledCivilian) {
      rig.group.visible = false;
    }
    actorGroup.add(rig.group);

    const personality = personalityForRole(role);
    const hasUmbrella =
      personality === 'civilian' &&
      !options?.isStatic &&
      !options?.isSitting &&
      !options?.isNeighborhoodLocal &&
      ((variant + id.length) % 10) < 6;
    let umbrellaGroup: THREE.Group | undefined;
    if (hasUmbrella) {
      umbrellaGroup = new THREE.Group();
      const shaft = new THREE.Mesh(umbrellaShaftGeo, umbrellaShaftMat);
      shaft.position.set(0, -0.22, 0);
      const canopy = new THREE.Mesh(
        umbrellaCanopyGeo,
        umbrellaCanopyMats[(variant + id.length) % umbrellaCanopyMats.length],
      );
      canopy.position.set(0, 0.08, 0);
      umbrellaGroup.add(shaft, canopy);
      umbrellaGroup.position.set(0.08, 1.88, 0.04);
      umbrellaGroup.scale.setScalar(0.001);
      umbrellaGroup.visible = false;
      rig.group.add(umbrellaGroup);
    }

    const maxHp =
      role === 'police'
        ? 110
        : role === 'bodybuilder'
          ? 115
          : role === 'gang_member'
            ? options?.isGangLeader
              ? 135
              : 85
            : 55;

    const lines = options?.dialogueLines ?? DIALOGUES_BY_ROLE[role];
    const interactable: InteractableTarget = {
      id: `npc_${id}`,
      type: 'npc',
      labelBn: nameBn,
      labelEn: `${role.replace('_', ' ')}`,
      promptText: `Talk to ${nameBn}`,
      position: rig.group.position,
      radius: 2.5,
      npcRole: role,
      dialogueLines: lines,
    };
    if (!options?.isPooledGang && !options?.isPooledPolice && !options?.isPooledCivilian) {
      npcInteractables.push(interactable);
    }

    const lifeProp: NpcPropKind = options?.lifeProp ?? 'none';
    let lifePropMesh: THREE.Object3D | undefined;
    if (lifeProp !== 'none') {
      lifePropMesh = createLifePropMesh(lifeProp);
      if (lifePropMesh) {
        rig.rightArm.add(lifePropMesh);
      }
    }

    npcs.push({
      id,
      role,
      personality,
      nameBn,
      rig,
      waypoints,
      wpIndex: waypoints.length > 1 ? 1 : 0,
      speed: options?.speed ?? (role === 'police' ? 1.9 : 1.65),
      isStatic: options?.isStatic ?? false,
      isSitting: options?.isSitting ?? false,
      fixedYaw: options?.fixedYaw,
      knockdownTimer: 0,
      fleeTimer: 0,
      hitVelX: 0,
      hitVelZ: 0,
      hp: maxHp,
      maxHp,
      respawnTimer: 0,
      gangId: options?.gangId,
      isGangLeader: options?.isGangLeader,
      gangColorHex: options?.gangColorHex,
      hostileTimer: 0,
      attackCooldown: 0,
      punchAnimTimer: 0,
      callHelpCooldown: 0,
      homeX: waypoints[0].x,
      homeZ: waypoints[0].z,
      aggressiveRetaliate:
        options?.aggressiveRetaliate ?? (role === 'bodybuilder' ? variant % 3 !== 2 : (role === 'gang_member' && options?.gangId !== 'green') || role === 'police'),
      isPooledPolice: options?.isPooledPolice,
      policeActive: options?.isPooledPolice ? false : true,
      isPooledGang: options?.isPooledGang,
      gangActive: options?.isPooledGang ? false : true,
      isPooledCivilian: options?.isPooledCivilian,
      civilianActive: options?.isPooledCivilian ? false : true,
      civilianActivity: options?.civilianActivity,
      pauseTimer: 0,
      hasUmbrella,
      umbrellaGroup,
      umbrellaOpenFactor: 0,
      lifeProp,
      lifePropMesh,
      waveTimer: 0,
      shelterActive: false,
      isNeighborhoodLocal: options?.isNeighborhoodLocal,
      homeTerritoryId: options?.homeTerritoryId,
      greetCooldown: 0,
      chatTimer: 0,
      originalRole: role,
      originalPersonality: personality,
      arrestProximityTimer: 0,
      interactable,
    });
  };

  // Shopkeepers at stalls & stores (Home block locals recognize KAIRO by name!)
  addNpc('tea_mama', 'shopkeeper', 'চা মামা (সদর মোড়)', [{ x: 15.3, z: 13.8 }], 0, {
    isStatic: true,
    fixedYaw: Math.PI,
    isNeighborhoodLocal: true,
    dialogueLines: [
      { bn: `আরে ${PLAYER_NAME} ভাই! কেমন আছিস? এক কাপ কড়া দুধ-চা দিই?`, en: `Hey ${PLAYER_NAME}! Good to see you — want a hot cup of tea?` },
      { bn: `${PLAYER_NAME}, আজকাল উত্তর আর দক্ষিণ পাড়ায় নতুন গ্যাংগুলো বেশ চক্কর দিচ্ছে, সাবধানে থাকিস।`, en: `${PLAYER_NAME}, rival crews have been cruising north and south lately. Stay sharp.` },
    ],
  });
  addNpc('arif_uncle', 'shopkeeper', 'আরিফ ভাই (আরিফ স্টোর)', [{ x: -16.8, z: 16.3 }], 2, {
    isStatic: true,
    fixedYaw: Math.PI,
    isNeighborhoodLocal: true,
    dialogueLines: [
      { bn: `ওহ ${PLAYER_NAME}! দোকানে আয়, তোর জন্য সবসময় আলাদা খাতির আছে।`, en: `Oh ${PLAYER_NAME}! Drop by anytime, neighbor — you're family around here.` },
      { bn: `পাড়ার ছেলেরা সবাই ${PLAYER_NAME}-এর নামই বলে!`, en: `Everyone on the block always talks about ${PLAYER_NAME}!` },
    ],
  });
  addNpc('amtoli_uncle', 'shopkeeper', 'সালমান (মিষ্টি ভাণ্ডার)', [{ x: 31.2, z: -16.2 }], 3, {
    isStatic: true,
    fixedYaw: 0,
  });
  addNpc('doa_uncle', 'shopkeeper', 'জামাল (মা-বাবার দোয়া)', [{ x: 25.2, z: 44.3 }], 1, {
    isStatic: true,
    fixedYaw: Math.PI,
  });
  addNpc('fuchka_mama', 'vendor', 'ফুচকা মামা', [{ x: -14.0, z: -13.2 }], 1, {
    isStatic: true,
    fixedYaw: 0,
  });

  // Tea stall sitting customers (familiar home block neighbors actively sipping tea & chatting)
  addNpc('tea_guest_1', 'citizen', 'করিম ভাই', [{ x: 19.6, z: 11.1 }], 3, {
    isStatic: true,
    isSitting: true,
    fixedYaw: -Math.PI / 2,
    civilianActivity: 'tea_sip',
    lifeProp: 'tea_cup',
    isNeighborhoodLocal: true,
    dialogueLines: [
      { bn: `কি খবর ${PLAYER_NAME}? সদর মোড়ে তুই থাকলে পাড়াটা শান্তই থাকে!`, en: `What's up ${PLAYER_NAME}? The block always feels steady when you're around.` },
    ],
  });
  addNpc('tea_guest_2', 'rickshaw_puller', 'সুমন (রিকশাচালক)', [{ x: 16.4, z: 9.8 }], 4, {
    isStatic: true,
    isSitting: true,
    fixedYaw: Math.PI,
    civilianActivity: 'chat',
    isNeighborhoodLocal: true,
    dialogueLines: [
      { bn: `আসসালামু আলাইকুম ${PLAYER_NAME} ভাই! কোথায় যাবি আজ?`, en: `Hey ${PLAYER_NAME}! Where are you headed today?` },
    ],
  });
  addNpc('tea_guest_3', 'office_worker', 'মনির ভাই', [{ x: 18.0, z: 10.6 }], 5, {
    isStatic: true,
    isSitting: true,
    fixedYaw: -Math.PI * 0.72,
    civilianActivity: 'tea_sip',
    lifeProp: 'tea_cup',
    isNeighborhoodLocal: true,
    dialogueLines: [
      { bn: `চা মামার দোকানে একটু আড্ডা দিচ্ছি ${PLAYER_NAME}, আজ রাস্তা বেশ চনমনে!`, en: `Relaxing at the tea stall, ${PLAYER_NAME} — the street feels lively today!` },
    ],
  });

  // School students
  addNpc(
    'stu_1',
    'student',
    'রাফি (ছাত্র)',
    [
      { x: -34, z: -28 },
      { x: -46, z: -28 },
      { x: -46, z: -34 },
      { x: -34, z: -34 },
    ],
    0,
    { speed: 1.8 },
  );
  addNpc(
    'stu_2',
    'student',
    'তানিয়া (ছাত্রী)',
    [
      { x: -42, z: -50 },
      { x: -12, z: -50 },
    ],
    1,
    { speed: 1.9 },
  );
  addNpc(
    'stu_3',
    'student',
    'নাদিম (ছাত্র)',
    [
      { x: -12, z: -35 },
      { x: -34, z: -35 },
    ],
    2,
    { speed: 1.7 },
  );

  // Office workers & commuters
  addNpc(
    'off_1',
    'office_worker',
    'তারেক (অফিসার)',
    [
      { x: 7.55, z: -72 },
      { x: 7.55, z: 65 },
    ],
    0,
    { speed: 2.0 },
  );
  addNpc(
    'off_2',
    'office_worker',
    'সাবিনা (ব্যাংকার)',
    [
      { x: -7.55, z: 50 },
      { x: -7.55, z: -65 },
    ],
    1,
    { speed: 1.9 },
  );
  addNpc(
    'off_3',
    'office_worker',
    'জাহিদ ভাই',
    [
      { x: 14, z: -73 },
      { x: 14, z: -78 },
    ],
    2,
    { isStatic: true, fixedYaw: -Math.PI / 2 },
  );

  // Mosque, Park, Bazaar & Village
  addNpc(
    'mosque_elder',
    'shopkeeper',
    'ইমাম সাহেব / মুরব্বি',
    [
      { x: 42, z: -23 },
      { x: 42, z: -29 },
    ],
    4,
    { speed: 1.3 },
  );
  addNpc(
    'park_1',
    'citizen',
    'মিজান ভাই',
    [
      { x: 30, z: 24 },
      { x: 52, z: 24 },
      { x: 52, z: 44 },
      { x: 30, z: 44 },
    ],
    5,
    { speed: 1.5 },
  );
  addNpc('park_2', 'citizen', 'সুমাইয়া আপু', [{ x: 32, z: 28 }], 6, {
    isStatic: true,
    isSitting: true,
    fixedYaw: Math.PI / 2,
  });
  addNpc(
    'rp_1',
    'rickshaw_puller',
    'মজিদ ভাই',
    [
      { x: -18, z: 70 },
      { x: -24, z: 70 },
    ],
    1,
    { speed: 1.5 },
  );
  addNpc(
    'cit_1',
    'citizen',
    'হাসান ভাই',
    [
      { x: 11, z: 8 },
      { x: 52, z: 8 },
    ],
    2,
    { speed: 1.75 },
  );
  addNpc(
    'cit_2',
    'citizen',
    'রেশমা',
    [
      { x: -11, z: -8 },
      { x: -50, z: -8 },
    ],
    3,
    { speed: 1.7 },
  );
  addNpc(
    'vil_1',
    'citizen',
    'রহমান চাচা',
    [
      { x: -86, z: -8 },
      { x: -86, z: 32 },
      { x: -108, z: 32 },
      { x: -108, z: -8 },
    ],
    4,
    { speed: 1.4 },
  );
  addNpc(
    'vil_2',
    'vendor',
    'সবজি বিক্রেতা',
    [
      { x: -72, z: 18 },
      { x: -95, z: 18 },
    ],
    5,
    { speed: 1.5 },
  );

  // Outer District NPCs (East Commercial, Bus Terminal, Trans-River Village, South Lake)
  addNpc('pump_worker', 'shopkeeper', 'পাম্প কর্মী রফিক', [{ x: 123, z: -28 }], 0, {
    isStatic: true,
    fixedYaw: Math.PI / 2,
  });
  addNpc('showroom_mgr', 'office_worker', 'শোরুম ম্যানেজার', [{ x: 170, z: 24 }], 1, {
    isStatic: true,
    fixedYaw: -Math.PI / 2,
  });
  addNpc('term_helper', 'rickshaw_puller', 'টার্মিনাল হেল্পার', [{ x: 18, z: -168 }, { x: 38, z: -168 }], 2, {
    speed: 1.6,
  });
  addNpc('trans_villager', 'citizen', 'নদীপারের করিম চাচা', [{ x: -206, z: 12 }, { x: -206, z: -18 }], 3, {
    speed: 1.35,
  });
  addNpc('lake_walker', 'citizen', 'সাজিদ (লেক ভ্রমণকারী)', [{ x: 165, z: 92 }, { x: 165, z: 114 }], 4, {
    speed: 1.5,
  });

  // Strong / Bodybuilder NPCs across city parks & fitness spots
  addNpc('bb_1', 'bodybuilder', 'জিম তারেক (বডিবিল্ডার)', [{ x: 35, z: 33 }, { x: 48, z: 33 }], 0, {
    speed: 1.55,
    aggressiveRetaliate: true,
  });
  addNpc('bb_2', 'bodybuilder', 'মাসল রানা', [{ x: -12, z: 22 }, { x: -12, z: 34 }], 1, {
    speed: 1.45,
    aggressiveRetaliate: true,
  });
  addNpc('bb_3', 'bodybuilder', 'পালোয়ান জামান', [{ x: -81, z: -22 }, { x: -81, z: -36 }], 2, {
    speed: 1.5,
    aggressiveRetaliate: false,
  });
  addNpc('bb_4', 'bodybuilder', 'শফিক ভাই (ফিটনেস)', [{ x: 90, z: 32 }, { x: 102, z: 32 }], 3, {
    speed: 1.5,
    aggressiveRetaliate: true,
  });

  // 3 Distinct City Gangs: Green (KAIRO's Home Block), Red Tigers, and Yellow Falcons
  const safePt = (x: number, z: number): RouteWaypoint => {
    findClearGroundSpot(x, z, 0.9, colliders, _clearSpotOut, true);
    return { x: Number(_clearSpotOut.x.toFixed(1)), z: Number(_clearSpotOut.z.toFixed(1)) };
  };

  // Green Squad (KAIRO's trusted friendly neighborhood crew — never attack KAIRO)
  const greenInfo = GANG_FACTION_MAP.green;
  const greenCrewDefs = [
    {
      id: 'gang_green_leader',
      nameBn: 'রাকিব ভাই (গ্রিন স্কোয়াড)',
      x: 18.2,
      z: 16.8,
      x2: 21.0,
      z2: 18.2,
      isLeader: true,
      variant: 0,
      lines: [
        { bn: `কি অবস্থা ${PLAYER_NAME}! গ্রিন স্কোয়াড সবসময় তোর সাথে আছে।`, en: `Good to see you ${PLAYER_NAME}! Green Squad always has your back.` },
        { bn: `সদস্য সাথে নিতে চাইলে আমাদের ছেলেদের পাশে গিয়ে [R] চাপিস, ${PLAYER_NAME}!`, en: `Walk up to any Green crew member and press [R] to recruit them, ${PLAYER_NAME}!` },
      ],
    },
    {
      id: 'gang_green_m1',
      nameBn: 'তানভীর (গ্রিন ক্রু)',
      x: 13.4,
      z: 17.5,
      x2: 16.8,
      z2: 21.2,
      isLeader: false,
      variant: 1,
      lines: [
        { bn: `হেই ${PLAYER_NAME}! ডাক দিলেই আমি তোর সাথে বের হবো।`, en: `Hey ${PLAYER_NAME}! Say the word and I'll roll with you.` },
      ],
    },
    {
      id: 'gang_green_m2',
      nameBn: 'সোহেল (গ্রিন ক্রু)',
      x: 23.2,
      z: 19.6,
      x2: 19.8,
      z2: 23.4,
      isLeader: false,
      variant: 2,
      lines: [
        { bn: `${PLAYER_NAME} ভাই! পাড়ার সব কিছু একদম ঠিকঠাক আছে।`, en: `All quiet on the block, ${PLAYER_NAME}!` },
      ],
    },
    {
      id: 'gang_green_m3',
      nameBn: 'ফাহিম (গ্রিন ক্রু)',
      x: 10.8,
      z: 22.0,
      x2: 14.5,
      z2: 25.2,
      isLeader: false,
      variant: 3,
      lines: [
        { bn: `গ্রিন ফর লাইফ, ${PLAYER_NAME}! কোথাও গেলে আমাকেও সাথে নিও।`, en: `Green all day, ${PLAYER_NAME}! Bring me along anytime.` },
      ],
    },
    {
      id: 'gang_green_m4',
      nameBn: 'ইমরান (গ্রিন ক্রু)',
      x: 25.0,
      z: 14.5,
      x2: 28.0,
      z2: 17.0,
      isLeader: false,
      variant: 4,
      lines: [
        { bn: `সালাম ${PLAYER_NAME}! লাল আর হলুদদের ওপর আমরা নজর রাখছি।`, en: `Hey ${PLAYER_NAME}! We're keeping an eye on Red and Yellow.` },
      ],
    },
  ];
  for (const gc of greenCrewDefs) {
    addNpc(gc.id, 'gang_member', gc.nameBn, [safePt(gc.x, gc.z), safePt(gc.x2, gc.z2)], gc.variant, {
      speed: 1.4,
      gangId: 'green',
      isGangLeader: gc.isLeader,
      gangColorNum: greenInfo.colorNum,
      gangColorHex: greenInfo.colorHex,
      aggressiveRetaliate: false,
      isNeighborhoodLocal: true,
      homeTerritoryId: 'green_home',
      dialogueLines: gc.lines,
    });
  }

  // Red Tigers & Yellow Falcons defenders across their territories
  for (const t of INITIAL_TERRITORIES) {
    if (t.initialOwner === 'green') continue;
    const g = GANG_FACTION_MAP[t.initialOwner];
    const rivalLines =
      g.id === 'red'
        ? [
            { bn: `এই যে ${PLAYER_NAME}, টাউন হল আর পূর্ব দিকটা রেড টাইগার্সের!`, en: `Hey ${PLAYER_NAME}, this turf belongs to Red Tigers!` },
            { bn: `সবুজ রং নিয়ে এখানে বেশি ঘোরাঘুরি করিস না।`, en: `Don't linger too long wearing green here.` },
          ]
        : [
            { bn: `${PLAYER_NAME}, দক্ষিণ আর পশ্চিমে ইয়েলো ফ্যালকনসের কথাই চলে!`, en: `${PLAYER_NAME}, Yellow Falcons run this side of town!` },
            { bn: `ঝামেলা না চাইলে নিজের পাড়ায় ফিরে যা।`, en: `Head back to your block if you want it peaceful.` },
          ];
    if (t.isHideout) {
      addNpc(
        `gang_${g.id}_leader`,
        'gang_member',
        `${g.leaderNameBn} (${g.nameBn})`,
        [safePt(t.x, t.z), safePt(t.x + 3.5, t.z - 2.5)],
        0,
        {
          speed: 1.35,
          gangId: g.id,
          isGangLeader: true,
          gangColorNum: g.colorNum,
          gangColorHex: g.colorHex,
          aggressiveRetaliate: true,
          homeTerritoryId: t.id,
          dialogueLines: rivalLines,
        },
      );
    }
    addNpc(
      `gang_${t.id}_g1`,
      'gang_member',
      `${g.nameBn} সদস্য`,
      [safePt(t.x - 4.0, t.z + 3.0), safePt(t.x + 3.5, t.z + 4.0)],
      1,
      {
        speed: 1.48,
        gangId: g.id,
        gangColorNum: g.colorNum,
        gangColorHex: g.colorHex,
        aggressiveRetaliate: true,
        homeTerritoryId: t.id,
        dialogueLines: rivalLines,
      },
    );
    addNpc(
      `gang_${t.id}_g2`,
      'gang_member',
      `${g.nameBn} গার্ড`,
      [safePt(t.x + 3.2, t.z - 4.2), safePt(t.x - 2.8, t.z - 3.6)],
      2,
      {
        speed: 1.48,
        gangId: g.id,
        gangColorNum: g.colorNum,
        gangColorHex: g.colorHex,
        aggressiveRetaliate: true,
        homeTerritoryId: t.id,
        dialogueLines: rivalLines,
      },
    );
  }

  // Pooled Rival Challengers (3 Red + 3 Yellow) for Turf Challenges & Random Street Encounters
  const pooledGangNpcs: Record<'red' | 'yellow', NpcAgent[]> = { red: [], yellow: [] };
  for (const faction of ['red', 'yellow'] as const) {
    const g = GANG_FACTION_MAP[faction];
    for (let k = 0; k < 3; k++) {
      const isBoss = k === 2;
      addNpc(
        `gang_pool_${faction}_${k}`,
        'gang_member',
        isBoss ? `${g.nameBn} ক্যাপ্টেন` : `${g.nameBn} চ্যালেঞ্জার`,
        [{ x: g.turfX, z: g.turfZ }],
        k + 1,
        {
          speed: 1.8,
          gangId: faction,
          isGangLeader: isBoss,
          gangColorNum: g.colorNum,
          gangColorHex: g.colorHex,
          aggressiveRetaliate: true,
          isPooledGang: true,
        },
      );
      pooledGangNpcs[faction].push(npcs[npcs.length - 1]);
    }
  }

  // Curated everyday civilians across core & expanded districts (shopping, studying, sitting, relaxing)
  const addSafeStatic = (
    id: string,
    role: NpcRole,
    nameBn: string,
    x: number,
    z: number,
    variant: number,
    yaw: number,
    isSitting = false,
  ) => {
    addNpc(id, role, nameBn, [safePt(x, z)], variant, { isStatic: true, isSitting, fixedYaw: yaw });
  };
  addNpc('shopper_arif', 'citizen', 'নাফিসা (ক্রেতা)', [safePt(-15.2, 13.8), safePt(-21.5, 13.8)], 7, {
    speed: 1.35,
    civilianActivity: 'shop',
  });
  addNpc('shopper_fuchka', 'student', 'মাহি (ক্রেতা)', [safePt(-12.2, -10.8), safePt(-17.8, -10.8)], 4, {
    speed: 1.4,
    civilianActivity: 'shop',
  });
  addNpc('uni_stu_1', 'student', 'সাব্বির (বিশ্ববিদ্যালয়)', [safePt(18, -296), safePt(48, -296)], 2, {
    speed: 1.65,
    civilianActivity: 'chat',
  });
  addNpc('uni_stu_2', 'student', 'ফারহানা (ছাত্রী)', [safePt(44, -298), safePt(18, -298)], 5, {
    speed: 1.55,
    civilianActivity: 'chat',
  });
  addNpc('nt_shop_1', 'office_worker', 'আসিফ (নিউ টাউন)', [safePt(244, -196), safePt(266, -196)], 3, {
    speed: 1.45,
    civilianActivity: 'shop',
  });
  addNpc('nt_shop_2', 'citizen', 'লাবনী (ক্রেতা)', [safePt(264, -199), safePt(246, -199)], 6, {
    speed: 1.4,
    civilianActivity: 'shop',
  });
  addNpc('sunrise_vis_1', 'citizen', 'নাইম (পার্কে ভ্রমণ)', [safePt(310, -28), safePt(310, 26)], 1, {
    speed: 1.45,
  });
  addSafeStatic('sunrise_vis_2', 'citizen', 'রুবিনা আপু', 312, 22, 8, Math.PI / 2, true);
  addNpc('lakeview_vis_1', 'citizen', 'শাকিল (মেরিনা)', [safePt(222, 232), safePt(222, 264)], 4, {
    speed: 1.4,
  });
  addNpc('south_shop_1', 'vendor', 'বাজার ক্রেতা হাবিব', [safePt(22, 224), safePt(44, 224)], 2, {
    speed: 1.45,
    civilianActivity: 'shop',
  });
  addNpc('south_stu_1', 'student', 'তানজিল (কলেজ ছাত্র)', [safePt(-24, 296), safePt(-44, 296)], 3, {
    speed: 1.6,
  });
  addNpc('nw_vil_1', 'citizen', 'জব্বার মিয়া', [safePt(-286, -242), safePt(-286, -218)], 5, {
    speed: 1.3,
  });
  addNpc('west_vil_1', 'citizen', 'হালিমা বেগম', [safePt(-286, 14), safePt(-286, 42)], 7, {
    speed: 1.3,
  });

  // Living City Routine Anchors: Street Sweeper, Bus Waiters (Phones), Mosque Visitors, Schoolyard Play
  addNpc('sweeper_sadar', 'vendor', 'পরিচ্ছন্নকর্মী রফিকুল', [safePt(9.6, -15.5)], 9, {
    isStatic: true,
    fixedYaw: Math.PI * 0.35,
    civilianActivity: 'sweep',
    lifeProp: 'broom',
    dialogueLines: [
      { bn: `সকাল থেকে রাস্তা ঝাড়ু দিচ্ছি ${PLAYER_NAME} ভাই, শহর পরিষ্কার রাখলে সবারই ভালো!`, en: `Sweeping the street since morning, ${PLAYER_NAME} — clean streets help everyone!` },
    ],
  });
  addNpc('bus_wait_1', 'office_worker', 'তানভীর (বাসের অপেক্ষায়)', [safePt(13.2, -72.8)], 6, {
    isStatic: true,
    fixedYaw: Math.PI,
    civilianActivity: 'phone',
    lifeProp: 'phone',
    dialogueLines: [
      { bn: 'বাসটা আসতে দেরি হচ্ছে, ফোনে অফিসের মেইল দেখছি।', en: 'Bus is running late — checking work emails on my phone.' },
    ],
  });
  addNpc('bus_wait_2', 'citizen', 'রিনা আপু (যাত্রী)', [safePt(16.2, -72.5)], 11, {
    isStatic: true,
    fixedYaw: Math.PI * 0.92,
    civilianActivity: 'wait_bus',
    dialogueLines: [
      { bn: 'মিরপুর বা সদর মোড়ের বাস এখনই আসার কথা।', en: 'The city bus should be arriving any minute now.' },
    ],
  });
  addNpc('mosque_visitor_1', 'citizen', 'হাজী সাহেব', [safePt(40.5, -24.5), safePt(40.5, -31.5)], 8, {
    speed: 1.25,
    civilianActivity: 'mosque_visit',
    dialogueLines: [
      { bn: `আসসালামু আলাইকুম ${PLAYER_NAME}! মসজিদে নামাজ পড়ে মনে বড় শান্তি লাগে।`, en: `Peace be upon you, ${PLAYER_NAME}! Praying at the mosque brings real calm.` },
    ],
  });
  addNpc('mosque_visitor_2', 'office_worker', 'আব্দুল করিম', [safePt(44.2, -26.2), safePt(44.2, -32.2)], 12, {
    speed: 1.3,
    civilianActivity: 'mosque_visit',
  });
  addNpc('school_play_1', 'student', 'জাহিন (স্কুল মাঠ)', [safePt(-34, -39), safePt(-41, -39), safePt(-41, -43), safePt(-34, -43)], 5, {
    speed: 2.85,
    civilianActivity: 'play',
  });
  addNpc('school_play_2', 'student', 'মুনতাসির (ছাত্র)', [safePt(-41, -43), safePt(-34, -43), safePt(-34, -39), safePt(-41, -39)], 7, {
    speed: 2.75,
    civilianActivity: 'play',
  });
  addNpc('phone_walker_sadar', 'citizen', 'সাজিদ (ফোন ব্যবহারকারী)', [safePt(11.4, -2.5), safePt(24.0, -2.5)], 14, {
    speed: 1.15,
    civilianActivity: 'phone',
    lifeProp: 'phone',
  });
  addNpc('tea_friend_stand', 'vendor', 'আলমগীর (চা দোকানে)', [safePt(18.6, 13.4)], 10, {
    isStatic: true,
    fixedYaw: -Math.PI * 0.65,
    civilianActivity: 'tea_sip',
    lifeProp: 'tea_cup',
    isNeighborhoodLocal: true,
    dialogueLines: [
      { bn: `আরে ${PLAYER_NAME}, চা খাবি নাকি? আমি এক কাপ কড়া চা নিলাম!`, en: `Hey ${PLAYER_NAME}, want a tea? Just grabbed a hot cup myself!` },
    ],
  });

  // Pooled Dynamic Ambient Civilians (24 pre-built rigs recycled by distance around the player)
  // Makes ordinary city life dominant on every street with zero per-frame mesh allocation.
  const pooledCivilians: NpcAgent[] = [];
  const ambientCivTemplates: { role: NpcRole; nameBn: string; variant: number }[] = [
    { role: 'citizen', nameBn: 'পথচারী রাকিব', variant: 0 },
    { role: 'office_worker', nameBn: 'কর্মী নাবিল', variant: 1 },
    { role: 'student', nameBn: 'ছাত্র সিয়াম', variant: 2 },
    { role: 'citizen', nameBn: 'ক্রেতা তাসনিম', variant: 3 },
    { role: 'vendor', nameBn: 'হকার সেলিম', variant: 4 },
    { role: 'citizen', nameBn: 'পথচারী আরমান', variant: 5 },
    { role: 'student', nameBn: 'ছাত্রী মীম', variant: 6 },
    { role: 'office_worker', nameBn: 'ব্যাংকার ফারুক', variant: 7 },
    { role: 'rickshaw_puller', nameBn: 'রিকশাচালক লিটন', variant: 8 },
    { role: 'citizen', nameBn: 'পথচারী সুমনা', variant: 9 },
    { role: 'citizen', nameBn: 'ক্রেতা রুবেল', variant: 10 },
    { role: 'student', nameBn: 'ছাত্র আয়ান', variant: 11 },
    { role: 'office_worker', nameBn: 'অফিসার মাহিন', variant: 12 },
    { role: 'vendor', nameBn: 'ফল বিক্রেতা বাবুল', variant: 13 },
    { role: 'citizen', nameBn: 'পথচারী ফরহাদ', variant: 14 },
    { role: 'citizen', nameBn: 'ক্রেতা জেরিন', variant: 15 },
    { role: 'student', nameBn: 'ছাত্রী নুসরাত', variant: 16 },
    { role: 'office_worker', nameBn: 'প্রকৌশলী সাঈদ', variant: 17 },
    { role: 'rickshaw_puller', nameBn: 'চালক কামরুল', variant: 18 },
    { role: 'citizen', nameBn: 'পথচারী তুহিন', variant: 19 },
    { role: 'vendor', nameBn: 'হকার আনোয়ার', variant: 20 },
    { role: 'student', nameBn: 'ছাত্র ইফতেখার', variant: 21 },
    { role: 'office_worker', nameBn: 'কর্মী রিয়াদ', variant: 22 },
    { role: 'citizen', nameBn: 'পথচারী শাপলা', variant: 23 },
    { role: 'student', nameBn: 'ছাত্র রাহাত', variant: 24 },
    { role: 'office_worker', nameBn: 'চাকরিজীবী ইমরান', variant: 25 },
    { role: 'vendor', nameBn: 'চা বিক্রেতা কাশেম', variant: 26 },
    { role: 'citizen', nameBn: 'ক্রেতা তানিয়া', variant: 27 },
  ];
  for (let ci = 0; ci < ambientCivTemplates.length; ci++) {
    const tpl = ambientCivTemplates[ci];
    const givePhone = ci % 4 === 1;
    addNpc(
      `civ_pool_${ci}`,
      tpl.role,
      tpl.nameBn,
      [
        { x: 0, z: 0 },
        { x: 0, z: 10 },
      ],
      tpl.variant,
      {
        speed: 1.55,
        isPooledCivilian: true,
        civilianActivity: 'walk',
        lifeProp: givePhone ? 'phone' : 'none',
      },
    );
    pooledCivilians.push(npcs[npcs.length - 1]);
  }

  // Sparse Permanent Police Station Beat Officers (only 3 across the entire 820x780m city, none at spawn!)
  // Additional officers & patrol cruisers deploy strictly when a crime raises the wanted level.
  addNpc(
    'police_patrol_1',
    'police',
    'অফিসার মাহবুব (সদর থানা)',
    [safePt(-10, 98), safePt(-10, 112)],
    0,
    { speed: 1.6, aggressiveRetaliate: true },
  );
  addNpc(
    'police_patrol_2',
    'police',
    'সার্জেন্ট কামাল (নিউ টাউন থানা)',
    [safePt(246, -240), safePt(246, -226)],
    1,
    { speed: 1.6, aggressiveRetaliate: true },
  );
  addNpc(
    'police_patrol_3',
    'police',
    'কনস্টেবল আনিস (দক্ষিণ বন্দর ফাঁড়ি)',
    [safePt(-24, 240), safePt(-24, 226)],
    2,
    { speed: 1.6, aggressiveRetaliate: true },
  );

  // Pooled Tactical Officers (hidden until player Wanted >= 1★)
  for (let po = 0; po < 6; po++) {
    addNpc(`police_pool_npc_${po}`, 'police', `র‍্যাপিড পুলিশ অফিসার ${po + 1}`, [{ x: -12, z: 104 }], po, {
      speed: 2.2,
      aggressiveRetaliate: true,
      isPooledPolice: true,
    });
  }

  // Pool of ejected driver NPCs for GTA-style hijack knockoffs
  let ejectCounter = 0;
  const spawnEjectedNpc = (x: number, z: number, outX: number, outZ: number, isBike: boolean) => {
    ejectCounter++;
    const role: NpcRole = isBike ? 'citizen' : 'office_worker';
    const nameBn = isBike ? 'বাইক চালক' : 'গাড়ির ড্রাইভার';
    const rig = createCharacterModel(mats, { role, variant: ejectCounter });
    rig.group.position.set(x, 0, z);
    actorGroup.add(rig.group);

    const interactable: InteractableTarget = {
      id: `ejected_${ejectCounter}`,
      type: 'npc',
      labelBn: nameBn,
      labelEn: 'Ejected Driver',
      promptText: `Talk to ${nameBn}`,
      position: rig.group.position,
      radius: 2.2,
      npcRole: role,
      dialogueLines: [
        { bn: 'আরে ভাই আমার গাড়ি নিয়ে গেলেন?!', en: 'Hey! You just took my vehicle!' },
      ],
    };
    npcInteractables.push(interactable);

    npcs.push({
      id: `ejected_${ejectCounter}`,
      role,
      personality: 'civilian',
      nameBn,
      rig,
      waypoints: [{ x, z }],
      wpIndex: 0,
      speed: 2.0,
      isStatic: false,
      isSitting: false,
      knockdownTimer: 2.6,
      fleeTimer: 8.5,
      hitVelX: outX * 7.2,
      hitVelZ: outZ * 7.2,
      hp: 55,
      maxHp: 55,
      respawnTimer: 0,
      hostileTimer: 0,
      attackCooldown: 0,
      punchAnimTimer: 0,
      callHelpCooldown: 0,
      homeX: x,
      homeZ: z,
      aggressiveRetaliate: false,
      arrestProximityTimer: 0,
      interactable,
    });
  };

  const applyDamageToNpc = (
    npc: NpcAgent,
    damage: number,
    fromX: number,
    fromZ: number,
    isShock = false,
  ): CombatHitResult => {
    const dx = npc.rig.group.position.x - fromX;
    const dz = npc.rig.group.position.z - fromZ;
    const len = Math.max(0.1, Math.hypot(dx, dz));
    npc.hitVelX = (dx / len) * (isShock ? 4.2 : 6.2);
    npc.hitVelZ = (dz / len) * (isShock ? 4.2 : 6.2);
    npc.isSitting = false;
    npc.hp = Math.max(0, npc.hp - damage);
    lastTargetNpcId = npc.id;
    lastTargetTimer = 6.0;

    const defeated = npc.hp <= 0;
    if (defeated) {
      npc.knockdownTimer = 4.5;
      npc.respawnTimer = 18.0;
      npc.hostileTimer = 0;
    } else if (isShock) {
      npc.knockdownTimer = 1.6;
    }

    let witnessCrimeHeat = 22;
    let witnessReasonBn = 'শহরে মারামারি';
    let reactionBn = 'আরে ভাই মারেন কেন?! বাঁচাও!';
    let reactionEn = 'Hey why are you hitting me?! Help!';
    let rewardTaka = 0;
    let gangRepGain = 0;

    if (npc.personality === 'police') {
      npc.hostileTimer = 24;
      witnessCrimeHeat = 65;
      witnessReasonBn = 'পুলিশের ওপর হামলা!';
      reactionBn = 'দাঁড়ান! পুলিশের কাজে বাধা দেওয়ার জন্য গ্রেপ্তার করা হবে!';
      reactionEn = 'Freeze! Assaulting an officer!';
    } else if (npc.personality === 'gang_member') {
      if (isFriendlyToPlayer(npc)) {
        // Friendly Green members never turn hostile against KAIRO
        npc.hp = Math.min(npc.maxHp, npc.hp + damage);
        npc.hostileTimer = 0;
        npc.knockdownTimer = 0;
        witnessCrimeHeat = 0;
        witnessReasonBn = '';
        reactionBn = `আরে ${PLAYER_NAME}! আমি তো তোরই দলের লোক!`;
        reactionEn = `Whoa ${PLAYER_NAME}! I'm on your side!`;
      } else {
        if (!defeated) npc.hostileTimer = 22;
        // Alert nearby fellow rival gang members (within 28m)
        if (npc.gangId) {
          const nx = npc.rig.group.position.x;
          const nz = npc.rig.group.position.z;
          for (const mate of npcs) {
            if (
              mate.gangId === npc.gangId &&
              mate.id !== npc.id &&
              mate.hp > 0 &&
              !isFriendlyToPlayer(mate) &&
              !(mate.isPooledGang && !mate.gangActive)
            ) {
              const mdx = mate.rig.group.position.x - nx;
              const mdz = mate.rig.group.position.z - nz;
              if (mdx * mdx + mdz * mdz <= 28 * 28) {
                mate.hostileTimer = 22;
              }
            }
          }
        }
        witnessCrimeHeat = npc.isPooledGang ? 0 : 12;
        witnessReasonBn = 'গ্যাং সংঘর্ষ';
        reactionBn = defeated ? 'ওরে সর্বনাশ! তোর হিসাব পরে নেবো...' : 'সাহস তো কম না! আমাদের এলাকায় হাত তুললি!';
        reactionEn = defeated ? 'Downed rival gang member!' : 'You messed with the wrong crew!';
        if (defeated) {
          rewardTaka = npc.isGangLeader ? 75 : 30;
          gangRepGain = npc.isGangLeader ? 35 : 15;
          if (npc.isPooledGang) {
            npc.respawnTimer = 2.4; // Hide after short knockdown
          }
        }
      }
    } else if (npc.personality === 'bodybuilder') {
      if (npc.aggressiveRetaliate && !defeated) {
        npc.hostileTimer = 16;
        reactionBn = 'হুম! গায়ে হাত তুললি? এখন মজা দেখাচ্ছি!';
        reactionEn = 'Bad move! Now face my punch!';
      } else {
        npc.fleeTimer = 7.0;
        reactionBn = 'এভাবে ঝামেলা করবেন না ভাই!';
        reactionEn = 'Hey, back off man!';
      }
      if (defeated) {
        rewardTaka = 0;
      }
      witnessCrimeHeat = 26;
      witnessReasonBn = 'জনসম্মুখে হামলা';
    } else {
      npc.fleeTimer = 9.0;
      witnessCrimeHeat = 32;
      witnessReasonBn = 'নিরীহ নাগরিকের ওপর হামলা';
      reactionBn = 'বাঁচাও! পুলিশ! কেউ থামান ওকে!';
      reactionEn = 'Help! Police! Somebody stop them!';
    }

    _punchHitPos.set(
      npc.rig.group.position.x,
      npc.rig.group.position.y + 1.35,
      npc.rig.group.position.z,
    );

    return {
      hit: true,
      npcId: npc.id,
      hitPos: _punchHitPos,
      npcName: npc.nameBn,
      personality: npc.personality,
      defeated,
      rewardTaka,
      gangRepGain,
      gangId: npc.gangId,
      witnessCrimeHeat,
      witnessReasonBn,
      reactionBn,
      reactionEn,
    };
  };

  let frameParity = 0;
  let lastPlayerWantedStars = 0;
  let civilianPoolTimer = 0;
  let civilianPoolInitialized = false;
  let civilianSpawnCursor = 0;

  const districtPreferredRoles = (px: number, pz: number): NpcRole => {
    if ((pz < -200 && px > -80 && px < 160) || (px > -62 && px < -4 && pz > -62 && pz < -12)) {
      return 'student';
    }
    if (px < -195) {
      return Math.random() < 0.65 ? 'citizen' : 'vendor';
    }
    if (px > 70 && Math.abs(pz) < 140) {
      return Math.random() < 0.55 ? 'office_worker' : 'citizen';
    }
    return Math.random() < 0.6 ? 'citizen' : 'vendor';
  };

  const snapAmbientPatrolWaypoint = (v: TrafficAgent) => {
    const px = v.model.group.position.x;
    const pz = v.model.group.position.z;
    let bestIdx = 0;
    let bestSq = Infinity;
    for (let wi = 0; wi < v.route.length; wi++) {
      const dx = v.route[wi].x - px;
      const dz = v.route[wi].z - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq) {
        bestSq = dSq;
        bestIdx = wi;
      }
    }
    v.wpIndex = bestIdx;
  };

  const tryPlaceAmbientCivilian = (
    npc: NpcAgent,
    px: number,
    pz: number,
    minDist: number,
    maxDist: number,
    dayPeriod: DayPeriod,
  ): boolean => {
    const minDistSq = minDist * minDist;
    const maxDistSq = maxDist * maxDist;
    const roadCount = MAP_ROADS.length;

    for (let attempt = 0; attempt < roadCount; attempt++) {
      const road = MAP_ROADS[(civilianSpawnCursor++) % roadCount];
      const side = (civilianSpawnCursor & 1) === 0 ? 1 : -1;
      const sidewalkOff = road.width * 0.5 + 1.85;

      let sx = 0;
      let sz = 0;
      let ex = 0;
      let ez = 0;
      let pauseYaw = 0;

      const activity = pickAmbientActivity(npc.role, dayPeriod, px, pz);

      if (road.axis === 'z') {
        if (Math.abs(road.coord - px) > maxDist + 8) continue;
        if (road.coord >= RIVER_BOUNDS.waterMinX - 8 && road.coord <= RIVER_BOUNDS.waterMaxX + 8) continue;
        const lo = Math.max(road.min + 8, pz - maxDist);
        const hi = Math.min(road.max - 8, pz + maxDist);
        if (hi <= lo + 6) continue;
        sx = road.coord + side * sidewalkOff;
        sz = lo + Math.random() * (hi - lo);
        const dir = Math.random() < 0.5 ? 1 : -1;
        if (activity === 'cross') {
          ex = road.coord - side * sidewalkOff;
          ez = sz;
          pauseYaw = Math.atan2(ex - sx, 0);
        } else {
          const span = activity === 'walk' ? 28 + Math.random() * 26 : 7 + Math.random() * 9;
          ex = sx;
          ez = THREE.MathUtils.clamp(sz + dir * span, road.min + 6, road.max - 6);
          pauseYaw = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        }
      } else {
        if (Math.abs(road.coord - pz) > maxDist + 8) continue;
        const lo = Math.max(road.min + 8, px - maxDist);
        const hi = Math.min(road.max - 8, px + maxDist);
        if (hi <= lo + 6) continue;
        sx = lo + Math.random() * (hi - lo);
        sz = road.coord + side * sidewalkOff;
        if (sx >= RIVER_BOUNDS.waterMinX - 8 && sx <= RIVER_BOUNDS.waterMaxX + 8) continue;
        const dir = Math.random() < 0.5 ? 1 : -1;
        if (activity === 'cross') {
          ex = sx;
          ez = road.coord - side * sidewalkOff;
          pauseYaw = Math.atan2(0, ez - sz);
        } else {
          const span = activity === 'walk' ? 28 + Math.random() * 26 : 7 + Math.random() * 9;
          ex = THREE.MathUtils.clamp(sx + dir * span, road.min + 6, road.max - 6);
          if (ex >= RIVER_BOUNDS.waterMinX - 6 && ex <= RIVER_BOUNDS.waterMaxX + 6) {
            ex = sx;
          }
          ez = sz;
          pauseYaw = side > 0 ? 0 : Math.PI;
        }
      }

      const dSq = (sx - px) * (sx - px) + (sz - pz) * (sz - pz);
      if (dSq < minDistSq || dSq > maxDistSq) continue;
      if (isPointInWater(sx, sz, 2.5) || isPointInWater(ex, ez, 2.5)) continue;

      findClearGroundSpot(sx, sz, 0.48, colliders, _clearSpotOut, true);
      findClearGroundSpot(ex, ez, 0.48, colliders, _clearSpotOut2, true);
      const fx = _clearSpotOut.x;
      const fz = _clearSpotOut.z;
      const gx = _clearSpotOut2.x;
      const gz = _clearSpotOut2.z;
      if ((fx - px) * (fx - px) + (fz - pz) * (fz - pz) < (minDist - 4) * (minDist - 4)) continue;
      if (isPointInWater(fx, fz, 2.0) || isPointInWater(gx, gz, 2.0)) continue;
      if ((gx - fx) * (gx - fx) + (gz - fz) * (gz - fz) < 4.0) continue;

      npc.waypoints[0].x = fx;
      npc.waypoints[0].z = fz;
      npc.waypoints[1].x = gx;
      npc.waypoints[1].z = gz;
      npc.wpIndex = 1;
      npc.homeX = fx;
      npc.homeZ = fz;
      npc.civilianActivity = activity;
      npc.speed =
        activity === 'play'
          ? 2.65 + Math.random() * 0.45
          : activity === 'walk'
            ? 1.38 + Math.random() * 0.56
            : activity === 'cross'
              ? 1.5 + Math.random() * 0.3
              : activity === 'phone'
                ? 1.05 + Math.random() * 0.3
                : 1.2 + Math.random() * 0.32;
      npc.hp = npc.maxHp;
      npc.knockdownTimer = 0;
      npc.fleeTimer = 0;
      npc.hostileTimer = 0;
      npc.chatTimer = 0;
      npc.pauseYaw = pauseYaw;
      npc.pauseTimer =
        activity === 'shop'
          ? 1.6 + Math.random() * 3.0
          : activity === 'wait_bus'
            ? 3.8 + Math.random() * 5.0
            : activity === 'cross'
              ? 0.8 + Math.random() * 1.4
              : 0;
      if (npc.lifePropMesh) {
        npc.lifePropMesh.visible = activity === 'phone' || activity === 'wait_bus' || activity === 'tea_sip' || activity === 'sweep';
      }
      const gy = groundHeightAt ? groundHeightAt(fx, fz) : 0;
      npc.rig.group.position.set(fx, gy, fz);
      npc.rig.group.rotation.y = Math.atan2(gx - fx, gz - fz);
      npc.civilianActive = true;
      npc.rig.group.visible = true;
      return true;
    }
    return false;
  };

  const updateAmbientCivilianPool = (
    dt: number,
    playerPos: THREE.Vector3,
    viewDistance: number,
    dayPeriod: DayPeriod,
    weather: WeatherType,
  ) => {
    const isInit = !civilianPoolInitialized;
    civilianPoolTimer -= dt;
    if (!isInit && civilianPoolTimer > 0) return;
    civilianPoolTimer = 0.65;
    civilianPoolInitialized = true;

    const px = playerPos.x;
    const pz = playerPos.z;
    const despawnDist = Math.min(108, Math.max(78, viewDistance * 0.66));
    const despawnDistSq = despawnDist * despawnDist;
    const desiredActive = getDesiredCivilianCount(px, pz, viewDistance, dayPeriod, weather);

    let activeCount = 0;
    for (let i = 0; i < pooledCivilians.length; i++) {
      const npc = pooledCivilians[i];
      if (!npc.civilianActive) continue;
      const dx = npc.rig.group.position.x - px;
      const dz = npc.rig.group.position.z - pz;
      if ((dx * dx + dz * dz > despawnDistSq || !isRoleActiveAtPeriod(npc.role, dayPeriod, false)) && npc.hp > 0) {
        npc.civilianActive = false;
        npc.fleeTimer = 0;
        npc.pauseTimer = 0;
        npc.chatTimer = 0;
        npc.rig.group.visible = false;
      } else {
        activeCount++;
      }
    }

    if (activeCount >= desiredActive) return;

    const prefRole = districtPreferredRoles(px, pz);
    const maxSpawnPerTick = isInit ? 14 : 4;
    const minDist = isInit ? 14 : 26;
    const maxDist = Math.max(minDist + 18, despawnDist - 14);
    let spawned = 0;

    // Two quick passes: first prefer district-matched role, then any available civilian
    for (let pass = 0; pass < 2 && activeCount < desiredActive && spawned < maxSpawnPerTick; pass++) {
      for (let i = 0; i < pooledCivilians.length && activeCount < desiredActive && spawned < maxSpawnPerTick; i++) {
        const npc = pooledCivilians[(i + civilianSpawnCursor) % pooledCivilians.length];
        if (npc.civilianActive || npc.hp <= 0) continue;
        if (!isRoleActiveAtPeriod(npc.role, dayPeriod, false)) continue;
        if (pass === 0 && npc.role !== prefRole) continue;
        if (tryPlaceAmbientCivilian(npc, px, pz, minDist, maxDist, dayPeriod)) {
          activeCount++;
          spawned++;
        }
      }
    }
  };

  return {
    npcInteractables,

    findNearestVehicle(pos: THREE.Vector3, maxDist: number): NearbyVehicleInfo | null {
      let best: NearbyVehicleInfo | null = null;
      let bestDist = maxDist;
      for (const v of vehicles) {
        if (v.playerControlled || !v.model.group.visible) continue;
        const d = Math.hypot(v.model.group.position.x - pos.x, v.model.group.position.z - pos.z);
        if (d < bestDist) {
          bestDist = d;
          best = {
            id: v.id,
            kind: v.kind,
            variantName: v.variantName ?? defaultVariantForKind(v.kind),
            labelBn: v.labelBn,
            labelEn: v.labelEn,
            distance: d,
          };
        }
      }
      return best;
    },

    getVehicleById(id: string) {
      return vehicles.find((v) => v.id === id);
    },

    findParkedVehicleByVariant(variantName: VehicleVariantName) {
      return (
        vehicles.find((v) => v.isParked && v.variantName === variantName && !v.id.startsWith('script_')) ??
        vehicles.find((v) => v.variantName === variantName && !v.id.startsWith('script_'))
      );
    },

    spawnCustomVehicle(
      variantName: VehicleVariantName,
      custom: VehicleCustomization,
      x: number,
      z: number,
      yaw: number,
      customId = 'garage_custom_vehicle',
    ): TrafficAgent {
      const existingIdx = vehicles.findIndex((item) => item.id === customId);
      if (existingIdx !== -1) {
        const prev = vehicles[existingIdx];
        actorGroup.remove(prev.model.group);
        vehicles.splice(existingIdx, 1);
      }

      const catalogEntry = getVehicleCatalogEntry(variantName);
      const model = createVehicleModel(mats, catalogEntry.kind, 0, variantName, custom);
      model.group.position.set(x, 0, z);
      model.group.rotation.y = yaw;
      if (model.driverGroup) model.driverGroup.visible = false;
      actorGroup.add(model.group);

      const labels = VEHICLE_VARIANT_LABELS[variantName];
      const agent: TrafficAgent = {
        id: customId,
        kind: catalogEntry.kind,
        variantName,
        labelBn: labels.bn,
        labelEn: labels.en,
        model,
        route: HIGHWAY_LOOP_EAST,
        wpIndex: 0,
        baseSpeed: 0,
        currentSpeed: 0,
        laneOffset: 0,
        hornCooldown: 4,
        isParked: true,
        hasDriver: false,
        playerControlled: false,
        doorOpenTimer: 0,
        suspPitch: 0,
        suspRoll: 0,
        scriptedTimer: 0,
        custom: { ...custom },
      };
      vehicles.push(agent);
      return agent;
    },

    removeVehicle(id: string): boolean {
      const idx = vehicles.findIndex((item) => item.id === id);
      if (idx === -1) return false;
      const prev = vehicles[idx];
      actorGroup.remove(prev.model.group);
      vehicles.splice(idx, 1);
      return true;
    },

    placeVehicleAt(id: string, x: number, z: number, yaw: number) {
      const v = vehicles.find((item) => item.id === id);
      if (!v) return;
      v.model.group.position.set(x, 0, z);
      v.model.group.rotation.y = yaw;
      v.model.group.visible = true;
      v.isParked = true;
      v.hasDriver = false;
      v.currentSpeed = 0;
      if (v.model.driverGroup) v.model.driverGroup.visible = false;
    },

    spawnMissionBus(x: number, z: number, yaw: number): TrafficAgent {
      const missionId = 'mission_jalal_bus';
      const existingIdx = vehicles.findIndex((item) => item.id === missionId);
      if (existingIdx !== -1) {
        const prev = vehicles[existingIdx];
        actorGroup.remove(prev.model.group);
        vehicles.splice(existingIdx, 1);
      }

      const model = createVehicleModel(mats, 'bus', 1, 'bus');
      model.group.position.set(x, 0, z);
      model.group.rotation.y = yaw;
      if (model.driverGroup) model.driverGroup.visible = false;
      actorGroup.add(model.group);

      const agent: TrafficAgent = {
        id: missionId,
        kind: 'bus',
        variantName: 'bus',
        labelBn: 'মেঘনা এক্সপ্রেস · জালাল চাচার বাস',
        labelEn: "Jalal Chacha's Bus (Meghna Express)",
        model,
        route: HIGHWAY_LOOP_EAST,
        wpIndex: 0,
        baseSpeed: 0,
        currentSpeed: 0,
        laneOffset: 0,
        hornCooldown: 4,
        isParked: true,
        hasDriver: false,
        playerControlled: false,
        doorOpenTimer: 0,
        suspPitch: 0,
        suspRoll: 0,
        scriptedTimer: 0,
      };
      vehicles.push(agent);
      return agent;
    },

    removeMissionBus() {
      const idx = vehicles.findIndex((item) => item.id === 'mission_jalal_bus');
      if (idx !== -1) {
        actorGroup.remove(vehicles[idx].model.group);
        vehicles.splice(idx, 1);
      }
    },

    setVehiclePlayerControlled(id: string, controlled: boolean) {
      const v = vehicles.find((item) => item.id === id);
      if (!v) return;
      v.playerControlled = controlled;
      v.doorOpenTimer = 0.85;
      if (controlled) {
        if (v.isPoliceUnit || v.isAmbientPolice) {
          v.policeActive = false;
          v.isParked = false;
          v.model.group.visible = true;
        }
        if (v.model.driverGroup) {
          v.model.driverGroup.visible = false;
          v.hasDriver = false;
        }
      } else {
        v.isParked = true;
        v.currentSpeed = 0;
        if ((v.isPoliceUnit || v.isAmbientPolice) && v.model.policeLightbar) {
          setPoliceLightbarDim(v.model, 0.14);
        }
      }
    },

    ejectDriverFromVehicle(id: string, playerPos: THREE.Vector3): HijackResult | null {
      const v = vehicles.find((item) => item.id === id);
      if (!v || !v.hasDriver) return null;

      v.hasDriver = false;
      if (v.model.driverGroup) {
        v.model.driverGroup.visible = false;
      }
      v.doorOpenTimer = 1.0;

      const yaw = v.model.group.rotation.y;
      const isTwoWheeler = v.kind === 'motorcycle' || v.kind === 'bicycle' || v.kind === 'rickshaw';
      // Eject sideways away from driver seat (+X in local vehicle coords, or away from player)
      const sideX = Math.cos(yaw);
      const sideZ = -Math.sin(yaw);
      const ejectX = v.model.group.position.x + sideX * 1.15;
      const ejectZ = v.model.group.position.z + sideZ * 1.15;

      const awayX = ejectX - playerPos.x;
      const awayZ = ejectZ - playerPos.z;
      const len = Math.max(0.1, Math.hypot(awayX, awayZ));
      spawnEjectedNpc(ejectX, ejectZ, awayX / len, awayZ / len, isTwoWheeler);

      const isPoliceVeh = Boolean(v.isPoliceUnit || v.isAmbientPolice);
      return {
        ejected: true,
        isTwoWheeler,
        isPoliceVehicle: isPoliceVeh,
        hitPos: new THREE.Vector3(ejectX, 1.25, ejectZ),
        driverNameBn: isPoliceVeh ? 'পুলিশ চালক' : isTwoWheeler ? 'বাইক চালক' : 'গাড়ির ড্রাইভার',
      };
    },

    triggerBusAllionEvent(playerPos: THREE.Vector3) {
      // Spawn the City Bus & Toyota Allion side-by-side on the nearest road to the player
      // so the bus passes with the Toyota Allion clearly on the bus's left side (+X when heading +Z)
      const useCrossRoad = Math.abs(playerPos.x) > 22;

      if (!useCrossRoad) {
        // Main City N-S road: heading +Z (yaw = 0 -> +X is left side of bus!)
        const startZ = THREE.MathUtils.clamp(playerPos.z - 22, -108, 60);
        const endZ = Math.min(118, startZ + 72);

        scriptBus.model.group.position.set(2.2, 0, startZ);
        scriptBus.model.group.rotation.y = 0;
        scriptBus.route = [
          { x: 2.2, z: startZ },
          { x: 2.2, z: endZ },
          { x: -3.4, z: endZ },
          { x: -3.4, z: -118 },
        ];
        scriptBus.wpIndex = 1;

        // Toyota Allion right on the LEFT side (+X) of the bus!
        scriptAllion.model.group.position.set(5.1, 0, startZ - 1.5);
        scriptAllion.model.group.rotation.y = 0;
        scriptAllion.route = [
          { x: 5.1, z: startZ - 1.5 },
          { x: 5.1, z: endZ },
          { x: 3.4, z: -118 },
          { x: -3.4, z: 118 },
        ];
        scriptAllion.wpIndex = 1;
      } else {
        // Bazaar E-W road: heading +X (yaw = Math.PI/2 -> -Z is left side!)
        const startX = THREE.MathUtils.clamp(playerPos.x - 22, -92, 48);
        const endX = Math.min(95, startX + 70);

        scriptBus.model.group.position.set(startX, 0, 2.2);
        scriptBus.model.group.rotation.y = Math.PI / 2;
        scriptBus.route = [
          { x: startX, z: 2.2 },
          { x: endX, z: 2.2 },
          { x: 95, z: -2.8 },
          { x: -95, z: -2.8 },
        ];
        scriptBus.wpIndex = 1;

        scriptAllion.model.group.position.set(startX - 1.5, 0, -1.2);
        scriptAllion.model.group.rotation.y = Math.PI / 2;
        scriptAllion.route = [
          { x: startX - 1.5, z: -1.2 },
          { x: endX, z: -1.2 },
          { x: 95, z: 2.8 },
          { x: -95, z: 2.8 },
        ];
        scriptAllion.wpIndex = 1;
      }

      scriptBus.model.group.visible = true;
      scriptBus.isParked = false;
      scriptBus.currentSpeed = scriptBus.baseSpeed;
      scriptBus.scriptedTimer = 14;

      scriptAllion.model.group.visible = true;
      scriptAllion.isParked = false;
      scriptAllion.currentSpeed = scriptAllion.baseSpeed;
      scriptAllion.scriptedTimer = 14;

      audio.playVehicleHorn('bus', 4);
      setTimeout(() => audio.playVehicleHorn('car', 6), 450);
    },

    tryPunchNpc(
      playerPos: THREE.Vector3,
      playerYaw: number,
      damage = 18,
      range = 2.35,
      isShock = false,
    ): CombatHitResult | null {
      const fx = Math.sin(playerYaw);
      const fz = Math.cos(playerYaw);

      let targetNpc: NpcAgent | null = null;
      let bestDist = range;

      for (const npc of npcs) {
        if (npc.isPooledPolice && !npc.policeActive) continue;
        if (npc.isPooledGang && !npc.gangActive) continue;
        if (npc.isPooledCivilian && !npc.civilianActive) continue;
        if (npc.retreatedByTakeover || isFriendlyToPlayer(npc)) continue;
        if (npc.hp <= 0 || npc.knockdownTimer > 0.6) continue;
        const dx = npc.rig.group.position.x - playerPos.x;
        const dz = npc.rig.group.position.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < bestDist && dist > 0.05) {
          const dot = (dx * fx + dz * fz) / dist;
          if (dot > 0.12) {
            bestDist = dist;
            targetNpc = npc;
          }
        }
      }

      if (!targetNpc) return null;
      return applyDamageToNpc(targetNpc, damage, playerPos.x, playerPos.z, isShock);
    },

    applyProjectileHit(pos: THREE.Vector3, damage: number, isBlast = false): CombatHitResult | null {
      for (const npc of npcs) {
        if (npc.isPooledPolice && !npc.policeActive) continue;
        if (npc.isPooledGang && !npc.gangActive) continue;
        if (npc.isPooledCivilian && !npc.civilianActive) continue;
        if (npc.retreatedByTakeover || isFriendlyToPlayer(npc) || npc.hp <= 0) continue;
        const dx = npc.rig.group.position.x - pos.x;
        const dz = npc.rig.group.position.z - pos.z;
        if (dx * dx + dz * dz < 1.15 * 1.15 && Math.abs(pos.y - 1.0) < 1.45) {
          return applyDamageToNpc(npc, damage, pos.x, pos.z, isBlast);
        }
      }
      return null;
    },

    applyBlastDamage(origin: THREE.Vector3, radius: number, damage: number): BlastDamageResult {
      let hitCount = 0;
      let hitPolice = false;
      const victimIds: string[] = [];
      const rSq = radius * radius;
      const scareSq = (radius * 2.8) * (radius * 2.8);
      for (const npc of npcs) {
        if (npc.isPooledPolice && !npc.policeActive) continue;
        if (npc.isPooledGang && !npc.gangActive) continue;
        if (npc.isPooledCivilian && !npc.civilianActive) continue;
        if (npc.retreatedByTakeover || isFriendlyToPlayer(npc) || npc.hp <= 0) continue;
        const dx = npc.rig.group.position.x - origin.x;
        const dz = npc.rig.group.position.z - origin.z;
        const dSq = dx * dx + dz * dz;
        if (dSq <= rSq) {
          applyDamageToNpc(npc, damage, origin.x, origin.z, true);
          npc.knockdownTimer = Math.max(npc.knockdownTimer, 2.2);
          hitCount++;
          victimIds.push(npc.id);
          if (npc.personality === 'police') hitPolice = true;
        } else if (dSq <= scareSq && npc.personality === 'civilian') {
          npc.fleeTimer = 8.0;
        }
      }
      return { hitCount, hitPolice, victimIds };
    },

    hasPoliceLineOfSight(playerPos: THREE.Vector3, wantedStars = 1): boolean {
      const officerRange = wantedStars <= 1 ? 28 : 36;
      const officerSq = officerRange * officerRange;
      for (let i = 0; i < npcs.length; i++) {
        const npc = npcs[i];
        if (npc.personality !== 'police' || npc.hp <= 0) continue;
        if (npc.isPooledPolice && !npc.policeActive) continue;
        const nx = npc.rig.group.position.x;
        const nz = npc.rig.group.position.z;
        const dx = nx - playerPos.x;
        const dz = nz - playerPos.z;
        if (dx * dx + dz * dz <= officerSq) {
          if (!hasSegmentColliderOcclusion(nx, nz, playerPos.x, playerPos.z, colliders, 1.45)) {
            return true;
          }
        }
      }
      const carSq = 44 * 44;
      for (let i = 0; i < pooledPoliceCars.length; i++) {
        const v = pooledPoliceCars[i];
        if (!v.policeActive || v.playerControlled || !v.model.group.visible) continue;
        const vx = v.model.group.position.x;
        const vz = v.model.group.position.z;
        const dx = vx - playerPos.x;
        const dz = vz - playerPos.z;
        if (dx * dx + dz * dz <= carSq) {
          if (!hasSegmentColliderOcclusion(vx, vz, playerPos.x, playerPos.z, colliders, 1.55)) {
            return true;
          }
        }
      }
      for (let i = 0; i < ambientPoliceCars.length; i++) {
        const v = ambientPoliceCars[i];
        if (!v.policeActive || v.playerControlled || !v.model.group.visible) continue;
        const vx = v.model.group.position.x;
        const vz = v.model.group.position.z;
        const dx = vx - playerPos.x;
        const dz = vz - playerPos.z;
        if (dx * dx + dz * dz <= carSq) {
          if (!hasSegmentColliderOcclusion(vx, vz, playerPos.x, playerPos.z, colliders, 1.55)) {
            return true;
          }
        }
      }
      return false;
    },

    getNearestPoliceDistance(playerPos: THREE.Vector3): number {
      let minDist = 999;
      for (let i = 0; i < npcs.length; i++) {
        const npc = npcs[i];
        if (npc.personality !== 'police' || npc.hp <= 0) continue;
        if (npc.isPooledPolice && !npc.policeActive) continue;
        const d = Math.hypot(npc.rig.group.position.x - playerPos.x, npc.rig.group.position.z - playerPos.z);
        if (d < minDist) minDist = d;
      }
      for (let i = 0; i < pooledPoliceCars.length; i++) {
        const v = pooledPoliceCars[i];
        if (!v.policeActive || v.playerControlled || !v.model.group.visible) continue;
        const d = Math.hypot(v.model.group.position.x - playerPos.x, v.model.group.position.z - playerPos.z);
        if (d < minDist) minDist = d;
      }
      for (let i = 0; i < ambientPoliceCars.length; i++) {
        const v = ambientPoliceCars[i];
        if (!v.policeActive || v.playerControlled || !v.model.group.visible) continue;
        const d = Math.hypot(v.model.group.position.x - playerPos.x, v.model.group.position.z - playerPos.z);
        if (d < minDist) minDist = d;
      }
      return minDist;
    },

    getNearestPoliceCarDistance(playerPos: THREE.Vector3): number {
      let minDist = 999;
      for (let i = 0; i < pooledPoliceCars.length; i++) {
        const v = pooledPoliceCars[i];
        if (!v.policeActive || v.playerControlled || !v.model.group.visible) continue;
        const d = Math.hypot(v.model.group.position.x - playerPos.x, v.model.group.position.z - playerPos.z);
        if (d < minDist) minDist = d;
      }
      for (let i = 0; i < ambientPoliceCars.length; i++) {
        const v = ambientPoliceCars[i];
        if (!v.policeActive || v.playerControlled || !v.model.group.visible) continue;
        const d = Math.hypot(v.model.group.position.x - playerPos.x, v.model.group.position.z - playerPos.z);
        if (d < minDist) minDist = d;
      }
      return minDist;
    },

    getPoliceRoadblockColliders() {
      return roadblocks.getActiveColliders();
    },

    getPoliceCruiserCollisionPush(
      px: number,
      pz: number,
      radius: number,
      ignoreVehicleId?: string | null,
    ) {
      _cruiserPushOut.pushX = 0;
      _cruiserPushOut.pushZ = 0;
      _cruiserPushOut.hit = false;
      _cruiserPushOut.cruiserSpeed = 0;
      const checkCruiser = (v: TrafficAgent) => {
        if (!v.model.group.visible || !v.policeActive || v.playerControlled) return;
        if (ignoreVehicleId && v.id === ignoreVehicleId) return;
        const dx = px - v.model.group.position.x;
        const dz = pz - v.model.group.position.z;
        const minDist = radius + 1.48;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          _cruiserPushOut.pushX += (dx / dist) * overlap;
          _cruiserPushOut.pushZ += (dz / dist) * overlap;
          _cruiserPushOut.hit = true;
          if (v.currentSpeed > _cruiserPushOut.cruiserSpeed) {
            _cruiserPushOut.cruiserSpeed = v.currentSpeed;
          }
          v.currentSpeed *= 0.62;
        }
      };
      for (let i = 0; i < pooledPoliceCars.length; i++) checkCruiser(pooledPoliceCars[i]);
      for (let i = 0; i < ambientPoliceCars.length; i++) checkCruiser(ambientPoliceCars[i]);
      return _cruiserPushOut;
    },

    getPoliceRadarBlips(wantedStars: number): PoliceRadarBlip[] {
      if (wantedStars <= 0) return [];
      const blips: PoliceRadarBlip[] = [];
      for (let i = 0; i < pooledPoliceCars.length; i++) {
        const v = pooledPoliceCars[i];
        if (!v.policeActive || v.playerControlled || !v.model.group.visible) continue;
        blips.push({
          kind: 'car',
          x: v.model.group.position.x,
          z: v.model.group.position.z,
          yaw: v.model.group.rotation.y,
        });
      }
      for (let i = 0; i < ambientPoliceCars.length; i++) {
        const v = ambientPoliceCars[i];
        if (!v.policeActive || v.playerControlled || !v.model.group.visible) continue;
        blips.push({
          kind: 'car',
          x: v.model.group.position.x,
          z: v.model.group.position.z,
          yaw: v.model.group.rotation.y,
        });
      }
      for (let i = 0; i < npcs.length; i++) {
        const npc = npcs[i];
        if (npc.personality !== 'police' || npc.hp <= 0) continue;
        if (npc.isPooledPolice && !npc.policeActive) continue;
        if (!npc.rig.group.visible) continue;
        blips.push({
          kind: 'officer',
          x: npc.rig.group.position.x,
          z: npc.rig.group.position.z,
        });
      }
      roadblocks.appendBlips(blips);
      return blips;
    },

    getActivePoliceCounts() {
      let cars = 0;
      for (let i = 0; i < pooledPoliceCars.length; i++) {
        if (pooledPoliceCars[i].policeActive && !pooledPoliceCars[i].playerControlled) cars++;
      }
      for (let i = 0; i < ambientPoliceCars.length; i++) {
        if (ambientPoliceCars[i].policeActive && !ambientPoliceCars[i].playerControlled) cars++;
      }
      let officers = 0;
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (n.personality === 'police' && n.hp > 0 && (!n.isPooledPolice || n.policeActive) && n.rig.group.visible) {
          officers++;
        }
      }
      _countsOut.cars = cars;
      _countsOut.officers = officers;
      _countsOut.roadblocks = roadblocks.getActiveCount();
      return _countsOut;
    },

    checkVehicleHitNpc(vx: number, vz: number, speed: number, radius: number) {
      if (Math.abs(speed) < 4.5) return null;
      const hitRad = radius + 0.52;
      const hitRadSq = hitRad * hitRad;
      for (let i = 0; i < npcs.length; i++) {
        const npc = npcs[i];
        if (npc.isPooledPolice && !npc.policeActive) continue;
        if (npc.isPooledGang && !npc.gangActive) continue;
        if (npc.isPooledCivilian && !npc.civilianActive) continue;
        if (npc.retreatedByTakeover || isFriendlyToPlayer(npc) || npc.hp <= 0 || npc.knockdownTimer > 0.3) continue;
        if ((npc.vehicleHitCooldown ?? 0) > 0) continue;
        const dx = npc.rig.group.position.x - vx;
        const dz = npc.rig.group.position.z - vz;
        if (dx * dx + dz * dz <= hitRadSq) {
          npc.vehicleHitCooldown = 1.8;
          const dmg = Math.min(48, Math.round(Math.abs(speed) * 2.8));
          const res = applyDamageToNpc(npc, dmg, vx, vz, true);
          npc.knockdownTimer = Math.max(npc.knockdownTimer, 2.2);
          return {
            npcId: npc.id,
            npcName: res.npcName,
            personality: res.personality,
            defeated: res.defeated,
          };
        }
      }
      return null;
    },

    findNearestRecruitableNpc(
      playerPos: THREE.Vector3,
      playerGangCreated: boolean,
      memberCount: number,
      maxMembers: number,
    ): NearbyRecruitNpcInfo | null {
      let best: NpcAgent | null = null;
      let bestScore = 3.8;
      for (const npc of npcs) {
        if (npc.isPooledPolice || npc.isPooledGang || npc.isPooledCivilian || npc.retreatedByTakeover) continue;
        if (npc.personality === 'police' || npc.role === 'shopkeeper' || npc.isGangLeader || npc.recruitedToPlayerGang || npc.hp <= 0) continue;
        if (npc.hostileTimer > 0 || npc.fleeTimer > 0) continue;
        const d = Math.hypot(npc.rig.group.position.x - playerPos.x, npc.rig.group.position.z - playerPos.z);
        if (d > 3.6) continue;
        // Prefer friendly Green crew members when multiple NPCs are close
        const score = npc.gangId === 'green' ? d * 0.65 : d;
        if (score < bestScore) {
          bestScore = score;
          best = npc;
        }
      }
      if (!best) return null;
      const isFriendlyGreen = best.gangId === 'green';
      const isRival = best.gangId === 'red' || best.gangId === 'yellow';
      const cost = isFriendlyGreen
        ? 0
        : best.personality === 'bodybuilder'
          ? 100
          : 50;
      const personalityBn = isFriendlyGreen
        ? 'গ্রিন স্কোয়াড · বিশ্বস্ত সদস্য'
        : isRival
          ? 'প্রতিদ্বন্দ্বী গ্যাং'
          : best.personality === 'bodybuilder'
            ? 'বডিবিল্ডার (শক্তি বেশি)'
            : 'শহরের নাগরিক';
      let canRecruit = true;
      let reasonBn: string | undefined;
      if (isRival) {
        canRecruit = false;
        reasonBn = 'প্রতিদ্বন্দ্বী গ্যাং সদস্যকে নেওয়া যাবে না';
      } else if (!playerGangCreated) {
        canRecruit = false;
        reasonBn = 'আগে [G] চেপে নিজের গ্যাং তৈরি করুন';
      } else if (memberCount >= maxMembers) {
        canRecruit = false;
        reasonBn = 'দলের সদস্য সংখ্যা পূর্ণ';
      }
      return {
        id: best.id,
        nameBn: best.nameBn,
        personalityBn,
        recruitCost: cost,
        canRecruit,
        isFriendlyGreen,
        reasonBn,
      };
    },

    recruitNpcById(npcId: string, playerGangColorHex: string) {
      const npc = npcs.find((n) => n.id === npcId);
      if (!npc || npc.recruitedToPlayerGang) return null;
      if (npc.gangId === 'red' || npc.gangId === 'yellow') return null;
      npc.recruitedToPlayerGang = true;
      npc.personality = 'gang_member';
      npc.gangId = 'green';
      npc.hostileTimer = 0;
      npc.fleeTimer = 0;
      npc.isStatic = false;
      npc.isSitting = false;
      npc.gangColorHex = playerGangColorHex || '#16a34a';
      npc.hp = Math.max(npc.hp, 115);
      npc.maxHp = Math.max(npc.maxHp, 115);
      setNpcGangAccent(npc.rig, true, npc.gangColorHex);
      const pLabel =
        npc.originalRole === 'bodybuilder'
          ? 'বডিবিল্ডার ফাইটার'
          : npc.originalRole === 'gang_member'
            ? 'গ্রিন স্ট্রাইকার'
            : 'ক্রু মেম্বার';
      const power = npc.originalRole === 'bodybuilder' ? 28 : npc.originalRole === 'gang_member' ? 22 : 18;
      return {
        ok: true,
        nameBn: npc.nameBn,
        personalityLabelBn: pLabel,
        power,
      };
    },

    dismissAllCompanions(): number {
      let released = 0;
      for (const npc of npcs) {
        if (!npc.recruitedToPlayerGang) continue;
        npc.recruitedToPlayerGang = false;
        npc.hostileTimer = 0;
        npc.rig.group.visible = true;
        if (npc.originalRole !== 'gang_member') {
          npc.gangId = undefined;
          npc.personality = npc.originalPersonality ?? 'civilian';
          setNpcGangAccent(npc.rig, false, '#16a34a');
        }
        released++;
      }
      return released;
    },

    syncRecruitedMembers(memberIds: string[], playerGangColorHex: string): void {
      const idSet = new Set(memberIds);
      const color = playerGangColorHex || '#16a34a';
      for (const npc of npcs) {
        if (idSet.has(npc.id) && npc.gangId !== 'red' && npc.gangId !== 'yellow') {
          npc.recruitedToPlayerGang = true;
          npc.gangId = 'green';
          npc.personality = 'gang_member';
          npc.isStatic = false;
          npc.isSitting = false;
          npc.hostileTimer = 0;
          npc.gangColorHex = color;
          npc.hp = Math.max(npc.hp, 115);
          npc.maxHp = Math.max(npc.maxHp, 115);
          setNpcGangAccent(npc.rig, true, color);
        } else if (npc.recruitedToPlayerGang) {
          npc.recruitedToPlayerGang = false;
          if (npc.originalRole !== 'gang_member') {
            npc.gangId = undefined;
            npc.personality = npc.originalPersonality ?? 'civilian';
            setNpcGangAccent(npc.rig, false, '#16a34a');
          }
        }
      }
    },

    spawnTurfWave(
      faction: CityGangId,
      centerX: number,
      centerZ: number,
      count: number,
      includeLeader: boolean,
    ): number {
      if (faction !== 'red' && faction !== 'yellow') return 0;
      const pool = pooledGangNpcs[faction];
      let spawned = 0;
      const desired = Math.min(pool.length, Math.max(1, count));
      for (let i = 0; i < pool.length && spawned < desired; i++) {
        const idx = includeLeader ? pool.length - 1 - i : i;
        const npc = pool[idx];
        const ang = (spawned / desired) * Math.PI * 2 + Math.random() * 0.6;
        const dist = 10 + Math.random() * 5;
        findClearGroundSpot(
          centerX + Math.cos(ang) * dist,
          centerZ + Math.sin(ang) * dist,
          1.0,
          colliders,
          _clearSpotOut,
          false,
        );
        const gy = groundHeightAt ? groundHeightAt(_clearSpotOut.x, _clearSpotOut.z) : 0;
        npc.rig.group.position.set(_clearSpotOut.x, gy, _clearSpotOut.z);
        npc.rig.group.visible = true;
        npc.gangActive = true;
        npc.poolTag = 'turf';
        npc.maxHp = npc.isGangLeader ? 115 : 75;
        npc.hp = npc.maxHp;
        npc.knockdownTimer = 0;
        npc.fleeTimer = 0;
        npc.hostileTimer = 999;
        npc.encounterLifeTimer = 0;
        spawned++;
      }
      return spawned;
    },

    clearTurfWave(): void {
      for (const faction of ['red', 'yellow'] as const) {
        for (const npc of pooledGangNpcs[faction]) {
          if (npc.poolTag === 'turf') {
            npc.gangActive = false;
            npc.poolTag = undefined;
            npc.hostileTimer = 0;
            npc.hp = npc.maxHp;
            npc.knockdownTimer = 0;
            npc.rig.group.visible = false;
          }
        }
      }
    },

    getAliveTurfCount(): number {
      let alive = 0;
      for (const faction of ['red', 'yellow'] as const) {
        for (const npc of pooledGangNpcs[faction]) {
          if (npc.gangActive && npc.poolTag === 'turf' && npc.hp > 0) {
            alive++;
          }
        }
      }
      return alive;
    },

    spawnStreetEncounter(
      faction: CityGangId,
      playerX: number,
      playerZ: number,
      playerYaw: number,
      aggressive: boolean,
    ): boolean {
      if (faction !== 'red' && faction !== 'yellow') return false;
      const pool = pooledGangNpcs[faction];
      // Skip if any pooled gang NPC of either faction is already busy
      for (const n of pooledGangNpcs.red) if (n.gangActive) return false;
      for (const n of pooledGangNpcs.yellow) if (n.gangActive) return false;

      let spawned = 0;
      for (let i = 0; i < 2; i++) {
        const npc = pool[i];
        const ang = playerYaw + (i === 0 ? -0.35 : 0.35);
        const dist = 14 + i * 2.5;
        findClearGroundSpot(
          playerX + Math.sin(ang) * dist,
          playerZ + Math.cos(ang) * dist,
          1.0,
          colliders,
          _clearSpotOut,
          false,
        );
        const gy = groundHeightAt ? groundHeightAt(_clearSpotOut.x, _clearSpotOut.z) : 0;
        npc.rig.group.position.set(_clearSpotOut.x, gy, _clearSpotOut.z);
        npc.rig.group.visible = true;
        npc.gangActive = true;
        npc.poolTag = 'encounter';
        npc.maxHp = 65;
        npc.hp = 65;
        npc.knockdownTimer = 0;
        npc.fleeTimer = 0;
        npc.hostileTimer = aggressive ? 28 : 0;
        npc.encounterLifeTimer = 38;
        npc.waypoints[0] = { x: _clearSpotOut.x, z: _clearSpotOut.z };
        spawned++;
      }
      return spawned > 0;
    },

    syncTerritoryOwnership(owners: Record<string, CityGangId>): void {
      for (const npc of npcs) {
        if (!npc.homeTerritoryId || npc.isPooledGang || npc.gangId === 'green') continue;
        const owner = owners[npc.homeTerritoryId];
        if (owner === 'green') {
          if (!npc.retreatedByTakeover) {
            npc.retreatedByTakeover = true;
            npc.hostileTimer = 0;
            npc.rig.group.visible = false;
            npc.rig.group.position.set(9999, -50, 9999);
          }
        } else if (npc.retreatedByTakeover) {
          npc.retreatedByTakeover = false;
          const gy = groundHeightAt ? groundHeightAt(npc.homeX, npc.homeZ) : 0;
          npc.rig.group.position.set(npc.homeX, gy, npc.homeZ);
          npc.hp = npc.maxHp;
          npc.knockdownTimer = 0;
          npc.hostileTimer = 0;
        }
      }
    },

    getGangRadarBlips(): GangRadarBlip[] {
      reusableGangBlips.length = 0;
      for (let i = 0; i < npcs.length; i++) {
        const npc = npcs[i];
        if (npc.hp <= 0 || npc.retreatedByTakeover) continue;
        if (npc.isPooledGang && !npc.gangActive) continue;
        if (!npc.rig.group.visible && !npc.recruitedToPlayerGang) continue;
        if (npc.recruitedToPlayerGang) {
          reusableGangBlips.push({
            kind: 'ally',
            faction: 'green',
            x: npc.rig.group.position.x,
            z: npc.rig.group.position.z,
          });
        } else if (npc.gangId === 'green') {
          reusableGangBlips.push({
            kind: 'green_npc',
            faction: 'green',
            x: npc.rig.group.position.x,
            z: npc.rig.group.position.z,
          });
        } else if (
          (npc.gangId === 'red' || npc.gangId === 'yellow') &&
          (npc.isPooledGang || npc.hostileTimer > 0)
        ) {
          reusableGangBlips.push({
            kind: 'rival',
            faction: npc.gangId,
            x: npc.rig.group.position.x,
            z: npc.rig.group.position.z,
          });
        }
      }
      return reusableGangBlips;
    },

    getTargetNpcHud(playerPos: THREE.Vector3): TargetNpcHudInfo | null {
      if (!lastTargetNpcId || lastTargetTimer <= 0) return null;
      const npc = npcs.find((n) => n.id === lastTargetNpcId);
      if (!npc) return null;
      const d = Math.hypot(npc.rig.group.position.x - playerPos.x, npc.rig.group.position.z - playerPos.z);
      if (d > 28) return null;
      const roleLabelBn =
        npc.personality === 'police'
          ? 'বাংলাদেশ পুলিশ'
          : npc.personality === 'bodybuilder'
            ? 'বডিবিল্ডার'
            : npc.personality === 'gang_member'
              ? npc.isGangLeader
                ? 'গ্যাং লিডার'
                : 'গ্যাং সদস্য'
              : 'নাগরিক';
      return {
        id: npc.id,
        nameBn: npc.nameBn,
        roleLabelBn,
        hp: Math.round(npc.hp),
        maxHp: npc.maxHp,
        personality: npc.personality,
        gangColorHex: npc.gangColorHex,
      };
    },

    resetTransientCombatState() {
      lastTargetNpcId = null;
      lastTargetTimer = 0;
      lastPlayerWantedStars = 0;
      roadblocks.clear();
      for (const pc of pooledPoliceCars) {
        if (pc.playerControlled) continue;
        pc.policeActive = false;
        pc.isParked = true;
        pc.currentSpeed = 0;
        pc.hasDriver = true;
        pc.policeStuckTimer = 0;
        pc.policeDeployCooldown = 0;
        if (pc.model.driverGroup) pc.model.driverGroup.visible = true;
        if (pc.model.policeLightbar) {
          (pc.model.policeLightbar.red.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25;
          (pc.model.policeLightbar.blue.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25;
          if (pc.model.policeLightbar.redGlow) pc.model.policeLightbar.redGlow.visible = false;
          if (pc.model.policeLightbar.blueGlow) pc.model.policeLightbar.blueGlow.visible = false;
        }
        pc.model.group.visible = false;
      }
      for (const ac of ambientPoliceCars) {
        if (ac.playerControlled) continue;
        ac.policeActive = false;
        ac.policeStuckTimer = 0;
        ac.isParked = false;
        ac.hasDriver = true;
        if (ac.model.driverGroup) ac.model.driverGroup.visible = true;
        setPoliceLightbarDim(ac.model, 0.14);
        snapAmbientPatrolWaypoint(ac);
      }
      for (const npc of npcs) {
        npc.hostileTimer = 0;
        npc.fleeTimer = 0;
        npc.pauseTimer = 0;
        npc.chatTimer = 0;
        npc.arrestProximityTimer = 0;
        npc.complyTimer = 0;
        npc.policeWarned = false;
        npc.policeWarnTimer = 0;
        npc.policeWarnCount = 0;
        npc.vehicleHitCooldown = 0;
        if (npc.personality === 'police' && npc.policeEquipMode !== 'holstered') {
          npc.policeEquipMode = 'holstered';
          setPoliceEquipment(npc.rig, 'holstered');
        }
        if (npc.isPooledPolice) {
          npc.policeActive = false;
          npc.rig.group.visible = false;
        }
        if (npc.isPooledGang) {
          npc.gangActive = false;
          npc.poolTag = undefined;
          npc.encounterLifeTimer = 0;
          npc.rig.group.visible = false;
        }
        if (npc.isPooledCivilian) {
          npc.knockdownTimer = 0;
          if (npc.hp <= 0) {
            npc.hp = npc.maxHp;
            npc.civilianActive = false;
            npc.rig.group.visible = false;
          }
          continue;
        }
        if (npc.hp <= 0) {
          npc.hp = npc.maxHp;
          npc.knockdownTimer = 0;
          npc.rig.group.position.set(npc.homeX, 0, npc.homeZ);
        }
      }
    },

    update(
      dt: number,
      elapsed: number,
      playerPos: THREE.Vector3,
      viewDistance = 240,
      combatCtx?: CombatWorldContext,
    ) {
      frameParity = (frameParity + 1) & 1;
      const cullDist = Math.max(125, viewDistance * 0.95);
      const cullDistSq = cullDist * cullDist;
      const npcCullDist = Math.min(112, Math.max(76, viewDistance * 0.68));
      const npcCullDistSq = npcCullDist * npcCullDist;

      const weatherNow: WeatherType = combatCtx?.weather ?? 'clear';
      const dayPeriod = getDayPeriod(combatCtx?.timeOfDayNormalized ?? 0.43);

      // Dynamically spawn & despawn ambient civilians around KAIRO based on distance, time, district & weather
      updateAmbientCivilianPool(dt, playerPos, viewDistance, dayPeriod, weatherNow);

      if (lastTargetTimer > 0) {
        lastTargetTimer = Math.max(0, lastTargetTimer - dt);
      }

      const wantedStars = combatCtx?.wantedStars ?? 0;
      const playerDead = combatCtx?.playerDead ?? false;
      const effectiveWanted = playerDead ? 0 : wantedStars;
      const playerVx = combatCtx?.playerVx ?? 0;
      const playerVz = combatCtx?.playerVz ?? 0;
      const playerSpeed = combatCtx?.playerSpeed ?? Math.hypot(playerVx, playerVz);
      const playerYaw = combatCtx?.playerYaw ?? 0;
      const isRainingNow = Boolean(combatCtx?.isRaining);
      const rainIntensityNow = combatCtx?.rainIntensity ?? (isRainingNow ? 0.6 : 0);
      const windStrengthNow = combatCtx?.windStrength ?? 0.12;
      const tier = getWantedTierInfo(effectiveWanted);
      const headX = playerSpeed > 1.2 ? playerVx / playerSpeed : Math.sin(playerYaw);
      const headZ = playerSpeed > 1.2 ? playerVz / playerSpeed : Math.cos(playerYaw);

      // Update pooled roadblocks (3★+)
      if (effectiveWanted >= 3) {
        roadblocks.update(dt, effectiveWanted, playerPos.x, playerPos.z, playerVx, playerVz, playerYaw, groundHeightAt);
      } else {
        roadblocks.clear();
      }
      const activeRoadblockColliders = roadblocks.getActiveColliders();

      // Activate/deactivate pooled police cruisers & tactical officers strictly based on effective Wanted Stars
      if (effectiveWanted !== lastPlayerWantedStars) {
        const wasZero = lastPlayerWantedStars === 0;
        lastPlayerWantedStars = effectiveWanted;
        const targetCars = tier.desiredCars;
        let activeCarCount = 0;
        for (let ci = 0; ci < pooledPoliceCars.length; ci++) {
          const pc = pooledPoliceCars[ci];
          if (pc.playerControlled) continue;
          const shouldActive = activeCarCount < targetCars;
          if (shouldActive) activeCarCount++;
          if (shouldActive && !pc.policeActive) {
            const preferYaw = playerYaw + (ci === 0 ? Math.PI : ci === 1 ? 0 : ci === 2 ? Math.PI * 0.5 : -Math.PI * 0.5);
            findRoadSpawnPoint(playerPos.x, playerPos.z, preferYaw, 40, 74, _spawnOut, colliders);
            const gy = groundHeightAt ? groundHeightAt(_spawnOut.x, _spawnOut.z) : 0;
            pc.model.group.position.set(_spawnOut.x, gy, _spawnOut.z);
            pc.model.group.rotation.y = _spawnOut.yaw;
            pc.model.group.visible = true;
            pc.isParked = false;
            pc.hasDriver = true;
            if (pc.model.driverGroup) pc.model.driverGroup.visible = true;
            pc.currentSpeed = pc.baseSpeed * 0.72;
            pc.policeActive = true;
            pc.policeStuckTimer = 0;
            pc.policeDeployCooldown = 2.0 + ci * 1.5;
            pc.policeLastX = _spawnOut.x;
            pc.policeLastZ = _spawnOut.z;
          } else if (!shouldActive && pc.policeActive) {
            pc.policeActive = false;
            pc.isParked = true;
            pc.currentSpeed = 0;
            if (pc.model.policeLightbar) {
              if (pc.model.policeLightbar.redGlow) pc.model.policeLightbar.redGlow.visible = false;
              if (pc.model.policeLightbar.blueGlow) pc.model.policeLightbar.blueGlow.visible = false;
            }
            pc.model.group.visible = false;
          }
        }

        const targetOfficers = playerDead ? 0 : tier.desiredPoolOfficers;
        let poIdx = 0;
        for (const npc of npcs) {
          if (!npc.isPooledPolice) continue;
          const shouldActive = poIdx < targetOfficers;
          if (shouldActive && !npc.policeActive) {
            const preferYaw = playerYaw + poIdx * 1.35 + (wasZero ? 0.35 : Math.PI * 0.5);
            findRoadSpawnPoint(playerPos.x, playerPos.z, preferYaw, 16, 36, _spawnOut, colliders, 4.2);
            const gy = groundHeightAt ? groundHeightAt(_spawnOut.x, _spawnOut.z) : 0;
            npc.rig.group.position.set(_spawnOut.x, gy, _spawnOut.z);
            npc.rig.group.rotation.y = _spawnOut.yaw;
            npc.hp = npc.maxHp;
            npc.knockdownTimer = 0;
            npc.arrestProximityTimer = 0;
            npc.complyTimer = 0;
            npc.policeWarned = false;
            npc.policeWarnTimer = 0;
            npc.policeWarnCount = 0;
            npc.policeEquipMode = 'holstered';
            setPoliceEquipment(npc.rig, 'holstered');
            npc.policeActive = true;
            npc.rig.group.visible = true;
          } else if (!shouldActive && npc.policeActive) {
            npc.policeActive = false;
            npc.arrestProximityTimer = 0;
            npc.complyTimer = 0;
            npc.policeWarned = false;
            npc.policeEquipMode = 'holstered';
            setPoliceEquipment(npc.rig, 'holstered');
            npc.rig.group.visible = false;
          }
          poIdx++;
        }
      }

      // 1. Update AI Vehicles & Door Animations (check playerControlled FIRST so hijacked police cars work cleanly!)
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];

        if (v.doorOpenTimer > 0) {
          v.doorOpenTimer = Math.max(0, v.doorOpenTimer - dt);
        }
        if (v.model.doorPivot && (v.doorOpenTimer > 0 || Math.abs(v.model.doorPivot.rotation.y) > 0.002)) {
          const targetDoorAngle = v.doorOpenTimer > 0 ? 0.95 : 0;
          v.model.doorPivot.rotation.y = THREE.MathUtils.lerp(
            v.model.doorPivot.rotation.y,
            targetDoorAngle,
            1 - Math.exp(-12 * dt),
          );
        }

        if (v.playerControlled) {
          if (v.culledByDistance) {
            v.culledByDistance = false;
            v.model.group.visible = true;
          }
          if ((v.isPoliceUnit || v.isAmbientPolice) && v.model.policeLightbar) {
            setPoliceLightbarFlash(v.model, Math.floor(elapsed * 9) % 2 === 0, 2.4);
          }
          continue;
        }

        // Ambient patrol cruisers stay dim & calm on normal routes; they join a 2★+ chase only if nearby
        if (v.isAmbientPolice) {
          const apDx = playerPos.x - v.model.group.position.x;
          const apDz = playerPos.z - v.model.group.position.z;
          const apDistSq = apDx * apDx + apDz * apDz;
          if (effectiveWanted >= 2 && v.hasDriver && !v.isParked) {
            if (!v.policeActive && apDistSq < 72 * 72) {
              v.policeActive = true;
              v.policeStuckTimer = 0;
              v.culledByDistance = false;
              v.model.group.visible = true;
            } else if (v.policeActive && apDistSq > 115 * 115) {
              v.policeActive = false;
              setPoliceLightbarDim(v.model, 0.14);
              snapAmbientPatrolWaypoint(v);
            }
          } else if (v.policeActive) {
            v.policeActive = false;
            setPoliceLightbarDim(v.model, 0.14);
            snapAmbientPatrolWaypoint(v);
          }
        }

        if (v.isPoliceUnit || (v.isAmbientPolice && v.policeActive && !v.isParked && v.hasDriver)) {
          if (v.isPoliceUnit && (!v.policeActive || playerDead)) {
            if (v.isParked && v.model.group.visible) {
              // Recently exited stolen police cruiser stays parked unless hidden
              continue;
            }
            v.model.group.visible = false;
            continue;
          }
          v.model.group.visible = true;
          if (v.model.policeLightbar) {
            const strobeRate = effectiveWanted >= 4 ? 12 : 8;
            setPoliceLightbarFlash(v.model, Math.floor(elapsed * strobeRate) % 2 === 0, 2.6);
          }

          const pos = v.model.group.position;
          const distToPlayer = Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z);

          // Coordinated tactical aim point by pursuit role
          let aimX = playerPos.x;
          let aimZ = playerPos.z;
          if (v.policeRole === 'interceptor') {
            aimX = playerPos.x + playerVx * 2.0 + headX * 9;
            aimZ = playerPos.z + playerVz * 2.0 + headZ * 9;
          } else if (v.policeRole === 'flanker_l') {
            aimX = playerPos.x - headZ * 8.5 + headX * 2;
            aimZ = playerPos.z + headX * 8.5 + headZ * 2;
          } else if (v.policeRole === 'flanker_r') {
            aimX = playerPos.x + headZ * 8.5 + headX * 2;
            aimZ = playerPos.z - headX * 8.5 + headZ * 2;
          } else {
            aimX = playerPos.x - headX * 6.5;
            aimZ = playerPos.z - headZ * 6.5;
          }

          computeRoadPursuitTarget(pos.x, pos.z, aimX, aimZ, colliders, _navOut);
          const dx = _navOut.x - pos.x;
          const dz = _navOut.z - pos.z;
          const distToNav = Math.hypot(dx, dz);
          const dirX = dx / Math.max(0.1, distToNav);
          const dirZ = dz / Math.max(0.1, distToNav);
          const targetYaw = Math.atan2(dirX, dirZ);
          const aDiff = shortestAngleDelta(v.model.group.rotation.y, targetYaw);
          v.model.group.rotation.y += aDiff * Math.min(1, dt * 4.8);

          const prevSpeed = v.currentSpeed;
          const topChase = v.baseSpeed + (wantedStars - 2) * 1.15;
          let chaseSpeed = topChase;
          if (distToPlayer < 6.4) {
            chaseSpeed = combatCtx?.playerDriving && playerSpeed > 3.5 ? playerSpeed * 0.72 : 0;
          } else if (distToPlayer < 14) {
            chaseSpeed = Math.min(topChase, 6.2 + (distToPlayer - 6.4) * 0.65);
          }
          if (Math.abs(aDiff) > 0.9) {
            chaseSpeed *= 0.55;
          }

          // Smooth acceleration / braking & gentle collision separation from other vehicles
          v.currentSpeed = THREE.MathUtils.lerp(v.currentSpeed, chaseSpeed, 1 - Math.exp(-4.2 * dt));
          const fwdX = Math.sin(v.model.group.rotation.y);
          const fwdZ = Math.cos(v.model.group.rotation.y);
          let nextX = pos.x + fwdX * v.currentSpeed * dt;
          let nextZ = pos.z + fwdZ * v.currentSpeed * dt;

          for (let j = 0; j < vehicles.length; j++) {
            if (i === j) continue;
            const other = vehicles[j];
            if (!other.model.group.visible || other.playerControlled) continue;
            const odx = nextX - other.model.group.position.x;
            const odz = nextZ - other.model.group.position.z;
            const minSep = (v.model.width + other.model.width) * 0.55 + 0.55;
            const oSq = odx * odx + odz * odz;
            if (oSq < minSep * minSep && oSq > 0.0001) {
              const oDist = Math.sqrt(oSq);
              const push = (minSep - oDist) * 0.5;
              nextX += (odx / oDist) * push;
              nextZ += (odz / oDist) * push;
            }
          }

          slideAgainstColliders(pos.x, pos.z, nextX, nextZ, 1.38, colliders, _slideOut);
          if (activeRoadblockColliders.length > 0 && !_slideOut.hit) {
            // Cruisers also respect solid barricades
            slideAgainstColliders(pos.x, pos.z, _slideOut.x, _slideOut.z, 1.25, activeRoadblockColliders, _slideOut);
          }
          pos.x = _slideOut.x;
          pos.z = _slideOut.z;
          pos.y = groundHeightAt ? groundHeightAt(pos.x, pos.z) : 0;

          // Stuck or too-far recovery: reposition cleanly along road grid
          const moved = Math.hypot(pos.x - (v.policeLastX ?? pos.x), pos.z - (v.policeLastZ ?? pos.z));
          v.policeLastX = pos.x;
          v.policeLastZ = pos.z;
          if ((chaseSpeed > 3.5 && moved < dt * 0.9) || distToPlayer > 118) {
            v.policeStuckTimer = (v.policeStuckTimer ?? 0) + dt;
            if (v.policeStuckTimer > 3.4 && distToPlayer > 28) {
              if (v.isAmbientPolice) {
                // Ambient patrol car disengages back to its normal patrol loop instead of teleporting
                v.policeActive = false;
                v.policeStuckTimer = 0;
                setPoliceLightbarDim(v.model, 0.14);
                snapAmbientPatrolWaypoint(v);
              } else {
                findRoadSpawnPoint(playerPos.x, playerPos.z, playerYaw + 0.4, 42, 72, _spawnOut, colliders);
                pos.set(_spawnOut.x, groundHeightAt ? groundHeightAt(_spawnOut.x, _spawnOut.z) : 0, _spawnOut.z);
                v.model.group.rotation.y = _spawnOut.yaw;
                v.currentSpeed = v.baseSpeed * 0.6;
                v.policeStuckTimer = 0;
              }
            }
          } else {
            v.policeStuckTimer = 0;
          }

          // Deploy a far active pooled foot officer right beside the arriving tactical cruiser door
          v.policeDeployCooldown = Math.max(0, (v.policeDeployCooldown ?? 0) - dt);
          if (v.isPoliceUnit && distToPlayer < 17 && v.currentSpeed < 5.5 && v.policeDeployCooldown <= 0) {
            for (let k = 0; k < npcs.length; k++) {
              const off = npcs[k];
              if (!off.isPooledPolice || !off.policeActive || off.hp <= 0) continue;
              const oDist = Math.hypot(off.rig.group.position.x - playerPos.x, off.rig.group.position.z - playerPos.z);
              if (oDist > 42) {
                const sideX = Math.cos(v.model.group.rotation.y) * 1.85;
                const sideZ = -Math.sin(v.model.group.rotation.y) * 1.85;
                slideAgainstColliders(pos.x, pos.z, pos.x + sideX, pos.z + sideZ, 0.45, colliders, _slideOut);
                off.rig.group.position.set(
                  _slideOut.x,
                  groundHeightAt ? groundHeightAt(_slideOut.x, _slideOut.z) : 0,
                  _slideOut.z,
                );
                off.rig.group.visible = true;
                v.doorOpenTimer = 0.7;
                v.policeDeployCooldown = 10;
                break;
              }
            }
          }

          if (distToPlayer < 110) {
            const accelVal = (v.currentSpeed - prevSpeed) / Math.max(0.005, dt);
            v.suspPitch = THREE.MathUtils.lerp(v.suspPitch, THREE.MathUtils.clamp(-accelVal * 0.004, -0.045, 0.045), 1 - Math.exp(-10 * dt));
            v.suspRoll = THREE.MathUtils.lerp(v.suspRoll, THREE.MathUtils.clamp(aDiff * 0.07, -0.07, 0.07), 1 - Math.exp(-10 * dt));
            v.model.bodyGroup.rotation.x = v.suspPitch;
            v.model.bodyGroup.rotation.z = v.suspRoll;
            for (const w of v.model.wheels) {
              w.rotation.x += v.currentSpeed * dt * 2.2;
            }
          }
          continue;
        }

        const pos = v.model.group.position;
        const pDxQuick = playerPos.x - pos.x;
        const pDzQuick = playerPos.z - pos.z;
        const pDistSqQuick = pDxQuick * pDxQuick + pDzQuick * pDzQuick;

        // Distance culling for parked & ambient vehicles (never touch intentionally hidden scripted or personal garage vehicles)
        if (v.scriptedTimer <= 0 && v.id !== 'garage_custom_vehicle' && !v.id.startsWith('garage_bay_')) {
          if (pDistSqQuick > cullDistSq) {
            if (v.model.group.visible) {
              v.culledByDistance = true;
              v.model.group.visible = false;
            }
            if (v.isParked) continue;
            // Advance culled moving traffic on alternating frames only (no blocking/wheel math)
            if ((i & 1) !== frameParity) continue;
            const stepDt = dt * 2;
            const targetFar = v.route[v.wpIndex];
            _delta.set(targetFar.x - pos.x, 0, targetFar.z - pos.z);
            const distSqFar = _delta.x * _delta.x + _delta.z * _delta.z;
            if (distSqFar < 4.0) {
              v.wpIndex = (v.wpIndex + 1) % v.route.length;
            } else {
              const invLen = 1 / Math.max(0.001, Math.sqrt(distSqFar));
              const dirX = _delta.x * invLen;
              const dirZ = _delta.z * invLen;
              pos.x += dirX * v.baseSpeed * stepDt;
              pos.z += dirZ * v.baseSpeed * stepDt;
              v.model.group.rotation.y = Math.atan2(dirX, dirZ);
            }
            continue;
          } else if (v.culledByDistance) {
            v.culledByDistance = false;
            v.model.group.visible = true;
          }
        }

        if (v.isParked || !v.model.group.visible) continue;

        if (v.scriptedTimer > 0) v.scriptedTimer -= dt;

        const target = v.route[v.wpIndex];
        _delta.set(target.x - pos.x, 0, target.z - pos.z);
        const distSqToWp = _delta.x * _delta.x + _delta.z * _delta.z;

        if (distSqToWp < 4.0) {
          v.wpIndex = (v.wpIndex + 1) % v.route.length;
        }

        const invWpLen = 1 / Math.max(0.001, Math.sqrt(distSqToWp));
        const dirX = _delta.x * invWpLen;
        const dirZ = _delta.z * invWpLen;
        const targetYaw = Math.atan2(dirX, dirZ);

        let angleDiff = targetYaw - v.model.group.rotation.y;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        v.model.group.rotation.y += angleDiff * Math.min(1, dt * 6);

        let blocked = false;
        const pDx = playerPos.x - pos.x;
        const pDz = playerPos.z - pos.z;
        const pDistSq = pDx * pDx + pDz * pDz;
        const lookAhead = v.model.length * 0.65 + 4.0;
        if (v.scriptedTimer <= 0 && pDistSq < lookAhead * lookAhead) {
          const pDist = Math.max(0.01, Math.sqrt(pDistSq));
          const dot = (pDx * dirX + pDz * dirZ) / pDist;
          if (dot > 0.72) blocked = true;
        }

        // Politely yield to pedestrians actively crossing the road right ahead
        if (!blocked && v.scriptedTimer <= 0 && pDistSq < 56 * 56) {
          const pedLook = v.model.length * 0.55 + 5.2;
          const pedLookSq = pedLook * pedLook;
          for (let pi = 0; pi < pooledCivilians.length; pi++) {
            const ped = pooledCivilians[pi];
            if (!ped.civilianActive || ped.civilianActivity !== 'cross' || ped.hp <= 0 || ped.fleeTimer > 0) continue;
            if ((ped.pauseTimer ?? 0) > 0) continue;
            const cdx = ped.rig.group.position.x - pos.x;
            const cdz = ped.rig.group.position.z - pos.z;
            const cDistSq = cdx * cdx + cdz * cdz;
            if (cDistSq < pedLookSq && cDistSq > 0.25) {
              const cDist = Math.sqrt(cDistSq);
              if ((cdx * dirX + cdz * dirZ) / cDist > 0.72) {
                blocked = true;
                break;
              }
            }
          }
        }

        if (!blocked && v.scriptedTimer <= 0 && pDistSq < 110 * 110) {
          for (let j = 0; j < vehicles.length; j++) {
            if (i === j) continue;
            const other = vehicles[j];
            if (!other.model.group.visible) continue;
            const odx = other.model.group.position.x - pos.x;
            const odz = other.model.group.position.z - pos.z;
            const safeDist = (v.model.length + other.model.length) * 0.55 + 2.4;
            const oDistSq = odx * odx + odz * odz;
            if (oDistSq < safeDist * safeDist) {
              const oDist = Math.max(0.01, Math.sqrt(oDistSq));
              const dot = (odx * dirX + odz * dirZ) / oDist;
              if (dot > 0.78) {
                blocked = true;
                break;
              }
            }
          }
        }

        const prevSpeed = v.currentSpeed;
        const desiredSpeed = blocked ? 0 : v.baseSpeed;
        v.currentSpeed = THREE.MathUtils.lerp(v.currentSpeed, desiredSpeed, 1 - Math.exp(-5.5 * dt));

        pos.x += dirX * v.currentSpeed * dt;
        pos.z += dirZ * v.currentSpeed * dt;

        // Only update suspension sway & wheel spin when close enough to be visually discernible (< 68m)
        if (pDistSq < 68 * 68) {
          const accelVal = (v.currentSpeed - prevSpeed) / Math.max(0.005, dt);
          const targetPitch = THREE.MathUtils.clamp(-accelVal * 0.004, -0.045, 0.045);
          v.suspPitch = THREE.MathUtils.lerp(v.suspPitch, targetPitch, 1 - Math.exp(-10 * dt));
          v.suspRoll = THREE.MathUtils.lerp(
            v.suspRoll,
            THREE.MathUtils.clamp(angleDiff * 0.06, -0.06, 0.06),
            1 - Math.exp(-10 * dt),
          );
          v.model.bodyGroup.rotation.x = v.suspPitch;
          v.model.bodyGroup.rotation.z = v.suspRoll;

          const wheelSpin = v.currentSpeed * dt * 2.2;
          for (const w of v.model.wheels) {
            w.rotation.x += wheelSpin;
          }

          // Realistic front steering knuckle rotation + brake lights + turn indicators
          if (v.model.frontSteerPivots) {
            const steerAng = THREE.MathUtils.clamp(angleDiff * 0.85, -0.45, 0.45);
            for (const sp of v.model.frontSteerPivots) {
              sp.rotation.y = THREE.MathUtils.lerp(sp.rotation.y, steerAng, 1 - Math.exp(-9 * dt));
            }
          }
          if (v.model.brakeLightMats) {
            const isBraking = blocked || accelVal < -1.2;
            const targetEm = isBraking ? 2.1 : 0.35;
            for (const bm of v.model.brakeLightMats) {
              bm.emissiveIntensity = targetEm;
            }
          }
          const indBlink = Math.floor(elapsed * 2.4) % 2 === 0;
          if (v.model.leftIndicatorMats) {
            const leftOn = angleDiff > 0.22 && indBlink;
            for (const im of v.model.leftIndicatorMats) im.emissiveIntensity = leftOn ? 1.8 : 0.08;
          }
          if (v.model.rightIndicatorMats) {
            const rightOn = angleDiff < -0.22 && indBlink;
            for (const im of v.model.rightIndicatorMats) im.emissiveIntensity = rightOn ? 1.8 : 0.08;
          }
        }

        v.hornCooldown -= dt;
        if (v.hornCooldown <= 0) {
          if (pDistSq < 26 * 26) {
            const pDist = Math.sqrt(pDistSq);
            if (blocked) {
              if (v.kind === 'rickshaw' || v.kind === 'bicycle') {
                audio.playRickshawBell(pDist);
              } else {
                audio.playVehicleHorn(v.kind, pDist);
              }
              v.hornCooldown = 2.6 + Math.random() * 3.5;
            } else if (v.kind === 'rickshaw' && pDist < 24 && Math.random() < 0.35) {
              audio.playRickshawBell(pDist);
              v.hornCooldown = 5.5 + Math.random() * 6;
            } else {
              v.hornCooldown = 3.0 + Math.random() * 4;
            }
          } else {
            v.hornCooldown = 3.0 + Math.random() * 4;
          }
        }
      }

      // 2. Update NPCs (Personalities, Gang Combat, Recruited Allies, Police Pursuit & LOD)
      if (globalAmbientCooldown > 0) globalAmbientCooldown = Math.max(0, globalAmbientCooldown - dt);
      let maxArrestProgress = 0;
      let maxComplyProgress = 0;
      let closeArrestingOfficers = 0;
      let allySlotCounter = 0;
      for (let nIdx = 0; nIdx < npcs.length; nIdx++) {
        const npc = npcs[nIdx];
        if (npc.isPooledPolice && !npc.policeActive) {
          npc.rig.group.visible = false;
          continue;
        }
        if ((npc.isPooledGang && !npc.gangActive) || npc.retreatedByTakeover) {
          npc.rig.group.visible = false;
          continue;
        }
        if (npc.isPooledCivilian && !npc.civilianActive) {
          npc.rig.group.visible = false;
          continue;
        }

        if (npc.isPooledGang && npc.poolTag === 'encounter' && npc.hp > 0) {
          npc.encounterLifeTimer = (npc.encounterLifeTimer ?? 0) - dt;
          const edx = npc.rig.group.position.x - playerPos.x;
          const edz = npc.rig.group.position.z - playerPos.z;
          if ((npc.encounterLifeTimer <= 0 && npc.hostileTimer <= 0) || edx * edx + edz * edz > 68 * 68) {
            npc.gangActive = false;
            npc.poolTag = undefined;
            npc.hostileTimer = 0;
            npc.rig.group.visible = false;
            continue;
          }
        }

        if (npc.hp <= 0) {
          npc.respawnTimer -= dt;
          if (npc.respawnTimer <= 0) {
            if (npc.isPooledGang) {
              npc.gangActive = false;
              npc.poolTag = undefined;
              npc.hp = npc.maxHp;
              npc.knockdownTimer = 0;
              npc.hostileTimer = 0;
              npc.rig.group.visible = false;
              continue;
            }
            if (npc.isPooledPolice) {
              npc.hp = npc.maxHp;
              npc.knockdownTimer = 0;
              npc.hostileTimer = 0;
              npc.arrestProximityTimer = 0;
              npc.complyTimer = 0;
              npc.policeWarned = false;
              npc.policeEquipMode = 'holstered';
              setPoliceEquipment(npc.rig, 'holstered');
              if (!npc.policeActive || effectiveWanted <= 0) {
                npc.policeActive = false;
                npc.rig.group.visible = false;
              } else {
                findRoadSpawnPoint(playerPos.x, playerPos.z, playerYaw + nIdx * 1.1, 28, 48, _spawnOut, colliders, 4.2);
                const rGy = groundHeightAt ? groundHeightAt(_spawnOut.x, _spawnOut.z) : 0;
                npc.rig.group.position.set(_spawnOut.x, rGy, _spawnOut.z);
                npc.rig.group.visible = true;
              }
              continue;
            }
            if (npc.isPooledCivilian) {
              npc.civilianActive = false;
              npc.hp = npc.maxHp;
              npc.knockdownTimer = 0;
              npc.fleeTimer = 0;
              npc.pauseTimer = 0;
              npc.chatTimer = 0;
              npc.rig.group.visible = false;
              continue;
            }
            npc.hp = npc.maxHp;
            npc.knockdownTimer = 0;
            npc.hostileTimer = 0;
            const rGy = groundHeightAt ? groundHeightAt(npc.homeX, npc.homeZ) : 0;
            npc.rig.group.position.set(npc.homeX, rGy, npc.homeZ);
          } else {
            npc.rig.group.visible = true;
            npc.rig.group.position.x += npc.hitVelX * dt;
            npc.rig.group.position.z += npc.hitVelZ * dt;
            npc.hitVelX *= Math.exp(-7 * dt);
            npc.hitVelZ *= Math.exp(-7 * dt);
            animateCharacterRig(npc.rig, 0, true, false, elapsed, dt, 0, true);
            continue;
          }
        }

        const pos = npc.rig.group.position;
        const pdx = playerPos.x - pos.x;
        const pdz = playerPos.z - pos.z;
        const pDistSq = pdx * pdx + pdz * pdz;

        if (npc.attackCooldown > 0) npc.attackCooldown = Math.max(0, npc.attackCooldown - dt);
        if (npc.punchAnimTimer > 0) npc.punchAnimTimer = Math.max(0, npc.punchAnimTimer - dt);
        if (npc.callHelpCooldown > 0) npc.callHelpCooldown = Math.max(0, npc.callHelpCooldown - dt);
        if ((npc.vehicleHitCooldown ?? 0) > 0) npc.vehicleHitCooldown = Math.max(0, (npc.vehicleHitCooldown ?? 0) - dt);

        if (npc.knockdownTimer > 0) {
          if (npc.umbrellaGroup) {
            npc.umbrellaGroup.visible = false;
            npc.umbrellaOpenFactor = 0;
          }
          npc.rig.group.visible = true;
          npc.knockdownTimer -= dt;
          pos.x += npc.hitVelX * dt;
          pos.z += npc.hitVelZ * dt;
          npc.hitVelX *= Math.exp(-7 * dt);
          npc.hitVelZ *= Math.exp(-7 * dt);
          animateCharacterRig(npc.rig, 0, true, false, elapsed, dt, 0, true);
          continue;
        }

        if ((npc.greetCooldown ?? 0) > 0) npc.greetCooldown = Math.max(0, (npc.greetCooldown ?? 0) - dt);
        if ((npc.chatTimer ?? 0) > 0) npc.chatTimer = Math.max(0, (npc.chatTimer ?? 0) - dt);
        if ((npc.pauseTimer ?? 0) > 0) npc.pauseTimer = Math.max(0, (npc.pauseTimer ?? 0) - dt);

        // Recruited Green Gang Companion AI: formation follow, car catch-up, & defend KAIRO!
        if (npc.recruitedToPlayerGang && !playerDead) {
          const slot = allySlotCounter++;
          const pDriving = Boolean(combatCtx?.playerDriving);
          const pYaw = combatCtx?.playerYaw ?? 0;

          if (pDriving && pDistSq > 24 * 24) {
            // Ride along smoothly off-screen until KAIRO exits the vehicle
            npc.rig.group.visible = false;
            pos.set(playerPos.x, playerPos.y, playerPos.z);
            continue;
          }
          if (!pDriving && pDistSq > 44 * 44) {
            // Warp cleanly to a clear spot behind KAIRO
            const warpAng = pYaw + Math.PI + (slot - 0.5) * 0.65;
            findClearGroundSpot(
              playerPos.x + Math.sin(warpAng) * 3.4,
              playerPos.z + Math.cos(warpAng) * 3.4,
              0.6,
              colliders,
              _clearSpotOut,
              false,
            );
            const wGy = groundHeightAt ? groundHeightAt(_clearSpotOut.x, _clearSpotOut.z) : 0;
            pos.set(_clearSpotOut.x, wGy, _clearSpotOut.z);
          }

          npc.rig.group.visible = pDistSq <= cullDistSq;

          let nearestEnemy: NpcAgent | null = null;
          let enemyDist = 17;
          for (let oi = 0; oi < npcs.length; oi++) {
            const other = npcs[oi];
            if (isFriendlyToPlayer(other) || other.hp <= 0 || other.retreatedByTakeover) continue;
            if (other.isPooledPolice && !other.policeActive) continue;
            if (other.isPooledGang && !other.gangActive) continue;
            if (other.personality === 'police' && wantedStars <= 1) continue;
            const isThreat = other.hostileTimer > 0 || (other.isPooledGang && other.poolTag === 'turf');
            if (!isThreat) continue;
            const ed = Math.hypot(other.rig.group.position.x - pos.x, other.rig.group.position.z - pos.z);
            if (ed < enemyDist) {
              enemyDist = ed;
              nearestEnemy = other;
            }
          }

          if (nearestEnemy) {
            const ex = nearestEnemy.rig.group.position.x - pos.x;
            const ez = nearestEnemy.rig.group.position.z - pos.z;
            const eLen = Math.max(0.1, Math.hypot(ex, ez));
            npc.rig.group.rotation.y = Math.atan2(ex, ez);
            if (eLen > 1.7) {
              slideAgainstColliders(pos.x, pos.z, pos.x + (ex / eLen) * 4.7 * dt, pos.z + (ez / eLen) * 4.7 * dt, 0.42, colliders, _slideOut);
              pos.set(_slideOut.x, groundHeightAt ? groundHeightAt(_slideOut.x, _slideOut.z) : 0, _slideOut.z);
              animateCharacterRig(npc.rig, 4.7, true, false, elapsed, dt);
            } else {
              if (npc.attackCooldown <= 0) {
                npc.attackCooldown = 0.95;
                npc.punchAnimTimer = 0.28;
                const dmg = npc.originalRole === 'bodybuilder' ? 24 : 18;
                const hit = applyDamageToNpc(nearestEnemy, dmg, pos.x, pos.z, false);
                if (hit.defeated) {
                  combatCtx?.onNpcDefeatedByAlly?.(nearestEnemy.id, nearestEnemy.gangId);
                }
              }
              animateCharacterRig(npc.rig, 0, true, false, elapsed, dt, npc.punchAnimTimer > 0 ? 1 - npc.punchAnimTimer / 0.28 : 0);
            }
            continue;
          }

          // Formation fan slot behind KAIRO so companions stay together without stacking
          const side = slot % 2 === 0 ? -1 : 1;
          const row = Math.floor(slot / 2) + 1;
          const formAng = pYaw + Math.PI + side * (0.48 + row * 0.16);
          const formDist = 2.6 + row * 1.15;
          const targetX = playerPos.x + Math.sin(formAng) * formDist;
          const targetZ = playerPos.z + Math.cos(formAng) * formDist;
          const fdx = targetX - pos.x;
          const fdz = targetZ - pos.z;
          const fDist = Math.hypot(fdx, fdz);
          if (fDist > 0.85) {
            const followSpd = fDist > 10 ? 5.8 : fDist > 3.5 ? 4.3 : 2.8;
            slideAgainstColliders(pos.x, pos.z, pos.x + (fdx / fDist) * followSpd * dt, pos.z + (fdz / fDist) * followSpd * dt, 0.4, colliders, _slideOut);
            pos.set(_slideOut.x, groundHeightAt ? groundHeightAt(_slideOut.x, _slideOut.z) : 0, _slideOut.z);
            npc.rig.group.rotation.y = Math.atan2(fdx, fdz);
            animateCharacterRig(npc.rig, followSpd, true, false, elapsed, dt);
          } else {
            npc.rig.group.rotation.y = Math.atan2(pdx, pdz);
            animateCharacterRig(npc.rig, 0, true, false, elapsed, dt);
          }
          continue;
        }

        // Reset police equipment & timers cleanly when wanted is clear
        if (npc.personality === 'police' && (wantedStars === 0 || playerDead)) {
          if (npc.policeEquipMode && npc.policeEquipMode !== 'holstered') {
            npc.policeEquipMode = 'holstered';
            setPoliceEquipment(npc.rig, 'holstered');
          }
          npc.policeWarned = false;
          npc.policeWarnTimer = 0;
          npc.policeWarnCount = 0;
          npc.arrestProximityTimer = 0;
          npc.complyTimer = 0;
        }

        // Progressive Police AI (1★ warning/baton/compliance; 2-5★ flanking pursuit & coordinated arrest)
        // Distant station beat guards stay on post unless the crime is nearby; pooled officers deploy per star tier.
        const beatEngageDistSq = effectiveWanted <= 1 ? 34 * 34 : 56 * 56;
        const isPolicePursuit =
          npc.personality === 'police' &&
          effectiveWanted >= 1 &&
          (npc.isPooledPolice ? Boolean(npc.policeActive) : pDistSq < beatEngageDistSq);
        if (isPolicePursuit) {
          // Relocate far active pooled officers closer along sidewalks
          if (npc.isPooledPolice && pDistSq > 95 * 95) {
            findRoadSpawnPoint(playerPos.x, playerPos.z, playerYaw + nIdx * 0.9, 22, 42, _spawnOut, colliders, 4.2);
            pos.set(_spawnOut.x, groundHeightAt ? groundHeightAt(_spawnOut.x, _spawnOut.z) : 0, _spawnOut.z);
          }

          npc.rig.group.visible = pDistSq <= cullDistSq;
          const pDist = Math.max(0.05, Math.sqrt(pDistSq));
          const syncEquip = (mode: 'holstered' | 'baton' | 'shock_baton') => {
            if (npc.policeEquipMode !== mode) {
              npc.policeEquipMode = mode;
              setPoliceEquipment(npc.rig, mode);
            }
          };

          if (wantedStars === 1) {
            npc.arrestProximityTimer = 0;
            // Issue verbal warning + whistle when approaching within 8.5m
            if (!npc.policeWarned && pDist <= 8.5) {
              npc.policeWarned = true;
              npc.policeWarnCount = 1;
              npc.policeWarnTimer = 0;
              combatCtx?.onPoliceWarning?.(npc.nameBn, 1);
            }

            const isComplying =
              Boolean(npc.policeWarned) &&
              !combatCtx?.playerDriving &&
              playerSpeed < 0.78 &&
              !combatCtx?.playerAttackingRecent &&
              pDist <= 5.4;

            if (isComplying) {
              syncEquip('holstered');
              npc.rig.group.rotation.y = Math.atan2(pdx, pdz);
              if (pDist > 2.55) {
                const walkX = pos.x + (pdx / pDist) * 2.2 * dt;
                const walkZ = pos.z + (pdz / pDist) * 2.2 * dt;
                slideAgainstColliders(pos.x, pos.z, walkX, walkZ, 0.38, colliders, _slideOut);
                pos.x = _slideOut.x;
                pos.z = _slideOut.z;
                pos.y = groundHeightAt ? groundHeightAt(pos.x, pos.z) : 0;
                animateCharacterRig(npc.rig, 2.2, true, false, elapsed, dt);
              } else {
                animateCharacterRig(npc.rig, 0, true, false, elapsed, dt);
              }
              npc.complyTimer = (npc.complyTimer ?? 0) + dt;
              const pct = Math.min(1, npc.complyTimer / 2.2);
              if (pct > maxComplyProgress) maxComplyProgress = pct;
              if (npc.complyTimer >= 2.2) {
                npc.complyTimer = 0;
                combatCtx?.onMinorCompliance?.(npc.nameBn);
              }
              continue;
            }

            npc.complyTimer = Math.max(0, (npc.complyTimer ?? 0) - dt * 1.4);
            if (npc.policeWarned) {
              npc.policeWarnTimer = (npc.policeWarnTimer ?? 0) + dt;
              if (combatCtx?.playerAttackingRecent && pDist <= 3.8 && npc.policeWarnTimer > 0.5) {
                combatCtx?.onPoliceBatonEscalation?.(npc.nameBn);
              }
              if (npc.policeWarnTimer > 8.5 && (npc.policeWarnCount ?? 1) < 2 && pDist <= 18) {
                npc.policeWarnCount = 2;
                combatCtx?.onPoliceWarning?.(npc.nameBn, 2);
              }
            }

            const batonReady = Boolean(npc.policeWarned) && (npc.policeWarnTimer ?? 0) >= 2.4;
            syncEquip(batonReady ? 'baton' : 'holstered');

            const stopDist = batonReady ? 1.85 : 3.4;
            if (pDist > stopDist) {
              if (pDist > 26) {
                computeRoadPursuitTarget(pos.x, pos.z, playerPos.x, playerPos.z, colliders, _navOut);
              } else {
                _navOut.x = playerPos.x;
                _navOut.z = playerPos.z;
              }
              const mx = _navOut.x - pos.x;
              const mz = _navOut.z - pos.z;
              const mLen = Math.max(0.1, Math.hypot(mx, mz));
              const spd = batonReady ? tier.officerSpeed : 3.65;
              slideAgainstColliders(pos.x, pos.z, pos.x + (mx / mLen) * spd * dt, pos.z + (mz / mLen) * spd * dt, 0.38, colliders, _slideOut);
              pos.x = _slideOut.x;
              pos.z = _slideOut.z;
              pos.y = groundHeightAt ? groundHeightAt(pos.x, pos.z) : 0;
              npc.rig.group.rotation.y = Math.atan2(mx, mz);
              animateCharacterRig(npc.rig, spd, true, false, elapsed, dt);
            } else {
              npc.rig.group.rotation.y = Math.atan2(pdx, pdz);
              if (batonReady && !combatCtx?.playerDriving && npc.attackCooldown <= 0) {
                npc.attackCooldown = tier.officerCooldown;
                npc.punchAnimTimer = 0.3;
                combatCtx?.onPlayerHit(tier.officerDamage, npc.nameBn, true);
              }
              animateCharacterRig(
                npc.rig,
                0,
                true,
                false,
                elapsed,
                dt,
                npc.punchAnimTimer > 0 ? 1 - npc.punchAnimTimer / 0.3 : 0,
              );
            }
            continue;
          }

          // 2★–5★ Coordinated Pursuit & Arrest
          npc.complyTimer = 0;
          syncEquip(tier.equipment);

          // Flank offset so multiple officers surround instead of overlapping
          const flankAng = ((nIdx % 6) / 6) * Math.PI * 2;
          const flankRad = pDist > 6 ? 1.8 : 0.9;
          const goalX = playerPos.x + Math.cos(flankAng) * flankRad;
          const goalZ = playerPos.z + Math.sin(flankAng) * flankRad;

          const canArrestRange = combatCtx?.playerDriving ? (playerSpeed < 2.5 ? 3.55 : 0) : 2.55;
          if (canArrestRange > 0 && pDist <= canArrestRange) {
            closeArrestingOfficers++;
            const coordBoost = 1 + Math.max(0, closeArrestingOfficers - 1) * 0.35;
            npc.arrestProximityTimer += dt * coordBoost;
            const pct = Math.min(1, npc.arrestProximityTimer / tier.arrestDuration);
            if (pct > maxArrestProgress) maxArrestProgress = pct;
            if (npc.arrestProximityTimer >= tier.arrestDuration) {
              npc.arrestProximityTimer = 0;
              combatCtx?.onArrestAttemptReady(npc.nameBn);
              continue;
            }
          } else {
            npc.arrestProximityTimer = Math.max(0, npc.arrestProximityTimer - dt * 0.65);
          }

          const engageDist = combatCtx?.playerDriving ? 2.85 : 1.85;
          if (pDist > engageDist) {
            if (pDist > 26) {
              computeRoadPursuitTarget(pos.x, pos.z, goalX, goalZ, colliders, _navOut);
            } else {
              _navOut.x = goalX;
              _navOut.z = goalZ;
            }
            const mx = _navOut.x - pos.x;
            const mz = _navOut.z - pos.z;
            const mLen = Math.max(0.1, Math.hypot(mx, mz));
            slideAgainstColliders(
              pos.x,
              pos.z,
              pos.x + (mx / mLen) * tier.officerSpeed * dt,
              pos.z + (mz / mLen) * tier.officerSpeed * dt,
              0.38,
              colliders,
              _slideOut,
            );
            pos.x = _slideOut.x;
            pos.z = _slideOut.z;
            pos.y = groundHeightAt ? groundHeightAt(pos.x, pos.z) : 0;
            npc.rig.group.rotation.y = Math.atan2(mx, mz);
            if (pDistSq < 78 * 78) {
              animateCharacterRig(npc.rig, tier.officerSpeed, true, false, elapsed, dt);
            }
          } else {
            npc.rig.group.rotation.y = Math.atan2(pdx, pdz);
            if ((!combatCtx?.playerDriving || playerSpeed < 2.2) && npc.attackCooldown <= 0) {
              npc.attackCooldown = tier.officerCooldown;
              npc.punchAnimTimer = 0.28;
              combatCtx?.onPlayerHit(tier.officerDamage, npc.nameBn, true);
            }
            animateCharacterRig(
              npc.rig,
              0,
              true,
              false,
              elapsed,
              dt,
              npc.punchAnimTimer > 0 ? 1 - npc.punchAnimTimer / 0.28 : 0,
            );
          }
          continue;
        }

        // Hostile Bodybuilder / Rival Gang Member Combat AI (friendly Green NEVER enter here)
        if (npc.hostileTimer > 0 && !playerDead && !isFriendlyToPlayer(npc)) {
          if (!(npc.isPooledGang && npc.poolTag === 'turf')) {
            npc.hostileTimer -= dt;
          }
          npc.rig.group.visible = pDistSq <= cullDistSq;
          const pDist = Math.max(0.05, Math.sqrt(pDistSq));
          if (pDist > 38 && !(npc.isPooledGang && npc.poolTag === 'turf')) {
            npc.hostileTimer = 0;
          } else {
            const nx = pdx / pDist;
            const nz = pdz / pDist;
            npc.rig.group.rotation.y = Math.atan2(nx, nz);
            if (pDist > 1.75) {
              const chaseSpd = npc.personality === 'bodybuilder' ? 4.35 : 4.55;
              const nextX = THREE.MathUtils.clamp(pos.x + nx * chaseSpd * dt, WORLD_BOUNDS.minX + 5, WORLD_BOUNDS.maxX - 5);
              const nextZ = THREE.MathUtils.clamp(pos.z + nz * chaseSpd * dt, WORLD_BOUNDS.minZ + 5, WORLD_BOUNDS.maxZ - 5);
              slideAgainstColliders(pos.x, pos.z, nextX, nextZ, 0.42, colliders, _slideOut);
              pos.set(_slideOut.x, groundHeightAt ? groundHeightAt(_slideOut.x, _slideOut.z) : 0, _slideOut.z);
              animateCharacterRig(npc.rig, chaseSpd, true, false, elapsed, dt);
            } else {
              if (npc.attackCooldown <= 0) {
                npc.attackCooldown = npc.personality === 'bodybuilder' ? 1.15 : 1.05;
                npc.punchAnimTimer = 0.28;
                const dmg = npc.personality === 'bodybuilder' ? 14 : npc.isGangLeader ? 13 : 9;
                combatCtx?.onPlayerHit(dmg, npc.nameBn, false);
              }
              animateCharacterRig(
                npc.rig,
                0,
                true,
                false,
                elapsed,
                dt,
                npc.punchAnimTimer > 0 ? 1 - npc.punchAnimTimer / 0.28 : 0,
              );
            }
            continue;
          }
        }

        if (npc.fleeTimer > 0 && !npc.isStatic) {
          npc.rig.group.visible = pDistSq <= cullDistSq;
          npc.fleeTimer -= dt;
          const fx = pos.x - playerPos.x;
          const fz = pos.z - playerPos.z;
          const fLen = Math.max(0.1, Math.hypot(fx, fz));
          const fleeSpeed = 4.9;
          pos.x = THREE.MathUtils.clamp(pos.x + (fx / fLen) * fleeSpeed * dt, WORLD_BOUNDS.minX + 4, WORLD_BOUNDS.maxX - 4);
          pos.z = THREE.MathUtils.clamp(pos.z + (fz / fLen) * fleeSpeed * dt, WORLD_BOUNDS.minZ + 4, WORLD_BOUNDS.maxZ - 4);
          npc.rig.group.rotation.y = Math.atan2(fx, fz);
          if (pDistSq < 54 * 54) {
            animateCharacterRig(npc.rig, fleeSpeed, true, false, elapsed, dt);
          }
          continue;
        }

        if (pDistSq > npcCullDistSq) {
          npc.rig.group.visible = false;
          if (npc.isStatic || (nIdx & 1) !== frameParity) continue;
        } else if (!npc.rig.group.visible) {
          npc.rig.group.visible = true;
        }

        if (npc.waveTimer && npc.waveTimer > 0) {
          npc.waveTimer = Math.max(0, npc.waveTimer - dt);
        }

        if (npc.isStatic) {
          if (pDistSq < 34 * 34) {
            let staticPose: 'none' | 'phone' | 'browse_phone' | 'talking' | 'drink' | 'sweep' | 'wave' = 'none';
            if ((npc.waveTimer ?? 0) > 0) {
              staticPose = 'wave';
            } else if (npc.civilianActivity === 'tea_sip') {
              staticPose = Math.sin(elapsed * 0.45 + nIdx) > -0.1 ? 'drink' : 'talking';
            } else if (npc.civilianActivity === 'sweep') {
              staticPose = isRainingNow ? 'none' : 'sweep';
            } else if (npc.civilianActivity === 'phone') {
              staticPose = 'browse_phone';
            } else if (npc.civilianActivity === 'chat') {
              staticPose = 'talking';
            } else if (npc.role === 'shopkeeper' && pDistSq < 7.5 * 7.5) {
              staticPose = 'talking';
              npc.rig.group.rotation.y = Math.atan2(pdx, pdz);
            }
            if (npc.lifePropMesh) {
              npc.lifePropMesh.visible = staticPose !== 'wave' && !(npc.civilianActivity === 'sweep' && isRainingNow);
            }
            animateCharacterRig(npc.rig, 0, true, npc.isSitting, elapsed, dt, 0, false, 0, staticPose);
          }
          continue;
        }

        // Far NPCs (> 62m) advance position on alternating frames & skip limb trigonometry
        const farNpc = pDistSq > 62 * 62;
        if (farNpc && (nIdx & 1) !== frameParity) {
          continue;
        }
        const stepDt = farNpc ? dt * 2 : dt;

        // Smooth umbrella pop-open & wind sway during rain / heavy rain / storm (skip sway past 60m)
        if (npc.umbrellaGroup) {
          const wantOpen = isRainingNow && rainIntensityNow > 0.14 && npc.fleeTimer <= 0 && npc.hostileTimer <= 0;
          const curOpen = npc.umbrellaOpenFactor ?? 0;
          const nextOpen = THREE.MathUtils.lerp(curOpen, wantOpen ? 1 : 0, Math.min(1, stepDt * 5.2));
          npc.umbrellaOpenFactor = nextOpen;
          if (nextOpen > 0.03) {
            npc.umbrellaGroup.visible = true;
            npc.umbrellaGroup.scale.setScalar(nextOpen);
            if (!farNpc) {
              const gust = windStrengthNow * (0.06 + Math.sin(elapsed * 3.1 + nIdx * 1.7) * 0.045);
              npc.umbrellaGroup.rotation.z = gust * 1.4;
              npc.umbrellaGroup.rotation.x = gust * 0.65;
            }
          } else {
            npc.umbrellaGroup.visible = false;
          }
        }

        // Non-umbrella walking civilians seek nearby building eaves/shelter when it rains
        if (
          npc.personality === 'civilian' &&
          !npc.hasUmbrella &&
          !npc.isNeighborhoodLocal &&
          !npc.gangId
        ) {
          if (isRainingNow && rainIntensityNow > 0.2) {
            if (!npc.shelterActive) {
              if (findNearestShelterSpot(pos.x, pos.z, _shelterTmp)) {
                npc.shelterActive = true;
                npc.shelterTargetX = _shelterTmp.x;
                npc.shelterTargetZ = _shelterTmp.z;
                npc.shelterYaw = _shelterTmp.yaw;
              }
            }
            if (npc.shelterActive && npc.shelterTargetX !== undefined && npc.shelterTargetZ !== undefined) {
              const sdx = npc.shelterTargetX - pos.x;
              const sdz = npc.shelterTargetZ - pos.z;
              const sDistSq = sdx * sdx + sdz * sdz;
              if (sDistSq > 0.72 * 0.72) {
                const sDist = Math.sqrt(sDistSq);
                const hurrySpeed = npc.speed * (windStrengthNow > 0.6 ? 1.55 : 1.38);
                pos.x += (sdx / sDist) * hurrySpeed * stepDt;
                pos.z += (sdz / sDist) * hurrySpeed * stepDt;
                npc.rig.group.rotation.y = Math.atan2(sdx, sdz);
                if (pDistSq < 68 * 68) {
                  animateCharacterRig(npc.rig, hurrySpeed, true, false, elapsed, stepDt);
                }
              } else {
                if (npc.shelterYaw !== undefined) npc.rig.group.rotation.y = npc.shelterYaw;
                if (pDistSq < 62 * 62) {
                  animateCharacterRig(npc.rig, 0, true, false, elapsed, stepDt);
                }
              }
              continue;
            }
          } else if (npc.shelterActive) {
            npc.shelterActive = false;
            npc.shelterTargetX = undefined;
            npc.shelterTargetZ = undefined;
            npc.shelterYaw = undefined;
          }
        }

        const wp = npc.waypoints[npc.wpIndex];
        const dx = wp.x - pos.x;
        const dz = wp.z - pos.z;
        const distSq = dx * dx + dz * dz;

        if (distSq < 0.4225) {
          npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
          if (npc.civilianActivity === 'shop') {
            npc.pauseTimer = 3.6 + Math.random() * 4.0;
          } else if (npc.civilianActivity === 'cross') {
            const nextCrossWp = npc.waypoints[npc.wpIndex];
            npc.pauseYaw = Math.atan2(nextCrossWp.x - pos.x, nextCrossWp.z - pos.z);
            npc.pauseTimer = 1.4 + Math.random() * 2.0;
          }
        }

        // Rate-limited ambient recognition: locals greet KAIRO, civilians react to time/weather, rivals react
        if (
          globalAmbientCooldown <= 0 &&
          (npc.greetCooldown ?? 0) <= 0 &&
          !playerDead &&
          !combatCtx?.playerDriving &&
          !combatCtx?.turfChallengeActive &&
          combatCtx?.onAmbientDialogue
        ) {
          if (npc.isNeighborhoodLocal && pDistSq < 5.4 * 5.4) {
            const lines = npc.interactable.dialogueLines;
            if (lines && lines.length > 0 && Math.random() < 0.65) {
              const pick = lines[Math.floor(Math.random() * lines.length)];
              combatCtx.onAmbientDialogue(npc.nameBn, pick.bn, pick.en);
            } else {
              const ctxLine = pickContextualGreeting(npc.role, dayPeriod, weatherNow);
              combatCtx.onAmbientDialogue(npc.nameBn, ctxLine.bn, ctxLine.en);
            }
            npc.waveTimer = 2.0;
            npc.greetCooldown = 50;
            globalAmbientCooldown = 22;
          } else if (!npc.gangId && npc.personality === 'civilian' && pDistSq < 4.4 * 4.4 && Math.random() < 0.35) {
            const ctxLine = pickContextualGreeting(npc.role, dayPeriod, weatherNow);
            combatCtx.onAmbientDialogue(npc.nameBn, ctxLine.bn, ctxLine.en);
            npc.waveTimer = 1.8;
            npc.greetCooldown = 58;
            globalAmbientCooldown = 25;
          } else if ((npc.gangId === 'red' || npc.gangId === 'yellow') && pDistSq < 7.6 * 7.6) {
            const gInfo = GANG_FACTION_MAP[npc.gangId];
            combatCtx.onAmbientDialogue(
              npc.nameBn,
              combatCtx.rivalryUnlocked
                ? `এই ${PLAYER_NAME}! ${gInfo.nameBn}-এর এলাকায় সাহস করে ঢুকে পড়লি?`
                : `ওহ, সদর মোড়ের ${PLAYER_NAME}! আমাদের এলাকায় ঝামেলা করিস না।`,
              combatCtx.rivalryUnlocked
                ? `Hey ${PLAYER_NAME}! Bold of you to step onto ${gInfo.nameEn} turf.`
                : `Oh, ${PLAYER_NAME} from Sadar Mor. Keep moving through ${gInfo.nameEn} turf.`,
            );
            npc.greetCooldown = 60;
            globalAmbientCooldown = 24;
          }
        }

        if ((npc.chatTimer ?? 0) > 0 && pDistSq < 55 * 55) {
          if (npc.chatPartnerYaw !== undefined) {
            npc.rig.group.rotation.y = npc.chatPartnerYaw;
          }
          animateCharacterRig(npc.rig, 0, true, false, elapsed, stepDt, 0, false, 0, 'talking');
          continue;
        }

        // Shopping pauses (browsing storefronts), bus waits & cautious curb waits before crossing roads
        if ((npc.pauseTimer ?? 0) > 0 && pDistSq < 62 * 62) {
          if (npc.pauseYaw !== undefined) {
            npc.rig.group.rotation.y = npc.pauseYaw;
          }
          // Crossing pedestrians wait an extra moment at the curb if a vehicle is rushing right past
          if (npc.civilianActivity === 'cross' && npc.pauseTimer! < 0.25 && pDistSq < 54 * 54) {
            for (let vi = 0; vi < vehicles.length; vi++) {
              const veh = vehicles[vi];
              if (!veh.model.group.visible || veh.currentSpeed < 2.2) continue;
              const vdx = pos.x - veh.model.group.position.x;
              const vdz = pos.z - veh.model.group.position.z;
              if (vdx * vdx + vdz * vdz < 7.5 * 7.5) {
                npc.pauseTimer = 0.65;
                break;
              }
            }
          }
          const pausePose =
            npc.civilianActivity === 'wait_bus' && npc.lifePropMesh?.visible
              ? 'browse_phone'
              : npc.civilianActivity === 'shop'
                ? 'none'
                : 'none';
          animateCharacterRig(npc.rig, 0, true, false, elapsed, stepDt, 0, false, 0, pausePose);
          continue;
        }

        // Occasional natural socializing chatter between nearby civilians or same-faction gang members
        if (
          (npc.gangId || (npc.personality === 'civilian' && npc.civilianActivity !== 'cross')) &&
          pDistSq < 40 * 40 &&
          (nIdx & 1) === frameParity &&
          Math.random() < (npc.civilianActivity === 'chat' ? 0.015 : 0.004)
        ) {
          for (let oi = nIdx + 1; oi < npcs.length; oi++) {
            const other = npcs[oi];
            if (other.hp <= 0 || other.retreatedByTakeover || other.hostileTimer > 0 || other.fleeTimer > 0) continue;
            if (other.isPooledCivilian && !other.civilianActive) continue;
            if (other.isPooledGang && !other.gangActive) continue;
            if ((other.chatTimer ?? 0) > 0 || (other.pauseTimer ?? 0) > 0) continue;
            if (npc.gangId) {
              if (other.gangId !== npc.gangId || other.recruitedToPlayerGang) continue;
            } else {
              if (other.personality !== 'civilian' || other.isStatic || other.civilianActivity === 'cross') continue;
            }
            const cdx = other.rig.group.position.x - pos.x;
            const cdz = other.rig.group.position.z - pos.z;
            if (cdx * cdx + cdz * cdz < 2.8 * 2.8) {
              const dur = 3.2 + Math.random() * 2.8;
              npc.chatTimer = dur;
              other.chatTimer = dur;
              npc.chatPartnerYaw = Math.atan2(cdx, cdz);
              other.chatPartnerYaw = Math.atan2(-cdx, -cdz);
              break;
            }
          }
        }

        if (pDistSq < 4.84) {
          npc.rig.group.rotation.y = Math.atan2(pdx, pdz);
          const nearPose = (npc.waveTimer ?? 0) > 0 ? 'wave' : npc.personality === 'civilian' && npc.lifePropMesh?.visible ? 'browse_phone' : 'none';
          animateCharacterRig(npc.rig, 0, true, false, elapsed, stepDt, 0, false, 0, nearPose);
        } else {
          const dist = Math.max(0.01, Math.sqrt(distSq));
          let nx = dx / dist;
          let nz = dz / dist;

          // Vehicle yield check so pedestrians avoid stepping directly into oncoming traffic
          let yieldToVehicle = false;
          if (pDistSq < 60 * 60 && npc.personality === 'civilian') {
            for (let vi = 0; vi < vehicles.length; vi++) {
              const veh = vehicles[vi];
              if (!veh.model.group.visible || veh.currentSpeed < 1.8) continue;
              const vdx = veh.model.group.position.x - pos.x;
              const vdz = veh.model.group.position.z - pos.z;
              const vDistSq = vdx * vdx + vdz * vdz;
              if (vDistSq < 4.6 * 4.6 && vdx * nx + vdz * nz > 0.35) {
                yieldToVehicle = true;
                break;
              }
            }
          }

          if (yieldToVehicle) {
            if (pDistSq < 64 * 64) {
              animateCharacterRig(npc.rig, 0, true, false, elapsed, stepDt);
            }
          } else {
            // Lightweight pedestrian separation steering so crowds avoid overlapping
            if (pDistSq < 56 * 56 && (nIdx & 1) === frameParity) {
              let sepX = 0;
              let sepZ = 0;
              for (let oi = 0; oi < npcs.length; oi++) {
                if (oi === nIdx) continue;
                const other = npcs[oi];
                if (!other.rig.group.visible || other.hp <= 0) continue;
                const odx = pos.x - other.rig.group.position.x;
                const odz = pos.z - other.rig.group.position.z;
                const odSq = odx * odx + odz * odz;
                if (odSq > 0.01 && odSq < 1.05 * 1.05) {
                  const inv = 1 / Math.sqrt(odSq);
                  sepX += odx * inv * 0.35;
                  sepZ += odz * inv * 0.35;
                }
              }
              if (sepX !== 0 || sepZ !== 0) {
                nx += sepX;
                nz += sepZ;
                const nLen = Math.max(0.01, Math.hypot(nx, nz));
                nx /= nLen;
                nz /= nLen;
              }
            }

            const walkSpeed = isRainingNow ? npc.speed * 1.18 : npc.speed;
            const prevX = pos.x;
            const prevZ = pos.z;
            const rawX = prevX + nx * walkSpeed * stepDt;
            const rawZ = prevZ + nz * walkSpeed * stepDt;
            if (pDistSq < 70 * 70 && colliders.length > 0) {
              slideAgainstColliders(prevX, prevZ, rawX, rawZ, 0.36, colliders, _npcSlideTmp);
              pos.x = _npcSlideTmp.x;
              pos.z = _npcSlideTmp.z;
            } else {
              pos.x = rawX;
              pos.z = rawZ;
            }
            npc.rig.group.rotation.y = Math.atan2(nx, nz);
            if (pDistSq < 68 * 68) {
              const movePose =
                npc.civilianActivity === 'phone' && npc.lifePropMesh?.visible
                  ? 'browse_phone'
                  : 'none';
              animateCharacterRig(npc.rig, walkSpeed, true, false, elapsed, stepDt, 0, false, 0, movePose);
            }
          }
        }
      }

      combatCtx?.onPoliceProgressUpdate?.(maxArrestProgress, maxComplyProgress);
    },

    getVehicleAvoidancePush(px: number, pz: number, ignoreVehicleId?: string | null) {
      let pushX = 0;
      let pushZ = 0;
      let hit = false;
      for (const v of vehicles) {
        if (!v.model.group.visible) continue;
        if (ignoreVehicleId && v.id === ignoreVehicleId) continue;
        const vx = v.model.group.position.x;
        const vz = v.model.group.position.z;
        const dx = px - vx;
        const dz = pz - vz;
        const minRad = Math.max(v.model.width * 0.55, 1.0) + 0.45;
        const distSq = dx * dx + dz * dz;
        if (distSq < minRad * minRad && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const overlap = minRad - dist;
          pushX += (dx / dist) * overlap;
          pushZ += (dz / dist) * overlap;
          hit = true;
        }
      }
      return { pushX, pushZ, hit };
    },

    setVisible(visible: boolean) {
      actorGroup.visible = visible;
    },

    dispose() {
      roadblocks.dispose();
      umbrellaShaftGeo.dispose();
      umbrellaCanopyGeo.dispose();
      umbrellaShaftMat.dispose();
      for (const m of umbrellaCanopyMats) m.dispose();
      phoneBodyGeo.dispose();
      phoneScreenGeo.dispose();
      phoneBodyMat.dispose();
      phoneScreenMat.dispose();
      teaCupGeo.dispose();
      teaCupMat.dispose();
      broomHandleGeo.dispose();
      broomHeadGeo.dispose();
      broomHandleMat.dispose();
      broomHeadMat.dispose();
      scene.remove(actorGroup);
    },
  };
}
