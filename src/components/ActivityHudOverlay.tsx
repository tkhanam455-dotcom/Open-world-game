import React from 'react';
import {
  Camera,
  Car,
  Fish,
  Fuel,
  Lightbulb,
  Power,
  Wrench,
  X,
} from 'lucide-react';
import { ActiveActivityHudState, CaughtFishRecord, DrivingVehicleHudInfo, PLAYER_NAME } from '../game/types';

interface ActivityHudOverlayProps {
  drivingVehicle: DrivingVehicleHudInfo | null;
  activeActivity: ActiveActivityHudState | null;
  fishCollection: CaughtFishRecord[];
  photoModeActive: boolean;
  hideGameplayBars?: boolean;
  onToggleEngine: () => void;
  onToggleHeadlights: () => void;
  onCycleIndicator: () => void;
  onToggleCameraMode: () => void;
  onToggleTaxiMode: () => void;
  onFootballKick: (isPass?: boolean) => void;
  onFishingAction: () => void;
  onSellAllFish: () => void;
  onCancelActivity: () => void;
}

export const ActivityHudOverlay: React.FC<ActivityHudOverlayProps> = ({
  drivingVehicle,
  activeActivity,
  fishCollection,
  photoModeActive,
  hideGameplayBars = false,
  onToggleEngine,
  onToggleHeadlights,
  onCycleIndicator,
  onToggleCameraMode,
  onToggleTaxiMode,
  onFootballKick,
  onFishingAction,
  onSellAllFish,
  onCancelActivity,
}) => {
  if (photoModeActive || hideGameplayBars) return null;

  const canDoTaxi =
    drivingVehicle &&
    (drivingVehicle.kind === 'car' ||
      drivingVehicle.kind === 'cng' ||
      drivingVehicle.kind === 'mishuk');

  return (
    <>
      {/* Vehicle Systems Dashboard Bar */}
      {drivingVehicle && (
        <div className="pointer-events-auto absolute bottom-3 sm:bottom-5 left-1/2 z-20 flex max-w-[94%] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-[2px] border border-white/15 bg-[#080c13]/78 px-2.5 py-1.5 text-[11px] text-stone-100 shadow-xl">
          <div className="flex items-center gap-1 font-semibold text-sky-300 tabular-nums">
            <Car className="h-3.5 w-3.5" />
            <span>{drivingVehicle.speedKmh}</span>
          </div>

          <span className="text-white/20" aria-hidden="true">·</span>

          <div className="flex items-center gap-1 tabular-nums">
            <Fuel className={`h-3 w-3 ${drivingVehicle.fuel < 22 ? 'text-rose-400' : 'text-amber-300'}`} />
            <span>{Math.round(drivingVehicle.fuel)}%</span>
          </div>

          <div className="flex items-center gap-1 tabular-nums">
            <Wrench className={`h-3 w-3 ${drivingVehicle.condition < 40 ? 'text-rose-400' : 'text-emerald-400'}`} />
            <span>{Math.round(drivingVehicle.condition)}%</span>
          </div>

          <button
            type="button"
            onClick={onToggleEngine}
            className={`inline-flex items-center gap-1 rounded-[2px] px-1.5 py-1 text-[10px] font-semibold whitespace-nowrap ${
              drivingVehicle.engineOn
                ? 'bg-emerald-700/85 text-white'
                : 'bg-rose-900/80 text-rose-100'
            }`}
            title="Engine (I)"
          >
            <Power className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={onToggleHeadlights}
            className={`inline-flex items-center gap-1 rounded-[2px] px-1.5 py-1 text-[10px] font-semibold whitespace-nowrap ${
              drivingVehicle.headlightsOn
                ? 'bg-[#d4af37] text-[#090d14]'
                : 'bg-white/10 text-stone-300'
            }`}
            title="Headlights (L)"
          >
            <Lightbulb className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={onCycleIndicator}
            className={`rounded-[2px] px-1.5 py-1 text-[10px] font-semibold whitespace-nowrap ${
              drivingVehicle.indicator !== 'none'
                ? 'bg-[#d4af37] text-[#090d14]'
                : 'bg-white/10 text-stone-300'
            }`}
            title="Signal (Z)"
          >
            {drivingVehicle.indicator === 'left' ? '←' : drivingVehicle.indicator === 'right' ? '→' : '↔'}
          </button>

          <button
            type="button"
            onClick={onToggleCameraMode}
            className={`inline-flex items-center gap-1 rounded-[2px] px-1.5 py-1 text-[10px] font-semibold whitespace-nowrap ${
              drivingVehicle.cameraMode === 'cockpit'
                ? 'bg-sky-600/85 text-white'
                : 'bg-white/10 text-stone-200'
            }`}
            title="Camera (V)"
          >
            <Camera className="h-3 w-3" />
          </button>

          {canDoTaxi && (
            <button
              type="button"
              onClick={onToggleTaxiMode}
              className={`rounded-[2px] px-2 py-1 text-[10px] font-semibold whitespace-nowrap ${
                drivingVehicle.isTaxiActive
                  ? 'bg-[#d4af37] text-[#090d14]'
                  : 'bg-white/10 text-stone-200 hover:bg-white/20'
              }`}
              title="Start/Stop Taxi Job (T)"
            >
              {drivingVehicle.isTaxiActive ? 'Stop Taxi' : 'Start Taxi'}
            </button>
          )}
        </div>
      )}

      {/* Racing Big Countdown Center Number */}
      {activeActivity?.racing && activeActivity.racing.countdown > 0 && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div className="rounded-[2px] border border-[#d4af37]/70 bg-[#080c13]/85 px-8 py-4 text-4xl sm:text-5xl font-black text-[#f1dc8f] shadow-2xl tabular-nums">
            {Math.ceil(activeActivity.racing.countdown)}
          </div>
        </div>
      )}

      {/* Active Activity HUD Card */}
      {activeActivity && activeActivity.category !== 'photography' && (
        <div className="pointer-events-auto absolute top-20 right-3 sm:right-4 z-20 w-[82%] max-w-[260px] rounded-[2px] border border-white/15 bg-[#080c13]/82 p-2.5 text-stone-100 shadow-xl">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
            <div className="min-w-0 truncate text-[11px] font-semibold text-[#f1dc8f]">
              {activeActivity.titleEn || activeActivity.titleBn}
            </div>
            <button
              type="button"
              onClick={onCancelActivity}
              className="rounded-lg bg-stone-800 p-1 text-stone-300 hover:bg-rose-700 hover:text-white shrink-0"
              title="বন্ধ করুন · Exit Activity"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Football Controls & Score */}
          {activeActivity.football && (
            <div className="mt-2 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-400">
                  {activeActivity.football.fieldNameBn} · {activeActivity.football.mode.toUpperCase()}
                </span>
                <span className="font-extrabold text-white tabular-nums">
                  {PLAYER_NAME} {activeActivity.football.playerScore} - {activeActivity.football.opponentScore}
                </span>
              </div>
              {typeof activeActivity.timerSec === 'number' && (
                <div className="text-[11px] text-amber-300 font-bold tabular-nums">
                  সময় বাকি: {Math.max(0, Math.ceil(activeActivity.timerSec))}s
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onFootballKick(false)}
                  className="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-500 whitespace-nowrap"
                >
                  [K] শট · Shoot
                </button>
                <button
                  type="button"
                  onClick={() => onFootballKick(true)}
                  className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-bold text-stone-200 hover:bg-stone-700 whitespace-nowrap"
                >
                  পাস · Pass
                </button>
              </div>
            </div>
          )}

          {/* Fishing Controls & Meter */}
          {activeActivity.fishing && (
            <div className="mt-2 space-y-2">
              <div className="flex items-center justify-between text-xs text-stone-300">
                <span>{activeActivity.fishing.spotNameBn}</span>
                <span className="text-sky-300 font-semibold">{activeActivity.fishing.phase}</span>
              </div>

              {(activeActivity.fishing.phase === 'bite' || activeActivity.fishing.phase === 'reeling') && (
                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-stone-800">
                    <div
                      className={`h-full transition-all ${
                        activeActivity.fishing.phase === 'bite' ? 'bg-amber-400' : 'bg-emerald-500'
                      }`}
                      style={{
                        width: `${Math.round(
                          (activeActivity.fishing.phase === 'bite'
                            ? activeActivity.fishing.biteUrgency
                            : activeActivity.fishing.reelProgress) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {activeActivity.fishing.lastCatch && (
                <div className="rounded-lg border border-emerald-700/50 bg-emerald-950/50 px-2.5 py-1.5 text-xs text-emerald-200">
                  ধরা পড়েছে: <strong>{activeActivity.fishing.lastCatch.nameBn}</strong> (
                  <span className="tabular-nums">{activeActivity.fishing.lastCatch.weightKg} kg</span> · ৳
                  <span className="tabular-nums">{activeActivity.fishing.lastCatch.valueTaka}</span>)
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onFishingAction}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-sky-500 whitespace-nowrap"
                >
                  <Fish className="h-3.5 w-3.5" />
                  <span>
                    {activeActivity.fishing.phase === 'idle' || activeActivity.fishing.phase === 'caught'
                      ? 'কাস্ট · Cast Line'
                      : activeActivity.fishing.phase === 'bite' || activeActivity.fishing.phase === 'reeling'
                        ? 'টান দিন · Pull!'
                        : 'অপেক্ষা করুন...'}
                  </span>
                </button>
                {fishCollection.length > 0 && (
                  <button
                    type="button"
                    onClick={onSellAllFish}
                    className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-bold text-stone-950 hover:bg-amber-400 whitespace-nowrap"
                  >
                    মাছ বিক্রি
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Racing Live Telemetry */}
          {activeActivity.racing && (
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-stone-900 p-1.5">
                <div className="text-[10px] text-stone-400">ল্যাপ</div>
                <div className="font-extrabold text-white tabular-nums">
                  {activeActivity.racing.lap}/{activeActivity.racing.totalLaps}
                </div>
              </div>
              <div className="rounded-lg bg-stone-900 p-1.5">
                <div className="text-[10px] text-stone-400">পজিশন</div>
                <div className="font-extrabold text-amber-300 tabular-nums">
                  #{activeActivity.racing.position}/{activeActivity.racing.totalRacers}
                </div>
              </div>
              <div className="rounded-lg bg-stone-900 p-1.5">
                <div className="text-[10px] text-stone-400">চেকপয়েন্ট</div>
                <div className="font-extrabold text-emerald-400 tabular-nums">
                  {activeActivity.racing.checkpoint}/{activeActivity.racing.totalCheckpoints}
                </div>
              </div>
            </div>
          )}

          {/* Delivery Info */}
          {activeActivity.delivery && (
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="text-stone-300">
                {activeActivity.delivery.stage === 'pickup'
                  ? `সংগ্রহ: ${activeActivity.delivery.pickupNameBn}`
                  : `পৌঁছান: ${activeActivity.delivery.dropoffNameBn}`}
              </span>
              {typeof activeActivity.timerSec === 'number' && (
                <span className="font-extrabold text-amber-300 tabular-nums">
                  {Math.max(0, Math.ceil(activeActivity.timerSec))}s
                </span>
              )}
            </div>
          )}

          {/* Taxi Fare, Tier & Dropoff */}
          {activeActivity.taxi && (
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0 truncate text-stone-300">
                <span className="font-semibold text-white">{activeActivity.taxi.passengerNameBn}</span>
                {' · '}
                {activeActivity.taxi.dropoffNameBn}
                {' · '}
                <span className="text-stone-400 tabular-nums">{activeActivity.taxi.distanceM}m</span>
              </div>
              <span className="shrink-0 font-extrabold text-emerald-400 tabular-nums">
                ${activeActivity.taxi.fareTaka}
              </span>
            </div>
          )}

          {/* Parking Precision Meter */}
          {activeActivity.parking && (
            <div className="mt-2 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-stone-300">অ্যালাইনমেন্ট</span>
                <span className="font-extrabold text-emerald-400 tabular-nums">
                  {Math.round(activeActivity.parking.alignmentPct)}% · কন হিট: {activeActivity.parking.hits}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-stone-800">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${Math.min(100, Math.round(activeActivity.parking.alignmentPct))}%` }}
                />
              </div>
            </div>
          )}

        </div>
      )}
    </>
  );
};
