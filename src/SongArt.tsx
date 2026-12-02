import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from './icons';
import { hueColor } from './theme';
import type { SongLink } from './types';

type SongArtProps = {
  song: SongLink;
  iconSize?: number;
  thumbnail?: string | null;
  style?: StyleProp<ViewStyle>;
};

const RINGS = [10, 28, 46, 64, 82, 100, 118];

export function SongArt({ song, iconSize = 76, thumbnail, style }: SongArtProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [thumbnail]);

  const color = hueColor(`${song.title} ${song.artist}`);
  const styles = useMemo(
    () =>
      StyleSheet.create({
        art: {
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: color,
          overflow: 'hidden',
        },
        image: { ...StyleSheet.absoluteFill },
      }),
    [color],
  );

  return (
    <View style={[styles.art, style]}>
      <Svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
      >
        {RINGS.map(radius => (
          <Circle
            key={radius}
            cx={72}
            cy={28}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth={2}
          />
        ))}
      </Svg>
      <Icon name="note" size={iconSize} color="#ffffff" />
      {thumbnail && !failed && (
        <Image
          source={{ uri: thumbnail }}
          style={styles.image}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}
