import React, { ReactNode, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { shadow, Theme } from './theme';

type DiscProps = {
  size: number;
  theme: Theme;
  spinning?: boolean;
  ring?: number;
  children?: ReactNode;
};

const RING_INSET = 12;
const RING_CIRCUMFERENCE = 2 * Math.PI * 48;
const GROOVES = [36, 38, 40, 42, 44, 46, 48];

const polar = (radius: number, degrees: number) => {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return {
    x: 50 + radius * Math.cos(radians),
    y: 50 + radius * Math.sin(radians),
  };
};

const sector = (radius: number, from: number, to: number) => {
  const start = polar(radius, from);
  const end = polar(radius, to);
  const largeArc = to - from > 180 ? 1 : 0;
  return `M50 50 L${start.x.toFixed(2)} ${start.y.toFixed(
    2,
  )} A${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(
    2,
  )} Z`;
};

export function Disc({
  size,
  theme,
  spinning = false,
  ring,
  children,
}: DiscProps) {
  const rotation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!spinning) {
      return;
    }
    const loop = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 2400,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [rotation, spinning]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        wrap: { width: size + RING_INSET * 2, height: size + RING_INSET * 2 },
        disc: {
          position: 'absolute',
          left: RING_INSET,
          top: RING_INSET,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#14161f',
          borderWidth: 1,
          borderColor: theme.line,
          overflow: 'hidden',
          ...shadow(theme.shadow, 22, 18, 0.6, 12),
        },
        spinner: { width: size, height: size },
        ringWrap: {
          ...StyleSheet.absoluteFill,
          transform: [{ rotate: '-90deg' }],
        },
        content: {
          ...StyleSheet.absoluteFill,
          alignItems: 'center',
          justifyContent: 'center',
        },
      }),
    [size, theme],
  );

  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const rotating = useMemo(() => ({ transform: [{ rotate: spin }] }), [spin]);

  return (
    <View style={styles.wrap}>
      {ring !== undefined && (
        <View style={styles.ringWrap} pointerEvents="none">
          <Svg
            width={size + RING_INSET * 2}
            height={size + RING_INSET * 2}
            viewBox="0 0 100 100"
          >
            <Circle
              cx={50}
              cy={50}
              r={48}
              fill="none"
              stroke={theme.line}
              strokeWidth={2}
            />
            <Circle
              cx={50}
              cy={50}
              r={48}
              fill="none"
              stroke={theme.accent}
              strokeWidth={2}
              strokeLinecap="round"
              strokeDasharray={[RING_CIRCUMFERENCE, RING_CIRCUMFERENCE]}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - ring)}
            />
          </Svg>
        </View>
      )}
      <View style={styles.disc}>
        <Animated.View style={[styles.spinner, rotating]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Circle cx={50} cy={50} r={50} fill="#14161f" />
            <Path d={sector(50, 20, 114)} fill="#2e3345" opacity={0.5} />
            <Path d={sector(50, 42, 92)} fill="#3a415a" opacity={0.55} />
            <Path d={sector(50, 200, 293)} fill="#2e3345" opacity={0.5} />
            <Path d={sector(50, 222, 271)} fill="#3a415a" opacity={0.55} />
            {GROOVES.map(radius => (
              <Circle
                key={radius}
                cx={50}
                cy={50}
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.07)"
                strokeWidth={1}
              />
            ))}
            <Circle cx={50} cy={50} r={32} fill={theme.accent} />
            <Circle cx={50} cy={36.5} r={2} fill="#ffffff" />
          </Svg>
        </Animated.View>
      </View>
      <View style={styles.content}>{children}</View>
    </View>
  );
}
