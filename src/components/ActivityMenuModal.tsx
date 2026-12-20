import React, { useState } from 'react';
import { Check, Compass, MapPin, Play, Sparkles, X } from 'lucide-react';
import { ACTIVITY_CATALOG, ACTIVITY_CATEGORIES } from '../game/activities/activityCatalog';
import { ActivityCategoryId, FootballMode, WaypointTarget } from '../game/types';

interface ActivityMenuModalProps {
  open: boolean;
  completedActivities: string[];
  collectiblesFound: string[];
  onClose: () => void;
  onStartActivity: (activityId: string, footballMode?: FootballMode) => void;
  onSetWaypoint: (target: WaypointTarget) => void;
}

const FOOTBALL_MODES: { id: FootballMode; label: string }[] = [
  { id: 'practice', label: 'Practice' },
  { id: '1v1', label: '1v1' },
  { id: '3v3', label: '3v3' },
  { id: '5v5', label: '5v5' },
  { id: '7v7', label: '7v7' },
];

export const ActivityMenuModal: React.FC<ActivityMenuModalProps> = ({
  open,
  completedActivities,
  collectiblesFound,
  onClose,
  onStartActivity,
  onSetWaypoint,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | ActivityCategoryId>('all');
  const [footballMode, setFootballMode] = useState<FootballMode>('3v3');

  if (!open) return null;

  const filtered =
    selectedCategory === 'all'
      ? ACTIVITY_CATALOG
      : ACTIVITY_CATALOG.filter((item) => item.category === selectedCategory);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-stone-950/85 p-3 sm:p-5">
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-700 bg-stone-900 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                শহরের কার্যক্রম · Open-World Activities
              </h2>
              <p className="text-xs text-stone-400">
                স্ট্রিট ফুড, ফুটবল, মাছ ধরা, রেসিং, ট্যাক্সি, ডেলিভারি, পার্কিং ও ফটোগ্রাফি · সম্পন্ন{' '}
                <span className="tabular-nums text-amber-300">{completedActivities.length}</span>টি
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-700 bg-stone-800 p-1.5 text-stone-200 hover:bg-stone-700"
            aria-label="Close Activities"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-stone-800 bg-stone-950/60 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-emerald-600 text-white'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            সবগুলো · All
          </button>
          {ACTIVITY_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {cat.labelBn} · {cat.labelEn}
            </button>
          ))}
        </div>

        {/* Football Match Size Selector (Shown for All or Sports) */}
        {(selectedCategory === 'all' || selectedCategory === 'sports') && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-stone-950/40 px-4 py-2 text-xs">
            <span className="font-bold text-emerald-300">ফুটবল ম্যাচ ফরম্যাট · Match Mode:</span>
            <div className="flex items-center gap-1">
              {FOOTBALL_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFootballMode(m.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    footballMode === m.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Activity Cards List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {filtered.map((item) => {
            const isDone = completedActivities.includes(item.id);
            const isTokenHunt = item.id === 'explore_golden_tokens';

            return (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-950/75 p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-white truncate">
                      {item.titleBn}
                    </h3>
                    {isDone && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 shrink-0">
                        <Check className="h-3.5 w-3.5" />
                        সম্পন্ন
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-stone-400">
                    <span>{item.locationBn}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{item.difficulty}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {item.category === 'street_food' ? (
                      <span className="text-orange-300 font-bold tabular-nums">৳15–৳30 · HP &amp; Energy</span>
                    ) : (
                      <span className="text-emerald-400 font-bold tabular-nums">+৳{item.rewardTaka}</span>
                    )}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="text-amber-300 font-bold tabular-nums">+{item.rewardXp} XP</span>
                    {isTokenHunt && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="text-amber-300 font-bold tabular-nums">
                          {collectiblesFound.length}/10 সংগৃহীত
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-stone-300 leading-relaxed">{item.shortDesc}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onSetWaypoint({
                        x: item.x,
                        z: item.z,
                        labelBn: item.locationBn,
                        labelEn: item.locationEn,
                      });
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-200 hover:border-sky-400 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <MapPin className="h-3.5 w-3.5 text-sky-400" />
                    <span>গন্তব্য</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onStartActivity(
                        item.id,
                        item.category === 'sports' ? footballMode : undefined,
                      );
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
                  >
                    {item.category === 'exploration' ? (
                      <Sparkles className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current" />
                    )}
                    <span>শুরু করুন · Start</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
