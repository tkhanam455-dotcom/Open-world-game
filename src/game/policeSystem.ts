import * as THREE from 'three';
import { BoxCollider, PoliceRadarBlip, PoliceResponseTier } from './types';
import {
  BRIDGE_AI_HALF_Z,
  EXPANDED_ROAD_XS,
  EXPANDED_ROAD_ZS,
  getNearestBridgeZ,
  isPointOnRiverBridge,
  MAP_ROADS,
  RIVER_BOUNDS,
  WORLD_BOUNDS,
} from './worldMapData';

// Verified road grid coordinates shared with worldMapData.ts, worldBuilder.ts & worldOuterExpansion.ts
export interface RoadSegment {
  axis: 'x' | 'z';
  coord: number; // z for 'x' axis (E-W), x for 'z' axis (N-S)
  min: number;
  max: number;
  width: number;
}

export const ROAD_XS = EXPANDED_ROAD_XS;
export const ROAD_ZS = EXPANDED_ROAD_ZS;

export const ROAD_SEGMENTS: readonly RoadSegment[] = MAP_ROADS.filter((r) => r.kind !== 'bridge').map(
  (r) => ({
    axis: r.axis,
    coord: r.coord,
    min: r.min,
    max: r.max,
    width: r.width,
  }),
);

export const RIVER_MIN_X = RIVER_BOUNDS.aiMinX;
export const RIVER_MAX_X = RIVER_BOUNDS.aiMaxX;
export const BRIDGE_HALF_Z = BRIDGE_AI_HALF_Z;

export type CrimeKind =
  | 'assault_civilian'
  | 'assault_bodybuilder'
  | 'assault_gang'
  | 'knockdown_civilian'
  | 'assault_police'
  | 'knockdown_police'
  | 'hijack_civilian'
  | 'hijack_police'
  | 'weapon_fire'
  | 'blast_attack'
  | 'vehicle_bump_npc'
  | 'ram_police_car'
  | 'resist_warning'
  | 'flee_baton';

export interface CrimeEventInput {
  kind: CrimeKind;
  victimId?: string;
  hitCount?: number;
  hitPolice?: boolean;
  nowSec: number;
  reasonBn?: string;
}

export interface CrimeReportResult {
  heat: number;
  stars: number;
  prevStars: number;
  starsIncreased: boolean;
  reasonBn: string;
  tier: PoliceResponseTier;
}

export interface WantedTierInfo {
  stars: number;
  tier: PoliceResponseTier;
  labelBn: string;
  desiredCars: number;
  desiredPoolOfficers: number;
  desiredRoadblocks: number;
  officerSpeed: number;
  officerDamage: number;
  officerCooldown: number;
  equipment: 'holstered' | 'baton' | 'shock_baton';
  arrestDuration: number;
  evadeDuration: number;
  sirenMode: 'none' | 'wail' | 'yelp';
}

const TIER_TABLE: readonly WantedTierInfo[] = [
  {
    stars: 0,
    tier: 'clear',
    labelBn: 'স্বাভাবিক',
    desiredCars: 0,
    desiredPoolOfficers: 0,
    desiredRoadblocks: 0,
    officerSpeed: 1.5,
    officerDamage: 0,
    officerCooldown: 1.5,
    equipment: 'holstered',
    arrestDuration: 99,
    evadeDuration: 1,
    sirenMode: 'none',
  },
  {
    stars: 1,
    tier: 'minor_warning',
    labelBn: 'সতর্কতা · লাঠি টহল',
    desiredCars: 0,
    desiredPoolOfficers: 1,
    desiredRoadblocks: 0,
    officerSpeed: 4.05,
    officerDamage: 5,
    officerCooldown: 1.48,
    equipment: 'baton',
    arrestDuration: 2.8,
    evadeDuration: 16,
    sirenMode: 'none',
  },
  {
    stars: 2,
    tier: 'medium_pursuit',
    labelBn: 'ধাওয়া · প্যাট্রোল কার',
    desiredCars: 1,
    desiredPoolOfficers: 2,
    desiredRoadblocks: 0,
    officerSpeed: 4.65,
    officerDamage: 8,
    officerCooldown: 1.18,
    equipment: 'baton',
    arrestDuration: 2.35,
    evadeDuration: 23,
    sirenMode: 'wail',
  },
  {
    stars: 3,
    tier: 'coordinated_roadblock',
    labelBn: 'সমন্বিত অভিযান · রোডব্লক',
    desiredCars: 2,
    desiredPoolOfficers: 3,
    desiredRoadblocks: 1,
    officerSpeed: 4.95,
    officerDamage: 10,
    officerCooldown: 1.04,
    equipment: 'baton',
    arrestDuration: 2.1,
    evadeDuration: 30,
    sirenMode: 'wail',
  },
  {
    stars: 4,
    tier: 'major_response',
    labelBn: 'উচ্চ সতর্কতা · র‍্যাপিড ফোর্স',
    desiredCars: 3,
    desiredPoolOfficers: 4,
    desiredRoadblocks: 2,
    officerSpeed: 5.25,
    officerDamage: 11,
    officerCooldown: 0.94,
    equipment: 'shock_baton',
    arrestDuration: 1.85,
    evadeDuration: 37,
    sirenMode: 'yelp',
  },
  {
    stars: 5,
    tier: 'city_lockdown',
    labelBn: 'সর্বোচ্চ সতর্কতা · সিটি লকডাউন',
    desiredCars: 4,
    desiredPoolOfficers: 5,
    desiredRoadblocks: 3,
    officerSpeed: 5.5,
    officerDamage: 13,
    officerCooldown: 0.86,
    equipment: 'shock_baton',
    arrestDuration: 1.65,
    evadeDuration: 45,
    sirenMode: 'yelp',
  },
];

export const POLICE_WARN_LINES: readonly { bn: string; en: string }[] = [
  {
    bn: 'এই যে, থামুন! রাস্তায় ঝামেলা করবেন না। শান্ত হয়ে দাঁড়ান, সতর্ক করে ছেড়ে দেব।',
    en: 'Hey, stop! No fighting in public. Stand calm and take a warning.',
  },
  {
    bn: 'পুলিশ বলছি—হাত নামান এবং চুপচাপ দাঁড়ান! না থামলে লাঠি ব্যবহার করতে হবে।',
    en: 'Police speaking — lower your hands and hold still, or we use the patrol baton.',
  },
  {
    bn: 'শেষ সতর্কবার্তা! অহেতুক পালাবেন না, শান্ত থাকলে শুধু জরিমানা দিয়ে শেষ হবে।',
    en: 'Final warning! Do not run — cooperate calmly to settle this here.',
  },
];

export const POLICE_DISPATCH_LINES: Record<number, string> = {
  2: 'কন্ট্রোল রুম: প্যাট্রোল কার পাঠানো হয়েছে, সন্দেহভাজনকে থামান!',
  3: 'কন্ট্রোল রুম: সামনে রোডব্লক বসানো হয়েছে, দুই দিক থেকে ঘিরে ধরুন!',
  4: 'কন্ট্রোল রুম: র‍্যাপিড রেসপন্স ইউনিট ও স্টান ব্যাটন টিম মোতায়েন!',
  5: 'কন্ট্রোল রুম: পুরো শহরে সর্বোচ্চ সতর্কতা ও লকডাউন ঘোষণা!',
};

export function getWantedTierInfo(stars: number): WantedTierInfo {
  const clamped = Math.max(0, Math.min(5, Math.round(stars)));
  return TIER_TABLE[clamped];
}

export function getStarsForHeat(heat: number): number {
  if (heat >= 420) return 5;
  if (heat >= 280) return 4;
  if (heat >= 165) return 3;
  if (heat >= 85) return 2;
  if (heat >= 28) return 1;
  return 0;
}

export function getArrestFineForStars(stars: number): number {
  switch (Math.max(1, Math.min(5, Math.round(stars)))) {
    case 1:
      return 35;
    case 2:
      return 110;
    case 3:
      return 220;
    case 4:
      return 380;
    default:
      return 600;
  }
}

export class CrimeTracker {
  public heat = 0;
  public stars = 0;
  public offenseCount = 0;
  public officerAssaults = 0;
  public warningsGiven = 0;
  public citationCount = 0;
  public lastCrimeAt = -999;
  public lastReasonBn: string | null = null;
  public batonStrikesSinceWarn = 0;
  public warnedActive = false;

  private victimIds = new Set<string>();
  private publicShots = 0;
  private clearDecayTimer = 0;

  public getDistinctVictimCount(): number {
    return this.victimIds.size;
  }

  public recordCrime(input: CrimeEventInput): CrimeReportResult {
    // Driving incidents, speeding, drifting, and accidental collisions never trigger police alerts or penalties
    if (input.kind === 'vehicle_bump_npc' || input.kind === 'ram_police_car') {
      return {
        heat: this.heat,
        stars: this.stars,
        prevStars: this.stars,
        starsIncreased: false,
        reasonBn: this.lastReasonBn ?? '',
        tier: getWantedTierInfo(this.stars).tier,
      };
    }

    const prevStars = this.stars;
    this.clearDecayTimer = 0;
    this.lastCrimeAt = input.nowSec;
    this.offenseCount += 1;

    const isNewVictim = input.victimId ? !this.victimIds.has(input.victimId) : false;
    if (input.victimId) {
      this.victimIds.add(input.victimId);
    }
    const distinctVictims = this.victimIds.size;

    let reason = input.reasonBn ?? 'আইনশৃঙ্খলা ভঙ্গ';
    let minHeat = 0;
    let delta = 0;
    let capAtMinor = false;

    switch (input.kind) {
      case 'assault_civilian': {
        reason = distinctVictims <= 1 ? 'সাধারণ নাগরিকের সাথে ঝামেলা' : 'একাধিক নাগরিকের ওপর হামলা';
        if (distinctVictims <= 1 && this.officerAssaults === 0) {
          if (isNewVictim || this.heat < 34) {
            minHeat = 34;
          } else {
            delta = 8;
          }
          // Keep repeated light punches on a single civilian inside 1-star minor tier
          // until knockdown, second victim, or resisting police
          capAtMinor = this.stars <= 1 && this.warningsGiven < 2;
        } else {
          delta = isNewVictim ? 58 : 16;
        }
        break;
      }
      case 'assault_bodybuilder': {
        reason = distinctVictims <= 1 ? 'রাস্তায় মারামারি' : 'একাধিক ব্যক্তির সাথে সংঘর্ষ';
        if (distinctVictims <= 1 && this.officerAssaults === 0) {
          minHeat = 30;
          delta = isNewVictim ? 0 : 7;
          capAtMinor = this.stars <= 1 && this.warningsGiven < 2;
        } else {
          delta = isNewVictim ? 52 : 14;
        }
        break;
      }
      case 'assault_gang': {
        reason = 'গ্যাং সংঘর্ষ';
        if (distinctVictims <= 1 && this.officerAssaults === 0) {
          delta = isNewVictim ? 22 : 10;
          capAtMinor = this.stars <= 1;
        } else {
          delta = isNewVictim ? 40 : 12;
        }
        break;
      }
      case 'knockdown_civilian': {
        reason = 'নাগরিককে গুরুতরভাবে ভূপাতিত করা';
        delta = 46;
        minHeat = 92;
        break;
      }
      case 'assault_police': {
        this.officerAssaults += 1;
        reason = 'কর্তব্যরত পুলিশের ওপর হামলা';
        delta = this.stars >= 2 ? 68 : 60;
        minHeat = this.officerAssaults >= 3 ? 180 : 102;
        break;
      }
      case 'knockdown_police': {
        this.officerAssaults += 2;
        reason = 'পুলিশ কর্মকর্তাকে অক্ষম করা';
        delta = 115;
        minHeat = 295;
        break;
      }
      case 'hijack_civilian': {
        reason = 'চালকসহ গাড়ি জোর করে দখল';
        delta = 68;
        minHeat = 92;
        break;
      }
      case 'hijack_police': {
        reason = 'পুলিশ প্যাট্রোল গাড়ি ছিনতাই';
        delta = 140;
        minHeat = 185;
        break;
      }
      case 'weapon_fire': {
        this.publicShots += 1;
        reason = 'জনসম্মুখে ব্লাস্টার ব্যবহার';
        delta = this.publicShots >= 2 ? 18 : 14;
        if (this.publicShots >= 3) minHeat = 32;
        break;
      }
      case 'blast_attack': {
        const count = Math.max(0, input.hitCount ?? 0);
        reason = input.hitPolice ? 'পুলিশের দিকে বিস্ফোরক হামলা' : 'জনবহুল এলাকায় স্পার্ক বিস্ফোরণ';
        delta = 52 + count * 22 + (input.hitPolice ? 80 : 0);
        if (input.hitPolice) {
          minHeat = 295;
        } else if (count >= 4) {
          minHeat = 290;
        } else if (count >= 2) {
          minHeat = 175;
        } else if (count >= 1) {
          minHeat = 96;
        } else {
          minHeat = 42;
        }
        break;
      }
      case 'resist_warning': {
        reason = 'পুলিশের সতর্কবার্তা অমান্য করা';
        delta = 38;
        minHeat = 94;
        break;
      }
      case 'flee_baton': {
        reason = 'পুলিশের হাত থেকে পালানোর চেষ্টা';
        delta = 42;
        minHeat = 96;
        break;
      }
    }

    let nextHeat = Math.max(this.heat + delta, minHeat);
    if (capAtMinor) {
      nextHeat = Math.min(nextHeat, 74);
    }

    // Progressive multi-victim escalation floors
    if (distinctVictims >= 7) {
      nextHeat = Math.max(nextHeat, 430);
    } else if (distinctVictims >= 5) {
      nextHeat = Math.max(nextHeat, 290);
    } else if (distinctVictims >= 3) {
      nextHeat = Math.max(nextHeat, 175);
    } else if (distinctVictims >= 2 && input.kind !== 'assault_gang') {
      nextHeat = Math.max(nextHeat, 92);
    }

    this.heat = Math.min(540, Math.max(0, nextHeat));
    this.stars = getStarsForHeat(this.heat);
    this.lastReasonBn = reason;

    return {
      heat: this.heat,
      stars: this.stars,
      prevStars,
      starsIncreased: this.stars > prevStars,
      reasonBn: reason,
      tier: getWantedTierInfo(this.stars).tier,
    };
  }

  public decayIfClear(dt: number, activeStars: number): void {
    if (activeStars > 0) {
      this.clearDecayTimer = 0;
      return;
    }
    if (this.heat > 0) {
      this.heat = Math.max(0, this.heat - dt * 6);
    }
    if (this.victimIds.size > 0 || this.offenseCount > 0 || this.publicShots > 0) {
      this.clearDecayTimer += dt;
      if (this.clearDecayTimer >= 42) {
        this.victimIds.clear();
        this.offenseCount = 0;
        this.officerAssaults = 0;
        this.publicShots = 0;
        this.clearDecayTimer = 0;
      }
    }
  }

  public noteWarning(): number {
    this.warningsGiven += 1;
    this.warnedActive = true;
    return this.warningsGiven;
  }

  public noteBatonStrike(): number {
    this.batonStrikesSinceWarn += 1;
    return this.batonStrikesSinceWarn;
  }

  public recordCitation(): number {
    this.citationCount += 1;
    return this.citationCount;
  }

  public clearActiveWanted(): void {
    this.heat = 0;
    this.stars = 0;
    this.offenseCount = 0;
    this.officerAssaults = 0;
    this.warningsGiven = 0;
    this.batonStrikesSinceWarn = 0;
    this.warnedActive = false;
    this.lastReasonBn = null;
    this.publicShots = 0;
    this.victimIds.clear();
    this.clearDecayTimer = 0;
  }

  public resetAll(): void {
    this.clearActiveWanted();
    this.citationCount = 0;
    this.lastCrimeAt = -999;
  }
}

export function shortestAngleDelta(from: number, to: number): number {
  let d = (to - from + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  return d - Math.PI;
}

export function isInRiver(x: number, z: number, allowBridge = true): boolean {
  if (x > RIVER_MIN_X && x < RIVER_MAX_X) {
    if (allowBridge && isPointOnRiverBridge(x, z, BRIDGE_HALF_Z)) return false;
    return true;
  }
  return false;
}

function isPointInsideCollider(
  x: number,
  z: number,
  radius: number,
  colliders: readonly BoxCollider[],
): boolean {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.maxY < 0.4) continue;
    if (
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    ) {
      return true;
    }
  }
  return false;
}

export function slideAgainstColliders(
  curX: number,
  curZ: number,
  nextX: number,
  nextZ: number,
  radius: number,
  colliders: readonly BoxCollider[],
  out: { x: number; z: number; hit: boolean },
): void {
  let x = nextX;
  let z = nextZ;
  let hit = false;

  // River bank barrier (except the main bridge at z = 0)
  if (isInRiver(x, z, true)) {
    if (!isInRiver(curX, z, true)) {
      x = curX;
    } else if (!isInRiver(x, curZ, true)) {
      z = curZ;
    } else {
      x = curX;
      z = curZ;
    }
    hit = true;
  }

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.maxY < 0.45) continue;
    const minX = c.minX - radius;
    const maxX = c.maxX + radius;
    const minZ = c.minZ - radius;
    const maxZ = c.maxZ + radius;
    if (x > minX && x < maxX && z > minZ && z < maxZ) {
      const penLeft = x - minX;
      const penRight = maxX - x;
      const penTop = z - minZ;
      const penBottom = maxZ - z;
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);
      if (minPen === penLeft) x = minX;
      else if (minPen === penRight) x = maxX;
      else if (minPen === penTop) z = minZ;
      else z = maxZ;
      hit = true;
    }
  }

  // Keep inside expanded playable city bounds
  const minX = WORLD_BOUNDS.minX + 12;
  const maxX = WORLD_BOUNDS.maxX - 12;
  const minZ = WORLD_BOUNDS.minZ + 12;
  const maxZ = WORLD_BOUNDS.maxZ - 12;
  if (x < minX) { x = minX; hit = true; }
  else if (x > maxX) { x = maxX; hit = true; }
  if (z < minZ) { z = minZ; hit = true; }
  else if (z > maxZ) { z = maxZ; hit = true; }

  out.x = x;
  out.z = z;
  out.hit = hit;
}

// Fast 2D slab segment-vs-AABB test for building occlusion in police LOS & pursuit
export function hasSegmentColliderOcclusion(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  colliders: readonly BoxCollider[],
  minOccluderHeight = 1.4,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const segLenSq = dx * dx + dz * dz;
  if (segLenSq < 0.04) return false;

  const minSegX = Math.min(ax, bx);
  const maxSegX = Math.max(ax, bx);
  const minSegZ = Math.min(az, bz);
  const maxSegZ = Math.max(az, bz);

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.maxY < minOccluderHeight) continue;
    if (c.maxX < minSegX || c.minX > maxSegX || c.maxZ < minSegZ || c.minZ > maxSegZ) continue;

    let tmin = 0;
    let tmax = 1;

    if (Math.abs(dx) < 1e-6) {
      if (ax < c.minX || ax > c.maxX) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (c.minX - ax) * invD;
      let t2 = (c.maxX - ax) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-6) {
      if (az < c.minZ || az > c.maxZ) continue;
    } else {
      const invD = 1 / dz;
      let t1 = (c.minZ - az) * invD;
      let t2 = (c.maxZ - az) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmax > 0.04 && tmin < 0.96) return true;
  }
  return false;
}

function nearestValue(
  val: number,
  list: readonly number[],
  playerSideWest: boolean,
  isXAxis = true,
): number {
  let best = list[0];
  let bestD = Infinity;
  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    if (isXAxis) {
      if (!playerSideWest && v < -120) continue;
      if (playerSideWest && v > -120) continue;
    }
    const d = Math.abs(val - v);
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}

export function findRoadSpawnPoint(
  playerX: number,
  playerZ: number,
  preferYaw: number,
  minDist: number,
  maxDist: number,
  out: { x: number; z: number; yaw: number },
  colliders?: readonly BoxCollider[],
  sidewalkOffset = 0,
): boolean {
  const prefFx = Math.sin(preferYaw);
  const prefFz = Math.cos(preferYaw);
  const midDist = (minDist + maxDist) * 0.5;
  let bestScore = Infinity;
  let found = false;

  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const seg = ROAD_SEGMENTS[i];
    // Sample several candidate offsets along each road segment near player
    for (let s = -2; s <= 2; s++) {
      const anchor = seg.axis === 'z' ? playerZ : playerX;
      const along = anchor + s * (midDist * 0.62);
      const clamped = Math.max(seg.min + 6, Math.min(seg.max - 6, along));
      const laneOff = sidewalkOffset !== 0 ? sidewalkOffset : (s >= 0 ? -1.4 : 1.4);
      const cx = seg.axis === 'z' ? seg.coord + laneOff : clamped;
      const cz = seg.axis === 'z' ? clamped : seg.coord + laneOff;

      if (isInRiver(cx, cz, false)) continue;
      if (Math.abs(cx) > 224 || Math.abs(cz) > 218) continue;

      const dx = cx - playerX;
      const dz = cz - playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist || dist > maxDist) continue;
      if (colliders && isPointInsideCollider(cx, cz, sidewalkOffset !== 0 ? 0.55 : 1.45, colliders)) {
        continue;
      }

      const dirDot = dist > 0.1 ? (dx * prefFx + dz * prefFz) / dist : 0;
      const score = Math.abs(dist - midDist) - dirDot * 18;
      if (score < bestScore) {
        bestScore = score;
        out.x = cx;
        out.z = cz;
        // Face toward player along road axis
        if (seg.axis === 'z') {
          out.yaw = playerZ >= cz ? 0 : Math.PI;
        } else {
          out.yaw = playerX >= cx ? Math.PI / 2 : -Math.PI / 2;
        }
        found = true;
      }
    }
  }

  if (!found) {
    // Fallback to main central highway clear of player
    const fallbackZ = Math.max(
      WORLD_BOUNDS.minZ + 38,
      Math.min(WORLD_BOUNDS.maxZ - 38, playerZ + (playerZ >= 0 ? -minDist - 8 : minDist + 8)),
    );
    out.x = playerX < RIVER_BOUNDS.centerX ? -215 : nearestValue(playerX, ROAD_XS, false, true);
    out.z = fallbackZ;
    out.yaw = Math.atan2(playerX - out.x, playerZ - out.z);
  }
  return found;
}

export function computeRoadPursuitTarget(
  cx: number,
  cz: number,
  tx: number,
  tz: number,
  colliders: readonly BoxCollider[],
  out: { x: number; z: number },
): void {
  const dx = tx - cx;
  const dz = tz - cz;
  const distSq = dx * dx + dz * dz;

  // River bridge funneling if target and cruiser are on opposite banks (uses nearest of 3 bridges)
  const cruiserWest = cx < RIVER_BOUNDS.centerX;
  const targetWest = tx < RIVER_BOUNDS.centerX;
  if (cruiserWest !== targetWest) {
    const bridgeZ = getNearestBridgeZ((cz + tz) * 0.5);
    if (Math.abs(cz - bridgeZ) > 6.5) {
      const roadX = cruiserWest ? -215 : -65;
      out.x = roadX;
      out.z = bridgeZ;
      return;
    }
    out.x = targetWest ? -206 : -114;
    out.z = bridgeZ;
    return;
  }

  // Close & unoccluded -> go straight to target
  if (distSq < 28 * 28 && !hasSegmentColliderOcclusion(cx, cz, tx, tz, colliders, 1.3)) {
    out.x = tx;
    out.z = tz;
    return;
  }

  // Snap to road grid intersections and move cleanly along the closer axis
  const nearX = nearestValue(cx, ROAD_XS, cruiserWest, true);
  const nearZ = nearestValue(cz, ROAD_ZS, cruiserWest, false);
  const targetRoadX = nearestValue(tx, ROAD_XS, targetWest, true);
  const targetRoadZ = nearestValue(tz, ROAD_ZS, targetWest, false);

  const distToXRoad = Math.abs(cx - nearX);
  const distToZRoad = Math.abs(cz - nearZ);

  if (distToXRoad <= distToZRoad) {
    // Aligned with a N-S road
    if (distToXRoad > 3.6) {
      out.x = nearX;
      out.z = cz + Math.sign(tz - cz || 1) * 4;
      return;
    }
    if (Math.abs(cz - targetRoadZ) > 6) {
      out.x = nearX;
      out.z = targetRoadZ;
      return;
    }
    out.x = targetRoadX;
    out.z = targetRoadZ;
    return;
  }

  // Aligned with an E-W road
  if (distToZRoad > 3.6) {
    out.x = cx + Math.sign(tx - cx || 1) * 4;
    out.z = nearZ;
    return;
  }
  if (Math.abs(cx - targetRoadX) > 6) {
    out.x = targetRoadX;
    out.z = nearZ;
    return;
  }
  out.x = targetRoadX;
  out.z = targetRoadZ;
}

// ============================================================================
// POOLED POLICE ROADBLOCKS (ACTIVE AT 3★+)
// ============================================================================

interface RoadblockSlot {
  group: THREE.Group;
  active: boolean;
  x: number;
  z: number;
  axis: 'x' | 'z'; // road axis the block spans across
  gapSide: 1 | -1;
  roadWidth: number;
  colliders: [BoxCollider, BoxCollider];
}

function createBarricadeSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // White/navy base
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 160);

  // Diagonal crimson/white warning chevron top & bottom rails
  ctx.fillStyle = '#dc2626';
  for (let x = -40; x < 560; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 12, 34);
    ctx.lineTo(x - 20, 34);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, 126);
    ctx.lineTo(x + 32, 126);
    ctx.lineTo(x + 12, 160);
    ctx.lineTo(x - 20, 160);
    ctx.closePath();
    ctx.fill();
  }

  // Navy central banner
  ctx.fillStyle = '#0f2557';
  ctx.fillRect(0, 36, 512, 88);

  // Crisp gold border hairlines
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 36, 512, 4);
  ctx.fillRect(0, 120, 512, 4);

  // Text
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POLICE · থামুন', 256, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export class PoliceRoadblockManager {
  private readonly slots: RoadblockSlot[] = [];
  private readonly activeColliders: BoxCollider[] = [];
  private readonly signTex: THREE.CanvasTexture;
  private readonly beaconMat: THREE.MeshStandardMaterial;
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];
  private repositionTimer = 0;
  private pulseClock = 0;

  constructor(private readonly scene: THREE.Scene) {
    this.signTex = createBarricadeSignTexture();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.72,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.9,
      metalness: 0.05,
    });
    const boardMat = new THREE.MeshStandardMaterial({
      map: this.signTex,
      roughness: 0.44,
      metalness: 0.08,
    });
    const coneMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.56,
      metalness: 0.04,
    });
    const coneStripeMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.25,
      roughness: 0.32,
    });
    this.beaconMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    });
    this.sharedMats.push(steelMat, rubberMat, boardMat, coneMat, coneStripeMat, this.beaconMat);

    const boardGeo = new THREE.BoxGeometry(2.35, 0.72, 0.09);
    const frameTopGeo = new THREE.BoxGeometry(2.44, 0.06, 0.12);
    const legGeo = new THREE.CylinderGeometry(0.032, 0.034, 1.06, 6);
    const footGeo = new THREE.BoxGeometry(0.14, 0.05, 0.62);
    const beaconGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.11, 8);
    const coneBaseGeo = new THREE.BoxGeometry(0.32, 0.04, 0.32);
    const coneBodyGeo = new THREE.ConeGeometry(0.13, 0.48, 8);
    const coneBandGeo = new THREE.CylinderGeometry(0.068, 0.092, 0.11, 8);
    this.sharedGeos.push(
      boardGeo,
      frameTopGeo,
      legGeo,
      footGeo,
      beaconGeo,
      coneBaseGeo,
      coneBodyGeo,
      coneBandGeo,
    );

    const buildBarricade = (): THREE.Group => {
      const g = new THREE.Group();
      const board = new THREE.Mesh(boardGeo, boardMat);
      board.position.set(0, 0.68, 0);
      board.castShadow = true;
      g.add(board);

      const topRail = new THREE.Mesh(frameTopGeo, steelMat);
      topRail.position.set(0, 1.06, 0);
      const botRail = new THREE.Mesh(frameTopGeo, steelMat);
      botRail.position.set(0, 0.31, 0);
      g.add(topRail, botRail);

      for (const lx of [-1.06, 1.06]) {
        const legF = new THREE.Mesh(legGeo, steelMat);
        legF.position.set(lx, 0.54, 0.12);
        legF.rotation.x = -0.22;
        const legB = new THREE.Mesh(legGeo, steelMat);
        legB.position.set(lx, 0.54, -0.12);
        legB.rotation.x = 0.22;
        const foot = new THREE.Mesh(footGeo, rubberMat);
        foot.position.set(lx, 0.025, 0);
        const beacon = new THREE.Mesh(beaconGeo, this.beaconMat);
        beacon.position.set(lx, 1.14, 0);
        g.add(legF, legB, foot, beacon);
      }
      return g;
    };

    const buildCone = (): THREE.Group => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(coneBaseGeo, rubberMat);
      base.position.y = 0.02;
      const body = new THREE.Mesh(coneBodyGeo, coneMat);
      body.position.y = 0.28;
      const band = new THREE.Mesh(coneBandGeo, coneStripeMat);
      band.position.y = 0.31;
      g.add(base, body, band);
      return g;
    };

    for (let i = 0; i < 3; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const gapSide: 1 | -1 = i % 2 === 0 ? 1 : -1;
      // Place 2 barricades side-by-side covering ~62% of the road, leaving a ~3.3m swerve gap on gapSide
      const shift = -gapSide * 1.35;
      const b1 = buildBarricade();
      b1.position.set(shift - 1.35, 0, 0);
      const b2 = buildBarricade();
      b2.position.set(shift + 1.35, 0, 0);
      group.add(b1, b2);

      const coneOffsets: [number, number][] = [
        [shift - 2.85, 0.55],
        [shift, 0.72],
        [shift + 2.85, 0.55],
        [shift + gapSide * 2.9, -0.55],
      ];
      for (const [cx, cz] of coneOffsets) {
        const cone = buildCone();
        cone.position.set(cx, 0, cz);
        group.add(cone);
      }

      this.scene.add(group);
      this.slots.push({
        group,
        active: false,
        x: 0,
        z: 0,
        axis: 'z',
        gapSide,
        roadWidth: 10,
        colliders: [
          { minX: 0, maxX: 0, minZ: 0, maxZ: 0, maxY: 1.2 },
          { minX: 0, maxX: 0, minZ: 0, maxZ: 0, maxY: 1.2 },
        ],
      });
    }
  }

  public clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].active = false;
      this.slots[i].group.visible = false;
    }
    this.activeColliders.length = 0;
    this.repositionTimer = 0;
  }

  private syncSlotColliders(slot: RoadblockSlot): void {
    const shift = -slot.gapSide * 1.35;
    const offsets = [shift - 1.35, shift + 1.35];
    const halfLen = 1.22;
    const halfThick = 0.34;
    for (let i = 0; i < 2; i++) {
      const c = slot.colliders[i];
      if (slot.axis === 'z') {
        // N-S road -> barricade spans along X
        const bx = slot.x + offsets[i];
        c.minX = bx - halfLen;
        c.maxX = bx + halfLen;
        c.minZ = slot.z - halfThick;
        c.maxZ = slot.z + halfThick;
      } else {
        // E-W road -> barricade spans along Z
        const bz = slot.z + offsets[i];
        c.minX = slot.x - halfThick;
        c.maxX = slot.x + halfThick;
        c.minZ = bz - halfLen;
        c.maxZ = bz + halfLen;
      }
      c.maxY = 1.22;
    }
  }

  private placeSlot(
    slot: RoadblockSlot,
    slotIndex: number,
    playerX: number,
    playerZ: number,
    headX: number,
    headZ: number,
    groundHeightAt?: (x: number, z: number) => number,
  ): boolean {
    let bestScore = Infinity;
    let bestX = 0;
    let bestZ = 0;
    let bestAxis: 'x' | 'z' = 'z';
    let bestWidth = 10;
    let found = false;

    for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
      const seg = ROAD_SEGMENTS[i];
      if (seg.width < 8) continue; // Only block main/arterial roads so player always has a gap
      for (let step = seg.min + 18; step <= seg.max - 18; step += 24) {
        const cx = seg.axis === 'z' ? seg.coord : step;
        const cz = seg.axis === 'z' ? step : seg.coord;
        // Skip river and bridge entirely
        if (cx > RIVER_MIN_X - 10 && cx < RIVER_MAX_X + 10) continue;
        // Avoid placing right inside major intersections
        let nearCross = false;
        if (seg.axis === 'z') {
          for (let k = 0; k < ROAD_ZS.length; k++) {
            if (Math.abs(cz - ROAD_ZS[k]) < 12) { nearCross = true; break; }
          }
        } else {
          for (let k = 0; k < ROAD_XS.length; k++) {
            if (Math.abs(cx - ROAD_XS[k]) < 12) { nearCross = true; break; }
          }
        }
        if (nearCross) continue;

        const dx = cx - playerX;
        const dz = cz - playerZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 34 || dist > 78) continue;

        // Avoid stacking on top of another active roadblock
        let tooClose = false;
        for (let s = 0; s < this.slots.length; s++) {
          if (s === slotIndex || !this.slots[s].active) continue;
          const ox = this.slots[s].x - cx;
          const oz = this.slots[s].z - cz;
          if (ox * ox + oz * oz < 34 * 34) { tooClose = true; break; }
        }
        if (tooClose) continue;

        const forwardDot = (dx * headX + dz * headZ) / dist;
        // Slot 0 strongly prefers ahead of player; slots 1-2 prefer flanking escape corridors
        const targetDot = slotIndex === 0 ? 0.92 : slotIndex === 1 ? 0.35 : -0.15;
        const score = Math.abs(forwardDot - targetDot) * 48 + Math.abs(dist - 50);
        if (score < bestScore) {
          bestScore = score;
          bestX = cx;
          bestZ = cz;
          bestAxis = seg.axis;
          bestWidth = seg.width;
          found = true;
        }
      }
    }

    if (!found) {
      slot.active = false;
      slot.group.visible = false;
      return false;
    }

    slot.active = true;
    slot.x = bestX;
    slot.z = bestZ;
    slot.axis = bestAxis;
    slot.roadWidth = bestWidth;
    const gy = groundHeightAt ? groundHeightAt(bestX, bestZ) : 0;
    slot.group.position.set(bestX, gy, bestZ);
    slot.group.rotation.y = bestAxis === 'z' ? 0 : Math.PI / 2;
    slot.group.visible = true;
    this.syncSlotColliders(slot);
    return true;
  }

  public update(
    dt: number,
    wantedStars: number,
    playerX: number,
    playerZ: number,
    playerVx: number,
    playerVz: number,
    playerYaw: number,
    groundHeightAt?: (x: number, z: number) => number,
  ): void {
    const desired = getWantedTierInfo(wantedStars).desiredRoadblocks;
    if (desired <= 0) {
      if (this.activeColliders.length > 0) this.clear();
      return;
    }

    // Pulse blinking amber barricade beacons cheaply via one shared material
    this.pulseClock += dt;
    const on = Math.sin(this.pulseClock * 9.5) > 0;
    this.beaconMat.emissiveIntensity = on ? 1.85 : 0.25;

    this.repositionTimer -= dt;
    const speed = Math.hypot(playerVx, playerVz);
    const headX = speed > 1.2 ? playerVx / speed : Math.sin(playerYaw);
    const headZ = speed > 1.2 ? playerVz / speed : Math.cos(playerYaw);

    this.activeColliders.length = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (i >= desired) {
        slot.active = false;
        slot.group.visible = false;
        continue;
      }
      const dist = slot.active ? Math.hypot(slot.x - playerX, slot.z - playerZ) : Infinity;
      const behind = slot.active && dist > 38 && (slot.x - playerX) * headX + (slot.z - playerZ) * headZ < -26;
      if (!slot.active || (this.repositionTimer <= 0 && (dist > 96 || (i === 0 && behind)))) {
        this.placeSlot(slot, i, playerX, playerZ, headX, headZ, groundHeightAt);
      }
      if (slot.active) {
        this.activeColliders.push(slot.colliders[0], slot.colliders[1]);
      }
    }
    if (this.repositionTimer <= 0) {
      this.repositionTimer = 3.2;
    }
  }

  public getActiveColliders(): readonly BoxCollider[] {
    return this.activeColliders;
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count += 1;
    }
    return count;
  }

  public appendBlips(out: PoliceRadarBlip[]): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      out.push({
        kind: 'roadblock',
        x: s.x,
        z: s.z,
        yaw: s.axis === 'z' ? 0 : Math.PI / 2,
      });
    }
  }

  public dispose(): void {
    for (const s of this.slots) {
      this.scene.remove(s.group);
    }
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
    this.signTex.dispose();
    this.slots.length = 0;
    this.activeColliders.length = 0;
  }
}
