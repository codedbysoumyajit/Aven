import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { useEffect, useMemo, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSettingsStore } from '@/src/store/useSettingsStore';
import { useAuthStore } from '@/src/store/useAuthStore';
import { initDB } from '@/src/services/DatabaseService';
import { Colors } from '@/src/theme/colors';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const theme = useSettingsStore((s) => s.theme);
  const isDark = theme === 'dark';
  const loadSession = useAuthStore((s) => s.loadSession);
  const isReady = useAuthStore((s) => s.isReady);
  const [dbReady, setDbReady] = useState(false);

  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    const palette = isDark ? Colors.dark : Colors.light;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: palette.bg,
        card: palette.surface,
        text: palette.text,
        border: palette.border,
        primary: palette.primary,
      },
    };
  }, [isDark]);

  useEffect(() => {
    async function init() {
      try {
        await initDB();
        await loadSession();
      } catch (e) {
        console.error(e);
      } finally {
        setDbReady(true);
      }
    }
    init();
  }, [loadSession]);

  useEffect(() => {
    if (dbReady && isReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [dbReady, isReady]);

  if (!dbReady || !isReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: navTheme.colors.background }}>
      <ThemeProvider value={navTheme}>
        <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(main)" />
        </Stack>
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
