import { BoxCollider, MapBuildingFootprint } from './types';

// ============================================================================
// SINGLE SHARED SOURCE OF TRUTH FOR THE EXPANDED STREETVERSE OPEN-WORLD MAP
// Covers 820m x 780m playable area (~2.6x larger than the original 512x480m).
// ============================================================================

export const WORLD_BOUNDS = {
  minX: -410,
  maxX: 690,
  minZ: -390,
  maxZ: 390,
  /** Visual span rendered by the full city map (-450..+730 on X, -590..+590 on Z) */
  mapMinX: -450,
  mapMaxX: 730,
  mapMinZ: -590,
  mapMaxZ: 590,
  mapSpan: 1180,
} as const;

export const AIRPORT_BOUNDS = {
  centerX: 546,
  centerZ: 0,
  minX: 404,
  maxX: 672,
  minZ: -232,
  maxZ: 232,
  runwayX: 628,
  runwayWidth: 28,
  runwayHalfLen: 212,
} as const;

export const RIVER_BOUNDS = {
  centerX: -161,
  waterMinX: -188,
  waterMaxX: -134,
  /** Slightly wider collision margin used by AI vehicles */
  aiMinX: -194,
  aiMaxX: -126,
  length: 1180,
} as const;

export interface RiverBridgeDef {
  id: string;
  z: number;
  nameBn: string;
  nameEn: string;
  isOriginal: boolean;
}

/** Three full concrete road bridges spanning the Western River */
export const RIVER_BRIDGES: readonly RiverBridgeDef[] = [
  {
    id: 'north_river_bridge',
    z: -210,
    nameBn: 'উত্তর নদী সেতু',
    nameEn: 'North River Bridge',
    isOriginal: false,
  },
  {
    id: 'central_river_bridge',
    z: 0,
    nameBn: 'কেন্দ্রীয় নদী সেতু',
    nameEn: 'Central River Bridge',
    isOriginal: true,
  },
  {
    id: 'south_river_bridge',
    z: 210,
    nameBn: 'দক্ষিণ নদী সেতু',
    nameEn: 'South River Bridge',
    isOriginal: false,
  },
];

export const BRIDGE_DECK_MIN_X = -190;
export const BRIDGE_DECK_MAX_X = -130;
export const BRIDGE_DECK_HALF_Z = 6.8;
export const BRIDGE_AI_HALF_Z = 4.6;

export function isPointOnRiverBridge(
  x: number,
  z: number,
  halfZ = BRIDGE_DECK_HALF_Z,
): boolean {
  if (x < BRIDGE_DECK_MIN_X || x > BRIDGE_DECK_MAX_X) return false;
  for (let i = 0; i < RIVER_BRIDGES.length; i++) {
    if (Math.abs(z - RIVER_BRIDGES[i].z) <= halfZ) return true;
  }
  return false;
}

export function getNearestBridgeZ(z: number): number {
  let best = RIVER_BRIDGES[0].z;
  let bestD = Math.abs(z - best);
  for (let i = 1; i < RIVER_BRIDGES.length; i++) {
    const d = Math.abs(z - RIVER_BRIDGES[i].z);
    if (d < bestD) {
      bestD = d;
      best = RIVER_BRIDGES[i].z;
    }
  }
  return best;
}

export const EXPANDED_ROAD_XS = [-365, -295, -215, -65, 0, 62, 145, 215, 295, 365] as const;
export const EXPANDED_ROAD_ZS = [-355, -285, -210, -145, -58, 0, 58, 145, 210, 285, 355] as const;

export type MapRoadKind = 'highway' | 'avenue' | 'street' | 'brick' | 'dirt' | 'bridge';

export interface MapRoadDef {
  id: string;
  axis: 'x' | 'z'; // 'x' = E-W road (constant z), 'z' = N-S road (constant x)
  coord: number;
  min: number;
  max: number;
  width: number;
  kind: MapRoadKind;
  /** True when the 3D mesh is already built by the inner worldBuilder.ts */
  innerBuilt?: boolean;
  /** Vertical elevation hint for outer road rendering (avoids Z-fighting) */
  yLevel?: number;
}

/**
 * Complete expanded road network shared by 3D outer road generation,
 * police AI, full vector map rendering, minimap rendering, and Dijkstra routing.
 */
export const MAP_ROADS: readonly MapRoadDef[] = [
  // ---- N-S Roads (axis: 'z', constant x) ----
  { id: 'ns_m365', axis: 'z', coord: -365, min: -355, max: 355, width: 6.5, kind: 'dirt', yLevel: 0.022 },
  { id: 'ns_m295', axis: 'z', coord: -295, min: -355, max: 355, width: 7.5, kind: 'brick', yLevel: 0.028 },
  { id: 'ns_m215', axis: 'z', coord: -215, min: -355, max: 355, width: 7, kind: 'brick', innerBuilt: true, yLevel: 0.024 },
  { id: 'ns_m65', axis: 'z', coord: -65, min: -355, max: 355, width: 7.5, kind: 'brick', innerBuilt: true, yLevel: 0.042 },
  { id: 'ns_0', axis: 'z', coord: 0, min: -355, max: 355, width: 14, kind: 'highway', innerBuilt: true, yLevel: 0.058 },
  { id: 'ns_62', axis: 'z', coord: 62, min: -355, max: 355, width: 8.5, kind: 'street', innerBuilt: true, yLevel: 0.050 },
  { id: 'ns_145', axis: 'z', coord: 145, min: -355, max: 355, width: 11, kind: 'avenue', innerBuilt: true, yLevel: 0.054 },
  { id: 'ns_215', axis: 'z', coord: 215, min: -355, max: 355, width: 9.5, kind: 'street', innerBuilt: true, yLevel: 0.046 },
  { id: 'ns_295', axis: 'z', coord: 295, min: -355, max: 355, width: 10.5, kind: 'avenue', yLevel: 0.052 },
  { id: 'ns_365', axis: 'z', coord: 365, min: -355, max: 355, width: 9, kind: 'street', yLevel: 0.044 },

  // ---- E-W Roads (axis: 'x', constant z) ----
  // Far North Ring (-355) — split by Western River
  { id: 'ew_m355_w', axis: 'x', coord: -355, min: -365, max: -215, width: 6.5, kind: 'dirt', yLevel: 0.014 },
  { id: 'ew_m355_e', axis: 'x', coord: -355, min: -65, max: 365, width: 9, kind: 'street', yLevel: 0.020 },

  // North Boulevard (-285) — split by Western River
  { id: 'ew_m285_w', axis: 'x', coord: -285, min: -365, max: -215, width: 7, kind: 'brick', yLevel: 0.016 },
  { id: 'ew_m285_e', axis: 'x', coord: -285, min: -65, max: 365, width: 10.5, kind: 'avenue', yLevel: 0.026 },

  // North Ring / North Bridge Corridor (-210) — crosses Western River!
  { id: 'ew_m210', axis: 'x', coord: -210, min: -365, max: 365, width: 9.5, kind: 'avenue', innerBuilt: true, yLevel: 0.032 },

  // Upper Mid (-145) — split by Western River
  { id: 'ew_m145_w', axis: 'x', coord: -145, min: -365, max: -215, width: 6.5, kind: 'dirt', yLevel: 0.014 },
  { id: 'ew_m145_e', axis: 'x', coord: -145, min: -80, max: 365, width: 11, kind: 'avenue', innerBuilt: true, yLevel: 0.030 },

  // Mid North (-58) — split by Western River
  { id: 'ew_m58_w', axis: 'x', coord: -58, min: -365, max: -215, width: 6.5, kind: 'brick', yLevel: 0.016 },
  { id: 'ew_m58_e', axis: 'x', coord: -58, min: -80, max: 365, width: 9, kind: 'street', innerBuilt: true, yLevel: 0.026 },

  // Central Highway (0) — crosses Western River!
  { id: 'ew_0', axis: 'x', coord: 0, min: -365, max: 365, width: 11, kind: 'highway', innerBuilt: true, yLevel: 0.036 },

  // Inner Green Village spur lane (z = 18, x = -132..-64)
  { id: 'ew_18_spur', axis: 'x', coord: 18, min: -132, max: -64, width: 5, kind: 'dirt', innerBuilt: true, yLevel: 0.012 },

  // Mid South (58) — split by Western River
  { id: 'ew_58_w', axis: 'x', coord: 58, min: -365, max: -215, width: 6.5, kind: 'brick', yLevel: 0.016 },
  { id: 'ew_58_e', axis: 'x', coord: 58, min: -80, max: 365, width: 9, kind: 'street', innerBuilt: true, yLevel: 0.020 },

  // Lower Mid (145) — split by Western River
  { id: 'ew_145_w', axis: 'x', coord: 145, min: -365, max: -215, width: 6.5, kind: 'dirt', yLevel: 0.014 },
  { id: 'ew_145_e', axis: 'x', coord: 145, min: -80, max: 365, width: 10, kind: 'street', innerBuilt: true, yLevel: 0.018 },

  // South Ring / South Bridge Corridor (210) — crosses Western River!
  { id: 'ew_210', axis: 'x', coord: 210, min: -365, max: 365, width: 9.5, kind: 'avenue', innerBuilt: true, yLevel: 0.032 },

  // South Boulevard (285) — split by Western River
  { id: 'ew_285_w', axis: 'x', coord: 285, min: -365, max: -215, width: 7, kind: 'brick', yLevel: 0.016 },
  { id: 'ew_285_e', axis: 'x', coord: 285, min: -65, max: 365, width: 10.5, kind: 'avenue', yLevel: 0.026 },

  // Far South Ring (355) — split by Western River
  { id: 'ew_355_w', axis: 'x', coord: 355, min: -365, max: -215, width: 6.5, kind: 'dirt', yLevel: 0.014 },
  { id: 'ew_355_e', axis: 'x', coord: 355, min: -65, max: 365, width: 9, kind: 'street', yLevel: 0.020 },

  // Airport Access Highway connecting city East Blvd (x=365) to Cumilla Regional Airport Terminal
  { id: 'ew_airport_access', axis: 'x', coord: 0, min: 365, max: 438, width: 12, kind: 'highway', innerBuilt: true, yLevel: 0.036 },
  // Airport Runway 18/36 (drawn on map)
  { id: 'ns_airport_runway', axis: 'z', coord: 628, min: -212, max: 212, width: 28, kind: 'highway', innerBuilt: true, yLevel: 0.05 },
  // Airport Parallel Taxiway
  { id: 'ns_airport_taxiway', axis: 'z', coord: 584, min: -206, max: 206, width: 14, kind: 'street', innerBuilt: true, yLevel: 0.04 },
];

export interface MapRectArea {
  id: string;
  x: number; // left (minX)
  z: number; // top (minZ)
  w: number;
  h: number;
  rx?: number;
  kind?: 'urban' | 'park' | 'paddy' | 'forest' | 'water' | 'river';
}

/** Urban concrete / paved ground districts */
export const MAP_URBAN_ZONES: readonly MapRectArea[] = [
  // Original core urban apron
  { id: 'urban_core', x: -74, z: -238, w: 324, h: 476, kind: 'urban' },
  // New North urban expansion (University & New Town)
  { id: 'urban_north', x: -72, z: -362, w: 444, h: 126, kind: 'urban' },
  // New East urban corridor (Sunrise Ave & New Town East)
  { id: 'urban_east', x: 248, z: -238, w: 126, h: 476, kind: 'urban' },
  // New South urban expansion (South Port & Stadium & Lakeview)
  { id: 'urban_south', x: -72, z: 236, w: 444, h: 126, kind: 'urban' },
  // Cumilla Regional Airport paved terminal & apron complex
  { id: 'urban_airport', x: 404, z: -222, w: 256, h: 444, kind: 'urban' },
];

/** Parks, playgrounds, paddy fields, and wooded outskirts */
export const MAP_GREEN_AREAS: readonly MapRectArea[] = [
  // Inner parks
  { id: 'boro_dighi_park', x: 28, z: 14, w: 30, h: 26, rx: 3, kind: 'park' },
  { id: 'east_playground', x: 164, z: -116, w: 36, h: 24, rx: 2, kind: 'park' },
  { id: 'south_lake_bank', x: 165, z: 86, w: 34, h: 32, rx: 3, kind: 'park' },
  // Trans-river original village paddy fields
  { id: 'paddy_w1', x: -251, z: -87, w: 26, h: 22, rx: 2, kind: 'paddy' },
  { id: 'paddy_w2', x: -251, z: 85, w: 26, h: 22, rx: 2, kind: 'paddy' },
  // New outer parks & campuses
  { id: 'north_uni_quad', x: 12, z: -338, w: 40, h: 42, rx: 3, kind: 'park' },
  { id: 'ne_central_park', x: 230, z: -338, w: 48, h: 40, rx: 4, kind: 'park' },
  { id: 'sunrise_grand_park', x: 308, z: -46, w: 46, h: 92, rx: 5, kind: 'park' },
  { id: 'lakeview_park', x: 228, z: 224, w: 54, h: 50, rx: 5, kind: 'park' },
  { id: 'south_stadium_field', x: 12, z: 298, w: 40, h: 42, rx: 3, kind: 'park' },
  { id: 'south_botanical', x: 158, z: 298, w: 44, h: 42, rx: 4, kind: 'park' },
  // New outer trans-river villages, paddy fields & woodlands
  { id: 'nw_paddy_north', x: -354, z: -344, w: 46, h: 46, rx: 3, kind: 'paddy' },
  { id: 'nw_meadow', x: -282, z: -344, w: 52, h: 46, rx: 3, kind: 'forest' },
  { id: 'west_paddy_mid', x: -354, z: -130, w: 46, h: 58, rx: 3, kind: 'paddy' },
  { id: 'west_village_park', x: -352, z: 12, w: 44, h: 36, rx: 4, kind: 'park' },
  { id: 'west_paddy_south', x: -354, z: 72, w: 46, h: 58, rx: 3, kind: 'paddy' },
  { id: 'sw_woodland_1', x: -356, z: 222, w: 48, h: 52, rx: 5, kind: 'forest' },
  { id: 'sw_woodland_2', x: -356, z: 298, w: 48, h: 46, rx: 5, kind: 'forest' },
  { id: 'sw_paddy', x: -282, z: 298, w: 54, h: 44, rx: 3, kind: 'paddy' },
  // Unexplored eastern greenbelt fringe
  { id: 'se_headland', x: 308, z: 298, w: 46, h: 44, rx: 4, kind: 'forest' },
];

/** River, lakes, and ponds */
export const MAP_WATER_BODIES: readonly MapRectArea[] = [
  {
    id: 'western_river',
    x: RIVER_BOUNDS.waterMinX,
    z: -440,
    w: RIVER_BOUNDS.waterMaxX - RIVER_BOUNDS.waterMinX,
    h: 880,
    kind: 'river',
  },
  // Inner ponds & lake
  { id: 'boro_dighi_water', x: 33, z: 18, w: 19, h: 17, rx: 3, kind: 'water' },
  { id: 'south_pond_water', x: 28, z: 62, w: 20, h: 18, rx: 3, kind: 'water' },
  { id: 'south_lake_water', x: 170, z: 91, w: 24, h: 22, rx: 3, kind: 'water' },
  { id: 'village_west_pond', x: -248, z: 8, w: 20, h: 16, rx: 3, kind: 'water' },
  // New outer lakes & ponds
  { id: 'ne_park_pond', x: 242, z: -328, w: 24, h: 20, rx: 4, kind: 'water' },
  { id: 'sunrise_park_pond', x: 318, z: -18, w: 26, h: 36, rx: 5, kind: 'water' },
  { id: 'lakeview_grand_lake', x: 236, z: 232, w: 38, h: 34, rx: 6, kind: 'water' },
  { id: 'nw_village_pond', x: -268, z: -260, w: 24, h: 18, rx: 3, kind: 'water' },
  { id: 'sw_haat_pond', x: -268, z: 238, w: 24, h: 18, rx: 3, kind: 'water' },
];

export interface MapDistrictLabel {
  id: string;
  nameBn: string;
  nameEn: string;
  x: number;
  z: number;
  rx: number;
  rz: number;
  /** Minimum map zoom at which the label shows */
  minZoom: number;
}

/** High-level neighborhood boundaries and calm cartographic labels */
export const MAP_DISTRICTS: readonly MapDistrictLabel[] = [
  { id: 'd_center', nameBn: 'সদর মোড়', nameEn: 'City Center', x: 0, z: 0, rx: 56, rz: 48, minZoom: 1 },
  { id: 'd_north_term', nameBn: 'বাস টার্মিনাল', nameEn: 'Bus Terminal', x: 20, z: -165, rx: 68, rz: 42, minZoom: 1.15 },
  { id: 'd_east_comm', nameBn: 'পূর্ব বাণিজ্য', nameEn: 'East Commercial', x: 145, z: -4, rx: 62, rz: 66, minZoom: 1.1 },
  { id: 'd_east_res', nameBn: 'পূর্ব আবাসিক', nameEn: 'East Residential', x: 148, z: -150, rx: 60, rz: 48, minZoom: 1.35 },
  { id: 'd_south_col', nameBn: 'দক্ষিণ কলোনি', nameEn: 'South Colony', x: 74, z: 145, rx: 84, rz: 50, minZoom: 1.15 },
  { id: 'd_green_vil', nameBn: 'সবুজ গ্রাম', nameEn: 'Green Village', x: -98, z: -20, rx: 32, rz: 96, minZoom: 1.25 },
  { id: 'd_west_vil', nameBn: 'ওপার গ্রাম', nameEn: 'River Village', x: -248, z: 0, rx: 46, rz: 92, minZoom: 1.1 },
  // New outer districts
  { id: 'd_uni_tech', nameBn: 'ইউনিভার্সিটি পাড়া', nameEn: 'University Park', x: 58, z: -316, rx: 108, rz: 44, minZoom: 1 },
  { id: 'd_new_town', nameBn: 'নিউ টাউন', nameEn: 'New Town', x: 292, z: -290, rx: 78, rz: 66, minZoom: 1 },
  { id: 'd_sunrise', nameBn: 'সূর্যোদয় এভিনিউ', nameEn: 'Sunrise Avenue', x: 298, z: 2, rx: 70, rz: 120, minZoom: 1 },
  { id: 'd_lakeview', nameBn: 'লেকভিউ মেরিনা', nameEn: 'Lakeview Marina', x: 290, z: 286, rx: 76, rz: 66, minZoom: 1 },
  { id: 'd_south_port', nameBn: 'দক্ষিণ স্টেডিয়াম', nameEn: 'South Stadium', x: 68, z: 312, rx: 112, rz: 46, minZoom: 1 },
  { id: 'd_nw_village', nameBn: 'উত্তর নদীপার', nameEn: 'North Riverside', x: -292, z: -278, rx: 76, rz: 74, minZoom: 1 },
  { id: 'd_far_west', nameBn: 'পদ্মা কৃষক পল্লী', nameEn: 'West Farmland', x: -332, z: 0, rx: 40, rz: 122, minZoom: 1.1 },
  { id: 'd_sw_wood', nameBn: 'দক্ষিণ হাট ও বন', nameEn: 'SW Woodland', x: -292, z: 278, rx: 76, rz: 74, minZoom: 1 },
  { id: 'd_airport', nameBn: 'কুমিল্লা বিমানবন্দর', nameEn: 'Regional Airport', x: 542, z: 0, rx: 120, rz: 195, minZoom: 1 },
];

/**
 * Extracts crisp 2D building footprints directly from actual 3D world colliders.
 * Filters out narrow poles, railings, and tiny props so the map stays clean.
 */
export function extractBuildingFootprints(
  colliders: readonly BoxCollider[],
): MapBuildingFootprint[] {
  const out: MapBuildingFootprint[] = [];
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.maxY < 1.8) continue;
    const w = c.maxX - c.minX;
    const d = c.maxZ - c.minZ;
    // Skip thin fences/rails and tiny tree trunks
    if (w < 2.8 || d < 2.8) continue;
    if (Math.min(w, d) < 2.0) continue;
    // Skip enormous accidental slabs
    if (w > 55 && d > 55) continue;
    out.push({
      x: Math.round(c.minX * 10) / 10,
      z: Math.round(c.minZ * 10) / 10,
      w: Math.round(w * 10) / 10,
      d: Math.round(d * 10) / 10,
    });
  }
  return out;
}

// ============================================================================
// FAST DIJKSTRA ROAD-FOLLOWING NAVIGATION ROUTER
// Automatically routes across the nearest bridge when crossing the river.
// ============================================================================

export interface RoutePoint {
  x: number;
  z: number;
}

interface GraphNode {
  x: number;
  z: number;
  edges: { to: number; cost: number }[];
}

interface SegmentEdgeInfo {
  roadIndex: number;
  nodeIds: number[]; // sorted along road axis
}

let cachedGraph: {
  nodes: GraphNode[];
  segments: SegmentEdgeInfo[];
} | null = null;

function buildRoadGraph() {
  if (cachedGraph) return cachedGraph;

  const nodes: GraphNode[] = [];
  const nodeKeyMap = new Map<string, number>();

  const getOrAddNode = (x: number, z: number): number => {
    const rx = Math.round(x * 2) / 2;
    const rz = Math.round(z * 2) / 2;
    const key = `${rx},${rz}`;
    const existing = nodeKeyMap.get(key);
    if (existing !== undefined) return existing;
    const id = nodes.length;
    nodes.push({ x: rx, z: rz, edges: [] });
    nodeKeyMap.set(key, id);
    return id;
  };

  const roadNodeSets: Set<number>[] = MAP_ROADS.map(() => new Set<number>());

  // Add endpoints for every road segment
  MAP_ROADS.forEach((r, idx) => {
    if (r.axis === 'x') {
      roadNodeSets[idx].add(getOrAddNode(r.min, r.coord));
      roadNodeSets[idx].add(getOrAddNode(r.max, r.coord));
    } else {
      roadNodeSets[idx].add(getOrAddNode(r.coord, r.min));
      roadNodeSets[idx].add(getOrAddNode(r.coord, r.max));
    }
  });

  // Add all orthogonal road intersections
  for (let i = 0; i < MAP_ROADS.length; i++) {
    const a = MAP_ROADS[i];
    if (a.axis !== 'x') continue;
    for (let j = 0; j < MAP_ROADS.length; j++) {
      const b = MAP_ROADS[j];
      if (b.axis !== 'z') continue;
      if (b.coord >= a.min - 0.5 && b.coord <= a.max + 0.5 && a.coord >= b.min - 0.5 && a.coord <= b.max + 0.5) {
        const nid = getOrAddNode(b.coord, a.coord);
        roadNodeSets[i].add(nid);
        roadNodeSets[j].add(nid);
      }
    }
  }

  const segments: SegmentEdgeInfo[] = [];
  MAP_ROADS.forEach((r, idx) => {
    const ids = Array.from(roadNodeSets[idx]);
    ids.sort((na, nb) =>
      r.axis === 'x' ? nodes[na].x - nodes[nb].x : nodes[na].z - nodes[nb].z,
    );
    segments.push({ roadIndex: idx, nodeIds: ids });

    // Slight speed preference for highways & avenues
    const weightMul =
      r.kind === 'highway' ? 0.88 : r.kind === 'avenue' ? 0.94 : r.kind === 'dirt' ? 1.15 : 1.0;

    for (let k = 0; k < ids.length - 1; k++) {
      const u = ids[k];
      const v = ids[k + 1];
      const dist = Math.hypot(nodes[v].x - nodes[u].x, nodes[v].z - nodes[u].z);
      if (dist < 0.1) continue;
      const cost = dist * weightMul;
      nodes[u].edges.push({ to: v, cost });
      nodes[v].edges.push({ to: u, cost });
    }
  });

  cachedGraph = { nodes, segments };
  return cachedGraph;
}

interface SnappedPoint {
  x: number;
  z: number;
  dist: number;
  u: number;
  v: number;
  distToU: number;
  distToV: number;
  roadIndex: number;
}

function snapToNearestRoad(px: number, pz: number): SnappedPoint {
  const { nodes, segments } = buildRoadGraph();
  const onWestSide = px < RIVER_BOUNDS.centerX;
  let best: SnappedPoint | null = null;

  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s];
    const r = MAP_ROADS[seg.roadIndex];
    const ids = seg.nodeIds;
    if (ids.length < 2) continue;

    let sx: number;
    let sz: number;
    if (r.axis === 'x') {
      sx = Math.max(r.min, Math.min(r.max, px));
      sz = r.coord;
      // Avoid snapping directly into the middle of the river off-bridge
      if (sx > RIVER_BOUNDS.waterMinX + 4 && sx < RIVER_BOUNDS.waterMaxX - 4 && !isPointOnRiverBridge(sx, sz)) {
        sx = onWestSide ? RIVER_BOUNDS.waterMinX : RIVER_BOUNDS.waterMaxX;
      }
    } else {
      sx = r.coord;
      sz = Math.max(r.min, Math.min(r.max, pz));
    }

    // Strongly avoid snapping across the river to the opposite bank
    const snapWest = sx < RIVER_BOUNDS.centerX;
    const rawDist = Math.hypot(sx - px, sz - pz);
    const crossRiverPenalty =
      snapWest !== onWestSide && !isPointOnRiverBridge(px, pz) ? 260 : 0;
    const score = rawDist + crossRiverPenalty;

    if (!best || score < best.dist) {
      // Find bracketing nodes along this segment
      let u = ids[0];
      let v = ids[1];
      const along = r.axis === 'x' ? sx : sz;
      for (let k = 0; k < ids.length - 1; k++) {
        const aCoord = r.axis === 'x' ? nodes[ids[k]].x : nodes[ids[k]].z;
        const bCoord = r.axis === 'x' ? nodes[ids[k + 1]].x : nodes[ids[k + 1]].z;
        if (along >= aCoord - 0.1 && along <= bCoord + 0.1) {
          u = ids[k];
          v = ids[k + 1];
          break;
        }
      }
      best = {
        x: sx,
        z: sz,
        dist: score,
        u,
        v,
        distToU: Math.hypot(sx - nodes[u].x, sz - nodes[u].z),
        distToV: Math.hypot(sx - nodes[v].x, sz - nodes[v].z),
        roadIndex: seg.roadIndex,
      };
    }
  }

  return best!;
}

/**
 * Computes a clean, road-following shortest-path polyline from (startX, startZ)
 * to (endX, endZ). Returns at least 2 points (start, end).
 */
export function computeRoadRoute(
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
): RoutePoint[] {
  const directDist = Math.hypot(endX - startX, endZ - startZ);
  if (directDist < 1) return [{ x: startX, z: startZ }, { x: endX, z: endZ }];

  const startWest = startX < RIVER_BOUNDS.centerX;
  const endWest = endX < RIVER_BOUNDS.centerX;
  const sameSide = startWest === endWest;

  // Very close on same bank: go directly
  if (sameSide && directDist < 28) {
    return [
      { x: startX, z: startZ },
      { x: endX, z: endZ },
    ];
  }

  const { nodes } = buildRoadGraph();
  const snapA = snapToNearestRoad(startX, startZ);
  const snapB = snapToNearestRoad(endX, endZ);

  // Same exact sub-segment on the same road
  if (
    snapA.roadIndex === snapB.roadIndex &&
    ((snapA.u === snapB.u && snapA.v === snapB.v) || (snapA.u === snapB.v && snapA.v === snapB.u))
  ) {
    return simplifyRoute([
      { x: startX, z: startZ },
      { x: snapA.x, z: snapA.z },
      { x: snapB.x, z: snapB.z },
      { x: endX, z: endZ },
    ]);
  }

  // Dijkstra across ~100 intersection nodes (< 0.08ms)
  const n = nodes.length;
  const dist = new Float64Array(n);
  const prev = new Int32Array(n);
  const visited = new Uint8Array(n);
  dist.fill(Infinity);
  prev.fill(-1);

  dist[snapA.u] = snapA.distToU;
  if (snapA.distToV < dist[snapA.v]) dist[snapA.v] = snapA.distToV;

  for (let iter = 0; iter < n; iter++) {
    let bestU = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < bestD) {
        bestD = dist[i];
        bestU = i;
      }
    }
    if (bestU === -1) break;
    visited[bestU] = 1;

    const edges = nodes[bestU].edges;
    for (let e = 0; e < edges.length; e++) {
      const edge = edges[e];
      if (visited[edge.to]) continue;
      const nd = bestD + edge.cost;
      if (nd < dist[edge.to]) {
        dist[edge.to] = nd;
        prev[edge.to] = bestU;
      }
    }
  }

  const totalViaU = dist[snapB.u] + snapB.distToU;
  const totalViaV = dist[snapB.v] + snapB.distToV;
  let cur = totalViaU <= totalViaV ? snapB.u : snapB.v;

  if (!Number.isFinite(Math.min(totalViaU, totalViaV))) {
    return [
      { x: startX, z: startZ },
      { x: endX, z: endZ },
    ];
  }

  const midNodes: RoutePoint[] = [];
  let guard = 0;
  while (cur !== -1 && guard++ < n + 2) {
    midNodes.push({ x: nodes[cur].x, z: nodes[cur].z });
    cur = prev[cur];
  }
  midNodes.reverse();

  const raw: RoutePoint[] = [
    { x: startX, z: startZ },
    { x: snapA.x, z: snapA.z },
    ...midNodes,
    { x: snapB.x, z: snapB.z },
    { x: endX, z: endZ },
  ];

  // If on the same bank and direct line is dramatically shorter than detouring, return direct
  const cleaned = simplifyRoute(raw);
  if (sameSide && directDist < 70 && routeLength(cleaned) > directDist * 1.95) {
    return [
      { x: startX, z: startZ },
      { x: endX, z: endZ },
    ];
  }
  return cleaned;
}

function simplifyRoute(pts: RoutePoint[]): RoutePoint[] {
  if (pts.length <= 2) return pts;
  const dedup: RoutePoint[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = dedup[dedup.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].z - prev.z) > 1.2) {
      dedup.push(pts[i]);
    }
  }
  if (dedup.length <= 2) return dedup;
  const out: RoutePoint[] = [dedup[0]];
  for (let i = 1; i < dedup.length - 1; i++) {
    const a = out[out.length - 1];
    const b = dedup[i];
    const c = dedup[i + 1];
    const cross = Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
    const len = Math.hypot(c.x - a.x, c.z - a.z);
    if (len < 0.01 || cross / len > 0.35) {
      out.push(b);
    }
  }
  out.push(dedup[dedup.length - 1]);
  return out;
}

export function routeLength(pts: readonly RoutePoint[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  }
  return total;
}

export function clampToWorld(x: number, z: number, inset = 0): { x: number; z: number } {
  return {
    x: Math.max(WORLD_BOUNDS.minX + inset, Math.min(WORLD_BOUNDS.maxX - inset, x)),
    z: Math.max(WORLD_BOUNDS.minZ + inset, Math.min(WORLD_BOUNDS.maxZ - inset, z)),
  };
}
