import React from 'react';
import { MessageCircle, ShoppingBag, X } from 'lucide-react';
import { matchFamiliarContact } from '../game/phoneData';
import { ShopItem } from '../game/types';
import { ContactAvatar } from './ContactAvatar';

interface ShopAndDialogueOverlayProps {
  taka: number;
  activeShop: {
    titleBn: string;
    titleEn: string;
    items: ShopItem[];
  } | null;
  activeDialogue: {
    speaker: string;
    bn: string;
    en: string;
  } | null;
  onOpenChatWithContact?: (contactId: string) => void;
  onBuyItem: (item: ShopItem) => void;
  onCloseShop: () => void;
}

export const ShopAndDialogueOverlay: React.FC<ShopAndDialogueOverlayProps> = ({
  taka,
  activeShop,
  activeDialogue,
  onOpenChatWithContact,
  onBuyItem,
  onCloseShop,
}) => {
  const matchedContact = activeDialogue
    ? matchFamiliarContact(activeDialogue.speaker)
    : null;

  return (
    <>
      {/* NPC Conversation Banner */}
      {activeDialogue && !activeShop && (
        <div className="pointer-events-none absolute bottom-20 sm:bottom-10 left-1/2 z-30 w-[88%] max-w-md -translate-x-1/2">
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/15 bg-[#090d14]/88 px-3.5 py-2.5 text-stone-100 shadow-2xl">
            {matchedContact && (
              <ContactAvatar
                contact={matchedContact}
                sizeClass="h-10 w-10"
                textClass="text-xs"
                ringClass="border border-white/20"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-amber-300 truncate">
                {activeDialogue.speaker}
              </div>
              <div className="mt-0.5 text-[13px] sm:text-sm font-medium leading-snug text-white">
                {activeDialogue.bn}
              </div>
            </div>
            {matchedContact && onOpenChatWithContact && (
              <button
                type="button"
                onClick={() => onOpenChatWithContact(matchedContact.id)}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-600/85 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-500 active:scale-95 transition-transform"
                aria-label={`Message ${matchedContact.nameEn}`}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>মেসেজ</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bangladeshi Shop / Tea Stall Ordering Modal */}
      {activeShop && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-stone-950/75 p-3 sm:p-4">
          <div className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-amber-600/50 bg-stone-900 p-4 text-stone-100 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-stone-800 pb-2.5">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-amber-400" />
                <div>
                  <h3 className="text-base font-bold text-amber-200">{activeShop.titleBn}</h3>
                  <p className="text-xs text-stone-400">{activeShop.titleEn}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="rounded-lg bg-emerald-950 px-2.5 py-1 text-xs font-bold text-emerald-300 tabular-nums">
                  ৳{taka}
                </span>
                <button
                  type="button"
                  onClick={onCloseShop}
                  className="rounded-lg bg-stone-800 p-1 text-stone-300 hover:bg-stone-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {activeShop.items.map((item) => {
                const canAfford = taka >= item.price;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/70 px-3 py-2.5"
                  >
                    <div>
                      <div className="text-sm font-bold text-stone-100">
                        {item.nameBn} · <span className="text-stone-300 font-medium">{item.nameEn}</span>
                      </div>
                      <div className="text-[11px] text-stone-400">
                        {item.description}
                        {((item.healthGain ?? 0) > 0 || item.energyGain > 0 || item.hungerGain > 0) && (
                          <span className="ml-1 text-emerald-300/90 tabular-nums">
                            (
                            {[
                              (item.healthGain ?? 0) > 0 ? `+${item.healthGain} HP` : null,
                              item.energyGain > 0 ? `+${item.energyGain} Energy` : null,
                              item.hungerGain > 0 ? `+${item.hungerGain} Food` : null,
                            ]
                              .filter(Boolean)
                              .join(', ')}
                            )
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyItem(item)}
                      className="ml-3 shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-stone-950 hover:bg-amber-400 disabled:opacity-40 tabular-nums"
                    >
                      Buy ৳{item.price}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
