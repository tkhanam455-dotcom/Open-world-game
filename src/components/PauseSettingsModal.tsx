import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  MapPin,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  detectHardwareGraphicsProfile,
  getPresetSettings,
  GRAPHICS_PRESET_SUMMARIES,
} from '../game/graphicsProfile';
import { buildPhoneMissionsList } from '../game/phoneData';
import { SaveSlotRecord } from '../game/saveSlots';
import {
  GraphicsQuality,
  GraphicsSettings,
  HudSnapshot,
  TimeOfDayPreset,
  WaypointTarget,
  WeatherType,
} from '../game/types';
import { ControlLayoutMode, GameUiSettings } from '../game/uiSettings';
import { WEATHER_ORDER, WEATHER_PRESETS } from '../game/weatherSystem';

type PauseTab = 'save' | 'load' | 'missions' | 'settings' | 'quit';
type SettingsSection = 'graphics' | 'audio' | 'controls' | 'display';

interface PauseSettingsModalProps {
  open: boolean;
  hud: HudSnapshot;
  graphics: GraphicsSettings;
  uiSettings: GameUiSettings;
  weather: WeatherType;
  muted?: boolean;
  isRotatedLandscape?: boolean;
  saveSlots: SaveSlotRecord[];
  onRefreshSaveSlots: () => void;
  onResume: () => void;
  onCreateSave: (name: string) => void;
  onOverwriteSave: (slotId: string, name: string) => void;
  onLoadSave: (slotId: string) => void;
  onDeleteSave: (slotId: string) => void;
  onResetWorld: () => void;
  onMainMenu: () => void;
  onOpenGarage?: () => void;
  onOpenMap?: () => void;
  onOpenPhone?: () => void;
  onOpenGang?: () => void;
  onOpenActivities?: () => void;
  onOpenBag?: () => void;
  onOpenPhoto?: () => void;
  onToggleRotate?: () => void;
  onToggleMute?: () => void;
  onUpdateGraphics: (next: GraphicsSettings) => void;
  onUpdateUiSettings: (next: GameUiSettings) => void;
  onSetTimePreset: (preset: TimeOfDayPreset) => void;
  onSetWeather: (weather: WeatherType) => void;
  onTrackStoryMission?: () => void;
  onSetWaypoint?: (target: WaypointTarget) => void;
}

function formatGameClock(normalized: number): string {
  const totalMinutes = Math.floor((((normalized % 1) + 1) % 1) * 24 * 60);
  const h24 = Math.floor(totalMinutes / 60);
  const min = totalMinutes % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(min).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
}

export const PauseSettingsModal: React.FC<PauseSettingsModalProps> = ({
  open,
  hud,
  graphics,
  uiSettings,
  weather,
  muted,
  isRotatedLandscape,
  saveSlots,
  onRefreshSaveSlots,
  onResume,
  onCreateSave,
  onOverwriteSave,
  onLoadSave,
  onDeleteSave,
  onResetWorld,
  onMainMenu,
  onOpenGarage,
  onOpenMap,
  onOpenPhone,
  onOpenGang,
  onOpenActivities,
  onOpenBag,
  onOpenPhoto,
  onToggleRotate,
  onToggleMute,
  onUpdateGraphics,
  onUpdateUiSettings,
  onSetTimePreset,
  onSetWeather,
  onTrackStoryMission,
  onSetWaypoint,
}) => {
  const [activeTab, setActiveTab] = useState<PauseTab>('missions');
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('graphics');
  const [newSaveName, setNewSaveName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab('missions');
      setConfirmDeleteId(null);
      onRefreshSaveSlots();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const missionsList = useMemo(
    () => buildPhoneMissionsList(hud.storyMission, hud.completedActivities, hud.missingBus, hud.lastSignal),
    [hud.storyMission, hud.completedActivities, hud.missingBus, hud.lastSignal],
  );

  if (!open) return null;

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

  const handleCreateManualSave = () => {
    const fallbackName = `${hud.zoneNameBn} · Lv.${hud.level}`;
    onCreateSave(newSaveName.trim() || fallbackName);
    setNewSaveName('');
  };

  const navItems: {
    id: string;
    label: string;
    subBn: string;
    onClick: () => void;
    active?: boolean;
    primary?: boolean;
    danger?: boolean;
  }[] = [
    {
      id: 'resume',
      label: 'Resume Game',
      subBn: 'খেলা চালিয়ে যান',
      onClick: onResume,
      primary: true,
    },
    {
      id: 'save',
      label: 'Save Game',
      subBn: 'গেম সংরক্ষণ',
      onClick: () => setActiveTab('save'),
      active: activeTab === 'save',
    },
    {
      id: 'load',
      label: 'Load Game',
      subBn: 'সংরক্ষিত গেম লোড',
      onClick: () => setActiveTab('load'),
      active: activeTab === 'load',
    },
    {
      id: 'map',
      label: 'Map',
      subBn: 'শহরের মানচিত্র',
      onClick: () => onOpenMap?.(),
    },
    {
      id: 'missions',
      label: 'Missions',
      subBn: 'মিশন তালিকা',
      onClick: () => setActiveTab('missions'),
      active: activeTab === 'missions',
    },
    {
      id: 'settings',
      label: 'Settings',
      subBn: 'গ্রাফিক্স ও কন্ট্রোল',
      onClick: () => setActiveTab('settings'),
      active: activeTab === 'settings',
    },
    {
      id: 'quit',
      label: 'Return to Main Menu',
      subBn: 'মেইন মেনুতে ফিরুন',
      onClick: () => setActiveTab('quit'),
      active: activeTab === 'quit',
      danger: true,
    },
  ];

  const gameClock = formatGameClock(hud.timeOfDayNormalized);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col md:flex-row bg-[#06090f]/82 backdrop-blur-md text-stone-100 overflow-hidden"
      role="dialog"
      aria-label="STREETVERSE Pause Menu"
    >
      {/* Subtle cinematic vignette lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,175,55,0.08),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(15,23,42,0.55),transparent_60%)]"
      />

      {/* LEFT VERTICAL NAVIGATION RAIL */}
      <aside className="relative z-10 flex w-full md:w-[272px] shrink-0 flex-col border-b md:border-b-0 md:border-r border-white/10 bg-[#080c13]/92">
        {/* Title Lockup */}
        <div className="flex items-center justify-between md:block px-5 pt-3.5 pb-3 md:px-7 md:pt-7 md:pb-5 border-b border-white/10">
          <div>
            <img
              src="/assets/streetverse_logo_transparent.png"
              alt="STREETVERSE"
              className="h-7 md:h-10 w-auto object-contain"
            />
            <div className="mt-1.5 text-[10px] font-medium tracking-[0.26em] text-[#d4af37]">
              PAUSED · বিরতি
            </div>
          </div>
          <div className="text-right md:hidden">
            <div className="text-[11px] font-medium text-stone-300 tabular-nums">{gameClock}</div>
            <div className="text-[10px] text-stone-500">{hud.zoneNameBn}</div>
          </div>
        </div>

        {/* Navigation Links (horizontal scroll on mobile, vertical rail on desktop) */}
        <nav className="flex md:flex-col overflow-x-auto md:overflow-x-visible md:overflow-y-auto px-3 py-2 md:px-0 md:py-3 gap-1 md:gap-0">
          {navItems.map((item) => {
            if (item.primary) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="shrink-0 flex items-center justify-between gap-3 md:mx-5 md:my-2 px-4 py-2.5 md:py-3 text-left bg-[#d4af37] text-[#090d14] hover:bg-[#e1bf50] active:scale-[0.99] transition-colors rounded-[2px] whitespace-nowrap"
                >
                  <span className="text-xs md:text-[13px] font-bold tracking-[0.06em]">
                    {item.label}
                  </span>
                  <Play className="h-3.5 w-3.5 fill-current shrink-0" />
                </button>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`group shrink-0 relative flex items-center justify-between px-4 md:px-7 py-2.5 md:py-3 text-left transition-colors whitespace-nowrap md:border-b md:border-white/[0.04] ${
                  item.active
                    ? 'bg-white/[0.07] text-white'
                    : item.danger
                      ? 'text-stone-400 hover:bg-rose-950/35 hover:text-rose-200'
                      : 'text-stone-300 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <div>
                  <div className="text-xs md:text-[13px] font-semibold tracking-[0.04em]">
                    {item.label}
                  </div>
                  <div className="hidden md:block text-[10px] text-stone-500 group-hover:text-stone-400">
                    {item.subBn}
                  </div>
                </div>
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] md:bottom-auto md:left-auto md:right-0 md:top-1/2 md:-translate-y-1/2 md:h-5 md:w-[2px] bg-[#d4af37]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Metadata (desktop only) */}
        <div className="hidden md:flex mt-auto items-center justify-between border-t border-white/10 px-7 py-4 text-[11px] text-stone-400 tabular-nums">
          <span>{hud.zoneNameBn}</span>
          <span>{gameClock}</span>
        </div>
      </aside>

      {/* RIGHT CINEMATIC CONTENT STAGE */}
      <main className="relative z-10 flex-1 overflow-y-auto px-4 py-5 sm:px-8 sm:py-7 md:px-12 md:py-10">
        <div
          key={`${activeTab}-${settingsSection}`}
          className="animate-aaa-panel mx-auto flex w-full max-w-4xl flex-col gap-6"
        >
          {/* ==================== SAVE / LOAD ==================== */}
          {(activeTab === 'save' || activeTab === 'load') && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.04em] text-white leading-none">
                    {activeTab === 'save' ? 'Save Game' : 'Load Game'}
                  </h2>
                  <p className="mt-1 text-xs text-stone-400">
                    {activeTab === 'save'
                      ? 'Create a new manual save or overwrite an existing slot.'
                      : 'Select any saved game to resume from that point.'}
                  </p>
                </div>

                {/* Auto-Save Toggle */}
                <label className="flex items-center gap-2.5 text-xs text-stone-300 cursor-pointer">
                  <span>Auto Save</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateUiSettings({
                        ...uiSettings,
                        autoSaveEnabled: !uiSettings.autoSaveEnabled,
                      })
                    }
                    className={`border px-3 py-1 text-[11px] font-semibold transition-colors ${
                      uiSettings.autoSaveEnabled
                        ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#e6c968]'
                        : 'border-white/15 bg-white/[0.03] text-stone-400'
                    }`}
                  >
                    {uiSettings.autoSaveEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                </label>
              </div>

              {/* New Save Bar */}
              {activeTab === 'save' && (
                <div className="flex flex-col sm:flex-row gap-2.5 border border-white/12 bg-[#0d121a]/90 p-3.5">
                  <input
                    type="text"
                    value={newSaveName}
                    onChange={(e) => setNewSaveName(e.target.value)}
                    placeholder={`Save name (default: ${hud.zoneNameBn} · Lv.${hud.level})`}
                    maxLength={36}
                    className="flex-1 border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-stone-500 focus:border-[#d4af37] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCreateManualSave}
                    className="flex items-center justify-center gap-2 bg-[#d4af37] px-5 py-2 text-xs font-bold tracking-[0.04em] text-[#090d14] hover:bg-[#e1bf50] whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>New Save</span>
                  </button>
                </div>
              )}

              {/* Save Slots List */}
              {saveSlots.length === 0 ? (
                <div className="border border-white/10 bg-[#0d121a]/75 p-10 text-center">
                  <p className="text-sm font-medium text-stone-200">No saved games found</p>
                  <p className="mt-1 text-xs text-stone-400">
                    {activeTab === 'load'
                      ? 'Save your current progress first to restore it later.'
                      : 'Use the field above to create your first manual save.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {saveSlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="flex flex-col sm:flex-row items-stretch gap-3 sm:gap-4 border border-white/12 bg-[#0d121a]/90 p-3 hover:border-white/25 transition-colors"
                    >
                      {/* Screenshot Preview */}
                      <div className="relative h-28 sm:h-20 sm:w-36 shrink-0 overflow-hidden border border-white/10 bg-stone-950">
                        {slot.screenshot ? (
                          <img
                            src={slot.screenshot}
                            alt={`Preview for ${slot.name}`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-black text-stone-400">
                            <span className="font-display text-sm font-bold tracking-[0.12em] text-stone-300">
                              STREETVERSE
                            </span>
                            <span className="text-[10px] text-stone-500">{slot.gameTimeLabel}</span>
                          </div>
                        )}
                      </div>

                      {/* Metadata */}
                      <div className="flex flex-1 flex-col justify-between min-w-0">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-white">
                                {slot.name}
                              </span>
                              {slot.isAuto && (
                                <span className="text-[10px] font-medium tracking-[0.16em] text-[#d4af37]">
                                  AUTO
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-stone-400 tabular-nums">
                              <span>{slot.dateLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span>Game Time {slot.gameTimeLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span>{slot.zoneNameBn}</span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3 text-[11px] text-stone-300 tabular-nums">
                            <span>Level {slot.level}</span>
                            <span className="text-stone-600">/</span>
                            <span className="text-[#e6c968]">৳{slot.taka.toLocaleString()}</span>
                            <span className="text-stone-600">/</span>
                            <span>{slot.progressPct}% complete</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onLoadSave(slot.id)}
                              className="flex items-center gap-1.5 border border-[#d4af37]/70 bg-[#d4af37]/15 px-3 py-1.5 text-[11px] font-semibold text-[#f1dc8f] hover:bg-[#d4af37] hover:text-[#090d14] transition-colors"
                            >
                              <Upload className="h-3 w-3" />
                              <span>Load</span>
                            </button>

                            {activeTab === 'save' && !slot.isAuto && (
                              <button
                                type="button"
                                onClick={() => onOverwriteSave(slot.id, slot.name)}
                                className="border border-white/15 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-stone-200 hover:border-white/40 transition-colors"
                              >
                                Overwrite
                              </button>
                            )}

                            {confirmDeleteId === slot.id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteSave(slot.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="flex items-center gap-1 border border-rose-500 bg-rose-600 px-3 py-1.5 text-[11px] font-semibold text-white"
                              >
                                <Check className="h-3 w-3" />
                                <span>Confirm</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(slot.id)}
                                className="border border-white/12 bg-white/[0.03] p-1.5 text-stone-400 hover:border-rose-500/60 hover:text-rose-300 transition-colors"
                                aria-label={`Delete ${slot.name}`}
                                title="Delete save"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ==================== MISSIONS ==================== */}
          {activeTab === 'missions' && (
            <div className="space-y-5">
              <div className="border-b border-white/10 pb-3">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.04em] text-white leading-none">
                  Missions
                </h2>
                <p className="mt-1 text-xs text-stone-400">
                  Story objectives, side activities, and city territories.
                </p>
              </div>

              <div className="space-y-2.5">
                {missionsList.map((m) => (
                  <div
                    key={m.id}
                    className={`border p-4 transition-colors ${
                      m.status === 'active'
                        ? 'border-[#d4af37]/65 bg-[#d4af37]/[0.06]'
                        : 'border-white/10 bg-[#0d121a]/88'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                          <span>{m.titleEn}</span>
                          <span className="text-stone-500">·</span>
                          <span className="text-stone-300 font-normal">{m.titleBn}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-400 tabular-nums">
                          <span className={m.status === 'active' ? 'text-[#d4af37]' : m.status === 'completed' ? 'text-emerald-300' : 'text-stone-500'}>
                            {m.status === 'active'
                              ? 'Active'
                              : m.status === 'completed'
                                ? 'Completed'
                                : m.status === 'locked'
                                  ? 'Locked'
                                  : 'Available'}
                          </span>
                          {m.stepText && <span> · {m.stepText}</span>}
                          <span> · {m.rewardText}</span>
                        </div>
                      </div>

                      {m.status !== 'locked' && m.waypoint && (
                        <button
                          type="button"
                          onClick={() => {
                            if (m.id === hud.storyMission.id && onTrackStoryMission) {
                              onTrackStoryMission();
                            } else {
                              onSetWaypoint?.(m.waypoint!);
                            }
                            onResume();
                          }}
                          className="flex items-center gap-1.5 border border-white/20 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-stone-100 hover:border-[#d4af37] hover:text-[#f1dc8f] transition-colors"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          <span>Track</span>
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-stone-300">{m.descBn}</p>
                  </div>
                ))}
              </div>

              {/* Quick Access Row (Smartphone, Garage, Gang, Bag, Activities, Photo Mode) */}
              <div className="border-t border-white/10 pt-4">
                <div className="mb-2.5 text-[11px] text-stone-400">
                  Quick Access · {hud.weatherInfo.labelEn} · {hud.weatherInfo.tempC}°C · {gameClock}
                </div>
                <div className="flex flex-wrap gap-2">
                  {onOpenPhone && (
                    <button
                      type="button"
                      onClick={onOpenPhone}
                      className="border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-stone-200 hover:border-[#d4af37]/70 hover:text-white transition-colors"
                    >
                      Smartphone
                    </button>
                  )}
                  {onOpenGarage && (
                    <button
                      type="button"
                      onClick={onOpenGarage}
                      className="border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-stone-200 hover:border-[#d4af37]/70 hover:text-white transition-colors"
                    >
                      Garage
                    </button>
                  )}
                  {onOpenGang && (
                    <button
                      type="button"
                      onClick={onOpenGang}
                      className="border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-stone-200 hover:border-[#d4af37]/70 hover:text-white transition-colors"
                    >
                      Gang
                    </button>
                  )}
                  {onOpenBag && (
                    <button
                      type="button"
                      onClick={onOpenBag}
                      className="border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-stone-200 hover:border-[#d4af37]/70 hover:text-white transition-colors"
                    >
                      Inventory &amp; Wardrobe
                    </button>
                  )}
                  {onOpenActivities && (
                    <button
                      type="button"
                      onClick={onOpenActivities}
                      className="border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-stone-200 hover:border-[#d4af37]/70 hover:text-white transition-colors"
                    >
                      Activities
                    </button>
                  )}
                  {onOpenPhoto && (
                    <button
                      type="button"
                      onClick={onOpenPhoto}
                      className="flex items-center gap-1.5 border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-stone-200 hover:border-[#d4af37]/70 hover:text-white transition-colors"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Photo Mode</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== SETTINGS ==================== */}
          {activeTab === 'settings' && (
            <div className="space-y-5">
              <div className="border-b border-white/10 pb-3">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.04em] text-white leading-none">
                  Settings
                </h2>
                <div className="mt-3 flex flex-wrap gap-1 border border-white/10 bg-[#0a0f16] p-1 w-fit">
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
                      className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        settingsSection === id
                          ? 'bg-white/12 text-white'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* GRAPHICS */}
              {settingsSection === 'graphics' && (
                <div className="space-y-5 border border-white/10 bg-[#0d121a]/88 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-white">Graphics Quality</div>
                      <div className="text-[11px] text-stone-400">
                        Balance visual fidelity and frame rate for your device.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={applyAutoProfile}
                      className="border border-white/20 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-stone-200 hover:border-[#d4af37]"
                    >
                      Auto Detect
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQuality(q)}
                        className={`border px-2 py-2.5 text-center transition-colors ${
                          graphics.quality === q
                            ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f1dc8f]'
                            : 'border-white/12 bg-black/25 text-stone-300 hover:border-white/30'
                        }`}
                      >
                        <div className="text-xs font-semibold capitalize">{q}</div>
                        <div className="mt-0.5 text-[10px] leading-tight opacity-75">
                          {GRAPHICS_PRESET_SUMMARIES[q]}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-4">
                    <div>
                      <div className="text-xs font-medium text-stone-200">Dynamic Shadows</div>
                      <div className="text-[11px] text-stone-500">Real-time sunlight &amp; building shadows</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUpdateGraphics({ ...graphics, shadows: !graphics.shadows })}
                      className={`border px-3.5 py-1.5 text-[11px] font-semibold ${
                        graphics.shadows
                          ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f1dc8f]'
                          : 'border-white/15 text-stone-400'
                      }`}
                    >
                      {graphics.shadows ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 border-t border-white/10 pt-4">
                    <label className="space-y-2">
                      <div className="flex justify-between text-xs text-stone-300 tabular-nums">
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

                    <label className="space-y-2">
                      <div className="flex justify-between text-xs text-stone-300 tabular-nums">
                        <span>View Distance</span>
                        <span>{graphics.viewDistance}m</span>
                      </div>
                      <input
                        type="range"
                        min="110"
                        max="320"
                        step="10"
                        value={graphics.viewDistance}
                        onChange={(e) =>
                          onUpdateGraphics({ ...graphics, viewDistance: Number(e.target.value) })
                        }
                        className="sv-slider w-full"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* AUDIO */}
              {settingsSection === 'audio' && (
                <div className="space-y-5 border border-white/10 bg-[#0d121a]/88 p-5">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                      {muted ? (
                        <VolumeX className="h-4 w-4 text-rose-300" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-[#d4af37]" />
                      )}
                      <div>
                        <div className="text-sm font-semibold text-white">Master Audio</div>
                        <div className="text-[11px] text-stone-400">Mute or unmute all game audio</div>
                      </div>
                    </div>
                    {onToggleMute && (
                      <button
                        type="button"
                        onClick={onToggleMute}
                        className={`border px-3.5 py-1.5 text-[11px] font-semibold ${
                          !muted
                            ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f1dc8f]'
                            : 'border-white/15 text-stone-400'
                        }`}
                      >
                        {muted ? 'Muted' : 'Active'}
                      </button>
                    )}
                  </div>

                  <label className="block space-y-2">
                    <div className="flex justify-between text-xs text-stone-200 tabular-nums">
                      <span>Sound Effects Volume</span>
                      <span>{Math.round(uiSettings.soundVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={uiSettings.soundVolume}
                      onChange={(e) =>
                        onUpdateUiSettings({ ...uiSettings, soundVolume: Number(e.target.value) })
                      }
                      className="sv-slider w-full"
                    />
                  </label>

                  <label className="block space-y-2">
                    <div className="flex justify-between text-xs text-stone-200 tabular-nums">
                      <span>Music &amp; Ambience Volume</span>
                      <span>{Math.round(uiSettings.musicVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={uiSettings.musicVolume}
                      onChange={(e) =>
                        onUpdateUiSettings({ ...uiSettings, musicVolume: Number(e.target.value) })
                      }
                      className="sv-slider w-full"
                    />
                  </label>
                </div>
              )}

              {/* CONTROLS */}
              {settingsSection === 'controls' && (
                <div className="space-y-5 border border-white/10 bg-[#0d121a]/88 p-5">
                  <label className="block space-y-2">
                    <div className="flex justify-between text-xs text-stone-200 tabular-nums">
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

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
                    <div>
                      <div className="text-xs font-medium text-stone-200">Touch Controls</div>
                      <div className="text-[11px] text-stone-500">Show on-screen mobile buttons</div>
                    </div>
                    <div className="flex border border-white/15 bg-black/30">
                      {(['auto', 'always', 'off'] as GraphicsSettings['mobileControlsMode'][]).map(
                        (mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              onUpdateGraphics({ ...graphics, mobileControlsMode: mode })
                            }
                            className={`px-3 py-1.5 text-[11px] font-medium capitalize ${
                              graphics.mobileControlsMode === mode
                                ? 'bg-white/15 text-white'
                                : 'text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            {mode}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
                    <div>
                      <div className="text-xs font-medium text-stone-200">Control Size</div>
                      <div className="text-[11px] text-stone-500">Adjust mobile button layout scale</div>
                    </div>
                    <div className="flex border border-white/15 bg-black/30">
                      {(['standard', 'compact'] as ControlLayoutMode[]).map((layout) => (
                        <button
                          key={layout}
                          type="button"
                          onClick={() => onUpdateUiSettings({ ...uiSettings, controlLayout: layout })}
                          className={`px-3.5 py-1.5 text-[11px] font-medium capitalize ${
                            uiSettings.controlLayout === layout
                              ? 'bg-white/15 text-white'
                              : 'text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          {layout}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block space-y-2 border-t border-white/10 pt-4">
                    <div className="flex justify-between text-xs text-stone-200 tabular-nums">
                      <span>Control Opacity</span>
                      <span>{Math.round(uiSettings.controlOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.4"
                      max="1.0"
                      step="0.05"
                      value={uiSettings.controlOpacity}
                      onChange={(e) =>
                        onUpdateUiSettings({
                          ...uiSettings,
                          controlOpacity: Number(e.target.value),
                        })
                      }
                      className="sv-slider w-full"
                    />
                  </label>

                  {onToggleRotate && (
                    <div className="flex items-center justify-between border-t border-white/10 pt-4">
                      <div>
                        <div className="text-xs font-medium text-stone-200">Screen Orientation</div>
                        <div className="text-[11px] text-stone-500">Toggle rotated mobile landscape</div>
                      </div>
                      <button
                        type="button"
                        onClick={onToggleRotate}
                        className="flex items-center gap-1.5 border border-white/20 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-stone-200 hover:border-[#d4af37]"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                        <span>{isRotatedLandscape ? 'Portrait' : 'Landscape'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* DISPLAY */}
              {settingsSection === 'display' && (
                <div className="space-y-5 border border-white/10 bg-[#0d121a]/88 p-5">
                  <label className="block space-y-2">
                    <div className="flex justify-between text-xs text-stone-200 tabular-nums">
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

                  <div className="border-t border-white/10 pt-4">
                    <div className="mb-2 text-xs font-medium text-stone-200">Time of Day</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['auto', 'morning', 'afternoon', 'evening', 'night'] as TimeOfDayPreset[]).map(
                        (p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => onSetTimePreset(p)}
                            className="border border-white/15 bg-black/30 px-3 py-1.5 text-[11px] font-medium capitalize text-stone-200 hover:border-[#d4af37]"
                          >
                            {p}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  <div className="border-t border-white/10 pt-4">
                    <div className="mb-2 text-xs font-medium text-stone-200">Weather</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {WEATHER_ORDER.map((wId) => {
                        const preset = WEATHER_PRESETS[wId];
                        const Icon =
                          wId === 'cloudy'
                            ? Cloud
                            : wId === 'rain' || wId === 'heavy_rain'
                              ? CloudRain
                              : wId === 'fog'
                                ? CloudFog
                                : wId === 'storm'
                                  ? CloudLightning
                                  : Sun;
                        const active = weather === wId;
                        return (
                          <button
                            key={wId}
                            type="button"
                            onClick={() => onSetWeather(wId)}
                            className={`flex items-center gap-2 border px-3 py-2 text-[11px] font-medium transition-colors ${
                              active
                                ? 'border-[#d4af37] bg-[#d4af37]/15 text-[#f1dc8f]'
                                : 'border-white/12 bg-black/25 text-stone-300 hover:border-white/30'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{preset.shortEn}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== RETURN TO MAIN MENU / RESTART ==================== */}
          {activeTab === 'quit' && (
            <div className="max-w-lg border border-white/12 bg-[#0d121a]/92 p-6 sm:p-8 space-y-5">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.04em] text-white leading-none">
                  Return to Main Menu
                </h2>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-stone-300">
                  Any unsaved progress since your last save will be lost. Consider creating a save
                  before leaving the city.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onMainMenu}
                  className="bg-[#d4af37] px-5 py-2.5 text-xs font-bold tracking-[0.04em] text-[#090d14] hover:bg-[#e1bf50]"
                >
                  Main Menu
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('save')}
                  className="border border-white/20 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-stone-200 hover:border-white/40"
                >
                  Save First
                </button>
                <button
                  type="button"
                  onClick={onResetWorld}
                  className="flex items-center gap-1.5 border border-rose-500/40 bg-rose-950/35 px-4 py-2.5 text-xs font-medium text-rose-200 hover:border-rose-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restart Session</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
