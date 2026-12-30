import React from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useHeaderHeight } from '@react-navigation/elements';
import { useIsDark } from '@/src/theme/useTheme';

export function TopBarFade() {
  const headerHeight = useHeaderHeight();
  const isDark = useIsDark();

  const colors: [string, string, string] = isDark
    ? ['rgba(4, 5, 11, 0.30)', 'rgba(4, 5, 11, 0.10)', 'rgba(4, 5, 11, 0)']
    : ['rgba(247, 249, 254, 0.48)', 'rgba(247, 249, 254, 0.16)', 'rgba(247, 249, 254, 0)'];

  return (
    <LinearGradient
      colors={colors}
      locations={[0, 0.5, 1]}
      pointerEvents="none"
      style={[styles.fade, { height: headerHeight + 8 }]}
    />
  );
}

const styles = StyleSheet.create({
  fade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
});
