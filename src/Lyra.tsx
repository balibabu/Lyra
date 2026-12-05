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

import { normalizeApiKey, resolveApiKey } from './apiKey';
import {
  displaySize,
  loadAudioInput,
  MAX_FILE_BYTES,
  pickAudioFile,
  requestMicPermission,
} from './audio';
import { AllModelsFailedError, identifySong, MODELS } from './gemini';
import { rememberFound, replaceFound } from './history';
import { HomeScreen } from './screens/HomeScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { KeySheet } from './KeySheet';
import { ListenScreen } from './screens/ListenScreen';
import { ResultScreen } from './screens/ResultScreen';
import { ThinkScreen } from './screens/ThinkScreen';
import {
  clearApiKey,
  loadApiKey,
  loadHistory,
  loadSaved,
  loadThemeMode,
  matchKey,
  storeApiKey,
  storeHistory,
  storeSaved,
  storeThemeMode,
} from './storage';
import { ToastViewport, useToast } from './Toast';
import { THEMES, Theme } from './theme';
import type {
  AudioInput,
  HistoryEntry,
  IdentifyFailure,
  IdentifyProgress,
  SongLink,
  SongMatch,
  ThemeMode,
} from './types';

type ViewName = 'home' | 'listen' | 'think' | 'result' | 'history';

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

const BUNDLED_KEY = process.env.GEMINI_API_KEY ?? '';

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
  const [customKey, setCustomKey] = useState('');
  const [keySheet, setKeySheet] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const historyRef = useRef<HistoryEntry[]>([]);
  const runToken = useRef(0);

  useEffect(() => {
    loadThemeMode()
      .then(setMode)
      .catch(() => {});
    loadSaved()
      .then(setSaved)
      .catch(() => {});
    loadApiKey()
      .then(setCustomKey)
      .catch(() => {});
    loadHistory()
      .then(list => {
        historyRef.current = list;
        setHistory(list);
      })
      .catch(() => {});
  }, []);

  const commitHistory = useCallback(
    (next: HistoryEntry[]) => {
      historyRef.current = next;
      setHistory(next);
      storeHistory(next).catch(() =>
        toast('Could not save history on this device.'),
      );
    },
    [toast],
  );

  const theme =
    THEMES[
      mode === 'auto' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode
    ];
  const styles = useMemo(
    () => makeStyles(theme, insets.top),
    [theme, insets.top],
  );
  const apiKey = useMemo(
    () => resolveApiKey(customKey, BUNDLED_KEY),
    [customKey],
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
        if (keySheet) {
          setKeySheet(false);
          return true;
        }
        if (view === 'home') {
          return false;
        }
        goHome();
        return true;
      },
    );
    return () => subscription.remove();
  }, [goHome, keySheet, view]);

  const run = useCallback(
    async (job: Pending, key: string) => {
      const token = runToken.current + 1;
      runToken.current = token;
      setPending(job);
      setSource(job.label);
      setProgress({ step: 'preparing', model: MODELS[0], attempt: 1 });
      setFailure(null);
      setMatch(null);
      setView('think');
      if (!key) {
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
          apiKey: key,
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
          commitHistory(rememberFound(historyRef.current, result.match));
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
    },
    [commitHistory],
  );

  const startListening = useCallback(async () => {
    const granted = await requestMicPermission();
    if (granted) {
      setView('listen');
    } else {
      toast('Microphone access is needed to listen.');
    }
  }, [toast]);

  const saveKey = useCallback(
    async (value: string) => {
      const key = normalizeApiKey(value);
      try {
        await storeApiKey(key);
      } catch {
        toast('Could not save the key on this device.');
        return;
      }
      setCustomKey(key);
      setKeySheet(false);
      toast('API key saved.');
      if (view === 'think' && failure?.kind === 'missing-key' && pending) {
        run(pending, key);
      }
    },
    [failure, pending, run, toast, view],
  );

  const removeKey = useCallback(async () => {
    try {
      await clearApiKey();
    } catch {
      toast('Could not remove the key on this device.');
      return;
    }
    setCustomKey('');
    setKeySheet(false);
    toast(
      BUNDLED_KEY
        ? 'Removed. Using the bundled key.'
        : 'Removed. No API key set.',
    );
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
      await run(
        {
          label: file.name,
          loader: () => loadAudioInput(file.uri, file.name, file.mimeType),
        },
        apiKey.key,
      );
    } catch (error) {
      toast(errorMessage(error));
    }
  }, [apiKey.key, run, toast]);

  const recordingDone = useCallback(
    (uri: string) => {
      run(
        {
          label: 'Your recording',
          loader: () => loadAudioInput(uri, 'recording.m4a', 'audio/mp4'),
        },
        apiKey.key,
      );
    },
    [apiKey.key, run],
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

  const pickAlternative = (alternative: SongLink) => {
    if (!match) {
      return;
    }
    const next = promoteAlternative(match, alternative);
    const list = replaceFound(historyRef.current, match, next);
    if (list !== historyRef.current) {
      commitHistory(list);
    }
    setMatch(next);
  };

  const openHistory = () => setView('history');

  return (
    <View style={styles.root}>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
      <View style={styles.body}>
        {view === 'home' && (
          <HomeScreen
            theme={theme}
            mode={mode}
            saved={saved}
            keySecure={apiKey.source !== 'none'}
            onModeChange={changeMode}
            onKeyPress={() => setKeySheet(true)}
            onOpenHistory={openHistory}
            onRecord={startListening}
            onUpload={upload}
            onOpenSaved={item => {
              setMatch(item);
              setView('result');
            }}
          />
        )}
        {view === 'history' && (
          <HistoryScreen
            theme={theme}
            mode={mode}
            history={history}
            keySecure={apiKey.source !== 'none'}
            onModeChange={changeMode}
            onKeyPress={() => setKeySheet(true)}
            onBack={goHome}
            onOpen={item => {
              setMatch(item);
              setView('result');
            }}
            onClear={() => {
              commitHistory([]);
              toast('History cleared.');
            }}
            onRecord={startListening}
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
                run(pending, apiKey.key);
              }
            }}
            onAddKey={() => setKeySheet(true)}
            onBack={goHome}
          />
        )}
        {view === 'result' && match && (
          <ResultScreen
            theme={theme}
            mode={mode}
            match={match}
            saved={saved}
            keySecure={apiKey.source !== 'none'}
            onModeChange={changeMode}
            onKeyPress={() => setKeySheet(true)}
            onOpenHistory={openHistory}
            onToggleSave={toggleSave}
            onPickAlternative={pickAlternative}
            onAgain={goHome}
          />
        )}
      </View>
      <ToastViewport theme={theme} bottomInset={insets.bottom} />
      <KeySheet
        visible={keySheet}
        theme={theme}
        bottomInset={insets.bottom}
        customKey={customKey}
        source={apiKey.source}
        onSave={saveKey}
        onRemove={removeKey}
        onClose={() => setKeySheet(false)}
      />
    </View>
  );
}

const makeStyles = (theme: Theme, top: number) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },
    body: { flex: 1, paddingTop: Math.max(12, top) },
  });
