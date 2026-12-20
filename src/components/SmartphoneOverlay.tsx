import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  BellOff,
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Crosshair,
  Droplets,
  Heart,
  Home,
  Image as ImageIcon,
  Lock,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  MessageSquare,
  Navigation,
  Phone,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  Shield,
  Signal,
  Sun,
  Target,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  buildPhoneMissionsList,
  ChatThread,
  DEFAULT_PHONE_SETTINGS,
  getContactById,
  PHONE_CONTACTS,
  PhoneAppId,
  PhoneContact,
  PhoneSettingsState,
} from '../game/phoneData';
import {
  HudSnapshot,
  LandmarkMarker,
  MapBuildingFootprint,
  PLAYER_NAME,
  WaypointTarget,
  WeatherType,
} from '../game/types';
import { WEATHER_ORDER, WEATHER_PRESETS } from '../game/weatherSystem';
import { ROAD_XS, ROAD_ZS } from '../game/policeSystem';
import { RIVER_BOUNDS, WORLD_BOUNDS } from '../game/worldMapData';
import { ContactAvatar } from './ContactAvatar';
import { getWeatherIconAccent, getWeatherIconComponent } from './MobilePhoneWeather';

interface SmartphoneOverlayProps {
  open: boolean;
  hud: HudSnapshot;
  landmarks: LandmarkMarker[];
  buildingFootprints: MapBuildingFootprint[];
  chatThreads: Record<string, ChatThread>;
  typingContactId: string | null;
  initialChatContactId: string | null;
  replyBanner: { contactId: string; textBn: string } | null;
  settings: PhoneSettingsState;
  onClose: () => void;
  onSendMessage: (contactId: string, textBn: string) => void;
  onMarkThreadRead: (contactId: string) => void;
  onMarkAllRead: () => void;
  onClearInitialChatContact: () => void;
  onDismissReplyBanner: () => void;
  onUpdateSettings: (next: PhoneSettingsState) => void;
  onPlaySound: (kind: 'tap' | 'notification' | 'ring' | 'end' | 'shutter') => void;
  onSetWaypoint: (target: WaypointTarget | null) => void;
  onOpenFullMap: () => void;
  onOpenLiveCamera: () => void;
  onQuickCapturePhoto: () => void;
  onOpenPhotoAlbum: () => void;
  onTrackStoryMission: () => void;
  onStartTurfChallenge: (territoryId: string) => void;
  onSelectWeather: (w: WeatherType) => void;
  onToggleWeatherAuto: (enabled: boolean) => void;
}

function formatClock(normalized: number): string {
  const totalMinutes = Math.floor((((normalized % 1) + 1) % 1) * 24 * 60);
  const h24 = Math.floor(totalMinutes / 60);
  const min = totalMinutes % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const period = h24 >= 12 ? 'PM' : 'AM';
  return `${h12}:${String(min).padStart(2, '0')} ${period}`;
}

function landmarkColor(category: LandmarkMarker['category']): string {
  switch (category) {
    case 'police':
      return '#3b82f6';
    case 'weapon_shop':
      return '#f43f5e';
    case 'shop':
      return '#f59e0b';
    case 'tea':
      return '#fbbf24';
    case 'mosque':
      return '#10b981';
    case 'school':
      return '#a855f7';
    case 'garage':
      return '#fb923c';
    case 'bus':
      return '#38bdf8';
    case 'park':
      return '#22c55e';
    default:
      return '#cbd5e1';
  }
}

export const SmartphoneOverlay: React.FC<SmartphoneOverlayProps> = ({
  open,
  hud,
  landmarks,
  buildingFootprints,
  chatThreads,
  typingContactId,
  initialChatContactId,
  replyBanner,
  settings,
  onClose,
  onSendMessage,
  onMarkThreadRead,
  onMarkAllRead,
  onClearInitialChatContact,
  onDismissReplyBanner,
  onUpdateSettings,
  onPlaySound,
  onSetWaypoint,
  onOpenFullMap,
  onOpenLiveCamera,
  onQuickCapturePhoto,
  onOpenPhotoAlbum,
  onTrackStoryMission,
  onStartTurfChallenge,
  onSelectWeather,
  onToggleWeatherAuto,
}) => {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [activeApp, setActiveApp] = useState<PhoneAppId>('home');
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string | null>(null);
  const [activeChatContactId, setActiveChatContactId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [activeCall, setActiveCall] = useState<{
    contact: PhoneContact;
    phase: 'ringing' | 'connected';
    lineIdx: number;
    seconds: number;
  } | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [capturedToast, setCapturedToast] = useState<string | null>(null);
  const callTimerRef = useRef<number | null>(null);
  const ringTimeoutRef = useRef<number | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Smooth GPU-friendly mount/unmount animation
  useEffect(() => {
    if (open) {
      setMounted(true);
      const raf = window.requestAnimationFrame(() => {
        setVisible(true);
      });
      return () => window.cancelAnimationFrame(raf);
    }
    setVisible(false);
    setActiveCall(null);
    const t = window.setTimeout(() => {
      setMounted(false);
      setActiveApp('home');
      setActiveChatContactId(null);
      setDraftText('');
    }, 220);
    return () => window.clearTimeout(t);
  }, [open]);

  // Deep-link directly into a contact's chat thread (e.g. from talking to nearby NPC)
  useEffect(() => {
    if (!open || !initialChatContactId) return;
    if (getContactById(initialChatContactId)) {
      setActiveCall(null);
      setActiveApp('messages');
      setActiveChatContactId(initialChatContactId);
      onMarkThreadRead(initialChatContactId);
    }
    onClearInitialChatContact();
  }, [open, initialChatContactId, onMarkThreadRead, onClearInitialChatContact]);

  // Keep active chat marked read if a reply arrives while viewing that thread
  const activeThreadMessagesLen = activeChatContactId
    ? (chatThreads[activeChatContactId]?.messages.length ?? 0)
    : 0;
  useEffect(() => {
    if (open && activeApp === 'messages' && activeChatContactId) {
      const thread = chatThreads[activeChatContactId];
      if (thread && thread.unreadCount > 0) {
        onMarkThreadRead(activeChatContactId);
      }
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [open, activeApp, activeChatContactId, activeThreadMessagesLen, typingContactId, chatThreads, onMarkThreadRead]);

  // Simulated call timer & ring -> connect
  useEffect(() => {
    if (ringTimeoutRef.current) {
      window.clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
    if (callTimerRef.current) {
      window.clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }
    if (!activeCall) return;

    if (activeCall.phase === 'ringing') {
      ringTimeoutRef.current = window.setTimeout(() => {
        setActiveCall((prev) =>
          prev && prev.phase === 'ringing' ? { ...prev, phase: 'connected', lineIdx: 0 } : prev,
        );
      }, 1500);
    } else {
      callTimerRef.current = window.setInterval(() => {
        setActiveCall((prev) => (prev ? { ...prev, seconds: prev.seconds + 1 } : null));
      }, 1000);
    }

    return () => {
      if (ringTimeoutRef.current) window.clearTimeout(ringTimeoutRef.current);
      if (callTimerRef.current) window.clearInterval(callTimerRef.current);
    };
  }, [activeCall?.phase, activeCall?.contact.id]);

  const unreadCount = useMemo(
    () =>
      Object.values(chatThreads).reduce((sum, t) => sum + (t.unreadCount || 0), 0),
    [chatThreads],
  );

  const conversationList = useMemo(() => {
    const withMessages = PHONE_CONTACTS.filter(
      (c) => (chatThreads[c.id]?.messages.length ?? 0) > 0,
    ).sort((a, b) => (chatThreads[b.id]?.lastUpdated ?? 0) - (chatThreads[a.id]?.lastUpdated ?? 0));
    const withoutMessages = PHONE_CONTACTS.filter(
      (c) => (chatThreads[c.id]?.messages.length ?? 0) === 0,
    );
    return { withMessages, withoutMessages };
  }, [chatThreads]);

  const selectedLandmark = useMemo(
    () => landmarks.find((l) => l.id === selectedLandmarkId) ?? null,
    [landmarks, selectedLandmarkId],
  );

  const activeChatContact = useMemo(
    () => (activeChatContactId ? getContactById(activeChatContactId) ?? null : null),
    [activeChatContactId],
  );

  const missionsList = useMemo(
    () => buildPhoneMissionsList(hud.storyMission, hud.completedActivities, hud.missingBus, hud.lastSignal),
    [hud.storyMission, hud.completedActivities, hud.missingBus, hud.lastSignal],
  );

  if (!mounted) return null;

  const tap = () => {
    if (settings.soundEnabled) onPlaySound('tap');
  };

  const openApp = (app: PhoneAppId) => {
    tap();
    setActiveChatContactId(null);
    setDraftText('');
    setActiveApp(app);
  };

  const openChatWith = (contactId: string) => {
    tap();
    setActiveCall(null);
    setActiveApp('messages');
    setActiveChatContactId(contactId);
    setDraftText('');
    onMarkThreadRead(contactId);
  };

  const handleSendDraft = (textOverride?: string) => {
    if (!activeChatContact) return;
    const text = (textOverride ?? draftText).trim();
    if (!text) return;
    tap();
    onSendMessage(activeChatContact.id, text);
    if (!textOverride) setDraftText('');
  };

  const handleBack = () => {
    tap();
    if (activeCall) {
      if (settings.soundEnabled) onPlaySound('end');
      setActiveCall(null);
      return;
    }
    if (activeChatContactId) {
      setActiveChatContactId(null);
      setDraftText('');
      return;
    }
    if (activeApp !== 'home') {
      setActiveApp('home');
      return;
    }
    onClose();
  };

  const startCall = (contact: PhoneContact) => {
    if (settings.soundEnabled) onPlaySound('ring');
    setActiveCall({ contact, phase: 'ringing', lineIdx: 0, seconds: 0 });
  };

  const endCall = () => {
    if (settings.soundEnabled) onPlaySound('end');
    setActiveCall(null);
  };

  const handleQuickPhoto = () => {
    if (settings.soundEnabled) onPlaySound('shutter');
    setShutterFlash(true);
    onQuickCapturePhoto();
    setCapturedToast('ছবি অ্যালবামে সেভ হয়েছে · Saved!');
    window.setTimeout(() => setShutterFlash(false), 180);
    window.setTimeout(() => setCapturedToast(null), 2000);
  };

  const clockText = formatClock(hud.timeOfDayNormalized);
  const WeatherIcon = getWeatherIconComponent(hud.weatherInfo.current);
  const weatherAccent = getWeatherIconAccent(hud.weatherInfo.current);

  const appGrid: {
    id: PhoneAppId;
    labelBn: string;
    labelEn: string;
    bg: string;
    Icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'map', labelBn: 'ম্যাপ', labelEn: 'Map', bg: 'bg-emerald-600', Icon: MapIcon },
    { id: 'missions', labelBn: 'মিশন', labelEn: 'Missions', bg: 'bg-amber-500', Icon: Target },
    { id: 'contacts', labelBn: 'কল', labelEn: 'Contacts', bg: 'bg-sky-600', Icon: Phone },
    {
      id: 'messages',
      labelBn: 'মেসেজ',
      labelEn: 'Messages',
      bg: 'bg-indigo-600',
      Icon: MessageSquare,
      badge: unreadCount,
    },
    { id: 'camera', labelBn: 'ক্যামেরা', labelEn: 'Camera', bg: 'bg-rose-600', Icon: Camera },
    { id: 'weather', labelBn: 'আবহাওয়া', labelEn: 'Weather', bg: 'bg-cyan-600', Icon: CloudSun },
    { id: 'profile', labelBn: 'প্রোফাইল', labelEn: 'Profile', bg: 'bg-violet-600', Icon: User },
    { id: 'settings', labelBn: 'সেটিংস', labelEn: 'Settings', bg: 'bg-stone-600', Icon: Settings },
  ];

  // SVG map coordinate helpers
  const mapMinX = WORLD_BOUNDS.mapMinX;
  const mapMinZ = WORLD_BOUNDS.mapMinZ;
  const mapSpan = WORLD_BOUNDS.mapSpan;
  const toSvg = (wx: number, wz: number) => ({
    sx: ((wx - mapMinX) / mapSpan) * 260,
    sy: ((wz - mapMinZ) / mapSpan) * 260,
  });

  const playerSvg = toSvg(hud.x, hud.z);
  const waypointSvg = hud.waypoint ? toSvg(hud.waypoint.x, hud.waypoint.z) : null;
  const missionSvg =
    hud.storyMission.active || hud.storyMission.showStartMarker
      ? toSvg(hud.storyMission.startX, hud.storyMission.startZ)
      : null;

  const brightnessDimOpacity = Math.max(0, Math.min(0.65, 1 - settings.brightness));

  const callMinutes = activeCall ? Math.floor(activeCall.seconds / 60) : 0;
  const callRemSec = activeCall ? activeCall.seconds % 60 : 0;

  return (
    <div
      className={`pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/55 transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={onClose}
    >
      {/* Modern Android Smartphone Frame */}
      <div
        role="dialog"
        aria-label="KAIRO Smartphone"
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: visible ? 'translateY(0px) scale(1)' : 'translateY(42px) scale(0.95)',
        }}
        className="relative flex h-[min(640px,92vh)] w-[min(332px,92vw)] flex-col overflow-hidden rounded-[36px] border-[3px] border-stone-600 bg-[#090d14] text-stone-100 shadow-2xl transition-transform duration-200 ease-out"
      >
        {/* Top Android Status Bar */}
        <div className="relative z-20 flex h-8 shrink-0 items-center justify-between bg-[#090d14] px-5 text-[10px] font-semibold text-stone-200 tabular-nums">
          <span>{clockText}</span>
          {/* Punch-hole camera */}
          <div className="h-3.5 w-3.5 rounded-full bg-black border border-stone-700" aria-hidden="true" />
          <div className="flex items-center gap-1.5">
            {!settings.soundEnabled && <VolumeX className="h-3 w-3 text-rose-400" />}
            {!settings.notificationsEnabled && <BellOff className="h-3 w-3 text-stone-400" />}
            <Signal className="h-3 w-3 text-emerald-400" />
            <BatteryCharging className="h-3.5 w-3.5 text-emerald-300" />
          </div>
        </div>

        {/* Screen Viewport */}
        <div className="relative flex flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#0e1522] via-[#0b111c] to-[#080c12]">
          {/* Subtle in-phone reply banner when a new reply arrives outside that chat */}
          {replyBanner &&
            settings.notificationsEnabled &&
            !(activeApp === 'messages' && activeChatContactId === replyBanner.contactId) && (() => {
              const sender = getContactById(replyBanner.contactId);
              if (!sender) return null;
              return (
                <button
                  type="button"
                  onClick={() => {
                    onDismissReplyBanner();
                    openChatWith(sender.id);
                  }}
                  className="absolute top-2 left-2.5 right-2.5 z-40 flex items-center gap-2.5 rounded-2xl border border-white/15 bg-[#131c2b]/95 px-3 py-2 text-left shadow-xl"
                >
                  <ContactAvatar contact={sender} sizeClass="h-8 w-8" textClass="text-[10px]" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-semibold text-white">
                      {sender.nameBn}
                    </div>
                    <div className="truncate text-[10.5px] text-stone-300">
                      {replyBanner.textBn}
                    </div>
                  </div>
                </button>
              );
            })()}

          {/* App Header (hidden on Home, Active Call, and Active Chat Thread) */}
          {activeApp !== 'home' && !activeCall && !(activeApp === 'messages' && activeChatContact) && (
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-[#0c1320] px-2.5">
              <button
                type="button"
                onClick={handleBack}
                className="flex h-9 w-9 items-center justify-center rounded-full text-stone-200 hover:bg-white/10"
                aria-label="Back"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <span className="text-xs font-semibold tracking-wide text-white">
                {activeApp === 'map' && 'ম্যাপ · Map'}
                {activeApp === 'missions' && 'মিশন · Missions'}
                {activeApp === 'contacts' && 'কন্টাক্ট · Contacts'}
                {activeApp === 'messages' && 'মেসেজ'}
                {activeApp === 'camera' && 'ক্যামেরা · Camera'}
                {activeApp === 'weather' && 'আবহাওয়া · Weather'}
                {activeApp === 'profile' && `${PLAYER_NAME} · Profile`}
                {activeApp === 'settings' && 'সেটিংস · Settings'}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full text-stone-400 hover:bg-white/10 hover:text-white"
                aria-label="Close phone"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* MAIN CONTENT BODY */}
          <div
            className={
              activeApp === 'messages' && activeChatContact && !activeCall
                ? 'flex flex-1 flex-col overflow-hidden'
                : 'flex-1 overflow-y-auto px-3.5 py-3'
            }
          >
            {/* ==================== ACTIVE SIMULATED CALL ==================== */}
            {activeCall ? (
              <div className="flex h-full flex-col items-center justify-between py-4 text-center">
                <div className="flex flex-col items-center">
                  <ContactAvatar
                    contact={activeCall.contact}
                    sizeClass="h-24 w-24"
                    textClass="text-2xl"
                    ringClass="border-2 border-white/25 shadow-xl"
                  />
                  <div className="mt-3 text-lg font-bold text-white">
                    {activeCall.contact.nameBn}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {activeCall.contact.roleBn} · {activeCall.contact.phoneNumber}
                  </div>
                  <div className="mt-2 text-[11px] font-medium text-emerald-300 tabular-nums">
                    {activeCall.phase === 'ringing'
                      ? 'কল করা হচ্ছে...'
                      : `${String(callMinutes).padStart(2, '0')}:${String(callRemSec).padStart(2, '0')}`}
                  </div>
                </div>

                {/* Dialogue Transcript Box */}
                <div className="w-full space-y-2 my-3">
                  {activeCall.phase === 'connected' ? (
                    activeCall.contact.callLines
                      .slice(0, activeCall.lineIdx + 1)
                      .map((line, i) => (
                        <div
                          key={i}
                          className={`rounded-2xl px-3 py-2 text-left text-[11px] leading-snug ${
                            line.speaker === 'kairo'
                              ? 'ml-6 bg-emerald-700/85 text-white'
                              : 'mr-4 border border-white/10 bg-stone-900/95 text-stone-100'
                          }`}
                        >
                          <div className="font-bold">{line.bn}</div>
                          <div className="mt-0.5 text-[10px] opacity-80">{line.en}</div>
                        </div>
                      ))
                  ) : (
                    <div className="rounded-xl border border-white/10 bg-stone-900/70 px-3 py-2.5 text-[11px] text-stone-300">
                      লাইন সংযোগ করা হচ্ছে...
                    </div>
                  )}
                </div>

                {/* Call Actions */}
                <div className="flex w-full flex-col items-center gap-2.5">
                  {activeCall.phase === 'connected' &&
                    activeCall.lineIdx < activeCall.contact.callLines.length - 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          tap();
                          setActiveCall((prev) =>
                            prev ? { ...prev, lineIdx: prev.lineIdx + 1 } : null,
                          );
                        }}
                        className="w-full rounded-xl bg-sky-600 py-2 text-xs font-bold text-white hover:bg-sky-500 active:scale-95"
                      >
                        {activeCall.contact.callLines[activeCall.lineIdx + 1]?.speaker === 'kairo'
                          ? 'উত্তর দিন · Reply'
                          : 'পরবর্তী কথা · Next'}
                      </button>
                    )}

                  {activeCall.phase === 'connected' && activeCall.contact.waypoint && (
                    <button
                      type="button"
                      onClick={() => {
                        tap();
                        onSetWaypoint(activeCall.contact.waypoint!);
                        setActiveCall(null);
                        setActiveApp('map');
                      }}
                      className="w-full rounded-xl border border-emerald-500/60 bg-emerald-950/70 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-900/70"
                    >
                      লোকেশন ম্যাপে দেখুন · Set Waypoint
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={endCall}
                    className="flex h-13 w-13 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg hover:bg-rose-500 active:scale-95"
                    aria-label="End Call"
                  >
                    <PhoneOff className="h-6 w-6" />
                  </button>
                </div>
              </div>
            ) : activeApp === 'home' ? (
              /* ==================== HOME SCREEN ==================== */
              <div className="flex h-full flex-col justify-between">
                <div>
                  {/* Top Greeting + Close button */}
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                        STREETVERSE OS
                      </div>
                      <div className="text-base font-extrabold text-white">
                        {clockText}
                      </div>
                      <div className="text-[10px] text-stone-400 truncate max-w-[190px]">
                        {hud.zoneNameBn} · {hud.timeLabelBn}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onClose}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-stone-300 hover:bg-white/15 hover:text-white"
                      aria-label="Close smartphone"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Quick Glance Weather & Cash Widget */}
                  <button
                    type="button"
                    onClick={() => openApp('weather')}
                    className="mb-4 flex w-full items-center justify-between rounded-2xl border border-white/15 bg-gradient-to-r from-sky-900/70 via-slate-900/90 to-emerald-950/70 px-3.5 py-3 text-left hover:border-sky-400/50"
                  >
                    <div className="flex items-center gap-2.5">
                      <WeatherIcon className={`h-8 w-8 shrink-0 ${weatherAccent}`} />
                      <div>
                        <div className="text-lg font-extrabold leading-none text-white tabular-nums">
                          {hud.weatherInfo.tempC}°C
                        </div>
                        <div className="mt-1 text-[10px] font-semibold text-stone-300">
                          {hud.weatherInfo.labelBn} · {hud.weatherInfo.labelEn}
                        </div>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-xs font-extrabold text-emerald-300">
                        ৳{hud.taka.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-stone-400">
                        Lv.{hud.level}
                      </div>
                    </div>
                  </button>

                  {/* Active Mission Banner if Mission 1, Mission 2, or Mission 3 is running */}
                  {(hud.storyMission.active || hud.missingBus.active || hud.lastSignal.active) && (
                    <button
                      type="button"
                      onClick={() => openApp('missions')}
                      className={`mb-4 flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left ${
                        hud.lastSignal.active
                          ? 'border-rose-400/45 bg-rose-950/45'
                          : hud.missingBus.active
                            ? 'border-sky-400/45 bg-sky-950/45'
                            : 'border-amber-400/45 bg-amber-950/45'
                      }`}
                    >
                      <Target
                        className={`h-4 w-4 shrink-0 ${
                          hud.lastSignal.active
                            ? 'text-rose-300'
                            : hud.missingBus.active
                              ? 'text-sky-300'
                              : 'text-amber-300'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[10px] font-bold truncate ${
                            hud.lastSignal.active
                              ? 'text-rose-300'
                              : hud.missingBus.active
                                ? 'text-sky-300'
                                : 'text-amber-300'
                          }`}
                        >
                          {hud.lastSignal.active
                            ? `${hud.lastSignal.titleBn} · ${hud.lastSignal.step}/${hud.lastSignal.totalSteps}`
                            : hud.missingBus.active
                              ? `${hud.missingBus.titleBn} · ${hud.missingBus.step}/${hud.missingBus.totalSteps}`
                              : `${hud.storyMission.titleBn} · ${hud.storyMission.step}/${hud.storyMission.totalSteps}`}
                        </div>
                        <div className="text-[10px] text-stone-200 truncate">
                          {hud.lastSignal.active
                            ? hud.lastSignal.objectiveBn
                            : hud.missingBus.active
                              ? hud.missingBus.objectiveBn
                              : hud.storyMission.objectiveBn}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-stone-300/70" />
                    </button>
                  )}

                  {/* 8 App Icon Grid */}
                  <div className="grid grid-cols-4 gap-x-2.5 gap-y-4">
                    {appGrid.map((app) => (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => openApp(app.id)}
                        className="group flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
                      >
                        <div
                          className={`relative flex h-12 w-12 items-center justify-center rounded-2xl ${app.bg} text-white shadow-lg border border-white/20`}
                        >
                          <app.Icon className="h-6 w-6" />
                          {app.badge && app.badge > 0 ? (
                            <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white border border-[#090d14] tabular-nums">
                              {app.badge}
                            </span>
                          ) : null}
                        </div>
                        <span className="text-[10px] font-semibold text-stone-200 leading-tight truncate max-w-full">
                          {app.labelBn}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bottom Quick Dock */}
                <div className="mt-4 flex items-center justify-around rounded-2xl border border-white/10 bg-white/5 px-2 py-2.5">
                  <button
                    type="button"
                    onClick={() => openApp('contacts')}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-600/90 text-white active:scale-95"
                    aria-label="Contacts"
                  >
                    <Phone className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openApp('messages')}
                    className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/90 text-white active:scale-95"
                    aria-label="Messages"
                  >
                    <MessageSquare className="h-5 w-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-rose-500 border border-[#090d14]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openApp('camera')}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600/90 text-white active:scale-95"
                    aria-label="Camera"
                  >
                    <Camera className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openApp('map')}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600/90 text-white active:scale-95"
                    aria-label="Map"
                  >
                    <MapIcon className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ) : activeApp === 'map' ? (
              /* ==================== MAP APP ==================== */
              <div className="flex flex-col gap-2.5">
                <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#121c18]">
                  <svg viewBox="0 0 260 260" className="block h-[238px] w-full">
                    {/* Background land */}
                    <rect x="0" y="0" width="260" height="260" fill="#17261f" />
                    {/* River */}
                    <rect
                      x={((RIVER_BOUNDS.waterMinX - mapMinX) / mapSpan) * 260}
                      y="0"
                      width={((RIVER_BOUNDS.waterMaxX - RIVER_BOUNDS.waterMinX) / mapSpan) * 260}
                      height="260"
                      fill="#1d4ed8"
                      opacity="0.55"
                    />
                    {/* Roads */}
                    {ROAD_XS.map((rx) => {
                      const { sx } = toSvg(rx, 0);
                      return (
                        <line
                          key={`rx_${rx}`}
                          x1={sx}
                          y1="0"
                          x2={sx}
                          y2="260"
                          stroke="#475569"
                          strokeWidth="2.5"
                        />
                      );
                    })}
                    {ROAD_ZS.map((rz) => {
                      const { sy } = toSvg(0, rz);
                      return (
                        <line
                          key={`rz_${rz}`}
                          x1="0"
                          y1={sy}
                          x2="260"
                          y2={sy}
                          stroke="#475569"
                          strokeWidth="2.5"
                        />
                      );
                    })}
                    {/* Building footprints */}
                    {buildingFootprints.slice(0, 140).map((b, i) => {
                      const tl = toSvg(b.x - b.w / 2, b.z - b.d / 2);
                      return (
                        <rect
                          key={i}
                          x={tl.sx}
                          y={tl.sy}
                          width={Math.max(2, (b.w / mapSpan) * 260)}
                          height={Math.max(2, (b.d / mapSpan) * 260)}
                          fill="#334155"
                          opacity="0.85"
                        />
                      );
                    })}
                    {/* Gang Territories */}
                    {hud.gangSystem.territories.map((t) => {
                      const c = toSvg(t.x, t.z);
                      const col =
                        t.owner === 'green'
                          ? '#10b981'
                          : t.owner === 'red'
                            ? '#ef4444'
                            : '#f59e0b';
                      return (
                        <circle
                          key={t.id}
                          cx={c.sx}
                          cy={c.sy}
                          r={Math.max(5, (t.radius / mapSpan) * 260)}
                          fill={col}
                          fillOpacity="0.16"
                          stroke={col}
                          strokeWidth="1"
                        />
                      );
                    })}
                    {/* Route line to waypoint */}
                    {waypointSvg && (
                      <line
                        x1={playerSvg.sx}
                        y1={playerSvg.sy}
                        x2={waypointSvg.sx}
                        y2={waypointSvg.sy}
                        stroke="#38bdf8"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                    )}
                    {/* Landmarks */}
                    {landmarks.map((lm) => {
                      const p = toSvg(lm.x, lm.z);
                      const isSel = selectedLandmarkId === lm.id;
                      return (
                        <g
                          key={lm.id}
                          className="cursor-pointer"
                          onClick={() => {
                            tap();
                            setSelectedLandmarkId(lm.id);
                          }}
                        >
                          <circle
                            cx={p.sx}
                            cy={p.sy}
                            r={isSel ? 6 : 3.8}
                            fill={landmarkColor(lm.category)}
                            stroke="#090d14"
                            strokeWidth="1.2"
                          />
                        </g>
                      );
                    })}
                    {/* Mission Marker */}
                    {missionSvg && (
                      <circle
                        cx={missionSvg.sx}
                        cy={missionSvg.sy}
                        r="5.5"
                        fill="#facc15"
                        stroke="#090d14"
                        strokeWidth="1.4"
                      />
                    )}
                    {/* Active Waypoint Pin */}
                    {waypointSvg && (
                      <circle
                        cx={waypointSvg.sx}
                        cy={waypointSvg.sy}
                        r="5"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="2"
                      />
                    )}
                    {/* KAIRO Live Arrow */}
                    <g transform={`translate(${playerSvg.sx}, ${playerSvg.sy}) rotate(${(-hud.yaw * 180) / Math.PI})`}>
                      <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#ffffff" stroke="#090d14" strokeWidth="1" />
                    </g>
                  </svg>
                </div>

                {/* Selected Landmark / Waypoint Card */}
                {selectedLandmark ? (
                  <div className="rounded-xl border border-emerald-500/40 bg-stone-900/95 p-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-white">{selectedLandmark.nameBn}</div>
                        <div className="text-[10px] text-stone-400">
                          {selectedLandmark.nameEn} · {Math.round(Math.hypot(selectedLandmark.x - hud.x, selectedLandmark.z - hud.z))}m
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          tap();
                          onSetWaypoint({
                            x: selectedLandmark.x,
                            z: selectedLandmark.z,
                            labelBn: selectedLandmark.nameBn,
                            labelEn: selectedLandmark.nameEn,
                          });
                        }}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-emerald-500"
                      >
                        রুট · Pin
                      </button>
                    </div>
                  </div>
                ) : hud.waypoint ? (
                  <div className="flex items-center justify-between rounded-xl border border-sky-500/40 bg-sky-950/50 px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Navigation className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                      <div className="truncate text-[11px] font-bold text-sky-100">
                        {hud.waypoint.labelBn} ({Math.round(Math.hypot(hud.waypoint.x - hud.x, hud.waypoint.z - hud.z))}m)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        tap();
                        onSetWaypoint(null);
                      }}
                      className="rounded bg-stone-800 px-2 py-1 text-[10px] text-stone-300"
                    >
                      মুছুন
                    </button>
                  </div>
                ) : null}

                {/* Quick Destination Chips */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    <span>গুরুত্বপূর্ণ স্থান · Places</span>
                    <button
                      type="button"
                      onClick={() => {
                        tap();
                        onClose();
                        onOpenFullMap();
                      }}
                      className="text-sky-400 hover:underline normal-case font-bold"
                    >
                      বড় ম্যাপ খুলুন →
                    </button>
                  </div>
                  <div className="max-h-[150px] space-y-1 overflow-y-auto pr-0.5">
                    {landmarks.slice(0, 12).map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => {
                          tap();
                          setSelectedLandmarkId(lm.id);
                          onSetWaypoint({ x: lm.x, z: lm.z, labelBn: lm.nameBn, labelEn: lm.nameEn });
                        }}
                        className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-stone-900/80 px-2.5 py-2 text-left hover:border-emerald-400/50"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: landmarkColor(lm.category) }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-bold text-stone-100">{lm.nameBn}</div>
                            <div className="truncate text-[9.5px] text-stone-400">{lm.nameEn}</div>
                          </div>
                        </div>
                        <span className="ml-2 shrink-0 text-[10px] font-bold text-stone-400 tabular-nums">
                          {Math.round(Math.hypot(lm.x - hud.x, lm.z - hud.z))}m
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : activeApp === 'missions' ? (
              /* ==================== MISSIONS APP ==================== */
              <div className="space-y-2.5">
                {missionsList.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-2xl border p-3 ${
                      m.status === 'active'
                        ? 'border-amber-400/70 bg-amber-950/35'
                        : m.status === 'completed'
                          ? 'border-emerald-500/40 bg-emerald-950/25'
                          : 'border-white/10 bg-stone-900/85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {m.status === 'completed' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : m.status === 'locked' ? (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-stone-500" />
                          ) : (
                            <Target className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                          )}
                          <span className="text-xs font-extrabold text-white truncate">
                            {m.titleBn}
                          </span>
                        </div>
                        <div className="text-[10px] text-stone-400">
                          {m.titleEn} {m.stepText ? `· ${m.stepText}` : ''}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                          m.status === 'active'
                            ? 'bg-amber-500 text-stone-950'
                            : m.status === 'completed'
                              ? 'bg-emerald-600 text-white'
                              : m.status === 'locked'
                                ? 'bg-stone-800 text-stone-400'
                                : 'bg-sky-600 text-white'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-snug text-stone-200">{m.descBn}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-amber-300">{m.rewardText}</span>
                      {m.status !== 'locked' && m.waypoint && (
                        <button
                          type="button"
                          onClick={() => {
                            tap();
                            if (m.id === hud.storyMission.id) {
                              onTrackStoryMission();
                            } else {
                              onSetWaypoint(m.waypoint!);
                            }
                            setActiveApp('map');
                          }}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-500"
                        >
                          লোকেশন · Track
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : activeApp === 'contacts' ? (
              /* ==================== CONTACTS APP ==================== */
              <div className="divide-y divide-white/[0.06]">
                {PHONE_CONTACTS.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => openChatWith(c.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <ContactAvatar contact={c} sizeClass="h-11 w-11" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-semibold text-white">
                          {c.nameBn}
                        </div>
                        <div className="truncate text-[10.5px] text-stone-400">
                          {c.roleBn} · {c.personalityBn}
                        </div>
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openChatWith(c.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-600/90 text-white hover:bg-sky-500 active:scale-95 transition-transform"
                        aria-label={`Message ${c.nameEn}`}
                      >
                        <MessageCircle className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startCall(c)}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600/90 text-white hover:bg-emerald-500 active:scale-95 transition-transform"
                        aria-label={`Call ${c.nameEn}`}
                      >
                        <PhoneCall className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : activeApp === 'messages' ? (
              /* ==================== MESSAGES APP (ANDROID CHAT UI) ==================== */
              activeChatContact ? (
                <div className="flex h-full flex-col overflow-hidden bg-[#0a0f18]">
                  {/* Chat Thread Header */}
                  <div className="flex h-13 shrink-0 items-center gap-2 border-b border-white/10 bg-[#101826] px-2">
                    <button
                      type="button"
                      onClick={() => {
                        tap();
                        setActiveChatContactId(null);
                        setDraftText('');
                      }}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-stone-200 hover:bg-white/10"
                      aria-label="Back to messages"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <ContactAvatar contact={activeChatContact} sizeClass="h-9 w-9" textClass="text-[11px]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold leading-tight text-white">
                        {activeChatContact.nameBn}
                      </div>
                      <div className="truncate text-[10px] text-stone-400">
                        {typingContactId === activeChatContact.id
                          ? 'টাইপ করছে...'
                          : activeChatContact.statusTextBn}
                      </div>
                    </div>
                    {activeChatContact.waypoint && (
                      <button
                        type="button"
                        onClick={() => {
                          tap();
                          onSetWaypoint(activeChatContact.waypoint!);
                          setActiveChatContactId(null);
                          setActiveApp('map');
                        }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-300 hover:bg-white/10 hover:text-emerald-300"
                        aria-label="Pin location"
                        title="Pin location on map"
                      >
                        <MapPin className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startCall(activeChatContact)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-200 hover:bg-white/10 hover:text-emerald-400"
                      aria-label={`Call ${activeChatContact.nameEn}`}
                    >
                      <Phone className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Scrollable Chat Bubbles Area */}
                  <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
                    {(chatThreads[activeChatContact.id]?.messages.length ?? 0) === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 text-center">
                        <ContactAvatar
                          contact={activeChatContact}
                          sizeClass="h-16 w-16"
                          textClass="text-lg"
                          ringClass="border border-white/15"
                        />
                        <div className="mt-2.5 text-sm font-semibold text-white">
                          {activeChatContact.nameBn}
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-400">
                          {activeChatContact.roleBn} · {activeChatContact.personalityBn}
                        </div>
                      </div>
                    ) : (
                      (chatThreads[activeChatContact.id]?.messages ?? []).map((msg) => {
                        const isKairo = msg.sender === 'kairo';
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isKairo ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`max-w-[82%] rounded-2xl px-3 py-2 text-[12.5px] leading-relaxed ${
                                isKairo
                                  ? 'rounded-br-sm bg-[#1f5fa8] text-white'
                                  : 'rounded-bl-sm bg-[#1b2433] text-stone-100'
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{msg.textBn}</p>

                              {(msg.waypoint || msg.openApp) && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {msg.waypoint && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        tap();
                                        onSetWaypoint(msg.waypoint!);
                                        setActiveChatContactId(null);
                                        setActiveApp('map');
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg bg-black/25 px-2 py-1 text-[10px] font-medium text-emerald-300 hover:bg-black/40"
                                    >
                                      <MapPin className="h-3 w-3" />
                                      <span>ম্যাপে দেখুন</span>
                                    </button>
                                  )}
                                  {msg.openApp && (
                                    <button
                                      type="button"
                                      onClick={() => openApp(msg.openApp!)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-black/25 px-2 py-1 text-[10px] font-medium text-sky-300 hover:bg-black/40"
                                    >
                                      <Camera className="h-3 w-3" />
                                      <span>খুলুন</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="mt-1 flex items-center gap-1 px-1 text-[9.5px] text-stone-400 tabular-nums">
                              <span>{msg.timeText}</span>
                              {isKairo && (
                                <CheckCheck
                                  className={`h-3 w-3 ${msg.read ? 'text-sky-400' : 'text-stone-500'}`}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}

                    {/* Typing Indicator */}
                    {typingContactId === activeChatContact.id && (
                      <div className="flex items-start">
                        <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm bg-[#1b2433] px-3.5 py-2.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-stone-400 animate-bounce [animation-delay:0ms]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-stone-400 animate-bounce [animation-delay:140ms]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-stone-400 animate-bounce [animation-delay:280ms]" />
                        </div>
                      </div>
                    )}
                    <div ref={chatBottomRef} />
                  </div>

                  {/* Quick Reply Chips */}
                  <div className="flex shrink-0 gap-1.5 overflow-x-auto border-t border-white/[0.06] bg-[#0c121d] px-2.5 py-2">
                    {activeChatContact.quickReplies.map((qr) => (
                      <button
                        key={qr.id}
                        type="button"
                        onClick={() => handleSendDraft(qr.textBn)}
                        className="shrink-0 whitespace-nowrap rounded-full border border-white/15 bg-[#162030] px-2.5 py-1.5 text-[10.5px] font-medium text-stone-100 hover:border-sky-400/60 hover:bg-[#1d2b42] active:scale-95 transition-all"
                      >
                        {qr.textBn}
                      </button>
                    ))}
                  </div>

                  {/* Composer Bar */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendDraft();
                    }}
                    className="flex shrink-0 items-center gap-2 border-t border-white/10 bg-[#101826] px-2.5 py-2"
                  >
                    <input
                      type="text"
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      placeholder="মেসেজ লিখুন..."
                      className="min-w-0 flex-1 rounded-full border border-white/10 bg-[#0b111c] px-3.5 py-2 text-[12px] text-white placeholder-stone-500 outline-none focus:border-sky-500/70"
                    />
                    <button
                      type="submit"
                      disabled={!draftText.trim()}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-35 active:scale-95 transition-transform"
                      aria-label="Send message"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              ) : (
                /* Inbox View */
                <div className="space-y-3">
                  {/* Quick Horizontal Familiar Contacts Row */}
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {PHONE_CONTACTS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => openChatWith(c.id)}
                        className="flex w-13 shrink-0 flex-col items-center gap-1 active:scale-95 transition-transform"
                      >
                        <ContactAvatar
                          contact={c}
                          sizeClass="h-11 w-11"
                          textClass="text-[11px]"
                          ringClass={
                            (chatThreads[c.id]?.unreadCount ?? 0) > 0
                              ? 'border-2 border-sky-400'
                              : 'border border-white/15'
                          }
                        />
                        <span className="w-full truncate text-center text-[10px] text-stone-300">
                          {c.nameBn.split(' ')[0]}
                        </span>
                      </button>
                    ))}
                  </div>

                  {unreadCount > 0 && (
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                      <span className="text-[10.5px] text-stone-400 tabular-nums">
                        {unreadCount} টি অপঠিত
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          tap();
                          onMarkAllRead();
                        }}
                        className="text-[10.5px] font-medium text-sky-400 hover:text-sky-300"
                      >
                        সব পড়া হয়েছে
                      </button>
                    </div>
                  )}

                  {/* Active Conversations */}
                  <div className="divide-y divide-white/[0.06]">
                    {[...conversationList.withMessages, ...conversationList.withoutMessages].map((c) => {
                      const thread = chatThreads[c.id];
                      const lastMsg =
                        thread && thread.messages.length > 0
                          ? thread.messages[thread.messages.length - 1]
                          : null;
                      const unread = thread?.unreadCount ?? 0;

                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => openChatWith(c.id)}
                          className="flex w-full items-center gap-3 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
                        >
                          <ContactAvatar contact={c} sizeClass="h-11 w-11" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`truncate text-[13px] ${
                                  unread > 0 ? 'font-bold text-white' : 'font-semibold text-stone-100'
                                }`}
                              >
                                {c.nameBn}
                              </span>
                              <span
                                className={`shrink-0 text-[10px] tabular-nums ${
                                  unread > 0 ? 'font-medium text-sky-400' : 'text-stone-500'
                                }`}
                              >
                                {lastMsg ? lastMsg.timeText : c.roleBn}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <span
                                className={`truncate text-[11px] ${
                                  unread > 0 ? 'text-stone-100 font-medium' : 'text-stone-400'
                                }`}
                              >
                                {lastMsg
                                  ? `${lastMsg.sender === 'kairo' ? 'আপনি: ' : ''}${lastMsg.textBn}`
                                  : c.personalityBn}
                              </span>
                              {unread > 0 && (
                                <span className="flex h-4.5 min-w-[18px] shrink-0 items-center justify-center rounded-full bg-sky-500 px-1 text-[9.5px] font-bold text-white tabular-nums">
                                  {unread}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            ) : activeApp === 'camera' ? (
              /* ==================== CAMERA APP ==================== */
              <div className="flex h-full flex-col justify-between">
                <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-stone-900 via-sky-950/50 to-stone-950 p-4 text-center">
                  {/* Viewfinder Reticle Corners */}
                  <div className="absolute top-3 left-3 h-5 w-5 border-t-2 border-l-2 border-amber-300/80" />
                  <div className="absolute top-3 right-3 h-5 w-5 border-t-2 border-r-2 border-amber-300/80" />
                  <div className="absolute bottom-3 left-3 h-5 w-5 border-b-2 border-l-2 border-amber-300/80" />
                  <div className="absolute bottom-3 right-3 h-5 w-5 border-b-2 border-r-2 border-amber-300/80" />

                  <Crosshair className="h-10 w-10 text-amber-300/85" />
                  <div className="mt-2.5 text-sm font-extrabold text-white">
                    {hud.zoneNameBn}
                  </div>
                  <div className="text-[10px] text-stone-300">
                    {hud.weatherInfo.labelBn} · {hud.weatherInfo.tempC}°C · {clockText}
                  </div>
                  {capturedToast && (
                    <div className="mt-3 rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-bold text-white">
                      {capturedToast}
                    </div>
                  )}
                  {shutterFlash && (
                    <div className="pointer-events-none absolute inset-0 bg-white/80" />
                  )}
                </div>

                <div className="mt-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      tap();
                      onClose();
                      onOpenLiveCamera();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-500 active:scale-95"
                  >
                    <Camera className="h-4 w-4" />
                    <span>লাইভ ফটো মোড খুলুন · Live Camera</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleQuickPhoto}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-stone-800 py-2 text-[11px] font-bold text-white hover:bg-stone-700"
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>কুইক স্ন্যাপ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        tap();
                        onClose();
                        onOpenPhotoAlbum();
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-stone-800 py-2 text-[11px] font-bold text-white hover:bg-stone-700"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-sky-400" />
                      <span>অ্যালবাম ({hud.photosCount})</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : activeApp === 'weather' ? (
              /* ==================== WEATHER APP ==================== */
              <div className="space-y-2.5">
                <div className="rounded-2xl border border-white/15 bg-gradient-to-br from-sky-900/80 via-slate-900 to-[#0b0f14] p-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-3xl font-extrabold text-white tabular-nums leading-none">
                        {hud.weatherInfo.tempC}°C
                      </div>
                      <div className="mt-1.5 text-sm font-bold text-amber-100">
                        {hud.weatherInfo.labelBn}
                      </div>
                      <div className="text-[11px] text-stone-300">{hud.weatherInfo.labelEn}</div>
                    </div>
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-black/35">
                      <WeatherIcon className={`h-8 w-8 ${weatherAccent}`} />
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-white/10 pt-2 text-[10.5px] text-stone-200 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Droplets className="h-3 w-3 text-sky-400" />
                      {hud.weatherInfo.humidityPct}%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Wind className="h-3 w-3 text-cyan-300" />
                      {hud.weatherInfo.windKmh} km/h
                    </span>
                    <span>Rain {hud.weatherInfo.rainChancePct}%</span>
                    <span>Wet {hud.weatherInfo.wetnessPct}%</span>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-stone-900/90 px-3 py-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-white">
                      <RefreshCw className="h-3 w-3 text-emerald-400" />
                      <span>Auto Weather</span>
                    </div>
                    <div className="text-[9.5px] text-stone-400 tabular-nums">
                      {hud.weatherInfo.autoCycle
                        ? `পরিবর্তন ~${hud.weatherInfo.nextChangeSec}s`
                        : 'ম্যানুয়াল টেস্ট মোড'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      tap();
                      onToggleWeatherAuto(!hud.weatherInfo.autoCycle);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-[10px] font-bold ${
                      hud.weatherInfo.autoCycle
                        ? 'bg-emerald-600 text-white'
                        : 'border border-stone-600 bg-stone-800 text-stone-300'
                    }`}
                  >
                    {hud.weatherInfo.autoCycle ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {WEATHER_ORDER.map((wId) => {
                    const preset = WEATHER_PRESETS[wId];
                    const Icon = getWeatherIconComponent(wId);
                    const active = hud.weatherInfo.current === wId;
                    return (
                      <button
                        key={wId}
                        type="button"
                        onClick={() => {
                          tap();
                          onSelectWeather(wId);
                        }}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left ${
                          active
                            ? 'border-sky-400 bg-sky-950/90 text-white'
                            : 'border-white/10 bg-stone-900/85 text-stone-300 hover:border-stone-600'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-sky-300' : getWeatherIconAccent(wId)
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-[10.5px] font-bold">{preset.shortBn}</div>
                          <div className="truncate text-[9px] text-stone-400">{preset.labelEn}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : activeApp === 'profile' ? (
              /* ==================== PROFILE APP ==================== */
              <div className="space-y-2.5">
                <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-gradient-to-br from-emerald-950/80 via-stone-900 to-[#0c1320] p-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-emerald-400 bg-emerald-700 text-xl font-extrabold text-white">
                    {PLAYER_NAME.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-extrabold text-white">{PLAYER_NAME}</div>
                    <div className="text-[11px] font-semibold text-emerald-300">
                      Level {hud.level} · {hud.playerGang.rankLabelBn}
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                      <div
                        className="h-full bg-amber-400"
                        style={{
                          width: `${Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="mt-0.5 text-[9.5px] text-stone-400 tabular-nums">
                      XP {hud.xp}/{hud.xpToNext}
                    </div>
                  </div>
                </div>

                {/* Cash & Gang Rank */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-white/10 bg-stone-900/85 p-2.5">
                    <div className="text-[10px] text-stone-400">টাকা · Balance</div>
                    <div className="mt-0.5 text-base font-extrabold text-emerald-300 tabular-nums">
                      ৳{hud.taka.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-stone-900/85 p-2.5">
                    <div className="flex items-center gap-1 text-[10px] text-stone-400">
                      <Users className="h-3 w-3 text-amber-400" />
                      <span>গ্যাং · Members</span>
                    </div>
                    <div className="mt-0.5 text-base font-extrabold text-amber-200 tabular-nums">
                      {hud.playerGang.members.length + 1}/{hud.playerGang.maxMembers}
                    </div>
                  </div>
                </div>

                {/* Vitals Bars */}
                <div className="space-y-2 rounded-2xl border border-white/10 bg-stone-900/85 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    স্ট্যাটাস · Vitals
                  </div>
                  {[
                    { label: 'HP', val: hud.health, max: hud.maxHealth, color: 'bg-rose-500', Icon: Heart },
                    { label: 'Armor', val: hud.armor, max: hud.maxArmor, color: 'bg-sky-500', Icon: Shield },
                    { label: 'Energy', val: hud.energy, max: 100, color: 'bg-amber-400', Icon: Zap },
                    { label: 'Food', val: hud.hunger, max: 100, color: 'bg-emerald-400', Icon: Sun },
                  ].map((s) => (
                    <div key={s.label} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[10px] text-stone-300 tabular-nums">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <s.Icon className="h-3 w-3" />
                          {s.label}
                        </span>
                        <span>
                          {Math.round(s.val)}/{s.max}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                        <div
                          className={`h-full ${s.color}`}
                          style={{ width: `${Math.min(100, (s.val / Math.max(1, s.max)) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* City Stats */}
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  {[
                    { label: 'Zones', val: hud.discoveredZones.length },
                    { label: 'Places', val: hud.discoveredLandmarks.length },
                    { label: 'Photos', val: hud.photosCount },
                    { label: 'Tasks', val: hud.completedActivities.length },
                    { label: 'Stars', val: hud.collectiblesFound.length },
                    { label: 'Fish', val: hud.fishCollection.reduce((sum, f) => sum + f.count, 0) },
                  ].map((st) => (
                    <div
                      key={st.label}
                      className="rounded-xl border border-white/10 bg-stone-900/80 py-2"
                    >
                      <div className="flex items-center justify-center gap-1 text-sm font-extrabold text-white tabular-nums">
                        <Trophy className="h-3 w-3 text-amber-400" />
                        {st.val}
                      </div>
                      <div className="text-[9.5px] text-stone-400">{st.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* ==================== SETTINGS APP ==================== */
              <div className="space-y-2.5">
                <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-stone-900/85 px-3 py-3">
                  <div className="flex items-center gap-2.5">
                    {settings.soundEnabled ? (
                      <Volume2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <VolumeX className="h-5 w-5 text-rose-400" />
                    )}
                    <div>
                      <div className="text-xs font-bold text-white">ফোন সাউন্ড · Sound</div>
                      <div className="text-[10px] text-stone-400">রিংটোন ও ট্যাপ সাউন্ড</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...settings, soundEnabled: !settings.soundEnabled };
                      onUpdateSettings(next);
                      if (next.soundEnabled) onPlaySound('tap');
                    }}
                    className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                      settings.soundEnabled
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-800 text-stone-400 border border-stone-600'
                    }`}
                  >
                    {settings.soundEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-stone-900/85 px-3 py-3">
                  <div className="flex items-center gap-2.5">
                    {settings.notificationsEnabled ? (
                      <Bell className="h-5 w-5 text-sky-400" />
                    ) : (
                      <BellOff className="h-5 w-5 text-stone-500" />
                    )}
                    <div>
                      <div className="text-xs font-bold text-white">নোটিফিকেশন · Alerts</div>
                      <div className="text-[10px] text-stone-400">মেসেজ রিপ্লাই নোটিফিকেশন</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      tap();
                      onUpdateSettings({
                        ...settings,
                        notificationsEnabled: !settings.notificationsEnabled,
                      });
                    }}
                    className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                      settings.notificationsEnabled
                        ? 'bg-sky-600 text-white'
                        : 'bg-stone-800 text-stone-400 border border-stone-600'
                    }`}
                  >
                    {settings.notificationsEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="rounded-2xl border border-white/10 bg-stone-900/85 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <Sun className="h-4 w-4 text-amber-400" />
                      <span>ব্রাইটনেস · Brightness</span>
                    </div>
                    <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                      {Math.round(settings.brightness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={1}
                    step={0.05}
                    value={settings.brightness}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        brightness: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings(DEFAULT_PHONE_SETTINGS);
                    onPlaySound('tap');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-stone-900 py-2.5 text-[11px] font-bold text-stone-300 hover:border-amber-400/50 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>ডিফল্ট সেটিংস · Reset Defaults</span>
                </button>
              </div>
            )}
          </div>

          {/* Live Screen Brightness Dimming Layer */}
          {brightnessDimOpacity > 0.01 && (
            <div
              className="pointer-events-none absolute inset-0 z-30 bg-black"
              style={{ opacity: brightnessDimOpacity }}
            />
          )}
        </div>

        {/* Android Gesture Navigation Bar */}
        <div className="relative z-20 flex h-10 shrink-0 items-center justify-around bg-[#090d14] px-6">
          <button
            type="button"
            onClick={handleBack}
            className="flex h-8 w-12 items-center justify-center rounded-lg text-stone-400 hover:bg-white/5 hover:text-white"
            aria-label="Back"
          >
            <ChevronLeft className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={() => openApp('home')}
            className="flex h-8 w-16 items-center justify-center rounded-lg text-stone-300 hover:bg-white/5 hover:text-white"
            aria-label="Home"
          >
            <Home className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-12 items-center justify-center rounded-lg text-stone-400 hover:bg-white/5 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
