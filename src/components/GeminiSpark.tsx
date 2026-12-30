import React, { useEffect } from 'react';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Path, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

export type SparkVariant = 'default' | 'helium' | 'hydrogen' | 'tokenharbor' | 'nvidia';

interface GeminiSparkProps {
  size?: number;
  animated?: boolean;
  spinning?: boolean;
  variant?: SparkVariant;
  idSuffix?: string;
}

const PALETTES: Record<SparkVariant, readonly [string, string, string]> = {
  default: ['#00D4FF', '#5B7CFA', '#B84DFF'],
  helium: ['#00D4FF', '#5B7CFA', '#B84DFF'],
  hydrogen: ['#34D399', '#38BDF8', '#6366F1'],
  tokenharbor: ['#38BDF8', '#5B7CFA', '#818CF8'],
  nvidia: ['#76B900', '#22D3EE', '#0EA5E9'],
};

export function GeminiSpark({
  size = 24,
  animated = false,
  spinning = false,
  variant = 'default',
  idSuffix = 'main',
}: GeminiSparkProps) {
  const scale = useSharedValue(1);
  const rotation = useSharedValue(0);
  const colors = PALETTES[variant];
  const gradId = `sparkGrad_${variant}_${idSuffix}`;

  useEffect(() => {
    if (spinning) {
      rotation.value = withRepeat(
        withTiming(360, { duration: 2800, easing: Easing.linear }),
        -1,
        false
      );
      scale.value = withRepeat(
        withSequence(
          withTiming(1.12, { duration: 700, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.88, { duration: 700, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
    } else if (animated) {
      scale.value = withRepeat(
        withSequence(
          withTiming(1.08, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.95, { duration: 1800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
      rotation.value = withRepeat(
        withSequence(
          withTiming(8, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
          withTiming(-8, { duration: 2400, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
    } else {
      scale.value = 1;
      rotation.value = 0;
    }
  }, [animated, spinning, rotation, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${rotation.value}deg` }],
  }));

  return (
    <Animated.View style={[{ width: size, height: size }, animatedStyle]}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Defs>
          <SvgLinearGradient id={gradId} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor={colors[0]} />
            <Stop offset="50%" stopColor={colors[1]} />
            <Stop offset="100%" stopColor={colors[2]} />
          </SvgLinearGradient>
        </Defs>
        <Path
          d="M12 1.5C12.35 7.45 16.55 11.65 22.5 12C16.55 12.35 12.35 16.55 12 22.5C11.65 16.55 7.45 12.35 1.5 12C7.45 11.65 11.65 7.45 12 1.5Z"
          fill={`url(#${gradId})`}
        />
      </Svg>
    </Animated.View>
  );
}
