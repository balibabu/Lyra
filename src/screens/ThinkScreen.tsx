import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { MODELS } from '../gemini';
import { Disc } from '../Disc';
import { Icon, IconName } from '../icons';
import { font, Theme } from '../theme';
import type { IdentifyFailure, IdentifyProgress, ModelFailure } from '../types';
import { Button, Chip, Spinner } from '../ui';

type ThinkScreenProps = {
  theme: Theme;
  source: string;
  progress: IdentifyProgress | null;
  failure: IdentifyFailure | null;
  onRetry: () => void;
  onAddKey: () => void;
  onBack: () => void;
};

const STEPS = [
  'Preparing your audio',
  'Listening with Gemini',
  'Reading the match',
];
const STEP_INDEX: Record<IdentifyProgress['step'], number> = {
  preparing: 0,
  listening: 1,
  parsing: 2,
};

type PanelProps = {
  theme: Theme;
  icon: IconName;
  title: string;
  text?: string;
  extra?: string;
  failures?: ModelFailure[];
  actions: { title: string; primary?: boolean; onPress: () => void }[];
};

function Panel({
  theme,
  icon,
  title,
  text,
  extra,
  failures,
  actions,
}: PanelProps) {
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <View style={styles.panel}>
      <View style={styles.panelIcon}>
        <Icon name={icon} size={22} color={theme.accent} />
      </View>
      <Text style={styles.panelTitle}>{title}</Text>
      {text ? <Text style={styles.panelText}>{text}</Text> : null}
      {extra ? <Text style={styles.panelExtra}>{extra}</Text> : null}
      {failures && failures.length > 0 && (
        <View style={styles.failures}>
          {failures.map(item => (
            <Text key={item.model} style={styles.failure}>
              {item.model}: {item.message}
            </Text>
          ))}
        </View>
      )}
      <View style={styles.actions}>
        {actions.map(action => (
          <Button
            key={action.title}
            title={action.title}
            variant={action.primary ? 'primary' : 'default'}
            onPress={action.onPress}
            theme={theme}
          />
        ))}
      </View>
    </View>
  );
}

export function ThinkScreen({
  theme,
  source,
  progress,
  failure,
  onRetry,
  onAddKey,
  onBack,
}: ThinkScreenProps) {
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const current = progress ? STEP_INDEX[progress.step] : 0;
  const listening = !failure && progress?.step === 'listening';
  const back = { title: 'Back', onPress: onBack };
  const retry = { title: 'Try again', primary: true, onPress: onRetry };

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.page}>
        <View style={styles.discWrap}>
          <Disc size={130} theme={theme} spinning={!failure} />
        </View>
        <Text style={styles.h1}>
          {failure ? failureTitle(failure.kind) : 'Finding your song'}
        </Text>
        <Chip
          label={source}
          theme={theme}
          icon="note"
          numberOfLines={1}
          style={styles.chip}
        />
        {!failure && (
          <View style={styles.steps}>
            {STEPS.map((label, index) => {
              const state =
                index < current ? 'done' : index === current ? 'on' : 'pending';
              return (
                <View
                  key={label}
                  style={[
                    styles.step,
                    state === 'pending' && styles.stepPending,
                  ]}
                >
                  {state === 'done' && (
                    <View style={styles.done}>
                      <Text style={styles.doneMark}>✓</Text>
                    </View>
                  )}
                  {state === 'on' && <Spinner theme={theme} />}
                  {state === 'pending' && <View style={styles.dot} />}
                  <Text style={styles.stepText}>{label}</Text>
                </View>
              );
            })}
          </View>
        )}
        {listening && progress && (
          <View style={styles.status}>
            <Text style={styles.statusText}>
              {progress.model} · attempt {progress.attempt} of {MODELS.length}
            </Text>
            {progress.note && (
              <Text style={styles.note}>Last try: {progress.note}</Text>
            )}
          </View>
        )}
        {failure?.kind === 'missing-key' && (
          <Panel
            theme={theme}
            icon="key"
            title="No API key"
            text="Add your Gemini API key to identify songs. It stays on this device."
            actions={[
              { title: 'Add API key', primary: true, onPress: onAddKey },
              back,
            ]}
          />
        )}
        {failure?.kind === 'read' && (
          <Panel
            theme={theme}
            icon="alert"
            title="Couldn’t read the audio"
            text={failure.message}
            actions={[retry, back]}
          />
        )}
        {failure?.kind === 'not-found' && (
          <Panel
            theme={theme}
            icon="search"
            title="Couldn’t identify this song"
            text="Try a clearer or longer clip, closer to the speaker."
            extra={
              failure.heardLyrics
                ? `Heard: “${failure.heardLyrics}”`
                : undefined
            }
            failures={failure.errors}
            actions={[retry, back]}
          />
        )}
        {failure?.kind === 'error' && (
          <Panel
            theme={theme}
            icon="alert"
            title="All models failed"
            text="Every model in the list returned an error."
            failures={failure.failures}
            actions={[retry, back]}
          />
        )}
      </View>
    </ScrollView>
  );
}

const failureTitle = (kind: IdentifyFailure['kind']) => {
  switch (kind) {
    case 'missing-key':
      return 'No API key';
    case 'read':
      return 'Couldn’t read the audio';
    case 'not-found':
      return 'No match yet';
    case 'error':
      return 'All models failed';
    default:
      return 'Finding your song';
  }
};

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
    discWrap: { marginTop: 24 },
    h1: font('extrabold', 34, {
      color: theme.text,
      lineHeight: 36,
      letterSpacing: -1.2,
      marginTop: 18,
      marginBottom: 8,
      textAlign: 'center',
    }),
    chip: { maxWidth: 260 },
    steps: {
      width: '100%',
      maxWidth: 290,
      marginTop: 24,
      alignItems: 'flex-start',
    },
    step: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 8,
    },
    stepPending: { opacity: 0.55 },
    dot: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: theme.line,
    },
    done: {
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.accent,
    },
    doneMark: font('bold', 11, { color: theme.accentInk, lineHeight: 13 }),
    stepText: font('regular', 16, { color: theme.text }),
    status: { marginTop: 18, alignItems: 'center' },
    statusText: font('medium', 14, { color: theme.muted, textAlign: 'center' }),
    note: font('regular', 13, {
      color: theme.muted,
      textAlign: 'center',
      marginTop: 4,
    }),
    panel: {
      width: '100%',
      alignItems: 'center',
      marginTop: 28,
      padding: 20,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.surface,
    },
    panelIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.accent,
      marginBottom: 12,
    },
    panelTitle: font('bold', 20, { color: theme.text, textAlign: 'center' }),
    panelText: font('regular', 15, {
      color: theme.muted,
      lineHeight: 21,
      textAlign: 'center',
      marginTop: 6,
    }),
    panelExtra: font('medium', 15, {
      color: theme.text,
      lineHeight: 21,
      textAlign: 'center',
      marginTop: 12,
    }),
    failures: { width: '100%', marginTop: 14, gap: 4 },
    failure: font('regular', 13, { color: theme.muted, textAlign: 'center' }),
    actions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 20 },
  });
