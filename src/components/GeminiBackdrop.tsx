import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useIsDark } from '@/src/theme/useTheme';

interface GeminiBackdropProps {
  intensity?: 'subtle' | 'medium' | 'vivid';
}

export function GeminiBackdrop({ intensity = 'subtle' }: GeminiBackdropProps) {
  const isDark = useIsDark();

  const opacityScale =
    intensity === 'vivid' ? 1 : intensity === 'medium' ? 0.72 : 0.42;

  const blueColor = isDark ? '#38BDF8' : '#0EA5E9';
  const indigoColor = isDark ? '#4F8EF7' : '#3B82F6';
  const violetColor = isDark ? '#9B6BFF' : '#8B5CF6';

  const baseOpacity = isDark ? 0.24 : 0.14;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <RadialGradient id="glowTopLeft" cx="15%" cy="10%" r="55%">
            <Stop
              offset="0%"
              stopColor={blueColor}
              stopOpacity={baseOpacity * opacityScale}
            />
            <Stop offset="100%" stopColor={blueColor} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="glowTopRight" cx="90%" cy="22%" r="52%">
            <Stop
              offset="0%"
              stopColor={violetColor}
              stopOpacity={baseOpacity * 0.95 * opacityScale}
            />
            <Stop offset="100%" stopColor={violetColor} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="glowBottom" cx="50%" cy="96%" r="60%">
            <Stop
              offset="0%"
              stopColor={indigoColor}
              stopOpacity={baseOpacity * 0.8 * opacityScale}
            />
            <Stop offset="100%" stopColor={indigoColor} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowTopLeft)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowTopRight)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowBottom)" />
      </Svg>
    </View>
  );
}
