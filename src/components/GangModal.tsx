import React, { useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Edit3,
  Flag,
  Lock,
  Navigation,
  ShieldPlus,
  Swords,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { PLAYER_GANG_COLOR_SWATCHES, PLAYER_GANG_EMBLEMS } from '../game/crimeData';
import {
  CityGangId,
  CityGangInfo,
  GangSymbolId,
  GangSystemHudState,
  PLAYER_NAME,
  PlayerGangState,
  WaypointTarget,
} from '../game/types';

interface GangModalProps {
  open: boolean;
  taka: number;
  playerGang: PlayerGangState;
  cityGangs: CityGangInfo[];
  gangSystem: GangSystemHudState;
  onCreateGang: (name: string, emblem: string, colorHex: string) => void;
  onUpgradeCosmetic: () => void;
  onDismissCompanions: () => void;
  onStartTurfChallenge: (territoryId: string) => void;
  onCancelTurfChallenge: () => void;
  onTrackStoryMission: () => void;
  onReplayFirstMove?: () => void;
  onSetWaypoint: (target: WaypointTarget) => void;
  onClose: () => void;
}

const GangSymbolSvg: React.FC<{ symbolId: GangSymbolId; colorHex: string; accentHex: string }> = ({
  symbolId,
  colorHex,
  accentHex,
}) => (
  <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" aria-hidden="true">
    <rect x="2" y="2" width="32" height="32" rx="8" fill="#0c0a09" stroke={accentHex} strokeWidth="2" />
    {symbolId === 'leaf_shield' && (
      <>
        <path
          d="M18 7 L27 11 L25 22 L18 29 L11 22 L9 11 Z"
          fill={colorHex}
          stroke={accentHex}
          strokeWidth="1.4"
        />
        <path d="M18 11 Q23 16 18 24 Q13 16 18 11 Z" fill="#ecfdf5" />
      </>
    )}
    {symbolId === 'tiger_claw' && (
      <>
        <path d="M11 9 Q15 18 13 27" stroke={accentHex} strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <path d="M18 8 Q21 18 19 28" stroke={colorHex} strokeWidth="3.2" strokeLinecap="round" fill="none" />
        <path d="M25 9 Q27 18 24 27" stroke={accentHex} strokeWidth="2.8" strokeLinecap="round" fill="none" />
      </>
    )}
    {symbolId === 'thunder_wing' && (
      <path d="M20 7 L12 19 H17 L15 29 L25 16 H19 Z" fill={accentHex} stroke={colorHex} strokeWidth="1" />
    )}
  </svg>
);

const OWNER_META: Record<CityGangId, { labelBn: string; chipClass: string; dotClass: string }> = {
  green: {
    labelBn: 'গ্রিন স্কোয়াড',
    chipClass: 'border-emerald-500/60 bg-emerald-950 text-emerald-300',
    dotClass: 'bg-emerald-500',
  },
  red: {
    labelBn: 'রেড টাইগার্স',
    chipClass: 'border-red-500/60 bg-red-950 text-red-300',
    dotClass: 'bg-red-500',
  },
  yellow: {
    labelBn: 'ইয়েলো ফ্যালকনস',
    chipClass: 'border-yellow-500/60 bg-yellow-950 text-yellow-300',
    dotClass: 'bg-yellow-400',
  },
};

export const GangModal: React.FC<GangModalProps> = ({
  open,
  taka,
  playerGang,
  cityGangs,
  gangSystem,
  onCreateGang,
  onUpgradeCosmetic,
  onDismissCompanions,
  onStartTurfChallenge,
  onCancelTurfChallenge,
  onTrackStoryMission,
  onReplayFirstMove,
  onSetWaypoint,
  onClose,
}) => {
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(playerGang.name || 'গ্রিন স্কোয়াড');
  const [selectedEmblem, setSelectedEmblem] = useState(playerGang.emblem || PLAYER_GANG_EMBLEMS[0]);
  const [selectedColor, setSelectedColor] = useState(
    playerGang.colorHex || PLAYER_GANG_COLOR_SWATCHES[0].hex,
  );
  const [activeTab, setActiveTab] = useState<'crew' | 'territories' | 'story'>('crew');

  if (!open) return null;

  const totalTurfs = gangSystem.territories.length;
  const greenCount = gangSystem.counts.green;
  const storyPct = Math.round((gangSystem.completedStoryCount / Math.max(1, gangSystem.totalStoryCount)) * 100);

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-stone-950/90 p-3 sm:p-5">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-emerald-500/45 bg-stone-950 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-stone-900 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <GangSymbolSvg symbolId="leaf_shield" colorHex={playerGang.colorHex} accentHex="#4ade80" />
            <div className="min-w-0">
              <h2 className="truncate text-sm sm:text-base font-extrabold text-emerald-200">
                গ্যাং টেরিটরি ও স্কোয়াড · Gang Rivalry
              </h2>
              <p className="truncate text-[11px] text-stone-400">
                {PLAYER_NAME}-এর গ্রিন গ্যাং · এলাকা দখল {greenCount}/{totalTurfs} · সঙ্গী {playerGang.members.length}/{playerGang.maxMembers}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-700 bg-stone-800 p-2 text-stone-200 hover:bg-stone-700 shrink-0"
            aria-label="Close Gang Modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-stone-800 bg-stone-900/70 px-3 pt-2 gap-1.5">
          {[
            { id: 'crew' as const, label: 'ক্রু ও ৩ গ্যাং', icon: Users },
            { id: 'territories' as const, label: `এলাকা (${greenCount}/${totalTurfs})`, icon: Flag },
            {
              id: 'story' as const,
              label: `স্টোরি (${gangSystem.completedStoryCount}/${gangSystem.totalStoryCount})`,
              icon: gangSystem.rivalryUnlocked ? CheckCircle2 : Lock,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-t-lg border-x border-t px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                  selected
                    ? 'border-stone-700 bg-stone-950 text-emerald-300'
                    : 'border-transparent bg-transparent text-stone-400 hover:text-stone-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          {/* Rivalry Unlock Progress Strip (always visible when locked) */}
          {!gangSystem.rivalryUnlocked && gangSystem.activeStoryMission && (
            <div className="rounded-xl border border-amber-500/45 bg-amber-950/35 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                  <Lock className="h-3.5 w-3.5" />
                  <span>
                    টার্ফ প্রতিদ্বন্দ্বিতা আনলক: {gangSystem.completedStoryCount}/{gangSystem.totalStoryCount} স্টোরি মিশন
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onTrackStoryMission();
                    onClose();
                  }}
                  className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-stone-950 hover:bg-amber-400"
                >
                  <Navigation className="h-3 w-3" />
                  <span>গন্তব্য সেট করুন</span>
                </button>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${storyPct}%` }} />
              </div>
              <div className="text-[11px] text-stone-200">
                <strong className="text-amber-200">
                  মিশন {gangSystem.activeStoryMission.index}: {gangSystem.activeStoryMission.titleBn}
                </strong>{' '}
                — {gangSystem.activeStoryMission.objectiveBn}
              </div>
            </div>
          )}

          {/* TAB 1: CREW & 3 FACTIONS */}
          {activeTab === 'crew' && (
            <>
              <div className="rounded-xl border border-emerald-500/35 bg-stone-900/90 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-4 w-4 rounded-full border border-emerald-200 shrink-0"
                      style={{ backgroundColor: playerGang.colorHex }}
                    />
                    <div>
                      <div className="flex items-center gap-1.5 text-base font-extrabold text-stone-100">
                        <span>{playerGang.name}</span>
                        <span className="text-xs text-emerald-300">· {playerGang.emblem}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setNameInput(playerGang.name);
                            setSelectedEmblem(playerGang.emblem);
                            setSelectedColor(playerGang.colorHex);
                            setEditing((v) => !v);
                          }}
                          className="ml-1 rounded p-1 text-stone-400 hover:bg-stone-800 hover:text-emerald-300"
                          title="নাম ও প্রতীক পরিবর্তন"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="text-xs text-stone-400 tabular-nums">
                        লিডার: <strong className="text-emerald-200">{PLAYER_NAME}</strong> · পদমর্যাদা:{' '}
                        <strong className="text-amber-300">{playerGang.rankLabelBn}</strong> · সুনাম: {playerGang.reputation}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={playerGang.cosmeticTier >= 3 || taka < 180}
                    onClick={onUpgradeCosmetic}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap tabular-nums ${
                      playerGang.cosmeticTier >= 3
                        ? 'bg-emerald-900/60 text-emerald-300 cursor-default'
                        : taka >= 180
                          ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                          : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                    }`}
                  >
                    <ShieldPlus className="h-4 w-4" />
                    <span>
                      {playerGang.cosmeticTier >= 3
                        ? 'সর্বোচ্চ স্কোয়াড টিয়ার'
                        : 'আপগ্রেড (+২ স্লট) ৳১৮০'}
                    </span>
                  </button>
                </div>

                {editing && (
                  <div className="rounded-lg border border-stone-800 bg-stone-950 p-3 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <Crown className="h-3.5 w-3.5" />
                      <span>গ্রিন গ্যাংয়ের নাম ও প্রতীক কাস্টমাইজ করুন</span>
                    </div>
                    <input
                      type="text"
                      maxLength={28}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-1.5 text-xs text-stone-100 focus:border-emerald-400 focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {PLAYER_GANG_EMBLEMS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setSelectedEmblem(em)}
                          className={`rounded-md border px-2.5 py-1 text-[11px] font-bold ${
                            selectedEmblem === em
                              ? 'border-emerald-400 bg-emerald-500 text-stone-950'
                              : 'border-stone-700 bg-stone-900 text-stone-300'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PLAYER_GANG_COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() => setSelectedColor(sw.hex)}
                          className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                            selectedColor === sw.hex
                              ? 'border-white bg-stone-800 text-white'
                              : 'border-stone-700 bg-stone-900 text-stone-300'
                          }`}
                        >
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: sw.hex }} />
                          <span>{sw.label}</span>
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="rounded-md border border-stone-700 px-3 py-1 text-xs text-stone-300 hover:bg-stone-800"
                      >
                        বাতিল
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCreateGang(nameInput, selectedEmblem, selectedColor);
                          setEditing(false);
                        }}
                        className="rounded-md bg-emerald-500 px-3 py-1 text-xs font-bold text-stone-950 hover:bg-emerald-400"
                      >
                        সংরক্ষণ করুন
                      </button>
                    </div>
                  </div>
                )}

                {/* Active Companions */}
                <div className="border-t border-stone-800 pt-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-stone-300 mb-2 tabular-nums">
                    <span>সক্রিয় সঙ্গী ({playerGang.members.length}/{playerGang.maxMembers})</span>
                    {playerGang.members.length > 0 ? (
                      <button
                        type="button"
                        onClick={onDismissCompanions}
                        className="flex items-center gap-1 rounded-md border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] font-semibold text-stone-200 hover:bg-stone-700"
                      >
                        <UserMinus className="h-3 w-3" />
                        <span>সকলকে ছুটি দিন</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-emerald-300/90">গ্রিন সদস্যের পাশে গিয়ে [R] চাপুন (ফ্রি)</span>
                    )}
                  </div>
                  {playerGang.members.length === 0 ? (
                    <p className="text-xs text-stone-400">
                      এখনও কোনো সঙ্গী সাথে নেই। হোম ব্লকে গ্রিন স্কোয়াডের ছেলেদের কাছে গিয়ে [R] চেপে ফ্রি দলে নিন—তারা {PLAYER_NAME}-এর সাথে চলবে এবং প্রতিদ্বন্দ্বীদের বিরুদ্ধে রক্ষা করবে।
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {playerGang.members.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-stone-950 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-bold text-stone-100">{m.nameBn}</div>
                            <div className="text-[11px] text-stone-400">{m.personalityLabelBn}</div>
                          </div>
                          <span className="text-[11px] font-bold text-emerald-400 tabular-nums">
                            শক্তি {m.power}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 3 Factions Overview */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  শহরের ৩টি প্রধান গ্যাং ও আস্তানা
                </div>
                {cityGangs.map((g) => (
                  <div
                    key={g.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-stone-800 bg-stone-900/75 p-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <GangSymbolSvg symbolId={g.symbolId} colorHex={g.colorHex} accentHex={g.accentHex} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-stone-100">
                          <span>{g.nameBn}</span>
                          <span className="text-[11px] font-normal text-stone-400">· {g.nameEn}</span>
                          {g.isPlayerFaction && (
                            <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                              আপনার দল
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-400">
                          লিডার: {g.leaderNameBn} · আস্তানা: {g.hideoutNameBn}
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-300 tabular-nums">
                          দখলকৃত এলাকা: <strong className="text-amber-300">{gangSystem.counts[g.id]}টি</strong> · গ্যাং গাড়ি:{' '}
                          <span className="text-stone-400">{g.vehiclePlate}</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSetWaypoint({
                          x: g.turfX,
                          z: g.turfZ,
                          labelBn: g.hideoutNameBn,
                          labelEn: g.hideoutNameEn,
                        });
                        onClose();
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/60 bg-sky-950 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-900 whitespace-nowrap shrink-0"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      <span>আস্তানা</span>
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* TAB 2: TERRITORIES & CHALLENGES */}
          {activeTab === 'territories' && (
            <div className="space-y-2.5">
              {/* Ownership Summary Bar */}
              <div className="grid grid-cols-3 gap-2 text-center text-xs font-extrabold tabular-nums">
                <div className="rounded-lg border border-emerald-500/50 bg-emerald-950/60 py-2 text-emerald-300">
                  গ্রিন: {gangSystem.counts.green}
                </div>
                <div className="rounded-lg border border-red-500/50 bg-red-950/60 py-2 text-red-300">
                  রেড: {gangSystem.counts.red}
                </div>
                <div className="rounded-lg border border-yellow-500/50 bg-yellow-950/60 py-2 text-yellow-300">
                  ইয়েলো: {gangSystem.counts.yellow}
                </div>
              </div>

              {gangSystem.territories.map((t) => {
                const meta = OWNER_META[t.owner];
                const isGreen = t.owner === 'green';
                const canChallenge = !isGreen && gangSystem.rivalryUnlocked && !gangSystem.activeTurfEvent;
                return (
                  <div
                    key={t.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border p-3 ${
                      t.contested
                        ? 'border-white bg-stone-900'
                        : 'border-stone-800 bg-stone-900/75'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`h-2.5 w-2.5 rounded-sm ${meta.dotClass}`} />
                        <span className="text-sm font-bold text-stone-100">{t.nameBn}</span>
                        {t.isHideout && (
                          <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 border border-stone-700">
                            HQ
                          </span>
                        )}
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${meta.chipClass}`}>
                          {meta.labelBn}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-400 tabular-nums">
                        {isGreen
                          ? 'গ্রিন স্কোয়াডের নিরাপদ নিয়ন্ত্রণে আছে'
                          : `দখল পুরস্কার: ৳${t.rewardTaka} · +${t.rewardRep} সুনাম`}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSetWaypoint({
                            x: t.markerX,
                            z: t.markerZ,
                            labelBn: t.nameBn,
                            labelEn: t.nameEn,
                          });
                          onClose();
                        }}
                        className="flex items-center gap-1 rounded-lg border border-sky-500/60 bg-sky-950 px-2.5 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-900"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        <span>পথ</span>
                      </button>

                      {t.contested ? (
                        <button
                          type="button"
                          onClick={onCancelTurfChallenge}
                          className="flex items-center gap-1 rounded-lg bg-rose-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-600"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>বাতিল</span>
                        </button>
                      ) : !isGreen ? (
                        <button
                          type="button"
                          disabled={!canChallenge}
                          onClick={() => {
                            onStartTurfChallenge(t.id);
                            onClose();
                          }}
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                            canChallenge
                              ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                          }`}
                        >
                          {gangSystem.rivalryUnlocked ? (
                            <Swords className="h-3.5 w-3.5" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )}
                          <span>{gangSystem.rivalryUnlocked ? 'চ্যালেঞ্জ' : 'লকড'}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: 5 STORY MISSIONS */}
          {activeTab === 'story' && (
            <div className="space-y-2">
              <p className="text-xs text-stone-400">
                ৫টি সংক্ষিপ্ত স্টোরি মিশন সম্পন্ন করলে {PLAYER_NAME}-এর জন্য পূর্ণ গ্যাং টেরিটরি প্রতিদ্বন্দ্বিতা আনলক হবে।
              </p>
              {gangSystem.storyMissions.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border p-3 ${
                    m.completed
                      ? 'border-emerald-500/40 bg-emerald-950/25'
                      : m.active
                        ? 'border-amber-400/70 bg-amber-950/25'
                        : 'border-stone-800 bg-stone-900/50 opacity-75'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                        m.completed
                          ? 'bg-emerald-500 text-stone-950'
                          : m.active
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {m.completed ? <CheckCircle2 className="h-4 w-4" /> : m.index}
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-bold text-stone-100">
                        {m.titleBn}{' '}
                        <span className="text-[11px] font-normal text-stone-400">· {m.titleEn}</span>
                      </div>
                      <div className="text-[11px] text-stone-300">{m.objectiveBn}</div>
                      <div className="mt-0.5 text-[10px] font-bold text-emerald-300 tabular-nums">
                        পুরস্কার: ৳{m.rewardTaka}
                      </div>
                    </div>
                  </div>
                  {m.active && !m.completed && (
                    <button
                      type="button"
                      onClick={() => {
                        onTrackStoryMission();
                        onClose();
                      }}
                      className="flex items-center justify-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      <span>গন্তব্য</span>
                    </button>
                  )}
                  {m.id === 'story_01_block' && m.completed && onReplayFirstMove && (
                    <button
                      type="button"
                      onClick={() => {
                        onReplayFirstMove();
                        onClose();
                      }}
                      className="flex min-h-[36px] items-center justify-center rounded-lg border border-emerald-500/60 bg-emerald-950/40 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-900/60 whitespace-nowrap shrink-0"
                    >
                      পুনরায় খেলুন · Replay
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
