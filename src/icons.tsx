import React from 'react';
import { StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'mic'
  | 'stop'
  | 'upload'
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'heart'
  | 'share'
  | 'note'
  | 'play'
  | 'external'
  | 'alert'
  | 'retry'
  | 'search';

type Brush = {
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeLinecap: 'round';
  strokeLinejoin: 'round';
};

type IconProps = {
  name: IconName;
  color: string;
  size?: number;
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const render = (name: IconName, brush: Brush) => {
  switch (name) {
    case 'mic':
      return (
        <>
          <Path
            d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"
            {...brush}
          />
          <Path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3" {...brush} />
        </>
      );
    case 'stop':
      return (
        <Rect x={6} y={6} width={12} height={12} rx={2} fill={brush.stroke} />
      );
    case 'upload':
      return (
        <Path
          d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"
          {...brush}
        />
      );
    case 'sun':
      return (
        <>
          <Circle cx={12} cy={12} r={4} {...brush} />
          <Path
            d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"
            {...brush}
          />
        </>
      );
    case 'moon':
      return <Path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" {...brush} />;
    case 'monitor':
      return (
        <>
          <Rect x={2} y={3} width={20} height={14} rx={2} {...brush} />
          <Path d="M8 21h8M12 17v4" {...brush} />
        </>
      );
    case 'heart':
      return (
        <Path
          d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
          {...brush}
        />
      );
    case 'share':
      return (
        <Path
          d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13"
          {...brush}
        />
      );
    case 'note':
      return (
        <>
          <Path d="M9 18V5l12-2v13" {...brush} />
          <Circle cx={6} cy={18} r={3} {...brush} />
          <Circle cx={18} cy={16} r={3} {...brush} />
        </>
      );
    case 'play':
      return (
        <Path
          d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z"
          fill={brush.stroke}
        />
      );
    case 'external':
      return (
        <Path
          d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"
          {...brush}
        />
      );
    case 'alert':
      return (
        <>
          <Circle cx={12} cy={12} r={10} {...brush} />
          <Path d="M12 8v4M12 16h.01" {...brush} />
        </>
      );
    case 'retry':
      return (
        <>
          <Path d="M21 12a9 9 0 1 1-2.64-6.36" {...brush} />
          <Path d="M21 3v6h-6" {...brush} />
        </>
      );
    case 'search':
      return (
        <>
          <Circle cx={11} cy={11} r={7} {...brush} />
          <Path d="m20 20-3.5-3.5" {...brush} />
        </>
      );
    default:
      return null;
  }
};

const baseStyle = StyleSheet.create({ base: { flexShrink: 0 } }).base;

export function Icon({
  name,
  color,
  size = 20,
  filled = false,
  style,
}: IconProps) {
  const brush: Brush = {
    fill: filled ? color : 'none',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={[baseStyle, style]}
    >
      {render(name, brush)}
    </Svg>
  );
}
