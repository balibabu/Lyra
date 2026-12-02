import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BackHandler,
  StatusBar,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  displaySize,
  loadAudioInput,
  MAX_FILE_BYTES,
  pickAudioFile,
  requestMicPermission,
} from './audio';
import { AllModelsFailedError, identifySong, MODELS } from './gemini';
import { HomeScreen } from './screens/HomeScreen';
import { ListenScreen } from './screens/ListenScreen';
import { ResultScreen } from './screens/ResultScreen';
import { ThinkScreen } from './screens/ThinkScreen';
import {
  loadSaved,
  loadThemeMode,
  matchKey,
  storeSaved,
  storeThemeMode,
} from './storage';
import { ToastViewport, useToast } from './Toast';
import { THEMES, Theme } from './theme';
import type {
  AudioInput,
  IdentifyFailure,
  IdentifyProgress,
  SongLink,
  SongMatch,
  ThemeMode,
} from './types';

type ViewName = 'home' | 'listen' | 'think' | 'result';

type Pending = {
  loader: () => Promise<AudioInput>;
  label: string;
};

const promoteAlternative = (
  match: SongMatch,
  alternative: SongLink,
): SongMatch => ({
  ...match,
  confidence: alternative.confidence,
  song: alternative,
  alternatives: [
    match.song,
    ...match.alternatives.filter(item => item !== alternative),
  ].slice(0, 3),
});

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong';

export function Lyra() {
  const toast = useToast();
  const systemScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<ThemeMode>('auto');
  const [view, setView] = useState<ViewName>('home');
  const [pending, setPending] = useState<Pending | null>(null);
  const [source, setSource] = useState('');
  const [progress, setProgress] = useState<IdentifyProgress | null>(null);
  const [failure, setFailure] = useState<IdentifyFailure | null>(null);
  const [match, setMatch] = useState<SongMatch | null>(null);
  const [saved, setSaved] = useState<SongMatch[]>([]);
  const runToken = useRef(0);

  useEffect(() => {
    loadThemeMode()
      .then(setMode)
      .catch(() => {});
    loadSaved()
      .then(setSaved)
      .catch(() => {});
  }, []);

  const theme =
    THEMES[
      mode === 'auto' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode
    ];
  const styles = useMemo(
    () => makeStyles(theme, insets.top),
    [theme, insets.top],
  );

  const changeMode = (next: ThemeMode) => {
    setMode(next);
    storeThemeMode(next).catch(() => {});
  };

  const goHome = useCallback(() => {
    runToken.current += 1;
    setView('home');
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (view === 'home') {
          return false;
        }
        goHome();
        return true;
      },
    );
    return () => subscription.remove();
  }, [goHome, view]);

  const run = useCallback(async (job: Pending) => {
    const token = runToken.current + 1;
    runToken.current = token;
    setPending(job);
    setSource(job.label);
    setProgress({ step: 'preparing', model: MODELS[0], attempt: 1 });
    setFailure(null);
    setMatch(null);
    setView('think');
    const apiKey = process.env.GEMINI_API_KEY ?? '';
    if (!apiKey) {
      setFailure({ kind: 'missing-key' });
      return;
    }
    let audio: AudioInput;
    try {
      audio = await job.loader();
    } catch (error) {
      if (token === runToken.current) {
        setFailure({ kind: 'read', message: errorMessage(error) });
      }
      return;
    }
    if (token !== runToken.current) {
      return;
    }
    try {
      const result = await identifySong(audio, {
        apiKey,
        onProgress: event => {
          if (token === runToken.current) {
            setProgress(event);
          }
        },
      });
      if (token !== runToken.current) {
        return;
      }
      if (result.status === 'found') {
        setMatch(result.match);
        setView('result');
      } else {
        setFailure({
          kind: 'not-found',
          heardLyrics: result.heardLyrics,
          errors: result.errors,
        });
      }
    } catch (error) {
      if (token !== runToken.current) {
        return;
      }
      setFailure({
        kind: 'error',
        failures:
          error instanceof AllModelsFailedError
            ? error.failures
            : [{ model: MODELS[0], message: errorMessage(error) }],
      });
    }
  }, []);

  const startListening = useCallback(async () => {
    const granted = await requestMicPermission();
    if (granted) {
      setView('listen');
    } else {
      toast('Microphone access is needed to listen.');
    }
  }, [toast]);

  const upload = useCallback(async () => {
    try {
      const file = await pickAudioFile();
      if (!file) {
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        toast(
          `That file is too big (${displaySize(
            file.size,
          )}). The limit is 15 MB.`,
        );
        return;
      }
      await run({
        label: file.name,
        loader: () => loadAudioInput(file.uri, file.name, file.mimeType),
      });
    } catch (error) {
      toast(errorMessage(error));
    }
  }, [run, toast]);

  const recordingDone = useCallback(
    (uri: string) => {
      run({
        label: 'Your recording',
        loader: () => loadAudioInput(uri, 'recording.m4a', 'audio/mp4'),
      });
    },
    [run],
  );

  const toggleSave = useCallback(
    async (item: SongMatch) => {
      const key = matchKey(item);
      const exists = saved.some(entry => matchKey(entry) === key);
      const next = exists
        ? saved.filter(entry => matchKey(entry) !== key)
        : [item, ...saved];
      setSaved(next);
      toast(exists ? 'Removed from saved.' : 'Saved.');
      try {
        await storeSaved(next);
      } catch {
        toast('Could not save on this device.');
      }
    },
    [saved, toast],
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
      <View style={styles.body}>
        {view === 'home' && (
          <HomeScreen
            theme={theme}
            mode={mode}
            saved={saved}
            onModeChange={changeMode}
            onRecord={startListening}
            onUpload={upload}
            onOpenSaved={item => {
              setMatch(item);
              setView('result');
            }}
          />
        )}
        {view === 'listen' && (
          <ListenScreen
            theme={theme}
            onFinish={recordingDone}
            onCancel={goHome}
          />
        )}
        {view === 'think' && (
          <ThinkScreen
            theme={theme}
            source={source}
            progress={progress}
            failure={failure}
            onRetry={() => {
              if (pending) {
                run(pending);
              }
            }}
            onBack={goHome}
          />
        )}
        {view === 'result' && match && (
          <ResultScreen
            theme={theme}
            mode={mode}
            match={match}
            saved={saved}
            onModeChange={changeMode}
            onToggleSave={toggleSave}
            onPickAlternative={alternative =>
              setMatch(promoteAlternative(match, alternative))
            }
            onAgain={goHome}
          />
        )}
      </View>
      <ToastViewport theme={theme} bottomInset={insets.bottom} />
    </View>
  );
}

const makeStyles = (theme: Theme, top: number) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },
    body: { flex: 1, paddingTop: Math.max(12, top) },
  });
