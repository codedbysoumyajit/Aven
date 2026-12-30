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

const AGENT_PHASES = [
  'Planning steps…',
  'Reasoning through context…',
  'Synthesizing answer…',
];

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
        withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
        -1,
        false
      )
    );
    pulse.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(0.88, { duration: 650, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.24, { duration: 650, easing: Easing.inOut(Easing.ease) })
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

export function ThinkingAnimation({ status }: { status?: string }) {
  const c = useTheme();
  const [labelIdx, setLabelIdx] = useState(0);

  useEffect(() => {
    if (status) return;
    const id = setInterval(() => {
      setLabelIdx((i) => (i + 1) % AGENT_PHASES.length);
    }, 1700);
    return () => clearInterval(id);
  }, [status]);

  return (
    <View style={[styles.container, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.statusRow}>
        <GeminiSpark size={15} spinning idSuffix="thinking" />
        <Text style={[styles.label, { color: c.text }]}>
          {status ?? AGENT_PHASES[labelIdx]}
        </Text>
      </View>

      <View style={styles.barsWrap}>
        <AuroraBar width="96%" delay={0} gradient={c.gradient} />
        <AuroraBar width="78%" delay={140} gradient={c.gradient} />
        <AuroraBar width="52%" delay={280} gradient={c.gradient} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    width: '100%',
    maxWidth: 320,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  barsWrap: {
    gap: 7,
  },
  barTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'rgba(140, 160, 225, 0.14)',
  },
  barFill: {
    flex: 1,
    width: '160%',
    marginLeft: '-30%',
    borderRadius: 999,
  },
});
