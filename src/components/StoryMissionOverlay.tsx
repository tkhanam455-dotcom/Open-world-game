import React, { useEffect, useState } from 'react';
import { ChevronRight, Shield, Swords } from 'lucide-react';
import { formatCash } from '../game/moneySystem';
import { StoryMissionHudState } from '../game/types';

interface StoryMissionOverlayProps {
  mission: StoryMissionHudState;
  photoModeActive: boolean;
  isDriving?: boolean;
  onAdvanceDialogue: () => void;
  onSkipDialogue: () => void;
  onSelectChoice: (choiceId: string) => void;
  onAbandon: () => void;
  onDismissComplete: () => void;
}

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function speakerColor(role: 'green' | 'player' | 'red'): string {
  if (role === 'green') return 'text-emerald-300';
  if (role === 'red') return 'text-rose-300';
  return 'text-amber-300';
}

export const StoryMissionOverlay: React.FC<StoryMissionOverlayProps> = ({
  mission,
  photoModeActive,
  isDriving = false,
  onAdvanceDialogue,
  onSkipDialogue,
  onSelectChoice,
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
    const duration = 900;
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

  // 1. Cinematic Mission Intro
  if (mission.phase === 'intro') {
    return (
      <div className="pointer-events-auto absolute inset-0 z-40 flex flex-col justify-between bg-gradient-to-b from-black/80 via-black/20 to-black/88">
        {/* Top Letterbox Bar */}
        <div className="flex h-12 sm:h-16 items-center justify-between bg-black px-5 sm:px-8">
          <span className="text-[11px] font-medium tracking-[0.18em] text-stone-400">
            MISSION 01
          </span>
          <button
            type="button"
            onClick={onSkipDialogue}
            className="min-h-[40px] px-3 text-xs font-medium text-stone-300 transition-colors hover:text-white"
          >
            Skip
          </button>
        </div>

        {/* Center-Lower Title Reveal */}
        <div className="animate-mission-title mx-auto mb-auto mt-auto flex max-w-2xl flex-col items-center px-6 text-center">
          <h1 className="font-display text-5xl sm:text-7xl md:text-8xl font-black italic tracking-tight text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]">
            {mission.titleEn}
          </h1>
          <div className="mt-3 h-px w-20 bg-[#d4af37]/80" />
        </div>

        {/* Bottom Letterbox Bar + Continue */}
        <div className="flex flex-col bg-black">
          <div className="h-0.5 w-full bg-stone-900">
            <div
              className="h-full bg-[#d4af37] transition-[width] duration-100"
              style={{ width: `${Math.round(mission.introProgress * 100)}%` }}
            />
          </div>
          <div className="flex h-16 sm:h-20 items-center justify-center px-5">
            <button
              type="button"
              onClick={onAdvanceDialogue}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-[2px] bg-[#d4af37] px-7 py-2 text-xs font-bold tracking-[0.12em] text-[#090d14] transition-colors hover:bg-[#e1bf50] active:scale-[0.98]"
            >
              <span>BEGIN</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Cinematic Mission Completed Screen
  if (mission.phase === 'completed') {
    return (
      <div className="pointer-events-auto absolute inset-0 z-40 flex flex-col justify-between bg-gradient-to-b from-black/82 via-black/30 to-black/90">
        <div className="flex h-12 sm:h-16 items-center justify-center bg-black px-5">
          <span className="text-[11px] font-medium tracking-[0.2em] text-stone-400">
            {mission.titleEn.toUpperCase()}
          </span>
        </div>

        <div className="animate-mission-title mx-auto flex max-w-2xl flex-col items-center px-6 text-center">
          <h1 className="font-display text-5xl sm:text-7xl md:text-8xl font-black italic tracking-tight text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]">
            MISSION COMPLETE
          </h1>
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
            {formatDuration(mission.elapsedSec)}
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

  const shortObjective = (mission.objectiveEn || mission.objectiveBn).trim();
  const showBottomObjective =
    mission.phase !== 'outro_dialogue' &&
    !mission.dialogue &&
    !mission.choice &&
    shortObjective.length > 0;

  return (
    <>
      {/* 3. Active Mission Instruction: Small, compact clean blue text near bottom with transparent background and no box/border */}
      {showBottomObjective && (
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

      {/* 4. Interactive Dialogue Panel */}
      {mission.dialogue && (
        <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-5 pt-10 sm:pb-8">
          <div className="w-full max-w-2xl rounded-xl border border-stone-700/80 bg-stone-950/94 px-5 py-4 shadow-2xl backdrop-blur-md">
            <div className="flex items-baseline justify-between gap-3">
              <span className={`text-xs sm:text-sm font-extrabold ${speakerColor(mission.dialogue.role)}`}>
                {mission.dialogue.speaker}
              </span>
              <span className="text-[11px] font-semibold text-stone-400 tabular-nums">
                {mission.dialogue.index}/{mission.dialogue.total}
              </span>
            </div>

            <p className="mt-2 text-sm sm:text-base font-medium leading-relaxed text-white">
              {mission.dialogue.bn}
            </p>
            <p className="mt-1 text-xs sm:text-sm leading-snug text-stone-400">
              {mission.dialogue.en}
            </p>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-stone-800 pt-3">
              <button
                type="button"
                onClick={onSkipDialogue}
                className="min-h-[40px] px-2 text-xs font-semibold text-stone-400 transition-colors hover:text-stone-200"
              >
                Skip · এড়িয়ে যান
              </button>
              <button
                type="button"
                onClick={onAdvanceDialogue}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-500 px-5 py-2 text-xs sm:text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-400 active:scale-[0.98]"
              >
                <span>
                  {mission.dialogue.index >= mission.dialogue.total
                    ? 'পরবর্তী · Next'
                    : 'চালিয়ে যান · Continue'}
                </span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Confrontation Choice / Peaceful Negotiation Panel */}
      {mission.choice && (
        <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-black/88 via-black/55 to-transparent px-4 pb-5 pt-10 sm:pb-8">
          <div className="w-full max-w-2xl rounded-xl border border-stone-700/85 bg-stone-950/95 px-5 py-4 shadow-2xl backdrop-blur-md">
            {mission.choice.speaker && (
              <div className={`text-xs sm:text-sm font-extrabold ${speakerColor(mission.choice.speakerRole ?? 'red')}`}>
                {mission.choice.speaker}
              </div>
            )}
            <p className="mt-1 text-sm sm:text-base font-semibold leading-relaxed text-white">
              {mission.choice.promptBn}
            </p>
            <p className="mt-0.5 text-xs sm:text-sm text-stone-400">
              {mission.choice.promptEn}
            </p>

            {mission.choice.feedbackBn && (
              <div className="mt-2.5 rounded-lg border border-amber-500/40 bg-amber-950/35 px-3 py-2 text-xs text-amber-200">
                <div>{mission.choice.feedbackBn}</div>
                {mission.choice.feedbackEn && (
                  <div className="text-[11px] text-amber-300/80">{mission.choice.feedbackEn}</div>
                )}
              </div>
            )}

            <div className="mt-3.5 grid gap-2 sm:grid-cols-1">
              {mission.choice.options.map((opt) => {
                const isEmerald = opt.tone === 'emerald';
                const isAmber = opt.tone === 'amber';
                const toneClasses = isEmerald
                  ? 'border-emerald-500/55 bg-emerald-950/30 hover:bg-emerald-900/45 text-emerald-100'
                  : isAmber
                    ? 'border-amber-500/55 bg-amber-950/30 hover:bg-amber-900/45 text-amber-100'
                    : 'border-stone-700 bg-stone-900/70 hover:bg-stone-800 text-stone-100';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectChoice(opt.id)}
                    className={`flex min-h-[52px] w-full items-start gap-3 rounded-lg border px-4 py-2.5 text-left transition-colors active:scale-[0.99] ${toneClasses}`}
                  >
                    {isEmerald && <Shield className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />}
                    {isAmber && <Swords className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-bold leading-snug">
                        {opt.labelBn} <span className="font-normal opacity-75">· {opt.labelEn}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] sm:text-xs opacity-90">{opt.descBn}</div>
                    </div>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 opacity-70" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
