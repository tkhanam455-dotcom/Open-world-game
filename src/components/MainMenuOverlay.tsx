import React, { useEffect, useRef, useState } from 'react';
import {
  Car,
  Check,
  HelpCircle,
  Play,
  RotateCw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { detectHardwareGraphicsProfile, getPresetSettings } from '../game/graphicsProfile';
import { SaveSlotRecord } from '../game/saveSlots';
import {
  GraphicsQuality,
  GraphicsSettings,
  SpawnAreaId,
  StarterRideOption,
  TimeOfDayPreset,
  VehicleCustomization,
  WeatherType,
} from '../game/types';
import { ControlLayoutMode, GameUiSettings } from '../game/uiSettings';
import { getVehicleCatalogEntry, getVehicleCustomization } from '../game/vehicleCatalog';
import { WEATHER_ORDER, WEATHER_PRESETS } from '../game/weatherSystem';

type MainMenuPanel = 'none' | 'new_game' | 'load' | 'settings' | 'exit';
type SettingsSection = 'graphics' | 'audio' | 'controls' | 'display';

interface MainMenuOverlayProps {
  hasSave: boolean;
  saveSlots: SaveSlotRecord[];
  graphics: GraphicsSettings;
  uiSettings: GameUiSettings;
  muted: boolean;
  isPortraitViewport: boolean;
  isRotatedLandscape: boolean;
  spawnArea: SpawnAreaId;
  starterRide: StarterRideOption;
  startTimePreset: TimeOfDayPreset;
  startWeather: WeatherType;
  exitedSession: boolean;
  onBackgroundReady?: () => void;
  onRefreshSaveSlots: () => void;
  onStartNew: () => void;
  onContinue: () => void;
  onLoadSave: (slotId: string) => void;
  onDeleteSave: (slotId: string) => void;
  onChangeSpawnArea: (area: SpawnAreaId) => void;
  onChangeStarterRide: (ride: StarterRideOption, custom?: VehicleCustomization) => void;
  onChangeStartTime: (preset: TimeOfDayPreset) => void;
  onChangeStartWeather: (w: WeatherType) => void;
  onOpenGarage: () => void;
  onOpenControlsGuide: () => void;
  onUpdateGraphics: (next: GraphicsSettings) => void;
  onUpdateUiSettings: (next: GameUiSettings) => void;
  onToggleMute: () => void;
  onToggleRotate: () => void;
  onExitSessionChange: (exited: boolean) => void;
}

const SPAWN_AREAS: { id: SpawnAreaId; labelEn: string; labelBn: string }[] = [
  { id: 'city_center', labelEn: 'Sadar Mor', labelBn: 'সদর মোড়' },
  { id: 'west_para', labelEn: 'West Para', labelBn: 'পশ্চিম পাড়া' },
  { id: 'green_village', labelEn: 'Green Village', labelBn: 'সবুজ গ্রাম' },
  { id: 'pondside', labelEn: 'Pondside', labelBn: 'পুকুরপাড়' },
];

const STARTER_RIDES: { id: StarterRideOption; label: string }[] = [
  { id: 'foot', label: 'On Foot' },
  { id: 'premio', label: 'Premio' },
  { id: 'allion', label: 'Allion' },
  { id: 'r15', label: 'Yamaha R15' },
  { id: 'mishuk', label: 'Auto Mishuk' },
];

const TIME_PRESETS: { id: TimeOfDayPreset; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

export const MainMenuOverlay: React.FC<MainMenuOverlayProps> = ({
  hasSave,
  saveSlots,
  graphics,
  uiSettings,
  muted,
  isPortraitViewport,
  isRotatedLandscape,
  spawnArea,
  starterRide,
  startTimePreset,
  startWeather,
  exitedSession,
  onBackgroundReady,
  onRefreshSaveSlots,
  onStartNew,
  onContinue,
  onLoadSave,
  onDeleteSave,
  onChangeSpawnArea,
  onChangeStarterRide,
  onChangeStartTime,
  onChangeStartWeather,
  onOpenGarage,
  onOpenControlsGuide,
  onUpdateGraphics,
  onUpdateUiSettings,
  onToggleMute,
  onToggleRotate,
  onExitSessionChange,
}) => {
  const [panel, setPanel] = useState<MainMenuPanel>('none');
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('graphics');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [bgFailed, setBgFailed] = useState(false);
  const bgImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (bgImgRef.current?.complete && bgImgRef.current.naturalWidth > 0) {
      onBackgroundReady?.();
    }
  }, [onBackgroundReady]);

  const openPanel = (next: MainMenuPanel) => {
    setConfirmDeleteId(null);
    if (next === 'load') onRefreshSaveSlots();
    setPanel((prev) => (prev === next ? 'none' : next));
  };

  const setQuality = (quality: GraphicsQuality) => {
    onUpdateGraphics(getPresetSettings(quality, graphics.mobileControlsMode));
  };

  const applyAutoProfile = () => {
    const profile = detectHardwareGraphicsProfile();
    onUpdateGraphics({
      ...profile.settings,
      mobileControlsMode: graphics.mobileControlsMode,
    });
  };

  const latestSave = saveSlots[0];

  if (exitedSession) {
    return (
      <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#06090f] px-6 text-center">
        <img
          src="/assets/streetverse_logo_transparent.png"
          alt="STREETVERSE"
          className="h-auto w-[min(240px,62vw)] opacity-90"
        />
        <p className="mt-5 text-xs tracking-[0.2em] text-stone-400">
          SESSION ENDED · PROGRESS SAVED LOCALLY
        </p>
        <button
          type="button"
          onClick={() => {
            setPanel('none');
            onExitSessionChange(false);
          }}
          className="mt-6 border border-[#d4af37]/75 bg-[#d4af37]/15 px-6 py-2.5 text-xs font-semibold tracking-[0.14em] text-[#f1dc8f] hover:bg-[#d4af37] hover:text-[#090d14] transition-colors"
        >
          RETURN TO MENU
        </button>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between overflow-hidden bg-[#1a130b] select-none">
      {/* FULL-SCREEN DHAKA SUNSET SKYLINE BACKGROUND */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {!bgFailed ? (
          <img
            ref={bgImgRef}
            src="/assets/dhaka_sunset_bg.jpg"
            alt="Dhaka city skyline at sunset"
            decoding="async"
            fetchPriority="high"
            onLoad={onBackgroundReady}
            onError={() => {
              setBgFailed(true);
              onBackgroundReady?.();
            }}
            className="animate-sv-skyline h-full w-full object-cover object-[58%_50%]"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-b from-[#d89448] via-[#8c4f27] to-[#1a120b]" />
        )}

        {/* Subtle warm atmospheric golden sun glow (upper right only) */}
        <div
          aria-hidden="true"
          className="animate-sv-haze absolute inset-0 bg-[radial-gradient(circle_at_69%_14%,rgba(255,224,158,0.28)_0%,rgba(255,180,88,0.08)_28%,transparent_52%)]"
        />

        {/* Localized readability gradient strictly on left edge (keeps center & right bright and vivid) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(6,9,15,0.72)_0%,rgba(6,9,15,0.42)_26%,rgba(6,9,15,0)_54%)]"
        />

        {/* Soft localized top-left vignette directly behind the white graffiti logo */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_12%_10%,rgba(6,9,15,0.5)_0%,rgba(6,9,15,0)_42%)]"
        />
      </div>

      {/* FOREGROUND LAYOUT (fits viewport cleanly without scrolling) */}
      <div
        className={`relative z-10 flex h-full w-full items-stretch justify-between gap-4 ${
          isRotatedLandscape
            ? 'px-6 py-3.5'
            : 'p-4 sm:px-7 sm:py-5 md:p-9 lg:p-12 [@media(max-height:500px)]:py-3'
        }`}
      >
        {/* LEFT COLUMN: TOP-CORNER WHITE LOGO + 5 MENU OPTIONS */}
        <div className="flex h-full w-full max-w-[248px] sm:max-w-[280px] flex-col justify-between shrink-0">
          {/* Transparent White Graffiti Logo (no black rectangle, no box) */}
          <div className="animate-sv-logo pt-0.5">
            <img
              src="/assets/streetverse_logo_transparent.png"
              alt="STREETVERSE"
              className={`w-auto object-contain drop-shadow-[0_4px_16px_rgba(0,0,0,0.68)] ${
                isRotatedLandscape
                  ? 'h-12 max-w-[190px]'
                  : 'h-14 sm:h-16 md:h-20 lg:h-24 max-w-[220px] sm:max-w-[270px] [@media(max-height:500px)]:h-11'
              }`}
            />
          </div>

          {/* 5 Primary AAA Menu Buttons */}
          <nav
            aria-label="Main Menu"
            className={`flex flex-col ${
              isRotatedLandscape
                ? 'gap-1.5 pb-0.5'
                : 'gap-1.5 lg:gap-2 pb-1 lg:pb-2 [@media(max-height:500px)]:gap-1'
            }`}
          >
            {[
              {
                id: 'new_game',
                label: 'NEW GAME',
                active: panel === 'new_game',
                disabled: false,
                onClick: () => openPanel('new_game'),
              },
              {
                id: 'continue',
                label: 'CONTINUE',
                active: false,
                disabled: !hasSave,
                subtitle: latestSave ? `Lv.${latestSave.level} · ${latestSave.zoneNameBn}` : undefined,
                onClick: () => {
                  if (hasSave) onContinue();
                },
              },
              {
                id: 'load',
                label: 'LOAD GAME',
                active: panel === 'load',
                disabled: false,
                onClick: () => openPanel('load'),
              },
              {
                id: 'settings',
                label: 'SETTINGS',
                active: panel === 'settings',
                disabled: false,
                onClick: () => openPanel('settings'),
              },
              {
                id: 'exit',
                label: 'EXIT GAME',
                active: panel === 'exit',
                disabled: false,
                danger: true,
                onClick: () => openPanel('exit'),
              },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                disabled={btn.disabled}
                onClick={btn.onClick}
                className={`group relative flex w-full items-center justify-between border px-4 py-1.5 text-left transition-all duration-150 ease-out rounded-[2px] whitespace-nowrap ${
                  isRotatedLandscape
                    ? 'min-h-[38px]'
                    : 'min-h-[42px] sm:min-h-[40px] lg:min-h-[46px] [@media(max-height:500px)]:min-h-[36px]'
                } ${
                  btn.disabled
                    ? 'cursor-not-allowed border-white/10 bg-[#06090f]/32 text-stone-400/55'
                    : btn.active
                      ? 'translate-x-1 border-[#d4af37] bg-[#06090f]/82 text-[#f3df96]'
                      : btn.danger
                        ? 'border-white/14 bg-[#06090f]/48 text-stone-200 hover:translate-x-1 hover:border-rose-400/65 hover:bg-[#1a0b0f]/75 hover:text-rose-200 active:scale-[0.99]'
                        : 'border-white/18 bg-[#06090f]/50 text-white hover:translate-x-1 hover:border-[#d4af37]/85 hover:bg-[#06090f]/78 hover:text-[#f3df96] active:scale-[0.99]'
                }`}
              >
                <span className="font-display text-base sm:text-lg font-semibold tracking-[0.14em] leading-none">
                  {btn.label}
                </span>
                {btn.subtitle && !btn.disabled && (
                  <span className="ml-2 truncate text-[10px] font-medium text-stone-300/85 group-hover:text-[#f3df96]/90">
                    {btn.subtitle}
                  </span>
                )}
                {!btn.disabled && !btn.subtitle && (
                  <span
                    aria-hidden="true"
                    className={`h-[1.5px] transition-all duration-150 ${
                      btn.active
                        ? 'w-5 bg-[#d4af37]'
                        : 'w-0 bg-[#d4af37] group-hover:w-4'
                    }`}
                  />
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* TOP-RIGHT QUIET SOUND & ORIENTATION CONTROLS (only when no side panel covers it) */}
        {panel === 'none' && (
          <div className="flex items-start gap-1.5 self-start">
            <button
              type="button"
              onClick={onOpenControlsGuide}
              className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-white/18 bg-[#06090f]/45 text-stone-100 hover:border-[#d4af37]/80 hover:bg-[#06090f]/75 transition-colors"
              title="Controls Guide"
              aria-label="Controls Guide"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-white/18 bg-[#06090f]/45 text-stone-100 hover:border-[#d4af37]/80 hover:bg-[#06090f]/75 transition-colors"
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4" />}
            </button>
            {isPortraitViewport && (
              <button
                type="button"
                onClick={onToggleRotate}
                className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-white/18 bg-[#06090f]/45 text-stone-100 hover:border-[#d4af37]/80 hover:bg-[#06090f]/75 transition-colors"
                title={isRotatedLandscape ? 'Switch to Portrait' : 'Switch to Landscape'}
                aria-label="Toggle Screen Orientation"
              >
                <RotateCw className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {/* RIGHT / OVERLAY FUNCTIONAL SUB-PANELS */}
        {panel !== 'none' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-3 sm:static sm:inset-auto sm:z-auto sm:flex-1 sm:items-end sm:justify-end sm:bg-transparent sm:p-0">
            <div
              key={`${panel}-${settingsSection}`}
              className="animate-aaa-panel flex max-h-full w-full max-w-lg flex-col border border-white/16 bg-[#070b12]/92 backdrop-blur-md text-stone-100 shadow-2xl rounded-[2px] overflow-hidden"
            >
              {/* Panel Header */}
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 shrink-0">
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-[0.08em] text-white leading-none">
                  {panel === 'new_game' && 'NEW GAME'}
                  {panel === 'load' && 'LOAD GAME'}
                  {panel === 'settings' && 'SETTINGS'}
                  {panel === 'exit' && 'EXIT GAME'}
                </h2>
                <button
                  type="button"
                  onClick={() => setPanel('none')}
                  className="flex h-8 w-8 items-center justify-center text-stone-400 hover:bg-white/10 hover:text-white transition-colors"
                  aria-label="Close panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Panel Body (internally scrollable on short mobile screens) */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                {/* ---------- NEW GAME ---------- */}
                {panel === 'new_game' && (
                  <>
                    <div>
                      <div className="mb-1.5 text-[11px] font-medium tracking-[0.08em] text-stone-400">
                        Starting Area
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {SPAWN_AREAS.map((area) => (
                          <button
                            key={area.id}
                            type="button"
                            onClick={() => onChangeSpawnArea(area.id)}
                            className={`border px-3 py-2 text-left text-xs transition-colors ${
                              spawnArea === area.id
                                ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f3df96]'
                                : 'border-white/12 bg-black/25 text-stone-300 hover:border-white/30'
                            }`}
                          >
                            <div className="font-semibold leading-tight">{area.labelEn}</div>
                            <div className="text-[10px] opacity-75">{area.labelBn}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-[11px] font-medium tracking-[0.08em] text-stone-400">
                          Starting Vehicle
                        </span>
                        <button
                          type="button"
                          onClick={onOpenGarage}
                          className="flex items-center gap-1 text-[11px] font-medium text-[#d4af37] hover:underline"
                        >
                          <Car className="h-3.5 w-3.5" />
                          <span>3D Garage</span>
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {STARTER_RIDES.map((ride) => (
                          <button
                            key={ride.id}
                            type="button"
                            onClick={() =>
                              onChangeStarterRide(
                                ride.id,
                                ride.id === 'foot' ? undefined : getVehicleCustomization(ride.id),
                              )
                            }
                            className={`border px-3 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                              starterRide === ride.id
                                ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f3df96]'
                                : 'border-white/12 bg-black/25 text-stone-300 hover:border-white/30'
                            }`}
                          >
                            {ride.label}
                          </button>
                        ))}
                        {starterRide !== 'foot' &&
                          !STARTER_RIDES.some((r) => r.id === starterRide) && (
                            <button
                              type="button"
                              onClick={onOpenGarage}
                              className="border border-[#d4af37] bg-[#d4af37]/15 px-3 py-1.5 text-[11px] font-medium text-[#f3df96]"
                            >
                              {getVehicleCatalogEntry(starterRide).nameEn}
                            </button>
                          )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <div className="mb-1.5 text-[11px] font-medium tracking-[0.08em] text-stone-400">
                          Time of Day
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {TIME_PRESETS.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => onChangeStartTime(t.id)}
                              className={`border py-1.5 text-[11px] font-medium transition-colors ${
                                startTimePreset === t.id
                                  ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f3df96]'
                                  : 'border-white/12 bg-black/25 text-stone-300 hover:border-white/30'
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1.5 text-[11px] font-medium tracking-[0.08em] text-stone-400">
                          Weather
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {WEATHER_ORDER.map((wId) => (
                            <button
                              key={wId}
                              type="button"
                              onClick={() => onChangeStartWeather(wId)}
                              className={`border py-1.5 text-[11px] font-medium transition-colors truncate px-1.5 ${
                                startWeather === wId
                                  ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f3df96]'
                                  : 'border-white/12 bg-black/25 text-stone-300 hover:border-white/30'
                              }`}
                            >
                              {WEATHER_PRESETS[wId].shortEn}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {hasSave && (
                      <p className="text-[11px] text-stone-400">
                        Your existing manual save slots will remain stored.
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-3.5">
                      <button
                        type="button"
                        onClick={() => setPanel('none')}
                        className="border border-white/15 px-4 py-2 text-xs font-medium text-stone-300 hover:border-white/35"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={onStartNew}
                        className="flex items-center gap-2 bg-[#d4af37] px-5 py-2 text-xs font-bold tracking-[0.08em] text-[#090d14] hover:bg-[#e1bf50]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>START GAME</span>
                      </button>
                    </div>
                  </>
                )}

                {/* ---------- LOAD GAME ---------- */}
                {panel === 'load' && (
                  <>
                    {saveSlots.length === 0 ? (
                      <div className="py-8 text-center">
                        <p className="text-sm font-medium text-stone-200">No saved games found</p>
                        <p className="mt-1 text-xs text-stone-400">
                          Start a new game and save from the Pause Menu to resume anytime.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {saveSlots.map((slot) => (
                          <div
                            key={slot.id}
                            className="flex items-stretch gap-3 border border-white/12 bg-black/30 p-2.5 hover:border-white/25 transition-colors"
                          >
                            <div className="h-16 w-28 shrink-0 overflow-hidden border border-white/10 bg-stone-950">
                              {slot.screenshot ? (
                                <img
                                  src={slot.screenshot}
                                  alt={`Preview of ${slot.name}`}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-black text-[10px] text-stone-400">
                                  {slot.gameTimeLabel}
                                </div>
                              )}
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col justify-between">
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-xs font-semibold text-white">
                                    {slot.name}
                                  </span>
                                  {slot.isAuto && (
                                    <span className="text-[9px] font-semibold tracking-[0.14em] text-[#d4af37]">
                                      AUTO
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 truncate text-[10px] text-stone-400 tabular-nums">
                                  {slot.dateLabel} · Lv.{slot.level} · ৳{slot.taka.toLocaleString()}
                                </div>
                              </div>
                              <div className="mt-1.5 flex items-center justify-between gap-2">
                                <span className="text-[10px] text-stone-400 tabular-nums">
                                  {slot.progressPct}% · {slot.gameTimeLabel}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onLoadSave(slot.id)}
                                    className="flex items-center gap-1 border border-[#d4af37]/75 bg-[#d4af37]/15 px-2.5 py-1 text-[10px] font-semibold text-[#f3df96] hover:bg-[#d4af37] hover:text-[#090d14]"
                                  >
                                    <Upload className="h-3 w-3" />
                                    <span>Load</span>
                                  </button>
                                  {confirmDeleteId === slot.id ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteSave(slot.id);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="flex items-center gap-1 bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white"
                                    >
                                      <Check className="h-3 w-3" />
                                      <span>Confirm</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(slot.id)}
                                      className="border border-white/12 p-1 text-stone-400 hover:border-rose-500/60 hover:text-rose-300"
                                      aria-label={`Delete ${slot.name}`}
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {/* ---------- SETTINGS ---------- */}
                {panel === 'settings' && (
                  <>
                    <div className="flex gap-1 border border-white/10 bg-black/35 p-1">
                      {(
                        [
                          ['graphics', 'Graphics'],
                          ['audio', 'Audio'],
                          ['controls', 'Controls'],
                          ['display', 'Display'],
                        ] as [SettingsSection, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSettingsSection(id)}
                          className={`flex-1 py-1.5 text-[11px] font-medium transition-colors ${
                            settingsSection === id
                              ? 'bg-white/14 text-white'
                              : 'text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {settingsSection === 'graphics' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-stone-200">Quality Preset</span>
                          <button
                            type="button"
                            onClick={applyAutoProfile}
                            className="border border-white/18 px-2.5 py-1 text-[10px] font-medium text-stone-200 hover:border-[#d4af37]"
                          >
                            Auto Detect
                          </button>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => setQuality(q)}
                              className={`border py-2 text-[11px] font-semibold capitalize ${
                                graphics.quality === q
                                  ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f3df96]'
                                  : 'border-white/12 bg-black/25 text-stone-300'
                              }`}
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-stone-300">Dynamic Shadows</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateGraphics({ ...graphics, shadows: !graphics.shadows })
                            }
                            className={`border px-3 py-1 text-[11px] font-semibold ${
                              graphics.shadows
                                ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f3df96]'
                                : 'border-white/15 text-stone-400'
                            }`}
                          >
                            {graphics.shadows ? 'On' : 'Off'}
                          </button>
                        </div>
                        <label className="block space-y-1.5">
                          <div className="flex justify-between text-[11px] text-stone-300 tabular-nums">
                            <span>Render Scale</span>
                            <span>{Math.round(graphics.renderScale * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min="0.65"
                            max="1.0"
                            step="0.05"
                            value={graphics.renderScale}
                            onChange={(e) =>
                              onUpdateGraphics({ ...graphics, renderScale: Number(e.target.value) })
                            }
                            className="sv-slider w-full"
                          />
                        </label>
                      </div>
                    )}

                    {settingsSection === 'audio' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-stone-200">Master Audio</span>
                          <button
                            type="button"
                            onClick={onToggleMute}
                            className={`border px-3 py-1 text-[11px] font-semibold ${
                              !muted
                                ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f3df96]'
                                : 'border-white/15 text-stone-400'
                            }`}
                          >
                            {muted ? 'Muted' : 'Active'}
                          </button>
                        </div>
                        <label className="block space-y-1.5">
                          <div className="flex justify-between text-[11px] text-stone-300 tabular-nums">
                            <span>Sound Effects</span>
                            <span>{Math.round(uiSettings.soundVolume * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            value={uiSettings.soundVolume}
                            onChange={(e) =>
                              onUpdateUiSettings({
                                ...uiSettings,
                                soundVolume: Number(e.target.value),
                              })
                            }
                            className="sv-slider w-full"
                          />
                        </label>
                        <label className="block space-y-1.5">
                          <div className="flex justify-between text-[11px] text-stone-300 tabular-nums">
                            <span>Music &amp; Ambience</span>
                            <span>{Math.round(uiSettings.musicVolume * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            value={uiSettings.musicVolume}
                            onChange={(e) =>
                              onUpdateUiSettings({
                                ...uiSettings,
                                musicVolume: Number(e.target.value),
                              })
                            }
                            className="sv-slider w-full"
                          />
                        </label>
                      </div>
                    )}

                    {settingsSection === 'controls' && (
                      <div className="space-y-4">
                        <label className="block space-y-1.5">
                          <div className="flex justify-between text-[11px] text-stone-300 tabular-nums">
                            <span>Camera Sensitivity</span>
                            <span>{uiSettings.cameraSensitivity.toFixed(1)}×</span>
                          </div>
                          <input
                            type="range"
                            min="0.4"
                            max="2.0"
                            step="0.1"
                            value={uiSettings.cameraSensitivity}
                            onChange={(e) =>
                              onUpdateUiSettings({
                                ...uiSettings,
                                cameraSensitivity: Number(e.target.value),
                              })
                            }
                            className="sv-slider w-full"
                          />
                        </label>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-stone-300">Touch Controls</span>
                          <div className="flex border border-white/15 bg-black/30">
                            {(
                              ['auto', 'always', 'off'] as GraphicsSettings['mobileControlsMode'][]
                            ).map((mode) => (
                              <button
                                key={mode}
                                type="button"
                                onClick={() =>
                                  onUpdateGraphics({ ...graphics, mobileControlsMode: mode })
                                }
                                className={`px-2.5 py-1 text-[10px] font-medium capitalize ${
                                  graphics.mobileControlsMode === mode
                                    ? 'bg-white/15 text-white'
                                    : 'text-stone-400'
                                }`}
                              >
                                {mode}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-stone-300">Control Size</span>
                          <div className="flex border border-white/15 bg-black/30">
                            {(['standard', 'compact'] as ControlLayoutMode[]).map((layout) => (
                              <button
                                key={layout}
                                type="button"
                                onClick={() =>
                                  onUpdateUiSettings({ ...uiSettings, controlLayout: layout })
                                }
                                className={`px-3 py-1 text-[10px] font-medium capitalize ${
                                  uiSettings.controlLayout === layout
                                    ? 'bg-white/15 text-white'
                                    : 'text-stone-400'
                                }`}
                              >
                                {layout}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {settingsSection === 'display' && (
                      <div className="space-y-4">
                        <label className="block space-y-1.5">
                          <div className="flex justify-between text-[11px] text-stone-300 tabular-nums">
                            <span>Display Brightness</span>
                            <span>{Math.round(uiSettings.displayBrightness * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min="0.6"
                            max="1.1"
                            step="0.05"
                            value={uiSettings.displayBrightness}
                            onChange={(e) =>
                              onUpdateUiSettings({
                                ...uiSettings,
                                displayBrightness: Number(e.target.value),
                              })
                            }
                            className="sv-slider w-full"
                          />
                        </label>
                        {isPortraitViewport && (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-stone-300">Orientation</span>
                            <button
                              type="button"
                              onClick={onToggleRotate}
                              className="border border-white/18 px-3 py-1 text-[11px] font-medium text-stone-200 hover:border-[#d4af37]"
                            >
                              {isRotatedLandscape ? 'Portrait' : 'Landscape'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* ---------- EXIT GAME ---------- */}
                {panel === 'exit' && (
                  <div className="space-y-4">
                    <p className="text-xs sm:text-sm leading-relaxed text-stone-300">
                      Leave the STREETVERSE menu? Your saved progress remains stored on this device.
                    </p>
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setPanel('none')}
                        className="border border-white/15 px-4 py-2 text-xs font-medium text-stone-300 hover:border-white/35"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPanel('none');
                          onExitSessionChange(true);
                        }}
                        className="bg-rose-600 px-5 py-2 text-xs font-bold tracking-[0.06em] text-white hover:bg-rose-500"
                      >
                        EXIT
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
