import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  looksLikeGeminiKey,
  maskApiKey,
  normalizeApiKey,
  resolveApiKey,
} from '../src/apiKey';
import { clearApiKey, loadApiKey, storeApiKey } from '../src/storage';

const VALID = `AIza${'a'.repeat(35)}`;
const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

beforeEach(() => {
  storage.getItem.mockResolvedValue(null);
  storage.setItem.mockResolvedValue(undefined);
  storage.removeItem.mockResolvedValue(undefined);
});

describe('resolveApiKey', () => {
  test('prefers the custom key over the bundled one', () => {
    expect(resolveApiKey('custom', 'bundled')).toEqual({
      key: 'custom',
      source: 'custom',
    });
  });

  test('ignores a blank custom key and trims whitespace', () => {
    expect(resolveApiKey('   ', ' bundled ')).toEqual({
      key: 'bundled',
      source: 'bundled',
    });
  });

  test('reports none when neither key exists', () => {
    expect(resolveApiKey('', ' ')).toEqual({ key: '', source: 'none' });
  });
});

describe('looksLikeGeminiKey', () => {
  test('accepts a Gemini-shaped key', () => {
    expect(looksLikeGeminiKey(VALID)).toBe(true);
    expect(looksLikeGeminiKey(`AIza${'Z_9-'.repeat(8)}abc`)).toBe(true);
  });

  test('rejects other shapes', () => {
    expect(looksLikeGeminiKey('')).toBe(false);
    expect(looksLikeGeminiKey('sk-123')).toBe(false);
    expect(looksLikeGeminiKey(VALID.slice(0, -1))).toBe(false);
    expect(looksLikeGeminiKey(`${VALID}x`)).toBe(false);
    expect(looksLikeGeminiKey(`${VALID.slice(0, 20)} ${VALID.slice(20)}`)).toBe(
      false,
    );
  });
});

describe('maskApiKey', () => {
  test('hides the middle of a key', () => {
    expect(maskApiKey(`${VALID.slice(0, -4)}wxyz`)).toBe('AIza••••••••wxyz');
  });

  test('masks short and empty values entirely', () => {
    expect(maskApiKey('')).toBe('');
    expect(maskApiKey('abcd')).toBe('••••');
  });
});

describe('normalizeApiKey', () => {
  test('trims surrounding whitespace only', () => {
    expect(normalizeApiKey('  AIza 12  \n')).toBe('AIza 12');
  });
});

describe('api key storage', () => {
  test('loads an empty key when nothing is stored', async () => {
    await expect(loadApiKey()).resolves.toBe('');
  });

  test('loads the stored key', async () => {
    storage.getItem.mockResolvedValueOnce(VALID);
    await expect(loadApiKey()).resolves.toBe(VALID);
  });

  test('loads an empty key when storage fails', async () => {
    storage.getItem.mockRejectedValueOnce(new Error('locked'));
    await expect(loadApiKey()).resolves.toBe('');
  });

  test('stores the key under its own name', async () => {
    await storeApiKey(VALID);
    expect(storage.setItem).toHaveBeenCalledWith('lyra.api-key.v1', VALID);
  });

  test('surfaces storage write failures', async () => {
    storage.setItem.mockRejectedValueOnce(new Error('full'));
    await expect(storeApiKey(VALID)).rejects.toThrow('full');
  });

  test('removes the key', async () => {
    await clearApiKey();
    expect(storage.removeItem).toHaveBeenCalledWith('lyra.api-key.v1');
  });
});
