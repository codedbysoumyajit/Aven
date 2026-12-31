import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight } from 'lucide-react-native';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useTheme } from '@/src/theme/useTheme';
import { AvenAvatar } from '@/src/components/AvenAvatar';
import { GeminiBackdrop } from '@/src/components/GeminiBackdrop';

export default function OnboardingScreen() {
  const [name, setName] = useState('');
  const [focused, setFocused] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [launchName, setLaunchName] = useState('');
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const startSession = useAuthStore((s) => s.startSession);
  const router = useRouter();
  const c = useTheme();
  const insets = useSafeAreaInsets();

  const progress = useSharedValue(0);

  const progressStyle = useAnimatedStyle(() => ({
    width: `${Math.min(100, progress.value * 100)}%`,
  }));

  const trimmed = name.trim();
  const canContinue = trimmed.length > 0 && !initializing;

  const launch = async (targetName: string, isGuest: boolean) => {
    if (initializing) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setLaunchName(targetName);
    setInitializing(true);
    progress.value = withTiming(1, {
      duration: 620,
      easing: Easing.out(Easing.cubic),
    });

    await startSession(targetName, isGuest);
    setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace('/(main)');
    }, 660);
  };

  const handleSubmit = () => {
    if (!trimmed) {
      inputRef.current?.focus();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }
    launch(trimmed, false);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <GeminiBackdrop intensity="vivid" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <View
          style={[
            styles.centerWrap,
            {
              paddingTop: Math.max(insets.top, 20),
              paddingBottom: Math.max(insets.bottom, 20) + 12,
            },
          ]}
        >
          <Animated.View
            entering={FadeInDown.duration(600).springify()}
            style={styles.avatarStage}
          >
            <AvenAvatar
              size={112}
              status={initializing ? 'streaming' : 'online'}
              showHalo
              active={initializing}
            />
          </Animated.View>

          {!initializing ? (
            <>
              <Animated.View
                entering={FadeInUp.delay(100).duration(500)}
                style={styles.headingWrap}
              >
                <Text style={[styles.title, { color: c.text }]}>
                  What should I call you?
                </Text>
                <Text style={[styles.subtitle, { color: c.textSecondary }]}>
                  I&apos;m Aven, your AI companion.
                </Text>
              </Animated.View>

              <Animated.View
                entering={FadeInUp.delay(200).duration(500)}
                style={styles.inputSection}
              >
                <LinearGradient
                  colors={
                    focused || trimmed.length > 0
                      ? c.gradient
                      : [c.borderStrong, c.border, c.borderStrong]
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.inputGlowBorder}
                >
                  <View style={[styles.inputInner, { backgroundColor: c.inputBg }]}>
                    <TextInput
                      ref={inputRef}
                      style={[styles.nameInput, { color: c.text }]}
                      placeholder="Enter your name"
                      placeholderTextColor={c.textMuted}
                      value={name}
                      onChangeText={setName}
                      onFocus={() => setFocused(true)}
                      onBlur={() => setFocused(false)}
                      onSubmitEditing={handleSubmit}
                      returnKeyType="go"
                      autoCapitalize="words"
                      autoCorrect={false}
                      maxLength={32}
                    />

                    <TouchableOpacity onPress={handleSubmit} activeOpacity={0.85}>
                      {canContinue ? (
                        <LinearGradient
                          colors={c.gradient}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.goBtn}
                        >
                          <ArrowRight size={20} color="#FFFFFF" strokeWidth={2.5} />
                        </LinearGradient>
                      ) : (
                        <View
                          style={[styles.goBtn, { backgroundColor: c.surfaceLight }]}
                        >
                          <ArrowRight size={19} color={c.textMuted} strokeWidth={2.2} />
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>
                </LinearGradient>

                <Text style={[styles.hintText, { color: c.textMuted }]}>
                  {trimmed.length > 0
                    ? `Nice to meet you, ${trimmed}`
                    : 'Stored on your device · No account needed'}
                </Text>

                <TouchableOpacity
                  onPress={() => launch('Guest', true)}
                  activeOpacity={0.7}
                  style={styles.skipBtn}
                >
                  <Text style={[styles.skipText, { color: c.textSecondary }]}>
                    Continue as Guest
                  </Text>
                </TouchableOpacity>
              </Animated.View>
            </>
          ) : (
            <Animated.View
              entering={FadeIn.duration(240)}
              style={styles.launchingWrap}
            >
              <Text style={[styles.title, { color: c.text }]}>
                Welcome, {launchName}
              </Text>
              <Text style={[styles.subtitle, { color: c.textSecondary }]}>
                Setting things up…
              </Text>

              <View
                style={[styles.progressTrack, { backgroundColor: c.surfaceLight }]}
              >
                <Animated.View style={[styles.progressFillWrap, progressStyle]}>
                  <LinearGradient
                    colors={c.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>
              </View>
            </Animated.View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },

  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 26,
  },
  avatarStage: {
    marginBottom: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headingWrap: {
    alignItems: 'center',
    marginBottom: 28,
    maxWidth: 340,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 7,
    textAlign: 'center',
  },

  inputSection: {
    width: '100%',
    maxWidth: 380,
    gap: 14,
  },
  inputGlowBorder: {
    borderRadius: 999,
    padding: 1.5,
  },
  inputInner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingLeft: 22,
    paddingRight: 7,
    paddingVertical: 7,
  },
  nameInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '500',
    paddingVertical: Platform.OS === 'ios' ? 11 : 8,
    letterSpacing: -0.1,
  },
  goBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintText: {
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 2,
  },
  skipBtn: {
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 18,
    marginTop: 4,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
  },

  launchingWrap: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 300,
  },
  progressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 999,
    marginTop: 24,
    overflow: 'hidden',
  },
  progressFillWrap: {
    height: '100%',
    borderRadius: 999,
    overflow: 'hidden',
  },
});
