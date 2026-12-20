import React, { useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Car, Check, Repeat2, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { getVehicleCatalogEntry, VEHICLE_CATALOG } from '../game/vehicleCatalog';
import { PersonalGarageHudState, PLAYER_NAME, VehicleVariantName } from '../game/types';

interface PersonalGarageModalProps {
  state: PersonalGarageHudState;
  unlockedVehicles: VehicleVariantName[];
  onClose: () => void;
  onTakeOut: (bayIndex: 0 | 1) => void;
  onReturnToBay: (bayIndex: 0 | 1) => void;
  onStoreCurrent: (bayIndex: 0 | 1) => void;
  onReplaceVehicle: (bayIndex: 0 | 1, variantName: VehicleVariantName) => void;
}

export const PersonalGarageModal: React.FC<PersonalGarageModalProps> = ({
  state,
  unlockedVehicles,
  onClose,
  onTakeOut,
  onReturnToBay,
  onStoreCurrent,
  onReplaceVehicle,
}) => {
  const [pickingBay, setPickingBay] = useState<0 | 1 | null>(null);

  const ownedOptions = useMemo(() => {
    const ownedSet = new Set<VehicleVariantName>(unlockedVehicles);
    for (const bay of state.bays) {
      if (bay.vehicle) ownedSet.add(bay.vehicle.variantName);
    }
    return VEHICLE_CATALOG.filter((entry) => ownedSet.has(entry.variantName));
  }, [unlockedVehicles, state.bays]);

  if (!state.open) return null;

  const activeEntry = state.activeVehicleVariant ? getVehicleCatalogEntry(state.activeVehicleVariant) : null;
  const otherBayVariant =
    pickingBay !== null ? state.bays[pickingBay === 0 ? 1 : 0]?.vehicle?.variantName ?? null : null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#06090f]/82 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`${PLAYER_NAME}'s Personal Two-Car Garage`}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0d131d] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/12 text-emerald-300">
              <Car className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                <span className="text-emerald-300">{PLAYER_NAME}</span>&apos;s Personal Garage
              </h2>
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>2 Vehicle Bays · Saved Permanently</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPickingBay(null);
              onClose();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-200 transition hover:bg-slate-700 active:scale-95"
            aria-label="Close Garage"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {pickingBay === null ? (
            <>
              {activeEntry && (
                <div className="mb-3.5 flex items-center justify-between rounded-xl border border-sky-500/25 bg-sky-500/8 px-3.5 py-2.5 text-xs text-sky-100">
                  <div className="min-w-0 truncate">
                    <span className="font-semibold text-sky-300">Current Vehicle:</span>{' '}
                    <span className="font-bold">{activeEntry.nameEn}</span>
                  </div>
                  <span className="shrink-0 pl-2 text-[11px] text-sky-300/90">Choose a bay below to store</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {state.bays.map((bay) => {
                  const v = bay.vehicle;
                  const entry = v ? getVehicleCatalogEntry(v.variantName) : null;
                  const isCurrentAlreadyInOtherBay = Boolean(
                    state.activeVehicleVariant &&
                      state.bays[bay.index === 0 ? 1 : 0]?.vehicle?.variantName === state.activeVehicleVariant,
                  );

                  return (
                    <div
                      key={bay.index}
                      className="flex flex-col justify-between rounded-xl border border-slate-700/80 bg-[#121a28] p-4"
                    >
                      <div>
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold tracking-[0.14em] text-slate-400">
                            {bay.label}
                          </span>
                          {v ? (
                            <span
                              className={`text-[11px] font-semibold ${
                                bay.isOutOnRoad ? 'text-amber-300' : 'text-emerald-300'
                              }`}
                            >
                              {bay.isOutOnRoad ? 'Out on Road' : 'Stored Inside'}
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-500">Empty</span>
                          )}
                        </div>

                        {v && entry ? (
                          <div className="mb-4">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="h-5 w-5 shrink-0 rounded-md border border-white/25 shadow-inner"
                                style={{ backgroundColor: v.custom.paintColor }}
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-white">{entry.nameEn}</p>
                                <p className="truncate text-[11px] text-slate-400">{entry.nameBn}</p>
                              </div>
                            </div>
                            <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-900/70 px-2.5 py-1.5 text-[11px] text-slate-300">
                              <span className="truncate font-mono tracking-wider text-amber-200">
                                {v.custom.plateText || entry.defaultPlate}
                              </span>
                              <span className="capitalize text-slate-400">{entry.category}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="mb-4 flex min-h-[76px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-slate-900/40 px-3 text-center">
                            <Car className="mb-1 h-5 w-5 text-slate-600" />
                            <p className="text-xs font-medium text-slate-400">Open parking space</p>
                          </div>
                        )}
                      </div>

                      {/* Bay Actions (touch-friendly >= 42px) */}
                      <div className="flex flex-col gap-2">
                        {v && !bay.isOutOnRoad && (
                          <button
                            type="button"
                            onClick={() => onTakeOut(bay.index)}
                            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 text-xs font-bold text-[#052e16] transition hover:bg-emerald-400 active:scale-[0.98]"
                          >
                            <ArrowUpFromLine className="h-4 w-4" />
                            <span>Take Out &amp; Drive</span>
                          </button>
                        )}

                        {v && bay.isOutOnRoad && (
                          <button
                            type="button"
                            onClick={() => onReturnToBay(bay.index)}
                            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-3 text-xs font-bold text-[#271802] transition hover:bg-amber-300 active:scale-[0.98]"
                          >
                            <RotateCcw className="h-4 w-4" />
                            <span>Return to Bay</span>
                          </button>
                        )}

                        {state.activeVehicleVariant && (
                          <button
                            type="button"
                            disabled={isCurrentAlreadyInOtherBay}
                            onClick={() => onStoreCurrent(bay.index)}
                            className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
                              isCurrentAlreadyInOtherBay
                                ? 'cursor-not-allowed border-slate-800 bg-slate-900/50 text-slate-500'
                                : 'border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                            }`}
                          >
                            <ArrowDownToLine className="h-4 w-4" />
                            <span>
                              {isCurrentAlreadyInOtherBay
                                ? 'Already in Other Bay'
                                : v
                                  ? 'Replace with Current'
                                  : 'Store Current Vehicle'}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setPickingBay(bay.index)}
                          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 active:scale-[0.98]"
                        >
                          <Repeat2 className="h-4 w-4" />
                          <span>{v ? 'Replace Vehicle' : 'Store Owned Vehicle'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            /* Owned Vehicle Picker for selected bay */
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Select Vehicle for Bay {pickingBay + 1}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Each vehicle can only occupy one bay to prevent duplicates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickingBay(null)}
                  className="min-h-[38px] rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  Back
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ownedOptions.map((entry) => {
                  const isCurrentInBay = state.bays[pickingBay]?.vehicle?.variantName === entry.variantName;
                  const isInOtherBay = otherBayVariant === entry.variantName;

                  return (
                    <button
                      key={entry.variantName}
                      type="button"
                      disabled={isInOtherBay}
                      onClick={() => {
                        onReplaceVehicle(pickingBay, entry.variantName);
                        setPickingBay(null);
                      }}
                      className={`flex min-h-[58px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${
                        isInOtherBay
                          ? 'cursor-not-allowed border-slate-800 bg-slate-900/40 text-slate-500'
                          : isCurrentInBay
                            ? 'border-emerald-500/60 bg-emerald-500/12 text-white'
                            : 'border-slate-700/80 bg-[#121a28] text-slate-100 hover:border-emerald-500/45 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-4.5 w-4.5 shrink-0 rounded-md border border-white/25"
                          style={{ backgroundColor: entry.defaultColor }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{entry.nameEn}</p>
                          <p className="truncate text-[11px] text-slate-400">{entry.nameBn}</p>
                        </div>
                      </div>
                      {isCurrentInBay ? (
                        <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : isInOtherBay ? (
                        <span className="shrink-0 text-[10px] font-semibold text-amber-400">
                          In Bay {pickingBay === 0 ? 2 : 1}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
