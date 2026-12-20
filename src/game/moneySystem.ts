import { readAllSaveSlots } from './saveSlots';

export type MoneyTransactionType = 'income' | 'expense';

export type MoneyTransactionCategory =
  | 'mission'
  | 'activity'
  | 'discovery'
  | 'shop'
  | 'food'
  | 'vehicle'
  | 'service'
  | 'gear'
  | 'fine'
  | 'other';

export interface MoneyTransaction {
  id: string;
  type: MoneyTransactionType;
  amount: number;
  label: string;
  category: MoneyTransactionCategory;
  timestamp: number;
  timeText: string;
  balanceAfter: number;
}

export interface CashNotificationState {
  id: string;
  type: MoneyTransactionType;
  amount: number;
  label: string;
  expiresAt: number;
}

export interface SavedWalletState {
  balance: number;
  transactions: MoneyTransaction[];
  claimedKeys: string[];
}

export interface MoneyHudState {
  balance: number;
  formatted: string;
  totalEarned: number;
  totalSpent: number;
  transactions: MoneyTransaction[];
  notification: {
    id: string;
    type: MoneyTransactionType;
    amount: number;
    label: string;
  } | null;
}

export const DEFAULT_STARTING_CASH = 250;
export const MAX_CASH_BALANCE = 999_999_999;
const MAX_TRANSACTIONS = 40;
const MAX_CLAIMED_KEYS = 200;
const WALLET_STORAGE_KEY = 'streetverse_money_wallet_v1';
const NOTIFICATION_DURATION_MS = 2600;
const DUPLICATE_FINGERPRINT_WINDOW_MS = 1800;

export function formatCash(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `$${safe.toLocaleString('en-US')}`;
}

function formatTimeShort(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function sanitizeAmount(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.round(raw));
}

function clampBalance(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.min(MAX_CASH_BALANCE, Math.max(0, Math.round(raw)));
}

export const INITIAL_MONEY_HUD: MoneyHudState = {
  balance: DEFAULT_STARTING_CASH,
  formatted: formatCash(DEFAULT_STARTING_CASH),
  totalEarned: 0,
  totalSpent: 0,
  transactions: [],
  notification: null,
};

export class MoneyWallet {
  private balance = DEFAULT_STARTING_CASH;
  private transactions: MoneyTransaction[] = [];
  private claimedKeys = new Set<string>();
  private notification: CashNotificationState | null = null;
  private lastFingerprint: { key: string; at: number } | null = null;
  private txCounter = 0;

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    try {
      const raw = window.localStorage.getItem(WALLET_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedWalletState>;
        this.balance = clampBalance(
          typeof parsed.balance === 'number' ? parsed.balance : DEFAULT_STARTING_CASH,
        );
        if (Array.isArray(parsed.transactions)) {
          this.transactions = parsed.transactions
            .filter(
              (tx) =>
                tx &&
                (tx.type === 'income' || tx.type === 'expense') &&
                Number.isFinite(tx.amount) &&
                tx.amount > 0 &&
                typeof tx.label === 'string',
            )
            .slice(0, MAX_TRANSACTIONS);
        }
        if (Array.isArray(parsed.claimedKeys)) {
          this.claimedKeys = new Set(
            parsed.claimedKeys.filter((k): k is string => typeof k === 'string').slice(-MAX_CLAIMED_KEYS),
          );
        }
        return;
      }

      // First-time migration: preserve existing saved balance from save slots if present
      const slots = readAllSaveSlots();
      if (slots.length > 0 && Number.isFinite(slots[0].data.taka)) {
        this.balance = clampBalance(slots[0].data.taka);
        this.persist();
      }
    } catch {
      // Safe fallback when storage is restricted
      this.balance = DEFAULT_STARTING_CASH;
    }
  }

  private persist(): void {
    try {
      const payload = this.serialize();
      window.localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors gracefully on restricted webviews
    }
  }

  private nextId(): string {
    this.txCounter += 1;
    return `tx_${Date.now()}_${this.txCounter}`;
  }

  private recordTransaction(
    type: MoneyTransactionType,
    amount: number,
    label: string,
    category: MoneyTransactionCategory,
  ): void {
    const now = Date.now();
    const id = this.nextId();
    const cleanLabel = label.trim() || (type === 'income' ? 'Cash Reward' : 'Purchase');
    const tx: MoneyTransaction = {
      id,
      type,
      amount,
      label: cleanLabel,
      category,
      timestamp: now,
      timeText: formatTimeShort(now),
      balanceAfter: this.balance,
    };
    this.transactions = [tx, ...this.transactions].slice(0, MAX_TRANSACTIONS);
    this.notification = {
      id,
      type,
      amount,
      label: cleanLabel,
      expiresAt: now + NOTIFICATION_DURATION_MS,
    };
  }

  public getBalance(): number {
    return this.balance;
  }

  public hasClaimedKey(key: string): boolean {
    return this.claimedKeys.has(key);
  }

  /**
   * Adds cash safely with finite-number validation and duplicate-reward protection.
   * Returns the actual amount credited (0 if rejected or duplicate).
   */
  public credit(
    rawAmount: number,
    label: string,
    category: MoneyTransactionCategory = 'other',
    dedupeKey?: string,
  ): number {
    const amount = sanitizeAmount(rawAmount);
    if (amount <= 0) return 0;

    // Permanent one-time reward protection (e.g., landmark discovery)
    if (dedupeKey) {
      if (this.claimedKeys.has(dedupeKey)) {
        return 0;
      }
      this.claimedKeys.add(dedupeKey);
      if (this.claimedKeys.size > MAX_CLAIMED_KEYS) {
        const oldest = this.claimedKeys.values().next().value;
        if (typeof oldest === 'string') this.claimedKeys.delete(oldest);
      }
    } else {
      // Short-window guard against accidental double-triggers on rapid callbacks
      const now = Date.now();
      const fp = `${category}:${label}:${amount}`;
      if (
        category === 'mission' &&
        this.lastFingerprint &&
        this.lastFingerprint.key === fp &&
        now - this.lastFingerprint.at < DUPLICATE_FINGERPRINT_WINDOW_MS
      ) {
        return 0;
      }
      this.lastFingerprint = { key: fp, at: now };
    }

    const prev = this.balance;
    this.balance = clampBalance(this.balance + amount);
    const added = this.balance - prev;
    if (added <= 0) return 0;

    this.recordTransaction('income', added, label, category);
    this.persist();
    return added;
  }

  /**
   * Deducts cash safely. Never allows negative balances.
   * When allowPartial is false (purchases), returns 0 if funds are insufficient.
   */
  public debit(
    rawAmount: number,
    label: string,
    category: MoneyTransactionCategory = 'shop',
    allowPartial = false,
  ): { ok: boolean; spent: number } {
    const amount = sanitizeAmount(rawAmount);
    if (amount <= 0) return { ok: true, spent: 0 };

    if (!allowPartial && this.balance < amount) {
      return { ok: false, spent: 0 };
    }

    const spent = allowPartial ? Math.min(this.balance, amount) : amount;
    if (spent <= 0) {
      return { ok: true, spent: 0 };
    }

    this.balance = clampBalance(this.balance - spent);
    this.recordTransaction('expense', spent, label, category);
    this.persist();
    return { ok: true, spent };
  }

  public resetForNewGame(startingCash = DEFAULT_STARTING_CASH): void {
    this.balance = clampBalance(startingCash);
    this.transactions = [];
    this.claimedKeys.clear();
    this.notification = null;
    this.lastFingerprint = null;
    this.persist();
  }

  public loadFromSave(savedBalance: number | undefined, savedWallet?: SavedWalletState): void {
    if (savedWallet && Number.isFinite(savedWallet.balance)) {
      this.balance = clampBalance(savedWallet.balance);
      this.transactions = Array.isArray(savedWallet.transactions)
        ? savedWallet.transactions.slice(0, MAX_TRANSACTIONS)
        : [];
      this.claimedKeys = new Set(
        Array.isArray(savedWallet.claimedKeys)
          ? savedWallet.claimedKeys.slice(-MAX_CLAIMED_KEYS)
          : [],
      );
    } else if (typeof savedBalance === 'number' && Number.isFinite(savedBalance)) {
      this.balance = clampBalance(savedBalance);
    }
    this.notification = null;
    this.persist();
  }

  public serialize(): SavedWalletState {
    return {
      balance: this.balance,
      transactions: this.transactions.slice(0, MAX_TRANSACTIONS),
      claimedKeys: Array.from(this.claimedKeys).slice(-MAX_CLAIMED_KEYS),
    };
  }

  public getHudState(nowMs = Date.now()): MoneyHudState {
    if (this.notification && nowMs >= this.notification.expiresAt) {
      this.notification = null;
    }

    let totalEarned = 0;
    let totalSpent = 0;
    for (let i = 0; i < this.transactions.length; i++) {
      const tx = this.transactions[i];
      if (tx.type === 'income') totalEarned += tx.amount;
      else totalSpent += tx.amount;
    }

    return {
      balance: this.balance,
      formatted: formatCash(this.balance),
      totalEarned,
      totalSpent,
      transactions: this.transactions,
      notification: this.notification
        ? {
            id: this.notification.id,
            type: this.notification.type,
            amount: this.notification.amount,
            label: this.notification.label,
          }
        : null,
    };
  }
}
