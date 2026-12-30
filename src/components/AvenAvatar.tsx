import React, { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/src/theme/useTheme';

const AVEN_AVATAR = require('../../assets/images/aven-avatar.png');

export type AgentStatus = 'idle' | 'online' | 'thinking' | 'streaming';

interface AvenAvatarProps {
  size?: number;
  status?: AgentStatus;
  showStatusDot?: boolean;
  showHalo?: boolean;
  rounded?: 'circle' | 'squircle';
  active?: boolean;
}

export function AvenAvatar({
  size = 40,
  status = 'idle',
  showStatusDot = false,
  showHalo = false,
  rounded = 'circle',
  active = false,
}: AvenAvatarProps) {
  const c = useTheme();
  const pulse = useSharedValue(1);
  const haloOpacity = useSharedValue(0.32);

  const isBusy = active || status === 'thinking' || status === 'streaming';

  useEffect(() => {
    if (isBusy) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 680, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.97, { duration: 680, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
      haloOpacity.value = withRepeat(
        withSequence(
          withTiming(0.62, { duration: 680, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.22, { duration: 680, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
    } else if (showHalo) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.03, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.98, { duration: 2200, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
      haloOpacity.value = withRepeat(
        withSequence(
          withTiming(0.45, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.18, { duration: 2200, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
    } else {
      pulse.value = 1;
      haloOpacity.value = 0.2;
    }
  }, [haloOpacity, isBusy, pulse, showHalo]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value * 1.18 }],
    opacity: haloOpacity.value,
  }));

  const ringAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: isBusy ? pulse.value : 1 }],
  }));

  const borderWidth = size >= 64 ? 2.2 : size >= 36 ? 1.8 : 1.5;
  const outerRadius = rounded === 'circle' ? size / 2 : size * 0.3;
  const innerSize = size - borderWidth * 2;
  const innerRadius = rounded === 'circle' ? innerSize / 2 : innerSize * 0.28;
  const dotSize = Math.max(8, Math.round(size * 0.22));

  const ringColors: [string, string, string] =
    status === 'thinking'
      ? ['#A855F7', '#6366F1', '#00D4FF']
      : status === 'streaming'
        ? ['#00D4FF', '#38BDF8', '#C026D3']
        : c.gradient;

  const statusColor =
    status === 'thinking'
      ? '#C084FC'
      : status === 'streaming'
        ? '#00D4FF'
        : c.success;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {(showHalo || isBusy) && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            {
              width: size,
              height: size,
              borderRadius: outerRadius,
            },
            haloStyle,
          ]}
        >
          <LinearGradient
            colors={ringColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[StyleSheet.absoluteFill, { borderRadius: outerRadius }]}
          />
        </Animated.View>
      )}

      <Animated.View style={ringAnimStyle}>
        <LinearGradient
          colors={ringColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: size,
            height: size,
            borderRadius: outerRadius,
            padding: borderWidth,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: innerSize,
              height: innerSize,
              borderRadius: innerRadius,
              overflow: 'hidden',
              backgroundColor: '#000000',
            }}
          >
            <Image
              source={AVEN_AVATAR}
              style={{ width: innerSize, height: innerSize }}
              resizeMode="cover"
            />
          </View>
        </LinearGradient>
      </Animated.View>

      {showStatusDot && (
        <View
          style={[
            styles.statusDot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              backgroundColor: statusColor,
              borderColor: c.bg,
              borderWidth: dotSize >= 12 ? 2.5 : 2,
              right: rounded === 'circle' ? 0 : -1,
              bottom: rounded === 'circle' ? 0 : -1,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  halo: {
    position: 'absolute',
  },
  statusDot: {
    position: 'absolute',
  },
});
