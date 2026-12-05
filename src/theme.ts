import { Platform, TextStyle, ViewStyle } from 'react-native';

export type Theme = {
  dark: boolean;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  line: string;
  accent: string;
  accentInk: string;
  ok: string;
  warn: string;
  shadow: string;
};

export type FontName = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';

const FONTS: Record<FontName, string> = {
  regular: 'BricolageGrotesque-Regular',
  medium: 'BricolageGrotesque-Medium',
  semibold: 'BricolageGrotesque-SemiBold',
  bold: 'BricolageGrotesque-Bold',
  extrabold: 'BricolageGrotesque-ExtraBold',
};

const LIGHT: Theme = {
  dark: false,
  bg: '#edf0f5',
  surface: '#ffffff',
  text: '#101828',
  muted: '#5b6678',
  line: '#d3d9e4',
  accent: '#3d3bf3',
  accentInk: '#ffffff',
  ok: '#16a34a',
  warn: '#d97706',
  shadow: '#0a0e1e',
};

const DARK: Theme = {
  dark: true,
  bg: '#0b0e17',
  surface: '#151a28',
  text: '#eef1fa',
  muted: '#98a2b8',
  line: '#262e42',
  accent: '#8a93ff',
  accentInk: '#0b0e17',
  ok: '#22c55e',
  warn: '#f59e0b',
  shadow: '#000000',
};

export const THEMES: Record<'light' | 'dark', Theme> = {
  light: LIGHT,
  dark: DARK,
};

export const font = (
  name: FontName,
  size: number,
  extra?: TextStyle,
): TextStyle => ({
  fontFamily: FONTS[name],
  fontSize: size,
  ...extra,
});

export const shadow = (
  color: string,
  offsetY: number,
  radius: number,
  opacity: number,
  elevation: number,
): ViewStyle =>
  Platform.select<ViewStyle>({
    ios: {
      shadowColor: color,
      shadowOffset: { width: 0, height: offsetY },
      shadowOpacity: opacity,
      shadowRadius: radius,
    },
    android: { elevation },
    default: {},
  }) ?? {};

export const hueFor = (value: string): number => {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) % 1000003;
  }
  return hash % 360;
};

export const hueColor = (value: string): string =>
  `hsl(${hueFor(value)}, 68%, 48%)`;
