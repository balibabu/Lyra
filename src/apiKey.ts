export type KeySource = 'custom' | 'bundled' | 'none';

export type ResolvedKey = { key: string; source: KeySource };

export const normalizeApiKey = (value: string): string => value.trim();

export const resolveApiKey = (custom: string, bundled: string): ResolvedKey => {
  const own = normalizeApiKey(custom);
  if (own) {
    return { key: own, source: 'custom' };
  }
  const built = normalizeApiKey(bundled);
  if (built) {
    return { key: built, source: 'bundled' };
  }
  return { key: '', source: 'none' };
};

export const looksLikeGeminiKey = (value: string): boolean =>
  /^AIza[0-9A-Za-z_-]{35}$/.test(value);

export const maskApiKey = (value: string): string => {
  if (!value) {
    return '';
  }
  if (value.length <= 8) {
    return '•'.repeat(value.length);
  }
  return `${value.slice(0, 4)}${'•'.repeat(8)}${value.slice(-4)}`;
};
