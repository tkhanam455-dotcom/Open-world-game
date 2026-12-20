import * as THREE from 'three';
import { DhakaAudioEngine } from '../audio';
import { animateCharacterRig, CharacterRig } from '../models';
import {
  ActiveActivityHudState,
  CaughtFishRecord,
  FishingPhase,
  FootballMode,
  PhotoFilterId,
  SavedPhotoEntry,
  WaypointTarget,
} from '../types';
import {
  ACHIEVEMENTS,
  ACTIVITY_CATALOG,
  FISH_SPECIES,
  PHOTO_CHALLENGES,
} from './activityCatalog';
import { WorldActivityProps } from './worldActivityProps';

const PHOTOS_STORAGE_KEY = 'bangladeshi_city_photos_v1';

export interface ActivityHost {
  scene: THREE.Scene;
  audio: DhakaAudioEngine;
  props: WorldActivityProps;
  playerRig: CharacterRig;
  playerPos: THREE.Vector3;
  getPlayerYaw: () => number;
  setPlayerPos: (x: number, z: number, yaw?: number) => void;
  getDrivingInfo: () => {
    vehicleId: string;
    kind: string;
    speedKmh: number;
    yaw: number;
  } | null;
  forceExitVehicle: () => void;
  triggerDoorOpen?: () => void;
  setWaypoint: (wp: WaypointTarget | null, silent?: boolean) => void;
  awardReward: (taka: number, xp: number, label?: string) => void;
  showToast: (msg: string) => void;
  onUnlockAchievement: (id: string) => void;
  onMarkCompleted: (activityId: string) => void;
  onCollectToken: (tokenId: string) => void;
  onCatchFish: (record: CaughtFishRecord) => void;
}

interface RoutePt {
  x: number;
  z: number;
}

const RACE_TRACKS: Record<string, { nameBn: string; laps: number; pts: RoutePt[] }> = {
  race_city_circuit: {
    nameBn: 'সদর সিটি সার্কিট',
    laps: 2,
    pts: [
      { x: 0, z: 18 },
      { x: 0, z: -58 },
      { x: 62, z: -58 },
      { x: 62, z: 58 },
      { x: 0, z: 58 },
    ],
  },
  race_highway_sprint: {
    nameBn: 'উত্তর হাইওয়ে স্প্রিন্ট',
    laps: 1,
    pts: [
      { x: 0, z: -24 },
      { x: 0, z: -78 },
      { x: 0, z: -128 },
      { x: 14, z: -162 },
    ],
  },
  race_east_slalom: {
    nameBn: 'পূর্ব বাণিজ্যিক স্লালম',
    laps: 1,
    pts: [
      { x: 145, z: -18 },
      { x: 145, z: -90 },
      { x: 145, z: -145 },
      { x: 62, z: -145 },
      { x: 62, z: -58 },
      { x: 145, z: -58 },
    ],
  },
};

const DELIVERY_JOBS: Record<
  string,
  { itemNameBn: string; pickupNameBn: string; px: number; pz: number; dropoffNameBn: string; dx: number; dz: number; timeSec: number }
> = {
  delivery_tehari_express: {
    itemNameBn: 'গরম বিফ তেহারি বক্স',
    pickupNameBn: 'নবাবী বিরিয়ানি রেস্তোরাঁ',
    px: -30,
    pz: -116,
    dropoffNameBn: 'মামার চায়ের দোকান (সদর)',
    dx: 16,
    dz: 12,
    timeSec: 110,
  },
  delivery_fruit_crate: {
    itemNameBn: 'হিমসাগর আমের ঝুড়ি',
    pickupNameBn: 'দক্ষিণ ফল আড়ত',
    px: -92,
    pz: 110,
    dropoffNameBn: 'গোল্ডেন বেকারি',
    dx: 34,
    dz: -116,
    timeSec: 150,
  },
  delivery_medical_pack: {
    itemNameBn: 'জরুরি মেডিকেল পার্সেল',
    pickupNameBn: 'সিটি জেনারেল হাসপাতাল',
    px: 170,
    pz: -28,
    dropoffNameBn: 'পশ্চিম পাড়া স্কুল মোড়',
    dx: -38,
    dz: 16,
    timeSec: 150,
  },
};

const PARKING_SPOTS: Record<string, { zoneNameBn: string; style: 'parallel' | 'reverse' | 'precision'; x: number; z: number; yaw: number }> = {
  parking_bus_terminal: { zoneNameBn: 'বাস টার্মিনাল বে', style: 'precision', x: 22, z: -162, yaw: Math.PI / 2 },
  parking_hospital_bay: { zoneNameBn: 'হাসপাতাল ইমার্জেন্সি বে', style: 'reverse', x: 165, z: -24, yaw: -Math.PI / 2 },
  parking_metro_parallel: { zoneNameBn: 'মেট্রো মার্কেট পার্কিং', style: 'parallel', x: 92, z: -32, yaw: 0 },
};

const TAXI_DESTINATIONS: { nameBn: string; nameEn: string; x: number; z: number }[] = [
  { nameBn: 'সদর বাজার মোড়', nameEn: 'Sadar Bazaar', x: 12, z: 14 },
  { nameBn: 'বড় দীঘি পার্ক', nameEn: 'Boro Dighi Park', x: 32, z: 24 },
  { nameBn: 'দক্ষিণ পুকুরপাড়', nameEn: 'South Pondside', x: 34, z: 62 },
  { nameBn: 'টাউন হল প্লাজা', nameEn: 'Town Hall Plaza', x: 28, z: -38 },
  { nameBn: 'কুমিল্লা বাস টার্মিনাল', nameEn: 'Bus Terminal', x: 14, z: -76 },
  { nameBn: 'মেট্রো সুপার মার্কেট', nameEn: 'Metro Market', x: 94, z: -34 },
  { nameBn: 'সিটি জেনারেল হাসপাতাল', nameEn: 'City Hospital', x: 168, z: -26 },
  { nameBn: 'আন্তঃজেলা বাস টার্মিনাল', nameEn: 'North Terminal', x: 24, z: -162 },
  { nameBn: 'সবুজ গ্রাম মোড়', nameEn: 'Green Village', x: -72, z: 12 },
];

const TAXI_PASSENGERS = ['তানভীর', 'রিনা আপু', 'সজল', 'নাফিসা', 'কামাল ভাই', 'ফারহানা'];

const _tmpVec = new THREE.Vector3();

export class OpenWorldActivityManager {
  private host: ActivityHost;
  private activeId: string | null = null;
  private hudState: ActiveActivityHudState | null = null;

  // Football runtime
  private pitchCenter = { x: 182, z: -104 };
  private ballPos = new THREE.Vector3();
  private ballVel = new THREE.Vector3();
  private footballAiPos: { x: number; z: number; homeX: number; homeZ: number }[] = [];
  private footballResetCooldown = 0;

  // Fishing runtime
  private fishingTimer = 0;
  private fishingSpot = { x: 42, z: 16, waterX: 46, waterZ: 22 };

  // Racing runtime
  private raceTrackPts: RoutePt[] = [];
  private rivalStates: { lap: number; cp: number; x: number; z: number; yaw: number; speed: number }[] = [];
  private raceLastCountdownWhole = 4;

  // Taxi runtime
  private taxiPickup = { x: 8, z: 16, nameBn: 'সদর মোড়' };
  private taxiDrop = { x: 24, z: -162, nameBn: 'বাস টার্মিনাল' };
  private taxiAnimTimer = 0;
  private taxiExitTarget = { x: 0, z: 0 };
  private taxiRidesCompleted = 0;

  // Parking runtime
  private parkTarget = { x: 22, z: -162, yaw: 0 };
  private parkHoldTimer = 0;
  private parkWasOutside = true;

  // Photo mode runtime
  public photoModeActive = false;
  private photoFilter: PhotoFilterId = 'natural';
  private photoFov = 54;
  private photoDof = 0;
  private savedPhotos: SavedPhotoEntry[] = [];

  constructor(host: ActivityHost) {
    this.host = host;
    this.savedPhotos = this.loadPhotosFromStorage();
    for (let i = 0; i < 14; i++) {
      this.footballAiPos.push({ x: 0, z: 0, homeX: 0, homeZ: 0 });
    }
  }

  private loadPhotosFromStorage(): SavedPhotoEntry[] {
    try {
      const raw = localStorage.getItem(PHOTOS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, 18) : [];
    } catch {
      return [];
    }
  }

  private persistPhotos(): void {
    try {
      localStorage.setItem(PHOTOS_STORAGE_KEY, JSON.stringify(this.savedPhotos.slice(0, 18)));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }

  public getSavedPhotos(): SavedPhotoEntry[] {
    return this.savedPhotos;
  }

  public syncCollectedTokens(foundIds: string[]): void {
    const set = new Set(foundIds);
    for (const tok of this.host.props.tokens) {
      tok.collected = set.has(tok.id);
      tok.mesh.visible = !tok.collected;
    }
  }

  public getActiveHud(): ActiveActivityHudState | null {
    return this.hudState;
  }

  public getPhotoFov(): number {
    return this.photoFov;
  }

  public togglePhotoMode(force?: boolean): void {
    const next = force !== undefined ? force : !this.photoModeActive;
    this.photoModeActive = next;
    if (next && !this.activeId) {
      this.activeId = 'photo_safari';
      this.hudState = {
        id: 'photo_safari',
        category: 'photography',
        titleBn: 'সিটি ফটোগ্রাফি ক্যামেরা',
        titleEn: 'Photo Mode',
        statusLine: 'ফ্রেম ঠিক করে ছবি তুলুন · Frame landmark & capture',
        photography: {
          filter: this.photoFilter,
          fov: this.photoFov,
          dofBlur: this.photoDof,
          nearestSubjectBn: null,
          nearestChallengeId: null,
          inFrame: false,
        },
      };
    } else if (!next && this.activeId === 'photo_safari') {
      this.activeId = null;
      this.hudState = null;
    }
  }

  public setPhotoConfig(opts: { filter?: PhotoFilterId; fov?: number; dof?: number }): void {
    if (opts.filter) this.photoFilter = opts.filter;
    if (typeof opts.fov === 'number') this.photoFov = THREE.MathUtils.clamp(opts.fov, 28, 82);
    if (typeof opts.dof === 'number') this.photoDof = THREE.MathUtils.clamp(opts.dof, 0, 6);
    if (this.hudState?.photography) {
      this.hudState.photography.filter = this.photoFilter;
      this.hudState.photography.fov = this.photoFov;
      this.hudState.photography.dofBlur = this.photoDof;
    }
  }

  public capturePhoto(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    postProcessRender?: () => void,
  ): SavedPhotoEntry | null {
    if (postProcessRender) {
      postProcessRender();
    } else {
      renderer.render(scene, camera);
    }

    const canvas = renderer.domElement;
    // Downscale into clean 960x540 snapshot so localStorage never overflows
    const snap = document.createElement('canvas');
    snap.width = 720;
    snap.height = 405;
    const ctx = snap.getContext('2d');
    if (!ctx) return null;

    if (this.photoFilter === 'cinema') ctx.filter = 'contrast(1.18) saturate(1.12) sepia(0.14)';
    else if (this.photoFilter === 'vintage') ctx.filter = 'sepia(0.45) contrast(1.06) brightness(0.96)';
    else if (this.photoFilter === 'mono') ctx.filter = 'grayscale(1) contrast(1.22)';
    else if (this.photoFilter === 'vivid') ctx.filter = 'saturate(1.45) contrast(1.1)';
    else if (this.photoFilter === 'night_boost') ctx.filter = 'brightness(1.22) contrast(1.14) saturate(1.15)';
    else ctx.filter = 'none';

    ctx.drawImage(canvas, 0, 0, snap.width, snap.height);
    const dataUrl = snap.toDataURL('image/jpeg', 0.8);

    const photoMeta = this.hudState?.photography;
    const challenge = photoMeta?.inFrame && photoMeta.nearestChallengeId
      ? PHOTO_CHALLENGES.find((c) => c.id === photoMeta.nearestChallengeId)
      : undefined;

    const entry: SavedPhotoEntry = {
      id: `photo_${Date.now()}`,
      titleBn: challenge ? challenge.titleBn : 'শহরের দৃশ্য',
      titleEn: challenge ? challenge.titleEn : 'City Snapshot',
      filter: this.photoFilter,
      challengeId: challenge?.id,
      takenAt: new Date().toLocaleTimeString(),
      dataUrl,
    };

    this.savedPhotos = [entry, ...this.savedPhotos].slice(0, 18);
    this.persistPhotos();
    this.host.audio.playPurchase();

    if (challenge) {
      this.host.awardReward(challenge.rewardTaka, challenge.rewardXp);
      this.host.onMarkCompleted(challenge.id);
      this.host.showToast(`অসাধারণ ছবি! ${challenge.titleBn} (+৳${challenge.rewardTaka}, +${challenge.rewardXp} XP)`);
    } else {
      this.host.awardReward(25, 20);
      this.host.showToast('ছবি অ্যালবামে সেভ হয়েছে! (+৳25)');
    }
    this.host.onUnlockAchievement('photographer');
    return entry;
  }

  public startActivity(activityId: string, footballMode: FootballMode = '3v3'): boolean {
    const item = ACTIVITY_CATALOG.find((a) => a.id === activityId);
    if (!item) return false;

    this.cancelActivity(true);

    if (item.category === 'photography') {
      this.togglePhotoMode(true);
      return true;
    }

    if (item.category === 'shopping' || item.category === 'driving' || item.category === 'exploration') {
      this.host.setWaypoint({ x: item.x, z: item.z, labelBn: item.titleBn, labelEn: item.titleEn });
      return true;
    }

    if (item.category === 'sports') {
      this.startFootball(item.id, item.locationBn, item.x, item.z, footballMode);
      return true;
    }

    if (item.category === 'fishing') {
      this.startFishing(item.id, item.locationBn, item.x, item.z);
      return true;
    }

    if (item.category === 'racing') {
      return this.startRacing(item.id, item.titleBn, item.titleEn);
    }

    if (item.category === 'delivery') {
      this.startDelivery(item.id, item.titleBn, item.titleEn);
      return true;
    }

    if (item.category === 'taxi') {
      return this.startTaxiShift();
    }

    if (item.category === 'parking') {
      return this.startParkingChallenge(item.id, item.titleBn, item.titleEn);
    }

    return false;
  }

  private startFootball(
    id: string,
    fieldNameBn: string,
    cx: number,
    cz: number,
    mode: FootballMode,
  ): void {
    if (this.host.getDrivingInfo()) {
      this.host.forceExitVehicle();
    }
    this.activeId = id;
    this.pitchCenter = { x: cx, z: cz };
    this.host.setPlayerPos(cx - 2.5, cz, Math.PI / 2);

    this.ballPos.set(cx, 0.24, cz);
    this.ballVel.set(0, 0, 0);
    this.host.props.soccerBall.position.copy(this.ballPos);
    this.host.props.soccerBall.visible = true;
    this.footballResetCooldown = 0.6;

    const perTeam =
      mode === 'practice' ? 0 :
      mode === '1v1' ? 1 :
      mode === '3v3' ? 3 :
      mode === '5v5' ? 5 : 7;

    // Activate needed AI players in symmetrical formations
    this.host.props.footballPlayers.forEach((p, idx) => {
      const teamIdx = idx < 7 ? idx : idx - 7;
      const isHome = idx < 7;
      let active = false;
      let lx = 0;
      let lz = 0;

      if (mode === 'practice') {
        active = !isHome && teamIdx === 0; // solo opponent goalkeeper
        lx = 14.2;
        lz = 0;
      } else if (isHome) {
        // Player takes one slot on home team
        active = teamIdx < Math.max(0, perTeam - 1);
        lx = teamIdx === 0 ? -14.2 : -6 - (teamIdx % 2) * 3.5;
        lz = teamIdx === 0 ? 0 : (teamIdx % 2 === 1 ? -1 : 1) * (2.5 + Math.floor(teamIdx / 2) * 3.2);
      } else {
        active = teamIdx < perTeam;
        lx = teamIdx === 0 ? 14.2 : 5.5 + (teamIdx % 2) * 3.8;
        lz = teamIdx === 0 ? 0 : (teamIdx % 2 === 1 ? -1 : 1) * (2.2 + Math.floor(teamIdx / 2) * 3.1);
      }

      p.rig.group.visible = active;
      const wx = cx + lx;
      const wz = cz + lz;
      p.rig.group.position.set(wx, 0.08, wz);
      p.rig.group.rotation.y = isHome ? Math.PI / 2 : -Math.PI / 2;
      this.footballAiPos[idx] = { x: wx, z: wz, homeX: wx, homeZ: wz };
    });

    this.hudState = {
      id,
      category: 'sports',
      titleBn: 'ফুটবল ম্যাচ',
      titleEn: `Football (${mode.toUpperCase()})`,
      statusLine: `${fieldNameBn} · ডান গোলপোস্টে শট দিন!`,
      timerSec: mode === 'practice' ? 120 : 90,
      football: {
        fieldNameBn,
        mode,
        playerScore: 0,
        opponentScore: 0,
        hasBallPossession: false,
        shotPower: 0.72,
        matchEnded: false,
      },
    };
    this.host.audio.playCountdownBeep(true);
  }

  public triggerFootballKick(isPass = false): void {
    const fb = this.hudState?.football;
    if (!fb || fb.matchEnded) return;
    const d = Math.hypot(this.ballPos.x - this.host.playerPos.x, this.ballPos.z - this.host.playerPos.z);
    if (d > 2.6) {
      return;
    }
    const yaw = this.host.getPlayerYaw();
    const power = isPass ? 11.5 : 19.5;
    this.ballVel.x = Math.sin(yaw) * power;
    this.ballVel.z = Math.cos(yaw) * power;
    this.ballVel.y = isPass ? 1.8 : 4.2;
    this.host.audio.playPunchSwing(true);
  }

  private startFishing(id: string, spotNameBn: string, x: number, z: number): void {
    if (this.host.getDrivingInfo()) {
      this.host.forceExitVehicle();
    }
    this.activeId = id;
    let waterX = x + 4.2;
    let waterZ = z + 4.2;
    if (id === 'fishing_boro_dighi') {
      waterX = 43.5;
      waterZ = 22.5;
    } else if (id === 'fishing_south_pond') {
      waterX = 38;
      waterZ = 72;
    } else if (id === 'fishing_river_ghat') {
      waterX = -140;
      waterZ = 16;
    } else if (id === 'fishing_south_lake') {
      waterX = 175;
      waterZ = 102;
    }

    const yaw = Math.atan2(waterX - x, waterZ - z);
    this.host.setPlayerPos(x, z, yaw);
    this.fishingSpot = { x, z, waterX, waterZ };

    if (this.host.playerRig.fishingRod) {
      this.host.playerRig.fishingRod.visible = true;
    }
    this.hudState = {
      id,
      category: 'fishing',
      titleBn: 'বড়শি দিয়ে মাছ ধরা',
      titleEn: 'Angling',
      statusLine: `${spotNameBn} · ছিপ ফেলতে "Cast" চাপুন`,
      fishing: {
        spotNameBn,
        phase: 'idle',
        biteUrgency: 0,
        reelProgress: 0,
        lastCatch: null,
      },
    };
  }

  public triggerFishingAction(): void {
    const f = this.hudState?.fishing;
    if (!f) return;

    if (f.phase === 'idle' || f.phase === 'caught') {
      f.phase = 'casting';
      this.fishingTimer = 0.6;
      f.reelProgress = 0;
      f.biteUrgency = 0;
      this.host.props.bobberGroup.position.set(this.fishingSpot.waterX, 0.14, this.fishingSpot.waterZ);
      this.host.props.bobberGroup.visible = true;
      this.host.props.bobberRipple.position.set(this.fishingSpot.waterX, 0.14, this.fishingSpot.waterZ);
      this.host.props.bobberRipple.visible = true;
      this.hudState!.statusLine = 'বড়শি ফেলা হয়েছে, মাছের জন্য অপেক্ষা...';
      this.host.audio.playPunchSwing(false);
    } else if (f.phase === 'bite' || f.phase === 'reeling') {
      f.phase = 'reeling';
      f.reelProgress = Math.min(1, f.reelProgress + 0.36);
      this.hudState!.statusLine = 'টান দিন! মাছ ধরা পড়ছে!';
      this.host.audio.playCheckpointBeep();
      if (f.reelProgress >= 1) {
        this.completeFishCatch(f);
      }
    }
  }

  private completeFishCatch(f: NonNullable<ActiveActivityHudState['fishing']>): void {
    const isDeepSpot = this.activeId === 'fishing_river_ghat' || this.activeId === 'fishing_south_lake';
    const r = Math.random();
    let pool = FISH_SPECIES;
    if (isDeepSpot && r > 0.72) {
      pool = FISH_SPECIES.filter((s) => s.rarity === 'rare' || s.rarity === 'uncommon');
    } else if (r < 0.64) {
      pool = FISH_SPECIES.filter((s) => s.rarity === 'common');
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? FISH_SPECIES[0];
    const weightKg = Number((0.65 + Math.random() * 2.4 * chosen.sizeScale).toFixed(2));
    const valueTaka = Math.round(chosen.valueTaka * (0.85 + weightKg * 0.25));

    f.phase = 'caught';
    f.lastCatch = {
      nameBn: chosen.nameBn,
      nameEn: chosen.nameEn,
      rarity: chosen.rarity,
      weightKg,
      valueTaka,
    };
    this.hudState!.statusLine = `দারুণ! ${chosen.nameBn} (${weightKg} kg) ধরা পড়েছে!`;

    const xp = chosen.rarity === 'rare' ? 95 : chosen.rarity === 'uncommon' ? 60 : 35;
    this.host.awardReward(0, xp);
    this.host.onCatchFish({
      speciesId: chosen.id,
      nameBn: chosen.nameBn,
      nameEn: chosen.nameEn,
      rarity: chosen.rarity,
      weightKg,
      valueTaka,
      count: 1,
    });
    this.host.onMarkCompleted(this.activeId!);
    this.host.audio.playLevelUp();
    this.host.showToast(`মাছ ধরা পড়েছে: ${chosen.nameBn} (${weightKg} kg · দাম ৳${valueTaka})`);
  }

  private startRacing(id: string, titleBn: string, titleEn: string): boolean {
    const driving = this.host.getDrivingInfo();
    if (!driving) {
      this.host.showToast('রেস শুরু করতে আগে যেকোনো গাড়ি বা মোটরসাইকেলে উঠুন! · Enter a vehicle first');
      return false;
    }
    const track = RACE_TRACKS[id] ?? RACE_TRACKS.race_city_circuit;
    this.activeId = id;
    this.raceTrackPts = track.pts;
    this.raceLastCountdownWhole = 4;

    // Position player facing checkpoint 1
    const startPt = track.pts[0];
    const nextPt = track.pts[1];
    const yaw = Math.atan2(nextPt.x - startPt.x, nextPt.z - startPt.z);

    // Spawn 2 rival AI racers next to start
    this.rivalStates = [0, 1].map((idx) => {
      const offsetX = idx === 0 ? -2.6 : 2.6;
      const rx = startPt.x + offsetX;
      const rz = startPt.z - 2.5;
      const car = this.host.props.rivalRacers[idx];
      if (car) {
        car.position.set(rx, 0, rz);
        car.rotation.y = yaw;
        car.visible = true;
      }
      return {
        lap: 1,
        cp: 1,
        x: rx,
        z: rz,
        yaw,
        speed: idx === 0 ? 18.2 : 16.4,
      };
    });

    this.placeRaceGate(nextPt, startPt);

    this.hudState = {
      id,
      category: 'racing',
      titleBn,
      titleEn,
      statusLine: 'রেস শুরু হচ্ছে... ৩, ২, ১!',
      timerSec: 0,
      targetX: nextPt.x,
      targetZ: nextPt.z,
      racing: {
        trackNameBn: track.nameBn,
        countdown: 3.4,
        lap: 1,
        totalLaps: track.laps,
        checkpoint: 1,
        totalCheckpoints: track.pts.length,
        position: 1,
        totalRacers: 3,
        finished: false,
      },
    };
    this.host.setWaypoint({ x: nextPt.x, z: nextPt.z, labelBn: 'রেস চেকপয়েন্ট', labelEn: 'Race Checkpoint' }, true);
    return true;
  }

  private placeRaceGate(target: RoutePt, from: RoutePt): void {
    const yaw = Math.atan2(target.x - from.x, target.z - from.z);
    this.host.props.raceArchGroup.position.set(target.x, 0, target.z);
    this.host.props.raceArchGroup.rotation.y = yaw;
    this.host.props.raceArchGroup.visible = true;
    this.host.props.raceRing.position.set(target.x, 0.1, target.z);
    this.host.props.raceRing.visible = true;
  }

  private startDelivery(id: string, titleBn: string, titleEn: string): void {
    const job = DELIVERY_JOBS[id] ?? DELIVERY_JOBS.delivery_tehari_express;
    this.activeId = id;
    this.host.props.deliveryMarkerRing.position.set(job.px, 0.09, job.pz);
    this.host.props.deliveryMarkerRing.visible = true;

    this.hudState = {
      id,
      category: 'delivery',
      titleBn,
      titleEn,
      statusLine: `${job.pickupNameBn} থেকে ${job.itemNameBn} সংগ্রহ করুন`,
      timerSec: job.timeSec,
      targetX: job.px,
      targetZ: job.pz,
      delivery: {
        stage: 'pickup',
        itemNameBn: job.itemNameBn,
        pickupNameBn: job.pickupNameBn,
        dropoffNameBn: job.dropoffNameBn,
        tier: 1,
      },
    };
    this.host.setWaypoint({ x: job.px, z: job.pz, labelBn: job.pickupNameBn, labelEn: 'Pickup Parcel' }, true);
    this.host.audio.playMissionChime();
  }

  public startTaxiShift(): boolean {
    const driving = this.host.getDrivingInfo();
    if (!driving || !['car', 'cng', 'mishuk'].includes(driving.kind)) {
      this.host.showToast('Drive a car, CNG, or Mishuk to start Taxi mode');
      return false;
    }

    this.activeId = 'taxi_city_shift';
    const px = THREE.MathUtils.clamp(this.host.playerPos.x + (Math.random() > 0.5 ? 14 : -14), -110, 175);
    const pz = THREE.MathUtils.clamp(this.host.playerPos.z + (Math.random() > 0.5 ? 12 : -12), -155, 130);

    // Pick a destination meaningfully separated from pickup
    const candidates = TAXI_DESTINATIONS.filter((d) => Math.hypot(d.x - px, d.z - pz) >= 42);
    const pool = candidates.length > 0 ? candidates : TAXI_DESTINATIONS;
    const dest = pool[Math.floor(Math.random() * pool.length)];

    const distM = Math.max(35, Math.round(Math.hypot(dest.x - px, dest.z - pz)));
    let tier: 'short' | 'medium' | 'long' = 'short';
    let fareTaka = 100;
    let bonusTaka = 0;
    let timerSec = 105;

    if (distM < 90) {
      tier = 'short';
      fareTaka = Math.min(200, Math.max(100, Math.round(100 + ((distM - 35) / 55) * 80)));
      bonusTaka = Math.min(200 - fareTaka, 25);
      timerSec = 105;
    } else if (distM <= 160) {
      tier = 'medium';
      fareTaka = Math.min(400, Math.max(250, Math.round(250 + ((distM - 90) / 70) * 115)));
      bonusTaka = Math.min(400 - fareTaka, 35);
      timerSec = 135;
    } else {
      tier = 'long';
      fareTaka = Math.min(700, Math.max(450, Math.round(450 + Math.min(1, (distM - 160) / 110) * 200)));
      bonusTaka = Math.min(700 - fareTaka, 50);
      timerSec = 175;
    }

    const passengerNameBn = TAXI_PASSENGERS[Math.floor(Math.random() * TAXI_PASSENGERS.length)];
    this.taxiPickup = { x: px, z: pz, nameBn: 'যাত্রী পিকআপ পয়েন্ট' };
    this.taxiDrop = { x: dest.x, z: dest.z, nameBn: dest.nameBn };
    this.taxiAnimTimer = 0;

    this.host.props.taxiPassengerRig.group.position.set(px, 0, pz);
    this.host.props.taxiPassengerRig.group.visible = true;
    this.host.props.taxiDropRing.position.set(px, 0.08, pz);
    this.host.props.taxiDropRing.visible = true;

    const tierLabel = tier === 'short' ? 'Short' : tier === 'medium' ? 'Medium' : 'Long';
    this.hudState = {
      id: 'taxi_city_shift',
      category: 'taxi',
      titleBn: 'সিটি ট্যাক্সি রাইড',
      titleEn: `Taxi · ${tierLabel} Trip`,
      statusLine: `Pick up ${passengerNameBn} -> ${dest.nameEn}`,
      timerSec,
      targetX: px,
      targetZ: pz,
      taxi: {
        stage: 'waiting_pickup',
        tier,
        passengerNameBn,
        pickupNameBn: 'পিকআপ পয়েন্ট',
        dropoffNameBn: dest.nameBn,
        pickupX: px,
        pickupZ: pz,
        dropoffX: dest.x,
        dropoffZ: dest.z,
        distanceM: distM,
        fareTaka,
        bonusTaka,
      },
    };
    this.host.setWaypoint({ x: px, z: pz, labelBn: 'যাত্রী পিকআপ', labelEn: 'Taxi Pickup' }, true);
    this.host.audio.playMissionChime();
    return true;
  }

  private startParkingChallenge(id: string, titleBn: string, titleEn: string): boolean {
    const driving = this.host.getDrivingInfo();
    if (!driving) {
      this.host.showToast('পার্কিং চ্যালেঞ্জের জন্য গাড়ি বা বাইক চালান! · Drive a vehicle first');
      return false;
    }

    const spot = PARKING_SPOTS[id] ?? PARKING_SPOTS.parking_bus_terminal;
    this.activeId = id;
    this.parkTarget = { x: spot.x, z: spot.z, yaw: spot.yaw };
    this.parkHoldTimer = 0;
    this.parkWasOutside = true;

    this.host.props.parkingBayGroup.position.set(spot.x, 0, spot.z);
    this.host.props.parkingBayGroup.rotation.y = spot.yaw;
    this.host.props.parkingBayGroup.visible = true;

    this.hudState = {
      id,
      category: 'parking',
      titleBn,
      titleEn,
      statusLine: `${spot.zoneNameBn}-এর নীল বক্সের ভেতরে গাড়ি পার্ক করুন`,
      timerSec: 95,
      targetX: spot.x,
      targetZ: spot.z,
      parking: {
        zoneNameBn: spot.zoneNameBn,
        style: spot.style,
        alignmentPct: 0,
        hits: 0,
        completed: false,
      },
    };
    this.host.setWaypoint({ x: spot.x, z: spot.z, labelBn: spot.zoneNameBn, labelEn: 'Parking Bay' }, true);
    return true;
  }

  public cancelActivity(silent = false): void {
    this.activeId = null;
    this.hudState = null;
    this.photoModeActive = false;

    this.host.props.soccerBall.visible = false;
    for (const p of this.host.props.footballPlayers) p.rig.group.visible = false;
    this.host.props.bobberGroup.visible = false;
    this.host.props.bobberRipple.visible = false;
    this.host.props.raceArchGroup.visible = false;
    this.host.props.raceRing.visible = false;
    for (const r of this.host.props.rivalRacers) r.visible = false;
    this.host.props.taxiPassengerRig.group.visible = false;
    this.host.props.taxiDropRing.visible = false;
    this.host.props.deliveryMarkerRing.visible = false;
    this.host.props.parkingBayGroup.visible = false;

    if (this.host.playerRig.fishingRod) this.host.playerRig.fishingRod.visible = false;
    if (this.host.playerRig.carryBox) this.host.playerRig.carryBox.visible = false;

    if (!silent) {
      this.host.setWaypoint(null, true);
      this.host.showToast('চলমান অ্যাক্টিভিটি বন্ধ করা হয়েছে · Activity Cancelled');
    }
  }

  public update(dt: number, elapsed: number): void {
    // 1. Always spin & collect golden exploration tokens
    for (const tok of this.host.props.tokens) {
      if (tok.collected) continue;
      tok.mesh.rotation.y = elapsed * 2.2;
      tok.mesh.position.y = 1.15 + Math.sin(elapsed * 3.1 + tok.x) * 0.16;
      const dist = Math.hypot(tok.x - this.host.playerPos.x, tok.z - this.host.playerPos.z);
      if (dist <= 2.3) {
        tok.collected = true;
        tok.mesh.visible = false;
        this.host.onCollectToken(tok.id);
        this.host.awardReward(50, 35);
        this.host.audio.playLevelUp();
        this.host.showToast(`গোল্ডেন টোকেন পাওয়া গেছে: ${tok.labelBn} (+৳50, +35 XP)`);
      }
    }

    if (!this.hudState || !this.activeId) return;

    // 2. Update Photography in-frame detector
    if (this.hudState.photography) {
      let bestChallenge: (typeof PHOTO_CHALLENGES)[number] | null = null;
      let bestDist = 85;
      for (const ch of PHOTO_CHALLENGES) {
        const d = Math.hypot(ch.x - this.host.playerPos.x, ch.z - this.host.playerPos.z);
        if (d < bestDist) {
          bestDist = d;
          bestChallenge = ch;
        }
      }
      this.hudState.photography.nearestSubjectBn = bestChallenge ? bestChallenge.titleBn : null;
      this.hudState.photography.nearestChallengeId = bestChallenge ? bestChallenge.id : null;
      this.hudState.photography.inFrame = bestChallenge !== null && bestDist < 60;
      return;
    }

    // 3. Football Update
    if (this.hudState.football) {
      this.updateFootball(dt, elapsed);
      return;
    }

    // 4. Fishing Update
    if (this.hudState.fishing) {
      this.updateFishing(dt, elapsed);
      return;
    }

    // 5. Racing Update
    if (this.hudState.racing) {
      this.updateRacing(dt, elapsed);
      return;
    }

    // 6. Delivery Update
    if (this.hudState.delivery) {
      this.updateDelivery(dt, elapsed);
      return;
    }

    // 7. Taxi Update
    if (this.hudState.taxi) {
      this.updateTaxi(dt, elapsed);
      return;
    }

    // 8. Parking Update
    if (this.hudState.parking) {
      this.updateParking(dt);
    }
  }

  private updateFootball(dt: number, elapsed: number): void {
    const fb = this.hudState?.football;
    if (!fb || fb.matchEnded) return;

    if (this.hudState!.timerSec !== undefined) {
      this.hudState!.timerSec = Math.max(0, this.hudState!.timerSec - dt);
      if (this.hudState!.timerSec <= 0) {
        fb.matchEnded = true;
        const won = fb.playerScore > fb.opponentScore;
        const reward = won ? 240 : 90;
        const xp = won ? 110 : 45;
        this.host.awardReward(reward, xp);
        if (won) {
          this.host.onUnlockAchievement('goal_scorer');
          this.host.onMarkCompleted(this.activeId!);
        }
        this.host.audio.playMissionCompleteFanfare();
        this.host.showToast(
          won
            ? `ম্যাচ জয়! স্কোর ${fb.playerScore}-${fb.opponentScore} (+৳${reward}, +${xp} XP)`
            : `ম্যাচ সমাপ্ত! স্কোর ${fb.playerScore}-${fb.opponentScore} (+৳${reward})`,
        );
        return;
      }
    }

    if (this.footballResetCooldown > 0) {
      this.footballResetCooldown -= dt;
    }

    const px = this.host.playerPos.x;
    const pz = this.host.playerPos.z;
    const dPlayerBall = Math.hypot(this.ballPos.x - px, this.ballPos.z - pz);
    fb.hasBallPossession = dPlayerBall < 1.8;

    // Gentle player dribble attraction when running right onto the ball
    if (dPlayerBall < 1.05 && this.footballResetCooldown <= 0) {
      const yaw = this.host.getPlayerYaw();
      this.ballVel.x = THREE.MathUtils.lerp(this.ballVel.x, Math.sin(yaw) * 6.8, 1 - Math.exp(-9 * dt));
      this.ballVel.z = THREE.MathUtils.lerp(this.ballVel.z, Math.cos(yaw) * 6.8, 1 - Math.exp(-9 * dt));
    }

    // Ball physics (ground friction + gravity bounce)
    this.ballPos.x += this.ballVel.x * dt;
    this.ballPos.z += this.ballVel.z * dt;
    if (this.ballPos.y > 0.24 || this.ballVel.y > 0) {
      this.ballVel.y -= 16 * dt;
      this.ballPos.y += this.ballVel.y * dt;
      if (this.ballPos.y <= 0.24) {
        this.ballPos.y = 0.24;
        this.ballVel.y = Math.abs(this.ballVel.y) > 1.8 ? -this.ballVel.y * 0.48 : 0;
      }
    }
    const drag = Math.exp(-2.1 * dt);
    this.ballVel.x *= drag;
    this.ballVel.z *= drag;
    this.host.props.soccerBall.rotation.x += this.ballVel.z * dt * 2.4;
    this.host.props.soccerBall.rotation.z -= this.ballVel.x * dt * 2.4;

    // Pitch boundaries relative to pitchCenter
    let lx = this.ballPos.x - this.pitchCenter.x;
    let lz = this.ballPos.z - this.pitchCenter.z;

    // Goal detection (x beyond +-15.4 and |z| < 2.55)
    if (Math.abs(lz) <= 2.55 && Math.abs(lx) >= 15.5) {
      if (lx >= 15.5) {
        fb.playerScore++;
        this.host.audio.playLevelUp();
        this.host.showToast(`গোল! অসাধারণ শট! (${fb.playerScore} - ${fb.opponentScore})`);
      } else {
        fb.opponentScore++;
        this.host.audio.playCountdownBeep(false);
        this.host.showToast(`প্রতিপক্ষ গোল করেছে (${fb.playerScore} - ${fb.opponentScore})`);
      }
      this.ballPos.set(this.pitchCenter.x, 0.24, this.pitchCenter.z);
      this.ballVel.set(0, 0, 0);
      this.footballResetCooldown = 1.0;
      lx = 0;
      lz = 0;
    } else {
      if (lx > 15.8) {
        lx = 15.8;
        this.ballVel.x = -Math.abs(this.ballVel.x) * 0.65;
      } else if (lx < -15.8) {
        lx = -15.8;
        this.ballVel.x = Math.abs(this.ballVel.x) * 0.65;
      }
      if (lz > 10.6) {
        lz = 10.6;
        this.ballVel.z = -Math.abs(this.ballVel.z) * 0.65;
      } else if (lz < -10.6) {
        lz = -10.6;
        this.ballVel.z = Math.abs(this.ballVel.z) * 0.65;
      }
      this.ballPos.x = this.pitchCenter.x + lx;
      this.ballPos.z = this.pitchCenter.z + lz;
    }

    this.host.props.soccerBall.position.copy(this.ballPos);

    // Move visible AI teammates & opponents
    this.host.props.footballPlayers.forEach((p, idx) => {
      if (!p.rig.group.visible) return;
      const pos = this.footballAiPos[idx];
      let targetX = pos.homeX;
      let targetZ = pos.homeZ;
      const distToBall = Math.hypot(this.ballPos.x - pos.x, this.ballPos.z - pos.z);

      if (p.isGoalie) {
        targetZ = this.pitchCenter.z + THREE.MathUtils.clamp(lz * 0.6, -2.1, 2.1);
      } else if (distToBall < 9.5) {
        targetX = this.ballPos.x;
        targetZ = this.ballPos.z;
      } else {
        targetX = THREE.MathUtils.lerp(pos.homeX, this.ballPos.x, 0.35);
        targetZ = THREE.MathUtils.lerp(pos.homeZ, this.ballPos.z, 0.28);
      }

      const dx = targetX - pos.x;
      const dz = targetZ - pos.z;
      const d = Math.hypot(dx, dz);
      const spd = p.isGoalie ? 3.2 : 4.2;
      if (d > 0.2) {
        pos.x += (dx / d) * Math.min(d, spd * dt);
        pos.z += (dz / d) * Math.min(d, spd * dt);
        p.rig.group.rotation.y = Math.atan2(dx, dz);
      }
      p.rig.group.position.set(pos.x, 0.08, pos.z);
      animateCharacterRig(p.rig, d > 0.2 ? spd : 0, true, false, elapsed, dt);

      // AI kick toward opponent/player goal if right at the ball
      if (distToBall < 0.85 && this.footballResetCooldown <= 0) {
        const goalX = p.team === 'home' ? this.pitchCenter.x + 15.8 : this.pitchCenter.x - 15.8;
        const gDx = goalX - this.ballPos.x;
        const gDz = this.pitchCenter.z + (Math.random() - 0.5) * 3 - this.ballPos.z;
        const gLen = Math.max(0.1, Math.hypot(gDx, gDz));
        this.ballVel.x = (gDx / gLen) * 11.5;
        this.ballVel.z = (gDz / gLen) * 11.5;
        this.ballVel.y = 2.0;
        this.footballResetCooldown = 0.5;
      }
    });
  }

  private updateFishing(dt: number, elapsed: number): void {
    const f = this.hudState?.fishing;
    if (!f) return;

    const bobber = this.host.props.bobberGroup;
    const ripple = this.host.props.bobberRipple;

    if (f.phase === 'casting') {
      this.fishingTimer -= dt;
      if (this.fishingTimer <= 0) {
        f.phase = 'waiting';
        this.fishingTimer = 2.4 + Math.random() * 2.8;
        this.hudState!.statusLine = 'অপেক্ষা করুন... মাছ টোপ খুঁজছে';
      }
    } else if (f.phase === 'waiting') {
      this.fishingTimer -= dt;
      bobber.position.y = 0.14 + Math.sin(elapsed * 3.5) * 0.025;
      ripple.scale.setScalar(1 + Math.sin(elapsed * 3) * 0.18);
      if (this.fishingTimer <= 0) {
        f.phase = 'bite';
        this.fishingTimer = 4.2;
        f.biteUrgency = 1.0;
        this.hudState!.statusLine = 'মাছ কামড় দিয়েছে! দ্রুত Pull / টান দিন!';
        this.host.audio.playPhoneRing();
      }
    } else if (f.phase === 'bite') {
      this.fishingTimer -= dt;
      f.biteUrgency = THREE.MathUtils.clamp(this.fishingTimer / 4.2, 0, 1);
      bobber.position.y = 0.06 + Math.sin(elapsed * 18) * 0.06;
      ripple.scale.setScalar(1.35 + Math.sin(elapsed * 12) * 0.35);
      if (this.fishingTimer <= 0) {
        f.phase = 'waiting';
        this.fishingTimer = 2.0 + Math.random() * 2.0;
        f.biteUrgency = 0;
        this.hudState!.statusLine = 'মাছ ফসকে গেছে! আবার অপেক্ষা করুন...';
      }
    } else if (f.phase === 'reeling') {
      bobber.position.y = 0.1 + Math.sin(elapsed * 20) * 0.05;
      f.reelProgress = Math.max(0.05, f.reelProgress - dt * 0.08);
    } else {
      bobber.visible = false;
      ripple.visible = false;
    }
  }

  private updateRacing(dt: number, elapsed: number): void {
    const r = this.hudState?.racing;
    if (!r || r.finished) return;

    if (r.countdown > 0) {
      r.countdown = Math.max(0, r.countdown - dt);
      const whole = Math.ceil(r.countdown);
      if (whole < this.raceLastCountdownWhole && whole > 0) {
        this.raceLastCountdownWhole = whole;
        this.host.audio.playCountdownBeep(false);
      }
      if (r.countdown <= 0) {
        this.host.audio.playCountdownBeep(true);
        this.hudState!.statusLine = 'গতি বাড়ান! পরবর্তী চেকপয়েন্টের দিকে চলুন!';
      } else {
        this.hudState!.statusLine = `প্রস্তুত হন... ${Math.max(1, whole)}`;
      }
      return;
    }

    this.hudState!.timerSec = (this.hudState!.timerSec ?? 0) + dt;
    this.host.props.raceRing.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.1);

    // Move AI rival racers smoothly between checkpoints
    this.rivalStates.forEach((rv, idx) => {
      const target = this.raceTrackPts[rv.cp % this.raceTrackPts.length];
      const dx = target.x - rv.x;
      const dz = target.z - rv.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.5) {
        rv.cp++;
        if (rv.cp >= this.raceTrackPts.length) {
          rv.cp = 0;
          rv.lap++;
        }
      } else {
        rv.x += (dx / dist) * rv.speed * dt;
        rv.z += (dz / dist) * rv.speed * dt;
        rv.yaw = Math.atan2(dx, dz);
      }
      const mesh = this.host.props.rivalRacers[idx];
      if (mesh) {
        mesh.position.set(rv.x, 0, rv.z);
        mesh.rotation.y = rv.yaw;
      }
    });

    // Check player hitting current checkpoint
    const target = this.raceTrackPts[r.checkpoint % this.raceTrackPts.length];
    const dPlayer = Math.hypot(target.x - this.host.playerPos.x, target.z - this.host.playerPos.z);

    // Compute live rank
    const playerProgress = (r.lap - 1) * this.raceTrackPts.length + r.checkpoint - dPlayer * 0.005;
    let rank = 1;
    for (const rv of this.rivalStates) {
      const rTarget = this.raceTrackPts[rv.cp % this.raceTrackPts.length];
      const rDist = Math.hypot(rTarget.x - rv.x, rTarget.z - rv.z);
      const rProgress = (rv.lap - 1) * this.raceTrackPts.length + rv.cp - rDist * 0.005;
      if (rProgress > playerProgress) rank++;
    }
    r.position = rank;

    if (dPlayer <= 7.5) {
      this.host.audio.playCheckpointBeep();
      r.checkpoint++;
      if (r.checkpoint >= this.raceTrackPts.length) {
        if (r.lap < r.totalLaps) {
          r.lap++;
          r.checkpoint = 0;
        } else {
          r.finished = true;
          r.finishRank = r.position;
          const cat = ACTIVITY_CATALOG.find((a) => a.id === this.activeId);
          const mult = r.position === 1 ? 1.0 : r.position === 2 ? 0.65 : 0.45;
          const reward = Math.round((cat?.rewardTaka ?? 320) * mult);
          const xp = Math.round((cat?.rewardXp ?? 140) * mult);
          this.host.awardReward(reward, xp);
          this.host.onMarkCompleted(this.activeId!);
          if (r.position === 1) this.host.onUnlockAchievement('street_racer');
          this.host.audio.playMissionCompleteFanfare();
          this.host.props.raceArchGroup.visible = false;
          this.host.props.raceRing.visible = false;
          for (const rv of this.host.props.rivalRacers) rv.visible = false;
          this.host.setWaypoint(null, true);
          this.hudState!.statusLine = `রেস সম্পন্ন! অবস্থান: ${r.position}/3 (+৳${reward})`;
          this.host.showToast(`রেস সম্পন্ন! #${r.position} স্থান (+৳${reward}, +${xp} XP)`);
          return;
        }
      }
      const nextPt = this.raceTrackPts[r.checkpoint % this.raceTrackPts.length];
      this.placeRaceGate(nextPt, target);
      this.hudState!.targetX = nextPt.x;
      this.hudState!.targetZ = nextPt.z;
      this.host.setWaypoint({ x: nextPt.x, z: nextPt.z, labelBn: `চেকপয়েন্ট ${r.checkpoint + 1}`, labelEn: 'Race Checkpoint' }, true);
    }
  }

  private updateDelivery(dt: number, elapsed: number): void {
    const del = this.hudState?.delivery;
    if (!del || !this.activeId) return;
    const job = DELIVERY_JOBS[this.activeId] ?? DELIVERY_JOBS.delivery_tehari_express;

    if (this.hudState!.timerSec !== undefined) {
      this.hudState!.timerSec = Math.max(0, this.hudState!.timerSec - dt);
      if (this.hudState!.timerSec <= 0) {
        this.host.showToast('সময় শেষ! ডেলিভারি বাতিল হয়েছে · Delivery Timed Out');
        this.cancelActivity(false);
        return;
      }
    }

    this.host.props.deliveryMarkerRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.12);

    if (del.stage === 'pickup') {
      const d = Math.hypot(job.px - this.host.playerPos.x, job.pz - this.host.playerPos.z);
      if (d <= 4.6) {
        del.stage = 'dropoff';
        this.hudState!.targetX = job.dx;
        this.hudState!.targetZ = job.dz;
        this.hudState!.statusLine = `এখন দ্রুত ${job.dropoffNameBn}-এ পৌঁছে দিন!`;
        this.host.props.deliveryMarkerRing.position.set(job.dx, 0.09, job.dz);
        if (this.host.playerRig.carryBox) {
          this.host.playerRig.carryBox.visible = !this.host.getDrivingInfo();
        }
        this.host.setWaypoint({ x: job.dx, z: job.dz, labelBn: job.dropoffNameBn, labelEn: 'Deliver Here' }, true);
        this.host.audio.playCheckpointBeep();
        this.host.showToast(`পার্সেল নেওয়া হয়েছে! দ্রুত ${job.dropoffNameBn}-এ পৌঁছে দিন`);
      }
    } else {
      if (this.host.playerRig.carryBox) {
        this.host.playerRig.carryBox.visible = !this.host.getDrivingInfo();
      }
      const d = Math.hypot(job.dx - this.host.playerPos.x, job.dz - this.host.playerPos.z);
      if (d <= 4.8) {
        const cat = ACTIVITY_CATALOG.find((a) => a.id === this.activeId);
        const speedBonus = Math.round((this.hudState!.timerSec ?? 0) * 0.6);
        const reward = (cat?.rewardTaka ?? 200) + speedBonus;
        const xp = cat?.rewardXp ?? 95;
        this.host.awardReward(reward, xp);
        this.host.onMarkCompleted(this.activeId);
        this.host.onUnlockAchievement('courier_pro');
        this.host.audio.playMissionCompleteFanfare();
        this.host.showToast(`ডেলিভারি সম্পন্ন! +৳${reward} (+${xp} XP)`);
        this.cancelActivity(false);
      }
    }
  }

  private updateTaxi(dt: number, elapsed: number): void {
    const tx = this.hudState?.taxi;
    if (!tx) return;

    this.host.props.taxiDropRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.12);

    if (tx.stage !== 'boarding' && tx.stage !== 'exiting' && this.hudState!.timerSec !== undefined) {
      this.hudState!.timerSec = Math.max(0, this.hudState!.timerSec - dt);
      if (this.hudState!.timerSec <= 0) {
        this.host.showToast('Taxi ride timed out');
        this.cancelActivity(false);
        return;
      }
    }

    const paxRig = this.host.props.taxiPassengerRig;

    if (tx.stage === 'waiting_pickup') {
      animateCharacterRig(paxRig, 0, true, false, elapsed, dt, 0, false, 0, 'talking');
      const d = Math.hypot(this.taxiPickup.x - this.host.playerPos.x, this.taxiPickup.z - this.host.playerPos.z);
      if (d <= 6.2 && (this.host.getDrivingInfo()?.speedKmh ?? 0) < 20) {
        tx.stage = 'boarding';
        this.taxiAnimTimer = 0;
        this.host.triggerDoorOpen?.();
        this.host.audio.playCheckpointBeep();
      }
    } else if (tx.stage === 'boarding') {
      this.taxiAnimTimer += dt;
      const yaw = this.host.getDrivingInfo()?.yaw ?? 0;
      const doorX = this.host.playerPos.x + Math.cos(yaw) * 1.55;
      const doorZ = this.host.playerPos.z - Math.sin(yaw) * 1.55;
      const dx = doorX - paxRig.group.position.x;
      const dz = doorZ - paxRig.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        const step = Math.min(dist, dt * 3.1);
        paxRig.group.position.x += (dx / dist) * step;
        paxRig.group.position.z += (dz / dist) * step;
        paxRig.group.rotation.y = Math.atan2(dx, dz);
        animateCharacterRig(paxRig, 2.8, true, false, elapsed, dt);
      }
      if (this.taxiAnimTimer >= 1.1 || dist <= 0.35) {
        tx.stage = 'in_trip';
        paxRig.group.visible = false;
        this.host.props.taxiDropRing.position.set(this.taxiDrop.x, 0.08, this.taxiDrop.z);
        this.hudState!.targetX = this.taxiDrop.x;
        this.hudState!.targetZ = this.taxiDrop.z;
        this.hudState!.statusLine = `Drop off at ${this.taxiDrop.nameBn}`;
        this.host.setWaypoint(
          { x: this.taxiDrop.x, z: this.taxiDrop.z, labelBn: this.taxiDrop.nameBn, labelEn: 'Taxi Dropoff' },
          true,
        );
        this.host.showToast(`Passenger on board · Head to ${this.taxiDrop.nameBn}`);
      }
    } else if (tx.stage === 'in_trip') {
      const d = Math.hypot(this.taxiDrop.x - this.host.playerPos.x, this.taxiDrop.z - this.host.playerPos.z);
      if (d <= 6.2 && (this.host.getDrivingInfo()?.speedKmh ?? 0) < 18) {
        tx.stage = 'exiting';
        this.taxiAnimTimer = 0;
        const yaw = this.host.getDrivingInfo()?.yaw ?? 0;
        const outX = Math.cos(yaw);
        const outZ = -Math.sin(yaw);
        paxRig.group.position.set(
          this.host.playerPos.x + outX * 1.65,
          0,
          this.host.playerPos.z + outZ * 1.65,
        );
        this.taxiExitTarget = {
          x: this.host.playerPos.x + outX * 4.5,
          z: this.host.playerPos.z + outZ * 4.5,
        };
        paxRig.group.rotation.y = Math.atan2(outX, outZ);
        paxRig.group.visible = true;
        this.host.triggerDoorOpen?.();
      }
    } else if (tx.stage === 'exiting') {
      this.taxiAnimTimer += dt;
      const dx = this.taxiExitTarget.x - paxRig.group.position.x;
      const dz = this.taxiExitTarget.z - paxRig.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.2) {
        const step = Math.min(dist, dt * 2.5);
        paxRig.group.position.x += (dx / dist) * step;
        paxRig.group.position.z += (dz / dist) * step;
        paxRig.group.rotation.y = Math.atan2(dx, dz);
        animateCharacterRig(paxRig, 2.4, true, false, elapsed, dt);
      }
      if (this.taxiAnimTimer >= 1.15) {
        const tierLabel = tx.tier === 'short' ? 'Short' : tx.tier === 'medium' ? 'Medium' : 'Long';
        const minPay = tx.tier === 'short' ? 100 : tx.tier === 'medium' ? 250 : 450;
        const maxPay = tx.tier === 'short' ? 200 : tx.tier === 'medium' ? 400 : 700;
        const bonus = (this.hudState!.timerSec ?? 0) > 35 ? tx.bonusTaka : 0;
        const total = Math.max(minPay, Math.min(maxPay, Math.round(tx.fareTaka + bonus)));
        this.taxiRidesCompleted += 1;
        this.host.awardReward(total, 65, `Taxi Ride (${tierLabel})`);
        this.host.onMarkCompleted('taxi_city_shift');
        this.host.onUnlockAchievement('taxi_legend');
        this.host.audio.playMissionCompleteFanfare();
        this.host.showToast(`Ride Complete · Paid $${total} (${tierLabel} Trip)`);
        this.cancelActivity(false);
      }
    }
  }

  private updateParking(dt: number): void {
    const pk = this.hudState?.parking;
    const driving = this.host.getDrivingInfo();
    if (!pk || !driving || pk.completed) return;

    if (this.hudState!.timerSec !== undefined) {
      this.hudState!.timerSec = Math.max(0, this.hudState!.timerSec - dt);
      if (this.hudState!.timerSec <= 0) {
        this.host.showToast('সময় শেষ! পার্কিং চ্যালেঞ্জ ব্যর্থ');
        this.cancelActivity(false);
        return;
      }
    }

    const dx = this.host.playerPos.x - this.parkTarget.x;
    const dz = this.host.playerPos.z - this.parkTarget.z;
    const dist = Math.hypot(dx, dz);

    // Check yaw alignment modulo PI (front or reverse)
    let yawDiff = Math.abs(Math.sin(driving.yaw - this.parkTarget.yaw));
    yawDiff = THREE.MathUtils.clamp(1 - yawDiff, 0, 1);
    const posScore = THREE.MathUtils.clamp(1 - dist / 4.2, 0, 1);
    const alignPct = Math.round((posScore * 0.72 + yawDiff * 0.28) * 100);
    pk.alignmentPct = alignPct;

    // Detect slight bump against outer bay cones (2.1m..2.9m boundary)
    if (dist > 2.2 && dist < 3.0 && this.parkWasOutside && driving.speedKmh > 14) {
      pk.hits++;
      this.parkWasOutside = false;
      this.host.audio.playPunchSwing(true);
    } else if (dist >= 3.2 || dist < 1.8) {
      this.parkWasOutside = true;
    }

    if (dist < 2.2 && alignPct >= 76 && driving.speedKmh <= 2) {
      this.parkHoldTimer += dt;
      this.hudState!.statusLine = `দারুণ! গাড়ি স্থির রাখুন... (${Math.min(100, Math.round(this.parkHoldTimer * 100))}%)`;
      if (this.parkHoldTimer >= 1.0) {
        pk.completed = true;
        const cat = ACTIVITY_CATALOG.find((a) => a.id === this.activeId);
        const penalty = pk.hits * 25;
        const reward = Math.max(60, (cat?.rewardTaka ?? 170) - penalty);
        const xp = cat?.rewardXp ?? 80;
        this.host.awardReward(reward, xp);
        this.host.onMarkCompleted(this.activeId!);
        this.host.onUnlockAchievement('parking_ace');
        this.host.audio.playMissionCompleteFanfare();
        this.host.showToast(`নিখুঁত পার্কিং সম্পন্ন! +৳${reward} (+${xp} XP)`);
        this.cancelActivity(false);
      }
    } else {
      this.parkHoldTimer = 0;
      this.hudState!.statusLine = `${pk.zoneNameBn} · অ্যালাইনমেন্ট ${alignPct}%`;
    }
  }

  public getAchievementListWithStatus(unlockedIds: Set<string>): { id: string; titleBn: string; unlocked: boolean }[] {
    return ACHIEVEMENTS.map((a) => ({
      id: a.id,
      titleBn: a.titleBn,
      unlocked: unlockedIds.has(a.id),
    }));
  }
}

export { _tmpVec };
