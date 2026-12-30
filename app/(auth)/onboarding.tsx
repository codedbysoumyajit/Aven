import React, { useEffect, useRef, useState } from 'react';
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
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Sparkles, Terminal } from 'lucide-react-native';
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
  const pulseDot = useSharedValue(1);
  const scanX = useSharedValue(-1);

  useEffect(() => {
    pulseDot.value = withRepeat(
      withSequence(
        withTiming(0.35, { duration: 900 }),
        withTiming(1, { duration: 900 })
      ),
      -1,
      false
    );
    scanX.value = withRepeat(
      withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
      -1,
      false
    );
  }, [pulseDot, scanX]);

  const dotStyle = useAnimatedStyle(() => ({ opacity: pulseDot.value }));
  const progressStyle = useAnimatedStyle(() => ({
    width: `${Math.min(100, progress.value * 100)}%`,
  }));
  const scanStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: scanX.value * 180 }],
  }));

  const trimmed = name.trim();
  const canContinue = trimmed.length > 0 && !initializing;

  const launch = async (targetName: string, isGuest: boolean) => {
    if (initializing) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setLaunchName(targetName);
    setInitializing(true);
    progress.value = withTiming(1, {
      duration: 720,
      easing: Easing.out(Easing.cubic),
    });

    await startSession(targetName, isGuest);
    setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace('/(main)');
    }, 760);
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

      {/* Top HUD Telemetry Bar */}
      <Animated.View
        entering={FadeIn.duration(600)}
        style={[styles.hudBar, { paddingTop: Math.max(insets.top, 14) + 8 }]}
      >
        <View
          style={[
            styles.hudPill,
            { backgroundColor: c.surfaceGlass, borderColor: c.border },
          ]}
        >
          <Animated.View
            style={[styles.hudDot, { backgroundColor: c.accent }, dotStyle]}
          />
          <Text style={[styles.hudText, { color: c.textSecondary }]}>
            AVEN OS · {initializing ? 'SYNCING' : 'READY'}
          </Text>
        </View>
        <View
          style={[
            styles.hudPill,
            { backgroundColor: c.surfaceGlass, borderColor: c.border },
          ]}
        >
          <Terminal size={12} color={c.accent} />
          <Text style={[styles.hudText, { color: c.textSecondary }]}>LOCAL</Text>
        </View>
      </Animated.View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <View
          style={[
            styles.centerWrap,
            { paddingBottom: Math.max(insets.bottom, 20) + 12 },
          ]}
        >
          {/* Living Aven Avatar */}
          <Animated.View
            entering={FadeInDown.duration(650).springify()}
            style={styles.avatarStage}
          >
            <AvenAvatar
              size={112}
              status={initializing ? 'streaming' : 'online'}
              showHalo
              showStatusDot
              active={initializing}
            />
          </Animated.View>

          {!initializing ? (
            <>
              {/* Title & Prompt */}
              <Animated.View
                entering={FadeInUp.delay(120).duration(550)}
                style={styles.headingWrap}
              >
                <Text style={[styles.eyebrow, { color: c.accent }]}>
                  NEURAL LINK ESTABLISHED
                </Text>
                <Text style={[styles.title, { color: c.text }]}>
                  What should I call you?
                </Text>
                <Text style={[styles.subtitle, { color: c.textSecondary }]}>
                  I&apos;m Aven — your private, real-time AI agent.
                </Text>
              </Animated.View>

              {/* Futuristic Aurora Name Input */}
              <Animated.View
                entering={FadeInUp.delay(240).duration(550)}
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
                    {/* Subtle scanline shimmer */}
                    <Animated.View
                      pointerEvents="none"
                      style={[styles.scanWrap, scanStyle]}
                    >
                      <LinearGradient
                        colors={['transparent', c.accentGlow, 'transparent']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.scanLine}
                      />
                    </Animated.View>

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

                    <TouchableOpacity
                      onPress={handleSubmit}
                      activeOpacity={0.85}
                    >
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

                {/* Live Identity Preview */}
                <View style={styles.previewSlot}>
                  {trimmed.length > 0 ? (
                    <Animated.View
                      entering={FadeIn.duration(220)}
                      style={[
                        styles.previewPill,
                        { backgroundColor: c.primaryGlow, borderColor: c.accent + '35' },
                      ]}
                    >
                      <Sparkles size={13} color={c.accent} />
                      <Text style={[styles.previewText, { color: c.text }]}>
                        Ready to sync as{' '}
                        <Text style={{ color: c.accent, fontWeight: '700' }}>
                          {trimmed}
                        </Text>
                      </Text>
                    </Animated.View>
                  ) : (
                    <Text style={[styles.hintText, { color: c.textMuted }]}>
                      Stored strictly on your device · No account required
                    </Text>
                  )}
                </View>

                {/* Primary CTA */}
                <TouchableOpacity
                  onPress={handleSubmit}
                  activeOpacity={0.85}
                  disabled={!canContinue}
                  style={{ opacity: canContinue ? 1 : 0.55 }}
                >
                  <LinearGradient
                    colors={c.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.ctaBtn}
                  >
                    <Sparkles size={17} color="#FFFFFF" />
                    <Text style={styles.ctaText}>Initialize Aven</Text>
                    <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.4} />
                  </LinearGradient>
                </TouchableOpacity>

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
              entering={FadeIn.duration(260)}
              style={styles.launchingWrap}
            >
              <Text style={[styles.eyebrow, { color: c.accent }]}>
                INITIALIZING WORKSPACE
              </Text>
              <Text style={[styles.title, { color: c.text }]}>
                Welcome, {launchName}
              </Text>
              <Text style={[styles.subtitle, { color: c.textSecondary }]}>
                Preparing your private agent session…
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

  hudBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    zIndex: 10,
  },
  hudPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  hudDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  hudText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.0,
  },

  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  avatarStage: {
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headingWrap: {
    alignItems: 'center',
    marginBottom: 28,
    maxWidth: 360,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 10,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.7,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    textAlign: 'center',
  },

  inputSection: {
    width: '100%',
    maxWidth: 400,
    gap: 14,
  },
  inputGlowBorder: {
    borderRadius: 999,
    padding: 1.5,
    shadowColor: '#00D4FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 22,
    elevation: 10,
  },
  inputInner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingLeft: 22,
    paddingRight: 7,
    paddingVertical: 7,
    overflow: 'hidden',
  },
  scanWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 120,
    left: '30%',
  },
  scanLine: {
    flex: 1,
  },
  nameInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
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

  previewSlot: {
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  previewText: {
    fontSize: 13,
    fontWeight: '500',
  },
  hintText: {
    fontSize: 12,
    textAlign: 'center',
  },

  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 52,
    borderRadius: 18,
    marginTop: 4,
  },
  ctaText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  skipBtn: {
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  skipText: {
    fontSize: 13.5,
    fontWeight: '600',
  },

  launchingWrap: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
  },
  progressTrack: {
    width: '100%',
    height: 6,
    borderRadius: 999,
    marginTop: 26,
    overflow: 'hidden',
  },
  progressFillWrap: {
    height: '100%',
    borderRadius: 999,
    overflow: 'hidden',
  },
});
