import React, { useState } from 'react';
import { Camera, Image as ImageIcon, SlidersHorizontal, X } from 'lucide-react';
import { PHOTO_FILTERS } from '../game/activities/activityCatalog';
import { ActiveActivityHudState, PhotoFilterId, SavedPhotoEntry } from '../game/types';

interface PhotoModeOverlayProps {
  photoModeActive: boolean;
  albumOpen: boolean;
  activeActivity: ActiveActivityHudState | null;
  photosCount: number;
  savedPhotos: SavedPhotoEntry[];
  onSetConfig: (opts: { filter?: PhotoFilterId; fov?: number; dof?: number }) => void;
  onCapture: () => void;
  onOpenAlbum: (open: boolean) => void;
  onClosePhotoMode: () => void;
}

export const PhotoModeOverlay: React.FC<PhotoModeOverlayProps> = ({
  photoModeActive,
  albumOpen,
  activeActivity,
  photosCount,
  savedPhotos,
  onSetConfig,
  onCapture,
  onOpenAlbum,
  onClosePhotoMode,
}) => {
  const [flash, setFlash] = useState(false);

  const photoState = activeActivity?.photography;
  const currentFilter: PhotoFilterId = photoState?.filter ?? 'natural';
  const currentFov = photoState?.fov ?? 54;
  const currentDof = photoState?.dofBlur ?? 0;

  const handleSnap = () => {
    setFlash(true);
    onCapture();
    window.setTimeout(() => setFlash(false), 180);
  };

  return (
    <>
      {photoModeActive && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-4 sm:p-6">
          {/* Shutter Flash */}
          {flash && <div className="pointer-events-none absolute inset-0 z-40 bg-white/75" />}

          {/* Rule-of-Thirds Viewfinder Guides */}
          <div className="pointer-events-none absolute inset-8 sm:inset-14 border border-white/25">
            <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/15" />
            <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/15" />
            <div className="absolute top-1/3 left-0 right-0 h-px bg-white/15" />
            <div className="absolute top-2/3 left-0 right-0 h-px bg-white/15" />
          </div>

          {/* Top Bar: Subject Indicator (only when detected) + Close */}
          <div className="pointer-events-auto relative z-10 flex items-center justify-between gap-2">
            <div>
              {photoState?.nearestSubjectBn && (
                <div className="rounded-[2px] border border-white/15 bg-[#080c13]/72 px-2.5 py-1 text-[11px] font-medium shadow-lg">
                  <span className={photoState.inFrame ? 'text-emerald-300' : 'text-stone-200'}>
                    {photoState.nearestSubjectBn}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAlbum(true)}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/20 bg-[#080c13]/75 px-3 py-1.5 text-[11px] font-semibold text-stone-100 hover:border-[#d4af37] whitespace-nowrap tabular-nums"
              >
                <ImageIcon className="h-3.5 w-3.5 text-sky-400" />
                <span>{photosCount}</span>
              </button>
              <button
                type="button"
                onClick={onClosePhotoMode}
                className="inline-flex items-center gap-1 rounded-[2px] border border-rose-400/60 bg-[#1a0b0f]/80 px-2.5 py-1.5 text-[11px] font-semibold text-rose-100 hover:bg-rose-900 whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                <span>Close</span>
              </button>
            </div>
          </div>

          {/* Bottom Camera Controls */}
          <div className="pointer-events-auto relative z-10 mx-auto w-full max-w-2xl rounded-2xl border border-stone-700 bg-stone-950/92 p-3.5 text-stone-100 shadow-2xl space-y-3">
            {/* Filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {PHOTO_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onSetConfig({ filter: f.id })}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap shrink-0 ${
                    currentFilter === f.id
                      ? 'bg-amber-500 text-stone-950'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {f.labelBn}
                </button>
              ))}
            </div>

            {/* Sliders + Shutter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-1 min-w-[160px] items-center gap-2 text-xs">
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                <span className="text-stone-300 whitespace-nowrap">জুম (FOV)</span>
                <input
                  type="range"
                  min={28}
                  max={82}
                  value={currentFov}
                  onChange={(e) => onSetConfig({ fov: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />
                <span className="w-8 text-right tabular-nums text-stone-300">{currentFov}°</span>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-stone-300 whitespace-nowrap">ব্লার</span>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={1}
                  value={currentDof}
                  onChange={(e) => onSetConfig({ dof: Number(e.target.value) })}
                  className="w-20 accent-sky-400"
                />
              </div>

              <button
                type="button"
                onClick={handleSnap}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-lg hover:bg-emerald-500 active:scale-95 whitespace-nowrap shrink-0"
              >
                <Camera className="h-4 w-4" />
                <span>ছবি তুলুন · Capture</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Album Modal */}
      {albumOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-stone-950/90 p-3 sm:p-5">
          <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-700 bg-stone-900 text-stone-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-5 w-5 text-sky-400" />
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  সিটি ফটো অ্যালবাম · Saved Snapshots ({savedPhotos.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onOpenAlbum(false)}
                className="rounded-lg border border-stone-700 bg-stone-800 p-1.5 text-stone-200 hover:bg-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {savedPhotos.length === 0 ? (
                <p className="rounded-xl border border-stone-800 bg-stone-950/60 p-6 text-center text-xs text-stone-400">
                  এখনও কোনো ছবি তোলা হয়নি। ফটো মোড খুলে Capture বাটনে চাপ দিন।
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {savedPhotos.map((entry) => (
                    <div
                      key={entry.id}
                      className="overflow-hidden rounded-xl border border-stone-800 bg-stone-950"
                    >
                      <div className="aspect-video w-full overflow-hidden bg-stone-900">
                        <img
                          src={entry.dataUrl}
                          alt={entry.titleEn}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-2.5">
                        <div className="truncate text-xs font-bold text-white">{entry.titleBn}</div>
                        <div className="mt-0.5 text-[11px] text-stone-400 tabular-nums">
                          {entry.filter} · {entry.takenAt}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
