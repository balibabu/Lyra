import {
  AllModelsFailedError,
  identifySong,
  MODELS,
  parseMatch,
} from '../src/gemini';
import type { IdentifyProgress } from '../src/types';

const audio = { base64: 'AAAA', mimeType: 'audio/mp4' };
const key = 'test-key';

type Step = { status?: number; body?: unknown; reject?: Error };

const reply = (text: string, finishReason = 'STOP') => ({
  candidates: [{ content: { parts: [{ text }] }, finishReason }],
});

const found = (title: string) =>
  reply(
    JSON.stringify({
      ableToFind: true,
      confidence: 88,
      heardLyrics: 'I just gotta tell you how I’m feeling',
      language: 'English',
      song: {
        title,
        artist: 'Rick Astley',
        album: 'Whenever You Need Somebody',
        year: 1987,
        genre: 'pop',
        confidence: 88,
      },
      alternatives: [
        {
          title: 'Other Song',
          artist: 'Someone',
          confidence: 12,
        },
      ],
    }),
  );

const unable = (heard = '') =>
  reply(
    JSON.stringify({
      ableToFind: false,
      confidence: 0,
      heardLyrics: heard,
      language: '',
      song: {
        title: '',
        artist: '',
        confidence: 0,
      },
      alternatives: [],
    }),
  );

function queueFetch(steps: Step[]) {
  let index = 0;
  const impl = jest.fn((url: string, init: RequestInit) => {
    const step = steps[Math.min(index, steps.length - 1)];
    index += 1;
    if (step.reject) {
      return Promise.reject(step.reject);
    }
    const status = step.status ?? 200;
    return Promise.resolve({
      ok: status < 400,
      status,
      json: async () => step.body,
      url,
      init,
    } as unknown as Response);
  });
  return impl as unknown as typeof fetch & { mock: { calls: unknown[][] } };
}

describe('identifySong', () => {
  it('uses the first model and sends the key as a header', async () => {
    const fetchImpl = queueFetch([{ body: found('Never Gonna Give You Up') }]);
    const result = await identifySong(audio, { apiKey: key, fetchImpl });
    expect(result.status).toBe('found');
    expect(fetchImpl.mock.calls).toHaveLength(1);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    );
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      key,
    );
    const body = JSON.parse(init.body as string) as {
      contents: { parts: { inline_data?: unknown }[] }[];
      generationConfig: { responseSchema: unknown };
    };
    expect(body.contents[0].parts[1].inline_data).toEqual({
      mime_type: 'audio/mp4',
      data: 'AAAA',
    });
    expect(JSON.stringify(body.generationConfig.responseSchema)).not.toContain(
      'Url',
    );
  });

  it('moves to the next model after a server error', async () => {
    const fetchImpl = queueFetch([
      { status: 503, body: { error: { message: 'overloaded' } } },
      { body: found('Song B') },
    ]);
    const progress: IdentifyProgress[] = [];
    const result = await identifySong(audio, {
      apiKey: key,
      fetchImpl,
      onProgress: event => progress.push(event),
    });
    expect(result.status).toBe('found');
    expect(result.status === 'found' && result.match.model).toBe(MODELS[1]);
    expect(fetchImpl.mock.calls).toHaveLength(2);
    const listening = progress.filter(event => event.step === 'listening');
    expect(listening.map(event => event.attempt)).toEqual([1, 2]);
    expect(listening[1].note).toContain('Google server error');
  });

  it('moves to the next model when the response is not valid JSON', async () => {
    const fetchImpl = queueFetch([
      { body: reply('not json at all') },
      { body: found('Song C') },
    ]);
    const result = await identifySong(audio, { apiKey: key, fetchImpl });
    expect(result.status === 'found' && result.match.song.title).toBe('Song C');
    expect(result.status === 'found' && result.match.model).toBe(MODELS[1]);
  });

  it('asks a stronger model when a weaker one cannot identify the clip', async () => {
    const fetchImpl = queueFetch([
      { body: unable('some words') },
      { body: found('Song D') },
    ]);
    const result = await identifySong(audio, { apiKey: key, fetchImpl });
    expect(result.status === 'found' && result.match.song.title).toBe('Song D');
    expect(result.status === 'found' && result.match.model).toBe(MODELS[1]);
  });

  it('reports not found only after every model gives up', async () => {
    const fetchImpl = queueFetch([{ body: unable('hummed words') }]);
    const result = await identifySong(audio, { apiKey: key, fetchImpl });
    expect(result).toEqual({
      status: 'not-found',
      heardLyrics: 'hummed words',
      errors: [],
    });
    expect(fetchImpl.mock.calls).toHaveLength(MODELS.length);
  });

  it('throws only after every model has failed', async () => {
    const fetchImpl = queueFetch([
      { status: 404, body: { error: { message: 'no such model' } } },
    ]);
    await expect(
      identifySong(audio, { apiKey: key, fetchImpl }),
    ).rejects.toBeInstanceOf(AllModelsFailedError);
    try {
      await identifySong(audio, {
        apiKey: key,
        fetchImpl: queueFetch([{ status: 429, body: {} }]),
      });
    } catch (error) {
      const failure = error as AllModelsFailedError;
      expect(failure.failures.map(item => item.model)).toEqual(MODELS);
      expect(
        failure.failures.every(item => item.message === 'Rate limited'),
      ).toBe(true);
    }
  });

  it('describes network failures and invalid keys', async () => {
    const fetchImpl = queueFetch([
      { reject: new TypeError('Network request failed') },
      {
        status: 400,
        body: {
          error: { message: 'API key not valid. Please pass a valid API key.' },
        },
      },
      { body: found('Song E') },
    ]);
    const progress: IdentifyProgress[] = [];
    const result = await identifySong(audio, {
      apiKey: key,
      fetchImpl,
      onProgress: event => progress.push(event),
    });
    expect(result.status === 'found' && result.match.model).toBe(MODELS[2]);
    expect(
      progress.filter(event => event.step === 'listening')[1].note,
    ).toContain('Network request failed');
    expect(
      progress.filter(event => event.step === 'listening')[2].note,
    ).toContain('Invalid API key');
  });

  it('gives up on a model that never answers', async () => {
    const fetchImpl = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            const error = new Error('aborted') as Error & { name: string };
            error.name = 'AbortError';
            reject(error);
          });
        }),
    ) as unknown as typeof fetch;
    const failure = await identifySong(audio, {
      apiKey: key,
      fetchImpl,
      timeoutMs: 5,
    }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(AllModelsFailedError);
    expect(
      (failure as AllModelsFailedError).failures.map(item => item.message),
    ).toEqual(MODELS.map(() => 'Timed out'));
  });
});

describe('parseMatch', () => {
  it('tolerates fenced output and messy values', () => {
    const match = parseMatch(
      [
        '```json',
        JSON.stringify({
          ableToFind: true,
          confidence: '91',
          heardLyrics: null,
          language: 'Hindi',
          song: { title: 'Kesariya', artist: 'Arijit Singh', year: '2022' },
          alternatives: [
            { title: '', artist: 'x' },
            'junk',
            { title: 'Alt', artist: 'Y' },
          ],
        }),
        '```',
      ].join('\n'),
      'gemini-3.6-flash',
    );
    expect(match.model).toBe('gemini-3.6-flash');
    expect(match.confidence).toBe(91);
    expect(match.heardLyrics).toBe('');
    expect(match.song.year).toBe(2022);
    expect(match.song.confidence).toBe(91);
    expect(match.alternatives).toEqual([
      expect.objectContaining({ title: 'Alt', artist: 'Y', confidence: 0 }),
    ]);
  });
});
