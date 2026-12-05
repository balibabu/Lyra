import AsyncStorage from '@react-native-async-storage/async-storage';

import type { HistoryEntry, SongMatch, ThemeMode } from './types';

const SAVED_KEY = 'lyra.saved.v1';
const THEME_KEY = 'lyra.theme.v1';
const API_KEY_STORAGE = 'lyra.api-key.v1';
const HISTORY_STORAGE = 'lyra.history.v1';

export const matchKey = (match: SongMatch) =>
  `${match.song.title}|${match.song.artist}`.toLowerCase();

export async function loadSaved(): Promise<SongMatch[]> {
  try {
    const raw = await AsyncStorage.getItem(SAVED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter(
          item => item && typeof item === 'object' && item.song?.title,
        )
      : [];
  } catch {
    return [];
  }
}

export async function storeSaved(list: SongMatch[]): Promise<void> {
  await AsyncStorage.setItem(SAVED_KEY, JSON.stringify(list));
}

export async function loadThemeMode(): Promise<ThemeMode> {
  const value = await AsyncStorage.getItem(THEME_KEY);
  return value === 'light' || value === 'dark' ? value : 'auto';
}

export async function storeThemeMode(mode: ThemeMode): Promise<void> {
  await AsyncStorage.setItem(THEME_KEY, mode);
}

export async function loadApiKey(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(API_KEY_STORAGE)) ?? '';
  } catch {
    return '';
  }
}

export async function storeApiKey(key: string): Promise<void> {
  await AsyncStorage.setItem(API_KEY_STORAGE, key);
}

export async function clearApiKey(): Promise<void> {
  await AsyncStorage.removeItem(API_KEY_STORAGE);
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_STORAGE);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter(
          entry =>
            entry &&
            typeof entry === 'object' &&
            entry.match?.song?.title &&
            typeof entry.at === 'number',
        )
      : [];
  } catch {
    return [];
  }
}

export async function storeHistory(list: HistoryEntry[]): Promise<void> {
  await AsyncStorage.setItem(HISTORY_STORAGE, JSON.stringify(list));
}
