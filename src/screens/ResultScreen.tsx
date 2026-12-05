import React, { useMemo } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { KeySource } from '../apiKey';
import { SongArt } from '../SongArt';
import { useToast } from '../Toast';
import { font, Theme } from '../theme';
import { matchKey } from '../storage';
import type { SongLink, SongMatch, ThemeMode } from '../types';
import { useYouTubeVideo } from '../useYouTubeVideo';
import {
  Button,
  Chip,
  Header,
  HeaderActions,
  IconButton,
  KeyButton,
  ThemeSwitch,
} from '../ui';
import { YoutubePlayer } from '../YoutubePlayer';
import { searchQuery, searchUrl } from '../youtube';

type ResultScreenProps = {
  theme: Theme;
  mode: ThemeMode;
  match: SongMatch;
  saved: SongMatch[];
  keySource: KeySource;
  onModeChange: (mode: ThemeMode) => void;
  onKeyPress: () => void;
  onOpenHistory: () => void;
  onToggleSave: (match: SongMatch) => void;
  onPickAlternative: (alternative: SongLink) => void;
  onAgain: () => void;
};

export function ResultScreen({
  theme,
  mode,
  match,
  saved,
  keySource,
  onModeChange,
  onKeyPress,
  onOpenHistory,
  onToggleSave,
  onPickAlternative,
  onAgain,
}: ResultScreenProps) {
  const toast = useToast();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const query = searchQuery(match.song.title, match.song.artist);
  const video = useYouTubeVideo(match.song);
  const isSaved = saved.some(item => matchKey(item) === matchKey(match));
  const meta = [
    match.song.album,
    match.song.year ? String(match.song.year) : '',
  ]
    .filter(Boolean)
    .join(', ');
  const openSearch = () => Linking.openURL(searchUrl(query));

  const share = async () => {
    const lines = [
      `${match.song.title} by ${match.song.artist}`,
      searchUrl(query),
      'Found with Lyra',
    ];
    try {
      await Share.share({ message: lines.join('\n') });
    } catch {
      toast('Sharing isn’t available here.');
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.page}>
        <Header theme={theme}>
          <Text style={styles.logo}>Lyra</Text>
          <HeaderActions theme={theme}>
            <IconButton
              icon="history"
              label="Recently found"
              hint="Shows the songs you have identified"
              onPress={onOpenHistory}
              theme={theme}
            />
            <KeyButton source={keySource} onPress={onKeyPress} theme={theme} />
            <ThemeSwitch mode={mode} onChange={onModeChange} theme={theme} />
          </HeaderActions>
        </Header>
        <SongArt
          song={match.song}
          thumbnail={video?.thumbnail}
          style={styles.art}
        />
        <Text style={styles.title}>{match.song.title}</Text>
        <Text style={styles.artist}>{match.song.artist}</Text>
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
        <View style={styles.tags}>
          {match.language ? (
            <Chip label={match.language} theme={theme} />
          ) : null}
          {match.song.genre ? (
            <Chip label={match.song.genre} theme={theme} />
          ) : null}
          <Chip label={`${match.confidence}% match`} theme={theme} />
        </View>
        {video !== null && (
          <View style={styles.player}>
            <YoutubePlayer video={video} theme={theme} />
          </View>
        )}
        {video ? (
          <Button
            title="All YouTube results"
            icon="external"
            variant="plain"
            theme={theme}
            onPress={openSearch}
          />
        ) : (
          video === null && (
            <Button
              title="Search on YouTube"
              icon="search"
              theme={theme}
              onPress={openSearch}
              style={styles.player}
            />
          )
        )}
        {match.heardLyrics ? (
          <View style={styles.lyrics}>
            <Text style={styles.lyricsLabel}>Heard</Text>
            <Text style={styles.lyricsText}>“{match.heardLyrics}”</Text>
          </View>
        ) : null}
        <View style={styles.row}>
          <Button
            title={isSaved ? 'Saved' : 'Save'}
            icon="heart"
            iconFilled={isSaved}
            theme={theme}
            onPress={() => onToggleSave(match)}
          />
          <Button title="Share" icon="share" theme={theme} onPress={share} />
        </View>
        {match.alternatives.length > 0 && (
          <View style={styles.alternatives}>
            <Text style={styles.alternativesTitle}>Other possible matches</Text>
            {match.alternatives.map((alternative, index) => (
              <Pressable
                key={`${alternative.title}-${index}`}
                accessibilityRole="button"
                onPress={() => onPickAlternative(alternative)}
                style={({ pressed }) => [
                  styles.alternative,
                  pressed && styles.pressed,
                ]}
              >
                <SongArt
                  song={alternative}
                  iconSize={18}
                  style={styles.alternativeThumb}
                />
                <View style={styles.alternativeBody}>
                  <Text style={styles.alternativeTitle} numberOfLines={1}>
                    {alternative.title}
                  </Text>
                  <Text style={styles.alternativeArtist} numberOfLines={1}>
                    {alternative.artist}
                  </Text>
                </View>
                <Text style={styles.alternativeConfidence}>
                  {alternative.confidence}%
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <Text style={styles.fine}>Found with {match.model}</Text>
        <Button
          title="Find another song"
          variant="primary"
          theme={theme}
          onPress={onAgain}
          style={styles.again}
        />
      </View>
    </ScrollView>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    scroll: { flexGrow: 1 },
    page: {
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
      paddingHorizontal: 20,
      paddingBottom: 24,
    },
    logo: font('extrabold', 24, { color: theme.text, letterSpacing: -1 }),
    art: {
      width: '100%',
      aspectRatio: 1,
      borderRadius: 26,
      marginTop: 14,
      marginBottom: 22,
    },
    title: font('extrabold', 32, {
      color: theme.text,
      lineHeight: 34,
      letterSpacing: -1.1,
    }),
    artist: font('medium', 20, { color: theme.text, marginTop: 2 }),
    meta: font('regular', 16, { color: theme.muted, marginTop: 2 }),
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
    player: { marginTop: 20 },
    lyrics: {
      width: '100%',
      marginTop: 20,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.surface,
    },
    lyricsLabel: font('bold', 12, { color: theme.muted, letterSpacing: 1 }),
    lyricsText: font('regular', 15, {
      color: theme.text,
      lineHeight: 21,
      marginTop: 4,
    }),
    row: { flexDirection: 'row', gap: 10, marginTop: 20 },
    alternatives: { width: '100%', marginTop: 12 },
    alternativesTitle: font('bold', 15, {
      color: theme.text,
      marginTop: 14,
      marginBottom: 6,
    }),
    alternative: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      width: '100%',
      padding: 8,
      borderRadius: 12,
    },
    pressed: { backgroundColor: theme.surface },
    alternativeThumb: { width: 44, height: 44, borderRadius: 10 },
    alternativeBody: { flex: 1 },
    alternativeTitle: font('semibold', 15, { color: theme.text }),
    alternativeArtist: font('regular', 14, { color: theme.muted }),
    alternativeConfidence: font('regular', 14, { color: theme.muted }),
    fine: font('regular', 13, {
      color: theme.muted,
      textAlign: 'center',
      marginTop: 20,
    }),
    again: { marginTop: 18 },
  });
