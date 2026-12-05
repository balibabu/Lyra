export type SongLink = {
  title: string;
  artist: string;
  album: string;
  year: number;
  genre: string;
  confidence: number;
};

export type ModelId =
  | 'gemini-3.5-flash-lite'
  | 'gemini-3.6-flash'
  | 'gemini-3.8-flash'
  | 'gemini-4-hydrogen';

export type SongMatch = {
  ableToFind: boolean;
  confidence: number;
  heardLyrics: string;
  language: string;
  song: SongLink;
  alternatives: SongLink[];
  model: ModelId;
};

export type AudioInput = {
  base64: string;
  mimeType: string;
};

export type IdentifyStep = 'preparing' | 'listening' | 'parsing';

export type IdentifyProgress = {
  step: IdentifyStep;
  model: ModelId;
  attempt: number;
  note?: string;
};

export type ModelFailure = {
  model: ModelId;
  message: string;
};

export type IdentifyFailure =
  | { kind: 'missing-key' }
  | { kind: 'read'; message: string }
  | { kind: 'not-found'; heardLyrics: string; errors: ModelFailure[] }
  | { kind: 'error'; failures: ModelFailure[] };

export type ThemeMode = 'auto' | 'light' | 'dark';

export type HistoryEntry = {
  match: SongMatch;
  at: number;
};
