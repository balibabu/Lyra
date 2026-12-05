import React, { useMemo } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { KeySource } from '../apiKey';
import { describeWhen } from '../history';
import { Icon } from '../icons';
import { SongArt } from '../SongArt';
import { matchKey } from '../storage';
import { font, Theme } from '../theme';
import type { HistoryEntry, SongMatch, ThemeMode } from '../types';
import {
  Button,
  Header,
  HeaderActions,
  IconButton,
  KeyButton,
  ThemeSwitch,
} from '../ui';

type HistoryScreenProps = {
  theme: Theme;
  mode: ThemeMode;
  history: HistoryEntry[];
  keySource: KeySource;
  onModeChange: (mode: ThemeMode) => void;
  onKeyPress: () => void;
  onBack: () => void;
  onOpen: (match: SongMatch) => void;
  onClear: () => void;
  onRecord: () => void;
};

export function HistoryScreen({
  theme,
  mode,
  history,
  keySource,
  onModeChange,
  onKeyPress,
  onBack,
  onOpen,
  onClear,
  onRecord,
}: HistoryScreenProps) {
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const confirmClear = () => {
    Alert.alert(
      'Clear history?',
      'All recently found songs will be removed from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: onClear },
      ],
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.page}>
        <Header theme={theme}>
          <View style={styles.heading}>
            <IconButton
              icon="back"
              label="Go back"
              onPress={onBack}
              theme={theme}
            />
            <Text style={styles.title}>Recently found</Text>
          </View>
          <HeaderActions theme={theme}>
            <KeyButton source={keySource} onPress={onKeyPress} theme={theme} />
            <ThemeSwitch mode={mode} onChange={onModeChange} theme={theme} />
          </HeaderActions>
        </Header>
        {history.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Icon name="history" size={26} color={theme.accentInk} />
            </View>
            <Text style={styles.emptyTitle}>Nothing found yet</Text>
            <Text style={styles.emptyText}>
              Songs you identify will show up here, newest first.
            </Text>
            <Button
              title="Find a song"
              icon="mic"
              variant="primary"
              theme={theme}
              onPress={onRecord}
              style={styles.emptyButton}
            />
          </View>
        ) : (
          <>
            <View style={styles.toolbar}>
              <Text style={styles.count}>
                {`${history.length} ${history.length === 1 ? 'song' : 'songs'}`}
              </Text>
              <Button
                title="Clear"
                icon="trash"
                variant="plain"
                theme={theme}
                onPress={confirmClear}
                style={styles.clear}
              />
            </View>
            <View style={styles.list}>
              {history.map(entry => (
                <Pressable
                  key={`${matchKey(entry.match)}-${entry.at}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${entry.match.song.title} by ${entry.match.song.artist}`}
                  onPress={() => onOpen(entry.match)}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <SongArt
                    song={entry.match.song}
                    iconSize={20}
                    style={styles.thumb}
                  />
                  <View style={styles.body}>
                    <Text style={styles.song} numberOfLines={1}>
                      {entry.match.song.title}
                    </Text>
                    <Text style={styles.artist} numberOfLines={1}>
                      {entry.match.song.artist}
                    </Text>
                  </View>
                  <Text style={styles.when}>{describeWhen(entry.at)}</Text>
                </Pressable>
              ))}
            </View>
          </>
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
      paddingHorizontal: 20,
      paddingBottom: 24,
    },
    heading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    title: font('extrabold', 22, { color: theme.text, letterSpacing: -0.6 }),
    toolbar: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 14,
      paddingLeft: 8,
    },
    count: font('medium', 14, { color: theme.muted }),
    clear: { paddingHorizontal: 14, paddingVertical: 8 },
    list: { width: '100%', marginTop: 4 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      width: '100%',
      padding: 8,
      borderRadius: 14,
    },
    rowPressed: { backgroundColor: theme.surface },
    thumb: { width: 48, height: 48, borderRadius: 10 },
    body: { flex: 1 },
    song: font('semibold', 15, { color: theme.text }),
    artist: font('regular', 14, { color: theme.muted }),
    when: font('regular', 13, { color: theme.muted }),
    empty: {
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingBottom: 60,
    },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.accent,
      marginBottom: 18,
    },
    emptyTitle: font('bold', 22, { color: theme.text }),
    emptyText: font('regular', 15, {
      color: theme.muted,
      lineHeight: 21,
      textAlign: 'center',
      maxWidth: 260,
      marginTop: 6,
    }),
    emptyButton: { flexGrow: 0, marginTop: 22 },
  });
