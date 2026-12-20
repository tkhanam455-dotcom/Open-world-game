import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Car,
  Check,
  ChevronRight,
  FastForward,
  Film,
  Laptop,
  MapPin,
  Pause,
  Phone,
  PhoneIncoming,
  Play,
  Radio,
  Search,
} from 'lucide-react';
import { LastSignalEvidenceId, LastSignalHudState } from '../game/types';

interface LastSignalOverlayProps {
  mission: LastSignalHudState;
  onAnswerCall: () => void;
  onAdvance: () => void;
  onSkip: () => void;
  onInspectEvidence: (id: LastSignalEvidenceId) => void;
  onContinueFromLaptop: () => void;
  onExamineClue: () => void;
  onDismissCluePopup: () => void;
  onDismissComplete: () => void;
  onTrackWaypoint: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function SafeEvidenceImg({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#0f172a] text-slate-400 border border-slate-700/70 ${className ?? ''}`}
      >
        <Camera className="w-8 h-8 mb-2 opacity-60" />
        <span className="text-xs tracking-wider uppercase">{alt}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

interface EvidenceTabDef {
  id: LastSignalEvidenceId;
  label: string;
  labelBn: string;
  fileName: string;
  icon: React.FC<{ className?: string }>;
  titleBn: string;
  titleEn: string;
  imageUrl: string;
  captionBn: string;
  captionEn: string;
}

const EVIDENCE_TABS: readonly EvidenceTabDef[] = [
  {
    id: 'usb_photo',
    label: 'Photo',
    labelBn: 'ছবি',
    fileName: 'IMG_0419_NIGHT.JPG',
    icon: Camera,
    titleBn: 'রাতের গোপন সাক্ষাৎ',
    titleEn: 'Night Alley Rendezvous',
    imageUrl: '/assets/last_signal/meeting_night.jpg',
    captionBn:
      'ভেজা রাস্তায় সোডিয়াম বাতির নিচে কালো প্রিমিওর পাশে একজনকে দেখা যাচ্ছে—সময় রাত ১:৪৭।',
    captionEn:
      'A silhouetted figure meeting beside a black sedan under a sodium streetlamp. Timestamp: 01:47 AM.',
  },
  {
    id: 'usb_video',
    label: 'CCTV Video',
    labelBn: 'ভিডিও ক্লিপ',
    fileName: 'CLIP_WAREHOUSE_02.MP4',
    icon: Film,
    titleBn: 'গুদামের ভেতরের ভিডিও রেকর্ডিং',
    titleEn: 'Recovered Warehouse Recording',
    imageUrl: '/assets/last_signal/missing_crate.jpg',
    captionBn:
      'ফুটেজে দেখা যাচ্ছে—কেউ একজন সিলভাঙা বাক্স থেকে মূল জিনিসটা সরিয়ে নিচ্ছে। ছায়ার গঠন রহিমের মতোই!',
    captionEn:
      'Shaky flashlight footage shows someone emptying a forced metal case. The silhouette matches Rahim.',
  },
  {
    id: 'usb_plate',
    label: 'Plate',
    labelBn: 'নম্বর প্লেট',
    fileName: 'PLATE_TRACE_4792.JPG',
    icon: Car,
    titleBn: 'গাড়ির নম্বর শনাক্তকরণ',
    titleEn: 'Vehicle Registration Trace',
    imageUrl: '/assets/last_signal/license_plate.jpg',
    captionBn:
      'কালো প্রিমিও · CM-GHA-47-92। রেজিস্ট্রেশনের মালিকানা সরাসরি একটি গোপন অ্যাকাউন্টের সাথে যুক্ত।',
    captionEn:
      'Black Sedan · Plate CM-GHA-47-92. Registered through a proxy company linked to North Boulevard.',
  },
  {
    id: 'usb_route',
    label: 'Map Clue',
    labelBn: 'ম্যাপ সূত্র',
    fileName: 'CUMILLA_SECTOR_SE.PNG',
    icon: MapPin,
    titleBn: 'নদী তীরের পুরোনো গুদাম',
    titleEn: 'Marked Riverside Warehouse',
    imageUrl: '/assets/last_signal/city_map_clues.jpg',
    captionBn:
      'লাল কালি দিয়ে চিহ্নিত করা হয়েছে কুমিল্লার দক্ষিণ-পূর্ব এলাকার পুরোনো টিনের গুদাম। পরের দেখা নর্থ বুলেভার্ডে।',
    captionEn:
      'Red grease-pencil circles an abandoned corrugated warehouse in the SE industrial block. Next drop: North Blvd.',
  },
];

const SPEAKER_COLOR: Record<string, string> = {
  rahim: 'text-amber-300',
  tariq: 'text-rose-400',
  unknown: 'text-rose-300',
  player: 'text-sky-300',
  clue: 'text-emerald-300',
};

export const LastSignalOverlay: React.FC<LastSignalOverlayProps> = ({
  mission,
  onAnswerCall,
  onAdvance,
  onSkip,
  onInspectEvidence,
  onContinueFromLaptop,
  onExamineClue,
  onDismissCluePopup,
  onDismissComplete,
  onTrackWaypoint,
}) => {
  const [activeTab, setActiveTab] = useState<LastSignalEvidenceId>('usb_photo');
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [videoPct, setVideoPct] = useState(0);
  const [displayCash, setDisplayCash] = useState(0);
  const cashRafRef = useRef<number | null>(null);

  // Mark initial photo inspected when laptop opens
  useEffect(() => {
    if (mission.laptopOpen) {
      setActiveTab('usb_photo');
      onInspectEvidence('usb_photo');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mission.laptopOpen]);

  // Animate simulated CCTV video playback scrubber inside USB laptop
  useEffect(() => {
    if (!mission.laptopOpen || activeTab !== 'usb_video' || !videoPlaying) return;
    const id = window.setInterval(() => {
      setVideoPct((prev) => (prev >= 100 ? 0 : prev + 2.5));
    }, 180);
    return () => window.clearInterval(id);
  }, [mission.laptopOpen, activeTab, videoPlaying]);

  // Animated cash reward count-up on ending screen
  useEffect(() => {
    if (mission.phase !== 'completed') {
      setDisplayCash(0);
      return;
    }
    const target = mission.rewardTaka;
    if (target <= 0) {
      setDisplayCash(0);
      return;
    }
    const start = performance.now();
    const duration = 1100;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayCash(Math.round(target * eased));
      if (p < 1) {
        cashRafRef.current = requestAnimationFrame(step);
      }
    };
    cashRafRef.current = requestAnimationFrame(step);
    return () => {
      if (cashRafRef.current !== null) cancelAnimationFrame(cashRafRef.current);
    };
  }, [mission.phase, mission.rewardTaka]);

  if (!mission.active && mission.phase !== 'completed') return null;

  const allEvidenceExamined = mission.inspectedEvidence.length >= EVIDENCE_TABS.length;
  const activeTabDef = EVIDENCE_TABS.find((t) => t.id === activeTab) ?? EVIDENCE_TABS[0];

  // ── 1. DRAMATIC ENDING CARD ──
  if (mission.phase === 'completed') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060b]/92 p-4 select-none">
        <div className="w-full max-w-md border border-rose-500/40 bg-[#070b14] shadow-2xl p-6 sm:p-8 text-center">
          <div className="text-[11px] font-semibold tracking-[0.28em] text-rose-400 uppercase mb-2">
            MISSION COMPLETED
          </div>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white uppercase">
            {mission.titleEn}
          </h2>
          <div className="text-sm text-slate-300 mt-1">{mission.titleBn}</div>

          <div className="my-5 h-px w-full bg-gradient-to-r from-transparent via-rose-500/60 to-transparent" />

          <div className="text-xs sm:text-sm font-semibold tracking-[0.22em] text-rose-300 uppercase mb-6">
            THE STORY IS NOT OVER...
          </div>

          <div className="grid grid-cols-3 gap-3 border-y border-slate-800 py-4 mb-5">
            <div>
              <div className="text-[10px] tracking-wider uppercase text-slate-400">Cash</div>
              <div className="text-lg sm:text-xl font-bold text-emerald-400 tabular-nums">
                {mission.rewardTaka > 0 ? `+$${displayCash.toLocaleString()}` : '$0'}
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider uppercase text-slate-400">XP</div>
              <div className="text-lg sm:text-xl font-bold text-sky-400 tabular-nums">
                +{mission.rewardXp}
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider uppercase text-slate-400">REP</div>
              <div className="text-lg sm:text-xl font-bold text-amber-400 tabular-nums">
                +{mission.rewardRep}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-4 text-xs text-slate-400 mb-6 tabular-nums">
            <span>Time {formatClock(mission.elapsedSec)}</span>
            <span>·</span>
            <span>
              Clues {mission.warehouseCluesFound.length}/{mission.warehouseCluesTotal}
            </span>
          </div>

          <button
            type="button"
            onClick={onDismissComplete}
            className="w-full min-h-[48px] bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold tracking-[0.18em] text-sm uppercase transition-colors cursor-pointer"
          >
            Continue · চালিয়ে যান
          </button>
        </div>
      </div>
    );
  }

  // ── 2. INCOMING / ACTIVE PHONE CALL (SCENE 1 & SCENE 7) ──
  if (mission.call) {
    const isFinalCall = mission.call.kind === 'unknown_final';
    const isRinging = mission.call.state === 'ringing';
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050a]/88 p-4 select-none">
        <div
          className={`w-full max-w-sm border ${
            isFinalCall ? 'border-rose-500/60' : 'border-slate-700'
          } bg-[#090d16] shadow-2xl p-6 text-center`}
        >
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-5">
            <span>{isFinalCall ? 'ENCRYPTED SIGNAL' : 'INCOMING CALL'}</span>
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white min-h-[32px] px-2 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              Skip
            </button>
          </div>

          <div
            className={`mx-auto w-20 h-20 rounded-full flex items-center justify-center mb-4 border-2 ${
              isFinalCall
                ? 'border-rose-500/70 bg-rose-950/60 text-rose-300'
                : 'border-emerald-500/70 bg-emerald-950/50 text-emerald-300'
            } ${isRinging ? 'animate-bounce' : ''}`}
          >
            {isRinging ? (
              <PhoneIncoming className="w-9 h-9" />
            ) : (
              <Phone className="w-8 h-8" />
            )}
          </div>

          <div className="text-xl font-bold text-white">{mission.call.callerNameBn}</div>
          <div className="text-xs tracking-[0.18em] uppercase text-slate-400 mt-0.5">
            {mission.call.callerNameEn} · {mission.call.numberLabel}
          </div>

          {!isRinging && (
            <div className="flex items-end justify-center gap-1 h-6 my-4" aria-hidden="true">
              {[0.5, 0.9, 0.6, 1, 0.7, 0.85, 0.45, 0.75, 0.5].map((h, i) => (
                <span
                  key={i}
                  className={`w-1 ${isFinalCall ? 'bg-rose-400' : 'bg-emerald-400'}`}
                  style={{ height: `${Math.round(h * 22)}px` }}
                />
              ))}
            </div>
          )}

          {isRinging ? (
            <div className="mt-7">
              <div className="text-xs text-slate-400 mb-4">
                {isFinalCall ? 'গোপন নম্বর থেকে কল আসছে...' : 'রাতের নিস্তব্ধতায় ফোন বাজছে...'}
              </div>
              <button
                type="button"
                onClick={onAnswerCall}
                className={`w-full min-h-[50px] flex items-center justify-center gap-2 font-bold text-sm uppercase tracking-wider text-white cursor-pointer transition-colors ${
                  isFinalCall
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                <Phone className="w-4 h-4" />
                Answer Call · কল ধরুন
              </button>
            </div>
          ) : (
            <div className="mt-2">
              {mission.call.line && (
                <div className="border border-slate-800 bg-[#0d1320] p-4 text-left mb-4 min-h-[104px]">
                  <div
                    className={`text-[11px] font-bold tracking-wider uppercase mb-1 ${
                      SPEAKER_COLOR[mission.call.line.role] ?? 'text-white'
                    }`}
                  >
                    {mission.call.line.speaker}
                  </div>
                  <p className="text-sm sm:text-base text-white leading-relaxed font-medium">
                    {mission.call.line.bn}
                  </p>
                  <p className="text-xs text-slate-400 mt-1.5 leading-snug">
                    {mission.call.line.en}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-slate-500 mb-3 tabular-nums">
                <span>
                  Line {mission.call.lineIndex + 1}/{mission.call.lineTotal}
                </span>
                <span>Bengali Voice · Subtitles</span>
              </div>

              <button
                type="button"
                onClick={onAdvance}
                className="w-full min-h-[46px] flex items-center justify-center gap-2 bg-slate-100 hover:bg-white text-[#070b14] font-bold text-sm uppercase tracking-wider cursor-pointer"
              >
                {mission.call.lineIndex + 1 >= mission.call.lineTotal
                  ? isFinalCall
                    ? 'End Signal · শেষ'
                    : 'Continue · এগিয়ে যান'
                  : 'Next Line · পরের কথা'}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── 3. INTERACTIVE USB EVIDENCE LAPTOP (SCENE 3) ──
  if (mission.laptopOpen) {
    const isVideoTab = activeTab === 'usb_video';
    const videoFrameSrc =
      videoPct < 52
        ? '/assets/last_signal/meeting_night.jpg'
        : '/assets/last_signal/missing_crate.jpg';

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03060b]/94 p-2 sm:p-4 select-none">
        <div className="w-full max-w-2xl border border-sky-500/40 bg-[#080d17] shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0c1322]">
            <div className="flex items-center gap-2 text-sky-300">
              <Laptop className="w-4 h-4" />
              <span className="text-xs font-bold tracking-[0.18em] uppercase">
                USB_DRIVE://SIGNAL_03
              </span>
            </div>
            <div className="text-xs text-slate-300 tabular-nums">
              {mission.inspectedEvidence.length}/{EVIDENCE_TABS.length} Examined
            </div>
          </div>

          <div className="grid grid-cols-4 border-b border-slate-800 bg-[#0a101d]">
            {EVIDENCE_TABS.map((tab) => {
              const Icon = tab.icon;
              const inspected = mission.inspectedEvidence.includes(tab.id);
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    onInspectEvidence(tab.id);
                  }}
                  className={`min-h-[46px] px-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold border-b-2 transition-colors cursor-pointer ${
                    selected
                      ? 'border-sky-400 text-white bg-[#101a2e]'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {inspected ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 overflow-y-auto flex-1">
            <div className="flex items-center justify-between text-[10px] tracking-widest uppercase text-slate-400 mb-2">
              <span>{activeTabDef.fileName}</span>
              <span>{activeTabDef.labelBn}</span>
            </div>

            <div className="relative w-full aspect-[4/3] max-h-[44vh] bg-black overflow-hidden border border-slate-800">
              <SafeEvidenceImg
                src={isVideoTab ? videoFrameSrc : activeTabDef.imageUrl}
                alt={activeTabDef.titleEn}
                className={`w-full h-full object-cover ${isVideoTab ? 'brightness-90 contrast-110' : ''}`}
              />
              {isVideoTab && (
                <>
                  <div className="pointer-events-none absolute top-2.5 left-3 text-[11px] font-mono text-rose-400 bg-black/70 px-2 py-0.5">
                    REC · CAM-02 · 02:14:{String(Math.floor((videoPct / 100) * 48)).padStart(2, '0')}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-transparent p-3">
                    <div className="text-[11px] text-amber-200 mb-2">
                      {videoPct < 52
                        ? '“গাড়িটা পেছনের গেটে রাখ... কেউ যেন না দেখে!”'
                        : '“বাক্স খোল—অরিজিনাল ড্রাইভটা নিয়েই নর্থ বুলেভার্ডে যা!”'}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setVideoPlaying((p) => !p)}
                        className="min-w-[40px] min-h-[36px] flex items-center justify-center bg-sky-600 text-white cursor-pointer"
                        aria-label={videoPlaying ? 'Pause' : 'Play'}
                      >
                        {videoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(videoPct)}
                        onChange={(e) => setVideoPct(Number(e.target.value))}
                        className="flex-1 accent-sky-400"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="mt-3">
              <div className="text-sm font-bold text-white">{activeTabDef.titleBn}</div>
              <div className="text-xs text-sky-300 uppercase tracking-wider mt-0.5">
                {activeTabDef.titleEn}
              </div>
              <p className="text-sm text-slate-200 mt-2 leading-relaxed">{activeTabDef.captionBn}</p>
              <p className="text-xs text-slate-400 mt-1">{activeTabDef.captionEn}</p>
            </div>
          </div>

          <div className="p-3 sm:p-4 border-t border-slate-800 bg-[#0c1322] flex items-center justify-between gap-3">
            <div className="text-[11px] text-slate-400">
              {allEvidenceExamined
                ? 'সবগুলো প্রমাণ যাচাই সম্পন্ন'
                : 'এগিয়ে যেতে সব ৪টি ট্যাব খুলুন'}
            </div>
            <button
              type="button"
              onClick={onContinueFromLaptop}
              disabled={!allEvidenceExamined}
              className={`min-h-[46px] px-5 font-bold text-xs sm:text-sm uppercase tracking-wider transition-colors ${
                allEvidenceExamined
                  ? 'bg-rose-600 hover:bg-rose-500 text-white cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              Proceed · পরবর্তী লোকেশন
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── 4. WAREHOUSE CLUE DOSSIER POPUP (SCENE 6) ──
  if (mission.cluePopup) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050a]/90 p-4 select-none">
        <div className="w-full max-w-md border border-amber-500/45 bg-[#090d16] shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 text-[11px] uppercase tracking-[0.18em]">
            <span className="text-amber-400 font-bold">Evidence Found</span>
            <span className="text-slate-300 tabular-nums">
              {mission.cluePopup.index}/{mission.cluePopup.total}
            </span>
          </div>
          <div className="w-full aspect-[4/3] max-h-[40vh] bg-black overflow-hidden">
            <SafeEvidenceImg
              src={mission.cluePopup.imageUrl}
              alt={mission.cluePopup.titleEn}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-4">
            <h3 className="text-base font-bold text-white">{mission.cluePopup.titleBn}</h3>
            <div className="text-[11px] tracking-wider uppercase text-amber-300 mt-0.5">
              {mission.cluePopup.titleEn}
            </div>
            <p className="text-sm text-slate-200 mt-2.5 leading-relaxed">{mission.cluePopup.bodyBn}</p>
            <p className="text-xs text-slate-400 mt-1.5 leading-snug">{mission.cluePopup.bodyEn}</p>
            <button
              type="button"
              onClick={onDismissCluePopup}
              className="mt-4 w-full min-h-[46px] bg-amber-500 hover:bg-amber-400 text-[#070b14] font-bold text-sm uppercase tracking-wider cursor-pointer"
            >
              {mission.cluePopup.index >= mission.cluePopup.total
                ? 'Continue · সংকেত আসছে...'
                : 'Close · খুঁজতে থাকুন'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── 5. LETTERBOXED 3D CUTSCENE (SCENES 2, 4, 7) ──
  if (mission.cinematicActive) {
    return (
      <div
        className="fixed inset-0 z-40 flex flex-col justify-between pointer-events-auto select-none"
        onClick={onAdvance}
      >
        {/* Top bar */}
        <div className="bg-black/95 px-4 pt-3 pb-3 flex items-center justify-between border-b border-white/10">
          <div className="text-[10px] sm:text-xs font-bold tracking-[0.22em] text-rose-400 uppercase">
            {mission.cutsceneLabel ?? MISSION_TITLE_LABEL}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            className="min-h-[36px] px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            Skip · এড়িয়ে যান
          </button>
        </div>

        {/* Bottom bar + Bengali subtitles */}
        <div className="bg-black/95 px-4 pt-4 pb-5 border-t border-white/10">
          <div className="max-w-2xl mx-auto text-center">
            {mission.subtitle ? (
              <>
                <div
                  className={`text-[11px] font-bold tracking-[0.18em] uppercase mb-1 ${
                    SPEAKER_COLOR[mission.subtitle.role] ?? 'text-white'
                  }`}
                >
                  {mission.subtitle.speaker}
                </div>
                <p className="text-base sm:text-lg font-medium text-white leading-relaxed">
                  {mission.subtitle.bn}
                </p>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">{mission.subtitle.en}</p>
              </>
            ) : (
              <p className="text-xs tracking-[0.2em] uppercase text-slate-500">
                Tap to continue · {mission.titleEn}
              </p>
            )}
            <div className="mt-4 h-0.5 w-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-[width] duration-150"
                style={{ width: `${Math.round(mission.cutsceneProgress * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── 6. ACTIVE GAMEPLAY HUD (OBJECTIVE + PURSUIT + INTERACT PROMPTS) ──
  return (
    <>
      <div className="fixed top-20 left-3 z-20 max-w-[260px] sm:max-w-[300px] pointer-events-auto select-none">
        <button
          type="button"
          onClick={onTrackWaypoint}
          className="w-full text-left bg-[#060911]/90 border-l-2 border-rose-500 border-y border-r border-slate-700/70 px-3 py-2 cursor-pointer"
        >
          <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.18em] uppercase text-rose-400">
            <span>{mission.titleEn}</span>
            <span className="tabular-nums text-slate-300">
              {mission.step}/{mission.totalSteps}
            </span>
          </div>
          <div className="text-xs sm:text-[13px] font-medium text-white mt-0.5 leading-snug">
            {mission.objectiveBn}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1 tabular-nums">
            <span>{mission.objectiveEn}</span>
            {mission.distanceMeters !== null && (
              <>
                <span>·</span>
                <span className="text-rose-300 font-semibold">{mission.distanceMeters}m</span>
              </>
            )}
          </div>
        </button>
      </div>

      {/* Pursuit telemetry bar */}
      {mission.pursuitActive && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none select-none">
          <div
            className={`px-4 py-1.5 border ${
              mission.pursuitSignalLost
                ? 'bg-[#1f0a0e]/92 border-amber-500/70 text-amber-200'
                : 'bg-[#16070a]/92 border-rose-500/70 text-rose-100'
            } flex items-center gap-2.5 text-xs font-bold tracking-wider uppercase`}
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>
              {mission.pursuitSignalLost ? 'LAST KNOWN LOCATION' : "TARIQ'S SEDAN"}
            </span>
            {mission.pursuitDistanceMeters !== null && (
              <span className="tabular-nums text-white">{mission.pursuitDistanceMeters}m</span>
            )}
          </div>
        </div>
      )}

      {/* Safe-house laptop interact prompt */}
      {mission.nearLaptop && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <button
            type="button"
            onClick={onAdvance}
            className="min-h-[48px] px-5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center gap-2 shadow-xl border border-sky-300/40 cursor-pointer"
          >
            <Laptop className="w-4 h-4" />
            [E] Examine Laptop · USB খুলুন
          </button>
        </div>
      )}

      {/* Warehouse clue interact prompt */}
      {mission.nearClue && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <button
            type="button"
            onClick={onExamineClue}
            className="min-h-[48px] px-5 bg-amber-500 hover:bg-amber-400 text-[#070b14] font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center gap-2 shadow-xl border border-amber-200/50 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            [E] {mission.nearClue.labelBn}
          </button>
        </div>
      )}
    </>
  );
};

const MISSION_TITLE_LABEL = 'THE LAST SIGNAL';
