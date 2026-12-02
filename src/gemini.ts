import type {
  AudioInput,
  IdentifyProgress,
  ModelFailure,
  ModelId,
  SongLink,
  SongMatch,
} from './types';

export const MODELS: ModelId[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
];

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_TIMEOUT_MS = 60000;

const SONG_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    artist: { type: 'STRING' },
    album: { type: 'STRING' },
    year: { type: 'INTEGER' },
    genre: { type: 'STRING' },
    confidence: { type: 'INTEGER' },
  },
  required: ['title', 'artist', 'album', 'year', 'genre', 'confidence'],
};

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    ableToFind: { type: 'BOOLEAN' },
    confidence: { type: 'INTEGER' },
    heardLyrics: { type: 'STRING' },
    language: { type: 'STRING' },
    song: SONG_SCHEMA,
    alternatives: { type: 'ARRAY', items: SONG_SCHEMA },
  },
  required: [
    'ableToFind',
    'confidence',
    'heardLyrics',
    'language',
    'song',
    'alternatives',
  ],
};

const INSTRUCTIONS = [
  'You are a music recognition engine. You will hear a short audio clip of a song being played, sung or hummed. Identify the song.',
  'ableToFind is false when the clip holds no recognizable music, only noise or silence, or when you cannot name a specific song with reasonable certainty. Otherwise it is true.',
  'song is the single best match. title and artist are required and use the official spelling, since they are used to look the song up. album and year refer to the original or best-known release. genre is one or two words.',
  'heardLyrics are the words actually audible in the clip, up to four short lines joined with " / ". Use "" when there are none.',
  'language is the language the song is sung in, for example "English", "Hindi" or "Spanish".',
  'confidence is an integer from 0 to 100 for how certain you are that song is correct.',
  'alternatives holds up to three other plausible songs ranked by confidence, each with the same fields as song and its own confidence.',
  'Respond with JSON only, exactly matching the schema, without markdown or commentary.',
].join('\n');

export class AllModelsFailedError extends Error {
  failures: ModelFailure[];

  constructor(failures: ModelFailure[]) {
    super('Every model failed to identify the song');
    this.name = 'AllModelsFailedError';
    this.failures = failures;
  }
}

export type IdentifyOptions = {
  apiKey: string;
  onProgress?: (progress: IdentifyProgress) => void;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export type IdentifyResult =
  | { status: 'found'; match: SongMatch }
  | { status: 'not-found'; heardLyrics: string; errors: ModelFailure[] };

type GeminiResponse = {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
};

const toStr = (value: unknown): string => {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (value === undefined || value === null) {
    return '';
  }
  return String(value);
};

const toInt = (value: unknown): number => {
  const n = typeof value === 'number' ? value : Number(toStr(value));
  return Number.isFinite(n) ? Math.round(n) : 0;
};

const toLink = (value: unknown, fallbackConfidence: number): SongLink => {
  const raw = (value && typeof value === 'object' ? value : {}) as Record<
    string,
    unknown
  >;
  return {
    title: toStr(raw.title),
    artist: toStr(raw.artist),
    album: toStr(raw.album),
    year: toInt(raw.year),
    genre: toStr(raw.genre),
    confidence:
      raw.confidence === undefined ? fallbackConfidence : toInt(raw.confidence),
  };
};

export function parseMatch(text: string, model: ModelId): SongMatch {
  const stripped = text
    .replace(/^\s*```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/, '');
  const data = JSON.parse(stripped) as Record<string, unknown>;
  const confidence = toInt(data.confidence);
  const alternatives = Array.isArray(data.alternatives)
    ? data.alternatives.map(item => toLink(item, 0)).filter(link => link.title)
    : [];
  return {
    ableToFind: data.ableToFind === true,
    confidence,
    heardLyrics: toStr(data.heardLyrics),
    language: toStr(data.language),
    song: toLink(data.song, confidence),
    alternatives,
    model,
  };
}

function extractText(payload: GeminiResponse): string {
  const blocked = payload?.promptFeedback?.blockReason;
  if (blocked) {
    throw new Error(`Blocked by safety filters (${blocked})`);
  }
  const candidate = payload?.candidates?.[0];
  if (!candidate) {
    throw new Error('Empty response');
  }
  if (candidate.finishReason && candidate.finishReason !== 'STOP') {
    throw new Error(`Stopped early (${candidate.finishReason})`);
  }
  const text = (candidate.content?.parts ?? [])
    .map(part => part.text ?? '')
    .join('')
    .trim();
  if (!text) {
    throw new Error('Empty response');
  }
  return text;
}

async function httpMessage(response: Response): Promise<string> {
  let detail = '';
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    detail = body?.error?.message ?? '';
  } catch {
    detail = '';
  }
  const status = response.status;
  if (status === 400 && /api key/i.test(detail)) {
    return 'Invalid API key';
  }
  if (status === 401 || status === 403) {
    return 'API key is not allowed to use this model';
  }
  if (status === 404) {
    return 'Model not available';
  }
  if (status === 429) {
    return 'Rate limited';
  }
  if (status >= 500) {
    return 'Google server error';
  }
  return detail ? `HTTP ${status}: ${detail}` : `HTTP ${status}`;
}

async function requestModel(
  model: ModelId,
  audio: AudioInput,
  options: IdentifyOptions,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );
  try {
    const response = await (options.fetchImpl ?? fetch)(
      `${ENDPOINT}/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': options.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
          contents: [
            {
              role: 'user',
              parts: [
                { text: 'Identify the song in this audio clip.' },
                {
                  inline_data: {
                    mime_type: audio.mimeType,
                    data: audio.base64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
        signal: controller.signal,
      },
    );
    if (!response.ok) {
      throw new Error(await httpMessage(response));
    }
    return extractText((await response.json()) as GeminiResponse);
  } finally {
    clearTimeout(timer);
  }
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === 'AbortError') {
      return 'Timed out';
    }
    if (error instanceof SyntaxError) {
      return 'Response was not valid JSON';
    }
    return error.message || 'Request failed';
  }
  return String(error);
}

export async function identifySong(
  audio: AudioInput,
  options: IdentifyOptions,
): Promise<IdentifyResult> {
  const errors: ModelFailure[] = [];
  let notFound = false;
  let heardLyrics = '';

  for (const [index, model] of MODELS.entries()) {
    const attempt = index + 1;
    const previous = errors[errors.length - 1];
    options.onProgress?.({
      step: 'listening',
      model,
      attempt,
      note: previous ? `${previous.model}: ${previous.message}` : undefined,
    });
    try {
      const text = await requestModel(model, audio, options);
      options.onProgress?.({ step: 'parsing', model, attempt });
      const match = parseMatch(text, model);
      if (match.ableToFind && match.song.title) {
        return { status: 'found', match };
      }
      notFound = true;
      heardLyrics = heardLyrics || match.heardLyrics;
    } catch (error) {
      errors.push({ model, message: describeError(error) });
    }
  }

  if (notFound) {
    return { status: 'not-found', heardLyrics, errors };
  }
  throw new AllModelsFailedError(errors);
}
