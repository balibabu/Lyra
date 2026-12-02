const ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const MARKER = 'var ytInitialData = ';
const TERMINATOR = ';</script>';
const SEARCH_TIMEOUT_MS = 10000;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export type YouTubeVideo = {
  id: string;
  title: string;
  channel: string;
  duration: string;
  thumbnail: string;
};

export const searchQuery = (title: string, artist: string) =>
  `${title} ${artist}`.replace(/\s+/g, ' ').trim();

export const searchUrl = (query: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export function buildPlayerHtml(id: string): string {
  return [
    '<!doctype html><html><head>',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
    '<style>html,body{margin:0;padding:0;background:#000;height:100%;overflow:hidden}#player{width:100%;height:100%}</style>',
    '</head><body><div id="player"></div>',
    '<script src="https://www.youtube.com/iframe_api"></script>',
    '<script>',
    'function post(m){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(m)}',
    'function onYouTubeIframeAPIReady(){new YT.Player("player",{width:"100%",height:"100%",videoId:"',
    id,
    '",playerVars:{autoplay:1,playsinline:1,rel:0,controls:1,modestbranding:1},events:{onReady:function(e){e.target.playVideo();post("ready")},onStateChange:function(e){post("state:"+e.data)},onError:function(e){post("error:"+e.data)}}})}',
    '</script></body></html>',
  ].join('');
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function extractInitialData(html: string): unknown {
  const start = html.indexOf(MARKER);
  if (start < 0) {
    return null;
  }
  const from = start + MARKER.length;
  const end = html.indexOf(TERMINATOR, from);
  if (end < 0) {
    return null;
  }
  try {
    return JSON.parse(html.slice(from, end)) as unknown;
  } catch {
    return null;
  }
}

const firstRun = (value: unknown): string => {
  const runs = isObject(value) ? value.runs : null;
  const first = Array.isArray(runs) ? runs[0] : null;
  return isObject(first) && typeof first.text === 'string' ? first.text : '';
};

const simpleText = (value: unknown): string =>
  isObject(value) && typeof value.simpleText === 'string'
    ? value.simpleText
    : '';

function pickThumbnail(value: unknown): string {
  const list = isObject(value) ? value.thumbnails : null;
  if (!Array.isArray(list)) {
    return '';
  }
  const sized = list
    .filter(isObject)
    .map(item => ({
      url: typeof item.url === 'string' ? item.url : '',
      width: typeof item.width === 'number' ? item.width : 0,
    }))
    .filter(item => item.url)
    .sort((a, b) => b.width - a.width);
  return sized[0]?.url ?? '';
}

function toVideo(renderer: Json): YouTubeVideo | null {
  const id = typeof renderer.videoId === 'string' ? renderer.videoId : '';
  if (!ID_PATTERN.test(id)) {
    return null;
  }
  return {
    id,
    title: firstRun(renderer.title),
    channel:
      firstRun(renderer.ownerText) || firstRun(renderer.longBylineText),
    duration: simpleText(renderer.lengthText),
    thumbnail: pickThumbnail(renderer.thumbnail),
  };
}

function findVideo(node: unknown): YouTubeVideo | null {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findVideo(item);
      if (found) {
        return found;
      }
    }
    return null;
  }
  if (!isObject(node)) {
    return null;
  }
  const renderer = node.videoRenderer;
  if (isObject(renderer)) {
    const video = toVideo(renderer);
    if (video) {
      return video;
    }
  }
  for (const key of Object.keys(node)) {
    const found = findVideo(node[key]);
    if (found) {
      return found;
    }
  }
  return null;
}

export function parseYouTubeSearch(html: string): YouTubeVideo | null {
  return findVideo(extractInitialData(html));
}

export type YouTubeSearchOptions = {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export async function findYouTubeVideo(
  query: string,
  options: YouTubeSearchOptions = {},
): Promise<YouTubeVideo | null> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? SEARCH_TIMEOUT_MS,
  );
  try {
    const response = await (options.fetchImpl ?? fetch)(searchUrl(query), {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'en-US,en;q=0.9',
        Cookie: 'SOCS=CAI',
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      return null;
    }
    return parseYouTubeSearch(await response.text());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
