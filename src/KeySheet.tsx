import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { looksLikeGeminiKey, maskApiKey, normalizeApiKey } from './apiKey';
import type { KeySource } from './apiKey';
import { Icon, IconName } from './icons';
import { font, shadow, Theme } from './theme';
import { Button } from './ui';

type KeySheetProps = {
  visible: boolean;
  theme: Theme;
  bottomInset: number;
  customKey: string;
  source: KeySource;
  onSave: (key: string) => void;
  onRemove: () => void;
  onClose: () => void;
};

const STATUS: Record<
  KeySource,
  { icon: IconName; text: string; tone: 'ok' | 'warn' }
> = {
  custom: { icon: 'shield-check', text: 'Your key is active', tone: 'ok' },
  bundled: {
    icon: 'shield-check',
    text: 'Using the key bundled with this build',
    tone: 'ok',
  },
  none: {
    icon: 'shield-alert',
    text: 'No key set. Lyra can’t identify songs without one.',
    tone: 'warn',
  },
};

type BodyProps = Omit<KeySheetProps, 'visible' | 'bottomInset'> & {
  styles: ReturnType<typeof makeStyles>;
};

function SheetBody({
  theme,
  customKey,
  source,
  onSave,
  onRemove,
  onClose,
  styles,
}: BodyProps) {
  const [value, setValue] = useState(customKey);
  const [revealed, setRevealed] = useState(false);
  const [notice, setNotice] = useState('');
  const trimmed = normalizeApiKey(value);
  const suspicious = trimmed !== '' && !looksLikeGeminiKey(trimmed);
  const status = STATUS[source];
  const tone = status.tone === 'ok' ? theme.ok : theme.warn;
  const warning = notice
    ? { text: notice, icon: 'alert' as const }
    : suspicious
    ? {
        text: 'That doesn’t look like a Gemini key. You can still save it.',
        icon: 'alert' as const,
      }
    : null;

  const save = () => {
    if (!trimmed) {
      setNotice('Paste a key first.');
      return;
    }
    onSave(trimmed);
  };

  return (
    <>
      <View style={styles.handle} />
      <View style={styles.top}>
        <View style={styles.topIcon}>
          <Icon name="key" size={20} color={theme.accentInk} />
        </View>
        <Text style={styles.title}>Gemini API key</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={({ pressed }) => [
            styles.close,
            pressed && styles.closePressed,
          ]}
        >
          <Icon name="x" size={18} color={theme.text} />
        </Pressable>
      </View>
      <Text style={styles.intro}>
        Paste your own key from Google AI Studio. It stays on this device and
        replaces the key bundled with this build.
      </Text>
      <View style={styles.field}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={setValue}
          placeholder="AIza…"
          placeholderTextColor={theme.muted}
          secureTextEntry={!revealed}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          textContentType="none"
          keyboardType="visible-password"
          returnKeyType="done"
          onSubmitEditing={save}
          selectionColor={theme.accent}
          accessibilityLabel="Gemini API key"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={revealed ? 'Hide key' : 'Show key'}
          onPress={() => setRevealed(current => !current)}
          style={styles.eye}
        >
          <Icon
            name={revealed ? 'eye-off' : 'eye'}
            size={18}
            color={theme.muted}
          />
        </Pressable>
      </View>
      {warning && (
        <View style={styles.statusRow}>
          <Icon name={warning.icon} size={14} color={theme.warn} />
          <Text style={[styles.statusText, { color: theme.warn }]}>
            {warning.text}
          </Text>
        </View>
      )}
      <View style={styles.statusRow}>
        <Icon name={status.icon} size={14} strokeWidth={2.25} color={tone} />
        <Text style={[styles.statusText, { color: tone }]}>
          {status.text}
          {source === 'custom' && customKey
            ? ` · ${maskApiKey(customKey)}`
            : ''}
        </Text>
      </View>
      <View style={styles.actions}>
        <Button
          title="Save key"
          icon="shield-check"
          variant="primary"
          theme={theme}
          onPress={save}
          disabled={!trimmed}
        />
      </View>
      {customKey !== '' && (
        <Button
          title="Remove key"
          icon="x"
          variant="plain"
          theme={theme}
          onPress={onRemove}
        />
      )}
      <Text style={styles.footnote}>Keys are stored only on this device.</Text>
    </>
  );
}

export function KeySheet({
  visible,
  theme,
  bottomInset,
  customKey,
  source,
  onSave,
  onRemove,
  onClose,
}: KeySheetProps) {
  const [mounted, setMounted] = useState(visible);
  const mountedRef = useRef(visible);
  const progress = useRef(new Animated.Value(0)).current;
  const styles = useMemo(
    () => makeStyles(theme, bottomInset),
    [theme, bottomInset],
  );

  useEffect(() => {
    if (visible) {
      if (!mountedRef.current) {
        mountedRef.current = true;
        setMounted(true);
      }
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      return;
    }
    if (!mountedRef.current) {
      return;
    }
    Animated.timing(progress, {
      toValue: 0,
      duration: 180,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        mountedRef.current = false;
        setMounted(false);
      }
    });
  }, [visible, progress]);

  const slide = useMemo(
    () => ({
      opacity: progress.interpolate({
        inputRange: [0, 0.6],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
      transform: [
        {
          translateY: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [160, 0],
          }),
        },
      ],
    }),
    [progress],
  );

  if (!mounted) {
    return null;
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.backdrop,
          { opacity: progress },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <KeyboardAvoidingView
        behavior="padding"
        pointerEvents="box-none"
        style={styles.keyboard}
      >
        <Animated.View style={[styles.sheet, slide]}>
          <SheetBody
            theme={theme}
            customKey={customKey}
            source={source}
            onSave={onSave}
            onRemove={onRemove}
            onClose={onClose}
            styles={styles}
          />
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const makeStyles = (theme: Theme, bottomInset: number) =>
  StyleSheet.create({
    backdrop: { backgroundColor: 'rgba(6, 8, 16, 0.55)' },
    keyboard: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
    sheet: {
      width: '100%',
      maxWidth: 520,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 22,
      paddingBottom: Math.max(18, bottomInset),
      backgroundColor: theme.surface,
      ...shadow(theme.shadow, -8, 24, 0.28, 14),
    },
    handle: {
      alignSelf: 'center',
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.line,
      marginTop: 10,
      marginBottom: 16,
    },
    top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    topIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.accent,
    },
    title: font('bold', 20, { color: theme.text, flex: 1 }),
    close: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closePressed: { backgroundColor: theme.bg },
    intro: font('regular', 14, {
      color: theme.muted,
      lineHeight: 20,
      marginTop: 12,
    }),
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.bg,
    },
    input: {
      flex: 1,
      paddingHorizontal: 14,
      paddingVertical: 13,
      fontSize: 15,
      color: theme.text,
    },
    eye: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
    },
    statusText: font('medium', 13, { flex: 1, lineHeight: 18 }),
    actions: { marginTop: 18 },
    footnote: font('regular', 12, {
      color: theme.muted,
      textAlign: 'center',
      marginTop: 10,
    }),
  });
