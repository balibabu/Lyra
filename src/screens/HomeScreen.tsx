import React, { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import type { KeySource } from '../apiKey';
import { Disc } from '../Disc';
import { Icon } from '../icons';
import { SongArt } from '../SongArt';
import { font, Theme } from '../theme';
import { ThemeMode, SongMatch } from '../types';
import { matchKey } from '../storage';
import {
  Header,
  HeaderActions,
  IconButton,
  KeyButton,
  ThemeSwitch,
} from '../ui';

type HomeScreenProps = {
  theme: Theme;
  mode: ThemeMode;
  saved: SongMatch[];
  keySource: KeySource;
  onModeChange: (mode: ThemeMode) => void;
  onKeyPress: () => void;
  onOpenHistory: () => void;
  onRecord: () => void;
  onUpload: () => void;
  onOpenSaved: (match: SongMatch) => void;
};

export function HomeScreen({
  theme,
  mode,
  saved,
  keySource,
  onModeChange,
  onKeyPress,
  onOpenHistory,
  onRecord,
  onUpload,
  onOpenSaved,
}: HomeScreenProps) {
  const { width } = useWindowDimensions();
  const spot = Math.min(250, width * 0.68);
  const styles = useMemo(() => makeStyles(theme), [theme]);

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
        <Text style={styles.h1}>What’s that song?</Text>
        <Text style={styles.p}>
          Play it, hum it or sing it. Lyra listens and finds the match.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start listening"
          onPress={onRecord}
          style={({ pressed }) => [styles.spot, pressed && styles.spotPressed]}
        >
          <Disc size={spot} theme={theme}>
            <Icon name="mic" size={36} color={theme.accentInk} />
          </Disc>
        </Pressable>
        <Text style={styles.cap}>Tap to listen</Text>
        <View style={styles.or}>
          <View style={styles.orLine} />
          <Text style={styles.orText}>or</Text>
          <View style={styles.orLine} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Upload a recording"
          onPress={onUpload}
          style={({ pressed }) => [
            styles.upload,
            pressed && styles.uploadPressed,
          ]}
        >
          <View style={styles.uploadIcon}>
            <Icon name="upload" size={20} color={theme.accentInk} />
          </View>
          <View style={styles.uploadBody}>
            <Text style={styles.uploadTitle}>Upload a recording</Text>
            <Text style={styles.uploadSub}>
              MP3, WAV, M4A or any audio file up to 15 MB.
            </Text>
          </View>
        </Pressable>
        {saved.length > 0 && (
          <View style={styles.saved}>
            <Text style={styles.savedTitle}>Saved songs</Text>
            {saved.slice(0, 5).map(item => (
              <Pressable
                key={matchKey(item)}
                accessibilityRole="button"
                onPress={() => onOpenSaved(item)}
                style={({ pressed }) => [
                  styles.savedRow,
                  pressed && styles.rowPressed,
                ]}
              >
                <SongArt
                  song={item.song}
                  iconSize={18}
                  style={styles.savedThumb}
                />
                <View style={styles.savedBody}>
                  <Text style={styles.savedSong} numberOfLines={1}>
                    {item.song.title}
                  </Text>
                  <Text style={styles.savedArtist} numberOfLines={1}>
                    {item.song.artist}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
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
      flexGrow: 1,
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingBottom: 24,
    },
    logo: font('extrabold', 24, { color: theme.text, letterSpacing: -1 }),
    h1: font('extrabold', 34, {
      color: theme.text,
      lineHeight: 36,
      letterSpacing: -1.2,
      marginTop: 26,
      marginBottom: 8,
      textAlign: 'center',
    }),
    p: font('regular', 16, {
      color: theme.muted,
      lineHeight: 23,
      textAlign: 'center',
      maxWidth: 300,
    }),
    spot: { marginTop: 30, marginBottom: 16 },
    spotPressed: { opacity: 0.85 },
    cap: font('semibold', 16, { color: theme.text, marginBottom: 22 }),
    or: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      width: '100%',
      marginBottom: 18,
    },
    orLine: { flex: 1, height: 1, backgroundColor: theme.line },
    orText: font('regular', 14, { color: theme.muted }),
    upload: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      width: '100%',
      padding: 16,
      borderRadius: 20,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: theme.line,
      backgroundColor: theme.surface,
    },
    uploadPressed: { borderColor: theme.accent },
    uploadIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.accent,
    },
    uploadBody: { flex: 1 },
    uploadTitle: font('bold', 16, { color: theme.text }),
    uploadSub: font('regular', 14, {
      color: theme.muted,
      lineHeight: 18,
      marginTop: 2,
    }),
    saved: { width: '100%', marginTop: 28 },
    savedTitle: font('bold', 15, { color: theme.text, marginBottom: 6 }),
    savedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      width: '100%',
      padding: 8,
      borderRadius: 12,
    },
    rowPressed: { backgroundColor: theme.surface },
    savedThumb: { width: 44, height: 44, borderRadius: 10 },
    savedBody: { flex: 1 },
    savedSong: font('semibold', 15, { color: theme.text }),
    savedArtist: font('regular', 14, { color: theme.muted }),
  });
