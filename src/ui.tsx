import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';

import { Icon, IconName } from './icons';
import { font, Theme } from './theme';
import type { KeySource } from './apiKey';
import type { ThemeMode } from './types';

type ButtonProps = {
  title: string;
  onPress: () => void;
  theme: Theme;
  variant?: 'default' | 'primary' | 'plain';
  icon?: IconName;
  iconFilled?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  title,
  onPress,
  theme,
  variant = 'default',
  icon,
  iconFilled,
  disabled = false,
  style,
}: ButtonProps) {
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const isPlain = variant === 'plain';
  const isPrimary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={disabled ? { disabled: true } : undefined}
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        isPlain && styles.plain,
        isPrimary && styles.primary,
        (pressed || disabled) && styles.pressed,
        style,
      ]}
    >
      {icon && (
        <Icon
          name={icon}
          size={18}
          color={isPrimary ? theme.accentInk : theme.accent}
          filled={iconFilled}
        />
      )}
      <Text
        style={[
          styles.label,
          isPrimary && styles.primaryLabel,
          isPlain && styles.plainLabel,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

type ChipProps = {
  label: string;
  theme: Theme;
  icon?: IconName;
  numberOfLines?: number;
  style?: StyleProp<ViewStyle>;
};

export function Chip({ label, theme, icon, numberOfLines, style }: ChipProps) {
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <View style={[styles.chip, style]}>
      {icon && <Icon name={icon} size={14} color={theme.muted} />}
      <Text style={styles.chipText} numberOfLines={numberOfLines}>
        {label}
      </Text>
    </View>
  );
}

type ThemeSwitchProps = {
  mode: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  theme: Theme;
};

const MODES: { mode: ThemeMode; icon: IconName; label: string }[] = [
  { mode: 'auto', icon: 'monitor', label: 'Follows the system theme' },
  { mode: 'light', icon: 'sun', label: 'Light theme' },
  { mode: 'dark', icon: 'moon', label: 'Dark theme' },
];

const nextMode = (mode: ThemeMode): ThemeMode =>
  MODES[(MODES.findIndex(option => option.mode === mode) + 1) % MODES.length]
    .mode;

export function ThemeSwitch({ mode, onChange, theme }: ThemeSwitchProps) {
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const turns = useRef(new Animated.Value(0)).current;
  const count = useRef(0);
  const current = MODES.find(option => option.mode === mode) ?? MODES[0];
  const spin = turns.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const rotating = useMemo(() => ({ transform: [{ rotate: spin }] }), [spin]);

  const press = () => {
    count.current += 1;
    Animated.timing(turns, {
      toValue: count.current,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    onChange(nextMode(mode));
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Theme: ${current.label}`}
      accessibilityHint="Switches to the next theme"
      onPress={press}
      style={({ pressed }) => [styles.segmentButton, pressed && styles.pressed]}
    >
      <Animated.View style={rotating}>
        <Icon name={current.icon} size={18} color={theme.text} />
      </Animated.View>
    </Pressable>
  );
}

export function Header(
  props: ViewProps & { theme: Theme; children?: React.ReactNode },
) {
  const { theme, ...rest } = props;
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return <View {...rest} style={[styles.header, rest.style]} />;
}

export function HeaderActions({
  theme,
  children,
}: {
  theme: Theme;
  children: React.ReactNode;
}) {
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return <View style={styles.actions}>{children}</View>;
}

type IconButtonProps = {
  icon: IconName;
  label: string;
  hint?: string;
  onPress: () => void;
  theme: Theme;
};

export function IconButton({
  icon,
  label,
  hint,
  onPress,
  theme,
}: IconButtonProps) {
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.segmentButton, pressed && styles.pressed]}
    >
      <Icon name={icon} size={18} color={theme.text} />
    </Pressable>
  );
}

type KeyButtonProps = {
  source: KeySource;
  onPress: () => void;
  theme: Theme;
};

const KEY_BADGE: Record<
  KeySource,
  { icon: IconName; label: string; tone: 'ok' | 'warn' }
> = {
  custom: { icon: 'zap', label: 'API key, your own, fast', tone: 'ok' },
  bundled: { icon: 'hourglass', label: 'API key, default, slow', tone: 'warn' },
  none: { icon: 'shield-alert', label: 'API key, not set', tone: 'warn' },
};

export function KeyButton({ source, onPress, theme }: KeyButtonProps) {
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const scale = useRef(new Animated.Value(1)).current;
  const initial = useRef(true);
  const state = KEY_BADGE[source];

  useEffect(() => {
    if (initial.current) {
      initial.current = false;
      return;
    }
    scale.setValue(0.3);
    Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      tension: 140,
      useNativeDriver: true,
    }).start();
  }, [source, scale]);

  const badge = useMemo(
    () => ({
      backgroundColor: state.tone === 'ok' ? theme.ok : theme.warn,
      borderColor: theme.bg,
      transform: [{ scale }],
    }),
    [state.tone, theme.ok, theme.warn, theme.bg, scale],
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={state.label}
      accessibilityHint="Lets you set your own Gemini API key"
      onPress={onPress}
      style={({ pressed }) => [styles.segmentButton, pressed && styles.pressed]}
    >
      <Icon name="key" size={18} color={theme.text} />
      <Animated.View style={[styles.badge, badge]}>
        <Icon
          name={state.icon}
          size={12}
          strokeWidth={2.5}
          color={theme.accentInk}
        />
      </Animated.View>
    </Pressable>
  );
}

export function Spinner({ theme, size = 20 }: { theme: Theme; size?: number }) {
  const rotation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 800,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [rotation]);

  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const rotating = useMemo(() => ({ transform: [{ rotate: spin }] }), [spin]);
  const ring = useMemo(
    () => ({
      width: size,
      height: size,
      borderRadius: size / 2,
      borderWidth: 2,
      borderColor: theme.line,
      borderTopColor: theme.accent,
    }),
    [size, theme],
  );

  return <Animated.View style={[ring, rotating]} />;
}

type CaptionProps = TextProps & {
  theme: Theme;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';
  size?: number;
  muted?: boolean;
};

export function TextBlock({
  theme,
  weight = 'regular',
  size = 16,
  muted,
  style,
  ...rest
}: CaptionProps) {
  return (
    <Text
      {...rest}
      style={[
        font(weight, size, { color: muted ? theme.muted : theme.text }),
        style,
      ]}
    />
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    button: {
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderRadius: 14,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
    },
    primary: {
      backgroundColor: theme.accent,
      borderColor: theme.accent,
    },
    plain: {
      flexGrow: 0,
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      paddingHorizontal: 26,
      paddingVertical: 10,
    },
    pressed: { opacity: 0.75 },
    label: font('semibold', 16, { color: theme.text, textAlign: 'center' }),
    primaryLabel: font('semibold', 16, {
      color: theme.accentInk,
      textAlign: 'center',
    }),
    plainLabel: font('semibold', 16, {
      color: theme.text,
      textAlign: 'center',
    }),
    chip: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      maxWidth: '100%',
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 99,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
    },
    chipText: font('regular', 14, { color: theme.muted }),
    segmentButton: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 20,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
    },
    badge: {
      position: 'absolute',
      right: -4,
      bottom: -4,
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    header: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 4,
    },
  });
