import { useEffect, useState } from 'react';

import type { SongLink } from './types';
import { findYouTubeVideo, searchQuery } from './youtube';
import type { YouTubeVideo } from './youtube';

type Lookup = { query: string; video: YouTubeVideo | null };

export function useYouTubeVideo(
  song: SongLink,
): YouTubeVideo | null | undefined {
  const query = searchQuery(song.title, song.artist);
  const [lookup, setLookup] = useState<Lookup | null>(null);

  useEffect(() => {
    let active = true;
    findYouTubeVideo(query).then(
      video => {
        if (active) {
          setLookup({ query, video });
        }
      },
      () => {
        if (active) {
          setLookup({ query, video: null });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [query]);

  return lookup && lookup.query === query ? lookup.video : undefined;
}
