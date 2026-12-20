import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Crosshair,
  List,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CityGangId,
  GangSystemHudState,
  LandmarkMarker,
  LastSignalHudState,
  MapBuildingFootprint,
  MissingBusHudState,
  PLAYER_NAME,
  PoliceRadarBlip,
  StoryMissionHudState,
  WaypointTarget,
} from '../game/types';
import {
  BRIDGE_DECK_MAX_X,
  BRIDGE_DECK_MIN_X,
  computeRoadRoute,
  MAP_DISTRICTS,
  MAP_GREEN_AREAS,
  MAP_ROADS,
  MAP_URBAN_ZONES,
  MAP_WATER_BODIES,
  RIVER_BRIDGES,
  routeLength,
  WORLD_BOUNDS,
} from '../game/worldMapData';
import {
  ALL_CATEGORIES,
  CATEGORY_META,
  LandmarkCategory,
  LEGEND_GROUPS,
  MapGlyphPaths,
  MapIconBadge,
} from './MapIcon';
import { StreetverseWordmark } from './StreetverseLogo';

const TERRITORY_COLORS: Record<
  CityGangId,
  { fill: string; stroke: string; badgeBg: string; badgeFg: string; labelBn: string }
> = {
  green: {
    fill: '#16a34a',
    stroke: '#4ade80',
    badgeBg: '#059669',
    badgeFg: '#ffffff',
    labelBn: 'গ্রিন স্কোয়াড',
  },
  red: {
    fill: '#dc2626',
    stroke: '#f87171',
    badgeBg: '#dc2626',
    badgeFg: '#ffffff',
    labelBn: 'রেড টাইগার্স',
  },
  yellow: {
    fill: '#eab308',
    stroke: '#fde047',
    badgeBg: '#facc15',
    badgeFg: '#0c0a09',
    labelBn: 'ইয়েলো ফ্যালকনস',
  },
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 5.5;
const GRID_TICKS = [-400, -300, -200, -100, 0, 100, 200, 300, 400];

interface CityMapModalProps {
  open: boolean;
  rotatedLandscape?: boolean;
  onClose: () => void;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  landmarks: LandmarkMarker[];
  buildingFootprints?: MapBuildingFootprint[];
  discoveredIds: string[];
  waypoint: WaypointTarget | null;
  policeBlips?: PoliceRadarBlip[];
  gangSystem?: GangSystemHudState;
  storyMission?: StoryMissionHudState;
  missingBus?: MissingBusHudState;
  lastSignal?: LastSignalHudState;
  taxiTrip?: { stage: string; pickupX: number; pickupZ: number; dropoffX: number; dropoffZ: number; dropoffNameBn: string } | null;
  onSelectWaypoint: (target: WaypointTarget | null) => void;
}

function clampCenter(cx: number, cz: number, vw: number, vh: number): { x: number; z: number } {
  const halfSpan = WORLD_BOUNDS.mapSpan / 2;
  const maxX = Math.max(0, halfSpan - vw / 2);
  const maxZ = Math.max(0, halfSpan - vh / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, cx)),
    z: Math.max(-maxZ, Math.min(maxZ, cz)),
  };
}

export const CityMapModal: React.FC<CityMapModalProps> = ({
  open,
  rotatedLandscape = false,
  onClose,
  playerX,
  playerZ,
  playerYaw,
  landmarks,
  buildingFootprints = [],
  discoveredIds,
  waypoint,
  policeBlips,
  gangSystem,
  storyMission,
  missingBus,
  lastSignal,
  taxiTrip,
  onSelectWaypoint,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragOriginRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const pinchDistRef = useRef<number | null>(null);

  const [zoom, setZoom] = useState(1.25);
  const [center, setCenter] = useState<{ x: number; z: number }>({ x: 0, z: 0 });
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 680, h: 620 });
  const [sidebarTab, setSidebarTab] = useState<'legend' | 'places'>('legend');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<LandmarkCategory | null>(null);
  const [onlyDiscovered, setOnlyDiscovered] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredLandmark, setHoveredLandmark] = useState<LandmarkMarker | null>(null);

  // Center on KAIRO when opening the map
  useEffect(() => {
    if (open) {
      const initialZoom = 1.45;
      setZoom(initialZoom);
      const base = WORLD_BOUNDS.mapSpan / initialZoom;
      setCenter(clampCenter(playerX, playerZ, base, base));
      setHoveredLandmark(null);
      setMobileDrawerOpen(false);
    } else {
      pointersRef.current.clear();
      dragOriginRef.current = null;
      pinchDistRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Measure the SVG viewport so aspect-ratio & pointer math stay exact
  useEffect(() => {
    if (!open) return;
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const w = rotatedLandscape ? rect.height : rect.width;
      const h = rotatedLandscape ? rect.width : rect.height;
      if (w > 40 && h > 40) {
        setBoxSize({ w, h });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, rotatedLandscape]);

  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);

  const categoryCounts = useMemo(() => {
    const counts: Partial<Record<LandmarkCategory, number>> = {};
    for (let i = 0; i < landmarks.length; i++) {
      const c = landmarks[i].category;
      counts[c] = (counts[c] ?? 0) + 1;
    }
    return counts;
  }, [landmarks]);

  const aspect = boxSize.w / Math.max(1, boxSize.h);
  const minDimSpan = WORLD_BOUNDS.mapSpan / zoom;
  const viewW = aspect >= 1 ? minDimSpan * aspect : minDimSpan;
  const viewH = aspect >= 1 ? minDimSpan : minDimSpan / aspect;
  const viewX = center.x - viewW / 2;
  const viewY = center.z - viewH / 2;

  // World units per 1 CSS pixel
  const unitsPerPx = viewW / Math.max(1, boxSize.w);

  // Quantize player position slightly for smooth road-route recomputation
  const qpx = Math.round(playerX);
  const qpz = Math.round(playerZ);
  const routePoints = useMemo(() => {
    if (!open || !waypoint) return null;
    return computeRoadRoute(qpx, qpz, waypoint.x, waypoint.z);
  }, [open, qpx, qpz, waypoint]);

  const routePolylineStr = useMemo(() => {
    if (!routePoints || routePoints.length < 2) return '';
    return routePoints.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' ');
  }, [routePoints]);

  const routeDistMeters = useMemo(() => {
    if (!routePoints) return 0;
    return Math.round(routeLength(routePoints));
  }, [routePoints]);

  const directDistMeters = waypoint
    ? Math.round(Math.hypot(waypoint.x - playerX, waypoint.z - playerZ))
    : 0;

  // Smart priority-based de-overlapping so icons stay sharp & never pile on top of each other
  const { visibleLandmarks, hiddenLandmarkCount } = useMemo(() => {
    const filtered = activeCategory
      ? landmarks.filter((lm) => lm.category === activeCategory)
      : landmarks;

    if (activeCategory) {
      return { visibleLandmarks: filtered, hiddenLandmarkCount: 0 };
    }

    const sorted = [...filtered].sort((a, b) => {
      const aSel = waypoint && Math.hypot(waypoint.x - a.x, waypoint.z - a.z) < 2 ? 1000 : 0;
      const bSel = waypoint && Math.hypot(waypoint.x - b.x, waypoint.z - b.z) < 2 ? 1000 : 0;
      const aHov = hoveredLandmark?.id === a.id ? 500 : 0;
      const bHov = hoveredLandmark?.id === b.id ? 500 : 0;
      const aP = CATEGORY_META[a.category]?.priority ?? 50;
      const bP = CATEGORY_META[b.category]?.priority ?? 50;
      return bSel + bHov + bP - (aSel + aHov + aP);
    });

    // At >= 2.8x zoom show almost everything; tighter spacing when zoomed out
    const minPxGap = zoom >= 3.2 ? 11 : zoom >= 2.0 ? 18 : 24;
    const minWorldGap = minPxGap * unitsPerPx;
    const minGapSq = minWorldGap * minWorldGap;

    const kept: LandmarkMarker[] = [];
    for (let i = 0; i < sorted.length; i++) {
      const lm = sorted[i];
      const isSelected = waypoint && Math.hypot(waypoint.x - lm.x, waypoint.z - lm.z) < 2;
      if (isSelected || hoveredLandmark?.id === lm.id) {
        kept.push(lm);
        continue;
      }
      let overlaps = false;
      for (let j = 0; j < kept.length; j++) {
        const dx = lm.x - kept[j].x;
        const dz = lm.z - kept[j].z;
        if (dx * dx + dz * dz < minGapSq) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) kept.push(lm);
    }

    return {
      visibleLandmarks: kept,
      hiddenLandmarkCount: Math.max(0, filtered.length - kept.length),
    };
  }, [landmarks, activeCategory, waypoint, hoveredLandmark, zoom, unitsPerPx]);

  // Filtered & distance-sorted Places list for the sidebar
  const placesList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return landmarks
      .filter((lm) => {
        if (activeCategory && lm.category !== activeCategory) return false;
        if (onlyDiscovered && !discoveredSet.has(lm.id)) return false;
        if (!q) return true;
        const meta = CATEGORY_META[lm.category];
        return (
          lm.nameBn.toLowerCase().includes(q) ||
          lm.nameEn.toLowerCase().includes(q) ||
          meta.labelBn.toLowerCase().includes(q) ||
          meta.labelEn.toLowerCase().includes(q)
        );
      })
      .map((lm) => ({
        lm,
        dist: Math.round(Math.hypot(lm.x - playerX, lm.z - playerZ)),
        discovered: discoveredSet.has(lm.id),
      }))
      .sort((a, b) => a.dist - b.dist);
  }, [landmarks, activeCategory, onlyDiscovered, discoveredSet, searchQuery, playerX, playerZ]);

  if (!open) return null;

  const clientToLocal = (clientX: number, clientY: number) => {
    const el = viewportRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const lx = rotatedLandscape ? clientY - rect.top : clientX - rect.left;
    const ly = rotatedLandscape ? rect.right - clientX : clientY - rect.top;
    return { lx, ly };
  };

  const clientToWorld = (clientX: number, clientY: number) => {
    const local = clientToLocal(clientX, clientY);
    if (!local) return null;
    return {
      x: viewX + (local.lx / Math.max(1, boxSize.w)) * viewW,
      z: viewY + (local.ly / Math.max(1, boxSize.h)) * viewH,
    };
  };

  const applyZoom = (nextZoomRaw: number, anchorWorld?: { x: number; z: number } | null) => {
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoomRaw.toFixed(3))));
    const nextMinDim = WORLD_BOUNDS.mapSpan / nextZoom;
    const nextW = aspect >= 1 ? nextMinDim * aspect : nextMinDim;
    const nextH = aspect >= 1 ? nextMinDim : nextMinDim / aspect;
    let nextCx = center.x;
    let nextCz = center.z;
    if (anchorWorld && Math.abs(nextZoom - zoom) > 0.001) {
      const ratio = nextW / viewW;
      nextCx = anchorWorld.x + (center.x - anchorWorld.x) * ratio;
      nextCz = anchorWorld.z + (center.z - anchorWorld.z) * ratio;
    }
    setZoom(nextZoom);
    setCenter(clampCenter(nextCx, nextCz, nextW, nextH));
  };

  const handleCenterOnPlayer = () => {
    const targetZoom = Math.max(zoom, 1.85);
    const nextMinDim = WORLD_BOUNDS.mapSpan / targetZoom;
    const nextW = aspect >= 1 ? nextMinDim * aspect : nextMinDim;
    const nextH = aspect >= 1 ? nextMinDim : nextMinDim / aspect;
    setZoom(targetZoom);
    setCenter(clampCenter(playerX, playerZ, nextW, nextH));
  };

  const handleResetView = () => {
    setZoom(1);
    setCenter({ x: 0, z: 0 });
  };

  const focusAndNavigate = (x: number, z: number, labelBn: string, labelEn: string, focusZoom?: number) => {
    onSelectWaypoint({ x, z, labelBn, labelEn });
    if (focusZoom) {
      const targetZoom = Math.max(zoom, focusZoom);
      const nextMinDim = WORLD_BOUNDS.mapSpan / targetZoom;
      const nextW = aspect >= 1 ? nextMinDim * aspect : nextMinDim;
      const nextH = aspect >= 1 ? nextMinDim : nextMinDim / aspect;
      setZoom(targetZoom);
      setCenter(clampCenter(x, z, nextW, nextH));
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('[data-map-interactive="true"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      dragOriginRef.current = { x: e.clientX, y: e.clientY, moved: false };
      pinchDistRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      dragOriginRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    const rawDx = e.clientX - prev.x;
    const rawDy = e.clientY - prev.y;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinchDistRef.current !== null && pinchDistRef.current > 10) {
        const factor = dist / pinchDistRef.current;
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        applyZoom(zoom * factor, clientToWorld(midX, midY));
      }
      pinchDistRef.current = dist;
      return;
    }

    if (dragOriginRef.current) {
      const movedDist = Math.hypot(e.clientX - dragOriginRef.current.x, e.clientY - dragOriginRef.current.y);
      if (movedDist > 5) {
        dragOriginRef.current.moved = true;
      }
      const dxPx = rotatedLandscape ? rawDy : rawDx;
      const dyPx = rotatedLandscape ? -rawDx : rawDy;
      const dxWorld = dxPx * unitsPerPx;
      const dyWorld = dyPx * unitsPerPx;
      setCenter((c) => clampCenter(c.x - dxWorld, c.z - dyWorld, viewW, viewH));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const isTap =
      pointersRef.current.size === 1 && dragOriginRef.current && !dragOriginRef.current.moved;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchDistRef.current = null;
    if (isTap) {
      const worldPt = clientToWorld(e.clientX, e.clientY);
      if (worldPt) {
        const wx = Math.max(WORLD_BOUNDS.minX + 4, Math.min(WORLD_BOUNDS.maxX - 4, worldPt.x));
        const wz = Math.max(WORLD_BOUNDS.minZ + 4, Math.min(WORLD_BOUNDS.maxZ - 4, worldPt.z));
        onSelectWaypoint({
          x: Number(wx.toFixed(1)),
          z: Number(wz.toFixed(1)),
          labelBn: 'কাস্টম গন্তব্য পিন',
          labelEn: `Pin (${Math.round(wx)}, ${Math.round(wz)})`,
        });
      }
    }
    if (pointersRef.current.size === 0) {
      dragOriginRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    applyZoom(zoom * factor, clientToWorld(e.clientX, e.clientY));
  };

  // Screen-constant SVG icon scale (keeps icons sharp & crisp at every zoom level)
  const iconScale = unitsPerPx * 0.92;
  const playerDeg = (-playerYaw * 180) / Math.PI + 180;

  // Dynamic cartographic scale bar (target ~72px wide)
  const targetScaleWorld = 72 * unitsPerPx;
  const scaleMeters =
    targetScaleWorld >= 200
      ? 200
      : targetScaleWorld >= 100
        ? 100
        : targetScaleWorld >= 50
          ? 50
          : 25;
  const scaleBarPx = Math.round(scaleMeters / unitsPerPx);

  const selectedLandmark = waypoint
    ? landmarks.find((lm) => Math.hypot(lm.x - waypoint.x, lm.z - waypoint.z) < 2)
    : null;

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-stone-950 text-stone-100">
      {/* Sidebar Tabs */}
      <div className="flex shrink-0 items-center border-b border-stone-800 px-3">
        <button
          type="button"
          onClick={() => setSidebarTab('legend')}
          className={`min-h-[44px] flex-1 border-b-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            sidebarTab === 'legend'
              ? 'border-emerald-400 text-emerald-300'
              : 'border-transparent text-stone-400 hover:text-stone-200'
          }`}
        >
          আইকন লেজেন্ড · Legend
        </button>
        <button
          type="button"
          onClick={() => setSidebarTab('places')}
          className={`min-h-[44px] flex-1 border-b-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            sidebarTab === 'places'
              ? 'border-emerald-400 text-emerald-300'
              : 'border-transparent text-stone-400 hover:text-stone-200'
          }`}
        >
          স্থানসমূহ ({landmarks.length})
        </button>
        {mobileDrawerOpen && (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="ml-1 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-stone-300 hover:bg-stone-800 md:hidden"
            aria-label="Close Legend"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {sidebarTab === 'legend' ? (
        <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
          {/* Story Mission "M" Legend & Quick Route */}
          {storyMission && (
            <section className="border-b border-stone-800 pb-3">
              <h3 className="mb-1.5 text-xs font-semibold text-stone-300">স্টোরি মিশন · Story Mission</h3>
              {storyMission.showStartMarker ? (
                <button
                  type="button"
                  onClick={() => {
                    onSelectWaypoint({
                      x: storyMission.startX,
                      z: storyMission.startZ,
                      labelBn: `M: ${storyMission.titleBn}`,
                      labelEn: storyMission.titleEn,
                    });
                    setCenter({ x: storyMission.startX, z: storyMission.startZ });
                    setZoom(2.6);
                    setMobileDrawerOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-amber-500/50 bg-amber-950/25 px-2.5 py-2 text-left transition-colors hover:bg-amber-950/45"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-white bg-amber-400 text-xs font-black text-stone-950">
                    M
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate text-xs font-bold text-amber-200">
                      {storyMission.titleEn} · {storyMission.titleBn}
                    </div>
                    <div className="truncate text-[10px] text-stone-300">
                      ক্লিক করে রুট সেট করুন · Click to navigate
                    </div>
                  </div>
                </button>
              ) : (
                <div className="flex items-center gap-2.5 text-xs text-stone-300">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/80 bg-amber-400 text-[10px] font-black text-stone-950">
                    M
                  </span>
                  <span>
                    {storyMission.active
                      ? `চলমান: ${storyMission.titleEn} (${storyMission.step}/${storyMission.totalSteps})`
                      : `${storyMission.titleEn} সম্পন্ন · Completed`}
                  </span>
                </div>
              )}
            </section>
          )}

          {/* Mission 2 "M2" Legend & Quick Route */}
          {missingBus && (
            <section className="border-b border-stone-800 pb-3">
              {missingBus.showStartMarker ? (
                <button
                  type="button"
                  onClick={() => {
                    onSelectWaypoint({
                      x: missingBus.startX,
                      z: missingBus.startZ,
                      labelBn: `M2: ${missingBus.titleBn}`,
                      labelEn: missingBus.titleEn,
                    });
                    setCenter({ x: missingBus.startX, z: missingBus.startZ });
                    setZoom(2.6);
                    setMobileDrawerOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-sky-500/50 bg-sky-950/25 px-2.5 py-2 text-left transition-colors hover:bg-sky-950/45"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-white bg-sky-400 text-[10px] font-black text-stone-950">
                    M2
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate text-xs font-bold text-sky-200">
                      {missingBus.titleEn} · {missingBus.titleBn}
                    </div>
                    <div className="truncate text-[10px] text-stone-300">
                      ক্লিক করে রুট সেট করুন · Click to navigate
                    </div>
                  </div>
                </button>
              ) : (
                <div className="flex items-center gap-2.5 text-xs text-stone-300">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/80 bg-sky-400 text-[9px] font-black text-stone-950">
                    M2
                  </span>
                  <span>
                    {missingBus.active
                      ? `চলমান: ${missingBus.titleEn} (${missingBus.step}/${missingBus.totalSteps})`
                      : `${missingBus.titleEn} সম্পন্ন · Completed`}
                  </span>
                </div>
              )}
            </section>
          )}

          {/* Mission 3 "M3" Legend & Quick Route */}
          {lastSignal && (
            <section className="border-b border-stone-800 pb-3">
              {lastSignal.showStartMarker ? (
                <button
                  type="button"
                  onClick={() => {
                    onSelectWaypoint({
                      x: lastSignal.startX,
                      z: lastSignal.startZ,
                      labelBn: `M3: ${lastSignal.titleBn}`,
                      labelEn: lastSignal.titleEn,
                    });
                    setCenter({ x: lastSignal.startX, z: lastSignal.startZ });
                    setZoom(2.6);
                    setMobileDrawerOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-rose-500/50 bg-rose-950/25 px-2.5 py-2 text-left transition-colors hover:bg-rose-950/45"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-white bg-rose-500 text-[10px] font-black text-white">
                    M3
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate text-xs font-bold text-rose-200">
                      {lastSignal.titleEn} · {lastSignal.titleBn}
                    </div>
                    <div className="truncate text-[10px] text-stone-300">
                      ক্লিক করে রুট সেট করুন · Click to navigate
                    </div>
                  </div>
                </button>
              ) : (
                <div className="flex items-center gap-2.5 text-xs text-stone-300">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/80 bg-rose-500 text-[9px] font-black text-white">
                    M3
                  </span>
                  <span>
                    {lastSignal.active
                      ? `চলমান: ${lastSignal.titleEn} (${lastSignal.step}/${lastSignal.totalSteps})`
                      : `${lastSignal.titleEn} সম্পন্ন · Completed`}
                  </span>
                </div>
              )}
            </section>
          )}

          {/* Gang Territories Summary removed (only Mission 1 & Mission 2 remain) */}

          {/* Active Category Filter Reset */}
          {activeCategory && (
            <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-2 text-xs">
              <span className="text-sky-300 font-medium truncate">
                ফিল্টার: {CATEGORY_META[activeCategory].labelBn}
              </span>
              <button
                type="button"
                onClick={() => setActiveCategory(null)}
                className="min-h-[32px] px-2 text-xs font-semibold text-amber-300 hover:underline whitespace-nowrap"
              >
                সব দেখান
              </button>
            </div>
          )}

          {/* Organized Location Icon Legend Groups */}
          {LEGEND_GROUPS.map((grp) => {
            const cats = ALL_CATEGORIES.filter(
              (c) => CATEGORY_META[c].group === grp.id && (categoryCounts[c] ?? 0) > 0,
            );
            if (cats.length === 0) return null;
            return (
              <section key={grp.id}>
                <h3 className="mb-1.5 text-xs font-semibold text-stone-400">
                  {grp.titleBn} <span className="font-normal text-stone-500">· {grp.titleEn}</span>
                </h3>
                <div className="space-y-0.5">
                  {cats.map((cat) => {
                    const meta = CATEGORY_META[cat];
                    const isActive = activeCategory === cat;
                    const count = categoryCounts[cat] ?? 0;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(isActive ? null : cat)}
                        className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left transition-colors ${
                          isActive
                            ? 'bg-sky-950/80 text-white'
                            : 'text-stone-200 hover:bg-stone-900'
                        }`}
                        title={`${meta.labelEn} — ফিল্টার করতে ক্লিক করুন`}
                      >
                        <MapIconBadge
                          category={cat}
                          size={22}
                          selected={isActive}
                          dimmed={activeCategory !== null && !isActive}
                          className="shrink-0"
                        />
                        <div className="min-w-0 flex-1 leading-tight">
                          <div className="truncate text-xs font-medium">{meta.labelBn}</div>
                          <div className="truncate text-[10px] text-stone-400">{meta.labelEn}</div>
                        </div>
                        <span className="text-xs text-stone-400 tabular-nums shrink-0">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Map Features Key */}
          <section className="border-t border-stone-800 pt-3">
            <h3 className="mb-2 text-xs font-semibold text-stone-400">মানচিত্র নির্দেশিকা · Map Key</h3>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px] text-stone-300">
              <div className="flex items-center gap-2">
                <span className="h-2 w-5 rounded-sm bg-stone-900 border-y border-amber-400/70 shrink-0" />
                <span>মহাসড়ক</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-5 rounded-sm bg-stone-600 shrink-0" />
                <span>শহরের রাস্তা</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-5 rounded-sm bg-[#7c4a35] shrink-0" />
                <span>গ্রামের পথ</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-5 rounded-sm bg-stone-400 border-y border-stone-900 shrink-0" />
                <span>নদী সেতু</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-5 rounded-sm bg-[#154c5a] border border-[#226a7b] shrink-0" />
                <span>নদী ও লেক</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-5 rounded-sm bg-[#2c5e34] shrink-0" />
                <span>পার্ক ও মাঠ</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-5 rounded-sm bg-[#4f4d48] border border-stone-900 shrink-0" />
                <span>ভবন</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1 w-5 rounded-full bg-sky-400 shrink-0" />
                <span>গন্তব্য রুট</span>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="shrink-0 space-y-2 border-b border-stone-800 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="স্থান খুঁজুন · Search places..."
                className="min-h-[40px] w-full rounded-lg border border-stone-700 bg-stone-900 pl-8 pr-3 text-xs text-stone-100 placeholder:text-stone-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => setOnlyDiscovered((v) => !v)}
                className={`min-h-[34px] rounded-md px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  onlyDiscovered
                    ? 'bg-emerald-900/70 text-emerald-200'
                    : 'text-stone-300 hover:bg-stone-900'
                }`}
              >
                {onlyDiscovered ? 'শুধু আবিষ্কৃত দেখানো হচ্ছে' : 'সব স্থান দেখান'}
              </button>
              {activeCategory && (
                <button
                  type="button"
                  onClick={() => setActiveCategory(null)}
                  className="min-h-[34px] px-1.5 text-[11px] font-semibold text-amber-300 hover:underline whitespace-nowrap"
                >
                  ফিল্টার মুছুন
                </button>
              )}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
            {placesList.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-stone-500">
                কোনো স্থান পাওয়া যায়নি
              </p>
            ) : (
              placesList.map(({ lm, dist, discovered }) => {
                const isSelected = waypoint && Math.hypot(waypoint.x - lm.x, waypoint.z - lm.z) < 2;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => {
                      focusAndNavigate(lm.x, lm.z, lm.nameBn, lm.nameEn, 2.3);
                      setMobileDrawerOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors ${
                      isSelected ? 'bg-sky-950/80 text-white' : 'text-stone-200 hover:bg-stone-900'
                    }`}
                  >
                    <MapIconBadge category={lm.category} size={22} selected={!!isSelected} className="shrink-0" />
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="flex items-center gap-1 text-xs font-medium">
                        <span className="truncate">{lm.nameBn}</span>
                        {discovered && <Check className="h-3 w-3 shrink-0 text-emerald-400" />}
                      </div>
                      <div className="truncate text-[10px] text-stone-400">{lm.nameEn}</div>
                    </div>
                    <span className="text-[11px] text-stone-400 tabular-nums shrink-0">{dist}m</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-stone-950/90 p-1.5 sm:p-4">
      <div className="flex h-full max-h-[820px] w-full max-w-[1200px] flex-col overflow-hidden rounded-2xl border border-stone-700 bg-stone-950 text-stone-100 shadow-2xl">
        {/* Top Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800 px-3 py-2 sm:px-5 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Compass className="h-5 w-5 shrink-0 text-emerald-400" />
            <div className="min-w-0">
              <h2 className="flex items-center gap-1.5 truncate text-sm font-bold tracking-tight text-stone-100 sm:text-base">
                <StreetverseWordmark size="md" />
                <span className="text-stone-500">·</span>
                <span className="text-emerald-300">শহর মানচিত্র</span>
              </h2>
              <p className="hidden truncate text-xs text-stone-400 sm:block tabular-nums">
                আবিষ্কৃত {discoveredIds.length}/{landmarks.length} স্থান · ড্র্যাগ ও জুম করুন · যেকোনো স্থানে ক্লিক করে রুট সেট করুন
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen((v) => !v)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 text-xs font-semibold text-stone-100 hover:bg-stone-800 md:hidden whitespace-nowrap"
            >
              <List className="h-4 w-4 text-emerald-400" />
              <span>লেজেন্ড</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-200 hover:bg-stone-800"
              aria-label="Close Map"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Main 2-Column Content: Sharp Vector Map + Dedicated Legend Sidebar */}
        <div className="relative flex min-h-0 flex-1 flex-row overflow-hidden">
          {/* LEFT: Sharp Infinite-Resolution Dynamic-ViewBox SVG Map */}
          <div className="relative flex min-w-0 flex-1 flex-col bg-[#1f2b22]">
            <div
              ref={viewportRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheel}
              className="relative flex-1 touch-none select-none overflow-hidden cursor-grab active:cursor-grabbing"
            >
              <svg
                viewBox={`${viewX} ${viewY} ${viewW} ${viewH}`}
                className="block h-full w-full"
                shapeRendering="geometricPrecision"
              >
                {/* 1. Base Rural Terrain */}
                <rect x={-900} y={-900} width={1800} height={1800} fill="#1f2b22" />
                <rect
                  x={WORLD_BOUNDS.mapMinX}
                  y={WORLD_BOUNDS.mapMinZ}
                  width={WORLD_BOUNDS.mapSpan}
                  height={WORLD_BOUNDS.mapSpan}
                  fill="#253528"
                />

                {/* Subtle 100m Coordinate Grid */}
                <g stroke="#ffffff" strokeOpacity="0.045" strokeWidth={0.8 * unitsPerPx}>
                  {GRID_TICKS.map((t) => (
                    <React.Fragment key={`grid_${t}`}>
                      <line x1={t} y1={-440} x2={t} y2={440} />
                      <line x1={-440} y1={t} x2={440} y2={t} />
                    </React.Fragment>
                  ))}
                </g>

                {/* Playable World Boundary Frame */}
                <rect
                  x={WORLD_BOUNDS.minX}
                  y={WORLD_BOUNDS.minZ}
                  width={WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX}
                  height={WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ}
                  fill="none"
                  stroke="#a8a29e"
                  strokeOpacity="0.28"
                  strokeWidth={1.2 * unitsPerPx}
                  strokeDasharray={`${6 * unitsPerPx} ${5 * unitsPerPx}`}
                />

                {/* 2. Urban Paved Districts */}
                <g>
                  {MAP_URBAN_ZONES.map((u) => (
                    <rect
                      key={u.id}
                      x={u.x}
                      y={u.z}
                      width={u.w}
                      height={u.h}
                      fill="#353431"
                    />
                  ))}
                </g>

                {/* 3. Parks, Playgrounds, Paddy Fields & Woodlands */}
                <g>
                  {MAP_GREEN_AREAS.map((g) => (
                    <rect
                      key={g.id}
                      x={g.x}
                      y={g.z}
                      width={g.w}
                      height={g.h}
                      rx={g.rx ?? 0}
                      fill={
                        g.kind === 'paddy'
                          ? '#3a592b'
                          : g.kind === 'forest'
                            ? '#1e4226'
                            : '#2b5e34'
                      }
                      stroke={g.kind === 'park' ? '#4a8552' : undefined}
                      strokeWidth={g.kind === 'park' ? 0.7 : 0}
                      strokeOpacity="0.55"
                    />
                  ))}
                </g>

                {/* 4. Western River, Lakes & Ponds */}
                <g>
                  {MAP_WATER_BODIES.map((w) => (
                    <rect
                      key={w.id}
                      x={w.x}
                      y={w.z}
                      width={w.w}
                      height={w.h}
                      rx={w.rx ?? 0}
                      fill={w.kind === 'river' ? '#134857' : '#165568'}
                      stroke="#2a7b90"
                      strokeWidth={w.kind === 'river' ? 1.4 : 1.0}
                      strokeOpacity="0.65"
                    />
                  ))}
                </g>

                {/* 5. Gang Territory Zones — UNDERNEATH roads & buildings so details remain 100% clear */}
                {gangSystem && gangSystem.territories.length > 0 && (
                  <g>
                    {gangSystem.territories.map((t) => {
                      const c = TERRITORY_COLORS[t.owner];
                      return (
                        <circle
                          key={`gt_${t.id}`}
                          cx={t.x}
                          cy={t.z}
                          r={t.radius}
                          fill={c.fill}
                          fillOpacity={t.contested ? 0.28 : 0.18}
                          stroke={t.contested ? '#ffffff' : c.stroke}
                          strokeOpacity={t.contested ? 0.92 : 0.72}
                          strokeWidth={(t.contested ? 2.1 : 1.4) * unitsPerPx}
                          strokeDasharray={
                            t.contested
                              ? `${6 * unitsPerPx} ${4 * unitsPerPx}`
                              : `${4 * unitsPerPx} ${3 * unitsPerPx}`
                          }
                        />
                      );
                    })}
                  </g>
                )}

                {/* 6. Neighborhood Boundary Rings (very subtle) */}
                <g fill="none" stroke="#e7e5e4" strokeOpacity="0.1" strokeWidth={0.9 * unitsPerPx}>
                  {MAP_DISTRICTS.map((d) => (
                    <ellipse
                      key={`db_${d.id}`}
                      cx={d.x}
                      cy={d.z}
                      rx={d.rx}
                      ry={d.rz}
                      strokeDasharray={`${5 * unitsPerPx} ${6 * unitsPerPx}`}
                    />
                  ))}
                </g>

                {/* 7. Real 3D Building Footprints (extracted directly from world colliders) */}
                <g fill="#4d4b46" stroke="#1c1917" strokeWidth={0.55} strokeOpacity="0.72">
                  {buildingFootprints.map((b, idx) => (
                    <rect
                      key={idx}
                      x={b.x}
                      y={b.z}
                      width={b.w}
                      height={b.d}
                      rx={0.5}
                    />
                  ))}
                </g>

                {/* 8A. Road Network — Dark Outer Casing */}
                <g strokeLinecap="square" stroke="#0c0a09" strokeOpacity="0.78">
                  {MAP_ROADS.map((r) => {
                    const x1 = r.axis === 'x' ? r.min : r.coord;
                    const y1 = r.axis === 'x' ? r.coord : r.min;
                    const x2 = r.axis === 'x' ? r.max : r.coord;
                    const y2 = r.axis === 'x' ? r.coord : r.max;
                    return (
                      <line
                        key={`rc_${r.id}`}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        strokeWidth={r.width + 2.2}
                      />
                    );
                  })}
                </g>

                {/* 8B. Road Network — Inner Surface Fill */}
                <g strokeLinecap="square">
                  {MAP_ROADS.map((r) => {
                    const x1 = r.axis === 'x' ? r.min : r.coord;
                    const y1 = r.axis === 'x' ? r.coord : r.min;
                    const x2 = r.axis === 'x' ? r.max : r.coord;
                    const y2 = r.axis === 'x' ? r.coord : r.max;
                    const color =
                      r.kind === 'highway'
                        ? '#18181b'
                        : r.kind === 'avenue'
                          ? '#222226'
                          : r.kind === 'street'
                            ? '#2d2d32'
                            : r.kind === 'brick'
                              ? '#7b4934'
                              : '#6a573d';
                    return (
                      <line
                        key={`rf_${r.id}`}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={color}
                        strokeWidth={r.width}
                      />
                    );
                  })}
                </g>

                {/* 8C. Highway & Avenue Dashed Centerlines */}
                <g stroke="#f59e0b" strokeOpacity="0.48" strokeDasharray="7 7" strokeWidth={0.9}>
                  {MAP_ROADS.filter((r) => r.kind === 'highway' || r.kind === 'avenue').map((r) => (
                    <line
                      key={`rl_${r.id}`}
                      x1={r.axis === 'x' ? r.min : r.coord}
                      y1={r.axis === 'x' ? r.coord : r.min}
                      x2={r.axis === 'x' ? r.max : r.coord}
                      y2={r.axis === 'x' ? r.coord : r.max}
                    />
                  ))}
                </g>

                {/* 8D. Raised River Bridges (North -210, Central 0, South +210) */}
                <g>
                  {RIVER_BRIDGES.map((br) => (
                    <g key={br.id}>
                      <rect
                        x={BRIDGE_DECK_MIN_X}
                        y={br.z - 6.8}
                        width={BRIDGE_DECK_MAX_X - BRIDGE_DECK_MIN_X}
                        height={13.6}
                        fill="#78716c"
                        stroke="#1c1917"
                        strokeWidth={1.1}
                      />
                      <line
                        x1={BRIDGE_DECK_MIN_X}
                        y1={br.z}
                        x2={BRIDGE_DECK_MAX_X}
                        y2={br.z}
                        stroke="#fef08a"
                        strokeOpacity="0.65"
                        strokeWidth={0.9}
                        strokeDasharray="5 5"
                      />
                    </g>
                  ))}
                </g>

                {/* Quiet District Labels (shown only when zoom meets threshold) */}
                <g pointerEvents="none" textAnchor="middle" dominantBaseline="central">
                  {MAP_DISTRICTS.filter((d) => zoom >= d.minZoom).map((d) => (
                    <text
                      key={`dl_${d.id}`}
                      x={d.x}
                      y={d.z}
                      fontSize={11 * unitsPerPx}
                      fontWeight={700}
                      fill="#f5f5f4"
                      fillOpacity={0.58}
                      stroke="#0c0a09"
                      strokeOpacity={0.65}
                      strokeWidth={2.6 * unitsPerPx}
                      paintOrder="stroke"
                    >
                      {d.nameBn}
                    </text>
                  ))}
                </g>

                {/* 9. Road-Following Navigation Route Polyline */}
                {routePolylineStr && (
                  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <polyline
                      points={routePolylineStr}
                      stroke="#0c4a6e"
                      strokeWidth={6.5 * unitsPerPx}
                      strokeOpacity="0.9"
                    />
                    <polyline
                      points={routePolylineStr}
                      stroke="#38bdf8"
                      strokeWidth={3.6 * unitsPerPx}
                    />
                    <polyline
                      points={routePolylineStr}
                      stroke="#e0f2fe"
                      strokeWidth={1.3 * unitsPerPx}
                      strokeDasharray={`${7 * unitsPerPx} ${7 * unitsPerPx}`}
                    />
                  </g>
                )}

                {/* 10. Distinct Location Icon Symbols (de-overlapped, no text clutter) */}
                <g>
                  {visibleLandmarks.map((lm) => {
                    const meta = CATEGORY_META[lm.category];
                    const isSelected =
                      waypoint !== null && Math.hypot(waypoint.x - lm.x, waypoint.z - lm.z) < 2;
                    const isHovered = hoveredLandmark?.id === lm.id;
                    const discovered = discoveredSet.has(lm.id);
                    const s = iconScale * (isSelected ? 1.24 : isHovered ? 1.16 : 1);
                    return (
                      <g
                        key={lm.id}
                        data-map-interactive="true"
                        transform={`translate(${lm.x}, ${lm.z}) scale(${s})`}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectWaypoint({
                            x: lm.x,
                            z: lm.z,
                            labelBn: lm.nameBn,
                            labelEn: lm.nameEn,
                          });
                        }}
                        onMouseEnter={() => setHoveredLandmark(lm)}
                        onMouseLeave={() =>
                          setHoveredLandmark((cur) => (cur?.id === lm.id ? null : cur))
                        }
                      >
                        {/* Dark halo for crisp separation over roads & footprints */}
                        <circle
                          cx="0"
                          cy="0"
                          r={isSelected ? '11.8' : '10.6'}
                          fill="#0c0a09"
                          fillOpacity="0.82"
                        />
                        <circle
                          cx="0"
                          cy="0"
                          r="9.2"
                          fill={meta.bg}
                          stroke={isSelected ? '#38bdf8' : discovered ? meta.stroke : '#f5f5f4'}
                          strokeWidth={isSelected ? '2.2' : '1.4'}
                        />
                        <MapGlyphPaths category={lm.category} color={meta.fg} />
                        <title>{`${lm.nameBn} (${lm.nameEn})`}</title>
                      </g>
                    );
                  })}
                </g>

                {/* 11. Gang Territory HQ / Flag Markers */}
                {gangSystem && (
                  <g>
                    {gangSystem.territories.map((t) => {
                      const c = TERRITORY_COLORS[t.owner];
                      const s = iconScale * 0.92;
                      return (
                        <g
                          key={`gf_${t.id}`}
                          data-map-interactive="true"
                          transform={`translate(${t.markerX}, ${t.markerZ}) scale(${s})`}
                          className="cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectWaypoint({
                              x: t.markerX,
                              z: t.markerZ,
                              labelBn: `${t.nameBn} (${c.labelBn})`,
                              labelEn: t.nameEn,
                            });
                          }}
                        >
                          <rect
                            x="-9"
                            y="-7"
                            width="18"
                            height="14"
                            rx="2.5"
                            fill={c.badgeBg}
                            stroke="#ffffff"
                            strokeWidth="1.5"
                          />
                          <text
                            x="0"
                            y="0.5"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="8.5"
                            fontWeight="900"
                            fill={c.badgeFg}
                          >
                            {t.isHideout ? 'HQ' : 'F'}
                          </text>
                          <title>{`${t.nameBn} · ${c.labelBn}`}</title>
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* 12. Police Units & Roadblocks */}
                {policeBlips && (
                  <g pointerEvents="none">
                    {policeBlips.map((b, idx) => {
                      if (b.kind === 'roadblock') {
                        const rot = ((b.yaw ?? 0) * 180) / Math.PI;
                        return (
                          <g
                            key={`pb_${idx}`}
                            transform={`translate(${b.x}, ${b.z}) rotate(${rot}) scale(${iconScale})`}
                          >
                            <rect
                              x="-8"
                              y="-2.6"
                              width="16"
                              height="5.2"
                              rx="1"
                              fill="#ef4444"
                              stroke="#fef08a"
                              strokeWidth="1.2"
                            />
                          </g>
                        );
                      }
                      if (b.kind === 'car') {
                        return (
                          <g
                            key={`pb_${idx}`}
                            transform={`translate(${b.x}, ${b.z}) scale(${iconScale})`}
                          >
                            <circle cx="0" cy="0" r="5.5" fill="#2563eb" stroke="#ffffff" strokeWidth="1.4" />
                            <path d="M0 -5.5 A5.5 5.5 0 0 1 0 5.5 Z" fill="#ef4444" />
                          </g>
                        );
                      }
                      return (
                        <circle
                          key={`pb_${idx}`}
                          cx={b.x}
                          cy={b.z}
                          r={3.8 * unitsPerPx}
                          fill="#38bdf8"
                          stroke="#0c0a09"
                          strokeWidth={1.1 * unitsPerPx}
                        />
                      );
                    })}
                  </g>
                )}

                {/* Gang Companions & Active Rival Blips */}
                {gangSystem && (
                  <g pointerEvents="none">
                    {gangSystem.blips.map((b, idx) => {
                      if (b.kind === 'green_npc') return null;
                      if (b.kind === 'ally') {
                        return (
                          <g
                            key={`gb_${idx}`}
                            transform={`translate(${b.x}, ${b.z}) rotate(45) scale(${iconScale})`}
                          >
                            <rect
                              x="-3.6"
                              y="-3.6"
                              width="7.2"
                              height="7.2"
                              fill="#22c55e"
                              stroke="#ffffff"
                              strokeWidth="1.4"
                            />
                          </g>
                        );
                      }
                      return (
                        <circle
                          key={`gb_${idx}`}
                          cx={b.x}
                          cy={b.z}
                          r={3.8 * unitsPerPx}
                          fill={b.faction === 'red' ? '#ef4444' : '#facc15'}
                          stroke="#0c0a09"
                          strokeWidth={1.1 * unitsPerPx}
                        />
                      );
                    })}
                  </g>
                )}

                {/* Story Mission "M" Marker & Active Mission Blips */}
                {storyMission?.showStartMarker && (
                  <g
                    data-map-interactive="true"
                    transform={`translate(${storyMission.startX}, ${storyMission.startZ}) scale(${iconScale})`}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectWaypoint({
                        x: storyMission.startX,
                        z: storyMission.startZ,
                        labelBn: `M: ${storyMission.titleBn}`,
                        labelEn: storyMission.titleEn,
                      });
                    }}
                  >
                    <circle cx="0" cy="0" r="15.5" fill="#f59e0b" fillOpacity="0.22" stroke="#fbbf24" strokeWidth="1.4" />
                    <circle cx="0" cy="0" r="11" fill="#f59e0b" stroke="#ffffff" strokeWidth="2.1" />
                    <text
                      x="0"
                      y="0.6"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="12.5"
                      fontWeight="900"
                      fill="#0c0a09"
                    >
                      M
                    </text>
                    <title>{`M · ${storyMission.titleEn} (${storyMission.titleBn})`}</title>
                  </g>
                )}

                {/* Mission 2 "M2" Marker */}
                {missingBus?.showStartMarker && (
                  <g
                    data-map-interactive="true"
                    transform={`translate(${missingBus.startX}, ${missingBus.startZ}) scale(${iconScale})`}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectWaypoint({
                        x: missingBus.startX,
                        z: missingBus.startZ,
                        labelBn: `M2: ${missingBus.titleBn}`,
                        labelEn: missingBus.titleEn,
                      });
                    }}
                  >
                    <circle cx="0" cy="0" r="15.5" fill="#38bdf8" fillOpacity="0.22" stroke="#7dd3fc" strokeWidth="1.4" />
                    <circle cx="0" cy="0" r="11" fill="#38bdf8" stroke="#ffffff" strokeWidth="2.1" />
                    <text
                      x="0"
                      y="0.6"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="10"
                      fontWeight="900"
                      fill="#080c13"
                    >
                      M2
                    </text>
                    <title>{`M2 · ${missingBus.titleEn} (${missingBus.titleBn})`}</title>
                  </g>
                )}

                {missingBus?.active && missingBus.objectiveTarget && (
                  <g
                    pointerEvents="none"
                    transform={`translate(${missingBus.objectiveTarget.x}, ${missingBus.objectiveTarget.z}) scale(${iconScale})`}
                  >
                    <circle
                      cx="0"
                      cy="0"
                      r="13.5"
                      fill={missingBus.objectiveTarget.colorHex}
                      fillOpacity="0.25"
                      stroke={missingBus.objectiveTarget.colorHex}
                      strokeWidth="2"
                    />
                  </g>
                )}

                {/* Mission 3 "M3" Marker */}
                {lastSignal?.showStartMarker && (
                  <g
                    data-map-interactive="true"
                    transform={`translate(${lastSignal.startX}, ${lastSignal.startZ}) scale(${iconScale})`}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectWaypoint({
                        x: lastSignal.startX,
                        z: lastSignal.startZ,
                        labelBn: `M3: ${lastSignal.titleBn}`,
                        labelEn: lastSignal.titleEn,
                      });
                    }}
                  >
                    <circle cx="0" cy="0" r="15.5" fill="#f43f5e" fillOpacity="0.25" stroke="#fda4af" strokeWidth="1.4" />
                    <circle cx="0" cy="0" r="11" fill="#f43f5e" stroke="#ffffff" strokeWidth="2.1" />
                    <text
                      x="0"
                      y="0.6"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="10"
                      fontWeight="900"
                      fill="#ffffff"
                    >
                      M3
                    </text>
                    <title>{`M3 · ${lastSignal.titleEn} (${lastSignal.titleBn})`}</title>
                  </g>
                )}

                {lastSignal?.active && lastSignal.objectiveTarget && (
                  <g
                    pointerEvents="none"
                    transform={`translate(${lastSignal.objectiveTarget.x}, ${lastSignal.objectiveTarget.z}) scale(${iconScale})`}
                  >
                    <circle
                      cx="0"
                      cy="0"
                      r="14"
                      fill={lastSignal.objectiveTarget.colorHex}
                      fillOpacity="0.26"
                      stroke={lastSignal.objectiveTarget.colorHex}
                      strokeWidth="2.1"
                    />
                  </g>
                )}

                {lastSignal?.pursuitActive && lastSignal.pursuitSignalLost && lastSignal.lastKnownPos && (
                  <g
                    pointerEvents="none"
                    transform={`translate(${lastSignal.lastKnownPos.x}, ${lastSignal.lastKnownPos.z}) scale(${iconScale})`}
                  >
                    <circle
                      cx="0"
                      cy="0"
                      r="18"
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                  </g>
                )}

                {lastSignal?.pursuitActive && !lastSignal.pursuitSignalLost && lastSignal.pursuitTargetPos && (
                  <g
                    pointerEvents="none"
                    transform={`translate(${lastSignal.pursuitTargetPos.x}, ${lastSignal.pursuitTargetPos.z}) scale(${iconScale})`}
                  >
                    <circle cx="0" cy="0" r="9.5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.8" />
                  </g>
                )}

                {/* Active Taxi Pickup & Dropoff Markers */}
                {taxiTrip && (
                  <g pointerEvents="none">
                    {(taxiTrip.stage === 'waiting_pickup' || taxiTrip.stage === 'boarding') && (
                      <g transform={`translate(${taxiTrip.pickupX}, ${taxiTrip.pickupZ}) scale(${iconScale})`}>
                        <circle cx="0" cy="0" r="14" fill="#f59e0b" fillOpacity="0.24" stroke="#fbbf24" strokeWidth="1.5" />
                        <circle cx="0" cy="0" r="9.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.8" />
                        <text x="0" y="0.5" textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="900" fill="#080c13">T</text>
                      </g>
                    )}
                    <g transform={`translate(${taxiTrip.dropoffX}, ${taxiTrip.dropoffZ}) scale(${iconScale})`}>
                      <circle cx="0" cy="0" r="14" fill="#10b981" fillOpacity="0.22" stroke="#34d399" strokeWidth="1.5" />
                      <circle cx="0" cy="0" r="9.5" fill="#10b981" stroke="#ffffff" strokeWidth="1.8" />
                      <text x="0" y="0.5" textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="900" fill="#080c13">D</text>
                    </g>
                  </g>
                )}

                {storyMission?.active && (
                  <g pointerEvents="none">
                    {storyMission.objectiveTarget && (
                      <g
                        transform={`translate(${storyMission.objectiveTarget.x}, ${storyMission.objectiveTarget.z}) scale(${iconScale})`}
                      >
                        <circle
                          cx="0"
                          cy="0"
                          r="13.5"
                          fill={storyMission.objectiveTarget.colorHex}
                          fillOpacity="0.25"
                          stroke={storyMission.objectiveTarget.colorHex}
                          strokeWidth="2"
                        />
                      </g>
                    )}
                    {storyMission.blips.map((b, idx) =>
                      b.kind === 'guide' ? (
                        <g
                          key={`smb_${idx}`}
                          transform={`translate(${b.x}, ${b.z}) rotate(45) scale(${iconScale})`}
                        >
                          <rect x="-4.4" y="-4.4" width="8.8" height="8.8" fill="#10b981" stroke="#ffffff" strokeWidth="1.6" />
                        </g>
                      ) : (
                        <circle
                          key={`smb_${idx}`}
                          cx={b.x}
                          cy={b.z}
                          r={4.8 * unitsPerPx}
                          fill="#ef4444"
                          stroke="#ffffff"
                          strokeWidth={1.3 * unitsPerPx}
                        />
                      ),
                    )}
                  </g>
                )}

                {/* Selected Destination Waypoint Pin */}
                {waypoint && (
                  <g
                    pointerEvents="none"
                    transform={`translate(${waypoint.x}, ${waypoint.z}) scale(${iconScale})`}
                  >
                    <circle cx="0" cy="0" r="14" fill="#38bdf8" fillOpacity="0.22" stroke="#38bdf8" strokeWidth="1.8" />
                    <circle cx="0" cy="0" r="4.2" fill="#ffffff" stroke="#0284c7" strokeWidth="2" />
                  </g>
                )}

                {/* KAIRO Directional Marker */}
                <g
                  pointerEvents="none"
                  transform={`translate(${playerX}, ${playerZ}) scale(${iconScale})`}
                >
                  <g transform={`rotate(${playerDeg})`}>
                    <circle cx="0" cy="0" r="10.5" fill="#e11d48" stroke="#ffffff" strokeWidth="2.1" />
                    <polygon points="0,-6.5 4.8,4.6 0,2.0 -4.8,4.6" fill="#ffffff" />
                  </g>
                  <text
                    x="0"
                    y="19"
                    textAnchor="middle"
                    fontSize="8.8"
                    fontWeight="800"
                    fill="#fde68a"
                    stroke="#0c0a09"
                    strokeWidth="2.8"
                    paintOrder="stroke"
                  >
                    {PLAYER_NAME}
                  </text>
                </g>
              </svg>

              {/* Top-Left: Compass & Hover Tooltip */}
              <div className="pointer-events-none absolute left-3 top-3 flex items-start gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-700 bg-stone-950/90 text-xs font-extrabold text-amber-300 shadow-lg">
                  N
                </div>
                {hoveredLandmark && (
                  <div className="flex items-center gap-2 rounded-lg border border-stone-700 bg-stone-950/95 px-2.5 py-1.5 shadow-xl">
                    <MapIconBadge category={hoveredLandmark.category} size={20} className="shrink-0" />
                    <div className="leading-tight">
                      <div className="text-xs font-semibold text-stone-100">{hoveredLandmark.nameBn}</div>
                      <div className="text-[10px] text-stone-400">
                        {hoveredLandmark.nameEn} · {Math.round(Math.hypot(hoveredLandmark.x - playerX, hoveredLandmark.z - playerZ))}m
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Top-Right: Crisp Map Zoom & Center Controls */}
              <div className="absolute right-3 top-3 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => applyZoom(zoom * 1.35)}
                  disabled={zoom >= MAX_ZOOM - 0.01}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-stone-700 bg-stone-950/92 text-stone-100 shadow-lg hover:bg-stone-800 disabled:opacity-40"
                  title="Zoom In"
                  aria-label="Zoom In"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <div className="rounded-md bg-stone-950/90 py-0.5 text-center font-mono text-[11px] font-bold text-amber-300 tabular-nums border border-stone-800">
                  {zoom.toFixed(1)}x
                </div>
                <button
                  type="button"
                  onClick={() => applyZoom(zoom / 1.35)}
                  disabled={zoom <= MIN_ZOOM + 0.01}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-stone-700 bg-stone-950/92 text-stone-100 shadow-lg hover:bg-stone-800 disabled:opacity-40"
                  title="Zoom Out"
                  aria-label="Zoom Out"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCenterOnPlayer}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-stone-700 bg-stone-950/92 text-emerald-300 shadow-lg hover:bg-stone-800"
                  title={`Center on ${PLAYER_NAME}`}
                  aria-label={`Center on ${PLAYER_NAME}`}
                >
                  <Crosshair className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetView}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-stone-700 bg-stone-950/92 text-stone-200 shadow-lg hover:bg-stone-800"
                  title="Full Map View"
                  aria-label="Reset View"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>

              {/* Bottom-Left: Dynamic Scale Bar & Hidden Icon Hint */}
              <div className="pointer-events-none absolute bottom-3 left-3 flex flex-col items-start gap-1">
                {hiddenLandmarkCount > 0 && !activeCategory && (
                  <span className="rounded bg-stone-950/88 px-2 py-0.5 text-[11px] text-stone-300 border border-stone-800 tabular-nums">
                    আরও {hiddenLandmarkCount}টি আইকন দেখতে জুম করুন
                  </span>
                )}
                <div className="flex items-center gap-2 rounded bg-stone-950/88 px-2 py-1 border border-stone-800">
                  <div
                    style={{ width: `${scaleBarPx}px` }}
                    className="h-1.5 border-b-2 border-x-2 border-stone-200"
                  />
                  <span className="font-mono text-[10px] font-semibold text-stone-200 tabular-nums">
                    {scaleMeters}m
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Navigation Status Bar */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-stone-800 bg-stone-950 px-3 py-2 sm:px-4">
              {waypoint ? (
                <>
                  <div className="flex min-w-0 items-center gap-2.5">
                    {selectedLandmark ? (
                      <MapIconBadge category={selectedLandmark.category} size={24} selected className="shrink-0" />
                    ) : (
                      <MapPin className="h-5 w-5 shrink-0 text-sky-400" />
                    )}
                    <div className="min-w-0 leading-tight">
                      <div className="truncate text-xs font-semibold text-sky-200 sm:text-sm">
                        {waypoint.labelBn}
                      </div>
                      <div className="truncate text-[11px] text-stone-400 tabular-nums">
                        সড়ক দূরত্ব {routeDistMeters}m · সরাসরি {directDistMeters}m
                        {selectedLandmark
                          ? discoveredSet.has(selectedLandmark.id)
                            ? ' · আবিষ্কৃত'
                            : ' · অদেখা'
                          : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => focusAndNavigate(waypoint.x, waypoint.z, waypoint.labelBn, waypoint.labelEn, 2.2)}
                      className="hidden min-h-[40px] items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 text-xs font-semibold text-sky-300 hover:bg-stone-800 sm:flex whitespace-nowrap"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      <span>দেখুন</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectWaypoint(null)}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-600 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>রুট বাতিল</span>
                    </button>
                  </div>
                </>
              ) : (
                <p className="truncate text-xs text-stone-400">
                  ম্যাপে ট্যাপ করে কাস্টম গন্তব্য বসান অথবা যেকোনো আইকনে ক্লিক করে রুট দেখুন
                </p>
              )}
            </div>
          </div>

          {/* RIGHT: Dedicated Organized Legend & Places Sidebar (Desktop/Tablet) */}
          <aside className="hidden w-[290px] shrink-0 border-l border-stone-800 md:block lg:w-[320px]">
            {renderSidebarContent()}
          </aside>

          {/* Mobile Legend & Places Slide-Over Drawer */}
          {mobileDrawerOpen && (
            <aside className="absolute inset-y-0 right-0 z-20 w-[min(86vw,310px)] border-l border-stone-700 shadow-2xl md:hidden">
              {renderSidebarContent()}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
};
