import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/src/theme/useTheme';
import { GeminiSpark } from './GeminiSpark';

const STATUS_MESSAGES = ['Thinking…', 'Analyzing context…', 'Composing response…'];

function AuroraBar({
  width,
  delay,
  gradient,
}: {
  width: `${number}%`;
  delay: number;
  gradient: [string, string, string];
}) {
  const translateX = useSharedValue(-1);
  const pulse = useSharedValue(0.35);

  useEffect(() => {
    translateX.value = withDelay(
      delay,
      withRepeat(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        -1,
        false
      )
    );
    pulse.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(0.85, { duration: 750, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.28, { duration: 750, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      )
    );
  }, [delay, pulse, translateX]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
    transform: [{ translateX: translateX.value * 40 }],
  }));

  return (
    <View style={[styles.barTrack, { width }]}>
      <Animated.View style={[StyleSheet.absoluteFill, animStyle]}>
        <LinearGradient
          colors={gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.barFill}
        />
      </Animated.View>
    </View>
  );
}

export function ThinkingAnimation() {
  const c = useTheme();
  const [labelIdx, setLabelIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setLabelIdx((i) => (i + 1) % STATUS_MESSAGES.length);
    }, 2400);
    return () => clearInterval(id);
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.statusRow}>
        <GeminiSpark size={18} spinning idSuffix="thinking" />
        <Text style={[styles.label, { color: c.textSecondary }]}>
          {STATUS_MESSAGES[labelIdx]}
        </Text>
      </View>

      <View style={styles.barsWrap}>
        <AuroraBar width="96%" delay={0} gradient={c.gradient} />
        <AuroraBar width="82%" delay={180} gradient={c.gradient} />
        <AuroraBar width="60%" delay={360} gradient={c.gradient} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 6,
    gap: 12,
    width: '100%',
    maxWidth: 320,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  barsWrap: {
    gap: 8,
  },
  barTrack: {
    height: 9,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'rgba(148, 163, 214, 0.10)',
  },
  barFill: {
    flex: 1,
    width: '160%',
    marginLeft: '-30%',
    borderRadius: 999,
  },
});
