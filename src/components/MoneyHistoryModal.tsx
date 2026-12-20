import React from 'react';
import { ArrowDownLeft, ArrowUpRight, DollarSign, X } from 'lucide-react';
import { formatCash, MoneyHudState } from '../game/moneySystem';

interface MoneyHistoryModalProps {
  open: boolean;
  money: MoneyHudState;
  onClose: () => void;
}

export const MoneyHistoryModal: React.FC<MoneyHistoryModalProps> = ({
  open,
  money,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-[4px] border border-white/15 bg-[#080c13]/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[2px] border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <DollarSign className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-wide text-white">CASH BALANCE</h2>
              <p className="text-[11px] text-stone-400">Recent Income & Expenses</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-[2px] border border-white/15 bg-white/5 text-stone-300 hover:border-[#d4af37]/60 hover:text-white transition-colors"
            aria-label="Close transaction history"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Balance Summary */}
        <div className="border-b border-white/10 px-4 py-4">
          <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-stone-400">
            Current Balance
          </div>
          <div className="mt-1 font-display text-3xl font-bold tracking-tight text-emerald-300 tabular-nums">
            {money.formatted}
          </div>
          <div className="mt-3 flex items-center gap-5 text-xs tabular-nums">
            <div className="flex items-center gap-1.5 text-emerald-300/90">
              <ArrowDownLeft className="h-3.5 w-3.5" />
              <span className="text-stone-400">In:</span>
              <span className="font-semibold">{formatCash(money.totalEarned)}</span>
            </div>
            <div className="flex items-center gap-1.5 text-rose-300/90">
              <ArrowUpRight className="h-3.5 w-3.5" />
              <span className="text-stone-400">Out:</span>
              <span className="font-semibold">{formatCash(money.totalSpent)}</span>
            </div>
          </div>
        </div>

        {/* Transactions List */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {money.transactions.length === 0 ? (
            <div className="py-10 text-center text-xs text-stone-400">
              No transactions yet. Complete a mission or buy an item to see activity here.
            </div>
          ) : (
            <div className="divide-y divide-white/8">
              {money.transactions.map((tx) => {
                const isIncome = tx.type === 'income';
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border ${
                          isIncome
                            ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-300'
                            : 'border-rose-400/30 bg-rose-500/12 text-rose-300'
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-stone-100">
                          {tx.label}
                        </div>
                        <div className="text-[10px] text-stone-400 tabular-nums">
                          {tx.timeText} · Bal {formatCash(tx.balanceAfter)}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`shrink-0 text-xs font-bold tabular-nums ${
                        isIncome ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCash(tx.amount)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
