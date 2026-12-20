import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { DhakaAudioEngine } from './audio';
import { OpenWorldActivityManager } from './activities/activityManager';
import { createWorldActivityProps, WorldActivityProps } from './activities/worldActivityProps';
import {
  AdaptivePerformanceController,
  detectHardwareGraphicsProfile,
  getMaxPixelRatioForQuality,
  getNightLightBudget,
  getShadowMapSizeForQuality,
  getShadowUpdateStride,
  isBloomEnabledForQuality,
} from './graphicsProfile';
import { createMaterialLibrary, MaterialLibrary } from './materials';
import { RegionalAirportSystem, FlightInputState } from './airportSystem';
import { PersonalGarageManager } from './personalGarage';
import {
  animateCharacterRig,
  applyPlayerGangAccent,
  applyPlayerWardrobe,
  applyPlayerWeaponVisual,
  CharacterRig,
  createCharacterModel,
  setPlayerPhoneHeld,
} from './models';
import {
  CITY_GANGS_DEFAULT,
  computeGangRankLabel,
  DEFAULT_PLAYER_GANG,
  HOSPITAL_RESPAWN_POS,
  POLICE_RESPAWN_POS,
  WEAPON_CATALOG,
  WEAPON_MAP,
} from './crimeData';
import {
  CrimeKind,
  CrimeTracker,
  getArrestFineForStars,
  getWantedTierInfo,
  POLICE_DISPATCH_LINES,
  POLICE_WARN_LINES,
} from './policeSystem';
import { createTrafficAndNpcs, TrafficAndNpcSystem } from './trafficAndNpcs';
import { StreetFoodVendorController } from './streetFoodVendors';
import { FirstMoveMissionController } from './storyMission';
import { MissingBusMissionController } from './missingBusMission';
import { LastSignalMissionController } from './lastSignalMission';
import { bengaliVoice } from './bengaliVoice';
import { MoneyTransactionCategory, MoneyWallet, formatCash } from './moneySystem';
import { GangRivalryController, GangWorldVisuals } from './gangSystem';
import { InteriorSystem } from './interiorSystem';
import {
  ArrestNoticeState,
  CaughtFishRecord,
  CityGangId,
  FootballMode,
  GameScreen,
  GraphicsSettings,
  LastSignalEvidenceId,
  HudSnapshot,
  InteractableTarget,
  InventoryItem,
  LandmarkMarker,
  MapBuildingFootprint,
  NeighborhoodZone,
  NpcPersonality,
  PhotoFilterId,
  PLAYER_NAME,
  PlayerGangState,
  PlayerWardrobe,
  SavedGameState,
  SavedPhotoEntry,
  ShopItem,
  SpawnAreaId,
  StartGameOptions,
  StreetFoodItemId,
  TimeOfDayPreset,
  VehicleCustomization,
  VehicleKind,
  VehicleVariantName,
  WardrobeSlot,
  WaypointTarget,
  WeaponId,
  WeatherType,
} from './types';
import {
  getUnlockedVehicles,
  getVehicleCustomization,
  unlockVehicleInStorage,
} from './vehicleCatalog';
import { buildBangladeshWorld, WorldData } from './worldBuilder';
import { WORLD_BOUNDS } from './worldMapData';
import {
  buildWeatherHudState,
  getWeatherDurationSec,
  isRainWeather,
  pickNextWeather,
  WEATHER_PRESETS,
} from './weatherSystem';
import { getDayPeriod, pickContextualGreeting } from './npcLifeSystem';
import {
  AUTO_SLOT_ID,
  computeProgressPct,
  deleteSaveSlotById,
  formatGameClock24,
  readAllSaveSlots,
  SaveSlotRecord,
  upsertSaveSlot,
} from './saveSlots';

const SAVE_STORAGE_KEY = 'bangladeshi_city_save_v1';

const VEHICLE_MAX_SPEED: Record<VehicleKind, number> = {
  car: 21.5,
  motorcycle: 23.0,
  cng: 16.5,
  mishuk: 15.8,
  van: 15.5,
  bus: 14.5,
  truck: 13.5,
  rickshaw: 8.8,
  bicycle: 9.5,
};

const _skyColor = new THREE.Color();
const _skyZenith = new THREE.Color();
const _groundHemi = new THREE.Color();
const _sunColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _whiteColor = new THREE.Color(0xffffff);
const _nightBounceColor = new THREE.Color(0xffb866);
const _sunDir = new THREE.Vector3(0.5, 0.7, 0.4).normalize();
const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camRayDir = new THREE.Vector3();

export class DhakaSimulatorEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private mats: MaterialLibrary;
  private world: WorldData;
  private actors: TrafficAndNpcSystem;
  private audio: DhakaAudioEngine;
  private playerRig: CharacterRig;
  private activityProps: WorldActivityProps;
  private activityManager: OpenWorldActivityManager;
  private streetFood: StreetFoodVendorController;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private skyDome: THREE.Mesh;
  private skyUniforms: {
    topColor: { value: THREE.Color };
    bottomColor: { value: THREE.Color };
    sunDir: { value: THREE.Vector3 };
    sunColor: { value: THREE.Color };
    uTime: { value: number };
    uCloudCover: { value: number };
    uCloudDarkness: { value: number };
    uCloudSpeed: { value: number };
    uNight: { value: number };
    uLightning: { value: number };
    uUltraSky: { value: number };
  };

  // Outdoor Dynamic Sky IBL + Selective Adaptive HDR Post-Processing
  private pmremGenerator: THREE.PMREMGenerator;
  private envScene: THREE.Scene;
  private envSkyMat: THREE.ShaderMaterial;
  private envGroundMat: THREE.MeshBasicMaterial;
  private envSunOrb!: THREE.Mesh;
  private envSunMat!: THREE.MeshBasicMaterial;
  private envCityBandMat!: THREE.MeshBasicMaterial;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private lastEnvTime = -10;
  private lastEnvWeather: WeatherType = 'clear';
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private smaaPass: SMAAPass | null = null;
  private ultraGradePass: ShaderPass | null = null;
  private ultraCubeRt: THREE.WebGLCubeRenderTarget | null = null;
  private ultraCubeCam: THREE.CubeCamera | null = null;
  private ultraPmremRt: THREE.WebGLRenderTarget | null = null;
  private ultraBounceLight: THREE.PointLight | null = null;
  private ultraEnvFrameCounter = 0;
  private lastUltraEnvX = 1e9;
  private lastUltraEnvZ = 1e9;
  private postProcessingActive = false;
  private appliedPixelRatio = 1;

  private rainWetness = 0;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private rainCount = 950;
  private windParticles: THREE.Points;
  private windPositions: Float32Array;
  private windCount = 36;
  private lightningBoltLine: THREE.Line;
  private lightningBoltPositions: Float32Array;
  private lightningTimer = 10;
  private lightningFlash = 0;
  private lightningBoltTimer = 0;
  private curCloudDarkness = 0;
  private curCloudSpeed = 0.008;
  private curRainIntensity = 0;
  private curWindStrength = 0.12;
  private curSunDim = 1.0;
  private curHemiMult = 1.0;
  private curExposureMult = 1.0;
  private curPuddleOpacity = 0;
  private curFogNearFactor = 0.56;
  private curFogFarFactor = 1.32;
  private weatherCloudPhase = 0;
  private weatherAutoCycle = true;
  private interiorSystem!: InteriorSystem;
  private savedOutdoorFog: THREE.Fog | THREE.FogExp2 | null = null;

  // Impact spark pool for GTA punch feedback
  private punchBurst: THREE.Points;
  private punchBurstTimer = 0;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private screen: GameScreen = 'title';
  private elapsed = 0;

  private playerPos = new THREE.Vector3(10, 0, 14);
  private playerYaw = Math.PI * 0.8;
  private velY = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private isSitting = false;
  private footstepTimer = 0;

  // Combat, Hijack & Driving state
  private punchTimer = 0;
  private kickTimer = 0;
  private pendingHijackId: string | null = null;
  private pendingHijackTimer = 0;
  private hitstopTimer = 0;
  private camShake = 0;
  private drivingVehicleId: string | null = null;
  private drivingSpeed = 0;
  private playElapsed = 0;
  private vehicleCameraMode: 'chase' | 'cockpit' = 'chase';
  private vehicleRuntimeMap = new Map<
    string,
    { fuel: number; condition: number; engineOn: boolean; headlightsOn: boolean; indicator: 'none' | 'left' | 'right' }
  >();

  private camYaw = 0.25;
  private camPitch = 0.27;
  private camDist = 5.2;

  private heldKeys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private mobileSprint = false;
  private playerMoveSpeed = 0;
  private isPlayerSprinting = false;
  private sprintExhausted = false;
  private camOrbitVelX = 0;
  private camOrbitVelY = 0;

  // Start in rich golden late-afternoon sunlight for dramatic natural shadows & warm atmosphere
  private timeOfDay = 0.64;
  private timePreset: TimeOfDayPreset = 'auto';
  private weather: WeatherType = 'clear';
  private weatherTimer = 80;
  private moneyWallet = new MoneyWallet();
  private taka = this.moneyWallet.getBalance();
  private energy = 95;
  private hunger = 88;
  private xp = 0;
  private level = 1;
  private discoveredLandmarks = new Set<string>();
  private discoveredZones = new Set<string>();
  private collectiblesFound = new Set<string>();
  private completedActivities = new Set<string>();
  private achievementIds = new Set<string>();
  private wardrobe: PlayerWardrobe = {
    outfit: 'street_green',
    hat: 'none',
    eyewear: 'none',
    backpack: 'none',
  };
  private inventory: InventoryItem[] = [];
  private fishCollection: CaughtFishRecord[] = [];
  private unlockedVehicles = new Set<VehicleVariantName>(getUnlockedVehicles());
  private activeDialogue: { speaker: string; bn: string; en: string } | null = null;
  private dialogueTimer = 0;
  private activeShop: { titleBn: string; titleEn: string; items: ShopItem[] } | null = null;
  private waypoint: WaypointTarget | null = null;
  private waypointBeacon: THREE.Group;
  private waypointDiamond: THREE.Mesh;
  private waypointRing: THREE.Mesh;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private hudEmitTimer = 0;
  private streamTimer = 0;

  private graphics: GraphicsSettings;
  private adaptivePerf = new AdaptivePerformanceController();
  private shadowStride = 1;
  private shadowFrameCounter = 0;
  private nightLightPool: { light: THREE.PointLight; distSq: number }[] = [];
  private lastLightSortX = 1e9;
  private lastLightSortZ = 1e9;
  private lightSortTimer = 0;
  private puddlesHidden = true;
  private landmarkCheckTimer = 0;
  private resizeObserver: ResizeObserver | null = null;
  private externalRenderPaused = false;

  // GTA Combat, Weapons, Gang, Wanted, Arrest & Death/Hospital Respawn State
  private health = 100;
  private maxHealth = 100;
  private armor = 0;
  private maxArmor = 75;
  private isBlocking = false;
  private ownedWeaponIds = new Set<WeaponId>(this.loadPersistedWeapons());
  private equippedWeaponId: WeaponId = 'fists';
  private weaponAmmo: Record<string, number> = {
    foam_blaster: 0,
    pataka_launcher: 0,
    pulse_sidearm: 0,
    chrono_smg: 0,
    nova_scatter: 0,
    cobalt_carbine: 0,
    aero_marksman: 0,
    zenith_launcher: 0,
  };

  private loadPersistedWeapons(): WeaponId[] {
    try {
      const raw = localStorage.getItem('streetverse_owned_weapons_v1');
      if (!raw) return ['fists'];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return ['fists'];
      const set = new Set<WeaponId>(['fists']);
      for (const id of parsed) {
        if (typeof id === 'string' && id in WEAPON_MAP) {
          set.add(id as WeaponId);
        }
      }
      return Array.from(set);
    } catch {
      return ['fists'];
    }
  }

  private savePersistedWeapons(): void {
    try {
      localStorage.setItem(
        'streetverse_owned_weapons_v1',
        JSON.stringify(Array.from(this.ownedWeaponIds)),
      );
    } catch {
      // Ignore quota errors
    }
  }
  private crimeTracker = new CrimeTracker();
  private wantedHeat = 0;
  private wantedStars = 0;
  private wantedEvading = false;
  private wantedEvadeTimer = 0;
  private wantedReasonBn: string | null = null;
  private policeArrestProgress = 0;
  private policeComplyProgress = 0;
  private lastAttackAt = -999;
  private lastCruiserRamAt = -999;
  private lastWarnAt = -999;
  private playerPrevX = 0;
  private playerPrevZ = 0;
  private gangVisuals!: GangWorldVisuals;
  private gangRivalry!: GangRivalryController;
  private storyMission!: FirstMoveMissionController;
  private missingBus!: MissingBusMissionController;
  private lastSignal!: LastSignalMissionController;
  private savedTimeBeforeM3: number | null = null;
  private playerGang: PlayerGangState = { ...DEFAULT_PLAYER_GANG, members: [] };
  private cityGangRep: Record<CityGangId, number> = {
    green: 0,
    red: 0,
    yellow: 0,
  };
  private deathActive = false;
  private deathTimer = 0;
  private deathSoundPlayed = false;
  private deathRespawned = false;
  private arrestNotice: ArrestNoticeState | null = null;
  private arrestTimer = 0;
  private weaponShopOpen = false;
  private personalGarage = new PersonalGarageManager();
  private personalGarageOpen = false;
  private airportSystem = new RegionalAirportSystem();
  private flightTouchInput: Partial<FlightInputState> = {};
  private wardrobeOpenTrigger = 0;
  private phoneOpen = false;
  private cameraSensitivity = 1.0;
  private autoSaveEnabled = true;
  private autoSaveTimer = 90;
  private projectilePool: {
    mesh: THREE.Mesh;
    active: boolean;
    velX: number;
    velY: number;
    velZ: number;
    life: number;
    damage: number;
    isBlast: boolean;
  }[] = [];
  private blastRingMesh: THREE.Mesh;
  private blastRingTimer = 0;

  private onHudUpdate: (hud: HudSnapshot) => void;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    const profile = detectHardwareGraphicsProfile();
    this.graphics = profile.settings;
    this.isSoftwareGl = profile.summary.isSoftwareGl;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.computePixelRatio(this.graphics));
    this.renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.graphics.shadows && this.graphics.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7cc4ee);
    const fogNear = Math.round(this.graphics.viewDistance * 0.55);
    const fogFar = this.graphics.viewDistance + 100;
    this.scene.fog = new THREE.Fog(0x8ecae8, fogNear, fogFar);

    this.camera = new THREE.PerspectiveCamera(
      54,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.35,
      Math.max(680, this.graphics.viewDistance + 360),
    );

    // Physical Atmospheric Sky Dome + Sun Halo + Procedural Drifting FBM Clouds + Night Stars
    this.skyUniforms = {
      topColor: { value: new THREE.Color(0x1f66b8) },
      bottomColor: { value: new THREE.Color(0xb6dcf0) },
      sunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      sunColor: { value: new THREE.Color(0xfff1d2) },
      uTime: { value: 0 },
      uCloudCover: { value: 0.24 },
      uCloudDarkness: { value: 0.0 },
      uCloudSpeed: { value: 0.008 },
      uNight: { value: 0.0 },
      uLightning: { value: 0.0 },
      uUltraSky: { value: 0.0 },
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform float uTime;
        uniform float uCloudCover;
        uniform float uCloudDarkness;
        uniform float uCloudSpeed;
        uniform float uNight;
        uniform float uLightning;
        uniform float uUltraSky;
        varying vec3 vLocalPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float sum = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 4; i++) {
            sum += amp * valueNoise(p);
            p = p * 2.04 + vec2(17.1, 9.7);
            amp *= 0.5;
          }
          return sum;
        }

        void main() {
          // Rayleigh + Mie atmospheric gradient with crisp horizon aerial glow
          vec3 dir = normalize(vLocalPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 horizonMix = mix(bottomColor * 1.12, bottomColor, smoothstep(0.0, 0.16, h));
          vec3 sky = mix(horizonMix, topColor, pow(max(h, 1e-4), 0.48));

          // Golden-hour warm horizon band concentrated along solar azimuth
          vec3 sunDirN = normalize(sunDir);
          float sunAz = max(dot(normalize(vec3(dir.x, 0.0, dir.z) + vec3(1e-5)), normalize(vec3(sunDirN.x, 0.0, sunDirN.z) + vec3(1e-5))), 1e-4);
          float lowSun = 1.0 - smoothstep(0.08, 0.58, sunDirN.y);
          float horizonBand = exp(-abs(dir.y) * 6.5) * (1.0 - uCloudDarkness * 0.72) * (1.0 - uNight * 0.7);
          sky += sunColor * horizonBand * (0.28 + 0.52 * pow(sunAz, 2.5)) * (0.4 + 0.8 * lowSun);

          // Mie solar scattering & crisp solar disc + soft corona (dimmed by heavy cloud cover)
          float cloudFadeSun = clamp(1.0 - uCloudCover * 0.90, 0.08, 1.0);
          float sunDot = max(dot(dir, sunDirN), 1e-4);
          float halo = (pow(sunDot, 6.0) * 0.28 + pow(sunDot, 42.0) * 0.52) * (1.0 - uNight * 0.88) * cloudFadeSun;
          float core = smoothstep(0.9984, 0.9996, sunDot) * 2.8 * (1.0 - uNight) * cloudFadeSun;
          sky += sunColor * (halo + core);

          // Soft moon disc on clear nights
          if (uNight > 0.12 && dir.y > 0.06) {
            vec3 moonDir = normalize(vec3(-sunDirN.x, max(0.28, -sunDirN.y + 0.55), -sunDirN.z));
            float moonDot = max(dot(dir, moonDir), 1e-4);
            float moonHalo = pow(moonDot, 18.0) * 0.12 * uNight * cloudFadeSun;
            float moonCore = smoothstep(0.9988, 0.9995, moonDot) * 1.15 * uNight * cloudFadeSun;
            sky += vec3(0.76, 0.84, 1.0) * (moonHalo + moonCore);
          }

          // Dual-layer procedural drifting volumetric-look tropical clouds with silver-lining scattering
          if (dir.y > 0.025) {
            vec2 cloudUvA = dir.xz / (dir.y + 0.17) * 1.38 + vec2(uCloudSpeed * 1.0, uCloudSpeed * 0.45);
            vec2 cloudUvB = dir.xz / (dir.y + 0.26) * 2.65 - vec2(uCloudSpeed * 0.62, uCloudSpeed * 0.28);
            float nA = fbm(cloudUvA);
            float nB = fbm(cloudUvB);
            float n = nA * 0.72 + nB * 0.28;
            float density = smoothstep(1.0 - uCloudCover - 0.15, 1.0 - uCloudCover + 0.26, n);
            float horizonFade = smoothstep(0.025, 0.21, dir.y);
            // Soft underside self-shadowing + warm golden sunlit rims
            float rimLight = smoothstep(0.1, 0.75, 1.0 - nB) * (0.4 + 0.6 * pow(sunDot, 2.0));
            float silverLining = pow(sunDot, 5.0) * (1.0 - density * 0.55) * (1.0 - uNight * 0.85) * (1.0 - uCloudDarkness * 0.65);
            vec3 brightTop = mix(bottomColor * 0.92, vec3(1.0, 0.98, 0.95), 1.0 - uNight * 0.76);
            vec3 brightUnder = mix(bottomColor * 0.68, sunColor * 0.82, lowSun * 0.65 * (1.0 - uNight));
            vec3 dayCloud = mix(brightUnder, brightTop, clamp(nB * 0.85 + rimLight * 0.35, 0.0, 1.0));
            vec3 stormCloud = mix(vec3(0.14, 0.17, 0.22), vec3(0.06, 0.08, 0.12), uNight);
            vec3 cloudCol = mix(dayCloud, stormCloud, clamp(uCloudDarkness, 0.0, 1.0));
            cloudCol += sunColor * silverLining * (0.34 + 0.32 * lowSun);
            cloudCol += vec3(0.68, 0.78, 0.96) * uLightning * 0.9 * density;
            sky = mix(sky, cloudCol, density * horizonFade * (0.78 + uCloudDarkness * 0.18));
          }

          // Sky-wide subtle lightning illumination flash
          if (uLightning > 0.01) {
            sky += vec3(0.65, 0.78, 1.0) * uLightning * (0.28 + 0.25 * h);
          }

          // Subtle night stars & faint atmospheric Milky Way glow on clear nights
          if (uNight > 0.15 && uCloudCover < 0.6 && dir.y > 0.12) {
            float clearStarMask = 1.0 - smoothstep(0.32, 0.58, uCloudCover);
            float mwBand = exp(-pow(dir.x * 0.7 + dir.z * 0.5, 2.0) * 8.0) * smoothstep(0.15, 0.65, dir.y);
            sky += vec3(0.10, 0.13, 0.22) * mwBand * uNight * clearStarMask * 0.55;
            vec2 starCell = floor(dir.xz / (dir.y + 0.35) * 105.0);
            float starVal = hash21(starCell);
            if (starVal > 0.9925) {
              sky += vec3(0.88, 0.92, 1.0) * uNight * clearStarMask * smoothstep(0.12, 0.45, dir.y) * (0.62 + 0.38 * sin(uTime * 2.4 + starVal * 42.0));
            }
          }

          if (uUltraSky > 0.5) {
            // Ultra-only atmospheric Mie forward scatter, richer twilight band & warm horizon bloom
            float uGold = exp(-abs(dir.y) * 4.2) * pow(sunAz, 3.0) * (1.0 - uCloudDarkness * 0.65) * (1.0 - uNight * 0.72);
            sky += sunColor * uGold * (0.22 + 0.42 * lowSun);
            float uCorona = pow(sunDot, 14.0) * 0.34 * (1.0 - uNight * 0.88) * cloudFadeSun;
            sky += sunColor * uCorona;
            float zenithDepth = smoothstep(0.18, 0.92, h) * (1.0 - uCloudDarkness * 0.6) * (1.0 - uNight * 0.5);
            sky *= mix(vec3(1.0), vec3(0.92, 0.96, 1.06), zenithDepth * 0.35);
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(1220, 32, 20), skyMat);
    this.scene.add(this.skyDome);

    // Rich Outdoor Gradient Sky + Sun Orb + City Horizon Glow PMREM Environment Probe
    // (gives cars, chrome, glass, mirrors, water & puddles realistic shifting outdoor reflections!)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envScene = new THREE.Scene();
    this.envSkyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(0x1f66b8) },
        uHorizon: { value: new THREE.Color(0xb6dcf0) },
        uSunColor: { value: new THREE.Color(0xffe9c2) },
        uSunDir: { value: new THREE.Vector3(0.45, 0.65, 0.35).normalize() },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(h, 0.55));
          float sunDot = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
          col += uSunColor * (pow(sunDot, 8.0) * 0.65 + pow(sunDot, 64.0) * 2.2);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
    });
    this.envGroundMat = new THREE.MeshBasicMaterial({ color: 0x3b362e, side: THREE.BackSide });
    this.envCityBandMat = new THREE.MeshBasicMaterial({ color: 0x6c655c, side: THREE.BackSide });
    const envSkySphere = new THREE.Mesh(
      new THREE.SphereGeometry(12, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      this.envSkyMat,
    );
    const envGroundSphere = new THREE.Mesh(
      new THREE.SphereGeometry(12, 18, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
      this.envGroundMat,
    );
    const envCityRing = new THREE.Mesh(
      new THREE.CylinderGeometry(11.6, 11.6, 2.4, 24, 1, true),
      this.envCityBandMat,
    );
    envCityRing.position.y = 0.6;
    this.envSunMat = new THREE.MeshBasicMaterial({ color: 0xfff3d8 });
    this.envSunOrb = new THREE.Mesh(new THREE.SphereGeometry(1.35, 10, 10), this.envSunMat);
    this.envSunOrb.position.set(5, 6, 3);
    this.envScene.add(envSkySphere, envGroundSphere, envCityRing, this.envSunOrb);
    this.refreshEnvironmentProbe(true);

    this.hemiLight = new THREE.HemisphereLight(0xaad0ef, 0x5c4b37, 0.88);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe9c2, 2.75);
    this.sunLight.position.set(45, 58, 32);
    this.sunLight.castShadow = !this.isSoftwareGl && this.graphics.shadows && this.graphics.quality !== 'low';
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.radius = 2.6;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 185;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.024;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0x8ec1ef, 0.56);
    this.fillLight.position.set(-40, 28, -30);
    this.scene.add(this.fillLight);

    // Ultra-only warm ground-bounce global illumination fill light (hidden in Modes 1-3)
    this.ultraBounceLight = new THREE.PointLight(0xffcf99, 0, 28, 2);
    this.ultraBounceLight.visible = false;
    this.scene.add(this.ultraBounceLight);

    this.mats = createMaterialLibrary(this.renderer, this.isSoftwareGl);
    this.audio = new DhakaAudioEngine();
    this.world = buildBangladeshWorld(this.scene, this.renderer, this.mats, this.isSoftwareGl);
    this.personalGarage.mountWorldGarage(
      this.scene,
      this.mats,
      this.world.colliders,
      this.world.interactables,
      (bg, border, text, bn, en, w, h) => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = Math.max(96, Math.round((512 * h) / w));
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.strokeStyle = border;
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
        ctx.fillStyle = text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${Math.round(c.height * 0.34)}px "Noto Sans Bengali", sans-serif`;
        ctx.fillText(bn, c.width / 2, c.height * 0.36);
        ctx.fillStyle = border;
        ctx.font = `800 ${Math.round(c.height * 0.25)}px "Inter", sans-serif`;
        ctx.fillText(en, c.width / 2, c.height * 0.72);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
        return new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), mat);
      },
      this.isSoftwareGl,
    );
    // Ensure vehicles stored inside personal garage are marked unlocked/owned
    for (const storedV of this.personalGarage.getStoredVariants()) {
      this.unlockedVehicles.add(storedV);
      unlockVehicleInStorage(storedV);
    }
    this.airportSystem.mount(
      this.scene,
      this.renderer,
      this.mats,
      this.audio,
      this.world.colliders,
      this.world.interactables,
      this.world.landmarks,
      this.world.zones,
      this.isSoftwareGl,
    );
    this.world.updateStreaming?.(this.playerPos.x, this.playerPos.z, this.graphics.viewDistance);
    this.actors = createTrafficAndNpcs(
      this.scene,
      this.mats,
      this.audio,
      this.world.colliders,
      this.world.groundHeightAt,
    );
    this.applyGraphicsSettings(this.graphics);

    this.playerRig = createCharacterModel(this.mats, { role: 'player', variant: 0 });
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
    applyPlayerWardrobe(this.playerRig, this.wardrobe);
    this.scene.add(this.playerRig.group);

    this.activityProps = createWorldActivityProps(this.scene, this.mats);
    this.activityManager = new OpenWorldActivityManager({
      scene: this.scene,
      audio: this.audio,
      props: this.activityProps,
      playerRig: this.playerRig,
      playerPos: this.playerPos,
      getPlayerYaw: () => this.playerYaw,
      setPlayerPos: (x, z, yaw) => {
        const y = this.getSurfaceHeightAt(x, z, 0);
        this.playerPos.set(x, y, z);
        if (yaw !== undefined) this.playerYaw = yaw;
        this.playerRig.group.position.copy(this.playerPos);
        this.playerRig.group.rotation.set(0, this.playerYaw, 0);
      },
      getDrivingInfo: () => {
        if (!this.drivingVehicleId) return null;
        const veh = this.actors.getVehicleById(this.drivingVehicleId);
        if (!veh) return null;
        return {
          vehicleId: veh.id,
          kind: veh.kind,
          speedKmh: Math.round(Math.abs(this.drivingSpeed) * 3.6),
          yaw: veh.model.group.rotation.y,
        };
      },
      forceExitVehicle: () => {
        if (this.drivingVehicleId) {
          this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
          this.drivingVehicleId = null;
          this.drivingSpeed = 0;
          this.detachPlayerToWorld();
        }
      },
      triggerDoorOpen: () => {
        if (this.drivingVehicleId) {
          const veh = this.actors.getVehicleById(this.drivingVehicleId);
          if (veh) veh.doorOpenTimer = 1.15;
        }
      },
      setWaypoint: (wp, silent) => this.setWaypointInternal(wp, silent),
      awardReward: (taka, xp, label) => this.awardTakaAndXp(taka, xp, label || 'Activity Reward', 'activity'),
      showToast: (msg) => this.showToast(msg),
      onUnlockAchievement: (id) => {
        if (!this.achievementIds.has(id)) {
          this.achievementIds.add(id);
          this.showToast(`নতুন অ্যাচিভমেন্ট আনলকড! · Achievement Unlocked`);
        }
      },
      onMarkCompleted: (activityId) => {
        this.completedActivities.add(activityId);
      },
      onCollectToken: (tokenId) => {
        this.collectiblesFound.add(tokenId);
        if (this.collectiblesFound.size >= 5) {
          this.achievementIds.add('collector_half');
        }
      },
      onCatchFish: (record) => {
        const existing = this.fishCollection.find((f) => f.speciesId === record.speciesId);
        if (existing) {
          existing.count += 1;
          existing.weightKg = Math.max(existing.weightKg, record.weightKg);
          existing.valueTaka = Math.max(existing.valueTaka, record.valueTaka);
        } else {
          this.fishCollection.push(record);
        }
        const totalCaught = this.fishCollection.reduce((acc, item) => acc + item.count, 0);
        if (totalCaught >= 5) {
          this.achievementIds.add('master_angler');
        }
      },
    });

    this.gangVisuals = new GangWorldVisuals(
      this.scene,
      this.world.colliders,
      (x, z) => this.world.groundHeightAt(x, z),
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.gangRivalry = new GangRivalryController({
      showToast: (msg) => this.showToast(msg),
      showDialogue: (speaker, bn, en, duration = 5.2) => {
        this.activeDialogue = { speaker, bn, en };
        this.dialogueTimer = duration;
        this.emitHud();
      },
      awardReward: (taka, xp, rep) => {
        if (taka > 0 || xp > 0) this.awardTakaAndXp(taka, xp, 'Reward', 'activity');
        if (rep > 0) {
          this.playerGang.reputation += rep;
          this.playerGang.rankLabelBn = computeGangRankLabel(this.playerGang.reputation);
          this.cityGangRep.green = (this.cityGangRep.green ?? 0) + rep;
        }
      },
      playUnlockChime: () => this.audio.playLevelUp(),
      playRecruitChime: () => this.audio.playGangRecruit(),
      setWaypoint: (wp, silent) => this.setWaypointInternal(wp, silent),
      spawnTurfWave: (faction, cx, cz, count, includeLeader) =>
        this.actors.spawnTurfWave(faction, cx, cz, count, includeLeader),
      clearTurfWave: () => this.actors.clearTurfWave(),
      getAliveTurfCount: () => this.actors.getAliveTurfCount(),
      spawnStreetEncounter: (faction, px, pz, pyaw, aggressive) =>
        this.actors.spawnStreetEncounter(faction, px, pz, pyaw, aggressive),
      onOwnershipChanged: () => {
        this.actors.syncTerritoryOwnership(this.gangRivalry.getOwners());
        this.gangVisuals.sync(
          this.gangRivalry.getOwners(),
          this.gangRivalry.getActiveTurfId(),
          this.gangRivalry.isRivalryUnlocked(),
          this.elapsed,
        );
        this.saveGame();
        this.emitHud();
      },
      getRecruitedCount: () => this.playerGang.members.length,
      getMarkerPosition: (territoryId) => this.gangVisuals.getMarkerPosition(territoryId),
    });

    this.streetFood = new StreetFoodVendorController({
      scene: this.scene,
      mats: this.mats,
      audio: this.audio,
      playerRig: this.playerRig,
      colliders: this.world.colliders,
      groundHeightAt: (x, z) => this.world.groundHeightAt(x, z),
      forceExitVehicle: () => {
        if (this.drivingVehicleId) {
          this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
          this.drivingVehicleId = null;
          this.drivingSpeed = 0;
          this.detachPlayerToWorld();
        }
        this.isSitting = false;
        this.isBlocking = false;
      },
      setPlayerPose: (x, z, yaw) => {
        const y = this.getSurfaceHeightAt(x, z, 0);
        this.playerPos.set(x, y, z);
        this.playerYaw = yaw;
        this.playerRig.group.position.copy(this.playerPos);
        this.playerRig.group.rotation.set(0, yaw, 0);
      },
      setWeaponHidden: (hidden) => {
        applyPlayerWeaponVisual(
          this.playerRig,
          hidden ? 'fists' : this.equippedWeaponId,
          this.armor > 0,
        );
      },
      getTaka: () => this.taka,
      spendTaka: (amount) => this.debitMoney(amount, 'Street Food', 'food', false).ok,
      restoreVitals: (healthGain, energyGain, hungerGain) => {
        const prevHp = this.health;
        const prevEn = this.energy;
        const prevHu = this.hunger;
        this.health = Math.min(this.maxHealth, this.health + healthGain);
        this.energy = Math.min(100, this.energy + energyGain);
        this.hunger = Math.min(100, this.hunger + hungerGain);
        return {
          healthAdded: Math.max(0, Math.round(this.health - prevHp)),
          energyAdded: Math.max(0, Math.round(this.energy - prevEn)),
          hungerAdded: Math.max(0, Math.round(this.hunger - prevHu)),
        };
      },
      awardReward: (taka, xp) => this.awardTakaAndXp(taka, xp, 'Street Food Bonus', 'activity'),
      onUnlockAchievement: (id) => {
        if (!this.achievementIds.has(id)) {
          this.achievementIds.add(id);
        }
      },
      onMarkCompleted: (activityId) => {
        this.completedActivities.add(activityId);
      },
      showToast: (msg) => this.showToast(msg),
      onHudDirty: () => this.emitHud(),
    });
    this.world.landmarks.push(...this.streetFood.getLandmarks());

    this.storyMission = new FirstMoveMissionController(
      this.scene,
      this.mats,
      this.world.colliders,
      {
        getGroundHeight: (x, z) => this.getSurfaceHeightAt(x, z, 0),
        getPlayerPosition: () => this.playerPos,
        getPlayerYaw: () => this.playerYaw,
        setPlayerYaw: (yaw) => {
          this.playerYaw = yaw;
          this.playerRig.group.rotation.set(0, yaw, 0);
        },
        exitVehicleIfDriving: () => {
          if (this.drivingVehicleId) {
            this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
            this.drivingVehicleId = null;
            this.drivingSpeed = 0;
            this.detachPlayerToWorld();
            this.playerPos.y = this.getSurfaceHeightAt(this.playerPos.x, this.playerPos.z, 0);
            this.playerRig.group.position.copy(this.playerPos);
          }
        },
        damagePlayer: (rawDamage, attackerNameBn) =>
          this.applyPlayerDamage(rawDamage, attackerNameBn, false),
        spawnHitBurst: (pos) => this.spawnPunchBurst(pos),
        addCameraShake: (amount) => {
          this.camShake = Math.max(this.camShake, amount);
        },
        awardReward: (taka, xp, rep) => {
          if (taka > 0 || xp > 0) {
            this.awardTakaAndXp(taka, xp, 'Mission 1: The First Move', 'mission', 'mission_01_first_move');
          }
          if (rep > 0) {
            this.playerGang.reputation += rep;
            this.playerGang.rankLabelBn = computeGangRankLabel(this.playerGang.reputation);
            this.cityGangRep.green = (this.cityGangRep.green ?? 0) + rep;
          }
        },
        markStoryMissionOneDone: () => {
          this.gangRivalry.markStoryMissionCompleted('story_01_block');
        },
        setWaypoint: (target, silent) => this.setWaypointInternal(target, silent),
        showToast: (msg) => this.showToast(msg),
        playMissionStart: () => this.audio.playMissionChime(),
        playMissionComplete: () => this.audio.playMissionCompleteFanfare(),
        playCheckpoint: () => this.audio.playCheckpointBeep(),
        playPunchImpact: () => this.audio.playPunchSwing(true),
        saveGame: () => {
          this.saveGame();
        },
        onHudDirty: () => this.emitHud(),
      },
    );

    this.missingBus = new MissingBusMissionController(
      this.scene,
      this.mats,
      this.world.colliders,
      {
        getGroundHeight: (x, z) => this.getSurfaceHeightAt(x, z, 0),
        getPlayerPosition: () => this.playerPos,
        setPlayerPosition: (x, z) => {
          const y = this.getSurfaceHeightAt(x, z, 0);
          this.playerPos.set(x, y, z);
          this.playerRig.group.position.copy(this.playerPos);
        },
        setPlayerYaw: (yaw) => {
          this.playerYaw = yaw;
          this.playerRig.group.rotation.set(0, yaw, 0);
        },
        exitVehicleIfDriving: () => {
          if (this.drivingVehicleId) {
            this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
            this.drivingVehicleId = null;
            this.drivingSpeed = 0;
            this.detachPlayerToWorld();
            this.playerPos.y = this.getSurfaceHeightAt(this.playerPos.x, this.playerPos.z, 0);
            this.playerRig.group.position.copy(this.playerPos);
          }
        },
        isDrivingMissionBus: () => this.drivingVehicleId === 'mission_jalal_bus',
        spawnMissionBus: (x, z, yaw) => this.actors.spawnMissionBus(x, z, yaw).id,
        removeMissionBus: () => this.actors.removeMissionBus(),
        awardReward: (taka, xp, rep) => {
          if (taka > 0 || xp > 0) {
            this.awardTakaAndXp(taka, xp, 'Mission 2: The Missing Bus', 'mission', 'mission_02_missing_bus');
          }
          if (rep > 0) {
            this.playerGang.reputation += rep;
            this.playerGang.rankLabelBn = computeGangRankLabel(this.playerGang.reputation);
            this.cityGangRep.green = (this.cityGangRep.green ?? 0) + rep;
          }
        },
        setWaypoint: (target, silent) => this.setWaypointInternal(target, silent),
        showToast: (msg) => this.showToast(msg),
        playMissionStart: () => this.audio.playMissionChime(),
        playMissionComplete: () => this.audio.playMissionCompleteFanfare(),
        playCheckpoint: () => this.audio.playCheckpointBeep(),
        playToolFix: () => this.audio.playToolFix(),
        playCinematicMood: (mood) => this.audio.playCinematicMood(mood),
        stopCinematicMood: () => this.audio.stopCinematicMood(),
        saveGame: () => {
          this.saveGame();
        },
        onHudDirty: () => this.emitHud(),
      },
    );

    this.lastSignal = new LastSignalMissionController(
      this.scene,
      this.mats,
      this.world.colliders,
      {
        getGroundHeight: (x, z) => this.getSurfaceHeightAt(x, z, 0),
        getPlayerPosition: () => this.playerPos,
        setPlayerPosition: (x, z) => {
          const y = this.getSurfaceHeightAt(x, z, 0);
          this.playerPos.set(x, y, z);
          this.playerRig.group.position.copy(this.playerPos);
        },
        setPlayerYaw: (yaw) => {
          this.playerYaw = yaw;
          this.playerRig.group.rotation.set(0, yaw, 0);
        },
        exitVehicleIfDriving: () => {
          if (this.drivingVehicleId) {
            this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
            this.drivingVehicleId = null;
            this.drivingSpeed = 0;
            this.detachPlayerToWorld();
            this.playerPos.y = this.getSurfaceHeightAt(this.playerPos.x, this.playerPos.z, 0);
            this.playerRig.group.position.copy(this.playerPos);
          }
        },
        awardReward: (taka, xp, rep) => {
          if (taka > 0 || xp > 0) {
            this.awardTakaAndXp(taka, xp, 'Mission 3: The Last Signal', 'mission', 'mission_03_last_signal');
          }
          if (rep > 0) {
            this.playerGang.reputation += rep;
            this.playerGang.rankLabelBn = computeGangRankLabel(this.playerGang.reputation);
            this.cityGangRep.green = (this.cityGangRep.green ?? 0) + rep;
          }
        },
        setWaypoint: (target, silent) => this.setWaypointInternal(target, silent),
        showToast: (msg) => this.showToast(msg),
        playMissionStart: () => this.audio.playMissionChime(),
        playMissionComplete: () => this.audio.playMissionCompleteFanfare(),
        playCheckpoint: () => this.audio.playCheckpointBeep(),
        playPhoneRing: () => this.audio.playPhoneRing(),
        playPhoneEndCall: () => this.audio.playPhoneEndCall(),
        playSuspenseSting: (intensity) => this.audio.playSuspenseSting(intensity),
        playSignalBeep: () => this.audio.playSignalBeep(),
        playCinematicMood: (mood) => this.audio.playCinematicMood(mood),
        stopCinematicMood: () => this.audio.stopCinematicMood(),
        setNightMood: (active) => {
          if (active) {
            if (this.savedTimeBeforeM3 === null) {
              this.savedTimeBeforeM3 = this.timeOfDay;
            }
            this.timeOfDay = 0.93;
            this.lastEnvTime = -1;
          } else if (this.savedTimeBeforeM3 !== null) {
            this.timeOfDay = this.savedTimeBeforeM3;
            this.savedTimeBeforeM3 = null;
            this.lastEnvTime = -1;
          }
        },
        saveGame: () => {
          this.saveGame();
        },
        onHudDirty: () => this.emitHud(),
      },
    );

    this.interiorSystem = new InteriorSystem({
      scene: this.scene,
      renderer: this.renderer,
      mats: this.mats,
      audio: this.audio,
      isSoftwareGl: this.isSoftwareGl,
      worldInteractables: this.world.interactables,
      callbacks: {
        onBeforeEnterWorldHide: () => {
          this.isSitting = false;
          this.activeShop = null;
          this.activeDialogue = null;
          this.weaponShopOpen = false;
          this.personalGarageOpen = false;
          if (this.streetFood.isOpen()) this.streetFood.close();
          if (this.drivingVehicleId) {
            this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
            this.drivingVehicleId = null;
            this.drivingSpeed = 0;
            this.detachPlayerToWorld();
          }
          this.savedOutdoorFog = this.scene.fog;
          this.scene.fog = null;
          this.world.worldGroup.visible = false;
          this.personalGarage.setVisible(false);
          this.actors.setVisible(false);
          this.skyDome.visible = false;
          this.rainLines.visible = false;
          this.windParticles.visible = false;
          this.lightningBoltLine.visible = false;
          this.waypointBeacon.visible = false;
          this.sunLight.visible = false;
          this.hemiLight.visible = false;
          this.fillLight.visible = false;
        },
        onAfterEnterInterior: (spawnX, spawnZ, spawnYaw, skyBgHex) => {
          this.playerPos.set(spawnX, 0, spawnZ);
          this.playerYaw = spawnYaw;
          this.camYaw = spawnYaw + Math.PI;
          this.camPitch = 0.28;
          this.velY = 0;
          this.isGrounded = true;
          this.playerRig.group.position.copy(this.playerPos);
          this.playerRig.group.rotation.y = this.playerYaw;
          if (this.scene.background instanceof THREE.Color) {
            this.scene.background.setHex(skyBgHex);
          }
          this.emitHud();
        },
        onBeforeExitInterior: () => {
          this.isSitting = false;
          this.activeShop = null;
          this.activeDialogue = null;
        },
        onAfterExitRestoreWorld: (rx, rz, ryaw, rcamYaw) => {
          this.world.worldGroup.visible = true;
          this.personalGarage.setVisible(true);
          this.actors.setVisible(true);
          this.skyDome.visible = true;
          this.sunLight.visible = true;
          this.hemiLight.visible = true;
          this.fillLight.visible = true;
          this.scene.fog = this.savedOutdoorFog;
          if (this.waypoint) this.waypointBeacon.visible = true;
          this.playerPos.set(rx, this.getSurfaceHeightAt(rx, rz, 0), rz);
          this.playerYaw = ryaw;
          this.camYaw = rcamYaw;
          this.velY = 0;
          this.isGrounded = true;
          this.playerRig.group.position.copy(this.playerPos);
          this.playerRig.group.rotation.y = this.playerYaw;
          this.emitHud();
        },
        onToast: (msg) => this.showToast(msg),
        onSaveHome: () => {
          this.health = this.maxHealth;
          this.energy = 100;
          this.hunger = Math.max(this.hunger, 85);
          this.sprintExhausted = false;
          this.audio.playPurchase();
          this.saveGame();
        },
      },
    });

    // Rain
    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 20;
      const rz = (Math.random() - 0.5) * 44;
      this.rainPositions[i * 6 + 0] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.08;
      this.rainPositions[i * 6 + 4] = ry - 0.65;
      this.rainPositions[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xcbe3f5, transparent: true, opacity: 0.45 });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // Lightweight drifting wind mist & dust/leaf streaks for Heavy Rain / Storm (1 draw call)
    this.windPositions = new Float32Array(this.windCount * 3);
    for (let i = 0; i < this.windCount; i++) {
      this.windPositions[i * 3 + 0] = (Math.random() - 0.5) * 38;
      this.windPositions[i * 3 + 1] = 0.8 + Math.random() * 9;
      this.windPositions[i * 3 + 2] = (Math.random() - 0.5) * 38;
    }
    const windGeo = new THREE.BufferGeometry();
    windGeo.setAttribute('position', new THREE.BufferAttribute(this.windPositions, 3));
    this.windParticles = new THREE.Points(
      windGeo,
      new THREE.PointsMaterial({ color: 0xd0dce6, size: 0.24, transparent: true, opacity: 0.0, depthWrite: false }),
    );
    this.windParticles.visible = false;
    this.windParticles.frustumCulled = false;
    this.scene.add(this.windParticles);

    // Single-draw-call jagged sky lightning bolt (no extra PointLight overhead)
    this.lightningBoltPositions = new Float32Array(12 * 3);
    const boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute('position', new THREE.BufferAttribute(this.lightningBoltPositions, 3));
    this.lightningBoltLine = new THREE.Line(
      boltGeo,
      new THREE.LineBasicMaterial({ color: 0xeef5ff, transparent: true, opacity: 0.95, depthWrite: false }),
    );
    this.lightningBoltLine.visible = false;
    this.lightningBoltLine.frustumCulled = false;
    this.scene.add(this.lightningBoltLine);

    // Punch Impact Particle Burst
    const burstCount = 18;
    const burstPos = new Float32Array(burstCount * 3);
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
    this.punchBurst = new THREE.Points(
      burstGeo,
      new THREE.PointsMaterial({ color: 0xfef08a, size: 0.16, transparent: true, opacity: 0.9 }),
    );
    this.punchBurst.visible = false;
    this.scene.add(this.punchBurst);

    // 3D Map Waypoint Beacon (visible beam + ground ring + spinning diamond)
    this.waypointBeacon = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 28, 12), beamMat);
    beam.position.y = 14;
    this.waypointBeacon.add(beam);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.waypointRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.35, 24), ringMat);
    this.waypointRing.rotation.x = -Math.PI / 2;
    this.waypointRing.position.y = 0.08;
    this.waypointBeacon.add(this.waypointRing);

    const diamondMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    this.waypointDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), diamondMat);
    this.waypointDiamond.position.y = 3.2;
    this.waypointBeacon.add(this.waypointDiamond);

    this.waypointBeacon.visible = false;
    this.scene.add(this.waypointBeacon);

    // Pre-allocated Projectile Pool & Blast Shockwave Ring (Zero runtime allocations)
    const projGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const blasterProjMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const patakaProjMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(projGeo, i % 2 === 0 ? blasterProjMat : patakaProjMat);
      m.visible = false;
      this.scene.add(m);
      this.projectilePool.push({
        mesh: m,
        active: false,
        velX: 0,
        velY: 0,
        velZ: 0,
        life: 0,
        damage: 34,
        isBlast: false,
      });
    }
    this.blastRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.9, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.blastRingMesh.rotation.x = -Math.PI / 2;
    this.blastRingMesh.visible = false;
    this.scene.add(this.blastRingMesh);

    applyPlayerWeaponVisual(this.playerRig, this.equippedWeaponId, this.armor > 0);
    applyPlayerGangAccent(
      this.playerRig,
      this.playerGang.created,
      this.playerGang.colorHex,
      this.playerGang.cosmeticTier,
    );

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  public syncViewport(): void {
    this.handleResize();
  }

  public setExternalRenderPaused(paused: boolean): void {
    this.externalRenderPaused = paused;
    if (!paused) {
      this.clock.getDelta();
    }
  }

  private refreshEnvironmentProbe(force = false): void {
    if (
      !force &&
      Math.abs(this.timeOfDay - this.lastEnvTime) < 0.04 &&
      this.weather === this.lastEnvWeather
    ) {
      return;
    }
    this.lastEnvTime = this.timeOfDay;
    this.lastEnvWeather = this.weather;
    const night = this.skyUniforms.uNight.value;
    this.envSkyMat.uniforms.uTop.value.copy(this.skyUniforms.topColor.value);
    this.envSkyMat.uniforms.uHorizon.value.copy(this.skyUniforms.bottomColor.value);
    this.envSkyMat.uniforms.uSunColor.value.copy(this.skyUniforms.sunColor.value);
    this.envSkyMat.uniforms.uSunDir.value.copy(this.skyUniforms.sunDir.value);
    this.envSunOrb.position.copy(this.skyUniforms.sunDir.value).multiplyScalar(9.5);
    this.envSunMat.color.copy(this.skyUniforms.sunColor.value).multiplyScalar(1.35 * (1 - night * 0.85) + 0.15);
    this.envGroundMat.color.copy(_groundHemi).lerp(this.skyUniforms.bottomColor.value, 0.16);
    // Warm sunlit facade bounce by day, subtle golden streetlamp horizon glow by night
    this.envCityBandMat.color
      .copy(this.skyUniforms.bottomColor.value)
      .multiplyScalar(0.55)
      .lerp(_nightBounceColor, night * 0.35);

    if (this.graphics.quality === 'ultra' && this.ultraPmremRt && !this.isSoftwareGl) {
      // Keep static fallback updated for instant revert when leaving Ultra, without overwriting live cubemap
      if (this.envRenderTarget) {
        this.envRenderTarget.dispose();
      }
      this.envRenderTarget = this.pmremGenerator.fromScene(this.envScene, 0.032);
      if (force) {
        this.refreshUltraCubeReflection(true);
      }
      return;
    }

    const nextRt = this.pmremGenerator.fromScene(this.envScene, 0.032);
    this.scene.environment = nextRt.texture;
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
    }
    this.envRenderTarget = nextRt;
  }

  private ensureUltraCubeProbe(): void {
    if (this.ultraCubeCam || this.isSoftwareGl) return;
    this.ultraCubeRt = new THREE.WebGLCubeRenderTarget(256, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      type: THREE.HalfFloatType,
    });
    this.ultraCubeCam = new THREE.CubeCamera(1.6, 1320, this.ultraCubeRt);
    this.scene.add(this.ultraCubeCam);
  }

  private refreshUltraCubeReflection(force = false): void {
    if (this.graphics.quality !== 'ultra' || this.isSoftwareGl || this.interiorSystem?.isInside()) {
      return;
    }
    this.ensureUltraCubeProbe();
    if (!this.ultraCubeCam || !this.ultraCubeRt) return;

    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const movedSq = (px - this.lastUltraEnvX) * (px - this.lastUltraEnvX) + (pz - this.lastUltraEnvZ) * (pz - this.lastUltraEnvZ);
    if (!force && movedSq < 18 * 18 && this.ultraPmremRt) {
      return;
    }
    this.lastUltraEnvX = px;
    this.lastUltraEnvZ = pz;

    const prevPlayerVis = this.playerRig.group.visible;
    const activeVeh = this.drivingVehicleId ? this.actors.getVehicleById(this.drivingVehicleId) : null;
    const prevVehVis = activeVeh ? activeVeh.model.group.visible : false;
    const prevShadowAuto = this.renderer.shadowMap.autoUpdate;

    this.playerRig.group.visible = false;
    if (activeVeh) activeVeh.model.group.visible = false;
    this.renderer.shadowMap.autoUpdate = false;

    this.ultraCubeCam.position.set(px, this.playerPos.y + 2.6, pz);
    this.ultraCubeCam.update(this.renderer, this.scene);

    const nextUltraRt = this.pmremGenerator.fromCubemap(this.ultraCubeRt.texture);
    this.scene.environment = nextUltraRt.texture;
    if (this.ultraPmremRt) {
      this.ultraPmremRt.dispose();
    }
    this.ultraPmremRt = nextUltraRt;

    this.playerRig.group.visible = prevPlayerVis;
    if (activeVeh) activeVeh.model.group.visible = prevVehVis;
    this.renderer.shadowMap.autoUpdate = prevShadowAuto;
  }

  private ensureComposer(): void {
    if (this.composer || this.isSoftwareGl) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Half-resolution HDR bloom — crisp selective glow only on headlights, sun disc, lamps & neon
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
      0.22,
      0.38,
      0.94,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Ultra-only SMAA Anti-Aliasing (disabled for Low/Medium/High so Modes 1-3 remain identical)
    this.smaaPass = new SMAAPass();
    this.smaaPass.enabled = false;
    this.composer.addPass(this.smaaPass);

    // Ultra-only AAA Cinematic Color Grading + Micro-Sharpen + Filmic Vignette (disabled for Modes 1-3)
    const ultraGradeShader = {
      uniforms: {
        tDiffuse: { value: null },
        uResolution: { value: new THREE.Vector2(w, h) },
        uWarmth: { value: 0.15 },
        uNight: { value: 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uResolution;
        uniform float uWarmth;
        uniform float uNight;
        varying vec2 vUv;
        void main() {
          vec2 texel = 1.0 / max(uResolution, vec2(1.0));
          vec3 col = texture2D(tDiffuse, vUv).rgb;
          // Crisp 4K-feel micro-sharpening unsharp mask (subtle to prevent shimmering)
          vec3 blur = (
            texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb +
            texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb +
            texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb +
            texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb
          ) * 0.25;
          col = clamp(col + (col - blur) * 0.24, 0.0, 1.0);

          // Filmic S-curve contrast lift
          col = mix(col, col * col * (3.0 - 2.0 * col), 0.28);

          // Subtle natural vibrance boost (protects skin tones & already-vivid hues)
          float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          float maxC = max(col.r, max(col.g, col.b));
          float minC = min(col.r, min(col.g, col.b));
          float sat = maxC - minC;
          col = mix(vec3(luma), col, 1.0 + (0.22 * (1.0 - sat)));

          // Cinematic split-toning: subtle cool teal shadows vs warm golden highlights
          float hiMask = smoothstep(0.45, 0.95, luma);
          float shMask = 1.0 - smoothstep(0.05, 0.48, luma);
          vec3 coolShadow = mix(vec3(0.95, 0.98, 1.04), vec3(0.90, 0.95, 1.08), uNight);
          vec3 warmHi = mix(vec3(1.04, 1.01, 0.96), vec3(1.09, 1.02, 0.90), uWarmth);
          col *= mix(vec3(1.0), coolShadow, shMask * 0.35);
          col *= mix(vec3(1.0), warmHi, hiMask * (0.36 + uWarmth * 0.28));

          // Delicate edge-only filmic vignette (never darkens center gameplay)
          vec2 d = (vUv - 0.5) * 1.4142;
          float vig = 1.0 - smoothstep(0.55, 1.28, dot(d, d)) * 0.16;
          col *= vig;

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    };
    this.ultraGradePass = new ShaderPass(ultraGradeShader);
    this.ultraGradePass.enabled = false;
    this.composer.addPass(this.ultraGradePass);

    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const pr = this.computePixelRatio(this.graphics);
    this.appliedPixelRatio = pr;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
      this.ultraGradePass?.uniforms.uResolution.value.set(w * pr, h * pr);
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    this.heldKeys.add(e.code);

    if (this.screen === 'playing') {
      if (this.deathActive) return;

      if (this.storyMission.isInputLocked()) {
        if (
          this.storyMission.hasInteractiveDialogue() &&
          (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE')
        ) {
          e.preventDefault();
          this.storyMission.advanceDialogue();
        }
        return;
      }

      if (this.missingBus.isInputLocked()) {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
          e.preventDefault();
          this.missingBus.advanceDialogue();
        }
        return;
      }

      if (this.lastSignal.isInputLocked()) {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
          e.preventDefault();
          this.lastSignal.advance();
        }
        return;
      }

      if (this.streetFood.isOpen()) {
        if (e.code === 'KeyE') {
          this.closeStreetFoodVendor();
        }
        return;
      }

      if (this.airportSystem.isFlying()) {
        if (e.code === 'KeyE') {
          this.exitFlightAircraft();
        } else if (e.code === 'KeyG') {
          this.toggleFlightGear();
        } else if (e.code === 'KeyV' || e.code === 'KeyC') {
          this.toggleFlightCamera();
        }
        return;
      }

      if (e.code === 'Space') {
        this.jumpBufferTimer = 0.14;
      } else if (e.code === 'KeyE') {
        this.triggerInteract();
      } else if (e.code === 'KeyF') {
        this.toggleEnterExitVehicle();
      } else if (e.code === 'KeyJ') {
        this.triggerPunch();
      } else if (e.code === 'KeyB') {
        this.setBlocking(true);
      } else if (e.code === 'KeyX' || e.code === 'Tab') {
        e.preventDefault();
        this.cycleWeapon();
      } else if (e.code === 'KeyR') {
        this.recruitNearbyNpc();
      } else if (e.code === 'KeyH') {
        this.triggerHorn();
      } else if (e.code === 'KeyK') {
        this.activityManager.triggerFootballKick(false);
      } else if (e.code === 'KeyI') {
        this.toggleVehicleEngine();
      } else if (e.code === 'KeyL') {
        this.toggleVehicleHeadlights();
      } else if (e.code === 'KeyZ') {
        this.cycleVehicleIndicator();
      } else if (e.code === 'KeyV') {
        this.toggleVehicleCameraMode();
      } else if (e.code === 'KeyT') {
        this.toggleTaxiMode();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
    if (e.code === 'KeyB') {
      this.setBlocking(false);
    }
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.mobileSprint = false;
    this.playerMoveSpeed = 0;
    this.isPlayerSprinting = false;
    this.isBlocking = false;
    this.camOrbitVelX = 0;
    this.camOrbitVelY = 0;
    this.flightTouchInput = {};
  };

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'playing') {
      this.audio.init();
      this.clock.getDelta();
    } else {
      this.heldKeys.clear();
      this.joyX = 0;
      this.joyY = 0;
      this.mobileSprint = false;
      this.playerMoveSpeed = 0;
      this.isPlayerSprinting = false;
      this.isBlocking = false;
      this.camOrbitVelX = 0;
      this.camOrbitVelY = 0;
      this.flightTouchInput = {};
    }
  }

  public setPhoneOpen(open: boolean): void {
    this.phoneOpen = open;
    setPlayerPhoneHeld(this.playerRig, open && !this.deathActive && !this.drivingVehicleId);
    if (open) {
      this.heldKeys.clear();
      this.joyX = 0;
      this.joyY = 0;
      this.mobileSprint = false;
      this.playerMoveSpeed = 0;
      this.isPlayerSprinting = false;
      this.isBlocking = false;
      this.camOrbitVelX = 0;
      this.camOrbitVelY = 0;
      if (this.playerRig.heldPhone) {
        applyPlayerWeaponVisual(this.playerRig, 'fists', this.armor > 0);
      }
    } else {
      applyPlayerWeaponVisual(this.playerRig, this.equippedWeaponId, this.armor > 0);
    }
  }

  public playPhoneSound(kind: 'tap' | 'notification' | 'ring' | 'end' | 'shutter'): void {
    this.audio.init();
    if (kind === 'tap') this.audio.playPhoneTap();
    else if (kind === 'notification') this.audio.playPhoneNotification();
    else if (kind === 'ring') this.audio.playPhoneRing();
    else if (kind === 'end') this.audio.playPhoneEndCall();
    else if (kind === 'shutter') this.audio.playCameraShutter();
  }

  public startNewGame(options?: StartGameOptions): void {
    this.audio.init();
    if (this.drivingVehicleId) {
      this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
      this.drivingVehicleId = null;
    }
    this.detachPlayerToWorld();

    const SPAWN_SPOTS: Record<SpawnAreaId, { x: number; z: number; vehX: number; vehZ: number; yaw: number; labelBn: string }> = {
      city_center: { x: 10, z: 14, vehX: 4.5, vehZ: 14, yaw: Math.PI * 0.8, labelBn: 'সদর মোড়' },
      west_para: { x: -34, z: 18, vehX: -32, vehZ: 3.5, yaw: -Math.PI * 0.5, labelBn: 'পশ্চিম পাড়া' },
      green_village: { x: -72, z: 12, vehX: -66.5, vehZ: 12, yaw: 0, labelBn: 'সবুজ গ্রাম' },
      pondside: { x: 32, z: 58, vehX: 28, vehZ: 55.5, yaw: -Math.PI * 0.5, labelBn: 'দক্ষিণ পুকুরপাড়' },
    };

    const spot = SPAWN_SPOTS[options?.spawnArea ?? 'city_center'];
    this.playerPos.set(spot.x, 0, spot.z);
    this.playerYaw = spot.yaw;
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.set(0, this.playerYaw, 0);

    this.moneyWallet.resetForNewGame(250);
    this.taka = this.moneyWallet.getBalance();
    this.energy = 95;
    this.hunger = 88;
    this.xp = 0;
    this.level = 1;
    this.discoveredLandmarks.clear();
    this.discoveredZones.clear();
    this.collectiblesFound.clear();
    this.completedActivities.clear();
    this.achievementIds.clear();
    this.wardrobe = { outfit: 'street_green', hat: 'none', eyewear: 'none', backpack: 'none' };
    applyPlayerWardrobe(this.playerRig, this.wardrobe);
    this.inventory = [];
    this.fishCollection = [];
    this.vehicleRuntimeMap.clear();
    this.vehicleCameraMode = 'chase';
    this.activityManager.syncCollectedTokens([]);
    this.activityManager.cancelActivity(true);
    this.streetFood.resetForNewGame();
    this.storyMission.resetForNewGame();
    this.missingBus.resetForNewGame();
    this.lastSignal.resetForNewGame();

    this.setTimePreset(options?.timePreset ?? 'auto');
    this.weather = options?.weather ?? 'clear';
    this.weatherTimer = getWeatherDurationSec(this.weather);
    this.weatherAutoCycle = true;
    this.lightningFlash = 0;
    this.lightningBoltTimer = 0;
    this.lightningTimer = 7 + Math.random() * 6;
    this.isSitting = false;
    this.activeShop = null;
    this.activeDialogue = null;
    this.waypoint = null;
    this.waypointBeacon.visible = false;
    this.playElapsed = 0;
    this.pendingHijackId = null;
    this.pendingHijackTimer = 0;
    this.kickTimer = 0;
    this.punchTimer = 0;
    this.health = 100;
    this.armor = 0;
    this.isBlocking = false;
    this.ownedWeaponIds = new Set<WeaponId>(this.loadPersistedWeapons());
    this.equippedWeaponId = 'fists';
    this.weaponAmmo = {
      foam_blaster: 0,
      pataka_launcher: 0,
      pulse_sidearm: 0,
      chrono_smg: 0,
      nova_scatter: 0,
      cobalt_carbine: 0,
      aero_marksman: 0,
      zenith_launcher: 0,
    };
    this.crimeTracker.resetAll();
    this.wantedHeat = 0;
    this.wantedStars = 0;
    this.wantedEvading = false;
    this.wantedEvadeTimer = 0;
    this.wantedReasonBn = null;
    this.policeArrestProgress = 0;
    this.policeComplyProgress = 0;
    this.playerGang = { ...DEFAULT_PLAYER_GANG, members: [] };
    this.cityGangRep = { green: 0, red: 0, yellow: 0 };
    this.deathActive = false;
    this.deathTimer = 0;
    this.deathSoundPlayed = false;
    this.deathRespawned = false;
    this.arrestNotice = null;
    this.arrestTimer = 0;
    this.weaponShopOpen = false;
    this.gangRivalry.reset(false);
    this.actors.dismissAllCompanions();
    this.actors.syncTerritoryOwnership(this.gangRivalry.getOwners());
    this.gangVisuals.sync(this.gangRivalry.getOwners(), null, false, this.elapsed);
    this.actors.resetTransientCombatState();
    applyPlayerWeaponVisual(this.playerRig, this.equippedWeaponId, false);
    applyPlayerGangAccent(this.playerRig, false, this.playerGang.colorHex, 0);
    this.screen = 'playing';

    const ride = options?.starterRide ?? 'foot';
    if (ride !== 'foot') {
      const custom = options?.starterCustomization ?? getVehicleCustomization(ride);
      const veh = this.actors.spawnCustomVehicle(ride, custom, spot.vehX, spot.vehZ, spot.yaw);
      this.playerPos.set(spot.vehX, 0, spot.vehZ);
      this.mountVehicleImmediate(veh.id, veh.kind, veh.labelBn, veh.labelEn);
    }

    this.emitHud();
  }

  private getXpThresholdForLevel(lvl: number): number {
    return 150 + (lvl - 1) * 110;
  }

  private creditMoney(
    amount: number,
    label: string,
    category: MoneyTransactionCategory = 'other',
    dedupeKey?: string,
  ): number {
    const added = this.moneyWallet.credit(amount, label, category, dedupeKey);
    this.taka = this.moneyWallet.getBalance();
    return added;
  }

  private debitMoney(
    amount: number,
    label: string,
    category: MoneyTransactionCategory = 'shop',
    allowPartial = false,
  ): { ok: boolean; spent: number } {
    const res = this.moneyWallet.debit(amount, label, category, allowPartial);
    this.taka = this.moneyWallet.getBalance();
    return res;
  }

  private awardTakaAndXp(
    takaGain: number,
    xpGain: number,
    label = 'Reward',
    category: MoneyTransactionCategory = 'activity',
    dedupeKey?: string,
  ): void {
    if (takaGain > 0) {
      this.creditMoney(takaGain, label, category, dedupeKey);
    }
    if (xpGain > 0) {
      this.xp += xpGain;
      let needed = this.getXpThresholdForLevel(this.level);
      while (this.xp >= needed) {
        this.xp -= needed;
        this.level += 1;
        this.audio.playLevelUp();
        this.showToast(`${PLAYER_NAME} লেভেল আপ! · Level ${this.level}!`);
        needed = this.getXpThresholdForLevel(this.level);
      }
    }
    this.emitHud();
  }

  public startActivity(activityId: string, footballMode?: FootballMode): boolean {
    if (this.screen !== 'playing') return false;
    if (activityId.startsWith('street_food_')) {
      this.activeShop = null;
      this.weaponShopOpen = false;
      this.activityManager.cancelActivity(true);
      return this.streetFood.openVendor(activityId);
    }
    if (this.streetFood.isOpen()) {
      this.streetFood.close();
    }
    const ok = this.activityManager.startActivity(activityId, footballMode);
    this.emitHud();
    return ok;
  }

  public orderStreetFood(itemId: StreetFoodItemId): void {
    if (this.screen !== 'playing' || this.deathActive) return;
    this.streetFood.orderItem(itemId);
  }

  public closeStreetFoodVendor(): void {
    this.streetFood.close();
  }

  public cancelActivity(): void {
    this.activityManager.cancelActivity(false);
    this.emitHud();
  }

  public triggerFootballKick(isPass = false): void {
    this.activityManager.triggerFootballKick(isPass);
  }

  public triggerFishingAction(): void {
    this.activityManager.triggerFishingAction();
    this.emitHud();
  }

  public equipWardrobe(slot: WardrobeSlot, value: string): void {
    this.wardrobe = { ...this.wardrobe, [slot]: value };
    applyPlayerWardrobe(this.playerRig, this.wardrobe);
    this.audio.playPurchase();
    this.showToast('পোশাক ও স্টাইল পরিবর্তন হয়েছে · Style Equipped');
    this.emitHud();
  }

  public useInventoryItem(itemId: string): void {
    const idx = this.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return;
    const item = this.inventory[idx];

    if (item.wardrobeSlot && item.equipValue) {
      this.equipWardrobe(item.wardrobeSlot, item.equipValue);
      return;
    }

    if (item.id === 'fuel_jerrycan' || item.id === 'repair_toolkit') {
      if (!this.drivingVehicleId) {
        this.showToast('ব্যবহার করতে আগে গাড়ি বা বাইকে উঠুন!');
        return;
      }
      const rt = this.ensureVehicleRuntime(this.drivingVehicleId);
      if (item.id === 'fuel_jerrycan') {
        rt.fuel = 100;
        this.showToast('ফুয়েল ট্যাংক ১০০% পূর্ণ হয়েছে!');
      } else {
        rt.condition = 100;
        this.showToast('গাড়ি ১০০% রিপেয়ার করা হয়েছে!');
      }
    } else {
      if ((item.healthGain ?? 0) > 0) {
        this.health = Math.min(this.maxHealth, this.health + (item.healthGain ?? 0));
      }
      this.energy = Math.min(100, this.energy + (item.energyGain ?? 25));
      this.hunger = Math.min(100, this.hunger + (item.hungerGain ?? 15));
      this.showToast(`${item.nameBn} ব্যবহার করা হয়েছে`);
    }

    item.quantity -= 1;
    if (item.quantity <= 0) this.inventory.splice(idx, 1);
    this.audio.playPurchase();
    this.emitHud();
  }

  public sellFishItem(speciesId: string): void {
    const idx = this.fishCollection.findIndex((f) => f.speciesId === speciesId);
    if (idx === -1) return;
    const rec = this.fishCollection[idx];
    const earned = rec.valueTaka * rec.count;
    this.fishCollection.splice(idx, 1);
    this.awardTakaAndXp(earned, Math.round(earned * 0.3), `Sold ${rec.nameEn}`, 'activity');
    this.audio.playPurchase();
    this.showToast(`${rec.nameBn} বিক্রি করে +${formatCash(earned)} পেয়েছেন!`);
  }

  public sellAllFish(): void {
    if (this.fishCollection.length === 0) return;
    const total = this.fishCollection.reduce((acc, f) => acc + f.valueTaka * f.count, 0);
    this.fishCollection = [];
    this.awardTakaAndXp(total, Math.round(total * 0.3), 'Sold Fish', 'activity');
    this.audio.playPurchase();
    this.showToast(`সব মাছ বিক্রি করে +${formatCash(total)} পেয়েছেন!`);
  }

  private ensureVehicleRuntime(id: string) {
    let rt = this.vehicleRuntimeMap.get(id);
    if (!rt) {
      rt = {
        fuel: 86,
        condition: 96,
        engineOn: true,
        headlightsOn: this.timeOfDay > 0.72 || this.timeOfDay < 0.22,
        indicator: 'none',
      };
      this.vehicleRuntimeMap.set(id, rt);
    }
    return rt;
  }

  public toggleVehicleEngine(): void {
    if (!this.drivingVehicleId) return;
    const rt = this.ensureVehicleRuntime(this.drivingVehicleId);
    rt.engineOn = !rt.engineOn;
    if (rt.engineOn) this.audio.playEngineStart();
    this.emitHud();
  }

  public toggleVehicleHeadlights(): void {
    if (!this.drivingVehicleId) return;
    const rt = this.ensureVehicleRuntime(this.drivingVehicleId);
    rt.headlightsOn = !rt.headlightsOn;
    this.emitHud();
  }

  public cycleVehicleIndicator(): void {
    if (!this.drivingVehicleId) return;
    const rt = this.ensureVehicleRuntime(this.drivingVehicleId);
    rt.indicator = rt.indicator === 'none' ? 'left' : rt.indicator === 'left' ? 'right' : 'none';
    this.emitHud();
  }

  public toggleVehicleCameraMode(): void {
    if (!this.drivingVehicleId) return;
    this.vehicleCameraMode = this.vehicleCameraMode === 'chase' ? 'cockpit' : 'chase';
    this.emitHud();
  }

  public toggleTaxiMode(): void {
    if (this.activityManager.getActiveHud()?.category === 'taxi') {
      this.activityManager.cancelActivity(false);
    } else {
      this.activityManager.startTaxiShift();
    }
    this.emitHud();
  }

  public togglePhotoMode(force?: boolean): void {
    this.activityManager.togglePhotoMode(force);
    this.emitHud();
  }

  public setPhotoConfig(opts: { filter?: PhotoFilterId; fov?: number; dof?: number }): void {
    this.activityManager.setPhotoConfig(opts);
    this.emitHud();
  }

  public capturePhoto(): SavedPhotoEntry | null {
    const entry = this.activityManager.capturePhoto(
      this.renderer,
      this.scene,
      this.camera,
      undefined,
    );
    this.emitHud();
    return entry;
  }

  public getSavedPhotos(): SavedPhotoEntry[] {
    return this.activityManager.getSavedPhotos();
  }

  public getTaka(): number {
    return Math.round(this.taka);
  }

  public getUnlockedVehicleList(): VehicleVariantName[] {
    return Array.from(this.unlockedVehicles);
  }

  public unlockVehicleWithTaka(variantName: VehicleVariantName, cost: number): boolean {
    if (this.unlockedVehicles.has(variantName)) return true;
    const spend = this.debitMoney(cost, `Vehicle: ${variantName}`, 'vehicle', false);
    if (!spend.ok) {
      this.showToast(`Not enough cash! Need ${formatCash(cost)}`);
      this.emitHud();
      return false;
    }
    const updated = unlockVehicleInStorage(variantName);
    this.unlockedVehicles = new Set(updated);
    this.audio.playPurchase();
    this.showToast(`Vehicle unlocked for ${formatCash(cost)}`);
    this.emitHud();
    return true;
  }

  public spawnGarageVehicle(variantName: VehicleVariantName, custom: VehicleCustomization): void {
    this.audio.init();
    if (this.drivingVehicleId) {
      this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
      this.drivingVehicleId = null;
      this.drivingSpeed = 0;
      this.detachPlayerToWorld();
    }
    this.isSitting = false;
    this.activeShop = null;

    // Place slightly ahead of player if clear, otherwise right at player's spot
    const fwdX = Math.sin(this.playerYaw) * 2.2;
    const fwdZ = Math.cos(this.playerYaw) * 2.2;
    const resolved = this.resolveCollisions(
      this.playerPos.x,
      this.playerPos.z,
      this.playerPos.x + fwdX,
      this.playerPos.z + fwdZ,
      1.1,
      this.playerPos.y,
    );
    const veh = this.actors.spawnCustomVehicle(variantName, custom, resolved.x, resolved.z, this.playerYaw);
    this.playerPos.set(resolved.x, this.getSurfaceHeightAt(resolved.x, resolved.z, this.playerPos.y), resolved.z);
    this.screen = 'playing';
    this.mountVehicleImmediate(veh.id, veh.kind, veh.labelBn, veh.labelEn);
  }

  public setAudioVolumes(soundVol: number, musicVol: number): void {
    this.audio.setMasterVolume(soundVol);
    this.audio.setMusicVolume(musicVol);
  }

  public setCameraSensitivity(sens: number): void {
    this.cameraSensitivity = Math.max(0.4, Math.min(2.0, sens));
  }

  public setAutoSaveEnabled(enabled: boolean): void {
    this.autoSaveEnabled = enabled;
  }

  private buildSavedPayload(): SavedGameState {
    return {
      version: 2,
      x: Number(this.playerPos.x.toFixed(2)),
      z: Number(this.playerPos.z.toFixed(2)),
      yaw: Number(this.playerYaw.toFixed(3)),
      taka: Math.round(this.taka),
      energy: Math.round(this.energy),
      hunger: Math.round(this.hunger),
      xp: Math.round(this.xp),
      level: this.level,
      timeOfDayNormalized: Number(this.timeOfDay.toFixed(3)),
      weather: this.weather,
      weatherAutoCycle: this.weatherAutoCycle,
      discoveredLandmarks: Array.from(this.discoveredLandmarks),
      discoveredZones: Array.from(this.discoveredZones),
      collectiblesFound: Array.from(this.collectiblesFound),
      completedActivities: Array.from(this.completedActivities),
      achievementIds: Array.from(this.achievementIds),
      inventory: this.inventory,
      wardrobe: this.wardrobe,
      fishCollection: this.fishCollection,
      sampledStreetFoods: this.streetFood.getSampledIds(),
      unlockedVehicles: Array.from(this.unlockedVehicles),
      health: Math.round(this.health),
      armor: Math.round(this.armor),
      ownedWeaponIds: Array.from(this.ownedWeaponIds),
      equippedWeaponId: this.equippedWeaponId,
      weaponAmmo: { ...this.weaponAmmo },
      playerGang: { ...this.playerGang, members: [...this.playerGang.members] },
      cityGangRep: { ...this.cityGangRep },
      gangSystem: this.gangRivalry.serialize(),
      firstMoveCompleted: this.storyMission.isCompleted(),
      missingBusCompleted: this.missingBus.isCompleted(),
      lastSignalCompleted: this.lastSignal.isCompleted(),
      wallet: this.moneyWallet.serialize(),
      personalGarage: this.personalGarage.serialize(),
      savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
  }

  private captureSaveThumbnail(): string | undefined {
    try {
      this.renderer.render(this.scene, this.camera);
      const src = this.renderer.domElement;
      const thumb = document.createElement('canvas');
      thumb.width = 256;
      thumb.height = 144;
      const ctx = thumb.getContext('2d');
      if (!ctx) return undefined;
      ctx.drawImage(src, 0, 0, 256, 144);
      return thumb.toDataURL('image/jpeg', 0.56);
    } catch {
      return undefined;
    }
  }

  public getSaveSlots(): SaveSlotRecord[] {
    return readAllSaveSlots();
  }

  public hasSavedGame(): boolean {
    if (readAllSaveSlots().length > 0) return true;
    try {
      return Boolean(localStorage.getItem(SAVE_STORAGE_KEY));
    } catch {
      return false;
    }
  }

  public saveToSlot(slotId: string, name: string, isAuto = false): SaveSlotRecord[] {
    const payload = this.buildSavedPayload();
    const now = new Date();
    const activeZone = this.world.zones.find(
      (z) => Math.hypot(this.playerPos.x - z.centerX, this.playerPos.z - z.centerZ) <= z.radius,
    );
    const record: SaveSlotRecord = {
      id: slotId,
      name: name.trim() || (isAuto ? 'Auto Save' : 'Manual Save'),
      isAuto,
      savedAtIso: now.toISOString(),
      dateLabel: `${now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} · ${payload.savedAt}`,
      gameTimeLabel: formatGameClock24(this.timeOfDay),
      zoneNameBn: activeZone?.nameBn ?? 'সদর মোড়',
      level: this.level,
      taka: Math.round(this.taka),
      progressPct: computeProgressPct(payload),
      screenshot: this.captureSaveThumbnail(),
      data: payload,
    };
    const next = upsertSaveSlot(record);
    if (!isAuto) {
      this.showToast(`সংরক্ষিত: ${record.name}`);
    }
    this.emitHud();
    return next;
  }

  public deleteSaveSlot(slotId: string): SaveSlotRecord[] {
    return deleteSaveSlotById(slotId);
  }

  public saveGame(): boolean {
    try {
      this.saveToSlot(AUTO_SLOT_ID, 'Auto Save', true);
      return true;
    } catch {
      return false;
    }
  }

  public loadFromSlot(slotId: string): boolean {
    const slot = readAllSaveSlots().find((s) => s.id === slotId);
    if (!slot) return this.loadGame();
    return this.applySavedPayload(slot.data);
  }

  public loadGame(): boolean {
    const slots = readAllSaveSlots();
    if (slots.length > 0) {
      return this.applySavedPayload(slots[0].data);
    }
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw) as SavedGameState;
      return this.applySavedPayload(data);
    } catch {
      return false;
    }
  }

  private applySavedPayload(data: SavedGameState): boolean {
    try {
      this.audio.init();
      if (this.drivingVehicleId) {
        this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
        this.drivingVehicleId = null;
      }
      this.detachPlayerToWorld();
      this.playerPos.set(data.x ?? 10, 0, data.z ?? 14);
      this.playerYaw = data.yaw ?? 0;
      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.set(0, this.playerYaw, 0);
      this.moneyWallet.loadFromSave(data.taka, data.wallet);
      this.taka = this.moneyWallet.getBalance();
      this.energy = data.energy ?? 90;
      this.hunger = data.hunger ?? 85;
      this.xp = data.xp ?? 0;
      this.level = data.level ?? 1;
      this.health = Math.max(25, Math.min(this.maxHealth, data.health ?? 100));
      this.armor = Math.max(0, Math.min(this.maxArmor, data.armor ?? 0));
      this.ownedWeaponIds = new Set<WeaponId>(this.loadPersistedWeapons());
      if (Array.isArray(data.ownedWeaponIds)) {
        for (const id of data.ownedWeaponIds) {
          if (typeof id === 'string' && id in WEAPON_MAP) {
            this.ownedWeaponIds.add(id as WeaponId);
          }
        }
      }
      this.ownedWeaponIds.add('fists');
      this.savePersistedWeapons();
      this.equippedWeaponId =
        data.equippedWeaponId && this.ownedWeaponIds.has(data.equippedWeaponId)
          ? data.equippedWeaponId
          : 'fists';
      this.weaponAmmo = {
        foam_blaster: data.weaponAmmo?.foam_blaster ?? 0,
        pataka_launcher: data.weaponAmmo?.pataka_launcher ?? 0,
        pulse_sidearm: data.weaponAmmo?.pulse_sidearm ?? 0,
        chrono_smg: data.weaponAmmo?.chrono_smg ?? 0,
        nova_scatter: data.weaponAmmo?.nova_scatter ?? 0,
        cobalt_carbine: data.weaponAmmo?.cobalt_carbine ?? 0,
        aero_marksman: data.weaponAmmo?.aero_marksman ?? 0,
        zenith_launcher: data.weaponAmmo?.zenith_launcher ?? 0,
      };
      const legacyColor = data.playerGang?.colorHex;
      const isGreenColor =
        legacyColor === '#16a34a' ||
        legacyColor === '#10b981' ||
        legacyColor === '#15803d' ||
        legacyColor === '#22c55e';
      this.playerGang = data.playerGang
        ? {
            ...DEFAULT_PLAYER_GANG,
            ...data.playerGang,
            created: true,
            name: data.playerGang.name?.trim() ? data.playerGang.name : DEFAULT_PLAYER_GANG.name,
            colorHex: isGreenColor ? legacyColor : DEFAULT_PLAYER_GANG.colorHex,
            members: Array.isArray(data.playerGang.members) ? data.playerGang.members : [],
          }
        : { ...DEFAULT_PLAYER_GANG, members: [] };
      const rawRep = (data.cityGangRep ?? {}) as Record<string, number | undefined>;
      this.cityGangRep = {
        green: rawRep.green ?? 0,
        red: rawRep.red ?? rawRep.cumilla_tigers ?? 0,
        yellow: rawRep.yellow ?? ((rawRep.gomti_sharks ?? 0) + (rawRep.railway_syndicate ?? 0)),
      };
      this.crimeTracker.resetAll();
      this.wantedHeat = 0;
      this.wantedStars = 0;
      this.wantedEvading = false;
      this.wantedEvadeTimer = 0;
      this.wantedReasonBn = null;
      this.policeArrestProgress = 0;
      this.policeComplyProgress = 0;
      this.deathActive = false;
      this.deathTimer = 0;
      this.deathSoundPlayed = false;
      this.deathRespawned = false;
      this.arrestNotice = null;
      this.arrestTimer = 0;
      this.weaponShopOpen = false;
      this.actors.resetTransientCombatState();
      this.gangRivalry.deserialize(data.gangSystem);
      this.actors.syncTerritoryOwnership(this.gangRivalry.getOwners());
      this.actors.syncRecruitedMembers(
        this.playerGang.members.map((m) => m.id),
        this.playerGang.colorHex,
      );
      this.gangVisuals.sync(
        this.gangRivalry.getOwners(),
        null,
        this.gangRivalry.isRivalryUnlocked(),
        this.elapsed,
      );
      applyPlayerWeaponVisual(this.playerRig, this.equippedWeaponId, this.armor > 0);
      applyPlayerGangAccent(
        this.playerRig,
        this.playerGang.created,
        this.playerGang.colorHex,
        this.playerGang.cosmeticTier,
      );
      this.timeOfDay = data.timeOfDayNormalized ?? 0.32;
      const savedW = data.weather;
      this.weather = savedW && savedW in WEATHER_PRESETS ? savedW : 'clear';
      this.weatherAutoCycle = data.weatherAutoCycle ?? true;
      this.weatherTimer = getWeatherDurationSec(this.weather);
      this.discoveredLandmarks = new Set(data.discoveredLandmarks ?? []);
      this.discoveredZones = new Set(data.discoveredZones ?? []);
      this.collectiblesFound = new Set(data.collectiblesFound ?? []);
      this.completedActivities = new Set(data.completedActivities ?? []);
      this.achievementIds = new Set(
        (data.achievementIds ?? []).filter((id) => id !== 'first_mission' && id !== 'midnight_heist'),
      );
      this.inventory = Array.isArray(data.inventory) ? data.inventory : [];
      this.fishCollection = Array.isArray(data.fishCollection) ? data.fishCollection : [];
      if (data.wardrobe) {
        this.wardrobe = data.wardrobe;
        applyPlayerWardrobe(this.playerRig, this.wardrobe);
      }
      this.activityManager.syncCollectedTokens(Array.from(this.collectiblesFound));
      this.streetFood.close();
      this.streetFood.syncSampledIds(data.sampledStreetFoods);
      this.storyMission.loadSaved(
        data.firstMoveCompleted ?? data.gangSystem?.completedStoryIds?.includes('story_01_block'),
      );
      this.missingBus.loadSaved(data.missingBusCompleted);
      this.lastSignal.loadSaved(data.lastSignalCompleted);
      if (Array.isArray(data.unlockedVehicles)) {
        for (const v of data.unlockedVehicles) {
          unlockVehicleInStorage(v);
        }
        this.unlockedVehicles = new Set(getUnlockedVehicles());
      }
      this.personalGarage.loadFromSave(data.personalGarage);
      for (const storedV of this.personalGarage.getStoredVariants()) {
        this.unlockedVehicles.add(storedV);
        unlockVehicleInStorage(storedV);
      }
      this.personalGarageOpen = false;
      this.isSitting = false;
      this.activeShop = null;
      this.waypoint = null;
      this.waypointBeacon.visible = false;
      this.playElapsed = 0;
      this.pendingHijackId = null;
      this.pendingHijackTimer = 0;
      this.screen = 'playing';
      this.showToast('সংরক্ষিত গেম লোড হয়েছে · Saved Game Loaded');
      this.emitHud();
      return true;
    } catch {
      return false;
    }
  }

  public setJoystickInput(x: number, y: number): void {
    this.joyX = Number.isFinite(x) ? THREE.MathUtils.clamp(x, -1, 1) : 0;
    this.joyY = Number.isFinite(y) ? THREE.MathUtils.clamp(y, -1, 1) : 0;
  }

  public setMobileSprint(active: boolean): void {
    const next = Boolean(active) && !this.drivingVehicleId;
    if (this.mobileSprint === next) return;
    this.mobileSprint = next;
    const hasMove =
      Math.hypot(this.joyX, this.joyY) > 0.05 ||
      this.heldKeys.has('KeyW') ||
      this.heldKeys.has('ArrowUp') ||
      this.heldKeys.has('KeyS') ||
      this.heldKeys.has('ArrowDown') ||
      this.heldKeys.has('KeyA') ||
      this.heldKeys.has('ArrowLeft') ||
      this.heldKeys.has('KeyD') ||
      this.heldKeys.has('ArrowRight');
    const wantsSprint =
      (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.mobileSprint) &&
      this.energy > 4 &&
      !this.sprintExhausted &&
      !this.isSitting &&
      hasMove;
    if (wantsSprint !== this.isPlayerSprinting) {
      this.isPlayerSprinting = wantsSprint;
      this.emitHud();
    }
  }

  public triggerJump(): void {
    if (
      this.screen !== 'playing' ||
      this.drivingVehicleId ||
      this.deathActive ||
      this.storyMission.isInputLocked() ||
      this.missingBus.isInputLocked() ||
      this.lastSignal.isInputLocked()
    ) return;
    this.jumpBufferTimer = 0.14;
  }

  public setBlocking(active: boolean): void {
    if (
      this.deathActive ||
      this.drivingVehicleId ||
      this.storyMission.isInputLocked() ||
      this.missingBus.isInputLocked() ||
      this.lastSignal.isInputLocked()
    ) {
      this.isBlocking = false;
      return;
    }
    this.isBlocking = active;
  }

  public cycleWeapon(): void {
    if (this.screen !== 'playing' || this.deathActive) return;
    const order = WEAPON_CATALOG.filter((w) => w.category !== 'armor' && this.ownedWeaponIds.has(w.id));
    if (order.length <= 1) {
      this.showToast('দোকান থেকে আরও অস্ত্র কিনুন! · Buy gear at Tactical Shop');
      return;
    }
    const idx = order.findIndex((w) => w.id === this.equippedWeaponId);
    const next = order[(idx + 1) % order.length];
    this.equippedWeaponId = next.id;
    applyPlayerWeaponVisual(this.playerRig, this.equippedWeaponId, this.armor > 0);
    this.audio.playPurchase();
    this.showToast(`হাতে নেওয়া হয়েছে: ${next.nameBn} (${next.nameEn})`);
    this.emitHud();
  }

  public equipWeapon(weaponId: WeaponId): void {
    if (!this.ownedWeaponIds.has(weaponId)) return;
    const spec = WEAPON_MAP[weaponId];
    if (!spec || spec.category === 'armor') return;
    this.equippedWeaponId = weaponId;
    applyPlayerWeaponVisual(this.playerRig, this.equippedWeaponId, this.armor > 0);
    this.audio.playPurchase();
    this.showToast(`ইকুইপ করা হয়েছে: ${spec.nameBn}`);
    this.emitHud();
  }

  public openWeaponShop(): void {
    if (this.screen !== 'playing' || this.deathActive) return;
    this.weaponShopOpen = true;
    this.emitHud();
  }

  public closeWeaponShop(): void {
    this.weaponShopOpen = false;
    this.emitHud();
  }

  public openPersonalGarage(): void {
    if (this.screen !== 'playing' || this.deathActive) return;
    this.personalGarageOpen = true;
    this.personalGarage.triggerDoorOpen(5.0);
    this.emitHud();
  }

  public closePersonalGarage(): void {
    this.personalGarageOpen = false;
    this.emitHud();
  }

  public getUnlockedVehiclesList(): VehicleVariantName[] {
    return Array.from(this.unlockedVehicles);
  }

  public garageTakeOut(bayIndex: 0 | 1): void {
    const slot = this.personalGarage.getBayVehicle(bayIndex);
    if (!slot) {
      this.showToast(`Bay ${bayIndex + 1} is empty.`);
      return;
    }
    const existingLiveId = this.personalGarage.getBayLiveVehicleId(bayIndex);
    if (existingLiveId) {
      this.actors.removeVehicle(existingLiveId);
    }
    if (this.drivingVehicleId) {
      this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
      this.drivingVehicleId = null;
      this.drivingSpeed = 0;
      this.detachPlayerToWorld();
    }
    const pose = this.personalGarage.getDrivewayPose(bayIndex);
    const liveId = `garage_bay_${bayIndex}`;
    const veh = this.actors.spawnCustomVehicle(
      slot.variantName,
      slot.custom,
      pose.x,
      pose.z,
      pose.yaw,
      liveId,
    );
    this.personalGarage.markBayTakenOut(bayIndex, veh.id);
    this.personalGarageOpen = false;
    this.playerPos.set(pose.x, 0, pose.z);
    this.playerYaw = pose.yaw;
    this.camYaw = pose.yaw;
    this.mountVehicleImmediate(veh.id, veh.kind, veh.labelBn, veh.labelEn);
    this.audio.playDoorSound('open', false);
    this.showToast(`Drove out ${slot.labelEn} from Bay ${bayIndex + 1}`);
    this.emitHud();
  }

  public garageReturnToBay(bayIndex: 0 | 1): void {
    const slot = this.personalGarage.getBayVehicle(bayIndex);
    const liveId = this.personalGarage.getBayLiveVehicleId(bayIndex);
    if (!slot || !liveId) return;
    if (this.drivingVehicleId === liveId) {
      this.actors.setVehiclePlayerControlled(liveId, false);
      this.drivingVehicleId = null;
      this.drivingSpeed = 0;
      this.detachPlayerToWorld();
      const footPose = this.personalGarage.getFootExitPose();
      this.playerPos.set(footPose.x, 0, footPose.z);
      this.playerYaw = footPose.yaw;
      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.y = this.playerYaw;
    }
    this.actors.removeVehicle(liveId);
    this.personalGarage.markBayReturned(bayIndex);
    this.audio.playDoorSound('close', false);
    this.showToast(`${slot.labelEn} returned safely to Bay ${bayIndex + 1}`);
    this.emitHud();
  }

  public garageStoreCurrent(bayIndex: 0 | 1): void {
    if (!this.drivingVehicleId) {
      this.showToast('Drive a vehicle up to the garage to store it.');
      return;
    }
    const veh = this.actors.getVehicleById(this.drivingVehicleId);
    if (!veh) return;
    const result = this.personalGarage.setBayVehicle(
      bayIndex,
      veh.variantName,
      veh.custom ?? getVehicleCustomization(veh.variantName),
    );
    if (!result.ok) {
      this.showToast(result.reason ?? 'Cannot store duplicate vehicle in both bays.');
      return;
    }
    if (result.replacedOutVehicleId && result.replacedOutVehicleId !== veh.id) {
      this.actors.removeVehicle(result.replacedOutVehicleId);
    }
    this.unlockedVehicles.add(veh.variantName);
    unlockVehicleInStorage(veh.variantName);

    const oldId = this.drivingVehicleId;
    this.actors.setVehiclePlayerControlled(oldId, false);
    this.drivingVehicleId = null;
    this.drivingSpeed = 0;
    this.detachPlayerToWorld();
    this.actors.removeVehicle(oldId);

    const footPose = this.personalGarage.getFootExitPose();
    this.playerPos.set(footPose.x, 0, footPose.z);
    this.playerYaw = footPose.yaw;
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
    this.personalGarage.triggerDoorOpen(2.2);
    this.personalGarageOpen = false;
    this.audio.playDoorSound('close', false);
    this.saveGame();
    this.showToast(`Stored ${veh.labelEn} in Bay ${bayIndex + 1}`);
    this.emitHud();
  }

  public garageReplaceVehicle(bayIndex: 0 | 1, variantName: VehicleVariantName): void {
    const custom = getVehicleCustomization(variantName);
    const result = this.personalGarage.setBayVehicle(bayIndex, variantName, custom);
    if (!result.ok) {
      this.showToast(result.reason ?? 'Vehicle already stored in the other bay.');
      return;
    }
    if (result.replacedOutVehicleId) {
      if (this.drivingVehicleId === result.replacedOutVehicleId) {
        this.actors.setVehiclePlayerControlled(result.replacedOutVehicleId, false);
        this.drivingVehicleId = null;
        this.drivingSpeed = 0;
        this.detachPlayerToWorld();
        const footPose = this.personalGarage.getFootExitPose();
        this.playerPos.set(footPose.x, 0, footPose.z);
        this.playerRig.group.position.copy(this.playerPos);
      }
      this.actors.removeVehicle(result.replacedOutVehicleId);
    }
    this.unlockedVehicles.add(variantName);
    unlockVehicleInStorage(variantName);
    this.audio.playPurchase();
    this.saveGame();
    this.showToast(`Updated Bay ${bayIndex + 1} vehicle`);
    this.emitHud();
  }

  public buyWeaponOrAmmo(weaponId: WeaponId, ammoOnly = false): boolean {
    const spec = WEAPON_MAP[weaponId];
    if (!spec) return false;

    if (spec.category === 'armor') {
      if (this.armor >= this.maxArmor) {
        this.showToast('প্রোটেকশন ভেস্ট ইতিমধ্যে ১০০% পূর্ণ আছে!');
        return false;
      }
      if (!this.debitMoney(spec.price, spec.nameEn || spec.nameBn, 'gear', false).ok) {
        this.showToast(`Not enough cash! Need ${formatCash(spec.price)}`);
        return false;
      }
      this.armor = this.maxArmor;
      applyPlayerWeaponVisual(this.playerRig, this.equippedWeaponId, true);
      this.audio.playPurchase();
      this.showToast(`${spec.nameBn} কেনা ও পরা হয়েছে! (+৭৫ বর্ম)`);
      this.emitHud();
      return true;
    }

    const owned = this.ownedWeaponIds.has(weaponId);
    if (owned && spec.isRanged && (ammoOnly || this.equippedWeaponId === weaponId)) {
      const ammoCost = spec.ammoPrice ?? 40;
      const maxAmmo = spec.maxAmmo ?? 40;
      const curAmmo = this.weaponAmmo[weaponId] ?? 0;
      if (curAmmo >= maxAmmo) {
        this.showToast(`${spec.nameBn}-এর অ্যামো পূর্ণ আছে!`);
        return false;
      }
      if (!this.debitMoney(ammoCost, `${spec.nameEn || spec.nameBn} Ammo`, 'gear', false).ok) {
        this.showToast(`Not enough cash! Need ${formatCash(ammoCost)}`);
        return false;
      }
      this.weaponAmmo[weaponId] = Math.min(maxAmmo, curAmmo + (spec.ammoBundle ?? 12));
      this.audio.playPurchase();
      this.showToast(`${spec.nameBn} অ্যামো রিলোড হয়েছে (+${spec.ammoBundle ?? 12})`);
      this.emitHud();
      return true;
    }

    if (owned) {
      this.equipWeapon(weaponId);
      return true;
    }

    if (!this.debitMoney(spec.price, spec.nameEn || spec.nameBn, 'gear', false).ok) {
      this.showToast(`Not enough cash! Need ${formatCash(spec.price)}`);
      return false;
    }
    this.ownedWeaponIds.add(weaponId);
    this.savePersistedWeapons();
    if (spec.isRanged) {
      this.weaponAmmo[weaponId] = spec.ammoBundle ?? 16;
    }
    this.equippedWeaponId = weaponId;
    applyPlayerWeaponVisual(this.playerRig, this.equippedWeaponId, this.armor > 0);
    this.audio.playPurchase();
    this.showToast(`Purchased & equipped: ${spec.nameEn}`);
    this.saveGame();
    this.emitHud();
    return true;
  }

  public createPlayerGang(name: string, emblem: string, colorHex: string): boolean {
    const trimmed = name.trim();
    if (!trimmed) {
      this.showToast('দলের একটি নাম লিখুন!');
      return false;
    }
    const allowedGreen =
      colorHex === '#16a34a' || colorHex === '#10b981' || colorHex === '#15803d' || colorHex === '#22c55e'
        ? colorHex
        : '#16a34a';
    this.playerGang = {
      ...this.playerGang,
      created: true,
      name: trimmed.slice(0, 28),
      emblem,
      colorHex: allowedGreen,
      rankLabelBn: computeGangRankLabel(this.playerGang.reputation),
    };
    if (this.playerGang.cosmeticTier >= 1) {
      applyPlayerGangAccent(this.playerRig, true, this.playerGang.colorHex, this.playerGang.cosmeticTier);
    }
    this.actors.syncRecruitedMembers(
      this.playerGang.members.map((m) => m.id),
      this.playerGang.colorHex,
    );
    this.audio.playGangRecruit();
    this.showToast(`গ্রিন গ্যাং আপডেট হয়েছে: ${this.playerGang.name}!`);
    this.emitHud();
    return true;
  }

  public dismissGangCompanions(): void {
    const count = this.actors.dismissAllCompanions();
    this.playerGang.members = [];
    if (count > 0) {
      this.showToast(`${count} জন সঙ্গীকে হোম ব্লকে ফেরত পাঠানো হয়েছে।`);
    } else {
      this.showToast('বর্তমানে কোনো সক্রিয় সঙ্গী নেই।');
    }
    this.emitHud();
  }

  public startTurfChallenge(territoryId: string): boolean {
    if (this.screen !== 'playing' || this.deathActive) return false;
    const ok = this.gangRivalry.startTurfChallenge(territoryId, this.playerPos.x, this.playerPos.z);
    if (ok) {
      this.gangVisuals.sync(
        this.gangRivalry.getOwners(),
        this.gangRivalry.getActiveTurfId(),
        this.gangRivalry.isRivalryUnlocked(),
        this.elapsed,
      );
    }
    this.emitHud();
    return ok;
  }

  public cancelTurfChallenge(): void {
    this.gangRivalry.cancelTurfChallenge('টার্ফ চ্যালেঞ্জ বাতিল করা হয়েছে।');
    this.emitHud();
  }

  public trackStoryMissionWaypoint(): void {
    const active = this.gangRivalry.getActiveStoryMission();
    if (active && active.id === 'story_01_block' && !this.storyMission.isActive() && !this.storyMission.isCompleted()) {
      const sp = this.storyMission.getStartPosition();
      this.setWaypointInternal({
        x: sp.x,
        z: sp.z,
        labelBn: 'M: প্রথম পদক্ষেপ',
        labelEn: 'M: THE FIRST MOVE',
      });
      this.emitHud();
      return;
    }
    this.gangRivalry.trackActiveStoryMission();
    this.emitHud();
  }

  public advanceMissionDialogue(): void {
    this.storyMission.advanceDialogue();
  }

  public skipMissionDialogue(): void {
    this.storyMission.skipDialogue();
  }

  public selectMissionChoice(choiceId: string): void {
    this.storyMission.selectChoice(choiceId);
  }

  public abandonStoryMission(): void {
    this.storyMission.abandonMission();
  }

  public replayFirstMoveMission(): void {
    if (this.activityManager.getActiveHud()) {
      this.activityManager.cancelActivity(true);
    }
    if (this.streetFood.isOpen()) {
      this.streetFood.close();
    }
    this.activeShop = null;
    this.weaponShopOpen = false;
    this.storyMission.replayMission();
  }

  public dismissMissionComplete(): void {
    this.storyMission.dismissComplete();
  }

  public advanceMissingBus(): void {
    this.missingBus.advanceDialogue();
  }

  public skipMissingBus(): void {
    this.missingBus.skipCutscene();
  }

  public repairMissingBusStep(): void {
    this.missingBus.performRepairStep();
  }

  public dismissMissingBusComplete(): void {
    this.missingBus.dismissComplete();
  }

  public abandonMissingBus(): void {
    this.missingBus.abandonMission();
  }

  public trackMissingBusWaypoint(): void {
    if (!this.missingBus.isActive()) {
      const sp = this.missingBus.getStartPosition();
      this.setWaypointInternal({
        x: sp.x,
        z: sp.z,
        labelBn: 'M2: হারিয়ে যাওয়া বাস',
        labelEn: 'M2: THE MISSING BUS',
      });
    } else {
      const hud = this.missingBus.getHudState(this.playerPos.x, this.playerPos.z, false);
      if (hud.objectiveTarget) {
        this.setWaypointInternal({
          x: hud.objectiveTarget.x,
          z: hud.objectiveTarget.z,
          labelBn: hud.objectiveTarget.labelBn,
          labelEn: hud.titleEn,
        });
      }
    }
    this.emitHud();
  }

  public answerLastSignalCall(): void {
    this.lastSignal.answerCall();
  }

  public advanceLastSignal(): void {
    this.lastSignal.advance();
  }

  public skipLastSignal(): void {
    this.lastSignal.skip();
  }

  public inspectLastSignalEvidence(id: LastSignalEvidenceId): void {
    this.lastSignal.inspectEvidence(id);
  }

  public continueLastSignalFromLaptop(): void {
    this.lastSignal.closeLaptopAndContinue();
  }

  public examineLastSignalClue(): void {
    this.lastSignal.examineNearestClue();
  }

  public dismissLastSignalCluePopup(): void {
    this.lastSignal.dismissCluePopup();
  }

  public dismissLastSignalComplete(): void {
    this.lastSignal.dismissComplete();
  }

  public abandonLastSignal(): void {
    this.lastSignal.abandonMission();
  }

  public trackLastSignalWaypoint(): void {
    if (!this.lastSignal.isActive()) {
      const sp = this.lastSignal.getStartPosition();
      this.setWaypointInternal({
        x: sp.x,
        z: sp.z,
        labelBn: 'M3: শেষ সংকেত',
        labelEn: 'M3: THE LAST SIGNAL',
      });
    } else {
      const hud = this.lastSignal.getHudState();
      if (hud.objectiveTarget) {
        this.setWaypointInternal({
          x: hud.objectiveTarget.x,
          z: hud.objectiveTarget.z,
          labelBn: hud.objectiveTarget.labelBn,
          labelEn: hud.titleEn,
        });
      }
    }
    this.emitHud();
  }

  public upgradePlayerGangCosmetic(): boolean {
    if (!this.playerGang.created) {
      this.showToast('আগে নিজের গ্যাং তৈরি করুন!');
      return false;
    }
    if (this.playerGang.cosmeticTier >= 3) {
      this.showToast('গ্যাং ব্যান্ডানা ও স্কোয়াড ক্যাপাসিটি সর্বোচ্চ পর্যায়ে আছে!');
      return false;
    }
    const cost = 180;
    if (!this.debitMoney(cost, 'Squad Upgrade', 'gear', false).ok) {
      this.showToast(`Not enough cash! Need ${formatCash(cost)}`);
      return false;
    }
    this.playerGang.cosmeticTier += 1;
    this.playerGang.maxMembers = 3 + (this.playerGang.cosmeticTier - 1) * 2;
    this.playerGang.reputation += 30;
    this.playerGang.rankLabelBn = computeGangRankLabel(this.playerGang.reputation);
    applyPlayerGangAccent(
      this.playerRig,
      true,
      this.playerGang.colorHex,
      this.playerGang.cosmeticTier,
    );
    this.audio.playLevelUp();
    this.showToast(`গ্যাং আপগ্রেড সম্পন্ন! সর্বোচ্চ সদস্য এখন ${this.playerGang.maxMembers}`);
    this.emitHud();
    return true;
  }

  public recruitNearbyNpc(): boolean {
    if (this.screen !== 'playing' || this.deathActive || this.drivingVehicleId) return false;
    const candidate = this.actors.findNearestRecruitableNpc(
      this.playerPos,
      this.playerGang.created,
      this.playerGang.members.length,
      this.playerGang.maxMembers,
    );
    if (!candidate) {
      this.showToast('কাছে রিক্রুট করার মতো কোনো গ্রিন সদস্য নেই · Move near a Green crew member');
      return false;
    }
    if (!candidate.canRecruit) {
      this.showToast(candidate.reasonBn ?? 'রিক্রুট করা যাচ্ছে না');
      return false;
    }
    if (this.taka < candidate.recruitCost) {
      this.showToast(`${candidate.nameBn}-কে দলে নিতে ৳${candidate.recruitCost} প্রয়োজন!`);
      return false;
    }
    const res = this.actors.recruitNpcById(candidate.id, this.playerGang.colorHex);
    if (!res || !res.ok) return false;
    if (candidate.recruitCost > 0) {
      this.debitMoney(candidate.recruitCost, `Recruit ${candidate.nameBn}`, 'other', false);
    }
    this.playerGang.members.push({
      id: candidate.id,
      nameBn: res.nameBn,
      personalityLabelBn: res.personalityLabelBn,
      power: res.power,
      joinedAt: new Date().toLocaleTimeString(),
    });
    this.playerGang.reputation += 25;
    this.playerGang.rankLabelBn = computeGangRankLabel(this.playerGang.reputation);
    this.audio.playGangRecruit();
    const costNote = candidate.recruitCost > 0 ? ` (-৳${candidate.recruitCost})` : ' (ফ্রি · বিশ্বস্ত)';
    this.showToast(`${res.nameBn} ${PLAYER_NAME}-এর সাথে যোগ দিয়েছেন!${costNote}`);
    this.gangRivalry.onRecruitedMember();
    this.emitHud();
    return true;
  }

  public dismissArrestNotice(): void {
    this.arrestNotice = null;
    this.emitHud();
  }

  private reportCrime(
    kind: CrimeKind,
    opts?: { victimId?: string; hitCount?: number; hitPolice?: boolean; reasonBn?: string },
  ): void {
    if (this.deathActive || this.screen !== 'playing') return;
    // Free-roam driving: never trigger police alerts, wanted levels, or penalties for driving activities or collisions
    if (
      this.drivingVehicleId ||
      kind === 'vehicle_bump_npc' ||
      kind === 'ram_police_car'
    ) {
      return;
    }
    if (this.gangRivalry.isTurfChallengeActive() && kind === 'assault_gang') return;
    const res = this.crimeTracker.recordCrime({
      kind,
      victimId: opts?.victimId,
      hitCount: opts?.hitCount,
      hitPolice: opts?.hitPolice,
      nowSec: this.playElapsed,
      reasonBn: opts?.reasonBn,
    });
    this.wantedHeat = res.heat;
    this.wantedStars = res.stars;
    this.wantedReasonBn = res.reasonBn;
    if (res.stars > 0) {
      this.wantedEvading = false;
      this.wantedEvadeTimer = 0;
    }
    if (res.starsIncreased) {
      if (res.stars === 1) {
        this.audio.playPoliceWhistle();
        this.showToast(`পুলিশ সতর্কতা ১★ · ${res.reasonBn} (শান্ত দাঁড়ালে মুক্তি)`);
      } else {
        this.audio.playRadioChirp();
        const dispatch = POLICE_DISPATCH_LINES[res.stars];
        this.showToast(dispatch ? `${res.stars}★ · ${dispatch}` : `পুলিশ সতর্কতা ${res.stars}★ · ${res.reasonBn}`);
      }
      this.emitHud();
    }
  }

  private addWantedHeat(amount: number, reasonBn: string): void {
    if (this.deathActive || amount <= 0) return;
    const kind: CrimeKind = amount >= 55 ? 'assault_police' : amount >= 28 ? 'assault_civilian' : 'weapon_fire';
    this.reportCrime(kind, { reasonBn });
  }

  private clearActiveWantedState(): void {
    this.crimeTracker.clearActiveWanted();
    this.wantedHeat = 0;
    this.wantedStars = 0;
    this.wantedEvading = false;
    this.wantedEvadeTimer = 0;
    this.wantedReasonBn = null;
    this.policeArrestProgress = 0;
    this.policeComplyProgress = 0;
  }

  private handlePoliceWarning(officerNameBn: string, warningNum: number): void {
    if (this.deathActive || this.drivingVehicleId || this.wantedStars !== 1) return;
    if (this.playElapsed - this.lastWarnAt < 2.5) return;
    this.lastWarnAt = this.playElapsed;
    this.crimeTracker.noteWarning();
    this.audio.playPoliceWhistle();
    const line = POLICE_WARN_LINES[Math.min(POLICE_WARN_LINES.length - 1, Math.max(0, warningNum - 1))];
    this.activeDialogue = {
      speaker: officerNameBn,
      bn: line.bn,
      en: line.en,
    };
    this.dialogueTimer = 4.2;
    this.showToast(`${officerNameBn}: থামুন! শান্ত হয়ে দাঁড়ান`);
    this.emitHud();
  }

  private handleMinorCompliance(officerNameBn: string): void {
    if (this.deathActive || this.drivingVehicleId || this.wantedStars !== 1) return;
    const count = this.crimeTracker.recordCitation();
    const isFirst = count <= 1;
    const fine = isFirst ? 0 : this.debitMoney(25, 'Police Citation', 'fine', true).spent;
    const reason = this.wantedReasonBn ?? 'সাধারণ বিশৃঙ্খলা';
    this.clearActiveWantedState();
    this.actors.resetTransientCombatState();
    this.audio.playWarningChime();

    this.arrestNotice = {
      active: true,
      outcome: isFirst ? 'warning' : 'citation',
      stars: 1,
      fineTaka: fine,
      reasonBn: reason,
      noteBn: isFirst
        ? `${officerNameBn} সতর্ক করে ঘটনাস্থলেই ছেড়ে দিলেন`
        : `${officerNameBn} জরিমানা রসিদ দিয়ে ছেড়ে দিলেন`,
    };
    this.arrestTimer = 4.5;
    this.activeDialogue = {
      speaker: officerNameBn,
      bn: isFirst
        ? `ভালো কাজ করেছেন, ${PLAYER_NAME}। এবারের মতো সতর্ক করে ছেড়ে দিলাম—আর ঝামেলা করবেন না।`
        : `পুনরায় নিয়মের বাইরে যাওয়ায় ৳${fine} জরিমানা করা হলো, ${PLAYER_NAME}। সাবধানে চলুন।`,
      en: isFirst
        ? `Good cooperation, ${PLAYER_NAME}. Letting you go with a warning this time.`
        : `Repeat minor offense: ৳${fine} citation issued, ${PLAYER_NAME}. Stay out of trouble.`,
    };
    this.dialogueTimer = 4.0;
    this.emitHud();
  }

  private handleMinorDetain(officerNameBn: string): void {
    if (this.deathActive || this.drivingVehicleId || this.arrestNotice?.active) return;
    const fine = this.debitMoney(getArrestFineForStars(1), 'Police Fine', 'fine', true).spent;
    const reason = this.wantedReasonBn ?? 'সতর্কবার্তা অমান্য ও বিশৃঙ্খলা';
    this.health = Math.max(30, this.health);
    this.clearActiveWantedState();
    this.actors.resetTransientCombatState();
    this.audio.playWarningChime();

    this.arrestNotice = {
      active: true,
      outcome: 'detained',
      stars: 1,
      fineTaka: fine,
      reasonBn: reason,
      noteBn: `${officerNameBn} সতর্ক করে ঘটনাস্থলেই মুক্তি দিলেন`,
    };
    this.arrestTimer = 4.8;
    this.showToast(`সাময়িক আটক ও সতর্কতা · জরিমানা ৳${fine}`);
    this.emitHud();
  }

  private updateWantedSystem(dt: number): void {
    if (this.drivingVehicleId) {
      this.policeArrestProgress = 0;
      this.policeComplyProgress = 0;
      return;
    }
    if (this.wantedStars <= 0) {
      this.crimeTracker.decayIfClear(dt, 0);
      this.wantedHeat = this.crimeTracker.heat;
      this.wantedEvading = false;
      this.wantedEvadeTimer = 0;
      this.wantedReasonBn = null;
      this.policeArrestProgress = 0;
      this.policeComplyProgress = 0;
      return;
    }
    const inPoliceSight = this.actors.hasPoliceLineOfSight(this.playerPos, this.wantedStars);
    if (inPoliceSight) {
      this.wantedEvading = false;
      this.wantedEvadeTimer = Math.max(0, this.wantedEvadeTimer - dt * 2.2);
    } else {
      this.wantedEvading = true;
      this.wantedEvadeTimer += dt;
      const tier = getWantedTierInfo(this.wantedStars);
      const evadeThreshold = Math.max(9, tier.evadeDuration * 0.55);
      if (this.wantedEvadeTimer >= evadeThreshold) {
        this.clearActiveWantedState();
        this.showToast('পুলিশি নজরদারি থেকে মুক্ত! · Wanted Cleared');
        this.emitHud();
      }
    }
  }

  private handleCombatHitFeedback(hitResult: {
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
  }): void {
    this.hitstopTimer = 0.04;
    this.camShake = Math.max(this.camShake, 0.16);
    this.spawnPunchBurst(hitResult.hitPos);

    if (
      hitResult.defeated &&
      hitResult.rewardTaka > 0 &&
      hitResult.personality !== 'civilian' &&
      hitResult.personality !== 'bodybuilder'
    ) {
      this.awardTakaAndXp(hitResult.rewardTaka, 25, 'Rival Encounter', 'activity');
    }
    if (hitResult.gangRepGain > 0) {
      this.playerGang.reputation += hitResult.gangRepGain;
      this.playerGang.rankLabelBn = computeGangRankLabel(this.playerGang.reputation);
      if (hitResult.gangId) {
        this.cityGangRep[hitResult.gangId] = (this.cityGangRep[hitResult.gangId] ?? 0) + hitResult.gangRepGain;
      }
    }
    if (hitResult.witnessCrimeHeat > 0) {
      let crimeKind: CrimeKind = 'assault_civilian';
      if (hitResult.personality === 'police') {
        crimeKind = hitResult.defeated ? 'knockdown_police' : 'assault_police';
      } else if (hitResult.personality === 'civilian') {
        crimeKind = hitResult.defeated ? 'knockdown_civilian' : 'assault_civilian';
      } else if (hitResult.personality === 'bodybuilder') {
        crimeKind = 'assault_bodybuilder';
      } else {
        crimeKind = 'assault_gang';
      }
      this.reportCrime(crimeKind, {
        victimId: hitResult.npcId,
        reasonBn: hitResult.witnessReasonBn,
      });
    }
    this.activeDialogue = {
      speaker: hitResult.npcName,
      bn: hitResult.reactionBn,
      en: hitResult.reactionEn,
    };
    this.dialogueTimer = 3.0;
  }

  private applyPlayerDamage(rawDamage: number, attackerNameBn: string, isPolice: boolean): void {
    if (
      this.deathActive ||
      this.screen !== 'playing' ||
      this.streetFood.isOpen() ||
      this.storyMission.isInputLocked() ||
      this.missingBus.isInputLocked() ||
      this.lastSignal.isInputLocked()
    ) return;
    let dmg = rawDamage;
    if (this.isBlocking && !this.drivingVehicleId) {
      dmg = Math.max(2, Math.round(rawDamage * 0.3));
      this.audio.playBlockImpact();
    } else if (isPolice) {
      this.audio.playBatonTap();
    } else {
      this.audio.playPunchSwing(true);
    }
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, Math.ceil(dmg * 0.72));
      this.armor = Math.max(0, this.armor - absorbed);
      dmg = Math.max(1, dmg - absorbed);
      if (this.armor === 0) {
        applyPlayerWeaponVisual(this.playerRig, this.equippedWeaponId, false);
        this.showToast('প্রোটেকশন ভেস্ট ভেঙে গেছে! · Armor Depleted');
      }
    }

    // At 1★ minor crime, non-graphic baton enforcement cannot knock out/kill the player
    if (isPolice && this.wantedStars === 1) {
      this.health = Math.max(15, this.health - dmg);
      this.camShake = Math.max(this.camShake, 0.14);
      const strikes = this.crimeTracker.noteBatonStrike();
      if (this.health <= 15) {
        this.handleMinorDetain(attackerNameBn);
        return;
      }
      if (strikes >= 4) {
        this.reportCrime('flee_baton', { reasonBn: 'পুলিশের সতর্কতা ও বাধা অমান্য' });
      }
      this.emitHud();
      return;
    }

    this.health = Math.max(0, this.health - dmg);
    this.camShake = Math.max(this.camShake, isPolice && this.wantedStars >= 4 ? 0.28 : 0.22);
    if (this.health <= 0) {
      this.triggerPlayerDeath();
    } else {
      this.emitHud();
    }
  }

  private triggerPlayerDeath(): void {
    if (this.deathActive) return;
    this.deathActive = true;
    this.deathTimer = 0;
    this.deathSoundPlayed = false;
    this.deathRespawned = false;
    this.isBlocking = false;
    this.weaponShopOpen = false;
    this.activeShop = null;
    this.policeArrestProgress = 0;
    this.policeComplyProgress = 0;
    this.heldKeys.clear();
    if (this.drivingVehicleId) {
      this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
      this.drivingVehicleId = null;
      this.drivingSpeed = 0;
      this.detachPlayerToWorld();
    }
    if (!this.deathSoundPlayed) {
      this.deathSoundPlayed = true;
      this.audio.playDeathSoundOnce();
    }
    this.emitHud();
  }

  private completeHospitalRespawn(): void {
    if (this.deathRespawned) return;
    this.deathRespawned = true;
    this.deathActive = false;
    this.deathTimer = 0;
    this.health = this.maxHealth;
    this.clearActiveWantedState();
    this.gangRivalry.cancelTurfChallenge('হাসপাতালে নেওয়ায় টার্ফ চ্যালেঞ্জ বাতিল হয়েছে।');
    this.storyMission.cancelForInterruption('হাসপাতালে নেওয়ায় মিশন বাতিল হয়েছে · Mission reset');
    this.missingBus.cancelForInterruption('হাসপাতালে নেওয়ায় মিশন বাতিল হয়েছে');
    this.lastSignal.cancelForInterruption();
    this.actors.resetTransientCombatState();

    this.debitMoney(50, 'Hospital Medical Fee', 'service', true);

    const gy = this.getSurfaceHeightAt(HOSPITAL_RESPAWN_POS.x, HOSPITAL_RESPAWN_POS.z, 0);
    this.playerPos.set(HOSPITAL_RESPAWN_POS.x, gy, HOSPITAL_RESPAWN_POS.z);
    this.playerYaw = HOSPITAL_RESPAWN_POS.yaw;
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.set(0, this.playerYaw, 0);
    this.camYaw = this.playerYaw;
    applyPlayerWeaponVisual(this.playerRig, this.equippedWeaponId, this.armor > 0);
    this.showToast('হাসপাতালে চিকিৎসা নেওয়া হয়েছে। চিকিৎসার খরচ: ৳৫০');
    this.saveGame();
    this.emitHud();
  }

  private triggerPoliceArrest(officerNameBn: string): void {
    if (this.deathActive || this.drivingVehicleId || this.arrestNotice?.active) return;
    if (this.wantedStars <= 1) {
      this.handleMinorDetain(officerNameBn);
      return;
    }
    const starsAtArrest = this.wantedStars;
    const reason = this.wantedReasonBn ?? `${officerNameBn} কর্তৃক গ্রেপ্তার`;
    const fine = this.debitMoney(getArrestFineForStars(starsAtArrest), 'Police Arrest Fine', 'fine', true).spent;
    this.clearActiveWantedState();
    this.gangRivalry.cancelTurfChallenge('পুলিশি পদক্ষেপে টার্ফ চ্যালেঞ্জ বাতিল হয়েছে।');
    this.storyMission.cancelForInterruption('গ্রেপ্তার হওয়ায় মিশন বাতিল হয়েছে · Mission reset');
    this.missingBus.cancelForInterruption('গ্রেপ্তার হওয়ায় মিশন বাতিল হয়েছে');
    this.lastSignal.cancelForInterruption();
    this.isBlocking = false;
    this.weaponShopOpen = false;
    this.actors.resetTransientCombatState();

    const gy = this.getSurfaceHeightAt(POLICE_RESPAWN_POS.x, POLICE_RESPAWN_POS.z, 0);
    this.playerPos.set(POLICE_RESPAWN_POS.x, gy, POLICE_RESPAWN_POS.z);
    this.playerYaw = POLICE_RESPAWN_POS.yaw;
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.set(0, this.playerYaw, 0);
    this.camYaw = this.playerYaw;

    this.arrestNotice = {
      active: true,
      outcome: 'arrested',
      stars: starsAtArrest,
      fineTaka: fine,
      reasonBn: reason,
      noteBn: `${starsAtArrest}★ মামলায় সদর থানা থেকে মুক্তি`,
    };
    this.arrestTimer = 5.2;
    this.audio.playArrestBusted();
    this.showToast(`পুলিশ স্টেশনে নেওয়া হয়েছে · জরিমানা ৳${fine}`);
    this.emitHud();
  }

  private launchProjectile(spec: { damage: number; isBlastLauncher?: boolean }): void {
    const slot = this.projectilePool.find((p) => !p.active) ?? this.projectilePool[0];
    if (!slot) return;
    const isBlast = Boolean(spec.isBlastLauncher);
    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    slot.active = true;
    slot.isBlast = isBlast;
    slot.damage = spec.damage;
    slot.life = isBlast ? 1.5 : 1.05;
    const speed = isBlast ? 22 : 34;
    slot.velX = fx * speed;
    slot.velY = isBlast ? 1.4 : 0;
    slot.velZ = fz * speed;
    slot.mesh.position.set(
      this.playerPos.x + fx * 0.7,
      this.playerPos.y + 1.28,
      this.playerPos.z + fz * 0.7,
    );
    slot.mesh.scale.setScalar(isBlast ? 1.7 : 1.0);
    slot.mesh.visible = true;
  }

  private updateProjectiles(dt: number): void {
    if (this.blastRingTimer > 0) {
      this.blastRingTimer = Math.max(0, this.blastRingTimer - dt);
      const t = 1 - this.blastRingTimer / 0.35;
      this.blastRingMesh.scale.setScalar(1 + t * 5.2);
      const mat = this.blastRingMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.85 * (1 - t);
      if (this.blastRingTimer <= 0) {
        this.blastRingMesh.visible = false;
      }
    }

    for (const p of this.projectilePool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.isBlast) {
        p.velY -= 9.5 * dt;
      }
      p.mesh.position.x += p.velX * dt;
      p.mesh.position.y += p.velY * dt;
      p.mesh.position.z += p.velZ * dt;

      const missionProjHit = !p.isBlast
        ? this.storyMission.applyProjectileHit(p.mesh.position, p.damage)
        : null;
      const hitRes = missionProjHit
        ? null
        : this.actors.applyProjectileHit(p.mesh.position, p.damage, p.isBlast);
      const groundH = this.getSurfaceHeightAt(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y);
      const hitGround = p.mesh.position.y <= groundH + 0.12;

      if (missionProjHit || hitRes || hitGround || p.life <= 0) {
        if (p.isBlast) {
          this.audio.playExplosionPop();
          this.blastRingMesh.position.set(p.mesh.position.x, groundH + 0.08, p.mesh.position.z);
          this.blastRingMesh.scale.setScalar(1);
          this.blastRingMesh.visible = true;
          this.blastRingTimer = 0.35;
          this.spawnPunchBurst(p.mesh.position);
          const missionBlastHits = this.storyMission.applyBlastDamage(p.mesh.position, 4.4, p.damage);
          const blastRes = this.actors.applyBlastDamage(p.mesh.position, 4.4, p.damage);
          this.camShake = Math.max(this.camShake, 0.28);
          if (!(this.storyMission.isCombatActive() && missionBlastHits > 0 && blastRes.hitCount === 0)) {
            this.reportCrime('blast_attack', {
              hitCount: blastRes.hitCount,
              hitPolice: blastRes.hitPolice,
              victimId: blastRes.victimIds[0],
            });
          }
        } else if (hitRes) {
          this.handleCombatHitFeedback(hitRes);
        }
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  public triggerPunch(): void {
    if (
      this.screen !== 'playing' ||
      this.deathActive ||
      this.drivingVehicleId ||
      this.activeShop ||
      this.weaponShopOpen ||
      this.personalGarageOpen ||
      this.streetFood.isOpen() ||
      this.storyMission.isInputLocked() ||
      this.missingBus.isInputLocked() ||
      this.lastSignal.isInputLocked()
    ) return;
    if (this.punchTimer > 0.05) return;
    this.isSitting = false;
    this.isBlocking = false;
    this.lastAttackAt = this.playElapsed;

    const spec = WEAPON_MAP[this.equippedWeaponId] ?? WEAPON_MAP.fists;
    this.punchTimer = Math.max(0.28, spec.cooldown);

    if (spec.isRanged) {
      const ammo = this.weaponAmmo[spec.id] ?? 0;
      if (ammo <= 0) {
        this.equippedWeaponId = 'fists';
        applyPlayerWeaponVisual(this.playerRig, 'fists', this.armor > 0);
        this.showToast(`${spec.nameBn}-এর অ্যামো শেষ! ফাঁকা হাতে ফিরলেন`);
        this.emitHud();
        return;
      }
      this.weaponAmmo[spec.id] = ammo - 1;
      this.launchProjectile(spec);
      this.audio.playBlasterShot(Boolean(spec.isBlastLauncher));
      if (!spec.isBlastLauncher && !this.storyMission.isCombatActive()) {
        this.reportCrime('weapon_fire', { reasonBn: `${spec.nameBn} ব্যবহার` });
      }
      this.emitHud();
      return;
    }

    const missionHit = this.storyMission.tryPunch(
      this.playerPos,
      this.playerYaw,
      spec.damage,
      spec.range,
    );
    if (missionHit && missionHit.hit) {
      this.audio.playWeaponSwing(spec.id === 'shock_baton' ? 'shock' : spec.id === 'fists' ? 'fists' : 'melee');
      this.emitHud();
      return;
    }

    const hitResult = this.actors.tryPunchNpc(
      this.playerPos,
      this.playerYaw,
      spec.damage,
      spec.range,
      spec.id === 'shock_baton',
    );
    if (hitResult && hitResult.hit) {
      this.audio.playWeaponSwing(spec.id === 'shock_baton' ? 'shock' : spec.id === 'fists' ? 'fists' : 'melee');
      this.handleCombatHitFeedback(hitResult);
      this.emitHud();
    } else {
      this.audio.playWeaponSwing(spec.id === 'fists' ? 'fists' : 'melee');
    }
  }

  private spawnPunchBurst(origin: THREE.Vector3): void {
    const attr = this.punchBurst.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      attr.setXYZ(
        i,
        origin.x + (Math.random() - 0.5) * 0.65,
        origin.y + (Math.random() - 0.5) * 0.55,
        origin.z + (Math.random() - 0.5) * 0.65,
      );
    }
    attr.needsUpdate = true;
    this.punchBurst.visible = true;
    this.punchBurstTimer = 0.22;
  }

  public toggleEnterExitVehicle(): void {
    if (
      this.screen !== 'playing' ||
      this.activeShop ||
      this.weaponShopOpen ||
      this.deathActive ||
      this.streetFood.isOpen() ||
      this.storyMission.isInputLocked() ||
      this.missingBus.isInputLocked() ||
      this.lastSignal.isInputLocked()
    ) return;

    if (this.drivingVehicleId) {
      // Exit current vehicle cleanly: swing door open and step out to the left
      const veh = this.actors.getVehicleById(this.drivingVehicleId);
      if (veh) {
        veh.doorOpenTimer = 0.95;
        const yaw = veh.model.group.rotation.y;
        const exitX = veh.model.group.position.x + Math.cos(yaw) * 1.95;
        const exitZ = veh.model.group.position.z - Math.sin(yaw) * 1.95;
        this.playerPos.set(exitX, this.getSurfaceHeightAt(exitX, exitZ, this.playerPos.y), exitZ);
        this.playerYaw = yaw;
      }
      this.actors.setVehiclePlayerControlled(this.drivingVehicleId, false);
      this.drivingVehicleId = null;
      this.drivingSpeed = 0;
      this.detachPlayerToWorld();
      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.set(0, this.playerYaw, 0);
      this.camDist = Math.min(this.camDist, 6.8);
      this.emitHud();
      return;
    }

    if (this.pendingHijackId) return;

    const nearVeh = this.actors.findNearestVehicle(this.playerPos, 3.8);
    if (!nearVeh) return;

    this.isSitting = false;
    const targetVeh = this.actors.getVehicleById(nearVeh.id);

    // Face the target vehicle before entering/hijacking
    if (targetVeh) {
      const dx = targetVeh.model.group.position.x - this.playerPos.x;
      const dz = targetVeh.model.group.position.z - this.playerPos.z;
      this.playerYaw = Math.atan2(dx, dz);
    }

    // If vehicle is occupied by an AI driver/rider, perform GTA hijack (kick off bike OR pull/punch out of car)!
    if (targetVeh && targetVeh.hasDriver) {
      const hijack = this.actors.ejectDriverFromVehicle(nearVeh.id, this.playerPos);
      if (hijack && hijack.ejected) {
        this.audio.playPunchSwing(true);
        this.spawnPunchBurst(hijack.hitPos);
        this.hitstopTimer = 0.04;
        this.camShake = 0.2;
        this.reportCrime(hijack.isPoliceVehicle ? 'hijack_police' : 'hijack_civilian');
        if (hijack.isTwoWheeler) {
          this.kickTimer = 0.32;
          this.showToast(`লাথি মেরে ${nearVeh.labelBn} নিলেন! · Kicked rider off!`);
        } else {
          this.punchTimer = 0.32;
          this.showToast(`দরজা খুলে ঘুষি মেরে ${nearVeh.labelBn} নিলেন! · Hijacked!`);
        }
        this.pendingHijackId = nearVeh.id;
        this.pendingHijackTimer = 0.28;
        this.emitHud();
        return;
      }
    }

    this.mountVehicleImmediate(nearVeh.id, nearVeh.kind, nearVeh.labelBn, nearVeh.labelEn);
  }

  private detachPlayerToWorld(): void {
    if (this.playerRig.group.parent !== this.scene) {
      this.scene.add(this.playerRig.group);
    }
    this.playerRig.group.visible = true;
    this.playerRig.group.scale.setScalar(1);
    this.playerRig.group.rotation.set(0, this.playerYaw, 0);
  }

  private posePlayerInVehicle(
    kind: VehicleKind,
    steer: number,
    dt: number,
    variantName?: string,
  ): void {
    this.playerRig.group.visible = true;
    animateCharacterRig(this.playerRig, 0, true, true, this.elapsed, dt);

    if (kind === 'car' || kind === 'bus' || kind === 'truck' || kind === 'van') {
      this.playerRig.torso.rotation.x = 0.08;
      this.playerRig.leftArm.rotation.x = -1.05;
      this.playerRig.rightArm.rotation.x = -1.05;
      this.playerRig.leftArm.rotation.z = -steer * 0.22;
      this.playerRig.rightArm.rotation.z = -steer * 0.22;
    } else if (kind === 'motorcycle' || kind === 'bicycle') {
      if (variantName === 'yamaha_r15_v4') {
        // Supersport forward tuck gripping low forged clip-ons
        this.playerRig.hips.position.y = 0.74;
        this.playerRig.torso.rotation.x = 0.56;
        this.playerRig.leftArm.rotation.x = -0.94;
        this.playerRig.rightArm.rotation.x = -0.94;
        this.playerRig.leftLeg.rotation.x = -0.74;
        this.playerRig.rightLeg.rotation.x = -0.74;
        this.playerRig.torso.rotation.z = -steer * 0.22;
      } else if (variantName === 'cb_hornet_160r') {
        // Athletic upright streetfighter stance gripping wide naked bar
        this.playerRig.hips.position.y = 0.72;
        this.playerRig.torso.rotation.x = 0.28;
        this.playerRig.leftArm.rotation.x = -0.80;
        this.playerRig.rightArm.rotation.x = -0.80;
        this.playerRig.leftLeg.rotation.x = -0.60;
        this.playerRig.rightLeg.rotation.x = -0.60;
        this.playerRig.torso.rotation.z = -steer * 0.16;
      } else {
        this.playerRig.hips.position.y = 0.72;
        this.playerRig.torso.rotation.x = kind === 'motorcycle' ? 0.34 : 0.25;
        this.playerRig.leftArm.rotation.x = -0.82;
        this.playerRig.rightArm.rotation.x = -0.82;
        this.playerRig.leftLeg.rotation.x = -0.62;
        this.playerRig.rightLeg.rotation.x = -0.62;
        this.playerRig.torso.rotation.z = -steer * 0.14;
      }
    } else {
      // Mishuk, CNG, Rickshaw handlebars
      this.playerRig.torso.rotation.x = kind === 'rickshaw' ? 0.2 : 0.12;
      this.playerRig.leftArm.rotation.x = -0.85;
      this.playerRig.rightArm.rotation.x = -0.85;
    }
  }

  private mountVehicleImmediate(id: string, kind: VehicleKind, labelBn: string, labelEn: string): void {
    const veh = this.actors.getVehicleById(id);
    this.drivingVehicleId = id;
    this.drivingSpeed = 0;
    this.actors.setVehiclePlayerControlled(id, true);

    if (veh) {
      veh.doorOpenTimer = 0.85;
      veh.model.bodyGroup.add(this.playerRig.group);
      this.playerRig.group.rotation.set(0, 0, 0);
      if (kind === 'car') {
        this.playerRig.group.position.set(0.35, 0.24, 0.05);
        this.playerRig.group.scale.setScalar(0.82);
      } else if (kind === 'bus') {
        this.playerRig.group.position.set(0.55, 1.02, 2.75);
        this.playerRig.group.scale.setScalar(0.86);
      } else if (kind === 'truck') {
        this.playerRig.group.position.set(0.45, 1.05, 1.95);
        this.playerRig.group.scale.setScalar(0.84);
      } else if (kind === 'van') {
        this.playerRig.group.position.set(0.38, 0.74, 1.25);
        this.playerRig.group.scale.setScalar(0.84);
      } else if (kind === 'mishuk' || kind === 'cng') {
        this.playerRig.group.position.set(0, 0.16, 0.35);
        this.playerRig.group.scale.setScalar(0.84);
      } else if (kind === 'rickshaw') {
        this.playerRig.group.position.set(0, 0.35, 0.22);
        this.playerRig.group.scale.setScalar(0.95);
      } else if (kind === 'motorcycle') {
        if (veh.variantName === 'yamaha_r15_v4') {
          this.playerRig.group.position.set(0, 0.29, -0.16);
        } else {
          this.playerRig.group.position.set(0, 0.26, -0.15);
        }
        this.playerRig.group.scale.setScalar(0.95);
      } else {
        this.playerRig.group.position.set(0, 0.24, -0.1);
        this.playerRig.group.scale.setScalar(0.95);
      }
      this.posePlayerInVehicle(kind, 0, 1, veh.variantName);
    }

    const minVehDist = kind === 'bus' || kind === 'truck' ? 8.5 : 5.8;
    if (this.camDist < minVehDist) {
      this.camDist = minVehDist;
    }
    this.emitHud();
  }

  public triggerHorn(): void {
    if (!this.drivingVehicleId) return;
    const veh = this.actors.getVehicleById(this.drivingVehicleId);
    if (!veh) return;
    if (veh.kind === 'rickshaw' || veh.kind === 'bicycle') {
      this.audio.playRickshawBell(2);
    } else {
      this.audio.playVehicleHorn(veh.kind, 2);
    }
  }

  public adjustCameraOrbit(dx: number, dy: number): void {
    const s = this.cameraSensitivity;
    this.camYaw -= dx * 0.0065 * s;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.005 * s, 0.12, 1.05);
  }

  public adjustCameraZoom(delta: number): void {
    this.camDist = THREE.MathUtils.clamp(this.camDist + delta, 2.2, 19.0);
  }

  public setCameraRotationVelocity(vx: number, vy: number): void {
    this.camOrbitVelX = vx;
    this.camOrbitVelY = vy;
  }

  public setTimePreset(preset: TimeOfDayPreset): void {
    this.timePreset = preset;
    if (preset === 'morning') this.timeOfDay = 0.28;
    else if (preset === 'afternoon') this.timeOfDay = 0.5;
    else if (preset === 'evening') this.timeOfDay = 0.74;
    else if (preset === 'night') this.timeOfDay = 0.94;
    this.emitHud();
  }

  public setWeather(weather: WeatherType, keepAuto = false): void {
    const preset = WEATHER_PRESETS[weather];
    this.weather = weather;
    if (!keepAuto) {
      this.weatherAutoCycle = false;
    }
    this.weatherTimer = getWeatherDurationSec(weather);
    this.lightningTimer = preset.lightningEnabled
      ? preset.lightningMinSec * 0.4 + Math.random() * 3.5
      : 12;
    this.emitHud();
  }

  public setWeatherAutoCycle(enabled: boolean): void {
    this.weatherAutoCycle = enabled;
    if (enabled && this.weatherTimer < 15) {
      this.weatherTimer = getWeatherDurationSec(this.weather);
    }
    this.emitHud();
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
    bengaliVoice.setMuted(muted);
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  private computePixelRatio(settings: GraphicsSettings): number {
    if (this.isSoftwareGl) return 1;
    const maxDpr = getMaxPixelRatioForQuality(settings.quality, this.isSoftwareGl);
    const baseRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
    const adaptiveScale = this.adaptivePerf.getPixelRatioScale();
    return Math.max(
      0.7,
      baseRatio * THREE.MathUtils.clamp(settings.renderScale, 0.65, 1.0) * adaptiveScale,
    );
  }

  public applyGraphicsSettings(settings: GraphicsSettings): void {
    this.graphics = { ...settings };
    this.adaptivePerf.reset();
    const pixelRatio = this.computePixelRatio(settings);
    this.appliedPixelRatio = pixelRatio;
    this.renderer.setPixelRatio(pixelRatio);

    this.mats.applyQualityTier(settings.quality);

    const allowShadows = !this.isSoftwareGl && settings.shadows && settings.quality !== 'low';
    this.renderer.shadowMap.enabled = allowShadows;
    this.sunLight.castShadow = allowShadows;
    this.shadowStride = allowShadows ? getShadowUpdateStride(settings.quality) : 0;
    this.renderer.shadowMap.autoUpdate = allowShadows && this.shadowStride === 1;
    if (allowShadows) this.renderer.shadowMap.needsUpdate = true;

    const isUltra = settings.quality === 'ultra';
    this.skyUniforms.uUltraSky.value = isUltra ? 1.0 : 0.0;
    if (this.ultraBounceLight) {
      this.ultraBounceLight.visible = isUltra && !this.isSoftwareGl;
    }

    if (allowShadows) {
      const maxTex = this.renderer.capabilities.maxTextureSize || 2048;
      const desiredRes = getShadowMapSizeForQuality(settings.quality, maxTex);
      if (this.sunLight.shadow.mapSize.width !== desiredRes) {
        this.sunLight.shadow.mapSize.set(desiredRes, desiredRes);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.sunLight.shadow.radius = isUltra ? 2.0 : settings.quality === 'high' ? 2.8 : 2.1;
      this.sunLight.shadow.bias = isUltra ? -0.00028 : -0.00035;
      this.sunLight.shadow.normalBias = isUltra ? 0.020 : 0.024;
      const d = isUltra ? 72 : settings.quality === 'high' ? 50 : 38;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }

    // Selective half-resolution HDR bloom on High/Ultra hardware GPUs; SMAA + AAA Grade strictly on Ultra
    this.postProcessingActive = isBloomEnabledForQuality(settings.quality, this.isSoftwareGl);
    if (this.postProcessingActive) {
      this.ensureComposer();
      if (this.composer && this.bloomPass) {
        const w = Math.max(1, this.container.clientWidth);
        const h = Math.max(1, this.container.clientHeight);
        this.composer.setPixelRatio(pixelRatio);
        this.composer.setSize(w, h);
        this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
        this.bloomPass.strength = isUltra ? 0.28 : 0.19;
        this.bloomPass.radius = isUltra ? 0.52 : 0.34;
        this.bloomPass.threshold = isUltra ? 0.86 : 0.96;
        if (this.smaaPass) this.smaaPass.enabled = isUltra;
        if (this.ultraGradePass) {
          this.ultraGradePass.enabled = isUltra;
          this.ultraGradePass.uniforms.uResolution.value.set(w * pixelRatio, h * pixelRatio);
        }
      }
    } else {
      if (this.smaaPass) this.smaaPass.enabled = false;
      if (this.ultraGradePass) this.ultraGradePass.enabled = false;
    }

    // Keep camera far clip generously past the enlarged Lalmai Hills ring and airport horizon
    this.camera.far = Math.max(isUltra ? 1550 : 1320, settings.viewDistance + 900);
    this.camera.updateProjectionMatrix();
    this.world.updateStreaming?.(this.playerPos.x, this.playerPos.z, settings.viewDistance);
    if (isUltra && !this.isSoftwareGl) {
      this.refreshEnvironmentProbe(true);
      this.refreshUltraCubeReflection(true);
    } else {
      if (this.envRenderTarget) {
        this.scene.environment = this.envRenderTarget.texture;
      }
      this.refreshEnvironmentProbe(true);
    }
  }

  public getGraphicsSettings(): GraphicsSettings {
    return { ...this.graphics };
  }

  public getLandmarks(): LandmarkMarker[] {
    return this.world.landmarks;
  }

  public getZones(): NeighborhoodZone[] {
    return this.world.zones;
  }

  public getBuildingFootprints(): MapBuildingFootprint[] {
    return this.world.buildingFootprints;
  }

  public setWaypoint(target: WaypointTarget | null): void {
    this.setWaypointInternal(target, false);
    this.emitHud();
  }

  private setWaypointInternal(target: WaypointTarget | null, _silent = false): void {
    this.waypoint = target;
    if (target) {
      const gy = this.getSurfaceHeightAt(target.x, target.z, 0);
      this.waypointBeacon.position.set(target.x, gy, target.z);
      this.waypointBeacon.visible = true;
    } else {
      this.waypointBeacon.visible = false;
    }
  }

  public closeShop(): void {
    this.activeShop = null;
    this.emitHud();
  }

  public buyItem(item: ShopItem): void {
    if (!this.debitMoney(item.price, item.nameEn || item.nameBn, 'shop', false).ok) {
      this.showToast(`Not enough cash! Need ${formatCash(item.price)}`);
      return;
    }
    if ((item.healthGain ?? 0) > 0) {
      this.health = Math.min(this.maxHealth, this.health + (item.healthGain ?? 0));
    }
    this.energy = Math.min(100, this.energy + item.energyGain);
    this.hunger = Math.min(100, this.hunger + item.hungerGain);
    this.audio.playPurchase();

    const kind = item.itemKind ?? 'consumable';
    if ((kind === 'clothing' || kind === 'accessory') && item.wardrobeSlot && item.equipValue) {
      if (!this.inventory.some((it) => it.id === item.id)) {
        this.inventory.push({
          id: item.id,
          nameBn: item.nameBn,
          nameEn: item.nameEn,
          itemKind: kind,
          quantity: 1,
          wardrobeSlot: item.wardrobeSlot,
          equipValue: item.equipValue,
        });
      }
      this.wardrobe = { ...this.wardrobe, [item.wardrobeSlot]: item.equipValue };
      applyPlayerWardrobe(this.playerRig, this.wardrobe);
      this.showToast(`পোশাক পরা হয়েছে: ${item.nameBn} (৳${item.price})`);
    } else if (kind === 'vehicle_part' && item.vehicleBoost) {
      if (this.drivingVehicleId) {
        const rt = this.ensureVehicleRuntime(this.drivingVehicleId);
        if (item.vehicleBoost === 'fuel') rt.fuel = 100;
        else rt.condition = 100;
        this.showToast(`${item.nameBn} ব্যবহার হয়েছে!`);
      } else {
        const existing = this.inventory.find((it) => it.id === item.id);
        if (existing) existing.quantity += 1;
        else {
          this.inventory.push({
            id: item.id,
            nameBn: item.nameBn,
            nameEn: item.nameEn,
            itemKind: kind,
            quantity: 1,
          });
        }
        this.showToast(`ব্যাগে রাখা হয়েছে: ${item.nameBn} (৳${item.price})`);
      }
    } else {
      this.showToast(`ক্রয় সম্পন্ন: ${item.nameBn} (৳${item.price})`);
    }
    this.emitHud();
  }

  public triggerInteract(): void {
    if (this.screen !== 'playing') return;

    if (this.storyMission.isInputLocked()) {
      if (this.storyMission.hasInteractiveDialogue()) {
        this.storyMission.advanceDialogue();
      }
      return;
    }

    if (this.missingBus.tryInteract()) {
      return;
    }

    if (this.lastSignal.tryInteract()) {
      return;
    }

    if (this.streetFood.isOpen()) {
      this.streetFood.close();
      return;
    }

    if (this.activeShop) {
      this.activeShop = null;
      this.emitHud();
      return;
    }

    if (this.isSitting) {
      this.isSitting = false;
      this.showToast('উঠে দাঁড়িয়েছেন · Stood up');
      this.emitHud();
      return;
    }

    const target = this.findNearestInteractable();
    if (!target) return;

    if (target.landmarkId && !this.discoveredLandmarks.has(target.landmarkId)) {
      this.discoveredLandmarks.add(target.landmarkId);
      this.creditMoney(75, `Discovered ${target.labelEn || target.labelBn}`, 'discovery', `landmark_${target.landmarkId}`);
      this.showToast(`নতুন স্থান: ${target.labelBn}`);
    }

    if (target.type === 'door' && target.interiorId) {
      if (this.drivingVehicleId) {
        this.showToast('প্রথমে গাড়ি থেকে নামুন · Exit vehicle first');
        return;
      }
      if (this.wantedStars >= 3) {
        this.showToast('পুলিশ পিছু নিয়েছে! এখন ভিতরে ঢোকা যাবে না');
        return;
      }
      this.interiorSystem.beginEnter(
        target.interiorId,
        this.playerPos.x,
        this.playerPos.z,
        this.playerYaw,
        this.camYaw,
      );
      this.emitHud();
      return;
    }

    if (target.type === 'interior_exit') {
      this.interiorSystem.beginExit();
      this.emitHud();
      return;
    }

    if (target.type === 'interior_object') {
      const res = this.interiorSystem.handleInteriorObject(target);
      if (res.heal) this.health = Math.min(this.maxHealth, this.health + res.heal);
      if (res.energy) this.energy = Math.min(100, this.energy + res.energy);
      if (res.hunger) this.hunger = Math.min(100, this.hunger + res.hunger);
      if (res.openWardrobe) {
        this.wardrobeOpenTrigger += 1;
      }
      this.showToast(res.toast);
      this.emitHud();
      return;
    }

    if (target.type === 'personal_garage') {
      this.openPersonalGarage();
      return;
    }

    if (target.type === 'aircraft' && target.aircraftId) {
      if (this.drivingVehicleId) {
        this.drivingVehicleId = null;
        this.drivingSpeed = 0;
        this.detachPlayerToWorld();
      }
      const res = this.airportSystem.boardAircraft(target.aircraftId);
      if (res.ok) {
        this.isSitting = false;
        this.playerRig.group.visible = false;
        this.flightTouchInput = {};
        this.showToast(`Boarding ${res.callsign} · ${res.modelName}`);
        this.emitHud();
      }
      return;
    }

    if (target.type === 'safe_house') {
      if (this.wantedStars >= 3) {
        this.showToast('পুলিশ পিছু নিয়েছে! আগে নিরাপদ দূরত্বে সরে যান');
        return;
      }
      this.health = this.maxHealth;
      this.energy = 100;
      this.hunger = Math.max(this.hunger, 82);
      this.sprintExhausted = false;
      this.audio.playPurchase();
      this.saveGame();
      this.showToast(`${target.labelBn}-এ বিশ্রাম ও গেম সেভ সম্পন্ন! (স্বাস্থ্য ও শক্তি ১০০%)`);
      this.emitHud();
      return;
    }

    if (target.type === 'turf_challenge' && target.territoryId) {
      this.startTurfChallenge(target.territoryId);
      return;
    }

    if (target.type === 'street_food') {
      this.activeShop = null;
      this.weaponShopOpen = false;
      this.streetFood.openVendor(target.vendorId);
      this.gangRivalry.onVisitedShopOrFood();
      return;
    }

    if (target.type === 'activity' && target.activityId) {
      this.startActivity(target.activityId);
      return;
    }

    if (target.type === 'service') {
      const targetVeh =
        (this.drivingVehicleId ? this.actors.getVehicleById(this.drivingVehicleId) : null) ??
        this.actors.findNearestVehicle(this.playerPos, 6.5);
      if (!targetVeh) {
        this.showToast('সার্ভিস নিতে কাছে কোনো গাড়ি বা বাইক রাখুন!');
        return;
      }
      const cost = target.serviceKind === 'repair' ? 90 : 60;
      const serviceLabel = target.serviceKind === 'repair' ? 'Vehicle Repair' : 'Vehicle Refuel';
      if (!this.debitMoney(cost, serviceLabel, 'service', false).ok) {
        this.showToast(`Not enough cash! Need ${formatCash(cost)}`);
        return;
      }
      const rt = this.ensureVehicleRuntime(targetVeh.id);
      if (target.serviceKind === 'repair') {
        rt.condition = 100;
        this.showToast('Vehicle repaired (100%)');
      } else {
        rt.fuel = 100;
        this.showToast('Tank refueled (100%)');
      }
      this.audio.playPurchase();
      this.emitHud();
      return;
    }

    if (target.type === 'weapon_shop') {
      this.weaponShopOpen = true;
      this.emitHud();
      return;
    }

    if (target.type === 'shop' && target.shopItems) {
      this.activeShop = {
        titleBn: target.shopTitleBn ?? target.labelBn,
        titleEn: target.shopTitleEn ?? target.labelEn,
        items: target.shopItems,
      };
      this.gangRivalry.onVisitedShopOrFood();
      this.emitHud();
      return;
    }

    if (target.type === 'bench') {
      this.playerPos.x = target.position.x;
      this.playerPos.z = target.position.z;
      this.playerYaw = target.seatRotationY ?? this.playerYaw;
      this.isSitting = true;
      this.energy = Math.min(100, this.energy + 12);
      this.emitHud();
      return;
    }

    if (target.type === 'npc' && target.dialogueLines && target.dialogueLines.length > 0) {
      const useContextual =
        target.npcRole &&
        (isRainWeather(this.weather) || this.weather === 'fog' || Math.random() < 0.32);
      const line = useContextual
        ? pickContextualGreeting(target.npcRole as import('./types').NpcRole, getDayPeriod(this.timeOfDay), this.weather)
        : target.dialogueLines[Math.floor(Math.random() * target.dialogueLines.length)];
      this.activeDialogue = {
        speaker: target.labelBn,
        bn: line.bn,
        en: line.en,
      };
      this.dialogueTimer = 5.5;
      this.gangRivalry.onTalkedToNpc(target.id);
      if (target.npcRole && target.npcRole !== 'police') {
        const tipAmount =
          target.npcRole === 'shopkeeper' || target.npcRole === 'vendor'
            ? 100
            : target.npcRole === 'driver' || target.npcRole === 'rickshaw_puller'
              ? 80
              : 60;
        this.creditMoney(
          tipAmount,
          `Friendly Chat · ${target.labelEn || target.labelBn}`,
          'activity',
          `npc_tip_${target.id}`,
        );
      }
      this.emitHud();
      return;
    }

    if (target.type === 'landmark') {
      this.emitHud();
    }
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastTimer = 2.0;
  }

  private findNearestInteractable(): InteractableTarget | null {
    let best: InteractableTarget | null = null;
    let bestDist = Infinity;

    const checkList = (list: InteractableTarget[]) => {
      for (const item of list) {
        if (this.drivingVehicleId && item.type !== 'service') continue;
        const d = Math.hypot(item.position.x - this.playerPos.x, item.position.z - this.playerPos.z);
        if (d <= item.radius && d < bestDist) {
          bestDist = d;
          best = item;
        }
      }
    };

    if (this.interiorSystem.isInside()) {
      checkList(this.interiorSystem.getInteractables());
      return best;
    }

    checkList(this.interiorSystem.getInteractables());
    checkList(this.world.interactables);
    checkList(this.streetFood.getInteractables());
    checkList(this.activityProps.interactables);
    checkList(
      this.gangVisuals.getInteractables(
        this.gangRivalry.getOwners(),
        this.gangRivalry.isRivalryUnlocked(),
        this.gangRivalry.getActiveTurfId(),
      ),
    );
    checkList(this.actors.npcInteractables);
    return best;
  }

  private getCurrentZone(): NeighborhoodZone {
    let closest = this.world.zones[0];
    let minDSq = Infinity;
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    for (let i = 0; i < this.world.zones.length; i++) {
      const z = this.world.zones[i];
      const dx = z.centerX - px;
      const dz = z.centerZ - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDSq) {
        minDSq = dSq;
        closest = z;
      }
    }
    return closest;
  }

  private getSurfaceHeightAt(x: number, z: number, currentY?: number): number {
    if (this.interiorSystem?.isInside()) return 0;
    let h = this.world.groundHeightAt(x, z);
    for (const r of this.world.ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const t =
          r.axis === 'z'
            ? (z - r.minZ) / Math.max(0.01, r.maxZ - r.minZ)
            : (x - r.minX) / Math.max(0.01, r.maxX - r.minX);
        const rh = THREE.MathUtils.lerp(r.yStart, r.yEnd, THREE.MathUtils.clamp(t, 0, 1));
        // Only climb onto surfaces within realistic step-up reach of currentY (prevents snapping onto overhead bridge from below!)
        if (currentY !== undefined && rh > currentY + 0.78) {
          continue;
        }
        if (rh > h) h = rh;
      }
    }
    return h;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      if (!this.externalRenderPaused) {
        if (!this.isSoftwareGl && this.screen === 'playing') {
          if (this.adaptivePerf.recordFrame(rawDt)) {
            const nextPr = this.computePixelRatio(this.graphics);
            if (Math.abs(nextPr - this.appliedPixelRatio) > 0.04) {
              this.appliedPixelRatio = nextPr;
              this.renderer.setPixelRatio(nextPr);
              this.composer?.setPixelRatio(nextPr);
            }
          }
        }
        this.updateSimulation(dt);
        if (this.sunLight.castShadow) {
          const adaptiveStride = this.adaptivePerf.getShadowStrideOverride();
          const effStride = Math.max(this.shadowStride, adaptiveStride);
          const wantAuto = effStride === 1;
          if (this.renderer.shadowMap.autoUpdate !== wantAuto) {
            this.renderer.shadowMap.autoUpdate = wantAuto;
          }
          if (effStride >= 2) {
            this.shadowFrameCounter++;
            if (this.shadowFrameCounter % effStride === 0) {
              this.renderer.shadowMap.needsUpdate = true;
            }
          }
        }
        // Periodically refresh real-time 360° CubeCamera reflections strictly in Ultra mode
        if (this.graphics.quality === 'ultra' && !this.isSoftwareGl && this.screen === 'playing') {
          this.ultraEnvFrameCounter++;
          if (this.ultraEnvFrameCounter % 24 === 0) {
            this.refreshUltraCubeReflection(false);
          }
        }
        const useComposer =
          this.postProcessingActive &&
          this.composer !== null &&
          (this.graphics.quality === 'ultra' || this.adaptivePerf.reliefLevel < 2) &&
          !this.isSoftwareGl;
        if (useComposer) {
          this.composer!.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateSimulation(dt: number): void {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    const simDt =
      this.phoneOpen && this.screen === 'playing' && !this.deathActive
        ? dt * 0.18
        : dt;

    this.elapsed += simDt;

    if (this.timePreset === 'auto' && this.screen === 'playing') {
      this.timeOfDay = (this.timeOfDay + simDt * 0.0037) % 1;
    }

    if (this.screen === 'playing' && this.weatherAutoCycle) {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.weather = pickNextWeather(this.weather);
        this.weatherTimer = getWeatherDurationSec(this.weather);
        const wp = WEATHER_PRESETS[this.weather];
        this.lightningTimer = wp.lightningEnabled
          ? wp.lightningMinSec * 0.5 + Math.random() * 4
          : 12;
        this.showToast(`${wp.labelBn} · ${wp.labelEn}`);
      }
    }

    this.interiorSystem.update(simDt, this.elapsed, this.playerPos.x, this.playerPos.z);
    if (!this.interiorSystem.isInside()) {
      this.personalGarage.update(simDt, this.playerPos.x, this.playerPos.z, this.personalGarageOpen);
      if (this.airportSystem.isFlying()) {
        const kbTurn =
          (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0) -
          (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0);
        const kbPitch =
          (this.heldKeys.has('Space') ? 1 : 0) -
          (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') ? 1 : 0);
        const kbThrDelta =
          (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
          (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
        const touch = this.flightTouchInput;
        this.airportSystem.setFlightInput({
          turn: touch.turn ? touch.turn : kbTurn,
          pitch: touch.pitch ? touch.pitch : kbPitch,
          throttleDelta: kbThrDelta,
          throttleTarget: kbThrDelta !== 0 ? undefined : touch.throttleTarget,
          brake: Boolean(touch.brake) || this.heldKeys.has('KeyB'),
        });
        if (kbThrDelta !== 0 && touch.throttleTarget !== undefined) {
          this.flightTouchInput = { ...touch, throttleTarget: undefined };
        }
      }
      this.airportSystem.update(
        simDt,
        this.elapsed,
        this.screen === 'playing',
        this.playerPos,
        Boolean(this.drivingVehicleId),
        Math.max(95, this.graphics.viewDistance * this.adaptivePerf.getViewDistanceScale()),
      );
      if (this.airportSystem.isFlying()) {
        const fp = this.airportSystem.getActivePosition();
        if (fp) {
          this.playerPos.set(fp.x, fp.y, fp.z);
          this.playerYaw = fp.yaw;
        }
      }
    }
    if (!this.interiorSystem.isInside()) {
      this.updateAtmosphereAndLighting(simDt);
      this.updateRainParticles(simDt);
    }

    if (this.punchBurstTimer > 0) {
      this.punchBurstTimer -= dt;
      if (this.punchBurstTimer <= 0) this.punchBurst.visible = false;
    }

    if (this.world.flagMesh) {
      this.world.flagMesh.rotation.y = Math.sin(this.elapsed * 3.2) * 0.14;
    }

    // Gentle wave bobbing on country boats (zero-GC indexed loop)
    const boats = this.world.boats;
    for (let idx = 0; idx < boats.length; idx++) {
      const b = boats[idx];
      b.position.y = -0.32 + Math.sin(this.elapsed * 1.8 + idx) * 0.04;
      b.rotation.z = Math.sin(this.elapsed * 1.4 + idx) * 0.035;
    }

    if (this.screen === 'paused') {
      this.audio.updatePoliceSiren(dt, 0, 999, false);
      return;
    }

    const safeDt = Math.max(0.004, dt);
    const pVx = this.drivingVehicleId
      ? Math.sin(this.playerYaw) * this.drivingSpeed
      : (this.playerPos.x - this.playerPrevX) / safeDt;
    const pVz = this.drivingVehicleId
      ? Math.cos(this.playerYaw) * this.drivingSpeed
      : (this.playerPos.z - this.playerPrevZ) / safeDt;
    this.playerPrevX = this.playerPos.x;
    this.playerPrevZ = this.playerPos.z;
    const pSpeed = this.drivingVehicleId ? Math.abs(this.drivingSpeed) : Math.hypot(pVx, pVz);

    if (!this.interiorSystem.isInside()) {
      this.actors.update(simDt, this.elapsed, this.playerPos, this.graphics.viewDistance, {
        playerDead: this.deathActive,
        playerDriving: Boolean(this.drivingVehicleId),
        playerSpeed: pSpeed,
        playerVx: pVx,
        playerVz: pVz,
        playerYaw: this.playerYaw,
        playerAttackingRecent: this.playElapsed - this.lastAttackAt < 1.35,
        wantedStars: this.drivingVehicleId ? 0 : this.wantedStars,
        playerGangCreated: this.playerGang.created,
        playerGangColorHex: this.playerGang.colorHex,
        rivalryUnlocked: this.gangRivalry.isRivalryUnlocked(),
        turfChallengeActive: this.gangRivalry.isTurfChallengeActive(),
        weather: this.weather,
        isRaining: this.curRainIntensity > 0.16,
        rainIntensity: this.curRainIntensity,
        windStrength: this.curWindStrength,
        timeOfDayNormalized: this.timeOfDay,
        onPlayerHit: (dmg, attackerNameBn, isPolice) => this.applyPlayerDamage(dmg, attackerNameBn, isPolice),
        onPoliceWitnessCrime: (heat, reasonBn) => this.addWantedHeat(heat, reasonBn),
        onArrestAttemptReady: (officerNameBn) => this.triggerPoliceArrest(officerNameBn),
        onPoliceWarning: (officerNameBn, warningNum) => this.handlePoliceWarning(officerNameBn, warningNum),
        onMinorCompliance: (officerNameBn) => this.handleMinorCompliance(officerNameBn),
        onPoliceProgressUpdate: (arrestProg, complyProg) => {
          this.policeArrestProgress = arrestProg;
          this.policeComplyProgress = complyProg;
        },
        onPoliceBatonEscalation: (officerNameBn) => {
          this.reportCrime('resist_warning', { reasonBn: `${officerNameBn}-এর সতর্কবার্তা অমান্য` });
        },
        onAmbientDialogue: (speaker, bn, en) => {
          if (
            !this.activeDialogue &&
            !this.activeShop &&
            !this.streetFood.isOpen() &&
            !this.weaponShopOpen &&
            !this.storyMission.isActive()
          ) {
            this.activeDialogue = { speaker, bn, en };
            this.dialogueTimer = 4.2;
          }
        },
        onNpcDefeatedByAlly: (_npcId, gangId) => {
          if (gangId && gangId !== 'green') {
            this.playerGang.reputation += 12;
            this.playerGang.rankLabelBn = computeGangRankLabel(this.playerGang.reputation);
            this.cityGangRep[gangId] = (this.cityGangRep[gangId] ?? 0) + 12;
          }
        },
      });
    }

    if (this.screen === 'title') {
      this.audio.updatePoliceSiren(dt, 0, 999, false);
      const panAngle = this.elapsed * 0.14;
      this.camera.position.set(
        Math.cos(panAngle) * 32,
        13.5 + Math.sin(this.elapsed * 0.3) * 1.4,
        Math.sin(panAngle) * 32,
      );
      this.camera.lookAt(0, 2.5, 0);
      return;
    }

    if (this.screen === 'playing') {
      this.playElapsed += dt;
      if (this.autoSaveEnabled && !this.deathActive && !this.phoneOpen) {
        this.autoSaveTimer -= dt;
        if (this.autoSaveTimer <= 0) {
          this.autoSaveTimer = 95;
          this.saveToSlot(AUTO_SLOT_ID, 'Auto Save', true);
        }
      }
      this.updateProjectiles(dt);

      if (this.arrestTimer > 0) {
        this.arrestTimer -= dt;
        if (this.arrestTimer <= 0) {
          this.arrestNotice = null;
        }
      }

      if (this.deathActive) {
        this.audio.updatePoliceSiren(dt, 0, 999, false);
        this.deathTimer += dt;
        animateCharacterRig(this.playerRig, 0, true, false, this.elapsed, dt, 0, true);
        if (this.deathTimer >= 4.5 && !this.deathRespawned) {
          this.completeHospitalRespawn();
        }
      } else {
        this.updateWantedSystem(dt);
        const nearestCarDist =
          this.wantedStars >= 2 ? this.actors.getNearestPoliceCarDistance(this.playerPos) : 999;
        this.audio.updatePoliceSiren(dt, this.wantedStars, nearestCarDist, true);
      }

      if (!this.deathActive && this.pendingHijackId) {
        this.pendingHijackTimer -= dt;
        if (this.pendingHijackTimer <= 0) {
          const veh = this.actors.getVehicleById(this.pendingHijackId);
          this.pendingHijackId = null;
          if (veh) {
            this.mountVehicleImmediate(veh.id, veh.kind, veh.labelBn, veh.labelEn);
          }
        }
      }
    }

    this.streetFood.update(dt, this.elapsed, this.playerPos);
    this.storyMission.update(dt, this.elapsed, {
      isPlaying: this.screen === 'playing',
      playerDead: this.deathActive,
      isDriving: Boolean(this.drivingVehicleId),
      inActivity:
        Boolean(this.activityManager.getActiveHud()) ||
        this.missingBus.isActive() ||
        this.lastSignal.isActive(),
      inStreetFood: this.streetFood.isOpen(),
      inShop: Boolean(this.activeShop) || this.weaponShopOpen,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
    });
    this.missingBus.update(dt, this.elapsed, {
      isPlaying: this.screen === 'playing',
      playerDead: this.deathActive,
      isDriving: Boolean(this.drivingVehicleId),
      inActivity: Boolean(this.activityManager.getActiveHud()),
      otherMissionActive: this.storyMission.isActive() || this.lastSignal.isActive(),
      inShop: Boolean(this.activeShop) || this.weaponShopOpen || this.streetFood.isOpen(),
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
    });
    this.lastSignal.update(
      dt,
      this.elapsed,
      this.playerRig,
      Boolean(this.activityManager.getActiveHud()) ||
        this.storyMission.isActive() ||
        this.missingBus.isActive() ||
        this.screen !== 'playing' ||
        this.deathActive,
    );
    this.gangRivalry.update(dt, this.playerPos.x, this.playerPos.z, this.playerYaw, {
      isPlaying: this.screen === 'playing',
      playerDead: this.deathActive,
      inActivity:
        Boolean(this.activityManager.getActiveHud()) ||
        this.storyMission.isActive() ||
        this.missingBus.isActive() ||
        this.lastSignal.isActive(),
      inStreetFood: this.streetFood.isOpen(),
      wantedStars: this.wantedStars,
    });
    this.gangVisuals.sync(
      this.gangRivalry.getOwners(),
      this.gangRivalry.getActiveTurfId(),
      this.gangRivalry.isRivalryUnlocked(),
      this.elapsed,
    );

    if (this.deathActive) {
      this.updateThirdPersonCamera(dt);
    } else if (this.streetFood.isOpen()) {
      this.streetFood.updateCamera(this.camera, dt);
    } else if (this.storyMission.isCinematicActive()) {
      animateCharacterRig(this.playerRig, 0, true, false, this.elapsed, dt);
      this.storyMission.updateCamera(this.camera, dt);
    } else if (this.missingBus.isCinematicActive()) {
      animateCharacterRig(this.playerRig, 0, true, false, this.elapsed, dt);
      this.missingBus.updateCamera(this.camera, dt);
    } else if (this.lastSignal.isCinematicActive()) {
      this.lastSignal.updateCamera(this.camera);
    } else if (
      this.storyMission.isInputLocked() ||
      this.missingBus.isInputLocked() ||
      this.lastSignal.isInputLocked()
    ) {
      animateCharacterRig(this.playerRig, 0, true, false, this.elapsed, dt);
      this.updateThirdPersonCamera(dt);
    } else if (this.phoneOpen) {
      if (this.drivingVehicleId) {
        this.drivingSpeed *= Math.max(0, 1 - dt * 5);
        this.posePlayerInVehicle(
          this.actors.getVehicleById(this.drivingVehicleId)?.kind ?? 'car',
          0,
          dt,
        );
      } else {
        setPlayerPhoneHeld(this.playerRig, true);
        animateCharacterRig(
          this.playerRig,
          0,
          this.isGrounded,
          this.isSitting,
          this.elapsed,
          dt,
          0,
          false,
          0,
          'browse_phone',
          false,
        );
      }
      this.updateThirdPersonCamera(dt);
    } else if (this.airportSystem.isFlying()) {
      this.airportSystem.applyFlightCamera(this.camera, dt);
    } else {
      if (this.drivingVehicleId) {
        this.updateDriving(dt);
      } else {
        this.updatePlayer(dt);
      }
      this.activityManager.update(dt, this.elapsed);
      this.updateThirdPersonCamera(dt);
    }

    if (!this.interiorSystem.isInside()) {
      this.streamTimer -= dt;
      if (this.streamTimer <= 0) {
        this.streamTimer = 0.28;
        const effectiveVd = Math.max(
          95,
          this.graphics.viewDistance * this.adaptivePerf.getViewDistanceScale(),
        );
        this.world.updateStreaming?.(this.playerPos.x, this.playerPos.z, effectiveVd);
      }
    }

    const zone = this.getCurrentZone();
    if (!this.discoveredZones.has(zone.id)) {
      this.discoveredZones.add(zone.id);
    }
    const isDaylight = this.timeOfDay > 0.22 && this.timeOfDay < 0.78;
    this.audio.update(dt, this.weather, zone.ambience, isDaylight, this.curRainIntensity, this.curWindStrength);

    if (!this.interiorSystem.isInside()) {
      this.landmarkCheckTimer -= dt;
      if (this.landmarkCheckTimer <= 0) {
        this.landmarkCheckTimer = 0.35;
        const px = this.playerPos.x;
        const pz = this.playerPos.z;
        for (let i = 0; i < this.world.landmarks.length; i++) {
          const lm = this.world.landmarks[i];
          if (!this.discoveredLandmarks.has(lm.id)) {
            const dx = lm.x - px;
            const dz = lm.z - pz;
            if (dx * dx + dz * dz < 90.25) {
              this.discoveredLandmarks.add(lm.id);
              this.creditMoney(75, `Discovered ${lm.nameEn || lm.nameBn}`, 'discovery', `landmark_${lm.id}`);
            }
          }
        }
      }
    }

    if (this.waypoint && this.waypointBeacon.visible) {
      this.waypointDiamond.rotation.y += dt * 2.4;
      this.waypointDiamond.position.y = 3.2 + Math.sin(this.elapsed * 3.5) * 0.35;
      const pulse = 1 + Math.sin(this.elapsed * 4.5) * 0.14;
      this.waypointRing.scale.setScalar(pulse);
      const wdx = this.waypoint.x - this.playerPos.x;
      const wdz = this.waypoint.z - this.playerPos.z;
      if (wdx * wdx + wdz * wdz < 30.25) {
        if (!this.activityManager.getActiveHud() && !this.storyMission.isActive()) {
          this.audio.playPurchase();
          this.waypoint = null;
          this.waypointBeacon.visible = false;
        }
      }
    }

    this.hunger = Math.max(10, this.hunger - dt * 0.22);
    if (this.isSitting) {
      this.energy = Math.min(100, this.energy + dt * 3.5);
    }

    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this.activeDialogue = null;
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.125;
      this.emitHud();
    }
  }

  private updateDriving(dt: number): void {
    this.playerMoveSpeed = 0;
    this.isPlayerSprinting = false;
    if (this.mobileSprint) this.mobileSprint = false;
    const veh = this.actors.getVehicleById(this.drivingVehicleId!);
    if (!veh) {
      this.drivingVehicleId = null;
      this.detachPlayerToWorld();
      return;
    }

    const rt = this.ensureVehicleRuntime(veh.id);
    const needsFuel = veh.kind !== 'bicycle' && veh.kind !== 'rickshaw';

    if (Math.abs(this.camOrbitVelX) > 0.01 || Math.abs(this.camOrbitVelY) > 0.01) {
      this.camYaw -= this.camOrbitVelX * dt * 2.1 * this.cameraSensitivity;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + this.camOrbitVelY * dt * 1.6 * this.cameraSensitivity,
        0.12,
        1.05,
      );
    }

    let throttle = -this.joyY;
    let steer = -this.joyX;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) throttle += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) throttle -= 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) steer += 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) steer -= 1;

    throttle = THREE.MathUtils.clamp(throttle, -1, 1);
    steer = THREE.MathUtils.clamp(steer, -1, 1);

    const canPower = (!needsFuel || (rt.engineOn && rt.fuel > 0));
    const effThrottle = canPower ? throttle : 0;

    if (needsFuel && rt.engineOn && Math.abs(this.drivingSpeed) > 0.8) {
      rt.fuel = Math.max(0, rt.fuel - dt * 0.24);
    }

    const condScale = 0.72 + (rt.condition / 100) * 0.28;
    const baseMaxSpd =
      veh.variantName === 'yamaha_r15_v4'
        ? 25.5
        : veh.variantName === 'cb_hornet_160r'
          ? 22.8
          : VEHICLE_MAX_SPEED[veh.kind];
    const maxSpd = baseMaxSpd * condScale;
    const prevSpeed = this.drivingSpeed;
    if (Math.abs(effThrottle) > 0.05) {
      const accel =
        effThrottle > 0
          ? veh.variantName === 'yamaha_r15_v4'
            ? 15.8
            : veh.variantName === 'cb_hornet_160r'
              ? 14.0
              : 13.5
          : 10.5;
      this.drivingSpeed = THREE.MathUtils.clamp(this.drivingSpeed + effThrottle * accel * dt, -maxSpd * 0.42, maxSpd);
    } else {
      this.drivingSpeed *= Math.exp(-3.2 * dt);
      if (Math.abs(this.drivingSpeed) < 0.08) this.drivingSpeed = 0;
    }

    // Steering proportional to forward/reverse speed
    if (Math.abs(this.drivingSpeed) > 0.25) {
      const turnDir = this.drivingSpeed >= 0 ? 1 : -1;
      const turnRate = 2.35 * Math.min(1, Math.abs(this.drivingSpeed) / 4.0);
      veh.model.group.rotation.y += steer * turnRate * turnDir * dt;
    }

    // Realistic Suspension Pitch (squat on throttle, nose dive on brake) & Body Roll
    const accelRate = (this.drivingSpeed - prevSpeed) / Math.max(0.005, dt);
    const targetPitch = THREE.MathUtils.clamp(-accelRate * 0.0048, -0.06, 0.06);
    const speedRatio = Math.min(1, Math.abs(this.drivingSpeed) / Math.max(1, maxSpd));
    const isTwoWheeler = veh.kind === 'motorcycle' || veh.kind === 'bicycle';
    const maxBikeLean =
      veh.variantName === 'yamaha_r15_v4'
        ? 0.40
        : veh.variantName === 'cb_hornet_160r'
          ? 0.36
          : 0.34;
    const targetRoll = isTwoWheeler
      ? THREE.MathUtils.clamp(-steer * maxBikeLean * speedRatio, -maxBikeLean, maxBikeLean)
      : THREE.MathUtils.clamp(steer * 0.075 * speedRatio, -0.08, 0.08);
    veh.suspPitch = THREE.MathUtils.lerp(veh.suspPitch, targetPitch, 1 - Math.exp(-10 * dt));
    veh.suspRoll = THREE.MathUtils.lerp(veh.suspRoll, targetRoll, 1 - Math.exp(-10 * dt));
    veh.model.bodyGroup.rotation.x = veh.suspPitch;
    veh.model.bodyGroup.rotation.z = veh.suspRoll;

    const yaw = veh.model.group.rotation.y;
    const vx = Math.sin(yaw) * this.drivingSpeed * dt;
    const vz = Math.cos(yaw) * this.drivingSpeed * dt;

    const curX = veh.model.group.position.x;
    const curZ = veh.model.group.position.z;
    const nextX = THREE.MathUtils.clamp(curX + vx, WORLD_BOUNDS.minX + 2, WORLD_BOUNDS.maxX - 2);
    const nextZ = THREE.MathUtils.clamp(curZ + vz, WORLD_BOUNDS.minZ + 2, WORLD_BOUNDS.maxZ - 2);

    const curGroundY = this.world.groundHeightAt(curX, curZ);
    const vehRadius = Math.max(veh.model.width * 0.48, 0.72);
    const res = this.resolveCollisions(curX, curZ, nextX, nextZ, vehRadius, curGroundY);
    if (res.x === curX && res.z === curZ) {
      if (Math.abs(this.drivingSpeed) > 6) {
        rt.condition = Math.max(20, rt.condition - 3.5);
        this.camShake = 0.14;
        if (Math.abs(this.drivingSpeed) > 10.5) {
          this.applyPlayerDamage(6, 'গাড়ি দুর্ঘটনা', false);
        }
      }
      this.drivingSpeed *= -0.25; // bump bounce
    }

    // Physical collision with police cruisers kept realistic, with zero wanted level or penalties
    if (this.wantedStars >= 2 && !this.drivingVehicleId) {
      const cPush = this.actors.getPoliceCruiserCollisionPush(res.x, res.z, vehRadius, veh.id);
      if (cPush.hit) {
        res.x = THREE.MathUtils.clamp(res.x + cPush.pushX, WORLD_BOUNDS.minX + 2, WORLD_BOUNDS.maxX - 2);
        res.z = THREE.MathUtils.clamp(res.z + cPush.pushZ, WORLD_BOUNDS.minZ + 2, WORLD_BOUNDS.maxZ - 2);
        rt.condition = Math.max(15, rt.condition - 2.5);
        this.camShake = Math.max(this.camShake, 0.18);
        this.drivingSpeed *= 0.42;
      }
    }

    // Physical bump feedback when hitting pedestrians at speed (zero police alert, wanted level, or penalty)
    if (Math.abs(this.drivingSpeed) > 4.6) {
      const hitPed = this.actors.checkVehicleHitNpc(res.x, res.z, this.drivingSpeed, vehRadius);
      if (hitPed) {
        this.camShake = Math.max(this.camShake, 0.14);
      }
    }

    const groundY = this.world.groundHeightAt(res.x, res.z);
    veh.model.group.position.set(res.x, groundY, res.z);

    // Spin wheels
    const wheelSpin = this.drivingSpeed * dt * 2.4;
    for (const w of veh.model.wheels) {
      w.rotation.x += wheelSpin;
    }

    // Realistic front steering knuckles + live headlights + brake lights + indicators
    if (veh.model.frontSteerPivots) {
      const steerTarget = THREE.MathUtils.clamp(steer * 0.42, -0.42, 0.42);
      for (const sp of veh.model.frontSteerPivots) {
        sp.rotation.y = THREE.MathUtils.lerp(sp.rotation.y, steerTarget, 1 - Math.exp(-12 * dt));
      }
    }
    if (veh.model.headlightMats) {
      const hlInt = rt.headlightsOn ? 1.85 : 0.35;
      for (const hm of veh.model.headlightMats) hm.emissiveIntensity = hlInt;
    }
    if (veh.model.brakeLightMats) {
      const braking = effThrottle < -0.1 || (this.drivingSpeed > 0.8 && accelRate < -2.2);
      const blInt = braking ? 2.4 : rt.headlightsOn ? 0.85 : 0.28;
      for (const bm of veh.model.brakeLightMats) bm.emissiveIntensity = blInt;
    }
    const blink = Math.floor(this.elapsed * 2.6) % 2 === 0;
    if (veh.model.leftIndicatorMats) {
      const on = rt.indicator === 'left' && blink;
      for (const im of veh.model.leftIndicatorMats) im.emissiveIntensity = on ? 2.1 : 0.08;
    }
    if (veh.model.rightIndicatorMats) {
      const on = rt.indicator === 'right' && blink;
      for (const im of veh.model.rightIndicatorMats) im.emissiveIntensity = on ? 2.1 : 0.08;
    }

    this.posePlayerInVehicle(veh.kind, steer, dt, veh.variantName);

    this.playerPos.set(res.x, groundY, res.z);
    this.playerYaw = yaw;
  }

  private updatePlayer(dt: number): void {
    if (Math.abs(this.camOrbitVelX) > 0.01 || Math.abs(this.camOrbitVelY) > 0.01) {
      this.camYaw -= this.camOrbitVelX * dt * 2.1 * this.cameraSensitivity;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + this.camOrbitVelY * dt * 1.6 * this.cameraSensitivity,
        0.12,
        1.05,
      );
    }
    if (this.heldKeys.has('KeyQ')) this.camYaw += dt * 1.9;

    if (this.punchTimer > 0) {
      this.punchTimer = Math.max(0, this.punchTimer - dt);
    }
    if (this.kickTimer > 0) {
      this.kickTimer = Math.max(0, this.kickTimer - dt);
    }

    let moveX = this.joyX;
    let moveY = -this.joyY;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveY += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveY -= 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveX += 1;

    const inputMag = Math.min(1, Math.hypot(moveX, moveY));

    if (this.isSitting && inputMag > 0.2) {
      this.isSitting = false;
    }

    if (this.energy <= 4) {
      this.sprintExhausted = true;
    } else if (this.energy >= 12) {
      this.sprintExhausted = false;
    }

    const sprintRequested =
      this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.mobileSprint;
    const wantsSprint =
      sprintRequested && this.energy > 4 && !this.sprintExhausted && !this.isSitting;
    const prevSprinting = this.isPlayerSprinting;
    this.isPlayerSprinting = wantsSprint && inputMag > 0.05;
    if (this.isPlayerSprinting !== prevSprinting) {
      this.hudEmitTimer = 0;
    }

    const targetSpeed = !this.isSitting && inputMag > 0.05 ? (wantsSprint ? 6.8 : 3.4) * inputMag : 0;
    if (targetSpeed === 0) {
      this.playerMoveSpeed = 0;
    } else {
      const blendRate = targetSpeed > this.playerMoveSpeed ? 12 : 15;
      this.playerMoveSpeed = THREE.MathUtils.lerp(
        this.playerMoveSpeed,
        targetSpeed,
        1 - Math.exp(-blendRate * dt),
      );
      if (Math.abs(targetSpeed - this.playerMoveSpeed) < 0.03) {
        this.playerMoveSpeed = targetSpeed;
      }
    }

    if (wantsSprint && inputMag > 0.2) {
      this.energy = Math.max(0, this.energy - dt * 4.5);
    } else if (!this.isSitting) {
      this.energy = Math.min(100, this.energy + dt * 1.8);
    }

    if (!this.isSitting && inputMag > 0.05) {
      const forwardX = -Math.sin(this.camYaw);
      const forwardZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const dirX = (forwardX * moveY + rightX * moveX) / Math.max(0.01, Math.hypot(moveX, moveY));
      const dirZ = (forwardZ * moveY + rightZ * moveX) / Math.max(0.01, Math.hypot(moveX, moveY));

      const nextX = this.playerPos.x + dirX * this.playerMoveSpeed * dt;
      const nextZ = this.playerPos.z + dirZ * this.playerMoveSpeed * dt;

      const resolved = this.resolveCollisions(this.playerPos.x, this.playerPos.z, nextX, nextZ, 0.42, this.playerPos.y);
      if (this.interiorSystem.isInside()) {
        this.playerPos.x = resolved.x;
        this.playerPos.z = resolved.z;
      } else {
        this.playerPos.x = THREE.MathUtils.clamp(resolved.x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
        this.playerPos.z = THREE.MathUtils.clamp(resolved.z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
      }

      const desiredYaw = Math.atan2(dirX, dirZ);
      let diff = desiredYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-14 * dt));

      if (this.isGrounded) {
        this.footstepTimer -= dt * (this.playerMoveSpeed > 4.6 ? 1.55 : 1.0);
        if (this.footstepTimer <= 0) {
          this.footstepTimer = 0.42;
          this.audio.playFootstep(!this.interiorSystem.isInside() && this.rainWetness > 0.25);
        }
      }
    }

    if (!this.interiorSystem.isInside()) {
      const vPush = this.actors.getVehicleAvoidancePush(this.playerPos.x, this.playerPos.z, null);
      if (vPush.hit && this.playerPos.y < 1.5) {
        this.playerPos.x += vPush.pushX;
        this.playerPos.z += vPush.pushZ;
      }
    }

    const floorY = this.getSurfaceHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);

    if (this.isGrounded) this.coyoteTimer = 0.1;
    else this.coyoteTimer -= dt;

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && !this.isSitting) {
      this.velY = 6.4;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
    }

    if (!this.isGrounded) {
      this.velY -= 18.5 * dt;
      this.playerPos.y += this.velY * dt;
      if (this.playerPos.y <= floorY) {
        this.playerPos.y = floorY;
        this.velY = 0;
        this.isGrounded = true;
      }
    } else if (this.playerPos.y - floorY > 0.35) {
      // Smoothly transition to gravity when stepping off an elevated ledge (e.g. bridge)
      this.isGrounded = false;
      this.velY = 0;
    } else {
      this.playerPos.y = floorY;
    }

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
    const punchProgress = this.punchTimer > 0 ? 1 - this.punchTimer / Math.max(0.28, (WEAPON_MAP[this.equippedWeaponId]?.cooldown ?? 0.3)) : 0;
    const kickProgress = this.kickTimer > 0 ? 1 - this.kickTimer / 0.32 : 0;
    animateCharacterRig(
      this.playerRig,
      this.playerMoveSpeed,
      this.isGrounded,
      this.isSitting,
      this.elapsed,
      dt,
      punchProgress,
      false,
      kickProgress,
      'none',
      this.isBlocking,
    );
  }

  private resolveCollisions(
    curX: number,
    curZ: number,
    targetX: number,
    targetZ: number,
    r: number,
    currentY = 0,
  ): { x: number; z: number } {
    let x = targetX;
    let z = curZ;

    if (this.interiorSystem?.isInside()) {
      const iCols = this.interiorSystem.getColliders();
      for (const c of iCols) {
        if (currentY + 0.15 < c.maxY && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
          x = curX;
          break;
        }
      }
      z = targetZ;
      for (const c of iCols) {
        if (currentY + 0.15 < c.maxY && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
          z = curZ;
          break;
        }
      }
      return { x, z };
    }

    const roadblockColliders = this.actors ? this.actors.getPoliceRoadblockColliders() : [];
    for (const c of this.world.colliders) {
      if (currentY + 0.15 < c.maxY && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        x = curX;
        break;
      }
    }
    if (x !== curX && roadblockColliders.length > 0) {
      for (const c of roadblockColliders) {
        if (currentY + 0.15 < c.maxY && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
          x = curX;
          break;
        }
      }
    }

    z = targetZ;
    for (const c of this.world.colliders) {
      if (currentY + 0.15 < c.maxY && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        z = curZ;
        break;
      }
    }
    if (z !== curZ && roadblockColliders.length > 0) {
      for (const c of roadblockColliders) {
        if (currentY + 0.15 < c.maxY && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
          z = curZ;
          break;
        }
      }
    }

    return { x, z };
  }

  private updateThirdPersonCamera(dt: number): void {
    const driveSpeedBoost = this.drivingVehicleId ? Math.min(9.5, Math.abs(this.drivingSpeed) * 0.42) : 0;
    const targetFov = this.activityManager.photoModeActive
      ? this.activityManager.getPhotoFov()
      : 54 + driveSpeedBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-7.5 * dt));
      this.camera.updateProjectionMatrix();
    }

    if (this.drivingVehicleId && this.vehicleCameraMode === 'cockpit') {
      const veh = this.actors.getVehicleById(this.drivingVehicleId);
      const yaw = veh ? veh.model.group.rotation.y : this.playerYaw;
      const eyeH = veh && (veh.kind === 'bus' || veh.kind === 'truck') ? 2.15 : 1.38;
      _camDesired.set(
        this.playerPos.x + Math.sin(yaw) * 0.35,
        this.playerPos.y + eyeH,
        this.playerPos.z + Math.cos(yaw) * 0.35,
      );
      _camTarget.set(
        this.playerPos.x + Math.sin(yaw) * 18,
        this.playerPos.y + eyeH - 0.35,
        this.playerPos.z + Math.cos(yaw) * 18,
      );
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-18 * dt));
      this.camera.lookAt(_camTarget);
    } else {
      const inside = this.interiorSystem.isInside();
      const effectiveDist = inside ? Math.min(this.camDist, 4.4) : this.camDist;
      const horizDist = Math.cos(this.camPitch) * effectiveDist;
      const vertDist = Math.sin(this.camPitch) * effectiveDist + (inside ? 1.2 : 1.48);

      // Subtle cinematic over-the-shoulder right offset on foot so KAIRO never blocks the road ahead
      const shoulderOffset = !inside && !this.drivingVehicleId ? 0.32 : 0;
      const rightX = Math.cos(this.camYaw) * shoulderOffset;
      const rightZ = -Math.sin(this.camYaw) * shoulderOffset;

      _camTarget.set(this.playerPos.x + rightX, this.playerPos.y + 1.42, this.playerPos.z + rightZ);
      _camDesired.set(
        this.playerPos.x + Math.sin(this.camYaw) * horizDist + rightX,
        Math.max(0.8, this.playerPos.y + vertDist),
        this.playerPos.z + Math.cos(this.camYaw) * horizDist + rightZ,
      );

      if (inside) {
        this.interiorSystem.clampCamera(_camDesired, _camTarget);
      } else {
        // Smoothly pull third-person camera forward if a tall building wall sits between player and camera
        _camRayDir.subVectors(_camDesired, _camTarget);
        const rayLen = _camRayDir.length();
        if (rayLen > 1.8) {
          let minHitT = 1.0;
          const ox = _camTarget.x;
          const oy = _camTarget.y;
          const oz = _camTarget.z;
          const dx = _camRayDir.x;
          const dy = _camRayDir.y;
          const dz = _camRayDir.z;
          const invDx = Math.abs(dx) > 1e-5 ? 1 / dx : 1e9;
          const invDy = Math.abs(dy) > 1e-5 ? 1 / dy : 1e9;
          const invDz = Math.abs(dz) > 1e-5 ? 1 / dz : 1e9;

          for (const c of this.world.colliders) {
            if (c.maxY <= 2.2) continue;
            const t1x = (c.minX - 0.35 - ox) * invDx;
            const t2x = (c.maxX + 0.35 - ox) * invDx;
            const t1z = (c.minZ - 0.35 - oz) * invDz;
            const t2z = (c.maxZ + 0.35 - oz) * invDz;
            const t1y = (-0.2 - oy) * invDy;
            const t2y = (c.maxY + 0.25 - oy) * invDy;

            const tmin = Math.max(Math.min(t1x, t2x), Math.min(t1y, t2y), Math.min(t1z, t2z));
            const tmax = Math.min(Math.max(t1x, t2x), Math.max(t1y, t2y), Math.max(t1z, t2z));
            if (tmax >= Math.max(0, tmin) && tmin > 0.05 && tmin < minHitT) {
              minHitT = tmin;
            }
          }
          if (minHitT < 1.0) {
            const safeDist = Math.max(1.8, rayLen * minHitT - 0.45);
            _camDesired.copy(_camTarget).addScaledVector(_camRayDir, safeDist / rayLen);
          }
        }
      }

      const damp = 1 - Math.exp(-12 * dt);
      this.camera.position.lerp(_camDesired, damp);

      if (this.camShake > 0.005) {
        this.camera.position.x += (Math.random() - 0.5) * this.camShake;
        this.camera.position.y += (Math.random() - 0.5) * this.camShake;
        this.camShake *= Math.exp(-14 * dt);
      }

      this.camera.lookAt(_camTarget);
    }
    this.skyDome.position.set(this.playerPos.x, 0, this.playerPos.z);

    // Snap directional shadow target cleanly to shadow-texel increments
    const shadowSpan = this.sunLight.shadow.camera.right - this.sunLight.shadow.camera.left;
    const texelSize = shadowSpan / Math.max(1, this.sunLight.shadow.mapSize.width);
    const snapStep = Math.max(0.02, texelSize * 2);
    const snapX = Math.round(this.playerPos.x / snapStep) * snapStep;
    const snapZ = Math.round(this.playerPos.z / snapStep) * snapStep;

    this.sunLight.target.position.set(snapX, 0, snapZ);
    const sunAngle = (this.timeOfDay - 0.25) * Math.PI * 2;
    const rawSin = Math.sin(sunAngle);
    const sunY = Math.max(16, rawSin * 68);
    const sunX = Math.cos(sunAngle) * 58;
    this.sunLight.position.set(snapX + sunX, sunY, snapZ + 28);
    this.fillLight.position.set(snapX - sunX * 0.6, 32, snapZ - 26);

    _sunDir.set(sunX, Math.max(4, rawSin * 68), 28).normalize();
    this.skyUniforms.sunDir.value.copy(_sunDir);
  }

  private triggerLightningBolt(intensity: number): void {
    this.lightningFlash = 1.0 * intensity;
    this.lightningBoltTimer = 0.22;
    const angle = Math.random() * Math.PI * 2;
    const dist = 125 + Math.random() * 85;
    let bx = this.playerPos.x + Math.cos(angle) * dist;
    let bz = this.playerPos.z + Math.sin(angle) * dist;
    let by = 110;
    const pts = this.lightningBoltPositions;
    for (let i = 0; i < 12; i++) {
      pts[i * 3 + 0] = bx;
      pts[i * 3 + 1] = by;
      pts[i * 3 + 2] = bz;
      bx += (Math.random() - 0.5) * 9.5;
      bz += (Math.random() - 0.5) * 9.5;
      by -= 9.8;
    }
    this.lightningBoltLine.geometry.attributes.position.needsUpdate = true;
    this.lightningBoltLine.visible = true;
    const delaySec = 0.18 + Math.random() * 0.75;
    this.audio.playThunder(intensity, delaySec);
  }

  private updateAtmosphereAndLighting(dt: number): void {
    const t = this.timeOfDay;
    const sunAngle = (t - 0.25) * Math.PI * 2;
    const dayFactor = THREE.MathUtils.clamp(Math.sin(sunAngle) * 1.35 + 0.25, 0, 1);
    const twilight = THREE.MathUtils.clamp(1 - Math.abs(Math.sin(sunAngle)) * 2.8, 0, 1);
    const nightStrength = THREE.MathUtils.clamp(1 - dayFactor * 1.4, 0, 1);

    const preset = WEATHER_PRESETS[this.weather];
    const smoothRate = 1 - Math.exp(-0.72 * dt);
    const damp = 1 - Math.exp(-1.55 * dt);

    // Smoothly interpolate all weather scalars so transitions never snap
    this.curCloudDarkness = THREE.MathUtils.lerp(this.curCloudDarkness, preset.cloudDarkness, smoothRate);
    this.curCloudSpeed = THREE.MathUtils.lerp(this.curCloudSpeed, preset.cloudSpeed, smoothRate);
    this.curSunDim = THREE.MathUtils.lerp(this.curSunDim, preset.sunDim, smoothRate);
    this.curHemiMult = THREE.MathUtils.lerp(this.curHemiMult, preset.hemiMult, smoothRate);
    this.curExposureMult = THREE.MathUtils.lerp(this.curExposureMult, preset.exposureMult, smoothRate);
    this.curRainIntensity = THREE.MathUtils.lerp(this.curRainIntensity, preset.rainIntensity, smoothRate);
    this.curWindStrength = THREE.MathUtils.lerp(this.curWindStrength, preset.windStrength, smoothRate);
    this.curPuddleOpacity = THREE.MathUtils.lerp(
      this.curPuddleOpacity,
      preset.puddleOpacity,
      1 - Math.exp(-(isRainWeather(this.weather) ? 0.55 : 0.14) * dt),
    );
    this.curFogNearFactor = THREE.MathUtils.lerp(this.curFogNearFactor, preset.fogNearFactor, smoothRate);
    this.curFogFarFactor = THREE.MathUtils.lerp(this.curFogFarFactor, preset.fogFarFactor, smoothRate);
    this.weatherCloudPhase += this.curCloudSpeed * dt;

    // GTA VI-inspired lighting palette: soft peach morning, vivid azure afternoon, amber-rose golden hour, moonlit indigo night
    const isMorning = t >= 0.2 && t < 0.42 ? 1 - Math.abs(t - 0.30) / 0.14 : 0;
    const morningGlow = THREE.MathUtils.clamp(isMorning, 0, 1);
    const eveningGlow = t >= 0.62 && t <= 0.84 ? 1 - Math.abs(t - 0.74) / 0.12 : 0;
    const sunsetGlow = THREE.MathUtils.clamp(eveningGlow, 0, 1);

    _skyColor.setRGB(
      0.04 + dayFactor * 0.42 + morningGlow * 0.34 + sunsetGlow * 0.56 + twilight * 0.22,
      0.06 + dayFactor * 0.58 + morningGlow * 0.16 + sunsetGlow * 0.14 + twilight * 0.08,
      0.14 + dayFactor * 0.68 + morningGlow * 0.05 - sunsetGlow * 0.18 - twilight * 0.06,
    );
    _skyZenith.setRGB(
      0.015 + dayFactor * 0.09 + sunsetGlow * 0.18 + twilight * 0.06,
      0.035 + dayFactor * 0.32 + sunsetGlow * 0.04 + morningGlow * 0.06,
      0.12 + dayFactor * 0.74 + sunsetGlow * 0.06,
    );
    _sunColor.setRGB(
      1.0,
      0.66 + dayFactor * 0.30 + morningGlow * 0.04 - sunsetGlow * 0.16,
      0.34 + dayFactor * 0.54 + morningGlow * 0.02 - sunsetGlow * 0.18,
    );

    if (preset.fogTintMix > 0.01) {
      _fogColor.setHex(preset.fogTintHex);
      _fogColor.multiplyScalar(0.28 + dayFactor * 0.72);
      _skyColor.lerp(_fogColor, preset.fogTintMix);
      _skyZenith.lerp(_fogColor, preset.fogTintMix * 0.82);
      _sunColor.lerp(_fogColor, preset.fogTintMix * 0.48);
    }

    // Lightning flash scheduling & double-pulse decay (Heavy Rain & Storm only)
    if (preset.lightningEnabled && this.screen === 'playing') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        const boltStrength = this.weather === 'storm' ? 0.85 + Math.random() * 0.15 : 0.62 + Math.random() * 0.25;
        this.triggerLightningBolt(boltStrength);
        this.lightningTimer =
          preset.lightningMinSec + Math.random() * (preset.lightningMaxSec - preset.lightningMinSec);
      }
    }
    if (this.lightningFlash > 0.005) {
      this.lightningFlash *= Math.exp(-6.8 * dt);
    } else {
      this.lightningFlash = 0;
    }
    if (this.lightningBoltTimer > 0) {
      this.lightningBoltTimer -= dt;
      const bm = this.lightningBoltLine.material as THREE.LineBasicMaterial;
      bm.opacity = Math.max(0, (this.lightningBoltTimer / 0.22) * 0.95);
      if (this.lightningBoltTimer <= 0) {
        this.lightningBoltLine.visible = false;
      }
    }

    _fogColor.copy(_skyColor);
    (this.scene.background as THREE.Color).lerp(_skyColor, damp);
    this.skyUniforms.bottomColor.value.lerp(_skyColor, damp);
    this.skyUniforms.topColor.value.lerp(_skyZenith, damp);
    this.skyUniforms.sunColor.value.copy(_sunColor);
    this.skyDome.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.skyUniforms.uTime.value = this.elapsed;
    this.skyUniforms.uNight.value = THREE.MathUtils.lerp(this.skyUniforms.uNight.value, nightStrength, damp);
    this.skyUniforms.uCloudCover.value = THREE.MathUtils.lerp(
      this.skyUniforms.uCloudCover.value,
      preset.cloudCover,
      smoothRate,
    );
    this.skyUniforms.uCloudDarkness.value = this.curCloudDarkness;
    this.skyUniforms.uCloudSpeed.value = this.weatherCloudPhase;
    this.skyUniforms.uLightning.value = this.lightningFlash;

    const isUltraLit = this.graphics.quality === 'ultra';
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.lerp(_fogColor, damp);
      const vd = this.graphics.viewDistance;
      this.scene.fog.near = Math.max(10, vd * (isUltraLit ? Math.max(0.68, this.curFogNearFactor + 0.14) : this.curFogNearFactor));
      this.scene.fog.far = Math.max(52, vd * (isUltraLit ? this.curFogFarFactor + 0.28 : this.curFogFarFactor) + (isUltraLit ? 280 : 195));
    }

    const flashLightBoost = this.lightningFlash * 2.5;
    this.sunLight.color.copy(_sunColor);
    this.sunLight.intensity =
      (0.32 + dayFactor * 2.85 + sunsetGlow * 0.55 + morningGlow * 0.35 + twilight * 0.25) *
        this.curSunDim *
        (isUltraLit ? 1.16 : 1.0) +
      flashLightBoost;

    _groundHemi.setHex(0x524532);
    this.hemiLight.color.copy(_skyColor).lerp(_whiteColor, isUltraLit ? 0.30 : 0.24);
    this.hemiLight.groundColor.copy(_groundHemi).lerp(_sunColor, sunsetGlow * (isUltraLit ? 0.28 : 0.14));
    this.hemiLight.intensity =
      (0.38 + dayFactor * 0.64) * this.curHemiMult * (isUltraLit ? 1.12 : 1.0) + this.lightningFlash * 0.9;
    this.fillLight.color.copy(_skyZenith).lerp(_whiteColor, 0.42);
    this.fillLight.intensity =
      (0.28 + dayFactor * 0.32 + sunsetGlow * 0.14) * (isUltraLit ? 1.24 : 1.0) + this.lightningFlash * 0.45;

    if (this.ultraBounceLight) {
      this.ultraBounceLight.visible = isUltraLit && !this.isSoftwareGl;
      if (this.ultraBounceLight.visible) {
        this.ultraBounceLight.position.set(this.playerPos.x + 1.5, this.playerPos.y + 1.6, this.playerPos.z + 1.5);
        this.ultraBounceLight.color.copy(_sunColor).lerp(_nightBounceColor, nightStrength * 0.8);
        this.ultraBounceLight.intensity =
          (0.45 + dayFactor * 0.65 + sunsetGlow * 0.85 + nightStrength * 0.45) * this.curSunDim;
      }
    }
    if (this.ultraGradePass && this.ultraGradePass.enabled) {
      this.ultraGradePass.uniforms.uWarmth.value = THREE.MathUtils.clamp(
        0.18 + sunsetGlow * 0.72 + morningGlow * 0.45,
        0,
        1,
      );
      this.ultraGradePass.uniforms.uNight.value = nightStrength;
    }

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
      this.renderer.toneMappingExposure,
      (1.02 + nightStrength * 0.16 + sunsetGlow * 0.08 + morningGlow * 0.05) *
        this.curExposureMult *
        (isUltraLit ? 1.07 : 1.0) +
        this.lightningFlash * 0.12,
      damp,
    );

    const stormDim = this.curCloudDarkness > 0.45 ? (this.curCloudDarkness - 0.45) * 0.9 : 0;
    const lampFactor = Math.min(1, nightStrength + stormDim);
    this.mats.streetLampGlow.emissiveIntensity = 0.08 + lampFactor * 2.4;
    this.mats.headlightGlow.emissiveIntensity = 0.16 + lampFactor * 2.1;
    this.mats.warmBulb.emissiveIntensity = 0.35 + lampFactor * 1.9;
    const nightLightsActive = lampFactor > 0.06;
    const allNightLights = this.world.nightLights;
    if (!nightLightsActive) {
      for (let i = 0; i < allNightLights.length; i++) {
        allNightLights[i].visible = false;
      }
    } else {
      // Distance-cull & cap active PointLights around the player so Android shaders stay cool & fast
      if (this.nightLightPool.length !== allNightLights.length) {
        this.nightLightPool = allNightLights.map((light) => ({ light, distSq: 0 }));
      }
      const px = this.playerPos.x;
      const pz = this.playerPos.z;
      const maxRangeSq = 62 * 62;
      this.lightSortTimer -= dt;
      const movedSq =
        (px - this.lastLightSortX) * (px - this.lastLightSortX) +
        (pz - this.lastLightSortZ) * (pz - this.lastLightSortZ);
      if (movedSq > 6.25 || this.lightSortTimer <= 0) {
        this.lastLightSortX = px;
        this.lastLightSortZ = pz;
        this.lightSortTimer = 0.25;
        for (let i = 0; i < this.nightLightPool.length; i++) {
          const entry = this.nightLightPool[i];
          const dx = entry.light.position.x - px;
          const dz = entry.light.position.z - pz;
          entry.distSq = dx * dx + dz * dz;
          entry.light.visible = false;
        }
        this.nightLightPool.sort((a, b) => a.distSq - b.distSq);
      }
      const budget = Math.max(
        2,
        getNightLightBudget(this.graphics.quality) + this.adaptivePerf.getNightLightOffset(),
      );
      const limit = Math.min(budget, this.nightLightPool.length);
      for (let i = 0; i < limit; i++) {
        const entry = this.nightLightPool[i];
        if (entry.distSq > maxRangeSq) break;
        const fade = Math.max(0, 1 - Math.sqrt(entry.distSq) / 62);
        entry.light.visible = true;
        entry.light.intensity = lampFactor * 1.95 * (0.35 + 0.65 * fade);
      }
    }

    const wetRate = isRainWeather(this.weather) ? 0.52 : 0.09;
    this.rainWetness = THREE.MathUtils.lerp(
      this.rainWetness,
      preset.wetnessTarget,
      1 - Math.exp(-wetRate * dt),
    );
    this.mats.updateDynamicState(this.elapsed, this.rainWetness, lampFactor, this.curRainIntensity, {
      sunDir: this.skyUniforms.sunDir.value,
      sunColor: this.skyUniforms.sunColor.value,
      skyTop: this.skyUniforms.topColor.value,
      skyHorizon: this.skyUniforms.bottomColor.value,
      nightStrength: this.skyUniforms.uNight.value,
      windStrength: this.curWindStrength,
      lightning: this.lightningFlash,
    });

    const wantPuddles = this.curPuddleOpacity > 0.025;
    if (wantPuddles || !this.puddlesHidden) {
      const puddles = this.world.puddleMeshes;
      const hasFlash = this.lightningFlash > 0.02;
      for (let i = 0; i < puddles.length; i++) {
        const p = puddles[i];
        const m = p.material as THREE.MeshPhysicalMaterial;
        m.opacity = this.curPuddleOpacity;
        if (hasFlash) {
          m.emissive.setRGB(0.5 * this.lightningFlash, 0.6 * this.lightningFlash, 0.85 * this.lightningFlash);
          m.emissiveIntensity = 0.65;
        } else if (m.emissiveIntensity !== 0) {
          m.emissiveIntensity = 0;
        }
        p.visible = wantPuddles;
      }
      this.puddlesHidden = !wantPuddles;
    }

    this.refreshEnvironmentProbe(false);
  }

  private updateRainParticles(dt: number): void {
    const active = this.curRainIntensity > 0.04;
    this.rainLines.visible = active;

    if (active) {
      const preset = WEATHER_PRESETS[this.weather];
      const densityScale = Math.min(1, this.curRainIntensity) * this.adaptivePerf.getRainScale();
      const activeCount = Math.floor(this.rainCount * this.graphics.rainDensity * densityScale);
      this.rainLines.geometry.setDrawRange(0, activeCount * 2);

      const rainMat = this.rainLines.material as THREE.LineBasicMaterial;
      rainMat.opacity = Math.min(0.66, 0.16 + this.curRainIntensity * 0.44);

      const fallSpeed = preset.rainSpeed * (0.72 + this.curRainIntensity * 0.28);
      const slantX = preset.rainSlantX * this.curWindStrength;
      const slantZ = preset.rainSlantZ * this.curWindStrength;
      const dropLenY = 0.62 + this.curRainIntensity * 0.32;
      const dropLenX = slantX * 0.065;
      const dropLenZ = slantZ * 0.065;

      const pos = this.rainPositions;
      const cx = this.camera.position.x;
      const cz = this.camera.position.z;

      for (let i = 0; i < activeCount; i++) {
        const idx = i * 6;
        pos[idx + 1] -= fallSpeed * dt;
        pos[idx + 4] -= fallSpeed * dt;
        pos[idx + 0] += slantX * dt;
        pos[idx + 3] += slantX * dt;
        pos[idx + 2] += slantZ * dt;
        pos[idx + 5] += slantZ * dt;

        if (pos[idx + 1] < 0) {
          const rx = cx + (Math.random() - 0.5) * 42;
          const ry = 14 + Math.random() * 9;
          const rz = cz + (Math.random() - 0.5) * 42;
          pos[idx + 0] = rx;
          pos[idx + 1] = ry;
          pos[idx + 2] = rz;
          pos[idx + 3] = rx + dropLenX;
          pos[idx + 4] = ry - dropLenY;
          pos[idx + 5] = rz + dropLenZ;
        }
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }

    // Wind-blown mist/debris streaks during heavy rain and storms
    const windVisible = this.curWindStrength > 0.42;
    this.windParticles.visible = windVisible;
    if (windVisible) {
      const wm = this.windParticles.material as THREE.PointsMaterial;
      wm.opacity = Math.min(0.42, (this.curWindStrength - 0.4) * 0.65);
      const wp = this.windPositions;
      const cx = this.camera.position.x;
      const cz = this.camera.position.z;
      const wxSpeed = -12.5 * this.curWindStrength;
      const wzSpeed = -3.8 * this.curWindStrength;
      for (let i = 0; i < this.windCount; i++) {
        const idx = i * 3;
        wp[idx + 0] += wxSpeed * dt;
        wp[idx + 2] += wzSpeed * dt;
        wp[idx + 1] += Math.sin(this.elapsed * 2.2 + i) * 0.45 * dt;
        if (Math.abs(wp[idx + 0] - cx) > 22 || Math.abs(wp[idx + 2] - cz) > 22) {
          wp[idx + 0] = cx + 16 + Math.random() * 6;
          wp[idx + 1] = 0.7 + Math.random() * 8.5;
          wp[idx + 2] = cz + (Math.random() - 0.5) * 32;
        }
      }
      this.windParticles.geometry.attributes.position.needsUpdate = true;
    }
  }

  private getTimeLabels(): { bn: string; en: string } {
    const t = this.timeOfDay;
    if (t >= 0.2 && t < 0.42) return { bn: 'সকাল', en: 'Morning' };
    if (t >= 0.42 && t < 0.68) return { bn: 'দুপুর / বিকেল', en: 'Afternoon' };
    if (t >= 0.68 && t < 0.81) return { bn: 'সন্ধ্যা', en: 'Evening' };
    return { bn: 'রাত', en: 'Night' };
  }

  private emitHud(): void {
    const zone = this.getCurrentZone();
    const timeLabels = this.getTimeLabels();
    const nearby = this.findNearestInteractable();
    const nearbyVeh = this.drivingVehicleId ? null : this.actors.findNearestVehicle(this.playerPos, 3.8);
    const activeVeh = this.drivingVehicleId ? this.actors.getVehicleById(this.drivingVehicleId) : null;
    const activeRt = activeVeh ? this.ensureVehicleRuntime(activeVeh.id) : null;
    const activeAct = this.activityManager.getActiveHud();
    const wantsSprint = !this.drivingVehicleId && !this.isSitting && this.isPlayerSprinting;

    const nearbyRecruit =
      !this.drivingVehicleId && !this.deathActive
        ? this.actors.findNearestRecruitableNpc(
            this.playerPos,
            this.playerGang.created,
            this.playerGang.members.length,
            this.playerGang.maxMembers,
          )
        : null;
    const wantedTier = getWantedTierInfo(this.wantedStars);
    const evadeThreshold = Math.max(9, wantedTier.evadeDuration * 0.55);
    const policeCounts = this.wantedStars > 0 ? this.actors.getActivePoliceCounts() : { cars: 0, officers: 0, roadblocks: 0 };
    const deathPhase =
      this.deathTimer < 1.1 ? 'fade' : this.deathTimer < 3.9 ? 'headline' : 'respawning';

    this.onHudUpdate({
      x: this.playerPos.x,
      z: this.playerPos.z,
      yaw: this.playerYaw,
      camYaw: this.camYaw,
      zoneNameBn: zone.nameBn,
      zoneNameEn: zone.nameEn,
      timeOfDayNormalized: this.timeOfDay,
      timeLabelBn: timeLabels.bn,
      timeLabelEn: timeLabels.en,
      weather: this.weather,
      weatherInfo: buildWeatherHudState(
        this.weather,
        this.timeOfDay,
        this.rainWetness,
        this.weatherAutoCycle,
        this.weatherTimer,
        this.curWindStrength,
      ),
      taka: Math.round(this.taka),
      energy: Math.round(this.energy),
      hunger: Math.round(this.hunger),
      xp: Math.round(this.xp),
      level: this.level,
      xpToNext: this.getXpThresholdForLevel(this.level),
      isSitting: this.isSitting,
      isSprinting: wantsSprint,
      drivingVehicle:
        activeVeh && activeRt
          ? {
              id: activeVeh.id,
              kind: activeVeh.kind,
              variantName: activeVeh.variantName,
              labelBn: activeVeh.labelBn,
              labelEn: activeVeh.labelEn,
              speedKmh: Math.round(Math.abs(this.drivingSpeed) * 3.6),
              fuel: Math.round(activeRt.fuel),
              condition: Math.round(activeRt.condition),
              engineOn: activeRt.engineOn,
              headlightsOn: activeRt.headlightsOn,
              indicator: activeRt.indicator,
              cameraMode: this.vehicleCameraMode,
              isTaxiActive: activeAct?.category === 'taxi',
            }
          : null,
      nearbyVehicle: nearbyVeh,
      nearbyInteractable: nearby,
      activeDialogue: this.activeDialogue,
      activeShop: this.activeShop,
      discoveredLandmarks: Array.from(this.discoveredLandmarks),
      discoveredZones: Array.from(this.discoveredZones),
      collectiblesFound: Array.from(this.collectiblesFound),
      completedActivities: Array.from(this.completedActivities),
      achievementIds: Array.from(this.achievementIds),
      inventory: [...this.inventory],
      wardrobe: { ...this.wardrobe },
      fishCollection: [...this.fishCollection],
      photosCount: this.activityManager.getSavedPhotos().length,
      activeActivity: activeAct ? { ...activeAct } : null,
      photoModeActive: this.activityManager.photoModeActive,
      waypoint: this.waypoint,
      toastMessage: this.toastMessage,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      armor: Math.round(this.armor),
      maxArmor: this.maxArmor,
      isBlocking: this.isBlocking,
      wanted: {
        stars: this.wantedStars,
        heat: Math.round(this.wantedHeat),
        tier: wantedTier.tier,
        tierLabelBn: wantedTier.labelBn,
        evading: this.wantedEvading,
        evadeProgress: this.wantedEvading
          ? Math.min(1, this.wantedEvadeTimer / Math.max(1, evadeThreshold))
          : 0,
        reasonBn: this.wantedReasonBn,
        warningsGiven: this.crimeTracker.warningsGiven,
        arrestProgress: this.policeArrestProgress,
        complyProgress: this.policeComplyProgress,
        activeCars: policeCounts.cars,
        activeOfficers: policeCounts.officers,
        activeRoadblocks: policeCounts.roadblocks,
        blips: this.actors.getPoliceRadarBlips(this.wantedStars),
      },
      equippedWeaponId: this.equippedWeaponId,
      ownedWeaponIds: Array.from(this.ownedWeaponIds),
      weaponAmmo: { ...this.weaponAmmo },
      targetNpc: this.storyMission.getTargetNpcHud(this.playerPos) ?? this.actors.getTargetNpcHud(this.playerPos),
      playerGang: {
        ...this.playerGang,
        members: [...this.playerGang.members],
      },
      cityGangs: CITY_GANGS_DEFAULT.map((g) => ({
        ...g,
        reputation: this.cityGangRep[g.id] ?? 0,
        controlledCount: this.gangRivalry.getCounts()[g.id] ?? 0,
      })),
      gangSystem: this.gangRivalry.getHudState(
        this.playerPos.x,
        this.playerPos.z,
        this.actors.getGangRadarBlips().slice(),
      ),
      deathScreen: {
        active: this.deathActive,
        phase: deathPhase,
        fadeOpacity: this.deathActive ? Math.min(0.88, this.deathTimer * 0.9) : 0,
      },
      arrestNotice: this.arrestNotice ? { ...this.arrestNotice } : null,
      nearbyRecruitNpc: nearbyRecruit,
      weaponShopOpen: this.weaponShopOpen,
      streetFood: this.streetFood.getHudState(),
      storyMission: this.storyMission.getHudState(
        this.playerPos.x,
        this.playerPos.z,
        Boolean(activeAct) || this.missingBus.isActive() || this.lastSignal.isActive(),
      ),
      missingBus: this.missingBus.getHudState(
        this.playerPos.x,
        this.playerPos.z,
        Boolean(activeAct) || this.storyMission.isActive() || this.lastSignal.isActive(),
      ),
      lastSignal: this.lastSignal.getHudState(),
      interior: this.interiorSystem.getHudState(),
      money: this.moneyWallet.getHudState(),
      personalGarage: this.personalGarage.getHudState(
        this.personalGarageOpen,
        this.drivingVehicleId ? (this.actors.getVehicleById(this.drivingVehicleId)?.variantName ?? null) : null,
      ),
      wardrobeOpenTrigger: this.wardrobeOpenTrigger,
      flight: this.airportSystem.getFlightHudState(),
    });
  }

  public setFlightTouchInput(input: Partial<FlightInputState>): void {
    this.flightTouchInput = { ...this.flightTouchInput, ...input };
  }

  public toggleFlightGear(): void {
    const down = this.airportSystem.toggleGear();
    this.showToast(down ? 'Landing Gear: DOWN' : 'Landing Gear: UP');
    this.emitHud();
  }

  public toggleFlightCamera(): void {
    const view = this.airportSystem.toggleCameraView();
    this.showToast(view === 'cockpit' ? 'Camera: Cockpit' : 'Camera: Chase');
    this.emitHud();
  }

  public exitFlightAircraft(): void {
    const exit = this.airportSystem.exitAircraft();
    if (!exit) {
      this.showToast('Land gently before exiting aircraft');
      return;
    }
    this.playerPos.set(exit.x, 0, exit.z);
    this.playerYaw = exit.yaw;
    this.playerRig.group.position.set(exit.x, 0, exit.z);
    this.playerRig.group.rotation.y = exit.yaw;
    this.playerRig.group.visible = true;
    this.flightTouchInput = {};
    this.showToast('Exited aircraft');
    this.emitHud();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.interiorSystem.dispose();
    this.personalGarage.dispose();
    this.airportSystem.dispose();
    this.gangVisuals.dispose();
    this.storyMission.dispose();
    this.missingBus.dispose();
    this.lastSignal.dispose();
    this.streetFood.dispose();
    this.activityProps.dispose();
    this.audio.dispose();
    this.actors.dispose();
    this.world.dispose();
    this.mats.dispose();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.windParticles.geometry.dispose();
    (this.windParticles.material as THREE.Material).dispose();
    this.lightningBoltLine.geometry.dispose();
    (this.lightningBoltLine.material as THREE.Material).dispose();
    this.punchBurst.geometry.dispose();
    (this.punchBurst.material as THREE.Material).dispose();
    for (const p of this.projectilePool) {
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    }
    this.blastRingMesh.geometry.dispose();
    (this.blastRingMesh.material as THREE.Material).dispose();
    this.waypointBeacon.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
    this.sunLight.shadow.map?.dispose();
    this.envScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          for (const m of obj.material) m.dispose();
        } else {
          obj.material.dispose();
        }
      }
    });
    this.envSkyMat.dispose();
    this.envGroundMat.dispose();
    this.envCityBandMat.dispose();
    this.envSunMat.dispose();
    this.envRenderTarget?.dispose();
    this.ultraPmremRt?.dispose();
    this.ultraCubeRt?.dispose();
    this.pmremGenerator.dispose();
    this.bloomPass?.dispose();
    this.smaaPass?.dispose();
    this.ultraGradePass?.dispose();
    this.composer?.dispose();
    this.nightLightPool.length = 0;
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
