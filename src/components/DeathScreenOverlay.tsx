import React from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { ArrestNoticeState, DeathScreenState, PLAYER_NAME } from '../game/types';

interface DeathScreenOverlayProps {
  deathScreen: DeathScreenState;
  arrestNotice: ArrestNoticeState | null;
  onDismissArrest: () => void;
}

export const DeathScreenOverlay: React.FC<DeathScreenOverlayProps> = ({
  deathScreen,
  arrestNotice,
  onDismissArrest,
}) => {
  return (
    <>
      {deathScreen.active && (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity duration-500"
          style={{
            background: `radial-gradient(circle at center, rgba(15, 4, 6, ${Math.min(
              0.72,
              deathScreen.fadeOpacity * 0.78,
            )}) 15%, rgba(69, 8, 12, ${Math.min(
              0.92,
              deathScreen.fadeOpacity,
            )}) 78%, rgba(5, 2, 3, 0.96) 100%)`,
          }}
          aria-live="assertive"
        >
          {deathScreen.phase !== 'fade' && (
            <div className="animate-death-headline relative flex flex-col items-center px-4 text-center">
              <div className="relative inline-block">
                <h1
                  className="select-none text-5xl sm:text-7xl md:text-8xl font-black tracking-tight text-red-700"
                  style={{
                    textShadow:
                      '0 4px 26px rgba(153, 27, 27, 0.95), 0 2px 0 #450a0a, 0 0 42px rgba(220, 38, 38, 0.45)',
                  }}
                >
                  মইরা গেছে
                </h1>
                {/* Stylized SVG Crimson Drip Marks */}
                <svg
                  viewBox="0 0 320 42"
                  className="mx-auto -mt-1.5 h-7 sm:h-9 w-56 sm:w-80 text-red-700"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M24 0h6v18c0 3-1.5 5-3 5s-3-2-3-5V0zm58 0h8v28c0 4-2 7-4 7s-4-3-4-7V0zm74 0h5v14c0 2.5-1.2 4-2.5 4s-2.5-1.5-2.5-4V0zm68 0h9v33c0 4.5-2.2 8-4.5 8s-4.5-3.5-4.5-8V0zm66 0h6v21c0 3.2-1.5 5.5-3 5.5s-3-2.3-3-5.5V0z" />
                </svg>
              </div>
              <p className="mt-3 text-xs sm:text-sm font-semibold tracking-wide text-stone-300">
                {PLAYER_NAME}-কে সিটি জেনারেল হাসপাতালে নেওয়া হচ্ছে...
              </p>
            </div>
          )}
        </div>
      )}

      {!deathScreen.active && arrestNotice?.active && (() => {
        const outcome = arrestNotice.outcome ?? 'arrested';
        const isWarning = outcome === 'warning';
        const isCitation = outcome === 'citation';
        const isDetained = outcome === 'detained';
        const borderCls = isWarning
          ? 'border-emerald-500/70'
          : isCitation
            ? 'border-amber-500/70'
            : isDetained
              ? 'border-orange-500/75'
              : 'border-rose-500/75';
        const iconBgCls = isWarning
          ? 'bg-emerald-900/80 text-emerald-200'
          : isCitation
            ? 'bg-amber-900/80 text-amber-200'
            : isDetained
              ? 'bg-orange-900/80 text-orange-200'
              : 'bg-rose-900/80 text-rose-200';
        const titleCls = isWarning
          ? 'text-emerald-300'
          : isCitation
            ? 'text-amber-300'
            : isDetained
              ? 'text-orange-300'
              : 'text-rose-300';
        const titleText = isWarning
          ? 'পুলিশের সতর্কবার্তা · WARNING'
          : isCitation
            ? 'তাৎক্ষণিক জরিমানা · CITATION'
            : isDetained
              ? 'সাময়িক আটক ও মুক্তি · DETAINED'
              : 'গ্রেপ্তার হয়েছেন · BUSTED';

        return (
          <div
            className={`pointer-events-auto fixed top-20 left-1/2 z-40 w-[92%] max-w-md -translate-x-1/2 rounded-xl border ${borderCls} bg-stone-950/95 p-3.5 text-stone-100 shadow-2xl`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconBgCls}`}
                >
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <div className={`text-sm sm:text-base font-extrabold tracking-tight ${titleCls}`}>
                    {titleText}
                  </div>
                  <div className="mt-0.5 text-xs text-stone-300">
                    কারণ: {arrestNotice.reasonBn}
                  </div>
                  <div className="mt-1 text-xs font-bold text-amber-300 tabular-nums">
                    {arrestNotice.fineTaka > 0
                      ? `জরিমানা: ৳${arrestNotice.fineTaka}`
                      : 'কোনো জরিমানা নেই · প্রথম সতর্কতা'}
                    {arrestNotice.noteBn ? ` · ${arrestNotice.noteBn}` : ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onDismissArrest}
                className="rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-stone-300 hover:bg-stone-800 hover:text-white"
                aria-label="Close Police Notice"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })()}
    </>
  );
};
