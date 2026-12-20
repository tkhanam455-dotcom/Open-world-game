import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Backpack,
  Camera,
  Car,
  Compass,
  Map as MapIcon,
  Pause,
  RefreshCw,
  Shield,
  Smartphone,
  Star,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ActivityHudOverlay } from './components/ActivityHudOverlay';
import { CircularMinimap } from './components/CircularMinimap';
import { CityMapModal } from './components/CityMapModal';
import { DeathScreenOverlay } from './components/DeathScreenOverlay';
import { FlightControlsOverlay } from './components/FlightControlsOverlay';
import { GangModal } from './components/GangModal';
import { InventoryWardrobeModal } from './components/InventoryWardrobeModal';
import { MainMenuOverlay } from './components/MainMenuOverlay';
import { MobileControls } from './components/MobileControls';
import {
  getWeatherIconAccent,
  getWeatherIconComponent,
} from './components/MobilePhoneWeather';
import { SmartphoneOverlay } from './components/SmartphoneOverlay';
import { PauseSettingsModal } from './components/PauseSettingsModal';
import { PhotoModeOverlay } from './components/PhotoModeOverlay';
import { ShopAndDialogueOverlay } from './components/ShopAndDialogueOverlay';
import { StoryMissionOverlay } from './components/StoryMissionOverlay';
import { MissingBusOverlay } from './components/MissingBusOverlay';
import { LastSignalOverlay } from './components/LastSignalOverlay';
import { MoneyHistoryModal } from './components/MoneyHistoryModal';
import { PersonalGarageModal } from './components/PersonalGarageModal';
import { StreetFoodVendorOverlay } from './components/StreetFoodVendorOverlay';
import { VehicleGarageModal } from './components/VehicleGarageModal';
import { WeaponShopModal } from './components/WeaponShopModal';
import { PHOTO_FILTERS } from './game/activities/activityCatalog';
import { CITY_GANGS_DEFAULT, DEFAULT_PLAYER_GANG, WEAPON_MAP } from './game/crimeData';
import { DhakaSimulatorEngine } from './game/DhakaSimulatorEngine';
import { createInitialGangSystemHud } from './game/gangSystem';
import { INITIAL_STORY_MISSION_HUD } from './game/storyMission';
import { INITIAL_MISSING_BUS_HUD } from './game/missingBusMission';
import { INITIAL_LAST_SIGNAL_HUD } from './game/lastSignalMission';
import { formatCash, INITIAL_MONEY_HUD } from './game/moneySystem';
import {
  ChatMessage,
  ChatThread,
  formatMessageTimestamp,
  generateContextualNpcReply,
  loadChatThreads,
  loadPhoneSettings,
  PhoneSettingsState,
  saveChatThreads,
  savePhoneSettings,
} from './game/phoneData';
import { readAllSaveSlots, SaveSlotRecord } from './game/saveSlots';
import { GameUiSettings, loadUiSettings, saveUiSettings } from './game/uiSettings';
import { INITIAL_WEATHER_HUD } from './game/weatherSystem';
import { detectHardwareGraphicsProfile } from './game/graphicsProfile';
import {
  GameScreen,
  GraphicsSettings,
  HudSnapshot,
  LandmarkMarker,
  MapBuildingFootprint,
  MoneyHudState,
  PhotoFilterId,
  ShopItem,
  SpawnAreaId,
  StarterRideOption,
  StreetFoodItemId,
  TimeOfDayPreset,
  VehicleCustomization,
  VehicleVariantName,
  WardrobeSlot,
  WaypointTarget,
  WeaponId,
  WeatherType,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  x: 10,
  z: 14,
  yaw: 0,
  camYaw: 0.25,
  zoneNameBn: 'সদর মোড় · বাজার',
  zoneNameEn: 'City Center · Bangladesh',
  timeOfDayNormalized: 0.32,
  timeLabelBn: 'সকাল',
  timeLabelEn: 'Morning',
  weather: 'clear',
  weatherInfo: INITIAL_WEATHER_HUD,
  taka: 250,
  energy: 95,
  hunger: 88,
  xp: 0,
  level: 1,
  xpToNext: 150,
  isSitting: false,
  isSprinting: false,
  drivingVehicle: null,
  nearbyVehicle: null,
  nearbyInteractable: null,
  activeDialogue: null,
  activeShop: null,
  discoveredLandmarks: [],
  discoveredZones: [],
  collectiblesFound: [],
  completedActivities: [],
  achievementIds: [],
  inventory: [],
  wardrobe: {
    outfit: 'street_green',
    hat: 'none',
    eyewear: 'none',
    backpack: 'none',
  },
  fishCollection: [],
  photosCount: 0,
  activeActivity: null,
  photoModeActive: false,
  waypoint: null,
  toastMessage: null,
  health: 100,
  maxHealth: 100,
  armor: 0,
  maxArmor: 75,
  isBlocking: false,
  wanted: {
    stars: 0,
    heat: 0,
    tier: 'clear',
    tierLabelBn: 'স্বাভাবিক',
    evading: false,
    evadeProgress: 0,
    reasonBn: null,
    warningsGiven: 0,
    arrestProgress: 0,
    complyProgress: 0,
    activeCars: 0,
    activeOfficers: 0,
    activeRoadblocks: 0,
    blips: [],
  },
  equippedWeaponId: 'fists',
  ownedWeaponIds: ['fists'],
  weaponAmmo: { foam_blaster: 0, pataka_launcher: 0 },
  targetNpc: null,
  playerGang: { ...DEFAULT_PLAYER_GANG, members: [] },
  cityGangs: CITY_GANGS_DEFAULT,
  gangSystem: createInitialGangSystemHud(),
  deathScreen: {
    active: false,
    phase: 'fade',
    fadeOpacity: 0,
  },
  arrestNotice: null,
  nearbyRecruitNpc: null,
  weaponShopOpen: false,
  streetFood: null,
  storyMission: INITIAL_STORY_MISSION_HUD,
  missingBus: INITIAL_MISSING_BUS_HUD,
  lastSignal: INITIAL_LAST_SIGNAL_HUD,
  interior: null,
  money: INITIAL_MONEY_HUD,
  personalGarage: {
    open: false,
    bays: [
      { index: 0, label: 'BAY 1', vehicle: null, isOutOnRoad: false },
      { index: 1, label: 'BAY 2', vehicle: null, isOutOnRoad: false },
    ],
    activeVehicleVariant: null,
    storedCount: 0,
  },
  wardrobeOpenTrigger: 0,
  flight: null,
};

const FistBadgeIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M7.5 4C6.4 4 5.5 4.9 5.5 6v4.2c-.6.4-1 1.1-1 1.8v2.5c0 2.9 2.2 5.2 5 5.5v1.5h6v-1.8c2-.8 3.5-2.8 3.5-5.2V9.8c0-1-.8-1.8-1.8-1.8-.3 0-.6.1-.9.2V6.8c0-1-.8-1.8-1.8-1.8-.4 0-.8.1-1.1.3C13.1 4.5 12.3 4 11.4 4c-.5 0-1 .2-1.4.5C9.6 4.2 9.1 4 8.5 4H7.5zm1.2 2c.4 0 .8.3.8.8v3.4h1.3V6.5c0-.4.3-.8.8-.8s.8.3.8.8v3.7h1.3V7c0-.4.3-.8.8-.8s.8.3.8.8v3.5h1.2V9.8c0-.4.3-.8.8-.8s.7.3.7.8v4.7c0 2.1-1.7 3.8-3.8 3.8H10c-2 0-3.5-1.5-3.5-3.5v-2.4c0-.4.3-.7.8-.7h3.2c.6 0 1-.4 1-1s-.4-1-1-1H7.9V6.8c0-.5.3-.8.8-.8z" />
  </svg>
);

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DhakaSimulatorEngine | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDistRef = useRef<number | null>(null);

  const [screen, setScreen] = useState<GameScreen>('title');
  const [engineReady, setEngineReady] = useState(false);
  const [bgReady, setBgReady] = useState(false);
  const [splashProgress, setSplashProgress] = useState(14);
  const [splashFading, setSplashFading] = useState(false);
  const [splashGone, setSplashGone] = useState(false);
  const [exitedSession, setExitedSession] = useState(false);
  const mountTimeRef = useRef<number>(Date.now());
  const handleMenuBackgroundReady = useCallback(() => setBgReady(true), []);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [hasSave, setHasSave] = useState(false);
  const [landmarks, setLandmarks] = useState<LandmarkMarker[]>([]);
  const [buildingFootprints, setBuildingFootprints] = useState<MapBuildingFootprint[]>([]);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [sidewaysMode, setSidewaysMode] = useState(false);
  const [viewportSize, setViewportSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [controlsHelpOpen, setControlsHelpOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [activityMenuOpen, setActivityMenuOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [gangOpen, setGangOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [moneyHistoryOpen, setMoneyHistoryOpen] = useState(false);
  const [visibleCashNotif, setVisibleCashNotif] = useState<MoneyHudState['notification']>(null);
  const [chatThreads, setChatThreads] = useState<Record<string, ChatThread>>(() =>
    loadChatThreads(),
  );
  const [typingContactId, setTypingContactId] = useState<string | null>(null);
  const [initialChatContactId, setInitialChatContactId] = useState<string | null>(null);
  const [replyBanner, setReplyBanner] = useState<{ contactId: string; textBn: string } | null>(null);
  const [phoneSettings, setPhoneSettings] = useState<PhoneSettingsState>(() =>
    loadPhoneSettings(),
  );
  const [uiSettings, setUiSettings] = useState<GameUiSettings>(() => loadUiSettings());
  const [saveSlots, setSaveSlots] = useState<SaveSlotRecord[]>(() => readAllSaveSlots());
  const replyTimeoutRef = useRef<number | null>(null);
  const bannerTimeoutRef = useRef<number | null>(null);
  const lastWardrobeTriggerRef = useRef<number>(0);
  useEffect(() => {
    if (hud.wardrobeOpenTrigger > lastWardrobeTriggerRef.current) {
      lastWardrobeTriggerRef.current = hud.wardrobeOpenTrigger;
      setWardrobeOpen(true);
    }
  }, [hud.wardrobeOpenTrigger]);
  const hudRef = useRef<HudSnapshot>(hud);
  hudRef.current = hud;
  const phoneOpenRef = useRef<boolean>(phoneOpen);
  phoneOpenRef.current = phoneOpen;
  const phoneSettingsRef = useRef<PhoneSettingsState>(phoneSettings);
  phoneSettingsRef.current = phoneSettings;
  const [spawnArea, setSpawnArea] = useState<SpawnAreaId>('city_center');
  const [starterRide, setStarterRide] = useState<StarterRideOption>('foot');
  const [starterCustomization, setStarterCustomization] = useState<VehicleCustomization | undefined>(undefined);
  const [startTimePreset, setStartTimePreset] = useState<TimeOfDayPreset>('morning');
  const [startWeather, setStartWeather] = useState<WeatherType>('clear');
  const [graphics, setGraphics] = useState<GraphicsSettings>(() => detectHardwareGraphicsProfile().settings);

  const unreadPhoneMessages = phoneSettings.notificationsEnabled
    ? Object.values(chatThreads).reduce((sum, t) => sum + (t.unreadCount || 0), 0)
    : 0;

  // Persist chat threads to localStorage
  useEffect(() => {
    saveChatThreads(chatThreads);
  }, [chatThreads]);

  // Clean up any pending simulated reply timers on unmount
  useEffect(() => {
    return () => {
      if (replyTimeoutRef.current !== null) window.clearTimeout(replyTimeoutRef.current);
      if (bannerTimeoutRef.current !== null) window.clearTimeout(bannerTimeoutRef.current);
    };
  }, []);

  // Show brief cash notification whenever a new transaction arrives
  const cashNotif = hud.money.notification;
  const cashNotifId = cashNotif?.id ?? null;
  useEffect(() => {
    if (!cashNotif || cashNotifId === null) {
      setVisibleCashNotif(null);
      return;
    }
    setVisibleCashNotif(cashNotif);
    const timer = window.setTimeout(() => {
      setVisibleCashNotif((cur) => (cur?.id === cashNotifId ? null : cur));
    }, 2600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cashNotifId]);

  // Sync phone open state to engine (3D phone in hand + browse pose + slow world)
  useEffect(() => {
    const active = screen === 'playing' && phoneOpen && !hud.deathScreen.active;
    engineRef.current?.setPhoneOpen(active);
  }, [screen, phoneOpen, hud.deathScreen.active]);

  // Sync audio volumes, camera sensitivity & auto-save preference to engine
  useEffect(() => {
    if (!engineReady) return;
    engineRef.current?.setAudioVolumes(uiSettings.soundVolume, uiSettings.musicVolume);
    engineRef.current?.setCameraSensitivity(uiSettings.cameraSensitivity);
    engineRef.current?.setAutoSaveEnabled(uiSettings.autoSaveEnabled);
  }, [
    engineReady,
    uiSettings.soundVolume,
    uiSettings.musicVolume,
    uiSettings.cameraSensitivity,
    uiSettings.autoSaveEnabled,
  ]);

  const handleMarkThreadRead = React.useCallback((contactId: string) => {
    setChatThreads((prev) => {
      const existing = prev[contactId];
      if (!existing || existing.unreadCount === 0) return prev;
      return {
        ...prev,
        [contactId]: {
          ...existing,
          unreadCount: 0,
          messages: existing.messages.map((m) => (m.read ? m : { ...m, read: true })),
        },
      };
    });
  }, []);

  const handleMarkAllThreadsRead = React.useCallback(() => {
    setChatThreads((prev) => {
      const next: Record<string, ChatThread> = {};
      for (const [cid, thread] of Object.entries(prev)) {
        next[cid] = {
          ...thread,
          unreadCount: 0,
          messages: thread.messages.map((m) => (m.read ? m : { ...m, read: true })),
        };
      }
      return next;
    });
  }, []);

  const handleClearInitialChatContact = React.useCallback(() => {
    setInitialChatContactId(null);
  }, []);

  const handleDismissReplyBanner = React.useCallback(() => {
    setReplyBanner(null);
  }, []);

  const handleOpenChatWithContact = React.useCallback((contactId: string) => {
    setInitialChatContactId(contactId);
    setPhoneOpen(true);
  }, []);

  const handleSendMessage = React.useCallback((contactId: string, textBn: string) => {
    const trimmed = textBn.trim();
    if (!trimmed) return;
    const now = Date.now();
    const outMsg: ChatMessage = {
      id: `out_${now}_${Math.random().toString(36).slice(2, 6)}`,
      sender: 'kairo',
      textBn: trimmed,
      timestamp: now,
      timeText: formatMessageTimestamp(new Date(now)),
      read: false,
    };

    setChatThreads((prev) => {
      const existing = prev[contactId] ?? {
        contactId,
        messages: [],
        unreadCount: 0,
        lastUpdated: now,
      };
      return {
        ...prev,
        [contactId]: {
          ...existing,
          messages: [...existing.messages, outMsg].slice(-60),
          unreadCount: 0,
          lastUpdated: now,
        },
      };
    });

    setTypingContactId(contactId);
    if (replyTimeoutRef.current !== null) window.clearTimeout(replyTimeoutRef.current);

    const delayMs = 680 + Math.floor(Math.random() * 280);
    replyTimeoutRef.current = window.setTimeout(() => {
      replyTimeoutRef.current = null;
      const curHud = hudRef.current;
      const isNight =
        curHud.timeOfDayNormalized >= 0.78 || curHud.timeOfDayNormalized < 0.22;
      const reply = generateContextualNpcReply(contactId, trimmed, {
        zoneNameBn: curHud.zoneNameBn,
        weather: curHud.weatherInfo.current,
        timeLabelBn: curHud.timeLabelBn,
        taka: curHud.taka,
        level: curHud.level,
        isNight,
      });

      const replyTime = Date.now();
      const inMsg: ChatMessage = {
        id: `in_${replyTime}_${Math.random().toString(36).slice(2, 6)}`,
        sender: 'npc',
        textBn: reply.textBn,
        timestamp: replyTime,
        timeText: formatMessageTimestamp(new Date(replyTime)),
        read: false,
        waypoint: reply.waypoint,
        openApp: reply.openApp,
      };

      setTypingContactId((cur) => (cur === contactId ? null : cur));
      setChatThreads((prev) => {
        const existing = prev[contactId] ?? {
          contactId,
          messages: [],
          unreadCount: 0,
          lastUpdated: replyTime,
        };
        return {
          ...prev,
          [contactId]: {
            ...existing,
            messages: [
              ...existing.messages.map((m) =>
                m.sender === 'kairo' ? { ...m, read: true } : m,
              ),
              inMsg,
            ].slice(-60),
            unreadCount: existing.unreadCount + 1,
            lastUpdated: replyTime,
          },
        };
      });

      const ps = phoneSettingsRef.current;
      if (phoneOpenRef.current && ps.notificationsEnabled) {
        if (ps.soundEnabled) {
          engineRef.current?.playPhoneSound('notification');
        }
        setReplyBanner({ contactId, textBn: reply.textBn });
        if (bannerTimeoutRef.current !== null) window.clearTimeout(bannerTimeoutRef.current);
        bannerTimeoutRef.current = window.setTimeout(() => {
          bannerTimeoutRef.current = null;
          setReplyBanner(null);
        }, 3600);
      }
    }, delayMs);
  }, []);

  useEffect(() => {
    const updateViewport = () => {
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  useEffect(() => {
    const coarse =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860);
    setIsTouchDevice(coarse);
    if (coarse) {
      setSidewaysMode(true);
    }

    const mount = canvasMountRef.current;
    if (!mount) return;

    let cancelled = false;
    let engine: DhakaSimulatorEngine | null = null;

    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      engine = new DhakaSimulatorEngine(mount, (snapshot) => {
        setHud(snapshot);
      });
      engineRef.current = engine;
      engine.setExternalRenderPaused(true);
      setLandmarks(engine.getLandmarks());
      setBuildingFootprints(engine.getBuildingFootprints());
      const slots = engine.getSaveSlots();
      setSaveSlots(slots);
      setHasSave(slots.length > 0 || engine.hasSavedGame());
      setGraphics(engine.getGraphicsSettings());
      setEngineReady(true);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Safety fallback so loading screen always transitions even if backdrop image is delayed
  useEffect(() => {
    if (bgReady) return;
    const fallback = window.setTimeout(() => setBgReady(true), 2400);
    return () => window.clearTimeout(fallback);
  }, [bgReady]);

  // Smooth cinematic startup progress and fade transition into the main menu
  useEffect(() => {
    if (splashGone) return;
    if (!engineReady || !bgReady) {
      const interval = window.setInterval(() => {
        setSplashProgress((prev) => {
          const cap = engineReady ? 90 : 76;
          if (prev >= cap) return prev;
          const step = Math.max(1.2, (cap - prev) * 0.16);
          return Math.min(cap, prev + step);
        });
      }, 75);
      return () => window.clearInterval(interval);
    }

    const elapsed = Date.now() - mountTimeRef.current;
    const holdMs = Math.max(0, 950 - elapsed);
    let fadeTimer: number | null = null;
    let doneTimer: number | null = null;

    setSplashProgress(94);
    fadeTimer = window.setTimeout(() => {
      setSplashProgress(100);
      doneTimer = window.setTimeout(() => {
        setSplashFading(true);
        doneTimer = window.setTimeout(() => {
          setSplashGone(true);
        }, 520);
      }, 180);
    }, holdMs);

    return () => {
      if (fadeTimer !== null) window.clearTimeout(fadeTimer);
      if (doneTimer !== null) window.clearTimeout(doneTimer);
    };
  }, [engineReady, bgReady, splashGone]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (garageOpen) {
        if (e.code === 'Escape') {
          setGarageOpen(false);
        }
        return;
      }

      if (screen === 'title' && controlsHelpOpen && e.code === 'Escape') {
        setControlsHelpOpen(false);
        return;
      }

      if (e.code === 'Escape') {
        if (moneyHistoryOpen) {
          setMoneyHistoryOpen(false);
          return;
        }
        if (phoneOpen) {
          setPhoneOpen(false);
          return;
        }
        if (albumOpen) {
          setAlbumOpen(false);
          return;
        }
        if (gangOpen) {
          setGangOpen(false);
          return;
        }
        if (hud.weaponShopOpen) {
          engine.closeWeaponShop();
          return;
        }
        if (hud.personalGarage.open) {
          engine.closePersonalGarage();
          return;
        }
        if (wardrobeOpen) {
          setWardrobeOpen(false);
          return;
        }
        if (activityMenuOpen) {
          setActivityMenuOpen(false);
          return;
        }
        if (hud.photoModeActive) {
          engine.togglePhotoMode(false);
          return;
        }
        if (mapOpen) {
          setMapOpen(false);
          return;
        }
        if (hud.streetFood?.open) {
          engine.closeStreetFoodVendor();
          return;
        }
        if (hud.activeShop) {
          engine.closeShop();
          return;
        }
        if (screen === 'playing') {
          engine.setScreen('paused');
          setScreen('paused');
        } else if (screen === 'paused') {
          engine.setScreen('playing');
          setScreen('playing');
        }
      } else if (
        e.code === 'KeyM' &&
        screen === 'playing' &&
        !hud.streetFood?.open &&
        !hud.storyMission.inputLocked &&
        !hud.missingBus.inputLocked &&
        !hud.lastSignal.inputLocked
      ) {
        setMapOpen((prev) => !prev);
      } else if (
        e.code === 'KeyG' &&
        screen === 'playing' &&
        !hud.flight?.active &&
        !hud.deathScreen.active &&
        !mapOpen &&
        !hud.activeShop &&
        !hud.streetFood?.open &&
        !hud.weaponShopOpen &&
        !hud.storyMission.inputLocked &&
        !hud.missingBus.inputLocked &&
        !hud.lastSignal.inputLocked
      ) {
        setGangOpen((prev) => !prev);
      } else if (
        e.code === 'KeyP' &&
        screen === 'playing' &&
        !mapOpen &&
        !hud.activeShop &&
        !hud.streetFood?.open &&
        !hud.weaponShopOpen &&
        !gangOpen &&
        !activityMenuOpen &&
        !wardrobeOpen &&
        !hud.storyMission.inputLocked &&
        !hud.missingBus.inputLocked &&
        !hud.lastSignal.inputLocked
      ) {
        engine.togglePhotoMode();
      } else if (
        e.code === 'KeyU' &&
        screen === 'playing' &&
        !hud.deathScreen.active &&
        !mapOpen &&
        !gangOpen &&
        !hud.activeShop &&
        !hud.streetFood?.open &&
        !hud.weaponShopOpen &&
        !hud.storyMission.inputLocked &&
        !hud.missingBus.inputLocked &&
        !hud.lastSignal.inputLocked
      ) {
        setPhoneOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    mapOpen,
    garageOpen,
    gangOpen,
    phoneOpen,
    moneyHistoryOpen,
    activityMenuOpen,
    wardrobeOpen,
    albumOpen,
    controlsHelpOpen,
    hud.activeShop,
    hud.streetFood?.open,
    hud.weaponShopOpen,
    hud.personalGarage.open,
    hud.deathScreen.active,
    hud.photoModeActive,
    hud.storyMission.inputLocked,
    hud.missingBus.inputLocked,
    hud.lastSignal.inputLocked,
    hud.flight?.active,
  ]);

  const isPortraitViewport = viewportSize.h > viewportSize.w;
  const isRotatedLandscape = sidewaysMode && isPortraitViewport;

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      engineRef.current?.syncViewport();
    });
    return () => cancelAnimationFrame(id);
  }, [isRotatedLandscape, viewportSize.w, viewportSize.h]);

  useEffect(() => {
    engineRef.current?.setExternalRenderPaused(
      garageOpen || mapOpen || screen === 'title' || exitedSession,
    );
  }, [garageOpen, mapOpen, screen, exitedSession, engineReady]);

  const tryNativeLandscapeFullscreen = () => {
    if (!isTouchDevice) return;
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        void el.requestFullscreen().catch(() => {});
      }
      const orient = window.screen?.orientation as unknown as { lock?: (mode: string) => Promise<void> } | undefined;
      if (orient && typeof orient.lock === 'function') {
        void orient.lock('landscape').catch(() => {});
      }
    } catch {
      // Fallback handled automatically by isRotatedLandscape stage
    }
  };

  const handleStartNew = () => {
    const engine = engineRef.current;
    if (!engine) return;
    tryNativeLandscapeFullscreen();
    engine.startNewGame({
      spawnArea,
      timePreset: startTimePreset,
      weather: startWeather,
      starterRide,
      starterCustomization,
    });
    setControlsHelpOpen(false);
    setScreen('playing');
  };

  const handleLoadSaved = () => {
    const engine = engineRef.current;
    if (!engine) return;
    tryNativeLandscapeFullscreen();
    if (engine.loadGame()) {
      setControlsHelpOpen(false);
      setScreen('playing');
    }
  };

  const handleStartTimeChange = (preset: TimeOfDayPreset) => {
    setStartTimePreset(preset);
    engineRef.current?.setTimePreset(preset);
  };

  const handleStartWeatherChange = (w: WeatherType) => {
    setStartWeather(w);
    engineRef.current?.setWeather(w);
  };

  const handleToggleSidewaysMode = () => {
    if (isPortraitViewport) {
      setSidewaysMode((prev) => !prev);
    } else {
      tryNativeLandscapeFullscreen();
    }
  };

  const handleSave = () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.saveGame()) {
      setHasSave(true);
    }
  };

  const handleToggleMute = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !muted;
    engine.setMuted(next);
    setMuted(next);
  };

  const handleUpdateGraphics = (next: GraphicsSettings) => {
    setGraphics(next);
    engineRef.current?.applyGraphicsSettings(next);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (screen !== 'playing') return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      lastPinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    } else {
      lastPinchDistRef.current = null;
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = activePointersRef.current.get(e.pointerId);
    if (!prev) return;

    const rawDx = e.clientX - prev.x;
    const rawDy = e.clientY - prev.y;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastPinchDistRef.current !== null) {
        const delta = dist - lastPinchDistRef.current;
        engineRef.current?.adjustCameraZoom(-delta * 0.032);
      }
      lastPinchDistRef.current = dist;
      return;
    }

    const dx = isRotatedLandscape ? rawDy : rawDx;
    const dy = isRotatedLandscape ? -rawDx : rawDy;
    engineRef.current?.adjustCameraOrbit(dx, dy);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      lastPinchDistRef.current = null;
    }
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (screen !== 'playing') return;
    engineRef.current?.adjustCameraZoom(e.deltaY * 0.008);
  };

  const activePhotoFilterCss = hud.photoModeActive
    ? PHOTO_FILTERS.find((f) => f.id === (hud.activeActivity?.photography?.filter ?? 'natural'))
        ?.cssFilter ?? 'none'
    : 'none';

  const showMobileControls =
    screen === 'playing' &&
    !hud.flight?.active &&
    !hud.deathScreen.active &&
    !mapOpen &&
    !gangOpen &&
    !hud.weaponShopOpen &&
    !hud.personalGarage.open &&
    !hud.activeShop &&
    !hud.streetFood?.open &&
    !activityMenuOpen &&
    !wardrobeOpen &&
    !albumOpen &&
    !phoneOpen &&
    !moneyHistoryOpen &&
    !hud.photoModeActive &&
    !hud.storyMission.inputLocked &&
    !hud.missingBus.inputLocked &&
    !hud.lastSignal.inputLocked &&
    (graphics.mobileControlsMode === 'always' ||
      (graphics.mobileControlsMode === 'auto' && (isTouchDevice || isRotatedLandscape)));

  const WeatherIcon = getWeatherIconComponent(hud.weather);
  const weatherIconColor = getWeatherIconAccent(hud.weather);
  const activeWeaponSpec = WEAPON_MAP[hud.equippedWeaponId];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-stone-950">
      <div
        style={
          isRotatedLandscape
            ? {
                width: `${viewportSize.h}px`,
                height: `${viewportSize.w}px`,
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%) rotate(90deg)',
              }
            : undefined
        }
        className={isRotatedLandscape ? 'overflow-hidden bg-stone-950' : 'relative h-full w-full overflow-hidden bg-stone-950'}
      >
        <div
          ref={canvasMountRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          onWheel={handleCanvasWheel}
          style={activePhotoFilterCss !== 'none' ? { filter: activePhotoFilterCss } : undefined}
          className="h-full w-full touch-none"
        />

      {/* TITLE / MAIN MENU SCREEN */}
      {screen === 'title' && (
        <MainMenuOverlay
          hasSave={hasSave}
          saveSlots={saveSlots}
          graphics={graphics}
          uiSettings={uiSettings}
          muted={muted}
          isPortraitViewport={isPortraitViewport}
          isRotatedLandscape={isRotatedLandscape}
          spawnArea={spawnArea}
          starterRide={starterRide}
          startTimePreset={startTimePreset}
          startWeather={startWeather}
          exitedSession={exitedSession}
          onBackgroundReady={handleMenuBackgroundReady}
          onRefreshSaveSlots={() => {
            const slots = engineRef.current?.getSaveSlots() ?? readAllSaveSlots();
            setSaveSlots(slots);
            setHasSave(slots.length > 0 || (engineRef.current?.hasSavedGame() ?? false));
          }}
          onStartNew={handleStartNew}
          onContinue={handleLoadSaved}
          onLoadSave={(slotId) => {
            const engine = engineRef.current;
            if (!engine) return;
            tryNativeLandscapeFullscreen();
            if (engine.loadFromSlot(slotId)) {
              setControlsHelpOpen(false);
              setScreen('playing');
            }
          }}
          onDeleteSave={(slotId) => {
            if (!engineRef.current) return;
            const next = engineRef.current.deleteSaveSlot(slotId);
            setSaveSlots(next);
            setHasSave(next.length > 0);
          }}
          onChangeSpawnArea={setSpawnArea}
          onChangeStarterRide={(ride, custom) => {
            setStarterRide(ride);
            setStarterCustomization(custom);
          }}
          onChangeStartTime={handleStartTimeChange}
          onChangeStartWeather={handleStartWeatherChange}
          onOpenGarage={() => setGarageOpen(true)}
          onOpenControlsGuide={() => setControlsHelpOpen(true)}
          onUpdateGraphics={handleUpdateGraphics}
          onUpdateUiSettings={(next) => {
            setUiSettings(next);
            saveUiSettings(next);
          }}
          onToggleMute={handleToggleMute}
          onToggleRotate={handleToggleSidewaysMode}
          onExitSessionChange={setExitedSession}
        />
      )}

      {/* START MENU CONTROLS GUIDE OVERLAY */}
      {screen === 'title' && controlsHelpOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="animate-aaa-panel max-h-full w-full max-w-lg overflow-y-auto rounded-[2px] border border-white/16 bg-[#080c13]/95 p-4 sm:p-5 text-stone-100 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/streetverse_logo_transparent.png"
                  alt="STREETVERSE"
                  className="h-6 w-auto object-contain"
                />
                <h2 className="text-sm font-semibold tracking-wide text-stone-200">
                  খেলার নিয়ম ও কন্ট্রোল
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setControlsHelpOpen(false)}
                className="flex h-8 w-8 items-center justify-center text-stone-400 hover:bg-white/10 hover:text-white transition-colors"
                aria-label="Close controls guide"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs sm:text-sm text-stone-300 leading-relaxed">
              <p>
                <strong className="text-[#f1dc8f]">চলাফেরা:</strong> মোবাইলে বাম পাশের জয়স্টিক এবং পিসিতে <span className="font-mono text-white">WASD</span> বা Arrow Key ব্যবহার করুন। দৌড়াতে Sprint চাপুন।
              </p>
              <p>
                <strong className="text-[#f1dc8f]">গাড়ি ও বাইক চালানো:</strong> যেকোনো এলিয়ন, প্রিমিও, মিশুক, সিএনজি, বাস বা বাইকের পাশে গিয়ে গাড়ির বাটন বা <span className="font-mono text-white">F</span> চাপুন। চলন্ত গাড়িতে ড্রাইভার থাকলে লাথি বা ঘুষি মেরে গাড়ি নেওয়া যাবে!
              </p>
              <p>
                <strong className="text-[#f1dc8f]">কমব্যাট ও গিয়ার:</strong> অ্যাটাক করতে <span className="font-mono text-white">J</span>, ব্লক ধরে রাখতে <span className="font-mono text-white">B</span>, অস্ত্র বদলাতে <span className="font-mono text-white">X</span> বা <span className="font-mono text-white">Tab</span> চাপুন। দোকান বা বেঞ্চে <span className="font-mono text-white">E</span> ব্যবহার করুন।
              </p>
              <p>
                <strong className="text-[#f1dc8f]">গ্যাং ও পুলিশ:</strong> গ্যাং মেনু খুলতে <span className="font-mono text-white">G</span> এবং কাছের নাগরিককে দলে নিতে <span className="font-mono text-white">R</span> চাপুন। পুলিশ ধাওয়া করলে আড়ালে লুকিয়ে ওয়ান্টেড স্টার কমান।
              </p>
              <p>
                <strong className="text-[#f1dc8f]">ক্যামেরা জুম ও রোটেট:</strong> স্ক্রিনে ১ আঙুল টেনে ক্যামেরা ঘোরান এবং ২ আঙুল দিয়ে জুম ইন বা জুম আউট করুন।
              </p>
            </div>
            <div className="mt-4 flex justify-end border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => setControlsHelpOpen(false)}
                className="bg-[#d4af37] px-5 py-2 text-xs font-bold tracking-[0.08em] text-[#090d14] hover:bg-[#e1bf50] transition-colors"
              >
                বুঝেছি
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-GAME HUD */}
      {screen === 'playing' && (
        <>
          {!hud.photoModeActive &&
            !hud.storyMission.cinematicActive &&
            !hud.missingBus.cinematicActive &&
            !hud.lastSignal.cinematicActive && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-2.5 sm:p-4 gap-2">
              {/* Top-Left Corner: Minimal Circular Minimap (tap to open full map) */}
              <CircularMinimap
                playerX={hud.x}
                playerZ={hud.z}
                playerYaw={hud.yaw}
                landmarks={landmarks}
                buildingFootprints={buildingFootprints}
                discoveredIds={hud.discoveredLandmarks}
                waypoint={hud.waypoint}
                policeBlips={hud.wanted.blips}
                territories={hud.gangSystem.territories}
                gangBlips={hud.gangSystem.blips}
                storyMission={hud.storyMission}
                missingBus={hud.missingBus}
                lastSignal={hud.lastSignal}
                taxiTrip={hud.activeActivity?.category === 'taxi' ? hud.activeActivity.taxi ?? null : null}
                onOpenFullMap={() => setMapOpen(true)}
              />

              {/* Top-Center: intentionally clean during exploration */}
              <div className="flex flex-col items-center gap-1.5" />

              {/* Top-Right Corner: Cash Balance + Phone & Pause Controls (+ Wanted Stars & Cash Toast) */}
              <div className="flex flex-col items-end gap-1.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMoneyHistoryOpen(true)}
                    className="pointer-events-auto flex h-9 items-center gap-1 rounded-[2px] border border-white/20 bg-[#080c13]/72 px-2.5 text-xs font-semibold text-white shadow-lg hover:border-emerald-400/75 active:scale-95 transition-colors tabular-nums"
                    title="Cash balance & history"
                    aria-label="Open cash transaction history"
                  >
                    <span className="text-emerald-400">$</span>
                    <span>{hud.money.balance.toLocaleString('en-US')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (phoneSettings.soundEnabled) {
                        engineRef.current?.playPhoneSound('tap');
                      }
                      setPhoneOpen(true);
                    }}
                    className="pointer-events-auto relative flex h-9 w-9 items-center justify-center rounded-[2px] border border-white/20 bg-[#080c13]/70 text-stone-200 shadow-lg hover:border-[#d4af37]/80 hover:text-[#f1dc8f] active:scale-95 transition-colors"
                    title="Smartphone (U)"
                    aria-label="Open Smartphone"
                  >
                    <Smartphone className="h-4 w-4" />
                    {unreadPhoneMessages > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-[2px] bg-[#d4af37] px-1 text-[9px] font-bold text-[#090d14] tabular-nums">
                        {unreadPhoneMessages > 9 ? '9+' : unreadPhoneMessages}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current?.setScreen('paused');
                      setScreen('paused');
                    }}
                    className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-[2px] border border-white/20 bg-[#080c13]/70 text-stone-200 shadow-lg hover:border-[#d4af37]/80 hover:text-[#f1dc8f] active:scale-95 transition-colors"
                    title="Pause & Settings (Esc)"
                    aria-label="Pause and Settings"
                  >
                    <Pause className="h-4 w-4" />
                  </button>
                </div>

                {visibleCashNotif && (
                  <div
                    className={`pointer-events-none flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-[11px] font-semibold shadow-lg backdrop-blur-sm tabular-nums ${
                      visibleCashNotif.type === 'income'
                        ? 'border-emerald-400/50 bg-[#07150f]/88 text-emerald-300'
                        : 'border-rose-400/50 bg-[#18080c]/88 text-rose-300'
                    }`}
                  >
                    <span>
                      {visibleCashNotif.type === 'income' ? '+' : '-'}
                      {formatCash(visibleCashNotif.amount)}
                    </span>
                    <span className="max-w-[140px] truncate text-[10px] font-medium text-stone-200">
                      {visibleCashNotif.label}
                    </span>
                  </div>
                )}

                {hud.wanted.stars > 0 && (
                  <div className="flex items-center gap-0.5 rounded-full border border-white/20 bg-black/55 px-2 py-1 shadow-md">
                    {[1, 2, 3, 4, 5].map((starIdx) => (
                      <Star
                        key={starIdx}
                        className={`h-3 w-3 ${
                          starIdx <= hud.wanted.stars
                            ? hud.wanted.evading
                              ? 'text-sky-400 fill-sky-400'
                              : 'text-amber-300 fill-amber-300'
                            : 'text-white/20'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {hud.toastMessage && (
            <div className="pointer-events-none absolute top-14 left-1/2 z-30 max-w-[82vw] -translate-x-1/2 truncate rounded-[2px] bg-black/55 px-3 py-1 text-[11px] font-medium tracking-wide text-stone-100">
              {hud.toastMessage}
            </div>
          )}

          {/* Desktop Quick Action Bar (Combat + Block + Weapon Cycle + Recruit + Car Enter/Exit) */}
          {!showMobileControls &&
            !hud.flight?.active &&
            !hud.deathScreen.active &&
            !hud.activeShop &&
            !hud.streetFood?.open &&
            !hud.weaponShopOpen &&
            !gangOpen &&
            !mapOpen &&
            !hud.photoModeActive &&
            !hud.storyMission.inputLocked &&
            !hud.missingBus.inputLocked &&
            !hud.lastSignal.inputLocked && (
              <div className="pointer-events-auto absolute bottom-5 right-5 z-20 flex flex-wrap items-center justify-end gap-1.5">
                {hud.nearbyRecruitNpc && !hud.drivingVehicle && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.recruitNearbyNpc()}
                    className={`flex items-center gap-1.5 rounded-[2px] border px-2.5 py-2 text-[11px] font-semibold shadow-lg whitespace-nowrap transition-colors ${
                      hud.nearbyRecruitNpc.canRecruit
                        ? 'border-[#d4af37]/75 bg-[#080c13]/75 text-[#f1dc8f] hover:bg-[#d4af37]/20'
                        : 'border-white/15 bg-[#080c13]/65 text-stone-300'
                    }`}
                    title={hud.nearbyRecruitNpc.reasonBn ?? 'Recruit (R)'}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>
                      {hud.nearbyRecruitNpc.canRecruit
                        ? hud.nearbyRecruitNpc.recruitCost === 0
                          ? '[R] Recruit'
                          : `[R] Recruit ৳${hud.nearbyRecruitNpc.recruitCost}`
                        : 'Recruit'}
                    </span>
                  </button>
                )}

                {(hud.drivingVehicle || hud.nearbyVehicle) && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleEnterExitVehicle()}
                    className={`flex items-center gap-1.5 rounded-[2px] border px-3 py-2 text-[11px] font-semibold shadow-lg whitespace-nowrap transition-colors ${
                      hud.drivingVehicle
                        ? 'border-rose-400/70 bg-[#1a0b0f]/80 text-rose-100 hover:bg-rose-900/70'
                        : 'border-[#d4af37]/70 bg-[#080c13]/75 text-[#f1dc8f] hover:bg-[#d4af37]/20'
                    }`}
                    title="Enter / Exit Vehicle (F)"
                  >
                    <Car className="h-3.5 w-3.5" />
                    <span>{hud.drivingVehicle ? '[F] Exit' : '[F] Drive'}</span>
                  </button>
                )}

                {!hud.drivingVehicle && (
                  <>
                    <button
                      type="button"
                      onPointerDown={() => engineRef.current?.setBlocking(true)}
                      onPointerUp={() => engineRef.current?.setBlocking(false)}
                      onPointerLeave={() => engineRef.current?.setBlocking(false)}
                      className={`flex items-center gap-1.5 rounded-[2px] border px-2.5 py-2 text-[11px] font-semibold shadow-lg whitespace-nowrap transition-colors ${
                        hud.isBlocking
                          ? 'border-sky-400 bg-sky-600/80 text-white'
                          : 'border-white/18 bg-[#080c13]/70 text-stone-200 hover:border-white/40'
                      }`}
                      title="Hold to Block (B)"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      <span>[B] Block</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => engineRef.current?.triggerPunch()}
                      className="flex items-center gap-1.5 rounded-[2px] border border-white/20 bg-[#080c13]/72 px-3 py-2 text-[11px] font-semibold text-white shadow-lg hover:border-[#d4af37]/80 active:scale-95 whitespace-nowrap transition-colors"
                      title="Attack (J)"
                    >
                      <FistBadgeIcon className="h-3.5 w-3.5" />
                      <span>{activeWeaponSpec?.isRanged ? '[J] Fire' : '[J] Hit'}</span>
                    </button>
                  </>
                )}
              </div>
            )}

          {/* Compact Arrest / Compliance Progress Bar */}
          {(hud.wanted.arrestProgress > 0.02 || hud.wanted.complyProgress > 0.02) &&
            !hud.deathScreen.active &&
            !hud.activeShop &&
            !hud.streetFood?.open &&
            !hud.weaponShopOpen &&
            !gangOpen &&
            !mapOpen &&
            !hud.photoModeActive && (
              <div className="pointer-events-none absolute bottom-32 sm:bottom-24 left-1/2 z-20 w-52 -translate-x-1/2 rounded-[2px] border border-white/15 bg-[#080c13]/85 px-3 py-2 shadow-xl">
                {hud.wanted.complyProgress > hud.wanted.arrestProgress ? (
                  <>
                    <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-emerald-300 tracking-wide">
                      <span>Cooperating</span>
                      <span className="tabular-nums">{Math.round(hud.wanted.complyProgress * 100)}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden bg-white/10">
                      <div
                        className="h-full bg-emerald-400"
                        style={{ width: `${Math.min(100, hud.wanted.complyProgress * 100)}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-rose-300 tracking-wide">
                      <span>Arresting</span>
                      <span className="tabular-nums">{Math.round(hud.wanted.arrestProgress * 100)}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden bg-white/10">
                      <div
                        className="h-full bg-rose-500"
                        style={{ width: `${Math.min(100, hud.wanted.arrestProgress * 100)}%` }}
                      />
                    </div>
                  </>
                )}
              </div>
            )}

          {/* Desktop Context Interact Prompt (Mobile already shows dedicated USE button) */}
          {!showMobileControls &&
            !hud.flight?.active &&
            (hud.nearbyInteractable || hud.isSitting) &&
            (!hud.drivingVehicle || hud.nearbyInteractable?.type === 'service') &&
            !hud.deathScreen.active &&
            !hud.activeShop &&
            !hud.streetFood?.open &&
            !hud.weaponShopOpen &&
            !gangOpen &&
            !mapOpen &&
            !hud.photoModeActive &&
            !hud.storyMission.inputLocked &&
            !hud.missingBus.inputLocked &&
            !hud.lastSignal.inputLocked && (
              <div className="pointer-events-auto absolute bottom-16 left-1/2 z-20 -translate-x-1/2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerInteract()}
                  className="rounded-[2px] border border-white/22 bg-[#080c13]/72 px-3 py-1.5 text-[11px] font-medium text-stone-100 shadow-lg hover:border-[#d4af37]/80 whitespace-nowrap transition-colors"
                >
                  {hud.isSitting
                    ? '[E] Stand'
                    : hud.nearbyInteractable?.type === 'npc'
                      ? `[E] Talk · ${hud.nearbyInteractable.labelBn}`
                      : `[E] ${hud.nearbyInteractable?.labelEn || hud.nearbyInteractable?.labelBn}`}
                </button>
              </div>
            )}

          <ActivityHudOverlay
            drivingVehicle={hud.drivingVehicle}
            activeActivity={hud.activeActivity}
            fishCollection={hud.fishCollection}
            photoModeActive={hud.photoModeActive}
            hideGameplayBars={
              hud.deathScreen.active ||
              Boolean(hud.streetFood?.open) ||
              hud.storyMission.inputLocked ||
              hud.missingBus.inputLocked ||
              hud.lastSignal.inputLocked
            }
            onToggleEngine={() => engineRef.current?.toggleVehicleEngine()}
            onToggleHeadlights={() => engineRef.current?.toggleVehicleHeadlights()}
            onCycleIndicator={() => engineRef.current?.cycleVehicleIndicator()}
            onToggleCameraMode={() => engineRef.current?.toggleVehicleCameraMode()}
            onToggleTaxiMode={() => engineRef.current?.toggleTaxiMode()}
            onFootballKick={(isPass) => engineRef.current?.triggerFootballKick(isPass)}
            onFishingAction={() => engineRef.current?.triggerFishingAction()}
            onSellAllFish={() => engineRef.current?.sellAllFish()}
            onCancelActivity={() => engineRef.current?.cancelActivity()}
          />

          <PhotoModeOverlay
            photoModeActive={hud.photoModeActive}
            albumOpen={albumOpen}
            activeActivity={hud.activeActivity}
            photosCount={hud.photosCount}
            savedPhotos={engineRef.current?.getSavedPhotos() ?? []}
            onSetConfig={(opts: { filter?: PhotoFilterId; fov?: number; dof?: number }) =>
              engineRef.current?.setPhotoConfig(opts)
            }
            onCapture={() => engineRef.current?.capturePhoto()}
            onOpenAlbum={(open) => setAlbumOpen(open)}
            onClosePhotoMode={() => engineRef.current?.togglePhotoMode(false)}
          />

          <MobileControls
            visible={showMobileControls}
            rotatedLandscape={isRotatedLandscape}
            compactLayout={uiSettings.controlLayout === 'compact'}
            opacity={uiSettings.controlOpacity}
            isSitting={hud.isSitting}
            isSprinting={hud.isSprinting}
            isBlocking={hud.isBlocking}
            equippedWeaponId={hud.equippedWeaponId}
            nearbyRecruitNpc={hud.nearbyRecruitNpc}
            drivingVehicle={hud.drivingVehicle}
            nearbyVehicle={hud.nearbyVehicle}
            nearbyInteractable={hud.nearbyInteractable}
            onJoystickMove={(x, y) => engineRef.current?.setJoystickInput(x, y)}
            onSprintToggle={(active) => engineRef.current?.setMobileSprint(active)}
            onJump={() => engineRef.current?.triggerJump()}
            onPunch={() => engineRef.current?.triggerPunch()}
            onBlockChange={(active) => engineRef.current?.setBlocking(active)}
            onCycleWeapon={() => engineRef.current?.cycleWeapon()}
            onRecruitNpc={() => engineRef.current?.recruitNearbyNpc()}
            onToggleVehicle={() => engineRef.current?.toggleEnterExitVehicle()}
            onHorn={() => engineRef.current?.triggerHorn()}
            onInteract={() => engineRef.current?.triggerInteract()}
            onCameraDrag={(dx, dy) => engineRef.current?.adjustCameraOrbit(dx, dy)}
            onCameraSpin={(vx, vy) => engineRef.current?.setCameraRotationVelocity(vx, vy)}
          />

          {hud.flight?.active && !mapOpen && !phoneOpen && (
            <FlightControlsOverlay
              flight={hud.flight}
              rotatedLandscape={isRotatedLandscape}
              onInput={(inp) => engineRef.current?.setFlightTouchInput(inp)}
              onToggleGear={() => engineRef.current?.toggleFlightGear()}
              onToggleCamera={() => engineRef.current?.toggleFlightCamera()}
              onExit={() => engineRef.current?.exitFlightAircraft()}
            />
          )}

          <ShopAndDialogueOverlay
            taka={hud.taka}
            activeShop={hud.activeShop}
            activeDialogue={
              hud.storyMission.inputLocked ||
              hud.missingBus.inputLocked ||
              hud.lastSignal.inputLocked ||
              phoneOpen
                ? null
                : hud.activeDialogue
            }
            onOpenChatWithContact={handleOpenChatWithContact}
            onBuyItem={(item: ShopItem) => engineRef.current?.buyItem(item)}
            onCloseShop={() => engineRef.current?.closeShop()}
          />

          <StoryMissionOverlay
            mission={hud.storyMission}
            photoModeActive={hud.photoModeActive || hud.missingBus.active || hud.lastSignal.active}
            isDriving={Boolean(hud.drivingVehicle)}
            onAdvanceDialogue={() => engineRef.current?.advanceMissionDialogue()}
            onSkipDialogue={() => engineRef.current?.skipMissionDialogue()}
            onSelectChoice={(choiceId: string) => engineRef.current?.selectMissionChoice(choiceId)}
            onAbandon={() => engineRef.current?.abandonStoryMission()}
            onDismissComplete={() => engineRef.current?.dismissMissionComplete()}
          />

          <MissingBusOverlay
            mission={hud.missingBus}
            photoModeActive={hud.photoModeActive || hud.lastSignal.active}
            isDriving={Boolean(hud.drivingVehicle)}
            onAdvance={() => engineRef.current?.advanceMissingBus()}
            onSkip={() => engineRef.current?.skipMissingBus()}
            onRepairStep={() => engineRef.current?.repairMissingBusStep()}
            onDismissComplete={() => engineRef.current?.dismissMissingBusComplete()}
          />

          <LastSignalOverlay
            mission={hud.lastSignal}
            onAnswerCall={() => engineRef.current?.answerLastSignalCall()}
            onAdvance={() => {
              if (hud.lastSignal.nearLaptop) {
                engineRef.current?.triggerInteract();
              } else {
                engineRef.current?.advanceLastSignal();
              }
            }}
            onSkip={() => engineRef.current?.skipLastSignal()}
            onInspectEvidence={(id) => engineRef.current?.inspectLastSignalEvidence(id)}
            onContinueFromLaptop={() => engineRef.current?.continueLastSignalFromLaptop()}
            onExamineClue={() => engineRef.current?.examineLastSignalClue()}
            onDismissCluePopup={() => engineRef.current?.dismissLastSignalCluePopup()}
            onDismissComplete={() => engineRef.current?.dismissLastSignalComplete()}
            onTrackWaypoint={() => engineRef.current?.trackLastSignalWaypoint()}
          />

          <StreetFoodVendorOverlay
            state={hud.streetFood}
            taka={hud.taka}
            health={hud.health}
            maxHealth={hud.maxHealth}
            energy={hud.energy}
            hunger={hud.hunger}
            onOrder={(itemId: StreetFoodItemId) => engineRef.current?.orderStreetFood(itemId)}
            onClose={() => engineRef.current?.closeStreetFoodVendor()}
          />

          <WeaponShopModal
            open={hud.weaponShopOpen}
            taka={hud.taka}
            armor={hud.armor}
            maxArmor={hud.maxArmor}
            equippedWeaponId={hud.equippedWeaponId}
            ownedWeaponIds={hud.ownedWeaponIds}
            weaponAmmo={hud.weaponAmmo}
            onBuyOrAmmo={(weaponId: WeaponId, ammoOnly?: boolean) =>
              engineRef.current?.buyWeaponOrAmmo(weaponId, ammoOnly)
            }
            onEquipWeapon={(weaponId: WeaponId) => engineRef.current?.equipWeapon(weaponId)}
            onClose={() => engineRef.current?.closeWeaponShop()}
          />

          <GangModal
            open={gangOpen}
            taka={hud.taka}
            playerGang={hud.playerGang}
            cityGangs={hud.cityGangs}
            gangSystem={hud.gangSystem}
            onCreateGang={(name, emblem, colorHex) =>
              engineRef.current?.createPlayerGang(name, emblem, colorHex)
            }
            onUpgradeCosmetic={() => engineRef.current?.upgradePlayerGangCosmetic()}
            onDismissCompanions={() => engineRef.current?.dismissGangCompanions()}
            onStartTurfChallenge={(territoryId) => engineRef.current?.startTurfChallenge(territoryId)}
            onCancelTurfChallenge={() => engineRef.current?.cancelTurfChallenge()}
            onTrackStoryMission={() => engineRef.current?.trackStoryMissionWaypoint()}
            onReplayFirstMove={() => engineRef.current?.replayFirstMoveMission()}
            onSetWaypoint={(target: WaypointTarget) => engineRef.current?.setWaypoint(target)}
            onClose={() => setGangOpen(false)}
          />

          <DeathScreenOverlay
            deathScreen={hud.deathScreen}
            arrestNotice={hud.arrestNotice}
            onDismissArrest={() => engineRef.current?.dismissArrestNotice()}
          />



          {/* Smooth Door Enter / Exit Fade Transition (Zero backdrop-filter for fast WebGL) */}
          {hud.interior && hud.interior.transitionOpacity > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black"
              style={{ opacity: hud.interior.transitionOpacity }}
            >
              {hud.interior.transitionLabelBn && (
                <div className="text-base sm:text-lg font-bold tracking-wide text-emerald-200">
                  {hud.interior.transitionLabelBn}
                </div>
              )}
            </div>
          )}

          <MoneyHistoryModal
            open={moneyHistoryOpen}
            money={hud.money}
            onClose={() => setMoneyHistoryOpen(false)}
          />

          <PersonalGarageModal
            state={hud.personalGarage}
            unlockedVehicles={engineRef.current?.getUnlockedVehiclesList() ?? ['premio', 'allion', 'corolla_axio_2018', 'premio_2016']}
            onClose={() => engineRef.current?.closePersonalGarage()}
            onTakeOut={(bay) => engineRef.current?.garageTakeOut(bay)}
            onReturnToBay={(bay) => engineRef.current?.garageReturnToBay(bay)}
            onStoreCurrent={(bay) => engineRef.current?.garageStoreCurrent(bay)}
            onReplaceVehicle={(bay, variant) => engineRef.current?.garageReplaceVehicle(bay, variant)}
          />

          <InventoryWardrobeModal
            open={wardrobeOpen}
            taka={hud.taka}
            xp={hud.xp}
            level={hud.level}
            xpToNext={hud.xpToNext}
            wardrobe={hud.wardrobe}
            inventory={hud.inventory}
            fishCollection={hud.fishCollection}
            discoveredZones={hud.discoveredZones}
            collectiblesFound={hud.collectiblesFound}
            achievementIds={hud.achievementIds}
            ownedWeaponIds={hud.ownedWeaponIds}
            equippedWeaponId={hud.equippedWeaponId}
            onClose={() => setWardrobeOpen(false)}
            onEquipWardrobe={(slot: WardrobeSlot, value: string) =>
              engineRef.current?.equipWardrobe(slot, value)
            }
            onEquipWeapon={(weaponId: WeaponId) => engineRef.current?.equipWeapon(weaponId)}
            onUseItem={(itemId: string) => engineRef.current?.useInventoryItem(itemId)}
            onSellFish={(speciesId: string) => engineRef.current?.sellFishItem(speciesId)}
            onSellAllFish={() => engineRef.current?.sellAllFish()}
            initialTab="wardrobe"
            openTrigger={hud.wardrobeOpenTrigger}
          />

          <CityMapModal
            open={mapOpen}
            rotatedLandscape={isRotatedLandscape}
            onClose={() => setMapOpen(false)}
            playerX={hud.x}
            playerZ={hud.z}
            playerYaw={hud.yaw}
            landmarks={landmarks}
            buildingFootprints={buildingFootprints}
            discoveredIds={hud.discoveredLandmarks}
            waypoint={hud.waypoint}
            policeBlips={hud.wanted.blips}
            gangSystem={hud.gangSystem}
            storyMission={hud.storyMission}
            missingBus={hud.missingBus}
            lastSignal={hud.lastSignal}
            taxiTrip={hud.activeActivity?.category === 'taxi' ? hud.activeActivity.taxi ?? null : null}
            onSelectWaypoint={(target: WaypointTarget | null) => engineRef.current?.setWaypoint(target)}
          />
        </>
      )}

      {/* DISPLAY BRIGHTNESS OVERLAY */}
      {uiSettings.displayBrightness < 0.99 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 bg-black"
          style={{ opacity: Math.min(0.45, 1 - uiSettings.displayBrightness) }}
        />
      )}

      {/* PREMIUM AAA CINEMATIC PAUSE MENU */}
      <PauseSettingsModal
        open={screen === 'paused' && !garageOpen}
        hud={hud}
        graphics={graphics}
        uiSettings={uiSettings}
        weather={hud.weather}
        muted={muted}
        isRotatedLandscape={isRotatedLandscape}
        saveSlots={saveSlots}
        onRefreshSaveSlots={() => {
          const slots = engineRef.current?.getSaveSlots() ?? readAllSaveSlots();
          setSaveSlots(slots);
          setHasSave(slots.length > 0);
        }}
        onResume={() => {
          engineRef.current?.setScreen('playing');
          setScreen('playing');
        }}
        onCreateSave={(name) => {
          if (!engineRef.current) return;
          const id = `slot_${Date.now()}`;
          const next = engineRef.current.saveToSlot(id, name, false);
          setSaveSlots(next);
          setHasSave(next.length > 0);
        }}
        onOverwriteSave={(slotId, name) => {
          if (!engineRef.current) return;
          const next = engineRef.current.saveToSlot(slotId, name, false);
          setSaveSlots(next);
          setHasSave(next.length > 0);
        }}
        onLoadSave={(slotId) => {
          if (!engineRef.current) return;
          if (engineRef.current.loadFromSlot(slotId)) {
            setScreen('playing');
          }
        }}
        onDeleteSave={(slotId) => {
          if (!engineRef.current) return;
          const next = engineRef.current.deleteSaveSlot(slotId);
          setSaveSlots(next);
          setHasSave(next.length > 0);
        }}
        onOpenMap={() => {
          engineRef.current?.setScreen('playing');
          setScreen('playing');
          setMapOpen(true);
        }}
        onOpenPhone={() => {
          engineRef.current?.setScreen('playing');
          setScreen('playing');
          setPhoneOpen(true);
        }}
        onOpenGang={() => {
          engineRef.current?.setScreen('playing');
          setScreen('playing');
          setGangOpen(true);
        }}
        onOpenActivities={() => {
          engineRef.current?.setScreen('playing');
          setScreen('playing');
          setActivityMenuOpen(true);
        }}
        onOpenBag={() => {
          engineRef.current?.setScreen('playing');
          setScreen('playing');
          setWardrobeOpen(true);
        }}
        onOpenPhoto={() => {
          engineRef.current?.setScreen('playing');
          setScreen('playing');
          engineRef.current?.togglePhotoMode(true);
        }}
        onToggleRotate={handleToggleSidewaysMode}
        onToggleMute={handleToggleMute}
        onResetWorld={() => {
          setGangOpen(false);
          engineRef.current?.startNewGame({
            spawnArea,
            timePreset: startTimePreset,
            weather: startWeather,
            starterRide,
            starterCustomization,
          });
          setScreen('playing');
        }}
        onMainMenu={() => {
          setMapOpen(false);
          setGarageOpen(false);
          setGangOpen(false);
          setActivityMenuOpen(false);
          setWardrobeOpen(false);
          setAlbumOpen(false);
          setPhoneOpen(false);
          setMoneyHistoryOpen(false);
          engineRef.current?.closeStreetFoodVendor();
          engineRef.current?.setScreen('title');
          const slots = engineRef.current?.getSaveSlots() ?? readAllSaveSlots();
          setSaveSlots(slots);
          setHasSave(slots.length > 0 || (engineRef.current?.hasSavedGame() ?? false));
          setScreen('title');
        }}
        onOpenGarage={() => {
          engineRef.current?.setScreen('playing');
          setScreen('playing');
          setGarageOpen(true);
        }}
        onUpdateGraphics={handleUpdateGraphics}
        onUpdateUiSettings={(next) => {
          setUiSettings(next);
          saveUiSettings(next);
        }}
        onSetTimePreset={(preset: TimeOfDayPreset) => engineRef.current?.setTimePreset(preset)}
        onSetWeather={(w: WeatherType) => engineRef.current?.setWeather(w)}
        onTrackStoryMission={() => engineRef.current?.trackStoryMissionWaypoint()}
        onSetWaypoint={(target: WaypointTarget) => engineRef.current?.setWaypoint(target)}
      />

      {/* IN-GAME ANDROID SMARTPHONE SYSTEM (8 FUNCTIONAL APPS) */}
      <SmartphoneOverlay
        open={screen === 'playing' && phoneOpen && !hud.deathScreen.active}
        hud={hud}
        landmarks={landmarks}
        buildingFootprints={buildingFootprints}
        chatThreads={chatThreads}
        typingContactId={typingContactId}
        initialChatContactId={initialChatContactId}
        replyBanner={replyBanner}
        settings={phoneSettings}
        onClose={() => setPhoneOpen(false)}
        onSendMessage={handleSendMessage}
        onMarkThreadRead={handleMarkThreadRead}
        onMarkAllRead={handleMarkAllThreadsRead}
        onClearInitialChatContact={handleClearInitialChatContact}
        onDismissReplyBanner={handleDismissReplyBanner}
        onUpdateSettings={(next) => {
          setPhoneSettings(next);
          savePhoneSettings(next);
        }}
        onPlaySound={(kind) => engineRef.current?.playPhoneSound(kind)}
        onSetWaypoint={(target) => engineRef.current?.setWaypoint(target)}
        onOpenFullMap={() => setMapOpen(true)}
        onOpenLiveCamera={() => engineRef.current?.togglePhotoMode(true)}
        onQuickCapturePhoto={() => engineRef.current?.capturePhoto()}
        onOpenPhotoAlbum={() => setAlbumOpen(true)}
        onTrackStoryMission={() => engineRef.current?.trackStoryMissionWaypoint()}
        onStartTurfChallenge={(territoryId) => engineRef.current?.startTurfChallenge(territoryId)}
        onSelectWeather={(w) => engineRef.current?.setWeather(w, false)}
        onToggleWeatherAuto={(enabled) => engineRef.current?.setWeatherAutoCycle(enabled)}
      />

      {/* 3D INTERACTIVE VEHICLE GARAGE & SHOWROOM */}
      <VehicleGarageModal
        open={garageOpen}
        mode={screen === 'title' ? 'menu' : 'ingame'}
        taka={hud.taka}
        unlockedVehicles={engineRef.current?.getUnlockedVehicleList()}
        initialSelected={
          hud.drivingVehicle?.variantName ??
          (starterRide !== 'foot' ? starterRide : 'premio')
        }
        onClose={() => setGarageOpen(false)}
        onUnlockVehicle={(variantName: VehicleVariantName, cost: number) =>
          engineRef.current?.unlockVehicleWithTaka(variantName, cost) ?? false
        }
        onSelectOrSpawn={(variantName: VehicleVariantName, custom: VehicleCustomization) => {
          if (screen === 'title') {
            setStarterRide(variantName);
            setStarterCustomization(custom);
            setGarageOpen(false);
          } else {
            engineRef.current?.spawnGarageVehicle(variantName, custom);
            setGarageOpen(false);
            setScreen('playing');
          }
        }}
      />
      {/* CINEMATIC STARTUP LOADING SCREEN */}
      {!splashGone && (
        <div
          className={`absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#06090f] px-6 text-center transition-opacity duration-500 ease-out ${
            splashFading ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
          aria-live="polite"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,0.09)_0%,rgba(6,9,15,0)_52%)]"
          />
          <div className="relative flex flex-col items-center">
            <img
              src="/assets/streetverse_logo_transparent.png"
              alt="STREETVERSE"
              className="animate-sv-logo h-auto w-[min(320px,68vw)] max-h-[38%] object-contain drop-shadow-[0_10px_28px_rgba(0,0,0,0.85)]"
            />
            <div className="mt-8 w-[min(240px,60vw)]">
              <div className="h-[2px] w-full overflow-hidden bg-white/12">
                <div
                  className="h-full w-full origin-left bg-gradient-to-r from-[#d4af37]/80 via-[#f2df96] to-[#d4af37] transition-transform duration-150 ease-out"
                  style={{ transform: `scaleX(${Math.max(0.04, Math.min(1, splashProgress / 100))})` }}
                />
              </div>
              <div className="mt-3 flex items-center justify-between text-[10px] font-medium tracking-[0.26em] text-stone-400">
                <span>LOADING STREETVERSE...</span>
                <span className="tabular-nums text-stone-300">{Math.round(splashProgress)}%</span>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
