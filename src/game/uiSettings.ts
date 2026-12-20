export type ControlLayoutMode = 'standard' | 'compact';

export interface GameUiSettings {
  soundVolume: number; // 0..1
  musicVolume: number; // 0..1
  cameraSensitivity: number; // 0.4..2.0
  controlLayout: ControlLayoutMode;
  controlOpacity: number; // 0.4..1.0
  displayBrightness: number; // 0.55..1.15
  autoSaveEnabled: boolean;
}

export const DEFAULT_UI_SETTINGS: GameUiSettings = {
  soundVolume: 0.85,
  musicVolume: 0.7,
  cameraSensitivity: 1.0,
  controlLayout: 'standard',
  controlOpacity: 0.88,
  displayBrightness: 1.0,
  autoSaveEnabled: true,
};

const UI_SETTINGS_KEY = 'streetverse_ui_settings_v1';

export function loadUiSettings(): GameUiSettings {
  try {
    const raw = window.localStorage.getItem(UI_SETTINGS_KEY);
    if (!raw) return DEFAULT_UI_SETTINGS;
    const p = JSON.parse(raw) as Partial<GameUiSettings>;
    return {
      soundVolume: clampNum(p.soundVolume, 0, 1, DEFAULT_UI_SETTINGS.soundVolume),
      musicVolume: clampNum(p.musicVolume, 0, 1, DEFAULT_UI_SETTINGS.musicVolume),
      cameraSensitivity: clampNum(p.cameraSensitivity, 0.4, 2.0, DEFAULT_UI_SETTINGS.cameraSensitivity),
      controlLayout: p.controlLayout === 'compact' ? 'compact' : 'standard',
      controlOpacity: clampNum(p.controlOpacity, 0.4, 1.0, DEFAULT_UI_SETTINGS.controlOpacity),
      displayBrightness: clampNum(p.displayBrightness, 0.55, 1.15, DEFAULT_UI_SETTINGS.displayBrightness),
      autoSaveEnabled: typeof p.autoSaveEnabled === 'boolean' ? p.autoSaveEnabled : true,
    };
  } catch {
    return DEFAULT_UI_SETTINGS;
  }
}

export function saveUiSettings(next: GameUiSettings): void {
  try {
    window.localStorage.setItem(UI_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}
