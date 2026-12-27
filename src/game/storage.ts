import { SaveData } from './types';

const STORAGE_KEY = 'turbo_cruise_save_v1';

const DEFAULT_SAVE: SaveData = {
  bestScore: 0,
  bestDistanceM: 0,
  topSpeedKmh: 0,
  totalOvertakes: 0,
  muted: false,
  mode: 'traffic',
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? Math.max(0, Math.floor(parsed.bestScore)) : 0,
      bestDistanceM: typeof parsed.bestDistanceM === 'number' && Number.isFinite(parsed.bestDistanceM) ? Math.max(0, Math.floor(parsed.bestDistanceM)) : 0,
      topSpeedKmh: typeof parsed.topSpeedKmh === 'number' && Number.isFinite(parsed.topSpeedKmh) ? Math.max(0, Math.floor(parsed.topSpeedKmh)) : 0,
      totalOvertakes: typeof parsed.totalOvertakes === 'number' && Number.isFinite(parsed.totalOvertakes) ? Math.max(0, Math.floor(parsed.totalOvertakes)) : 0,
      muted: Boolean(parsed.muted),
      mode: parsed.mode === 'free' ? 'free' : 'traffic',
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
