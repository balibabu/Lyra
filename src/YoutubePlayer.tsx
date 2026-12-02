import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';

import { Icon } from './icons';
import { font, Theme } from './theme';
import { buildPlayerHtml, watchUrl } from './youtube';
import type { YouTubeVideo } from './youtube';

type PlayerState = 'poster' | 'loading' | 'playing' | 'unavailable';

const READY_TIMEOUT_MS = 15000;

type YoutubePlayerProps = {
  video: YouTubeVideo | undefined;
  theme: Theme;
};

export function YoutubePlayer({ video, theme }: YoutubePlayerProps) {
  const [state, setState] = useState<PlayerState>('poster');
  const [broken, setBroken] = useState(false);
  const queued = useRef(false);
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const html = useMemo(() => video && buildPlayerHtml(video.id), [video]);

  useEffect(() => {
    setBroken(false);
    if (video && queued.current) {
      queued.current = false;
      setState('loading');
    } else {
      setState('poster');
    }
  }, [video]);

  useEffect(() => {
    if (state !== 'loading') {
      return;
    }
    const timer = setTimeout(() => setState('unavailable'), READY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const onMessage = (event: WebViewMessageEvent) => {
    const data = event.nativeEvent.data;
    if (data === 'ready') {
      setState('playing');
    } else if (data.startsWith('error:')) {
      setState('unavailable');
    }
  };

  const play = () => {
    if (video) {
      setState('loading');
    } else {
      queued.current = true;
    }
  };

  const showPoster = !video || state === 'poster';
  const showVideo = state === 'loading' || state === 'playing';
  const caption = video
    ? [video.title, video.channel].filter(Boolean).join(' · ')
    : '';

  return (
    <View style={styles.frame}>
      {video?.thumbnail && !broken && !showVideo && (
        <Image
          source={{ uri: video.thumbnail }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onError={() => setBroken(true)}
        />
      )}
      <View pointerEvents="none" style={styles.shade} />
      {showPoster && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            video ? 'Play on YouTube' : 'Finding on YouTube'
          }
          onPress={play}
          style={StyleSheet.absoluteFill}
        >
          {({ pressed }) => (
            <View style={[styles.center, pressed && styles.pressed]}>
              <View style={styles.play}>
                {video ? (
                  <Icon name="play" size={28} color="#ffffff" />
                ) : (
                  <ActivityIndicator color="#ffffff" />
                )}
              </View>
              <Text style={styles.hint}>
                {video ? 'Play on YouTube' : 'Finding on YouTube'}
              </Text>
              {caption ? (
                <Text style={styles.caption} numberOfLines={1}>
                  {caption}
                </Text>
              ) : null}
            </View>
          )}
        </Pressable>
      )}
      {state === 'unavailable' && (
        <View style={[styles.center, styles.centerColumn]}>
          <Text style={styles.hint}>Playback isn’t available here.</Text>
          {video && (
            <Pressable
              accessibilityRole="button"
              onPress={() => Linking.openURL(watchUrl(video.id))}
              style={({ pressed }) => [styles.watch, pressed && styles.pressed]}
            >
              <Icon name="external" size={16} color="#ffffff" />
              <Text style={styles.watchText}>Watch on YouTube</Text>
            </Pressable>
          )}
        </View>
      )}
      {showVideo && html && (
        <WebView
          originWhitelist={['*']}
          source={{ html, baseUrl: 'https://www.youtube.com' }}
          style={StyleSheet.absoluteFill}
          javaScriptEnabled
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          allowsPictureInPictureMediaPlayback
          onMessage={onMessage}
        />
      )}
      {state === 'loading' && (
        <ActivityIndicator color="#ffffff" style={StyleSheet.absoluteFill} />
      )}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    frame: {
      width: '100%',
      aspectRatio: 16 / 9,
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: '#000000',
    },
    shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
    center: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerColumn: { gap: 12 },
    play: {
      width: 68,
      height: 68,
      borderRadius: 34,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.accent,
      marginBottom: 12,
    },
    hint: font('semibold', 15, { color: '#ffffff' }),
    caption: font('regular', 13, {
      color: 'rgba(255,255,255,0.85)',
      maxWidth: '86%',
      marginTop: 6,
    }),
    watch: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: theme.accent,
    },
    watchText: font('semibold', 14, { color: theme.accentInk }),
    pressed: { opacity: 0.8 },
  });
