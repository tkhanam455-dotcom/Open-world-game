import React, { useState } from 'react';
import { Award, Backpack, CheckCircle2, Coins, Crosshair, Fish, Shirt, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/activities/activityCatalog';
import { WEAPON_CATALOG } from '../game/crimeData';
import { formatCash } from '../game/moneySystem';
import {
  CaughtFishRecord,
  InventoryItem,
  PLAYER_NAME,
  PlayerWardrobe,
  WardrobeSlot,
  WeaponId,
} from '../game/types';

interface InventoryWardrobeModalProps {
  open: boolean;
  taka: number;
  xp: number;
  level: number;
  xpToNext: number;
  wardrobe: PlayerWardrobe;
  inventory: InventoryItem[];
  fishCollection: CaughtFishRecord[];
  discoveredZones: string[];
  collectiblesFound: string[];
  achievementIds: string[];
  ownedWeaponIds?: WeaponId[];
  equippedWeaponId?: WeaponId;
  onClose: () => void;
  onEquipWardrobe: (slot: WardrobeSlot, value: string) => void;
  onEquipWeapon?: (weaponId: WeaponId) => void;
  onUseItem: (itemId: string) => void;
  onSellFish: (speciesId: string) => void;
  onSellAllFish: () => void;
  initialTab?: ModalTab;
  openTrigger?: number;
}

type ModalTab = 'wardrobe' | 'weapons' | 'fish' | 'progress';

export const InventoryWardrobeModal: React.FC<InventoryWardrobeModalProps> = ({
  open,
  taka,
  xp,
  level,
  xpToNext,
  wardrobe,
  inventory,
  fishCollection,
  discoveredZones,
  collectiblesFound,
  achievementIds,
  ownedWeaponIds = ['fists'],
  equippedWeaponId = 'fists',
  onClose,
  onEquipWardrobe,
  onEquipWeapon,
  onUseItem,
  onSellFish,
  onSellAllFish,
  initialTab = 'wardrobe',
  openTrigger = 0,
}) => {
  const [tab, setTab] = useState<ModalTab>(initialTab);

  React.useEffect(() => {
    if (open && openTrigger > 0) {
      setTab(initialTab);
    }
  }, [open, openTrigger, initialTab]);

  if (!open) return null;

  const gearItems = inventory.filter(
    (item) => item.itemKind === 'clothing' || item.itemKind === 'accessory',
  );
  const usableItems = inventory.filter(
    (item) => item.itemKind === 'consumable' || item.itemKind === 'vehicle_part',
  );
  const totalFishCount = fishCollection.reduce((acc, f) => acc + f.count, 0);
  const totalFishValue = fishCollection.reduce((acc, f) => acc + f.valueTaka * f.count, 0);
  const xpPct = Math.min(100, Math.round((xp / Math.max(1, xpToNext)) * 100));

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-stone-950/85 p-3 sm:p-5">
      <div className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-stone-700 bg-stone-900 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Backpack className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                <span className="font-display italic tracking-wide text-amber-300">{PLAYER_NAME}</span> · পোশাক ও প্রোফাইল
              </h2>
              <p className="text-xs text-stone-400 tabular-nums">
                Level {level} · {formatCash(taka)} · {ownedWeaponIds.length} Gear
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-700 bg-stone-800 p-1.5 text-stone-200 hover:bg-stone-700"
            aria-label="Close Wardrobe"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 border-b border-stone-800 bg-stone-950/60 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setTab('wardrobe')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
              tab === 'wardrobe' ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-300'
            }`}
          >
            <Shirt className="h-3.5 w-3.5" />
            <span>পোশাক ও ব্যাগ</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('weapons')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap tabular-nums ${
              tab === 'weapons' ? 'bg-[#d4af37] text-[#090d14]' : 'bg-stone-800 text-stone-300'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>Weapons ({ownedWeaponIds.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('fish')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap tabular-nums ${
              tab === 'fish' ? 'bg-sky-600 text-white' : 'bg-stone-800 text-stone-300'
            }`}
          >
            <Fish className="h-3.5 w-3.5" />
            <span>মাছ ({totalFishCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('progress')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
              tab === 'progress' ? 'bg-emerald-600 text-white' : 'bg-stone-800 text-stone-300'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            <span>অগ্রগতি · Stats</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === 'wardrobe' && (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-amber-300">
                    পোশাক ও অনুষঙ্গ · Outfits & Gear
                  </h3>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onEquipWardrobe('hat', 'none')}
                      className="text-stone-400 hover:text-white underline"
                    >
                      টুপি খুলুন
                    </button>
                    <button
                      type="button"
                      onClick={() => onEquipWardrobe('eyewear', 'none')}
                      className="text-stone-400 hover:text-white underline"
                    >
                      চশমা খুলুন
                    </button>
                  </div>
                </div>

                {/* Starter Outfit Always Available */}
                <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2.5">
                  <div>
                    <div className="text-sm font-bold text-white">স্ট্রিট গ্রিন টি-শার্ট (শুরু)</div>
                    <div className="text-xs text-stone-400">Street Green Starter Outfit</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEquipWardrobe('outfit', 'street_green')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                      wardrobe.outfit === 'street_green'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
                    }`}
                  >
                    {wardrobe.outfit === 'street_green' ? 'পরা আছে' : 'পরুন · Equip'}
                  </button>
                </div>

                {gearItems.length === 0 ? (
                  <p className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-xs text-stone-400">
                    নতুন পাঞ্জাবি, জার্সি, ক্যাপ, হেলমেট বা সানগ্লাস কিনতে উৎসব ফ্যাশন হাউস বা অটো ওয়ার্কশপ দোকানে যান।
                  </p>
                ) : (
                  gearItems.map((item) => {
                    const slot = item.wardrobeSlot ?? 'outfit';
                    const isEquipped =
                      item.equipValue !== undefined && wardrobe[slot] === item.equipValue;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2.5"
                      >
                        <div>
                          <div className="text-sm font-bold text-white">{item.nameBn}</div>
                          <div className="text-xs text-stone-400">{item.nameEn}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (item.equipValue) {
                              onEquipWardrobe(slot, isEquipped && slot !== 'outfit' ? 'none' : item.equipValue);
                            }
                          }}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                            isEquipped
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                          }`}
                        >
                          {isEquipped ? (slot === 'outfit' ? 'পরা আছে' : 'খুলুন · Remove') : 'পরুন · Equip'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Consumables & Vehicle Kits */}
              <div className="space-y-2 border-t border-stone-800 pt-3">
                <h3 className="text-xs font-bold text-sky-300">
                  খাবার ও গাড়ির কিট · Supplies & Kits
                </h3>
                {usableItems.length === 0 ? (
                  <p className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-xs text-stone-400">
                    ব্যাগে কোনো খাবার, অকটেন ক্যান বা রিপেয়ার টুলকিট নেই।
                  </p>
                ) : (
                  usableItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2.5"
                    >
                      <div>
                        <div className="text-sm font-bold text-white">
                          {item.nameBn} <span className="text-amber-300 tabular-nums">x{item.quantity}</span>
                        </div>
                        <div className="text-xs text-stone-400">{item.nameEn}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUseItem(item.id)}
                        className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500 whitespace-nowrap"
                      >
                        ব্যবহার · Use
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {tab === 'weapons' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#f1dc8f]">
                  Owned Armory Collection
                </h3>
                <span className="text-[11px] text-stone-400 tabular-nums">
                  {ownedWeaponIds.length} saved permanently
                </span>
              </div>
              {WEAPON_CATALOG.filter((w) => ownedWeaponIds.includes(w.id)).map((weapon) => {
                const isEq = equippedWeaponId === weapon.id;
                return (
                  <div
                    key={weapon.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                      isEq
                        ? 'border-[#d4af37]/70 bg-stone-900'
                        : 'border-stone-800 bg-stone-950/75'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ backgroundColor: weapon.accentHex ?? '#d4af37' }}
                        />
                        <span className="text-sm font-bold text-white truncate">{weapon.nameEn}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-stone-400 truncate">
                        {weapon.nameBn}
                        {weapon.visual ? ` · ${weapon.visual.finish} · ${weapon.visual.silhouette}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isEq || !onEquipWeapon}
                      onClick={() => onEquipWeapon?.(weapon.id)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                        isEq
                          ? 'bg-emerald-700 text-white cursor-default'
                          : 'bg-[#d4af37] text-[#090d14] hover:bg-[#e5c252]'
                      }`}
                    >
                      {isEq ? 'Equipped' : 'Equip'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'fish' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs text-stone-300">
                  ধরা মাছের মোট মূল্য:{' '}
                  <strong className="text-emerald-400 tabular-nums">৳{totalFishValue}</strong>
                </div>
                {fishCollection.length > 0 && (
                  <button
                    type="button"
                    onClick={onSellAllFish}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-400 whitespace-nowrap"
                  >
                    <Coins className="h-3.5 w-3.5" />
                    <span>সব মাছ বিক্রি করুন</span>
                  </button>
                )}
              </div>

              {fishCollection.length === 0 ? (
                <p className="rounded-xl border border-stone-800 bg-stone-950/60 p-4 text-xs text-stone-400">
                  এখনও কোনো মাছ ধরা হয়নি। বড় দীঘি, দক্ষিণ পুকুরপাড়, নদী ঘাট বা দক্ষিণ লেকে গিয়ে মাছ ধরুন।
                </p>
              ) : (
                <div className="space-y-2">
                  {fishCollection.map((fish) => (
                    <div
                      key={fish.speciesId}
                      className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 px-3.5 py-2.5"
                    >
                      <div>
                        <div className="text-sm font-bold text-white">
                          {fish.nameBn} <span className="text-amber-300 tabular-nums">x{fish.count}</span>
                        </div>
                        <div className="text-xs text-stone-400 tabular-nums">
                          {fish.nameEn} · {fish.rarity} · সর্বোচ্চ {fish.weightKg} kg
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSellFish(fish.speciesId)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 tabular-nums whitespace-nowrap"
                      >
                        বিক্রি +৳{fish.valueTaka}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'progress' && (
            <div className="space-y-4">
              {/* Level & XP Bar */}
              <div className="rounded-xl border border-stone-800 bg-stone-950/80 p-3.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-amber-300 tabular-nums">
                    <strong className="font-display italic tracking-wide text-white mr-1.5">{PLAYER_NAME}</strong>
                    লেভেল {level} · Level {level}
                  </span>
                  <span className="text-stone-300 tabular-nums">
                    {xp} / {xpToNext} XP
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-stone-800">
                  <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-stone-400 tabular-nums">
                  <span>আবিষ্কৃত এলাকা: {discoveredZones.length}</span>
                  <span>·</span>
                  <span>গোল্ডেন টোকেন: {collectiblesFound.length}/10</span>
                  <span>·</span>
                  <span>অ্যাচিভমেন্ট: {achievementIds.length}/{ACHIEVEMENTS.length}</span>
                </div>
              </div>

              {/* Achievements Checklist */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-emerald-300">অ্যাচিভমেন্টস · Achievements</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ACHIEVEMENTS.map((ach) => {
                    const unlocked = achievementIds.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs ${
                          unlocked
                            ? 'border-emerald-700/60 bg-emerald-950/40 text-emerald-100'
                            : 'border-stone-800 bg-stone-950/60 text-stone-400'
                        }`}
                      >
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            unlocked ? 'text-emerald-400' : 'text-stone-600'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="font-bold truncate">{ach.titleBn}</div>
                          <div className="text-[11px] opacity-80 truncate">{ach.titleEn}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
