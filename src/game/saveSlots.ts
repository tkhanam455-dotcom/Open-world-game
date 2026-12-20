import { SavedGameState } from './types';

export interface SaveSlotRecord {
  id: string;
  name: string;
  isAuto: boolean;
  savedAtIso: string;
  dateLabel: string;
  gameTimeLabel: string;
  zoneNameBn: string;
  level: number;
  taka: number;
  progressPct: number;
  screenshot?: string;
  data: SavedGameState;
}

export const SAVE_SLOTS_KEY = 'streetverse_save_slots_v1';
export const LEGACY_SAVE_KEY = 'bangladeshi_city_save_v1';
export const AUTO_SLOT_ID = 'auto_save';
export const MAX_MANUAL_SLOTS = 5;

export function formatGameClock24(normalized: number): string {
  const totalMinutes = Math.floor((((normalized % 1) + 1) % 1) * 24 * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function computeProgressPct(data: SavedGameState): number {
  const missionDone = data.firstMoveCompleted ? 35 : 0;
  const m2Done = data.missingBusCompleted ? 10 : 0;
  const m3Done = data.lastSignalCompleted ? 15 : 0;
  const zonesPct = Math.min(20, (data.discoveredZones?.length ?? 0) * 4);
  const landmarksPct = Math.min(20, (data.discoveredLandmarks?.length ?? 0) * 2);
  const activitiesPct = Math.min(15, (data.completedActivities?.length ?? 0) * 3);
  const collectiblesPct = Math.min(10, (data.collectiblesFound?.length ?? 0) * 2);
  return Math.min(
    100,
    Math.round(missionDone + m2Done + m3Done + zonesPct + landmarksPct + activitiesPct + collectiblesPct),
  );
}

export function readAllSaveSlots(): SaveSlotRecord[] {
  try {
    const raw = window.localStorage.getItem(SAVE_SLOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SaveSlotRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.sort((a, b) => {
          if (a.isAuto !== b.isAuto) return a.isAuto ? -1 : 1;
          return (b.savedAtIso || '').localeCompare(a.savedAtIso || '');
        });
      }
    }
    // Migrate legacy single save seamlessly if present
    const legacyRaw = window.localStorage.getItem(LEGACY_SAVE_KEY);
    if (legacyRaw) {
      const data = JSON.parse(legacyRaw) as SavedGameState;
      const migrated: SaveSlotRecord = {
        id: 'slot_migrated',
        name: 'Quick Save',
        isAuto: false,
        savedAtIso: new Date().toISOString(),
        dateLabel: new Date().toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }) + (data.savedAt ? ` · ${data.savedAt}` : ''),
        gameTimeLabel: formatGameClock24(data.timeOfDayNormalized ?? 0.64),
        zoneNameBn: 'সদর মোড়',
        level: data.level ?? 1,
        taka: data.taka ?? 250,
        progressPct: computeProgressPct(data),
        data,
      };
      return [migrated];
    }
    return [];
  } catch {
    return [];
  }
}

export function writeAllSaveSlots(slots: SaveSlotRecord[]): boolean {
  try {
    window.localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(slots));
    return true;
  } catch {
    // If quota is exceeded due to screenshots, strip oldest screenshots and retry
    try {
      const trimmed = slots.map((s, idx) => (idx >= 2 ? { ...s, screenshot: undefined } : s));
      window.localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(trimmed));
      return true;
    } catch {
      return false;
    }
  }
}

export function upsertSaveSlot(slot: SaveSlotRecord): SaveSlotRecord[] {
  const existing = readAllSaveSlots();
  const idx = existing.findIndex((s) => s.id === slot.id);
  let next: SaveSlotRecord[];
  if (idx >= 0) {
    next = existing.map((s, i) => (i === idx ? slot : s));
  } else {
    const manual = existing.filter((s) => !s.isAuto);
    if (!slot.isAuto && manual.length >= MAX_MANUAL_SLOTS) {
      // Replace oldest manual slot
      const oldest = manual[manual.length - 1];
      next = [...existing.filter((s) => s.id !== oldest.id), slot];
    } else {
      next = [slot, ...existing];
    }
  }
  const sorted = next.sort((a, b) => {
    if (a.isAuto !== b.isAuto) return a.isAuto ? -1 : 1;
    return (b.savedAtIso || '').localeCompare(a.savedAtIso || '');
  });
  writeAllSaveSlots(sorted);
  try {
    window.localStorage.setItem(LEGACY_SAVE_KEY, JSON.stringify(slot.data));
  } catch {
    // ignore
  }
  return sorted;
}

export function deleteSaveSlotById(slotId: string): SaveSlotRecord[] {
  const next = readAllSaveSlots().filter((s) => s.id !== slotId);
  writeAllSaveSlots(next);
  return next;
}
