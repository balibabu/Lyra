import AsyncStorage from '@react-native-async-storage/async-storage';

import type { SongMatch, ThemeMode } from './types';

const SAVED_KEY = 'lyra.saved.v1';
const THEME_KEY = 'lyra.theme.v1';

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
