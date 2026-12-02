import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  MAX_RECORD_MS,
  MIN_RECORD_MS,
  startRecording,
  stopRecording,
} from '../audio';
import { Disc } from '../Disc';
import { Icon } from '../icons';
import { useToast } from '../Toast';
import { font, Theme } from '../theme';
import { Button } from '../ui';

type ListenScreenProps = {
  theme: Theme;
  onFinish: (uri: string) => void;
  onCancel: () => void;
};

const BAR_COUNT = 26;

const formatTime = (ms: number) => {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

const levelFor = (db: number) => Math.max(0.08, Math.min(1, (db + 60) / 60));

export function ListenScreen({ theme, onFinish, onCancel }: ListenScreenProps) {
  const toast = useToast();
  const { width } = useWindowDimensions();
  const spot = Math.min(250, width * 0.68);
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>(() =>
    Array(BAR_COUNT).fill(0),
  );
  const [ready, setReady] = useState(false);
  const elapsedRef = useRef(0);
  const stopping = useRef(false);
  const alive = useRef(true);
  const callbacks = useRef({ onFinish, onCancel });
  callbacks.current = { onFinish, onCancel };

  const finish = useCallback(
    async (force: boolean) => {
      if (stopping.current) {
        return;
      }
      if (!force && elapsedRef.current < MIN_RECORD_MS) {
        toast('Listen for a few more seconds to get a match.');
        return;
      }
      stopping.current = true;
      const uri = await stopRecording();
      if (!alive.current) {
        return;
      }
      if (!uri) {
        toast('The recording failed. Try again.');
        callbacks.current.onCancel();
        return;
      }
      callbacks.current.onFinish(uri);
    },
    [toast],
  );
  const finishRef = useRef(finish);
  finishRef.current = finish;

  const cancel = useCallback(() => {
    stopping.current = true;
    stopRecording().catch(() => {});
    callbacks.current.onCancel();
  }, []);

  useEffect(() => {
    alive.current = true;
    startRecording({
      onTick: (ms, db) => {
        elapsedRef.current = ms;
        setElapsed(ms);
        setLevels(previous => [...previous.slice(1), levelFor(db)]);
      },
      onLimit: () => {
        finishRef.current(true).catch(() => {});
      },
    })
      .then(() => {
        if (alive.current) {
          setReady(true);
        }
      })
      .catch(() => {
        if (alive.current) {
          toast('Could not start the microphone. Check that Lyra can use it.');
          callbacks.current.onCancel();
        }
      });
    return () => {
      alive.current = false;
      if (!stopping.current) {
        stopRecording().catch(() => {});
      }
    };
  }, [toast]);

  const styles = useMemo(() => makeStyles(theme), [theme]);
  const bars = useMemo(
    () =>
      levels.map(
        level =>
          StyleSheet.create({ bar: { transform: [{ scaleY: level }] } }).bar,
      ),
    [levels],
  );

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.page}>
        <Text style={styles.h1}>Listening…</Text>
        <Text style={styles.p}>Hold your phone close to the music.</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Stop listening"
          onPress={() => {
            if (ready) {
              finish(false).catch(() => {});
            } else {
              cancel();
            }
          }}
          style={({ pressed }) => [styles.spot, pressed && styles.spotPressed]}
        >
          <Disc
            size={spot}
            theme={theme}
            spinning={ready}
            ring={Math.min(1, elapsed / MAX_RECORD_MS)}
          >
            <Icon name="stop" size={36} color={theme.accentInk} />
          </Disc>
        </Pressable>
        <View style={styles.wave}>
          {bars.map((bar, index) => (
            <View key={index} style={[styles.bar, bar]} />
          ))}
        </View>
        <Text style={styles.time}>{formatTime(elapsed)}</Text>
        <Button
          title="Cancel"
          variant="plain"
          theme={theme}
          onPress={cancel}
          style={styles.cancel}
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
      flexGrow: 1,
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingBottom: 24,
    },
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
    wave: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 80,
      marginTop: 18,
      marginBottom: 4,
    },
    bar: {
      width: 5,
      height: '100%',
      borderRadius: 3,
      backgroundColor: theme.accent,
    },
    time: font('semibold', 16, {
      color: theme.muted,
      fontVariant: ['tabular-nums'],
    }),
    cancel: { marginTop: 22 },
  });
