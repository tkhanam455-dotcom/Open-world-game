import React from 'react';
import { Check, X } from 'lucide-react';
import { StreetFoodHudState, StreetFoodItemId } from '../game/types';

interface StreetFoodVendorOverlayProps {
  state: StreetFoodHudState | null;
  taka: number;
  health: number;
  maxHealth: number;
  energy: number;
  hunger: number;
  onOrder: (itemId: StreetFoodItemId) => void;
  onClose: () => void;
}

const FuchkaIllustration: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 44" fill="none" className={className} aria-hidden="true">
    <ellipse cx="26" cy="36" rx="19" ry="4.5" fill="#1c1917" opacity="0.55" />
    <path d="M8 29c2.5 6.5 33.5 6.5 36 0l-3.2-3H11.2L8 29z" fill="#e7e5e4" stroke="#a8a29e" strokeWidth="1.2" />
    <ellipse cx="26" cy="26" rx="14.8" ry="3.2" fill="#d6d3d1" />
    <circle cx="17.5" cy="22.5" r="5.4" fill="#d97706" stroke="#92400e" strokeWidth="1" />
    <circle cx="16.2" cy="20.7" r="1.4" fill="#fcd34d" opacity="0.7" />
    <circle cx="26.5" cy="23.2" r="5.6" fill="#ea8c1e" stroke="#92400e" strokeWidth="1" />
    <circle cx="25.2" cy="21.4" r="1.4" fill="#fde68a" opacity="0.75" />
    <circle cx="34.8" cy="22.4" r="5.2" fill="#c96a09" stroke="#78350f" strokeWidth="1" />
    <circle cx="22" cy="15.8" r="5.5" fill="#f59e0b" stroke="#92400e" strokeWidth="1" />
    <ellipse cx="22" cy="14" rx="2.4" ry="1.3" fill="#451a03" />
    <circle cx="21.4" cy="13.8" r="0.6" fill="#4ade80" />
    <circle cx="31" cy="16.2" r="5.3" fill="#e07b10" stroke="#92400e" strokeWidth="1" />
    <ellipse cx="31" cy="14.4" rx="2.2" ry="1.2" fill="#451a03" />
    <circle cx="26.5" cy="10.4" r="5.0" fill="#fbbf24" stroke="#b45309" strokeWidth="1" />
    <ellipse cx="26.5" cy="8.9" rx="2.1" ry="1.1" fill="#78350f" />
    <circle cx="25.8" cy="8.7" r="0.6" fill="#22c55e" />
    <circle cx="27.3" cy="9.0" r="0.5" fill="#ef4444" />
    {/* Small tamarind tok bowl */}
    <path d="M44 26h14l-1.8 6.8c-.7 2-9.7 2-10.4 0L44 26z" fill="#9a3412" stroke="#7c2d12" strokeWidth="1" />
    <ellipse cx="51" cy="26" rx="7" ry="2.2" fill="#451a03" />
    <ellipse cx="49.5" cy="25.5" rx="2.4" ry="0.7" fill="#78350f" opacity="0.8" />
  </svg>
);

const JilapiIllustration: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 44" fill="none" className={className} aria-hidden="true">
    <ellipse cx="32" cy="36.5" rx="20" ry="4" fill="#1c1917" opacity="0.55" />
    <ellipse cx="32" cy="31" rx="20" ry="6.2" fill="#e7e5e4" stroke="#a8a29e" strokeWidth="1.2" />
    <ellipse cx="32" cy="30.2" rx="16" ry="4.4" fill="#d6d3d1" />
    {/* Coiled syrupy jilapi */}
    <path
      d="M32 23c1.6 0 2.7 1.1 2.5 2.4-.2 1.8-2.4 2.7-4.4 2.3-3-.6-4.7-3.2-3.9-5.8 1-3.4 5-5.3 8.8-4.4 4.8 1.1 7.6 5.2 6.4 9.2-1.4 4.8-7.4 7.5-13 6.2-6.4-1.5-10-6.8-8.4-11.9 1.6-5.2 7.5-8.4 13.7-7.8 5.2.5 9.8 3.2 11.4 7.1"
      stroke="#9a3412"
      strokeWidth="6.2"
      strokeLinecap="round"
    />
    <path
      d="M32 23c1.6 0 2.7 1.1 2.5 2.4-.2 1.8-2.4 2.7-4.4 2.3-3-.6-4.7-3.2-3.9-5.8 1-3.4 5-5.3 8.8-4.4 4.8 1.1 7.6 5.2 6.4 9.2-1.4 4.8-7.4 7.5-13 6.2-6.4-1.5-10-6.8-8.4-11.9 1.6-5.2 7.5-8.4 13.7-7.8 5.2.5 9.8 3.2 11.4 7.1"
      stroke="#f97316"
      strokeWidth="4.2"
      strokeLinecap="round"
    />
    <path
      d="M27.5 18.6c2.6-2 6.8-2.2 10-.4M21.2 21.8c1-4 5.5-7 11-7.1M40.5 24.8c-.4 2.5-2.5 4.8-5.8 5.9"
      stroke="#fde047"
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.85"
    />
  </svg>
);

const ChaIllustration: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 44" fill="none" className={className} aria-hidden="true">
    {/* Rising steam */}
    <path d="M26 12c-1.4-2.2 1.4-4 0-6.2" stroke="#e7e5e4" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
    <path d="M32 10.5c-1.5-2.4 1.5-4.4 0-6.8" stroke="#fef3c7" strokeWidth="1.7" strokeLinecap="round" opacity="0.82" />
    <path d="M38 12.2c-1.4-2.1 1.4-3.9 0-6" stroke="#e7e5e4" strokeWidth="1.5" strokeLinecap="round" opacity="0.65" />
    {/* Saucer */}
    <ellipse cx="32" cy="36.5" rx="16.5" ry="3.8" fill="#1c1917" opacity="0.55" />
    <ellipse cx="32" cy="33.5" rx="15" ry="4" fill="#e7e5e4" stroke="#a8a29e" strokeWidth="1.2" />
    {/* Cup handle */}
    <path d="M40.5 20.5c4.2 0 5.5 2.4 5 5.2-.4 2.4-2.6 3.8-6 3.8" stroke="#b45309" strokeWidth="2.6" strokeLinecap="round" />
    {/* Clay/ceramic cha cup */}
    <path d="M21 17h22l-2.6 15.2c-.6 2.2-16.2 2.2-16.8 0L21 17z" fill="#c2631c" stroke="#7c2d12" strokeWidth="1.2" />
    <path d="M22.5 22h19" stroke="#9a3412" strokeWidth="1.2" opacity="0.65" />
    <ellipse cx="32" cy="17" rx="11" ry="3" fill="#d98a42" stroke="#9a3412" strokeWidth="1" />
    <ellipse cx="30" cy="16.5" rx="5.2" ry="1.2" fill="#f3c892" opacity="0.7" />
  </svg>
);

const DishIllustration: React.FC<{ id: StreetFoodItemId; className?: string }> = ({ id, className }) => {
  if (id === 'fuchka') return <FuchkaIllustration className={className} />;
  if (id === 'jilapi') return <JilapiIllustration className={className} />;
  return <ChaIllustration className={className} />;
};

export const StreetFoodVendorOverlay: React.FC<StreetFoodVendorOverlayProps> = ({
  state,
  taka,
  health,
  maxHealth,
  energy,
  hunger,
  onOrder,
  onClose,
}) => {
  if (!state || !state.open) return null;

  const isBusy = state.eatingItem !== null;
  const pct = Math.min(100, Math.max(0, Math.round(state.eatingProgress * 100)));

  return (
    <div className="pointer-events-auto absolute bottom-3 sm:bottom-5 left-1/2 z-30 w-[95%] max-w-2xl -translate-x-1/2">
      <div className="flex max-h-[54vh] sm:max-h-[58vh] flex-col overflow-hidden rounded-2xl border border-amber-500/45 bg-stone-950/94 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 px-3.5 py-2.5 sm:px-4">
          <div className="min-w-0">
            <h3 className="truncate text-sm sm:text-base font-bold text-amber-200">
              {state.vendorNameBn}
            </h3>
            <div className="truncate text-xs text-stone-400">
              <span>{state.vendorNameEn}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{state.locationBn}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center text-xs font-semibold tabular-nums">
              <span className="text-emerald-400">HP {Math.round(health)}/{maxHealth}</span>
              <span className="mx-1.5 text-stone-600" aria-hidden="true">·</span>
              <span className="text-amber-300">Energy {Math.round(energy)}%</span>
              <span className="mx-1.5 text-stone-600" aria-hidden="true">·</span>
              <span className="text-orange-300">Food {Math.round(hunger)}%</span>
              <span className="mx-1.5 text-stone-600" aria-hidden="true">·</span>
              <span className="text-white">৳{Math.round(taka)}</span>
            </div>
            <span className="sm:hidden text-xs font-bold text-emerald-300 tabular-nums whitespace-nowrap">
              ৳{Math.round(taka)}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close street food menu"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-stone-700 bg-stone-900 text-stone-200 transition-colors hover:border-amber-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile inline vitals strip */}
        <div className="flex sm:hidden items-center justify-between border-b border-stone-800/80 bg-stone-900/70 px-3.5 py-1.5 text-xs font-semibold tabular-nums">
          <span className="text-emerald-400">HP {Math.round(health)}/{maxHealth}</span>
          <span className="text-amber-300">Energy {Math.round(energy)}%</span>
          <span className="text-orange-300">Food {Math.round(hunger)}%</span>
        </div>

        {/* Scrollable body for compact landscape screens */}
        <div className="overflow-y-auto px-3.5 py-2.5 sm:px-4 sm:py-3 space-y-2.5">
          {/* Vendor dialogue / eating progress / restore feedback */}
          {state.eatingItem ? (
            <div className="rounded-xl border border-amber-500/35 bg-stone-900/90 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="font-semibold text-amber-200">
                  {state.eatingItem.kind === 'drink'
                    ? `${state.eatingItem.nameBn} পান করছেন...`
                    : `${state.eatingItem.nameBn} খাচ্ছেন...`}
                </span>
                <span className="text-xs font-semibold text-stone-300 tabular-nums">{pct}%</span>
              </div>
              <p className="mt-0.5 text-xs text-stone-300">{state.eatingItem.vendorServeLineBn}</p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-800">
                <div
                  className="h-full rounded-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ) : state.lastFeedback ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-stone-800/80 pb-2">
              <div className="text-xs sm:text-sm text-stone-200">
                <span className="font-semibold text-emerald-300">{state.lastFeedback.enjoyLineBn}</span>
                {state.lastFeedback.comboUnlocked && (
                  <span className="ml-1.5 font-semibold text-amber-300">
                    সব ৩টি খাবার চেখে দেখায় বোনাস +৳50!
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold tabular-nums whitespace-nowrap shrink-0">
                {state.lastFeedback.healthAdded === 0 &&
                state.lastFeedback.energyAdded === 0 &&
                state.lastFeedback.hungerAdded === 0 ? (
                  <span className="text-amber-300">Full · +{state.lastFeedback.xpAdded} XP</span>
                ) : (
                  <>
                    {state.lastFeedback.healthAdded > 0 && (
                      <span className="text-emerald-400">+{state.lastFeedback.healthAdded} HP</span>
                    )}
                    {state.lastFeedback.healthAdded > 0 &&
                      (state.lastFeedback.energyAdded > 0 || state.lastFeedback.hungerAdded > 0) && (
                        <span className="mx-1.5 text-stone-600" aria-hidden="true">·</span>
                      )}
                    {state.lastFeedback.energyAdded > 0 && (
                      <span className="text-amber-300">+{state.lastFeedback.energyAdded} Energy</span>
                    )}
                    {state.lastFeedback.energyAdded > 0 && state.lastFeedback.hungerAdded > 0 && (
                      <span className="mx-1.5 text-stone-600" aria-hidden="true">·</span>
                    )}
                    {state.lastFeedback.hungerAdded > 0 && (
                      <span className="text-orange-300">+{state.lastFeedback.hungerAdded} Food</span>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 border-b border-stone-800/80 pb-2 text-xs">
              <p className="text-stone-300 leading-snug">
                <span className="font-semibold text-stone-100">{state.greetingBn}</span>
                <span className="hidden sm:inline text-stone-400"> — {state.greetingEn}</span>
              </p>
              <span className="shrink-0 whitespace-nowrap font-semibold text-amber-300 tabular-nums">
                {state.comboCompleted ? 'All 3 tasted' : `${state.sampledIds.length}/3 tasted`}
              </span>
            </div>
          )}

          {/* 3 Menu Items: Fuchka, Jilapi, Cha */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {state.items.map((item) => {
              const canAfford = taka >= item.price;
              const isCurrent = state.eatingItem?.id === item.id;
              const tried = state.sampledIds.includes(item.id);
              const actionVerb = item.kind === 'drink' ? 'Drink' : 'Eat';

              return (
                <div
                  key={item.id}
                  className={`flex sm:flex-col items-center sm:items-stretch justify-between gap-3 sm:gap-2 rounded-xl border p-2.5 sm:p-3 transition-colors ${
                    isCurrent
                      ? 'border-amber-400 bg-amber-950/35'
                      : 'border-stone-800 bg-stone-900/85 hover:border-stone-700'
                  }`}
                >
                  <div className="flex sm:flex-col items-center sm:items-start gap-2.5 sm:gap-1.5 min-w-0 flex-1">
                    <div className="flex h-11 w-14 sm:h-12 sm:w-full shrink-0 items-center justify-center rounded-lg bg-stone-950/80">
                      <DishIllustration id={item.id} className="h-9 w-12 sm:h-10 sm:w-14" />
                    </div>
                    <div className="min-w-0 flex-1 sm:w-full">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-sm font-bold text-white">{item.nameBn}</span>
                        {tried && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-emerald-400 shrink-0">
                            <Check className="h-3 w-3" />
                            <span className="hidden sm:inline">Tried</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-stone-400 truncate">
                        {item.nameEn}
                      </div>
                      <div className="mt-1 text-xs font-semibold tabular-nums leading-tight">
                        <span className="text-emerald-400">+{item.healthGain} HP</span>
                        <span className="mx-1 text-stone-600" aria-hidden="true">·</span>
                        <span className="text-amber-300">+{item.energyGain} Energy</span>
                      </div>
                      <div className="hidden sm:block mt-0.5 text-[11px] text-stone-400 line-clamp-1">
                        {item.taglineEn}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy || !canAfford}
                    onClick={() => onOrder(item.id)}
                    className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-xl px-3.5 sm:w-full text-xs sm:text-sm font-bold tabular-nums transition-colors ${
                      canAfford && !isBusy
                        ? 'bg-amber-500 text-stone-950 hover:bg-amber-400 active:scale-[0.98]'
                        : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                    }`}
                  >
                    {isCurrent
                      ? item.kind === 'drink'
                        ? 'Sipping...'
                        : 'Eating...'
                      : canAfford
                        ? `${actionVerb} · ৳${item.price}`
                        : `Need ৳${item.price}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
