import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  describeWhen,
  HISTORY_LIMIT,
  rememberFound,
  replaceFound,
} from '../src/history';
import { loadHistory, storeHistory } from '../src/storage';
import type { HistoryEntry, SongMatch } from '../src/types';

const song = (title: string, artist = 'Someone'): SongMatch => ({
  ableToFind: true,
  confidence: 90,
  heardLyrics: '',
  language: 'English',
  song: { title, artist, album: '', year: 0, genre: '', confidence: 90 },
  alternatives: [],
  model: 'gemini-3.5-flash-lite',
});

const entry = (title: string, at: number): HistoryEntry => ({
  match: song(title),
  at,
});

const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

beforeEach(() => {
  storage.getItem.mockResolvedValue(null);
  storage.setItem.mockResolvedValue(undefined);
});

describe('rememberFound', () => {
  test('adds a new song to the top', () => {
    const list = rememberFound([entry('Old', 1)], song('New'), 100);
    expect(list.map(item => item.match.song.title)).toEqual(['New', 'Old']);
    expect(list[0].at).toBe(100);
  });

  test('moves a repeat to the top with the new time', () => {
    const list = rememberFound(
      [entry('A', 1), entry('B', 2), entry('C', 3)],
      song('b', 'someone'),
      200,
    );
    expect(list.map(item => item.match.song.title)).toEqual(['b', 'A', 'C']);
    expect(list[0].at).toBe(200);
  });

  test('keeps the most recent songs within the limit', () => {
    let list: HistoryEntry[] = [];
    for (let index = 0; index < HISTORY_LIMIT + 5; index += 1) {
      list = rememberFound(list, song(`Song ${index}`), index);
    }
    expect(list).toHaveLength(HISTORY_LIMIT);
    expect(list[0].match.song.title).toBe(`Song ${HISTORY_LIMIT + 4}`);
    expect(list[HISTORY_LIMIT - 1].match.song.title).toBe('Song 5');
  });
});

describe('replaceFound', () => {
  test('swaps the match of the entry that was corrected', () => {
    const list = replaceFound(
      [entry('A', 1), entry('B', 2)],
      song('A'),
      song('A (remix)'),
    );
    expect(list.map(item => item.match.song.title)).toEqual(['A (remix)', 'B']);
    expect(list[0].at).toBe(1);
  });

  test('leaves the list untouched when the song is not in it', () => {
    const original = [entry('A', 1)];
    expect(replaceFound(original, song('Z'), song('Q'))).toBe(original);
  });

  test('drops a duplicate created by the correction', () => {
    const list = replaceFound(
      [entry('A', 10), entry('B', 20), entry('C', 30)],
      song('A'),
      song('c', 'someone'),
    );
    expect(list.map(item => item.match.song.title)).toEqual(['c', 'B']);
    expect(list[0].at).toBe(10);
  });
});

describe('describeWhen', () => {
  const now = new Date(2026, 11, 3, 14, 30).getTime();

  test('uses relative labels for recent finds', () => {
    expect(describeWhen(now - 20_000, now)).toBe('Just now');
    expect(describeWhen(now - 5 * 60_000, now)).toBe('5 min ago');
    expect(describeWhen(now - 3 * 3_600_000, now)).toBe('3 h ago');
  });

  test('crossing midnight counts as yesterday', () => {
    const lateNight = new Date(2026, 11, 2, 23, 50).getTime();
    expect(describeWhen(lateNight, now)).toBe('Yesterday');
    expect(describeWhen(now - 3 * 86_400_000, now)).toBe('3 days ago');
  });

  test('falls back to a short date beyond a week', () => {
    expect(describeWhen(new Date(2026, 10, 20).getTime(), now)).toBe('Nov 20');
    expect(describeWhen(new Date(2025, 10, 20).getTime(), now)).toBe(
      'Nov 20 2025',
    );
  });
});

describe('history storage', () => {
  test('loads an empty list when nothing is stored or it is corrupt', async () => {
    await expect(loadHistory()).resolves.toEqual([]);
    storage.getItem.mockResolvedValueOnce('{not json');
    await expect(loadHistory()).resolves.toEqual([]);
  });

  test('drops malformed entries', async () => {
    storage.getItem.mockResolvedValueOnce(
      JSON.stringify([
        entry('Good', 5),
        { match: { song: {} }, at: 6 },
        { match: song('No time') },
        'nope',
      ]),
    );
    const list = await loadHistory();
    expect(list.map(item => item.match.song.title)).toEqual(['Good']);
  });

  test('stores the list under its own key', async () => {
    const list = [entry('A', 1)];
    await storeHistory(list);
    expect(storage.setItem).toHaveBeenCalledWith(
      'lyra.history.v1',
      JSON.stringify(list),
    );
  });
});
