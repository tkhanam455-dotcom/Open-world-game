import React, { useMemo } from 'react';
import {
  CityGangId,
  GangRadarBlip,
  GangTerritoryHudInfo,
  LandmarkMarker,
  LastSignalHudState,
  MapBuildingFootprint,
  MissingBusHudState,
  PoliceRadarBlip,
  StoryMissionHudState,
  WaypointTarget,
} from '../game/types';
import {
  BRIDGE_DECK_MAX_X,
  BRIDGE_DECK_MIN_X,
  computeRoadRoute,
  MAP_GREEN_AREAS,
  MAP_ROADS,
  MAP_URBAN_ZONES,
  MAP_WATER_BODIES,
  RIVER_BRIDGES,
} from '../game/worldMapData';
import { CATEGORY_META } from './MapIcon';

const FACTION_FILL: Record<CityGangId, string> = {
  green: '#16a34a',
  red: '#dc2626',
  yellow: '#eab308',
};

const FACTION_STROKE: Record<CityGangId, string> = {
  green: '#4ade80',
  red: '#f87171',
  yellow: '#fde047',
};

interface CircularMinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  landmarks: LandmarkMarker[];
  buildingFootprints?: MapBuildingFootprint[];
  discoveredIds: string[];
  waypoint: WaypointTarget | null;
  policeBlips?: PoliceRadarBlip[];
  territories?: GangTerritoryHudInfo[];
  gangBlips?: GangRadarBlip[];
  storyMission?: StoryMissionHudState;
  missingBus?: MissingBusHudState;
  lastSignal?: LastSignalHudState;
  taxiTrip?: { stage: string; pickupX: number; pickupZ: number; dropoffX: number; dropoffZ: number } | null;
  onOpenFullMap: () => void;
}

export const CircularMinimap: React.FC<CircularMinimapProps> = React.memo(({
  playerX,
  playerZ,
  playerYaw,
  landmarks,
  buildingFootprints = [],
  discoveredIds,
  waypoint,
  policeBlips,
  territories,
  gangBlips,
  storyMission,
  missingBus,
  lastSignal,
  taxiTrip,
  onOpenFullMap,
}) => {
  const playerDeg = (-playerYaw * 180) / Math.PI + 180;

  // Quantize to 2m cells for crisp 60fps culling & road-route updates on mobile
  const qx = Math.round(playerX / 2) * 2;
  const qz = Math.round(playerZ / 2) * 2;

  const nearbyBuildings = useMemo(() => {
    const r = 82;
    const out: MapBuildingFootprint[] = [];
    for (let i = 0; i < buildingFootprints.length; i++) {
      const b = buildingFootprints[i];
      if (b.x + b.w < qx - r || b.x > qx + r || b.z + b.d < qz - r || b.z > qz + r) continue;
      out.push(b);
    }
    return out;
  }, [buildingFootprints, qx, qz]);

  const nearbyLandmarks = useMemo(() => {
    const rSq = 74 * 74;
    const out: LandmarkMarker[] = [];
    for (let i = 0; i < landmarks.length; i++) {
      const lm = landmarks[i];
      const dx = lm.x - qx;
      const dz = lm.z - qz;
      if (dx * dx + dz * dz <= rSq) out.push(lm);
    }
    return out;
  }, [landmarks, qx, qz]);

  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);

  const routeStr = useMemo(() => {
    if (!waypoint) return '';
    const pts = computeRoadRoute(qx, qz, waypoint.x, waypoint.z);
    if (pts.length < 2) return '';
    return pts.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' ');
  }, [qx, qz, waypoint]);

  const navTarget = waypoint ? { x: waypoint.x, z: waypoint.z } : null;
  let navDx = 0;
  let navDz = 0;
  let navDist = 0;
  let edgeX = 0;
  let edgeZ = 0;
  let navDeg = 0;

  if (navTarget) {
    navDx = navTarget.x - playerX;
    navDz = navTarget.z - playerZ;
    navDist = Math.hypot(navDx, navDz);
    const clampedDist = Math.min(navDist, 50);
    const ratio = navDist > 0.01 ? clampedDist / navDist : 0;
    edgeX = navDx * ratio;
    edgeZ = navDz * ratio;
    navDeg = (Math.atan2(navDx, -navDz) * 180) / Math.PI;
  }

  let missionStartDraw: { x: number; z: number } | null = null;
  if (storyMission?.showStartMarker) {
    const mdx = storyMission.startX - playerX;
    const mdz = storyMission.startZ - playerZ;
    const mdist = Math.hypot(mdx, mdz);
    const clamped = Math.min(mdist, 49);
    const ratio = mdist > 0.01 ? clamped / mdist : 0;
    missionStartDraw = { x: mdx * ratio, z: mdz * ratio };
  }

  let m2StartDraw: { x: number; z: number } | null = null;
  if (missingBus?.showStartMarker) {
    const mdx = missingBus.startX - playerX;
    const mdz = missingBus.startZ - playerZ;
    const mdist = Math.hypot(mdx, mdz);
    const clamped = Math.min(mdist, 49);
    const ratio = mdist > 0.01 ? clamped / mdist : 0;
    m2StartDraw = { x: mdx * ratio, z: mdz * ratio };
  }

  let m3StartDraw: { x: number; z: number } | null = null;
  if (lastSignal?.showStartMarker) {
    const mdx = lastSignal.startX - playerX;
    const mdz = lastSignal.startZ - playerZ;
    const mdist = Math.hypot(mdx, mdz);
    const clamped = Math.min(mdist, 49);
    const ratio = mdist > 0.01 ? clamped / mdist : 0;
    m3StartDraw = { x: mdx * ratio, z: mdz * ratio };
  }

  return (
    <button
      type="button"
      onClick={onOpenFullMap}
      title="ম্যাপ খুলুন ও গন্তব্য সিলেক্ট করুন · Open Map (M)"
      className="pointer-events-auto group relative flex h-20 w-20 sm:h-24 sm:w-24 shrink-0 items-center justify-center rounded-full border border-white/20 bg-[#080c13]/75 ring-1 ring-[#d4af37]/25 shadow-xl transition-transform hover:scale-105 hover:ring-[#d4af37]/60 active:scale-95"
    >
      <svg viewBox="-60 -60 120 120" className="h-full w-full rounded-full overflow-hidden">
        <defs>
          <clipPath id="cityRadarClip">
            <circle cx="0" cy="0" r="58" />
          </clipPath>
        </defs>

        <g clipPath="url(#cityRadarClip)">
          {/* Base land */}
          <rect x="-65" y="-65" width="130" height="130" fill="#253528" />

          {/* World Geometry relative to KAIRO */}
          <g transform={`translate(${-playerX}, ${-playerZ})`}>
            {/* Urban Paved Aprons */}
            {MAP_URBAN_ZONES.map((u) => (
              <rect key={u.id} x={u.x} y={u.z} width={u.w} height={u.h} fill="#353431" />
            ))}

            {/* Parks, Paddy Fields & Woodlands */}
            {MAP_GREEN_AREAS.map((g) => (
              <rect
                key={g.id}
                x={g.x}
                y={g.z}
                width={g.w}
                height={g.h}
                rx={g.rx ?? 0}
                fill={g.kind === 'paddy' ? '#3a592b' : g.kind === 'forest' ? '#1e4226' : '#2b5e34'}
              />
            ))}

            {/* River, Lakes & Ponds */}
            {MAP_WATER_BODIES.map((w) => (
              <rect
                key={w.id}
                x={w.x}
                y={w.z}
                width={w.w}
                height={w.h}
                rx={w.rx ?? 0}
                fill={w.kind === 'river' ? '#134857' : '#165568'}
              />
            ))}

            {/* Gang Territories — UNDERNEATH roads & buildings */}
            {territories &&
              territories.map((t) => (
                <circle
                  key={`gt_${t.id}`}
                  cx={t.x}
                  cy={t.z}
                  r={t.radius}
                  fill={FACTION_FILL[t.owner]}
                  fillOpacity={t.contested ? 0.3 : 0.18}
                  stroke={t.contested ? '#ffffff' : FACTION_STROKE[t.owner]}
                  strokeOpacity={t.contested ? 0.95 : 0.72}
                  strokeWidth={t.contested ? '1.8' : '1.1'}
                  strokeDasharray={t.contested ? '4 2' : undefined}
                />
              ))}

            {/* Nearby Real Building Footprints */}
            <g fill="#4d4b46" stroke="#1c1917" strokeWidth="0.6">
              {nearbyBuildings.map((b, idx) => (
                <rect key={idx} x={b.x} y={b.z} width={b.w} height={b.d} />
              ))}
            </g>

            {/* Expanded Road Network */}
            <g strokeLinecap="square">
              {MAP_ROADS.map((r) => {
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
                    key={r.id}
                    x1={r.axis === 'x' ? r.min : r.coord}
                    y1={r.axis === 'x' ? r.coord : r.min}
                    x2={r.axis === 'x' ? r.max : r.coord}
                    y2={r.axis === 'x' ? r.coord : r.max}
                    stroke={color}
                    strokeWidth={r.width}
                  />
                );
              })}
            </g>

            {/* Three Concrete River Bridges */}
            {RIVER_BRIDGES.map((br) => (
              <rect
                key={br.id}
                x={BRIDGE_DECK_MIN_X}
                y={br.z - 6.8}
                width={BRIDGE_DECK_MAX_X - BRIDGE_DECK_MIN_X}
                height={13.6}
                fill="#78716c"
              />
            ))}

            {/* Road-Following Navigation Route */}
            {routeStr && navDist > 2 && (
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                <polyline points={routeStr} stroke="#0c4a6e" strokeWidth="4.4" strokeOpacity="0.85" />
                <polyline points={routeStr} stroke="#38bdf8" strokeWidth="2.5" />
              </g>
            )}

            {/* Nearby Category-Colored Landmarks */}
            {nearbyLandmarks.map((lm) => {
              const meta = CATEGORY_META[lm.category];
              const visited = discoveredSet.has(lm.id);
              const isKey =
                lm.category === 'safe_house' ||
                lm.category === 'police' ||
                lm.category === 'hospital' ||
                lm.category === 'weapon_shop' ||
                lm.category === 'fuel' ||
                lm.category === 'garage';
              return (
                <circle
                  key={lm.id}
                  cx={lm.x}
                  cy={lm.z}
                  r={isKey ? '3.7' : '3.0'}
                  fill={meta.bg}
                  stroke={visited ? '#ffffff' : '#0c0a09'}
                  strokeWidth="0.9"
                />
              );
            })}

            {/* Active Police Units & Roadblocks */}
            {policeBlips &&
              policeBlips.map((b, idx) => {
                if (b.kind === 'roadblock') {
                  const rot = ((b.yaw ?? 0) * 180) / Math.PI;
                  return (
                    <g key={`pb_${idx}`} transform={`translate(${b.x}, ${b.z}) rotate(${rot})`}>
                      <rect x="-5.2" y="-1.8" width="10.4" height="3.6" rx="0.8" fill="#ef4444" stroke="#fef08a" strokeWidth="0.9" />
                    </g>
                  );
                }
                if (b.kind === 'car') {
                  return (
                    <g key={`pb_${idx}`} transform={`translate(${b.x}, ${b.z})`}>
                      <circle cx="0" cy="0" r="3.6" fill="#2563eb" stroke="#ffffff" strokeWidth="0.9" />
                      <path d="M 0 -3.6 A 3.6 3.6 0 0 1 0 3.6 Z" fill="#ef4444" />
                    </g>
                  );
                }
                return (
                  <circle
                    key={`pb_${idx}`}
                    cx={b.x}
                    cy={b.z}
                    r="2.4"
                    fill="#38bdf8"
                    stroke="#0c0a09"
                    strokeWidth="0.7"
                  />
                );
              })}

            {/* Gang Companions, Home Crew & Active Rivals */}
            {gangBlips &&
              gangBlips.map((b, idx) => {
                if (b.kind === 'ally') {
                  return (
                    <g key={`gb_${idx}`} transform={`translate(${b.x}, ${b.z}) rotate(45)`}>
                      <rect x="-2.1" y="-2.1" width="4.2" height="4.2" fill="#22c55e" stroke="#ffffff" strokeWidth="0.9" />
                    </g>
                  );
                }
                if (b.kind === 'green_npc') {
                  return (
                    <circle
                      key={`gb_${idx}`}
                      cx={b.x}
                      cy={b.z}
                      r="1.9"
                      fill="#4ade80"
                      stroke="#052e16"
                      strokeWidth="0.6"
                    />
                  );
                }
                return (
                  <circle
                    key={`gb_${idx}`}
                    cx={b.x}
                    cy={b.z}
                    r="2.4"
                    fill={b.faction === 'red' ? '#ef4444' : '#facc15'}
                    stroke="#0c0a09"
                    strokeWidth="0.8"
                  />
                );
              })}

            {/* Active Story Mission Guide, Rivals & Objective */}
            {storyMission?.active && (
              <g pointerEvents="none">
                {storyMission.objectiveTarget && (
                  <circle
                    cx={storyMission.objectiveTarget.x}
                    cy={storyMission.objectiveTarget.z}
                    r="5.6"
                    fill={storyMission.objectiveTarget.colorHex}
                    fillOpacity="0.28"
                    stroke={storyMission.objectiveTarget.colorHex}
                    strokeWidth="1.5"
                  />
                )}
                {storyMission.blips.map((b, idx) =>
                  b.kind === 'guide' ? (
                    <g key={`smb_${idx}`} transform={`translate(${b.x}, ${b.z}) rotate(45)`}>
                      <rect x="-2.5" y="-2.5" width="5" height="5" fill="#10b981" stroke="#ffffff" strokeWidth="1.1" />
                    </g>
                  ) : (
                    <circle
                      key={`smb_${idx}`}
                      cx={b.x}
                      cy={b.z}
                      r="2.8"
                      fill="#ef4444"
                      stroke="#ffffff"
                      strokeWidth="0.9"
                    />
                  ),
                )}
              </g>
            )}
            {/* Active Mission 2 (The Missing Bus) Objective */}
            {missingBus?.active && missingBus.objectiveTarget && (
              <g pointerEvents="none">
                <circle
                  cx={missingBus.objectiveTarget.x}
                  cy={missingBus.objectiveTarget.z}
                  r="5.6"
                  fill={missingBus.objectiveTarget.colorHex}
                  fillOpacity="0.28"
                  stroke={missingBus.objectiveTarget.colorHex}
                  strokeWidth="1.5"
                />
              </g>
            )}
            {/* Active Mission 3 (The Last Signal) Objective & Pursuit */}
            {lastSignal?.active && lastSignal.objectiveTarget && (
              <g pointerEvents="none">
                <circle
                  cx={lastSignal.objectiveTarget.x}
                  cy={lastSignal.objectiveTarget.z}
                  r="5.6"
                  fill={lastSignal.objectiveTarget.colorHex}
                  fillOpacity="0.28"
                  stroke={lastSignal.objectiveTarget.colorHex}
                  strokeWidth="1.5"
                />
              </g>
            )}
            {lastSignal?.pursuitActive && !lastSignal.pursuitSignalLost && lastSignal.pursuitTargetPos && (
              <circle
                cx={lastSignal.pursuitTargetPos.x}
                cy={lastSignal.pursuitTargetPos.z}
                r="4.2"
                fill="#ef4444"
                stroke="#ffffff"
                strokeWidth="1.2"
              />
            )}
            {/* Active Taxi Pickup (T) & Dropoff (D) */}
            {taxiTrip && (
              <g pointerEvents="none">
                {(taxiTrip.stage === 'waiting_pickup' || taxiTrip.stage === 'boarding') && (
                  <g transform={`translate(${taxiTrip.pickupX}, ${taxiTrip.pickupZ})`}>
                    <circle cx="0" cy="0" r="5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.1" />
                    <text x="0" y="0.4" textAnchor="middle" dominantBaseline="central" fontSize="6" fontWeight="900" fill="#080c13">T</text>
                  </g>
                )}
                <g transform={`translate(${taxiTrip.dropoffX}, ${taxiTrip.dropoffZ})`}>
                  <circle cx="0" cy="0" r="5" fill="#10b981" stroke="#ffffff" strokeWidth="1.1" />
                  <text x="0" y="0.4" textAnchor="middle" dominantBaseline="central" fontSize="6" fontWeight="900" fill="#080c13">D</text>
                </g>
              </g>
            )}
          </g>

          {/* Story Mission "M" Start Marker (clamped to radar edge when far) */}
          {missionStartDraw && (
            <g transform={`translate(${missionStartDraw.x}, ${missionStartDraw.z})`} pointerEvents="none">
              <circle cx="0" cy="0" r="6.8" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.4" />
              <text
                x="0"
                y="0.5"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="8.5"
                fontWeight="900"
                fill="#0c0a09"
              >
                M
              </text>
            </g>
          )}

          {/* Mission 2 "M2" Start Marker (clamped to radar edge when far) */}
          {m2StartDraw && (
            <g transform={`translate(${m2StartDraw.x}, ${m2StartDraw.z})`} pointerEvents="none">
              <circle cx="0" cy="0" r="6.8" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.4" />
              <text
                x="0"
                y="0.5"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="6.5"
                fontWeight="900"
                fill="#080c13"
              >
                M2
              </text>
            </g>
          )}

          {/* Mission 3 "M3" Start Marker (clamped to radar edge when far) */}
          {m3StartDraw && (
            <g transform={`translate(${m3StartDraw.x}, ${m3StartDraw.z})`} pointerEvents="none">
              <circle cx="0" cy="0" r="6.8" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.4" />
              <text
                x="0"
                y="0.5"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="6.5"
                fontWeight="900"
                fill="#ffffff"
              >
                M3
              </text>
            </g>
          )}

          {/* Destination Pin / Radar Edge Chevron */}
          {navTarget && navDist > 2 && (
            navDist <= 50 ? (
              <circle
                cx={navDx}
                cy={navDz}
                r="4.8"
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="1.4"
              />
            ) : (
              <g transform={`translate(${edgeX}, ${edgeZ}) rotate(${navDeg})`}>
                <polygon
                  points="0,-6 4.5,3.5 0,1.5 -4.5,3.5"
                  fill="#38bdf8"
                  stroke="#0c0a09"
                  strokeWidth="1"
                />
              </g>
            )
          )}

          {/* Player Center Directional Arrow */}
          <g transform={`rotate(${playerDeg})`}>
            <circle cx="0" cy="0" r="6" fill="#e11d48" fillOpacity="0.28" />
            <polygon
              points="0,-7.5 5.2,5.5 0,2.5 -5.2,5.5"
              fill="#fb7185"
              stroke="#ffffff"
              strokeWidth="1.2"
            />
          </g>
        </g>

        {/* Subtle Inner Ring */}
        <circle cx="0" cy="0" r="57.5" fill="none" stroke="#f59e0b" strokeOpacity="0.35" strokeWidth="1" />
      </svg>

      {/* North Indicator */}
      <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded bg-stone-950 px-1.5 text-[9px] font-extrabold text-amber-300 border border-amber-500/60">
        N
      </span>

      {/* Live Distance at Bottom Rim (only when a waypoint is active) */}
      {navTarget && navDist > 2 && (
        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[2px] bg-[#080c13]/85 px-1.5 py-0.5 text-[9px] font-semibold text-sky-300 tabular-nums">
          {Math.round(navDist)}m
        </span>
      )}
    </button>
  );
});
