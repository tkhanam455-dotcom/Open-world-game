import * as THREE from 'three';

export type { MoneyHudState, SavedWalletState } from './moneySystem';
import type { MoneyHudState, SavedWalletState } from './moneySystem';

export const PLAYER_NAME = 'KAIRO';

export type GameScreen = 'title' | 'playing' | 'paused';
export type TimeOfDayPreset = 'auto' | 'morning' | 'afternoon' | 'evening' | 'night';
export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'heavy_rain' | 'fog' | 'storm';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export interface WeatherHudState {
  current: WeatherType;
  labelBn: string;
  labelEn: string;
  tempC: number;
  humidityPct: number;
  windKmh: number;
  rainChancePct: number;
  wetnessPct: number;
  isRaining: boolean;
  hasLightning: boolean;
  autoCycle: boolean;
  nextChangeSec: number;
}

export interface GraphicsSettings {
  quality: GraphicsQuality;
  shadows: boolean;
  rainDensity: number; // 0.3 to 1.0
  viewDistance: number; // 110 to 240
  renderScale: number; // 0.65 to 1.0
  mobileControlsMode: 'auto' | 'always' | 'off';
}

export type ActivityCategoryId =
  | 'street_food'
  | 'sports'
  | 'shopping'
  | 'fishing'
  | 'driving'
  | 'racing'
  | 'delivery'
  | 'taxi'
  | 'photography'
  | 'exploration'
  | 'parking';

export type WardrobeSlot = 'outfit' | 'hat' | 'eyewear' | 'backpack';

export type OutfitStyleId =
  | 'street_green'
  | 'white_panjabi'
  | 'royal_blue_panjabi'
  | 'crimson_jersey'
  | 'emerald_jersey'
  | 'denim_jacket';

export type HatStyleId = 'none' | 'cricket_cap' | 'white_topi' | 'racing_helmet';
export type EyewearStyleId = 'none' | 'aviator_shades';
export type BackpackStyleId = 'none' | 'courier_bag' | 'sports_pack';

export interface PlayerWardrobe {
  outfit: OutfitStyleId;
  hat: HatStyleId;
  eyewear: EyewearStyleId;
  backpack: BackpackStyleId;
}

export type ShopItemKind = 'consumable' | 'clothing' | 'accessory' | 'vehicle_part';

export interface ShopItem {
  id: string;
  nameBn: string;
  nameEn: string;
  price: number;
  healthGain?: number;
  energyGain: number;
  hungerGain: number;
  description: string;
  itemKind?: ShopItemKind;
  wardrobeSlot?: WardrobeSlot;
  equipValue?: string;
  vehicleBoost?: 'fuel' | 'repair' | 'turbo';
}

export interface InventoryItem {
  id: string;
  nameBn: string;
  nameEn: string;
  itemKind: ShopItemKind;
  quantity: number;
  wardrobeSlot?: WardrobeSlot;
  equipValue?: string;
  healthGain?: number;
  energyGain?: number;
  hungerGain?: number;
}

export type StreetFoodItemId = 'fuchka' | 'jilapi' | 'cha';

export interface StreetFoodItem {
  id: StreetFoodItemId;
  nameBn: string;
  nameEn: string;
  taglineBn: string;
  taglineEn: string;
  price: number;
  healthGain: number;
  energyGain: number;
  hungerGain: number;
  xpGain: number;
  durationSec: number;
  kind: 'eat' | 'drink';
  vendorServeLineBn: string;
  vendorServeLineEn: string;
  enjoyLineBn: string;
  enjoyLineEn: string;
}

export interface StreetFoodHudState {
  open: boolean;
  vendorId: string;
  vendorNameBn: string;
  vendorNameEn: string;
  locationBn: string;
  locationEn: string;
  greetingBn: string;
  greetingEn: string;
  items: StreetFoodItem[];
  sampledIds: StreetFoodItemId[];
  comboCompleted: boolean;
  eatingItem: StreetFoodItem | null;
  eatingProgress: number;
  lastFeedback: {
    itemNameBn: string;
    itemNameEn: string;
    healthAdded: number;
    energyAdded: number;
    hungerAdded: number;
    xpAdded: number;
    enjoyLineBn: string;
    enjoyLineEn: string;
    comboUnlocked?: boolean;
  } | null;
}

export interface InteractableTarget {
  id: string;
  type:
    | 'shop'
    | 'weapon_shop'
    | 'street_food'
    | 'bench'
    | 'npc'
    | 'landmark'
    | 'activity'
    | 'service'
    | 'turf_challenge'
    | 'safe_house'
    | 'personal_garage'
    | 'aircraft'
    | 'door'
    | 'interior_exit'
    | 'interior_object';
  labelBn: string;
  labelEn: string;
  promptText: string;
  position: THREE.Vector3;
  radius: number;
  seatRotationY?: number;
  seatOffsetY?: number;
  shopItems?: ShopItem[];
  shopTitleBn?: string;
  shopTitleEn?: string;
  vendorId?: string;
  npcRole?: string;
  dialogueLines?: { bn: string; en: string }[];
  landmarkId?: string;
  activityId?: string;
  serviceKind?: 'refuel' | 'repair';
  territoryId?: string;
  aircraftId?: string;
  interiorId?: string;
  interiorObjectKind?:
    | 'bed'
    | 'wardrobe'
    | 'tv'
    | 'fridge'
    | 'stove'
    | 'sink'
    | 'mirror'
    | 'computer'
    | 'blackboard'
    | 'counter'
    | 'table'
    | 'rack';
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface WalkableRamp {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  yStart: number;
  yEnd: number;
  axis: 'x' | 'z';
}

export interface NeighborhoodZone {
  id: string;
  nameBn: string;
  nameEn: string;
  centerX: number;
  centerZ: number;
  radius: number;
  ambience: 'bazaar' | 'highway' | 'mosque' | 'park' | 'village' | 'residential';
}

export interface LandmarkMarker {
  id: string;
  nameBn: string;
  nameEn: string;
  x: number;
  z: number;
  category:
    | 'tea'
    | 'street_food'
    | 'shop'
    | 'weapon_shop'
    | 'police'
    | 'mosque'
    | 'school'
    | 'park'
    | 'bus'
    | 'village'
    | 'garage'
    | 'sports'
    | 'fishing'
    | 'racing'
    | 'hospital'
    | 'fuel'
    | 'market'
    | 'restaurant'
    | 'safe_house'
    | 'bridge'
    | 'airport'
    | 'parking';
}

export interface MapBuildingFootprint {
  x: number;
  z: number;
  w: number;
  d: number;
}

export type VehicleKind =
  | 'rickshaw'
  | 'mishuk'
  | 'cng'
  | 'bus'
  | 'motorcycle'
  | 'car'
  | 'van'
  | 'bicycle'
  | 'truck';

export type VehicleVariantName =
  | 'allion'
  | 'premio'
  | 'premio_2016'
  | 'corolla_axio_2018'
  | 'chr'
  | 'honda_civic'
  | 'r15'
  | 'yamaha_r15_v4'
  | 'fzs'
  | 'cb_hornet_160r'
  | 'classic_honda'
  | 'commuter_bike'
  | 'mishuk'
  | 'cng'
  | 'rickshaw'
  | 'bus'
  | 'van'
  | 'truck'
  | 'bicycle';

export type VehicleWheelStyle = 'stock' | 'sport5' | 'luxury10' | 'deepdish' | 'wire';
export type VehicleHeadlightStyle = 'halogen' | 'hid' | 'xenon' | 'amber';
export type VehicleAccessoryStyle = 'none' | 'spoiler' | 'roofrack' | 'visors' | 'crashguard';
export type VehicleInteriorColor = 'charcoal' | 'tan' | 'cognac' | 'crimson';
export type VehicleCategory = 'car' | 'motorcycle' | 'utility';

export interface VehicleCustomization {
  paintColor: string;
  wheelStyle: VehicleWheelStyle;
  headlightStyle: VehicleHeadlightStyle;
  plateText: string;
  accessory: VehicleAccessoryStyle;
  interiorColor: VehicleInteriorColor;
}

export interface VehicleCatalogEntry {
  variantName: VehicleVariantName;
  kind: VehicleKind;
  category: VehicleCategory;
  nameBn: string;
  nameEn: string;
  subtitle: string;
  yearRange: string;
  defaultColor: string;
  swatches: { name: string; hex: string }[];
  specs: {
    topSpeedKmh: number;
    acceleration: number; // 1-100 scale
    handling: number; // 1-100 scale
    seats: number;
  };
  unlockCost: number;
  starterUnlocked: boolean;
  supportedAccessories: VehicleAccessoryStyle[];
  supportsInterior: boolean;
  defaultPlate: string;
}

export type NpcRole =
  | 'student'
  | 'shopkeeper'
  | 'rickshaw_puller'
  | 'office_worker'
  | 'vendor'
  | 'citizen'
  | 'police'
  | 'bodybuilder'
  | 'gang_member';

export type NpcPersonality = 'civilian' | 'bodybuilder' | 'gang_member' | 'police';

export type WeaponId =
  | 'fists'
  | 'bamboo_lathi'
  | 'cricket_bat'
  | 'shock_baton'
  | 'foam_blaster'
  | 'pataka_launcher'
  | 'protective_vest'
  | 'pulse_sidearm'
  | 'chrono_smg'
  | 'nova_scatter'
  | 'cobalt_carbine'
  | 'aero_marksman'
  | 'zenith_launcher';

export type CityGangId = 'green' | 'red' | 'yellow';
export type GangSymbolId = 'leaf_shield' | 'tiger_claw' | 'thunder_wing';

export interface WeaponVisualFeatures {
  finish: string;
  material: string;
  accent: string;
  silhouette: string;
}

export interface WeaponCatalogItem {
  id: WeaponId;
  nameBn: string;
  nameEn: string;
  category: 'melee' | 'ranged' | 'launcher' | 'armor';
  shopGroup?: 'sidearm' | 'pulse' | 'heavy' | 'classic' | 'gear';
  price: number;
  ammoPrice?: number;
  ammoBundle?: number;
  maxAmmo?: number;
  damage: number;
  range: number;
  cooldown: number;
  wantedWeight: number;
  armorBonus?: number;
  isRanged?: boolean;
  isBlastLauncher?: boolean;
  accentHex?: string;
  visual?: WeaponVisualFeatures;
  shortTagBn: string;
  descriptionBn: string;
  descriptionEn: string;
}

export interface CityGangInfo {
  id: CityGangId;
  nameBn: string;
  nameEn: string;
  colorHex: string;
  accentHex: string;
  colorNum: number;
  emblem: string;
  symbolId: GangSymbolId;
  leaderNameBn: string;
  leaderNameEn: string;
  turfNameBn: string;
  hideoutNameBn: string;
  hideoutNameEn: string;
  turfX: number;
  turfZ: number;
  turfRadius: number;
  vehicleVariant: VehicleVariantName;
  vehiclePlate: string;
  taglineBn: string;
  isPlayerFaction?: boolean;
  reputation: number;
  controlledCount?: number;
}

export interface GangMemberRecord {
  id: string;
  nameBn: string;
  personalityLabelBn: string;
  power: number;
  joinedAt: string;
}

export interface PlayerGangState {
  created: boolean;
  name: string;
  emblem: string;
  colorHex: string;
  reputation: number;
  rankLabelBn: string;
  maxMembers: number;
  cosmeticTier: number;
  members: GangMemberRecord[];
}

export type PoliceResponseTier =
  | 'clear'
  | 'minor_warning'
  | 'medium_pursuit'
  | 'coordinated_roadblock'
  | 'major_response'
  | 'city_lockdown';

export interface PoliceRadarBlip {
  kind: 'officer' | 'car' | 'roadblock';
  x: number;
  z: number;
  yaw?: number;
}

export interface WantedHudState {
  stars: number;
  heat: number;
  tier: PoliceResponseTier;
  tierLabelBn: string;
  evading: boolean;
  evadeProgress: number; // 0..1 when out of police sight
  reasonBn: string | null;
  warningsGiven: number;
  arrestProgress: number; // 0..1 while being caught/arrested
  complyProgress: number; // 0..1 while standing calm at 1 star
  activeCars: number;
  activeOfficers: number;
  activeRoadblocks: number;
  blips: PoliceRadarBlip[];
}

export interface TargetNpcHudInfo {
  id: string;
  nameBn: string;
  roleLabelBn: string;
  hp: number;
  maxHp: number;
  personality: NpcPersonality;
  gangColorHex?: string;
}

export interface DeathScreenState {
  active: boolean;
  phase: 'fade' | 'headline' | 'respawning';
  fadeOpacity: number;
}

export type PoliceOutcomeKind = 'warning' | 'citation' | 'detained' | 'arrested';

export interface ArrestNoticeState {
  active: boolean;
  outcome: PoliceOutcomeKind;
  stars: number;
  fineTaka: number;
  reasonBn: string;
  noteBn: string;
}

export interface NearbyRecruitNpcInfo {
  id: string;
  nameBn: string;
  personalityBn: string;
  recruitCost: number;
  canRecruit: boolean;
  isFriendlyGreen?: boolean;
  reasonBn?: string;
}

export interface GangTerritoryHudInfo {
  id: string;
  nameBn: string;
  nameEn: string;
  initialOwner: CityGangId;
  owner: CityGangId;
  x: number;
  z: number;
  markerX: number;
  markerZ: number;
  radius: number;
  isHideout: boolean;
  rewardTaka: number;
  rewardRep: number;
  contested: boolean;
}

export interface GangStoryMissionHud {
  id: string;
  index: number; // 1..5
  titleBn: string;
  titleEn: string;
  objectiveBn: string;
  objectiveEn: string;
  targetX: number;
  targetZ: number;
  rewardTaka: number;
  completed: boolean;
  active: boolean;
}

export interface ActiveTurfEventHud {
  territoryId: string;
  territoryNameBn: string;
  territoryNameEn: string;
  defenderFaction: CityGangId;
  wave: number;
  totalWaves: number;
  remainingRivals: number;
  leavingZoneSec: number; // >0 if warning countdown active
}

export interface GangRadarBlip {
  kind: 'ally' | 'green_npc' | 'rival';
  faction: CityGangId;
  x: number;
  z: number;
}

export interface GangSystemHudState {
  rivalryUnlocked: boolean;
  completedStoryCount: number;
  totalStoryCount: number;
  activeStoryMission: GangStoryMissionHud | null;
  storyMissions: GangStoryMissionHud[];
  territories: GangTerritoryHudInfo[];
  counts: Record<CityGangId, number>;
  currentTerritoryId: string | null;
  currentTerritoryNameBn: string | null;
  currentTerritoryNameEn: string | null;
  currentTerritoryOwner: CityGangId | null;
  activeTurfEvent: ActiveTurfEventHud | null;
  blips: GangRadarBlip[];
}

export interface SavedGangSystemState {
  territoryOwners: Record<string, CityGangId>;
  completedStoryIds: string[];
  rivalryUnlocked?: boolean;
}

export interface NearbyVehicleInfo {
  id: string;
  kind: VehicleKind;
  variantName: VehicleVariantName;
  labelBn: string;
  labelEn: string;
  distance: number;
}

export interface WaypointTarget {
  x: number;
  z: number;
  labelBn: string;
  labelEn: string;
}

export type FootballMode = 'practice' | '1v1' | '3v3' | '5v5' | '7v7';
export type FishingPhase = 'idle' | 'casting' | 'waiting' | 'bite' | 'reeling' | 'caught';
export type PhotoFilterId = 'natural' | 'cinema' | 'vintage' | 'mono' | 'vivid' | 'night_boost';

export interface FishSpecies {
  id: string;
  nameBn: string;
  nameEn: string;
  rarity: 'common' | 'uncommon' | 'rare';
  valueTaka: number;
  colorHex: number;
  sizeScale: number;
}

export interface CaughtFishRecord {
  speciesId: string;
  nameBn: string;
  nameEn: string;
  rarity: 'common' | 'uncommon' | 'rare';
  weightKg: number;
  valueTaka: number;
  count: number;
}

export interface SavedPhotoEntry {
  id: string;
  titleBn: string;
  titleEn: string;
  filter: PhotoFilterId;
  challengeId?: string;
  takenAt: string;
  dataUrl: string;
}

export interface ActivityCatalogItem {
  id: string;
  category: ActivityCategoryId;
  titleBn: string;
  titleEn: string;
  shortDesc: string;
  locationBn: string;
  locationEn: string;
  x: number;
  z: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  rewardTaka: number;
  rewardXp: number;
  repeatable: boolean;
  vehicleRequired?: 'any_car_bike' | 'car' | 'motorcycle' | 'taxi_eligible' | 'foot';
  metaBadge?: string;
}

export interface ActiveActivityHudState {
  id: string;
  category: ActivityCategoryId;
  titleBn: string;
  titleEn: string;
  statusLine: string;
  timerSec?: number;
  targetX?: number;
  targetZ?: number;
  football?: {
    fieldNameBn: string;
    mode: FootballMode;
    playerScore: number;
    opponentScore: number;
    hasBallPossession: boolean;
    shotPower: number;
    matchEnded: boolean;
  };
  fishing?: {
    spotNameBn: string;
    phase: FishingPhase;
    biteUrgency: number;
    reelProgress: number;
    lastCatch: {
      nameBn: string;
      nameEn: string;
      rarity: 'common' | 'uncommon' | 'rare';
      weightKg: number;
      valueTaka: number;
    } | null;
  };
  racing?: {
    trackNameBn: string;
    countdown: number;
    lap: number;
    totalLaps: number;
    checkpoint: number;
    totalCheckpoints: number;
    position: number;
    totalRacers: number;
    finished: boolean;
    finishRank?: number;
  };
  delivery?: {
    stage: 'pickup' | 'dropoff';
    itemNameBn: string;
    pickupNameBn: string;
    dropoffNameBn: string;
    tier: number;
  };
  taxi?: {
    stage: 'searching' | 'waiting_pickup' | 'boarding' | 'in_trip' | 'exiting';
    tier: 'short' | 'medium' | 'long';
    passengerNameBn: string;
    pickupNameBn: string;
    dropoffNameBn: string;
    pickupX: number;
    pickupZ: number;
    dropoffX: number;
    dropoffZ: number;
    distanceM: number;
    fareTaka: number;
    bonusTaka: number;
  };
  parking?: {
    zoneNameBn: string;
    style: 'parallel' | 'reverse' | 'precision';
    alignmentPct: number;
    hits: number;
    completed: boolean;
  };
  photography?: {
    filter: PhotoFilterId;
    fov: number;
    dofBlur: number;
    nearestSubjectBn: string | null;
    nearestChallengeId: string | null;
    inFrame: boolean;
  };
}

export interface DrivingVehicleHudInfo {
  id: string;
  kind: VehicleKind;
  variantName?: VehicleVariantName;
  labelBn: string;
  labelEn: string;
  speedKmh: number;
  fuel: number;
  condition: number;
  engineOn: boolean;
  headlightsOn: boolean;
  indicator: 'none' | 'left' | 'right';
  cameraMode: 'chase' | 'cockpit';
  isTaxiActive: boolean;
}

export type StoryMissionPhase =
  | 'idle'
  | 'intro'
  | 'go_tea_stall'
  | 'meet_friend'
  | 'tea_dialogue'
  | 'follow_guide'
  | 'rival_dialogue'
  | 'choice'
  | 'negotiate'
  | 'confront_combat'
  | 'rivals_retreat'
  | 'return_hideout'
  | 'outro_dialogue'
  | 'completed';

export type StoryMissionResolution = 'peaceful' | 'confrontation' | null;

export interface StoryMissionDialogueLine {
  speaker: string;
  role: 'green' | 'player' | 'red';
  bn: string;
  en: string;
  index: number;
  total: number;
}

export interface StoryMissionChoiceOption {
  id: string;
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
  tone: 'emerald' | 'amber' | 'neutral';
}

export interface StoryMissionChoiceState {
  speaker?: string;
  speakerRole?: 'green' | 'player' | 'red';
  promptBn: string;
  promptEn: string;
  feedbackBn?: string | null;
  feedbackEn?: string | null;
  options: StoryMissionChoiceOption[];
}

export interface StoryMissionBlip {
  x: number;
  z: number;
  kind: 'guide' | 'rival' | 'objective';
  colorHex: string;
}

export interface StoryMissionHudState {
  id: string;
  titleEn: string;
  titleBn: string;
  phase: StoryMissionPhase;
  active: boolean;
  completed: boolean;
  showStartMarker: boolean;
  startX: number;
  startZ: number;
  step: number;
  totalSteps: number;
  objectiveBn: string;
  objectiveEn: string;
  hintBn: string | null;
  hintEn: string | null;
  distanceMeters: number | null;
  objectiveTarget: { x: number; z: number; colorHex: string; labelBn: string } | null;
  rivalsRemaining: number;
  rivalsTotal: number;
  blips: StoryMissionBlip[];
  inputLocked: boolean;
  cinematicActive: boolean;
  introProgress: number;
  dialogue: StoryMissionDialogueLine | null;
  choice: StoryMissionChoiceState | null;
  resolution: StoryMissionResolution;
  elapsedSec: number;
  rewardTaka: number;
  rewardXp: number;
  rewardRep: number;
  isReplay: boolean;
}

export type MissingBusPhase =
  | 'idle'
  | 'intro_cutscene'
  | 'talk_helper'
  | 'go_tea_stall'
  | 'clue_tea_inspect'
  | 'go_store'
  | 'clue_store_inspect'
  | 'go_garage'
  | 'go_keyring'
  | 'clue_keyring_cutscene'
  | 'find_bus'
  | 'reveal_cutscene'
  | 'repair_bus'
  | 'drive_return'
  | 'ending_cutscene'
  | 'completed';

export interface MissingBusSubtitle {
  speaker: string;
  role: 'rafi' | 'player' | 'jalal' | 'rahima' | 'npc' | 'clue';
  bn: string;
  en: string;
}

export interface MissingBusHudState {
  id: string;
  titleEn: string;
  titleBn: string;
  phase: MissingBusPhase;
  active: boolean;
  completed: boolean;
  showStartMarker: boolean;
  startX: number;
  startZ: number;
  step: number;
  totalSteps: number;
  cluesFound: number;
  cluesTotal: number;
  repairStep: number;
  repairTotal: number;
  nearRepairBus: boolean;
  repairLabelBn: string | null;
  objectiveBn: string;
  objectiveEn: string;
  distanceMeters: number | null;
  objectiveTarget: { x: number; z: number; colorHex: string; labelBn: string } | null;
  inputLocked: boolean;
  cinematicActive: boolean;
  cutsceneProgress: number;
  cutsceneLabel: string | null;
  subtitle: MissingBusSubtitle | null;
  dialogue: {
    speaker: string;
    role: 'rafi' | 'player' | 'jalal' | 'rahima' | 'npc';
    bn: string;
    en: string;
    index: number;
    total: number;
  } | null;
  missionBusVehicleId: string | null;
  elapsedSec: number;
  rewardTaka: number;
  rewardXp: number;
  rewardRep: number;
  isReplay: boolean;
}

export type LastSignalPhase =
  | 'idle'
  | 'incoming_call_1'
  | 'call_1_active'
  | 'go_meeting'
  | 'meeting_cutscene'
  | 'go_laptop'
  | 'inspect_usb'
  | 'go_betrayal'
  | 'betrayal_cutscene'
  | 'pursuit_drive'
  | 'explore_warehouse'
  | 'clue_inspect'
  | 'incoming_call_2'
  | 'call_2_active'
  | 'ending_cutscene'
  | 'completed';

export type LastSignalEvidenceId = 'usb_photo' | 'usb_video' | 'usb_plate' | 'usb_route';
export type LastSignalWarehouseClueId = 'crates' | 'vehicle' | 'city_photos' | 'kairo_photo';
export type LastSignalSpeakerRole = 'rahim' | 'tariq' | 'player' | 'unknown' | 'clue';

export interface LastSignalSubtitle {
  speaker: string;
  role: LastSignalSpeakerRole;
  bn: string;
  en: string;
}

export interface LastSignalCallState {
  kind: 'rahim_intro' | 'unknown_final';
  state: 'ringing' | 'connected';
  callerNameBn: string;
  callerNameEn: string;
  numberLabel: string;
  line: LastSignalSubtitle | null;
  lineIndex: number;
  lineTotal: number;
  durationSec: number;
}

export interface LastSignalCluePopup {
  id: LastSignalWarehouseClueId;
  titleBn: string;
  titleEn: string;
  imageUrl: string;
  bodyBn: string;
  bodyEn: string;
  index: number;
  total: number;
}

export interface LastSignalHudState {
  id: string;
  titleEn: string;
  titleBn: string;
  phase: LastSignalPhase;
  active: boolean;
  completed: boolean;
  showStartMarker: boolean;
  startX: number;
  startZ: number;
  step: number;
  totalSteps: number;
  objectiveBn: string;
  objectiveEn: string;
  distanceMeters: number | null;
  objectiveTarget: { x: number; z: number; colorHex: string; labelBn: string } | null;
  pursuitActive: boolean;
  pursuitTargetPos: { x: number; z: number } | null;
  pursuitDistanceMeters: number | null;
  pursuitSignalLost: boolean;
  lastKnownPos: { x: number; z: number } | null;
  inputLocked: boolean;
  cinematicActive: boolean;
  cutsceneProgress: number;
  cutsceneLabel: string | null;
  subtitle: LastSignalSubtitle | null;
  call: LastSignalCallState | null;
  laptopOpen: boolean;
  inspectedEvidence: LastSignalEvidenceId[];
  nearLaptop: boolean;
  warehouseCluesFound: LastSignalWarehouseClueId[];
  warehouseCluesTotal: number;
  nearClue: { id: LastSignalWarehouseClueId; labelBn: string; labelEn: string } | null;
  cluePopup: LastSignalCluePopup | null;
  elapsedSec: number;
  rewardTaka: number;
  rewardXp: number;
  rewardRep: number;
  isReplay: boolean;
}

export interface HudSnapshot {
  x: number;
  z: number;
  yaw: number;
  camYaw: number;
  zoneNameBn: string;
  zoneNameEn: string;
  timeOfDayNormalized: number;
  timeLabelBn: string;
  timeLabelEn: string;
  weather: WeatherType;
  weatherInfo: WeatherHudState;
  taka: number;
  energy: number;
  hunger: number;
  xp: number;
  level: number;
  xpToNext: number;
  isSitting: boolean;
  isSprinting: boolean;
  drivingVehicle: DrivingVehicleHudInfo | null;
  nearbyVehicle: NearbyVehicleInfo | null;
  nearbyInteractable: InteractableTarget | null;
  activeDialogue: { speaker: string; bn: string; en: string } | null;
  activeShop: {
    titleBn: string;
    titleEn: string;
    items: ShopItem[];
  } | null;
  discoveredLandmarks: string[];
  discoveredZones: string[];
  collectiblesFound: string[];
  completedActivities: string[];
  achievementIds: string[];
  inventory: InventoryItem[];
  wardrobe: PlayerWardrobe;
  fishCollection: CaughtFishRecord[];
  photosCount: number;
  activeActivity: ActiveActivityHudState | null;
  photoModeActive: boolean;
  waypoint: WaypointTarget | null;
  toastMessage: string | null;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  isBlocking: boolean;
  wanted: WantedHudState;
  equippedWeaponId: WeaponId;
  ownedWeaponIds: WeaponId[];
  weaponAmmo: Record<string, number>;
  targetNpc: TargetNpcHudInfo | null;
  playerGang: PlayerGangState;
  cityGangs: CityGangInfo[];
  gangSystem: GangSystemHudState;
  deathScreen: DeathScreenState;
  arrestNotice: ArrestNoticeState | null;
  nearbyRecruitNpc: NearbyRecruitNpcInfo | null;
  weaponShopOpen: boolean;
  streetFood: StreetFoodHudState | null;
  storyMission: StoryMissionHudState;
  missingBus: MissingBusHudState;
  lastSignal: LastSignalHudState;
  interior: InteriorHudState | null;
  money: MoneyHudState;
  personalGarage: PersonalGarageHudState;
  wardrobeOpenTrigger: number;
  flight: FlightHudState | null;
}

export interface FlightHudState {
  active: boolean;
  aircraftId: string;
  callsign: string;
  modelName: string;
  engineType: 'single' | 'twin';
  airspeedKts: number;
  altitudeM: number;
  headingDeg: number;
  throttlePct: number;
  gearDown: boolean;
  grounded: boolean;
  cameraView: 'third' | 'cockpit';
  pitchDeg: number;
  rollDeg: number;
  inAirportZone: boolean;
  announcement: { bn: string; en: string } | null;
}

export type InteriorKind =
  | 'house'
  | 'tea_stall'
  | 'grocery'
  | 'restaurant'
  | 'clothing'
  | 'office'
  | 'school';

export interface InteriorHudState {
  active: boolean;
  id: string;
  kind: InteriorKind;
  nameBn: string;
  nameEn: string;
  subtitleBn: string;
  transitionOpacity: number;
  transitionLabelBn: string;
}

export interface SavedGameState {
  version: number;
  x: number;
  z: number;
  yaw: number;
  taka: number;
  energy: number;
  hunger: number;
  xp?: number;
  level?: number;
  health?: number;
  armor?: number;
  ownedWeaponIds?: WeaponId[];
  equippedWeaponId?: WeaponId;
  weaponAmmo?: Record<string, number>;
  playerGang?: PlayerGangState;
  cityGangRep?: Partial<Record<CityGangId, number>>;
  gangSystem?: SavedGangSystemState;
  firstMoveCompleted?: boolean;
  missingBusCompleted?: boolean;
  lastSignalCompleted?: boolean;
  timeOfDayNormalized: number;
  weather: WeatherType;
  weatherAutoCycle?: boolean;
  discoveredLandmarks: string[];
  discoveredZones?: string[];
  collectiblesFound?: string[];
  completedActivities?: string[];
  achievementIds?: string[];
  inventory?: InventoryItem[];
  wardrobe?: PlayerWardrobe;
  fishCollection?: CaughtFishRecord[];
  sampledStreetFoods?: StreetFoodItemId[];
  unlockedVehicles?: VehicleVariantName[];
  wallet?: SavedWalletState;
  personalGarage?: SavedPersonalGarageState;
  savedAt: string;
}

export interface PersonalGarageSlotVehicle {
  variantName: VehicleVariantName;
  kind: VehicleKind;
  custom: VehicleCustomization;
  labelBn: string;
  labelEn: string;
  storedAt: number;
}

export interface PersonalGarageBayHud {
  index: 0 | 1;
  label: string;
  vehicle: PersonalGarageSlotVehicle | null;
  isOutOnRoad: boolean;
}

export interface PersonalGarageHudState {
  open: boolean;
  bays: PersonalGarageBayHud[];
  activeVehicleVariant: VehicleVariantName | null;
  storedCount: number;
}

export interface SavedPersonalGarageState {
  version: 1;
  bays: [PersonalGarageSlotVehicle | null, PersonalGarageSlotVehicle | null];
}

export type SpawnAreaId = 'city_center' | 'west_para' | 'green_village' | 'pondside';
export type StarterRideOption = 'foot' | VehicleVariantName;

export interface StartGameOptions {
  spawnArea?: SpawnAreaId;
  timePreset?: TimeOfDayPreset;
  weather?: WeatherType;
  starterRide?: StarterRideOption;
  starterCustomization?: VehicleCustomization;
}
