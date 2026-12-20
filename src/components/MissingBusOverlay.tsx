import React, { useEffect, useState } from 'react';
import { ChevronRight, Wrench } from 'lucide-react';
import { formatCash } from '../game/moneySystem';
import { MissingBusHudState } from '../game/types';

interface MissingBusOverlayProps {
  mission: MissingBusHudState;
  photoModeActive: boolean;
  isDriving?: boolean;
  onAdvance: () => void;
  onSkip: () => void;
  onRepairStep: () => void;
  onDismissComplete: () => void;
}

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function speakerTint(role: 'rafi' | 'player' | 'jalal' | 'rahima' | 'npc' | 'clue'): string {
  switch (role) {
    case 'rafi':
      return 'text-sky-300';
    case 'jalal':
      return 'text-emerald-300';
    case 'rahima':
      return 'text-rose-300';
    case 'player':
      return 'text-amber-300';
    case 'clue':
      return 'text-[#d4af37]';
    default:
      return 'text-stone-200';
  }
}

export const MissingBusOverlay: React.FC<MissingBusOverlayProps> = ({
  mission,
  photoModeActive,
  isDriving = false,
  onAdvance,
  onSkip,
  onRepairStep,
  onDismissComplete,
}) => {
  const [displayedCash, setDisplayedCash] = useState(0);

  useEffect(() => {
    if (mission.phase !== 'completed') {
      setDisplayedCash(0);
      return;
    }
    const target = Math.max(0, mission.rewardTaka);
    if (target === 0) {
      setDisplayedCash(0);
      return;
    }
    const start = performance.now();
    const duration = 1000;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayedCash(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [mission.phase, mission.rewardTaka]);

  if (!mission.active || photoModeActive) return null;

  // 1. Mission Complete Cinematic Screen
  if (mission.phase === 'completed') {
    return (
      <div className="pointer-events-auto absolute inset-0 z-40 flex flex-col justify-between bg-gradient-to-b from-black/80 via-black/28 to-black/90">
        <div className="flex h-12 sm:h-16 items-center justify-center bg-black px-5">
          <span className="text-[11px] font-medium tracking-[0.2em] text-stone-400">
            MISSION 02 · {mission.titleEn}
          </span>
        </div>

        <div className="animate-mission-title mx-auto flex max-w-2xl flex-col items-center px-6 text-center">
          <h1 className="font-display text-5xl sm:text-7xl md:text-8xl font-black italic tracking-tight text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]">
            MISSION COMPLETE
          </h1>
          <div className="mt-2 text-sm sm:text-base font-medium text-stone-200">
            {mission.titleBn}
          </div>
          <div className="mt-4 h-px w-24 bg-[#d4af37]/75" />

          <div className="mt-5 flex flex-wrap items-baseline justify-center gap-x-6 gap-y-2 tabular-nums">
            <div className="text-center">
              <div className="font-display text-3xl sm:text-4xl font-bold text-[#f1dc8f] transition-transform duration-300">
                {mission.rewardTaka > 0 ? `+${formatCash(displayedCash)}` : 'CLAIMED'}
              </div>
              <div className="text-[10px] tracking-[0.14em] text-stone-400">
                {mission.rewardTaka > 0 ? 'ADDED TO BALANCE' : 'REPLAY'}
              </div>
            </div>
            <div className="text-center">
              <div className="font-display text-3xl sm:text-4xl font-bold text-emerald-300">
                +{mission.rewardXp}
              </div>
              <div className="text-[10px] tracking-[0.14em] text-stone-400">XP</div>
            </div>
            <div className="text-center">
              <div className="font-display text-3xl sm:text-4xl font-bold text-white">
                +{mission.rewardRep}
              </div>
              <div className="text-[10px] tracking-[0.14em] text-stone-400">REP</div>
            </div>
          </div>

          <p className="mt-3 text-xs text-stone-400 tabular-nums">
            {formatDuration(mission.elapsedSec)} · {mission.cluesFound}/{mission.cluesTotal} Clues
          </p>
        </div>

        <div className="flex h-20 items-center justify-center bg-black px-5">
          <button
            type="button"
            onClick={onDismissComplete}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[2px] bg-[#d4af37] px-8 py-2 text-xs font-bold tracking-[0.12em] text-[#090d14] transition-colors hover:bg-[#e1bf50] active:scale-[0.98]"
          >
            <span>CONTINUE</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // 2. Fullscreen Letterboxed 3D Cutscene Overlay (Bengali Subtitles + Skip)
  if (mission.cinematicActive) {
    return (
      <div className="pointer-events-auto absolute inset-0 z-40 flex flex-col justify-between bg-transparent">
        {/* Top Letterbox Bar */}
        <div className="flex h-12 sm:h-16 shrink-0 items-center justify-between bg-black/95 px-4 sm:px-8">
          <span className="truncate text-[10px] sm:text-[11px] font-medium tracking-[0.18em] text-stone-300">
            {mission.cutsceneLabel || 'MISSION 02 · THE MISSING BUS'}
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[38px] px-3 text-xs font-medium text-stone-300 transition-colors hover:text-white"
          >
            Skip · এড়িয়ে যান
          </button>
        </div>

        {/* Tap anywhere on the open viewport to advance to next camera shot */}
        <button
          type="button"
          onClick={onAdvance}
          className="flex-1 w-full cursor-pointer bg-transparent focus:outline-none"
          aria-label="Advance cinematic shot"
        />

        {/* Bottom Letterbox Bar + Natural Bengali Subtitles */}
        <div className="shrink-0 bg-black/95">
          <div className="h-0.5 w-full bg-stone-900">
            <div
              className="h-full bg-[#38bdf8] transition-[width] duration-150"
              style={{ width: `${Math.round(mission.cutsceneProgress * 100)}%` }}
            />
          </div>
          <div className="mx-auto flex min-h-[76px] sm:min-h-[88px] max-w-2xl flex-col items-center justify-center px-5 py-3 text-center">
            {mission.subtitle && (
              <>
                <span className={`text-[11px] font-semibold tracking-wide ${speakerTint(mission.subtitle.role)}`}>
                  {mission.subtitle.speaker}
                </span>
                <p className="mt-1 text-sm sm:text-base font-medium leading-snug text-white">
                  {mission.subtitle.bn}
                </p>
                <p className="mt-0.5 text-[11px] sm:text-xs text-stone-400">
                  {mission.subtitle.en}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. Interactive NPC Dialogue Card
  if (mission.dialogue) {
    return (
      <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-black/82 via-black/40 to-transparent px-4 pb-5 pt-10 sm:pb-8">
        <div className="w-full max-w-2xl rounded-xl border border-white/15 bg-[#090d14]/94 px-5 py-4 shadow-2xl">
          <div className="flex items-baseline justify-between gap-3">
            <span className={`text-xs sm:text-sm font-semibold ${speakerTint(mission.dialogue.role)}`}>
              {mission.dialogue.speaker}
            </span>
            <span className="text-[11px] text-stone-400 tabular-nums">
              {mission.dialogue.index}/{mission.dialogue.total}
            </span>
          </div>

          <p className="mt-2 text-sm sm:text-base font-medium leading-relaxed text-white">
            {mission.dialogue.bn}
          </p>
          <p className="mt-1 text-xs text-stone-400">{mission.dialogue.en}</p>

          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[38px] px-2 text-xs font-medium text-stone-400 hover:text-stone-200"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={onAdvance}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-sky-600 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-500 active:scale-[0.98]"
            >
              <span>{mission.dialogue.index >= mission.dialogue.total ? 'পরবর্তী' : 'চালিয়ে যান'}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Interactive 3-step Bus Repair Action (only when standing next to the bus)
  const shortObjective = (mission.objectiveEn || mission.objectiveBn).trim();
  return (
    <>
      {mission.nearRepairBus && mission.repairLabelBn && (
        <div className="pointer-events-auto absolute bottom-14 sm:bottom-16 left-1/2 z-30 -translate-x-1/2">
          <button
            type="button"
            onClick={onRepairStep}
            className="flex items-center gap-2.5 rounded-lg border border-emerald-400/60 bg-[#090d14]/90 px-4 py-2.5 text-xs font-semibold text-emerald-200 shadow-xl hover:bg-emerald-950/90 active:scale-95 transition-transform whitespace-nowrap"
          >
            <Wrench className="h-4 w-4 text-emerald-400" />
            <span>{mission.repairLabelBn}</span>
            <span className="text-[10.5px] text-stone-400 tabular-nums">
              {mission.repairStep}/{mission.repairTotal}
            </span>
          </button>
        </div>
      )}

      {/* Clean transparent blue bottom mission objective */}
      {shortObjective.length > 0 && (
        <div
          className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center px-6 ${
            isDriving ? 'bottom-16' : 'bottom-4 sm:bottom-5'
          }`}
          aria-live="polite"
        >
          <p className="max-w-[78vw] text-center text-[12px] sm:text-[13px] font-medium leading-snug tracking-[0.015em] text-[#58a6ff] [text-shadow:0_1px_4px_rgba(0,0,0,0.92),0_0_2px_rgba(0,0,0,0.85)]">
            {shortObjective}
          </p>
        </div>
      )}
    </>
  );
};
