import {
  buildPlayerHtml,
  findYouTubeVideo,
  parseYouTubeSearch,
  searchQuery,
  searchUrl,
} from '../src/youtube';

const renderer = {
  videoId: 'BddP6PYo2gs',
  thumbnail: {
    thumbnails: [
      {
        url: 'https://i.ytimg.com/vi/BddP6PYo2gs/hq360.jpg',
        width: 360,
        height: 202,
      },
      {
        url: 'https://i.ytimg.com/vi/BddP6PYo2gs/hq720.jpg',
        width: 720,
        height: 404,
      },
    ],
  },
  title: { runs: [{ text: 'Kesariya - Brahmāstra' }] },
  longBylineText: { runs: [{ text: 'Sony Music India' }] },
  ownerText: { runs: [{ text: 'Sony Music India' }] },
  lengthText: { simpleText: '2:53' },
};

const page = (payload: string) =>
  `<html><head><script>var ytInitialData = ${payload};</script></head><body></body></html>`;

const results = page(
  JSON.stringify({
    responseContext: { visitorsData: {} },
    contents: {
      twoColumnSearchResultsRenderer: {
        primaryContents: {
          sectionListRenderer: {
            contents: [
              {
                itemSectionRenderer: {
                  contents: [
                    { adSlotRenderer: { ad: { videoId: 'promoted' } } },
                    { videoRenderer: { videoId: 'short', title: {} } },
                    { videoRenderer: renderer },
                  ],
                },
              },
            ],
          },
        },
      },
    },
  }),
);

const expected = {
  id: 'BddP6PYo2gs',
  title: 'Kesariya - Brahmāstra',
  channel: 'Sony Music India',
  duration: '2:53',
  thumbnail: 'https://i.ytimg.com/vi/BddP6PYo2gs/hq720.jpg',
};

describe('searchQuery', () => {
  it('joins title and artist and tidies whitespace', () => {
    expect(searchQuery('Kesariya', 'Arijit  Singh')).toBe(
      'Kesariya Arijit Singh',
    );
    expect(searchQuery('  Kesariya ', '')).toBe('Kesariya');
  });
});

describe('searchUrl', () => {
  it('encodes the query', () => {
    expect(searchUrl('Kesariya Arijit Singh')).toBe(
      'https://www.youtube.com/results?search_query=Kesariya%20Arijit%20Singh',
    );
    expect(searchUrl('Me & You')).toBe(
      'https://www.youtube.com/results?search_query=Me%20%26%20You',
    );
  });
});

describe('parseYouTubeSearch', () => {
  it('takes the first organic result and its largest thumbnail', () => {
    expect(parseYouTubeSearch(results)).toEqual(expected);
  });

  it('returns null when the page holds no usable results', () => {
    expect(
      parseYouTubeSearch(
        '<html><body>Before you continue to YouTube</body></html>',
      ),
    ).toBeNull();
    expect(parseYouTubeSearch(page('{"contents":'))).toBeNull();
    expect(
      parseYouTubeSearch(
        page(
          JSON.stringify({
            contents: [{ itemSectionRenderer: { contents: [{ videoRenderer: { videoId: 'nope', title: {} } }] } }],
          }),
        ),
      ),
    ).toBeNull();
  });
});

describe('findYouTubeVideo', () => {
  const respond = (body: string, ok = true, status = 200) =>
    jest.fn((_url: string, _init: RequestInit) =>
      Promise.resolve({ ok, status, text: async () => body } as Response),
    ) as unknown as typeof fetch;

  it('searches youtube with the composed url and parses the first hit', async () => {
    const fetchImpl = respond(results);
    const video = await findYouTubeVideo('Kesariya Arijit Singh', {
      fetchImpl,
    });
    expect(video).toEqual(expected);
    const [url, init] = (fetchImpl as unknown as { mock: { calls: unknown[][] } }).mock.calls[0] as [string, RequestInit];
    expect(url).toBe(searchUrl('Kesariya Arijit Singh'));
    expect((init.headers as Record<string, string>)['User-Agent']).toContain(
      'Mozilla/5.0',
    );
  });

  it('gives up quietly on http errors and network failures', async () => {
    await expect(
      findYouTubeVideo('x', { fetchImpl: respond('', false, 403) }),
    ).resolves.toBeNull();
    const failing = jest.fn(() =>
      Promise.reject(new TypeError('Network request failed')),
    ) as unknown as typeof fetch;
    await expect(
      findYouTubeVideo('x', { fetchImpl: failing }),
    ).resolves.toBeNull();
  });

  it('gives up when youtube never answers', async () => {
    const hanging = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new Error('aborted')),
          );
        }),
    ) as unknown as typeof fetch;
    await expect(
      findYouTubeVideo('x', { fetchImpl: hanging, timeoutMs: 5 }),
    ).resolves.toBeNull();
  });
});

describe('buildPlayerHtml', () => {
  it('embeds the requested video and posts back to react native', () => {
    const html = buildPlayerHtml('dQw4w9WgXcQ');
    expect(html).toContain('videoId:"dQw4w9WgXcQ"');
    expect(html).toContain('window.ReactNativeWebView.postMessage');
    expect(html).toContain('iframe_api');
  });
});
