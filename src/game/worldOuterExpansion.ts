import * as THREE from 'three';
import { applyBoxWorldUVs, mergeStaticGroupMeshes, scaleGeometryUVs } from './meshOptimizer';
import {
  createBananaTree,
  createPalmTree,
  createShadeTree,
  createVillageCow,
} from './models';
import { BoxCollider, LandmarkMarker, NeighborhoodZone, PLAYER_NAME } from './types';
import {
  addArchitecturalWindow,
  addAutoShowroomWorkshop,
  addHospitalComplex,
  addModernHouse,
  addOldHeritageBuilding,
  addPaneledDoorWithSteps,
  addPetrolPumpStation,
  addPlayground,
  addPoliceOutpost,
  addRooftopEquipment,
  addSmallHouse,
  addSpecialtyShop,
  BuildingBuilderContext,
} from './worldBuildings';
import {
  KAIRO_HOME_BUILDING_POS,
  KAIRO_HOME_DOOR_POS,
  PERSONAL_GARAGE_POS,
} from './personalGarage';
import {
  MAP_GREEN_AREAS,
  MAP_ROADS,
  MAP_URBAN_ZONES,
  MAP_WATER_BODIES,
  RIVER_BOUNDS,
  RIVER_BRIDGES,
} from './worldMapData';

export interface OuterExpansionData {
  zones: NeighborhoodZone[];
  landmarks: LandmarkMarker[];
  updateStreaming: (px: number, pz: number, viewDistance: number) => void;
}

interface OuterChunk {
  name: string;
  cx: number;
  cz: number;
  radius: number;
  group: THREE.Group;
}

/** Exact inner spans already drawn by worldBuilder.ts so we never overlap/Z-fight */
const INNER_BUILT_SPANS: Record<string, [number, number]> = {
  ns_0: [-230, 230],
  ns_145: [-220, 220],
  ns_62: [-215, 215],
  ns_215: [-215, 215],
  ns_m65: [-215, 215],
  ns_m215: [-150, 150],
  ew_0: [-235, 225],
  ew_m145_e: [-81, 229],
  ew_m58_e: [-81, 229],
  ew_58_e: [-81, 229],
  ew_145_e: [-81, 229],
  ew_m210: [-81, 229],
  ew_210: [-81, 229],
};

function findNearbyOpenSpot(
  preferredX: number,
  preferredZ: number,
  clearance: number,
  colliders: readonly BoxCollider[],
): { x: number; z: number } {
  const blocked = (x: number, z: number) => {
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
  };
  if (!blocked(preferredX, preferredZ)) return { x: preferredX, z: preferredZ };
  for (let r = 1.5; r <= 12; r += 1.5) {
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const cx = preferredX + Math.cos(ang) * r;
      const cz = preferredZ + Math.sin(ang) * r;
      if (!blocked(cx, cz)) return { x: cx, z: cz };
    }
  }
  return { x: preferredX, z: preferredZ };
}

/**
 * Builds the expanded 820m x 780m outer open world:
 * - 2 new concrete river bridges (North z=-210, South z=+210)
 * - Outer urban ground aprons & seamless road extensions (from worldMapData.ts)
 * - 8 distance-streamed, mesh-merged outer districts (University, New Town,
 *   Sunrise Ave, Lakeview Marina, South Stadium, NW Riverside, West Farmland, SW Woodland)
 * - Interactive Safe Houses (including KAIRO's Home Safe House), hospitals, police outposts,
 *   schools, mosques, markets, restaurants, garages, fuel stations, parks, and lakes.
 *
 * Zero extra PointLights are created so mobile FPS remains smooth.
 */
export function buildWorldOuterExpansion(
  ctx: BuildingBuilderContext,
  colliders: readonly BoxCollider[],
  addTinHouse: (cx: number, cz: number, rotY: number, blueRoof?: boolean, targetParent?: THREE.Group) => void,
  addBench: (wx: number, wz: number, rotY: number, labelBn: string, labelEn: string, isPark?: boolean, targetParent?: THREE.Group) => void,
): OuterExpansionData {
  const chunks: OuterChunk[] = [];
  const createChunk = (name: string, cx: number, cz: number, radius: number): THREE.Group => {
    const group = new THREE.Group();
    group.name = `outer_${name}`;
    ctx.worldGroup.add(group);
    chunks.push({ name, cx, cz, radius, group });
    return group;
  };

  /** Suffixes interactable IDs newly added by reusable worldBuildings helpers */
  const withUniqueInteractables = (tag: string, fn: () => void) => {
    const before = ctx.interactables.length;
    fn();
    for (let i = before; i < ctx.interactables.length; i++) {
      ctx.interactables[i].id = `${ctx.interactables[i].id}_${tag}`;
    }
  };

  // Shared lightweight materials for mosques, safe houses & parks
  const mosqueWallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62 });
  const mosqueDomeMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.38, metalness: 0.14 });
  const mosqueGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.55 });
  const schoolWallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.68 });
  const schoolTrimMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 });
  const safeAccentMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.42, metalness: 0.12 });
  const awningStripeMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.58 });
  const stallWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
  const stallRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 });
  const stallBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 });
  ctx.extraMaterials.push(
    mosqueWallMat,
    mosqueDomeMat,
    mosqueGoldMat,
    schoolWallMat,
    schoolTrimMat,
    safeAccentMat,
    awningStripeMat,
    stallWoodMat,
    stallRedMat,
    stallBlueMat,
  );

  // ---- 1. OUTER URBAN CONCRETE APRONS (y = 0.0, terrain depressed underneath) ----
  for (const area of MAP_URBAN_ZONES) {
    if (area.id === 'urban_core') continue;
    const geo = scaleGeometryUVs(
      new THREE.PlaneGeometry(area.w, area.h),
      Math.max(1, Math.round(area.w / 6)),
      Math.max(1, Math.round(area.h / 6)),
    );
    ctx.extraGeometries.push(geo);
    const mesh = new THREE.Mesh(geo, ctx.mats.sidewalk);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(area.x + area.w / 2, 0.0, area.z + area.h / 2);
    mesh.receiveShadow = true;
    ctx.worldGroup.add(mesh);
  }

  // ---- 2. OUTER PARKS, PADDY FIELDS & LAKES/PONDS (from shared MAP_GREEN_AREAS & MAP_WATER_BODIES) ----
  const innerGreenIds = new Set(['boro_dighi_park', 'east_playground', 'south_lake_bank', 'paddy_w1', 'paddy_w2']);
  const innerWaterIds = new Set(['western_river', 'boro_dighi_water', 'south_pond_water', 'south_lake_water', 'village_west_pond']);

  for (const g of MAP_GREEN_AREAS) {
    if (innerGreenIds.has(g.id)) continue;
    const isPaddy = g.kind === 'paddy';
    const geo = scaleGeometryUVs(
      new THREE.PlaneGeometry(g.w, g.h),
      Math.max(1, Math.round(g.w / 7)),
      Math.max(1, Math.round(g.h / 7)),
    );
    ctx.extraGeometries.push(geo);
    const mesh = new THREE.Mesh(geo, isPaddy ? ctx.mats.paddyGreen : ctx.mats.grass);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(g.x + g.w / 2, isPaddy ? 0.04 : 0.025, g.z + g.h / 2);
    mesh.receiveShadow = true;
    ctx.worldGroup.add(mesh);
  }

  for (const w of MAP_WATER_BODIES) {
    if (innerWaterIds.has(w.id)) continue;
    const geo = new THREE.PlaneGeometry(w.w, w.h);
    ctx.extraGeometries.push(geo);
    const mesh = new THREE.Mesh(geo, ctx.mats.water);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(w.x + w.w / 2, 0.08, w.z + w.h / 2);
    ctx.worldGroup.add(mesh);

    // Subtle stone curb rim around urban lakes
    if (w.x > -100) {
      const rimGeo = applyBoxWorldUVs(new THREE.BoxGeometry(w.w + 1.4, 0.14, w.h + 1.4), w.w + 1.4, 0.14, w.h + 1.4, 4);
      ctx.extraGeometries.push(rimGeo);
      const rim = new THREE.Mesh(rimGeo, ctx.mats.concreteDrain);
      rim.position.set(w.x + w.w / 2, 0.0, w.z + w.h / 2);
      rim.receiveShadow = true;
      ctx.worldGroup.add(rim);
    }
  }

  // ---- 3. TWO NEW CONCRETE RIVER BRIDGES (z = -210 & z = +210) ----
  const bridgeDeckGeo = new THREE.BoxGeometry(60, 0.28, 13.6);
  const bridgePierGeo = new THREE.CylinderGeometry(0.65, 0.85, 2.2, 10);
  const bridgeCurbGeo = applyBoxWorldUVs(new THREE.BoxGeometry(59, 0.28, 1.5), 59, 0.28, 1.5, 3.2);
  const bridgeRailGeo = new THREE.BoxGeometry(59, 0.95, 0.18);
  ctx.extraGeometries.push(bridgeDeckGeo, bridgePierGeo, bridgeCurbGeo, bridgeRailGeo);

  for (const br of RIVER_BRIDGES) {
    if (br.isOriginal) continue;
    const bg = new THREE.Group();
    bg.position.set(RIVER_BOUNDS.centerX, 0, br.z);
    ctx.worldGroup.add(bg);

    const deck = new THREE.Mesh(bridgeDeckGeo, ctx.mats.concreteWall);
    deck.position.set(0, -0.11, 0);
    deck.receiveShadow = true;
    bg.add(deck);

    for (const px of [-20, -7, 7, 20]) {
      for (const pz of [-5.2, 5.2]) {
        const pier = new THREE.Mesh(bridgePierGeo, ctx.mats.concreteDrain);
        pier.position.set(px, -1.2, pz);
        bg.add(pier);
      }
    }
    for (const rz of [-5.9, 5.9]) {
      const curb = new THREE.Mesh(bridgeCurbGeo, ctx.mats.sidewalk);
      curb.position.set(0, 0.14, rz);
      const rail = new THREE.Mesh(bridgeRailGeo, ctx.mats.ironMetal);
      const railZ = rz > 0 ? 6.5 : -6.5;
      rail.position.set(0, 0.65, railZ);
      bg.add(curb, rail);
      // Collide only along outer railings so bridge roadway is 100% open
      ctx.regCollider(RIVER_BOUNDS.centerX, br.z + railZ, 59, 0.4, 2.5);
    }
    const sign = ctx.makeSign('#065f46', '#fde047', '#ffffff', br.nameBn, br.nameEn.toUpperCase(), 5.6, 1.0);
    sign.position.set(27, 2.6, -6.2);
    sign.rotation.y = Math.PI / 2;
    bg.add(sign);
  }

  // ---- 4. EXPANDED OUTER ROAD NETWORK (derived directly from MAP_ROADS) ----
  const roadGroup = new THREE.Group();
  roadGroup.name = 'outer_roads';
  ctx.worldGroup.add(roadGroup);

  const addOuterRoadStrip = (
    axis: 'x' | 'z',
    coord: number,
    start: number,
    end: number,
    width: number,
    kind: string,
    yLevel: number,
  ) => {
    const len = end - start;
    if (len < 1.5) return;
    const mid = (start + end) * 0.5;
    const mat =
      kind === 'highway' || kind === 'avenue'
        ? ctx.mats.asphaltRoad
        : kind === 'street'
          ? ctx.mats.asphaltPlain
          : kind === 'brick'
            ? ctx.mats.brickRoad
            : ctx.mats.villageDirt;
    const geo = new THREE.PlaneGeometry(width, len);
    if (mat === ctx.mats.asphaltRoad) {
      scaleGeometryUVs(geo, 1, Math.max(1, len / 18));
    } else if (mat === ctx.mats.asphaltPlain) {
      scaleGeometryUVs(geo, Math.max(1, width / 9), Math.max(1, len / 14));
    } else if (mat === ctx.mats.brickRoad) {
      scaleGeometryUVs(geo, Math.max(1, width / 5), Math.max(1, len / 7));
    } else {
      scaleGeometryUVs(geo, Math.max(1, width / 6), Math.max(1, len / 6));
    }
    ctx.extraGeometries.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    if (axis === 'x') {
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(mid, yLevel, coord);
    } else {
      mesh.position.set(coord, yLevel, mid);
    }
    mesh.receiveShadow = true;
    roadGroup.add(mesh);
  };

  for (const r of MAP_ROADS) {
    if (r.kind === 'bridge' || r.id === 'ew_18_spur') continue;
    const y = r.yLevel ?? (r.axis === 'z' ? 0.044 : 0.022);
    const pad = r.width * 0.45;
    const fullMin = r.min - pad;
    const fullMax = r.max + pad;
    const inner = INNER_BUILT_SPANS[r.id];
    if (inner) {
      if (fullMin < inner[0] - 0.5) {
        addOuterRoadStrip(r.axis, r.coord, fullMin, inner[0] + 0.5, r.width, r.kind, y);
      }
      if (fullMax > inner[1] + 0.5) {
        addOuterRoadStrip(r.axis, r.coord, inner[1] - 0.5, fullMax, r.width, r.kind, y);
      }
    } else {
      addOuterRoadStrip(r.axis, r.coord, fullMin, fullMax, r.width, r.kind, y);
    }
  }

  // ---- HELPER BUILDERS FOR MOSQUE, SCHOOL, SAFE HOUSE & OPEN MARKET ----
  const addOuterMosque = (
    parent: THREE.Group,
    cx: number,
    cz: number,
    rotY: number,
    nameBn: string,
    nameEn: string,
  ) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    parent.add(g);

    const w = 13;
    const d = 11;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 6.2, d), mosqueWallMat);
    body.position.y = 3.1;
    body.castShadow = true;
    body.receiveShadow = true;
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.7, d + 0.4), mosqueDomeMat);
    parapet.position.y = 6.55;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mosqueDomeMat);
    dome.position.y = 6.8;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.3, 6), mosqueGoldMat);
    finial.position.y = 10.8;
    g.add(body, parapet, dome, finial);

    for (const mx of [-5.8, 5.8]) {
      const min = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 12.2, 8), mosqueWallMat);
      min.position.set(mx, 6.1, -4.8);
      min.castShadow = true;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.8, 8), mosqueDomeMat);
      cap.position.set(mx, 13.1, -4.8);
      g.add(min, cap);
    }

    addPaneledDoorWithSteps(ctx, g, 0, 0.08, d / 2 + 0.04, 0, mosqueDomeMat, true);
    for (const wx of [-3.8, 3.8]) {
      addArchitecturalWindow(ctx, g, wx, 2.8, d / 2 + 0.04, 0, { w: 1.5, h: 2.0, hasChajja: true });
    }
    const sign = ctx.makeSign('#065f46', '#fde047', '#ffffff', nameBn, nameEn.toUpperCase(), 6.8, 1.05);
    sign.position.set(0, 5.1, d / 2 + 0.14);
    g.add(sign);

    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    ctx.regCollider(cx, cz, w * cos + d * sin, w * sin + d * cos, 7);
  };

  const addOuterSchool = (
    parent: THREE.Group,
    cx: number,
    cz: number,
    rotY: number,
    nameBn: string,
    nameEn: string,
    floors = 2,
  ) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    parent.add(g);

    const w = 18;
    const d = 10;
    const h = floors * 3.4 + 0.6;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), schoolWallMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.55, d + 0.4), schoolTrimMat);
    trim.position.y = h + 0.28;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.3, d + 1.0), ctx.mats.concreteDrain);
    plinth.position.y = 0.15;
    g.add(body, trim, plinth);

    addPaneledDoorWithSteps(ctx, g, 0, 0.15, d / 2 + 0.04, 0, schoolTrimMat, true);
    for (let f = 0; f < floors; f++) {
      const wy = f * 3.4 + 2.0;
      for (const wx of [-6.4, -3.2, 3.2, 6.4]) {
        addArchitecturalWindow(ctx, g, wx, wy, d / 2 + 0.04, 0, { w: 1.8, h: 1.35, hasChajja: true });
      }
    }
    addRooftopEquipment(ctx, g, w - 1.2, d - 1.2, h + 0.55, schoolTrimMat, false);
    const sign = ctx.makeSign('#7f1d1d', '#fde68a', '#ffffff', nameBn, nameEn.toUpperCase(), 8.8, 1.15);
    sign.position.set(0, h - 0.55, d / 2 + 0.14);
    g.add(sign);

    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    ctx.regCollider(cx, cz, w * cos + d * sin, w * sin + d * cos, h + 0.5);
  };

  const addOuterMarketStalls = (
    parent: THREE.Group,
    cx: number,
    cz: number,
    rotY: number,
    nameBn: string,
    nameEn: string,
  ) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    parent.add(g);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(18, 0.16, 12), ctx.mats.concreteDrain);
    pad.position.y = 0.08;
    pad.receiveShadow = true;
    g.add(pad);

    const roofMats = [stallRedMat, stallBlueMat, awningStripeMat];
    for (let i = 0; i < 3; i++) {
      const sx = -5.6 + i * 5.6;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, 2.2), stallWoodMat);
      counter.position.set(sx, 0.62, -2.0);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.18, 4.2), roofMats[i % roofMats.length]);
      canopy.position.set(sx, 3.05, -1.6);
      canopy.rotation.x = 0.12;
      g.add(counter, canopy);
      for (const px of [-2.0, 2.0]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.9, 6), ctx.mats.bamboo);
        post.position.set(sx + px, 1.55, -3.2);
        g.add(post);
      }
    }
    const sign = ctx.makeSign('#b45309', '#fef08a', '#ffffff', nameBn, nameEn.toUpperCase(), 7.8, 1.05);
    sign.position.set(0, 3.9, 0.6);
    g.add(sign);

    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    ctx.regCollider(cx, cz - 2.0 * Math.cos(rotY), 15.5 * cos + 3.0 * sin, 15.5 * sin + 3.0 * cos, 3.2);
  };

  const addSafeHouseBuilding = (
    parent: THREE.Group,
    id: string,
    cx: number,
    cz: number,
    rotY: number,
    nameBn: string,
    nameEn: string,
  ) => {
    addSmallHouse(ctx, parent, cx, cz, rotY, 2, 0xd1fae5, 0x065f46);
    const frontDist = 5.6;
    const fx = cx + Math.sin(rotY) * frontDist;
    const fz = cz + Math.cos(rotY) * frontDist;

    const sign = ctx.makeSign('#064e3b', '#34d399', '#ecfdf5', `${nameBn} · বিশ্রাম ও সেভ`, `${nameEn.toUpperCase()} · REST & SAVE`, 5.4, 0.95);
    sign.position.set(cx + Math.sin(rotY) * 4.4, 3.4, cz + Math.cos(rotY) * 4.4);
    sign.rotation.y = rotY;
    parent.add(sign);

    // Subtle ground welcome mat indicating safe house door
    const matGeo = new THREE.PlaneGeometry(2.6, 1.6);
    ctx.extraGeometries.push(matGeo);
    const welcomeMat = new THREE.Mesh(matGeo, safeAccentMat);
    welcomeMat.rotation.x = -Math.PI / 2;
    welcomeMat.rotation.z = -rotY;
    welcomeMat.position.set(fx, 0.06, fz);
    parent.add(welcomeMat);

    ctx.interactables.push({
      id: `safehouse_${id}`,
      type: 'safe_house',
      labelBn: nameBn,
      labelEn: nameEn,
      promptText: `[E] ${nameBn} · বিশ্রাম ও গেম সেভ`,
      position: new THREE.Vector3(fx, 0, fz),
      radius: 3.8,
      landmarkId: id,
    });
  };

  const scatterTrees = (
    parent: THREE.Group,
    spots: [number, number, 'shade' | 'palm' | 'banana', number?][],
  ) => {
    for (let i = 0; i < spots.length; i++) {
      const [tx, tz, kind, scale = 1.05] = spots[i];
      const obj =
        kind === 'palm'
          ? createPalmTree(ctx.mats, 7.6 * scale)
          : kind === 'banana'
            ? createBananaTree()
            : createShadeTree(ctx.mats, scale);
      obj.position.set(tx, 0, tz);
      obj.rotation.y = i * 1.17;
      parent.add(obj);
    }
  };

  // ---- 5. KAIRO'S COZY BANGLADESHI HOME (paired right beside KAIRO's 2-Car Personal Garage) ----
  const homeSpot = { x: KAIRO_HOME_DOOR_POS.x, z: KAIRO_HOME_DOOR_POS.z };
  addSmallHouse(
    ctx,
    ctx.worldGroup,
    KAIRO_HOME_BUILDING_POS.x,
    KAIRO_HOME_BUILDING_POS.z,
    KAIRO_HOME_BUILDING_POS.rotY,
    2,
    0xfef3c7,
    0x065f46,
  );
  const homeSign = ctx.makeSign('#064e3b', '#34d399', '#ecfdf5', `${PLAYER_NAME}-এর বাড়ি`, `${PLAYER_NAME}'S HOUSE`, 4.4, 0.85);
  homeSign.position.set(homeSpot.x + 1.15, 3.35, homeSpot.z);
  homeSign.rotation.y = -Math.PI / 2;
  ctx.worldGroup.add(homeSign);

  // Subtle ground welcome mat indicating house entrance
  const homePadGeo = new THREE.PlaneGeometry(2.4, 2.2);
  ctx.extraGeometries.push(homePadGeo);
  const homePad = new THREE.Mesh(homePadGeo, safeAccentMat);
  homePad.rotation.x = -Math.PI / 2;
  homePad.position.set(homeSpot.x, 0.065, homeSpot.z);
  ctx.worldGroup.add(homePad);

  // Subtle stone walkway connecting KAIRO's front door to the garage driveway
  const walkGeo = new THREE.PlaneGeometry(2.2, 7.6);
  ctx.extraGeometries.push(walkGeo);
  const walkway = new THREE.Mesh(walkGeo, ctx.mats.sidewalk);
  walkway.rotation.x = -Math.PI / 2;
  walkway.position.set(homeSpot.x, 0.045, (homeSpot.z + PERSONAL_GARAGE_POS.z) / 2);
  ctx.worldGroup.add(walkway);

  ctx.interactables.push({
    id: 'safehouse_home_kairo',
    type: 'safe_house',
    labelBn: `${PLAYER_NAME}-এর বাড়ি`,
    labelEn: `${PLAYER_NAME}'s House`,
    promptText: `${PLAYER_NAME}'s House`,
    position: new THREE.Vector3(homeSpot.x, 0, homeSpot.z),
    radius: 3.8,
    landmarkId: 'home_safehouse',
  });

  // ============================================================================
  // 6. EIGHT STREAMED OUTER DISTRICTS
  // ============================================================================

  // CHUNK 1: NORTH-CENTRAL — University & Tech Park (x: -55..205, z: -348..-220)
  const chNorth = createChunk('north_university', 72, -286, 138);
  addOuterSchool(chNorth, 32, -330, 0, 'স্ট্রিটভার্স বিশ্ববিদ্যালয়', 'STREETVERSE UNIVERSITY', 3);
  addPlayground(ctx, chNorth, 32, -252);
  addOuterMosque(chNorth, -32, -252, Math.PI / 2, 'বিশ্ববিদ্যালয় জামে মসজিদ', 'UNIVERSITY JAME MOSQUE');
  addSpecialtyShop(ctx, chNorth, {
    id: 'north_campus_cafe',
    kind: 'restaurant',
    cx: 102,
    cz: -252,
    rotY: 0,
    titleBn: 'ক্যাম্পাস গার্ডেন রেস্তোরাঁ',
    titleEn: 'CAMPUS GARDEN RESTAURANT',
    bannerBg: '#991b1b',
    wallHex: 0xfef3c7,
  });
  withUniqueInteractables('north_fuel', () => {
    addPetrolPumpStation(ctx, chNorth, 178, -250, 0);
  });
  addSafeHouseBuilding(chNorth, 'north_safehouse', 102, -322, 0, 'উত্তর সেফ হাউস', 'North Safe House');
  addModernHouse(ctx, chNorth, -32, -322, 0, 3, 0x0369a1);
  addModernHouse(ctx, chNorth, 178, -322, 0, 4, 0x0f766e);
  addSmallHouse(ctx, chNorth, 128, -322, 0, 2, 0xe2e8f0);
  addBench(20, -304, 0, 'ক্যাম্পাস বেঞ্চ', 'Campus Bench', true, chNorth);
  addBench(44, -304, 0, 'ক্যাম্পাস বেঞ্চ', 'Campus Bench', true, chNorth);
  scatterTrees(chNorth, [
    [16, -306, 'shade', 1.15], [48, -306, 'shade', 1.15], [16, -326, 'palm', 1.0], [48, -326, 'palm', 1.0],
    [-46, -240, 'shade', 1.1], [86, -320, 'palm', 1.0], [156, -310, 'shade', 1.1],
  ]);

  // CHUNK 2: NORTH-EAST — New Town & Grand Market (x: 225..358, z: -348..-155)
  const chNE = createChunk('ne_new_town', 292, -252, 118);
  withUniqueInteractables('ne_hosp', () => {
    addHospitalComplex(ctx, chNE, 330, -248, -Math.PI / 2);
  });
  withUniqueInteractables('ne_police', () => {
    addPoliceOutpost(ctx, chNE, 255, -248, 0);
  });
  addSpecialtyShop(ctx, chNE, {
    id: 'newtown_grand_market',
    kind: 'supermarket',
    cx: 255,
    cz: -178,
    rotY: 0,
    titleBn: 'নিউ টাউন গ্র্যান্ড মার্কেট',
    titleEn: 'NEW TOWN GRAND MARKET',
    bannerBg: '#15803d',
    wallHex: 0xfef9c3,
  });
  addOuterMarketStalls(chNE, 330, -178, 0, 'নিউ টাউন কাঁচাবাজার', 'NEW TOWN BAZAAR');
  addSpecialtyShop(ctx, chNE, {
    id: 'newtown_restaurant',
    kind: 'restaurant',
    cx: 330,
    cz: -322,
    rotY: -Math.PI / 2,
    titleBn: 'স্কাইলাইন ডাইন ও গ্রিল',
    titleEn: 'SKYLINE DINE & GRILL',
    bannerBg: '#9a3412',
    wallHex: 0xffedd5,
  });
  withUniqueInteractables('ne_garage', () => {
    addAutoShowroomWorkshop(ctx, chNE, 255, -104, Math.PI / 2);
  });
  addModernHouse(ctx, chNE, 330, -104, -Math.PI / 2, 4, 0x1e3a8a);
  addModernHouse(ctx, chNE, 274, -178, 0, 3, 0x7c2d12);
  addBench(240, -304, 0, 'নিউ টাউন পার্ক বেঞ্চ', 'New Town Park Bench', true, chNE);
  scatterTrees(chNE, [
    [234, -334, 'shade', 1.15], [272, -334, 'palm', 1.05], [234, -302, 'palm', 1.0],
    [272, -302, 'shade', 1.1], [312, -310, 'shade', 1.0],
  ]);

  // CHUNK 3: EAST — Sunrise Avenue & Port Market (x: 225..358, z: -135..195)
  const chEast = createChunk('east_sunrise', 292, 30, 145);
  addOuterMosque(chEast, 255, -28, Math.PI / 2, 'সূর্যোদয় কেন্দ্রীয় মসজিদ', 'SUNRISE CENTRAL MOSQUE');
  addSpecialtyShop(ctx, chEast, {
    id: 'east_port_market',
    kind: 'fruit',
    cx: 255,
    cz: 28,
    rotY: Math.PI / 2,
    titleBn: 'বন্দর ফ্রেশ মার্কেট',
    titleEn: 'PORT FRESH MARKET',
    bannerBg: '#047857',
    wallHex: 0xecfccb,
  });
  addSafeHouseBuilding(chEast, 'east_safehouse', 255, 102, Math.PI / 2, 'পূর্ব সেফ হাউস', 'East Safe House');
  withUniqueInteractables('east_fuel', () => {
    addPetrolPumpStation(ctx, chEast, 330, 102, -Math.PI / 2);
  });
  addOuterSchool(chEast, 255, 178, Math.PI / 2, 'সূর্যোদয় উচ্চ বিদ্যালয়', 'SUNRISE HIGH SCHOOL', 2);
  addSpecialtyShop(ctx, chEast, {
    id: 'sunrise_bistro',
    kind: 'bakery',
    cx: 330,
    cz: 178,
    rotY: -Math.PI / 2,
    titleBn: 'সূর্যোদয় ক্যাফে ও বেকারি',
    titleEn: 'SUNRISE CAFE & BAKERY',
    bannerBg: '#b45309',
    wallHex: 0xfde68a,
  });
  addModernHouse(ctx, chEast, 236, -28, Math.PI / 2, 4, 0x334155);
  addModernHouse(ctx, chEast, 236, 102, Math.PI / 2, 3, 0x0f766e);
  addBench(314, -26, Math.PI / 2, 'সূর্যোদয় পার্ক বেঞ্চ', 'Sunrise Park Bench', true, chEast);
  addBench(314, 26, Math.PI / 2, 'সূর্যোদয় পার্ক বেঞ্চ', 'Sunrise Park Bench', true, chEast);
  scatterTrees(chEast, [
    [314, -38, 'palm', 1.1], [346, -38, 'shade', 1.2], [314, 38, 'shade', 1.2],
    [346, 38, 'palm', 1.1], [316, 22, 'banana', 1.0], [346, -2, 'palm', 1.05],
    [330, -34, 'shade', 1.1], [330, 32, 'shade', 1.1],
  ]);

  // CHUNK 4: SOUTH-EAST — Lakeview Marina (x: 220..358, z: 215..350)
  const chSE = createChunk('se_lakeview', 290, 282, 96);
  addSpecialtyShop(ctx, chSE, {
    id: 'lakeview_restaurant',
    kind: 'restaurant',
    cx: 330,
    cz: 248,
    rotY: -Math.PI / 2,
    titleBn: 'লেকভিউ মেরিনা রেস্তোরাঁ',
    titleEn: 'LAKEVIEW MARINA RESTAURANT',
    bannerBg: '#0e7490',
    wallHex: 0xe0f2fe,
  });
  addOuterMosque(chSE, 255, 322, 0, 'লেকভিউ মসজিদ', 'LAKEVIEW MOSQUE');
  addSmallHouse(ctx, chSE, 324, 322, -Math.PI / 2, 2, 0xfef3c7);
  addSmallHouse(ctx, chSE, 236, 322, 0, 2, 0xdbeafe);
  addBench(233, 248, Math.PI / 2, 'মেরিনা বেঞ্চ', 'Marina Bench', true, chSE);
  addBench(276, 248, -Math.PI / 2, 'মেরিনা বেঞ্চ', 'Marina Bench', true, chSE);
  scatterTrees(chSE, [
    [232, 228, 'palm', 1.15], [276, 228, 'palm', 1.15], [232, 268, 'shade', 1.15],
    [276, 268, 'shade', 1.15], [316, 306, 'shade', 1.2], [344, 306, 'shade', 1.15],
    [344, 336, 'palm', 1.1], [316, 336, 'shade', 1.2],
  ]);

  // CHUNK 5: SOUTH-CENTRAL — South Port & Stadium (x: -55..205, z: 220..348)
  const chSouth = createChunk('south_stadium', 72, 286, 138);
  addPlayground(ctx, chSouth, 32, 318);
  withUniqueInteractables('south_police', () => {
    addPoliceOutpost(ctx, chSouth, -32, 248, 0);
  });
  withUniqueInteractables('south_hosp', () => {
    addHospitalComplex(ctx, chSouth, 102, 248, 0);
  });
  addOuterMarketStalls(chSouth, 32, 248, 0, 'দক্ষিণ বন্দর বাজার', 'SOUTH PORT MARKET');
  withUniqueInteractables('south_garage', () => {
    addAutoShowroomWorkshop(ctx, chSouth, 180, 248, Math.PI);
  });
  addOuterSchool(chSouth, -32, 322, 0, 'দক্ষিণ সিটি কলেজ', 'SOUTH CITY COLLEGE', 2);
  addSpecialtyShop(ctx, chSouth, {
    id: 'south_stadium_diner',
    kind: 'restaurant',
    cx: 102,
    cz: 322,
    rotY: Math.PI,
    titleBn: 'স্টেডিয়াম কাবাব হাউস',
    titleEn: 'STADIUM KABAB HOUSE',
    bannerBg: '#991b1b',
    wallHex: 0xfef3c7,
  });
  addModernHouse(ctx, chSouth, 128, 322, Math.PI, 3, 0x0369a1);
  addBench(168, 308, 0, 'বোটানিক্যাল বেঞ্চ', 'Botanical Bench', true, chSouth);
  addBench(190, 308, 0, 'বোটানিক্যাল বেঞ্চ', 'Botanical Bench', true, chSouth);
  scatterTrees(chSouth, [
    [164, 306, 'shade', 1.2], [194, 306, 'shade', 1.2], [164, 332, 'palm', 1.1],
    [194, 332, 'palm', 1.1], [178, 320, 'shade', 1.25], [14, 304, 'palm', 1.0],
    [48, 304, 'palm', 1.0],
  ]);

  // CHUNK 6: NORTH-WEST (Trans-River) — North Riverside Village (x: -360..-222, z: -348..-155)
  const chNW = createChunk('nw_riverside_village', -292, -252, 112);
  addOuterMosque(chNW, -255, -180, 0, 'উত্তর চর জামে মসজিদ', 'NORTH CHAR MOSQUE');
  addOuterSchool(chNW, -330, -248, Math.PI / 2, 'নদীপার প্রাথমিক বিদ্যালয়', 'RIVERSIDE PRIMARY SCHOOL', 1);
  addOuterMarketStalls(chNW, -330, -178, Math.PI / 2, 'উত্তর গ্রামের হাট', 'NORTH VILLAGE HAAT');
  addTinHouse(-248, -230, Math.PI / 2, false, chNW);
  addTinHouse(-272, -230, 0.2, true, chNW);
  addTinHouse(-248, -272, Math.PI, true, chNW);
  addTinHouse(-318, -272, -0.15, false, chNW);
  addTinHouse(-342, -230, 0.1, true, chNW);
  addOldHeritageBuilding(ctx, chNW, -274, -178, 0, 2);
  addBench(-242, -248, -Math.PI / 2, 'পুকুরপাড় মাচা', 'Pondside Bench', false, chNW);
  const nwCow = createVillageCow();
  nwCow.position.set(-262, 0, -320);
  nwCow.rotation.y = 0.7;
  chNW.add(nwCow);
  scatterTrees(chNW, [
    [-238, -264, 'palm', 1.05], [-276, -264, 'palm', 1.05], [-240, -310, 'shade', 1.2],
    [-272, -332, 'shade', 1.15], [-252, -336, 'palm', 1.1], [-348, -262, 'banana', 1.0],
    [-314, -228, 'banana', 1.0], [-346, -200, 'shade', 1.1], [-236, -334, 'shade', 1.1],
  ]);

  // CHUNK 7: FAR WEST (Trans-River) — West Farmland & Village (x: -360..-268, z: -135..135)
  const chWest = createChunk('west_farmland', -324, 0, 138);
  addSafeHouseBuilding(chWest, 'west_safehouse', -330, -28, Math.PI / 2, 'পশ্চিম গ্রাম সেফ হাউস', 'West Village Safe House');
  addSpecialtyShop(ctx, chWest, {
    id: 'west_village_clinic',
    kind: 'pharmacy',
    cx: -255,
    cz: -102,
    rotY: -Math.PI / 2,
    titleBn: 'গ্রামীণ স্বাস্থ্য ক্লিনিক',
    titleEn: 'RURAL HEALTH CLINIC',
    bannerBg: '#047857',
    wallHex: 0xd1fae5,
  });
  addSpecialtyShop(ctx, chWest, {
    id: 'west_tea_diner',
    kind: 'restaurant',
    cx: -255,
    cz: 102,
    rotY: -Math.PI / 2,
    titleBn: 'কৃষক বাংলা হোটেল ও চা',
    titleEn: 'KRISHOK BANGLA HOTEL',
    bannerBg: '#92400e',
    wallHex: 0xfef3c7,
  });
  withUniqueInteractables('west_fuel', () => {
    addPetrolPumpStation(ctx, chWest, -255, -28, -Math.PI / 2);
  });
  addTinHouse(-330, -10, Math.PI / 2, true, chWest);
  addTinHouse(-318, -50, -0.2, false, chWest);
  addTinHouse(-342, 50, 0.2, false, chWest);
  addTinHouse(-272, 102, Math.PI / 2, true, chWest);
  addTinHouse(-272, -102, 0.1, false, chWest);
  addBench(-328, 30, 0, 'গ্রামের বটতলা বেঞ্চ', 'Village Park Bench', false, chWest);
  const wCow = createVillageCow();
  wCow.position.set(-330, 0, -96);
  wCow.rotation.y = -0.5;
  chWest.add(wCow);
  scatterTrees(chWest, [
    [-346, 18, 'shade', 1.2], [-314, 18, 'palm', 1.05], [-346, 42, 'palm', 1.05],
    [-314, 42, 'shade', 1.15], [-330, 28, 'shade', 1.3], [-316, -24, 'banana', 1.0],
    [-344, -44, 'banana', 1.0], [-270, 32, 'palm', 1.0], [-270, -40, 'palm', 1.0],
  ]);

  // CHUNK 8: SOUTH-WEST (Trans-River) — SW Haat & Woodland (x: -360..-222, z: 155..348)
  const chSW = createChunk('sw_haat_woodland', -292, 252, 112);
  addOuterMarketStalls(chSW, -255, 178, 0, 'দক্ষিণ-পশ্চিম গ্রামীণ হাট', 'SOUTH-WEST RURAL HAAT');
  addOuterMosque(chSW, -330, 178, Math.PI / 2, 'বনভূমি জামে মসজিদ', 'WOODLAND JAME MOSQUE');
  addTinHouse(-248, 228, -Math.PI / 2, false, chSW);
  addTinHouse(-274, 228, 0.15, true, chSW);
  addTinHouse(-248, 270, Math.PI, true, chSW);
  addTinHouse(-274, 270, -0.2, false, chSW);
  addBench(-242, 248, -Math.PI / 2, 'বনপাড় বেঞ্চ', 'Woodland Bench', false, chSW);
  scatterTrees(chSW, [
    [-346, 232, 'shade', 1.25], [-322, 232, 'shade', 1.2], [-334, 250, 'shade', 1.3],
    [-348, 264, 'palm', 1.1], [-318, 264, 'shade', 1.2], [-344, 308, 'shade', 1.3],
    [-320, 308, 'shade', 1.25], [-332, 326, 'shade', 1.35], [-348, 336, 'palm', 1.15],
    [-316, 336, 'shade', 1.2], [-238, 262, 'palm', 1.05], [-276, 262, 'banana', 1.0],
    [-254, 316, 'palm', 1.05], [-274, 328, 'shade', 1.15],
  ]);

  // Merge static meshes inside every outer chunk for high mobile FPS
  for (const ch of chunks) {
    const merged = mergeStaticGroupMeshes(ch.group, { disposeSourceGeometries: false });
    for (const m of merged) {
      ctx.extraGeometries.push(m.geometry);
    }
  }

  // ---- 7. OUTER ZONES & ACCURATE LANDMARK MARKERS ----
  const zones: NeighborhoodZone[] = [
    { id: 'north_university', nameBn: 'ইউনিভার্সিটি ও টেক পার্ক', nameEn: 'University & Tech Park', centerX: 60, centerZ: -312, radius: 112, ambience: 'residential' },
    { id: 'ne_new_town', nameBn: 'নিউ টাউন ও গ্র্যান্ড মার্কেট', nameEn: 'New Town & Grand Market', centerX: 292, centerZ: -260, radius: 98, ambience: 'bazaar' },
    { id: 'east_sunrise', nameBn: 'সূর্যোদয় এভিনিউ ও পার্ক', nameEn: 'Sunrise Avenue & Park', centerX: 296, centerZ: 10, radius: 108, ambience: 'park' },
    { id: 'se_lakeview', nameBn: 'লেকভিউ মেরিনা', nameEn: 'Lakeview Marina', centerX: 290, centerZ: 286, radius: 88, ambience: 'park' },
    { id: 'south_stadium', nameBn: 'দক্ষিণ বন্দর ও স্টেডিয়াম', nameEn: 'South Port & Stadium', centerX: 68, centerZ: 306, radius: 112, ambience: 'bazaar' },
    { id: 'nw_riverside', nameBn: 'নদীপার উত্তর গ্রাম', nameEn: 'North Riverside Village', centerX: -292, centerZ: -260, radius: 96, ambience: 'village' },
    { id: 'west_farmland', nameBn: 'পদ্মা কৃষক পল্লী', nameEn: 'West Farmland Village', centerX: -324, centerZ: 0, radius: 96, ambience: 'village' },
    { id: 'sw_woodland', nameBn: 'দক্ষিণ-পশ্চিম হাট ও বনভূমি', nameEn: 'SW Haat & Woodland', centerX: -292, centerZ: 260, radius: 96, ambience: 'village' },
  ];

  const landmarks: LandmarkMarker[] = [
    // Bridges
    { id: 'north_river_bridge', nameBn: 'উত্তর নদী সেতু', nameEn: 'North River Bridge', x: RIVER_BOUNDS.centerX, z: -210, category: 'bridge' },
    { id: 'south_river_bridge', nameBn: 'দক্ষিণ নদী সেতু', nameEn: 'South River Bridge', x: RIVER_BOUNDS.centerX, z: 210, category: 'bridge' },

    // Safe Houses & Personal Garage (KAIRO's House + 2-Car Personal Garage)
    { id: 'home_safehouse', nameBn: `${PLAYER_NAME}-এর বাড়ি`, nameEn: `${PLAYER_NAME}'s House`, x: Math.round(homeSpot.x), z: Math.round(homeSpot.z), category: 'safe_house' },
    { id: 'personal_garage', nameBn: `${PLAYER_NAME}-এর গ্যারেজ`, nameEn: `${PLAYER_NAME}'s Garage`, x: Math.round(PERSONAL_GARAGE_POS.x - 4), z: Math.round(PERSONAL_GARAGE_POS.z), category: 'garage' },
    { id: 'north_safehouse', nameBn: 'উত্তর সেফ হাউস', nameEn: 'North Safe House', x: 102, z: -322, category: 'safe_house' },
    { id: 'east_safehouse', nameBn: 'পূর্ব সেফ হাউস', nameEn: 'East Safe House', x: 255, z: 102, category: 'safe_house' },
    { id: 'west_safehouse', nameBn: 'পশ্চিম গ্রাম সেফ হাউস', nameEn: 'West Village Safe House', x: -330, z: -28, category: 'safe_house' },

    // North University & Tech Park
    { id: 'streetverse_uni', nameBn: 'স্ট্রিটভার্স বিশ্ববিদ্যালয়', nameEn: 'Streetverse University', x: 32, z: -330, category: 'school' },
    { id: 'north_playground', nameBn: 'বিশ্ববিদ্যালয় খেলার মাঠ', nameEn: 'University Sports Field', x: 32, z: -252, category: 'sports' },
    { id: 'north_uni_mosque', nameBn: 'বিশ্ববিদ্যালয় জামে মসজিদ', nameEn: 'University Jame Mosque', x: -32, z: -252, category: 'mosque' },
    { id: 'north_campus_cafe', nameBn: 'ক্যাম্পাস গার্ডেন রেস্তোরাঁ', nameEn: 'Campus Garden Restaurant', x: 102, z: -252, category: 'restaurant' },
    { id: 'north_fuel_station', nameBn: 'উত্তর হাইওয়ে ফুয়েল পাম্প', nameEn: 'North Highway Fuel Station', x: 178, z: -250, category: 'fuel' },

    // North-East New Town
    { id: 'newtown_hospital', nameBn: 'নিউ টাউন জেনারেল হাসপাতাল', nameEn: 'New Town General Hospital', x: 330, z: -248, category: 'hospital' },
    { id: 'newtown_police', nameBn: 'নিউ টাউন পুলিশ স্টেশন', nameEn: 'New Town Police Station', x: 255, z: -248, category: 'police' },
    { id: 'newtown_grand_market', nameBn: 'নিউ টাউন গ্র্যান্ড মার্কেট', nameEn: 'New Town Grand Market', x: 255, z: -178, category: 'market' },
    { id: 'newtown_bazaar', nameBn: 'নিউ টাউন কাঁচাবাজার', nameEn: 'New Town Bazaar', x: 330, z: -178, category: 'market' },
    { id: 'newtown_restaurant', nameBn: 'স্কাইলাইন ডাইন ও গ্রিল', nameEn: 'Skyline Dine & Grill', x: 330, z: -322, category: 'restaurant' },
    { id: 'newtown_garage', nameBn: 'নিউ টাউন অটো গ্যারেজ', nameEn: 'New Town Auto Garage', x: 255, z: -104, category: 'garage' },
    { id: 'newtown_park', nameBn: 'নিউ টাউন সেন্ট্রাল পার্ক', nameEn: 'New Town Central Park', x: 254, z: -318, category: 'park' },

    // East Sunrise Avenue
    { id: 'sunrise_grand_park', nameBn: 'সূর্যোদয় গ্র্যান্ড পার্ক', nameEn: 'Sunrise Grand Park', x: 331, z: 0, category: 'park' },
    { id: 'sunrise_mosque', nameBn: 'সূর্যোদয় কেন্দ্রীয় মসজিদ', nameEn: 'Sunrise Central Mosque', x: 255, z: -28, category: 'mosque' },
    { id: 'east_port_market', nameBn: 'বন্দর ফ্রেশ মার্কেট', nameEn: 'Port Fresh Market', x: 255, z: 28, category: 'market' },
    { id: 'east_fuel_station', nameBn: 'পূর্ব এভিনিউ ফুয়েল পাম্প', nameEn: 'East Avenue Fuel Station', x: 330, z: 102, category: 'fuel' },
    { id: 'sunrise_school', nameBn: 'সূর্যোদয় উচ্চ বিদ্যালয়', nameEn: 'Sunrise High School', x: 255, z: 178, category: 'school' },
    { id: 'sunrise_bistro', nameBn: 'সূর্যোদয় ক্যাফে ও বেকারি', nameEn: 'Sunrise Cafe & Bakery', x: 330, z: 178, category: 'restaurant' },

    // South-East Lakeview Marina
    { id: 'lakeview_park', nameBn: 'লেকভিউ মেরিনা লেক', nameEn: 'Lakeview Marina Lake', x: 255, z: 249, category: 'park' },
    { id: 'lakeview_restaurant', nameBn: 'লেকভিউ মেরিনা রেস্তোরাঁ', nameEn: 'Lakeview Marina Restaurant', x: 330, z: 248, category: 'restaurant' },
    { id: 'lakeview_mosque', nameBn: 'লেকভিউ মসজিদ', nameEn: 'Lakeview Mosque', x: 255, z: 322, category: 'mosque' },

    // South-Central Port & Stadium
    { id: 'south_stadium_field', nameBn: 'দক্ষিণ সিটি স্টেডিয়াম', nameEn: 'South City Stadium', x: 32, z: 318, category: 'sports' },
    { id: 'south_police', nameBn: 'দক্ষিণ বন্দর পুলিশ ফাঁড়ি', nameEn: 'South Port Police Station', x: -32, z: 248, category: 'police' },
    { id: 'south_hospital', nameBn: 'দক্ষিণ সিটি হাসপাতাল', nameEn: 'South City Hospital', x: 102, z: 248, category: 'hospital' },
    { id: 'south_port_market', nameBn: 'দক্ষিণ বন্দর বাজার', nameEn: 'South Port Market', x: 32, z: 248, category: 'market' },
    { id: 'south_garage', nameBn: 'দক্ষিণ বন্দর গ্যারেজ', nameEn: 'South Port Garage', x: 180, z: 248, category: 'garage' },
    { id: 'south_college', nameBn: 'দক্ষিণ সিটি কলেজ', nameEn: 'South City College', x: -32, z: 322, category: 'school' },
    { id: 'south_stadium_diner', nameBn: 'স্টেডিয়াম কাবাব হাউস', nameEn: 'Stadium Kabab House', x: 102, z: 322, category: 'restaurant' },
    { id: 'south_botanical', nameBn: 'দক্ষিণ বোটানিক্যাল পার্ক', nameEn: 'South Botanical Park', x: 180, z: 319, category: 'park' },

    // North-West Riverside Village
    { id: 'nw_char_mosque', nameBn: 'উত্তর চর জামে মসজিদ', nameEn: 'North Char Mosque', x: -255, z: -180, category: 'mosque' },
    { id: 'nw_primary_school', nameBn: 'নদীপার প্রাথমিক বিদ্যালয়', nameEn: 'Riverside Primary School', x: -330, z: -248, category: 'school' },
    { id: 'nw_village_haat', nameBn: 'উত্তর গ্রামের হাট', nameEn: 'North Village Haat', x: -330, z: -178, category: 'market' },
    { id: 'nw_village_center', nameBn: 'নদীপার উত্তর গ্রাম', nameEn: 'North Riverside Village', x: -258, z: -250, category: 'village' },

    // Far West Farmland
    { id: 'west_village_clinic', nameBn: 'গ্রামীণ স্বাস্থ্য ক্লিনিক', nameEn: 'Rural Health Clinic', x: -255, z: -102, category: 'hospital' },
    { id: 'west_tea_diner', nameBn: 'কৃষক বাংলা হোটেল', nameEn: 'Krishok Bangla Hotel', x: -255, z: 102, category: 'restaurant' },
    { id: 'west_fuel_station', nameBn: 'পশ্চিমপার ফুয়েল পাম্প', nameEn: 'Westbank Fuel Station', x: -255, z: -28, category: 'fuel' },
    { id: 'west_village_park', nameBn: 'পদ্মা বটতলা পার্ক', nameEn: 'Padma Banyan Park', x: -330, z: 30, category: 'park' },
    { id: 'west_farmland_village', nameBn: 'পদ্মা কৃষক পল্লী', nameEn: 'West Farmland Village', x: -330, z: -100, category: 'village' },

    // South-West Haat & Woodland
    { id: 'sw_rural_haat', nameBn: 'দক্ষিণ-পশ্চিম গ্রামীণ হাট', nameEn: 'South-West Rural Haat', x: -255, z: 178, category: 'market' },
    { id: 'sw_woodland_mosque', nameBn: 'বনভূমি জামে মসজিদ', nameEn: 'Woodland Jame Mosque', x: -330, z: 178, category: 'mosque' },
    { id: 'sw_woodland_park', nameBn: 'দক্ষিণ-পশ্চিম বনভূমি', nameEn: 'South-West Woodland', x: -332, z: 248, category: 'park' },
    { id: 'sw_village_center', nameBn: 'দক্ষিণ-পশ্চিম গ্রাম', nameEn: 'South-West Village', x: -260, z: 250, category: 'village' },
  ];

  const updateStreaming = (px: number, pz: number, viewDistance: number) => {
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      const dx = px - ch.cx;
      const dz = pz - ch.cz;
      const maxR = viewDistance + ch.radius;
      ch.group.visible = dx * dx + dz * dz <= maxR * maxR;
    }
  };

  return {
    zones,
    landmarks,
    updateStreaming,
  };
}
