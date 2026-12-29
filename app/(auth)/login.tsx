import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react-native';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useTheme } from '@/src/theme/useTheme';
import { GeminiBackdrop } from '@/src/components/GeminiBackdrop';
import { GeminiSpark } from '@/src/components/GeminiSpark';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [error, setError] = useState('');
  const { login, loginAsGuest } = useAuthStore();
  const router = useRouter();
  const c = useTheme();

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please enter your email and password.');
      return;
    }
    setError('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const success = await login(email.trim(), password);
    if (success) {
      router.replace('/(main)');
    } else {
      setError('Invalid email or password.');
    }
  };

  const handleGuest = async () => {
    Haptics.selectionAsync().catch(() => {});
    await loginAsGuest();
    router.replace('/(main)');
  };

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <GeminiBackdrop intensity="vivid" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo Hero */}
          <Animated.View
            entering={FadeInDown.duration(650).springify()}
            style={styles.logoWrap}
          >
            <View style={styles.emblemStack}>
              <LinearGradient colors={c.gradientSoft} style={styles.emblemHalo} />
              <LinearGradient
                colors={c.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoRing}
              >
                <Image
                  source={require('../../assets/images/icon.png')}
                  style={styles.logoImage}
                />
              </LinearGradient>
              <View style={styles.sparkAccent}>
                <GeminiSpark size={24} animated idSuffix="login" />
              </View>
            </View>
            <Text style={[styles.title, { color: c.text }]}>Neurova AI</Text>
            <Text style={[styles.subtitle, { color: c.textSecondary }]}>
              Next-gen intelligence in your pocket
            </Text>
          </Animated.View>

          {/* Form Card */}
          <Animated.View
            entering={FadeInUp.delay(180).duration(650).springify()}
            style={[
              styles.card,
              { backgroundColor: c.surfaceGlass, borderColor: c.borderStrong },
            ]}
          >
            {error ? (
              <View style={[styles.errorBox, { backgroundColor: c.dangerGlow }]}>
                <Text style={[styles.errorText, { color: c.danger }]}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: c.textSecondary }]}>Email</Text>
              <View
                style={[
                  styles.inputWrap,
                  {
                    backgroundColor: c.inputBg,
                    borderColor:
                      focusedField === 'email' ? c.primary : c.border,
                  },
                ]}
              >
                <Mail
                  size={17}
                  color={focusedField === 'email' ? c.primary : c.textMuted}
                />
                <TextInput
                  style={[styles.input, { color: c.text }]}
                  placeholder="you@example.com"
                  placeholderTextColor={c.textMuted}
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: c.textSecondary }]}>Password</Text>
              <View
                style={[
                  styles.inputWrap,
                  {
                    backgroundColor: c.inputBg,
                    borderColor:
                      focusedField === 'password' ? c.primary : c.border,
                  },
                ]}
              >
                <Lock
                  size={17}
                  color={focusedField === 'password' ? c.primary : c.textMuted}
                />
                <TextInput
                  style={[styles.input, { color: c.text }]}
                  placeholder="••••••••"
                  placeholderTextColor={c.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  secureTextEntry={!showPassword}
                />
                <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                  {showPassword ? (
                    <EyeOff size={17} color={c.textMuted} />
                  ) : (
                    <Eye size={17} color={c.textMuted} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity onPress={handleLogin} activeOpacity={0.85} style={styles.ctaWrap}>
              <LinearGradient
                colors={c.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Sign In</Text>
                <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.4} />
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: c.border }]} />
              <Text style={[styles.dividerText, { color: c.textMuted }]}>or</Text>
              <View style={[styles.dividerLine, { backgroundColor: c.border }]} />
            </View>

            <TouchableOpacity
              style={[
                styles.ghostBtn,
                { backgroundColor: c.surfaceLight, borderColor: c.borderStrong },
              ]}
              onPress={handleGuest}
              activeOpacity={0.8}
            >
              <Sparkles size={16} color={c.accent} />
              <Text style={[styles.ghostBtnText, { color: c.text }]}>
                Continue as Guest
              </Text>
            </TouchableOpacity>
          </Animated.View>

          <View style={styles.registerRow}>
            <Text style={[styles.registerText, { color: c.textSecondary }]}>
              New to Neurova?{' '}
            </Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity>
                <Text style={[styles.registerLink, { color: c.accent }]}>
                  Create account
                </Text>
              </TouchableOpacity>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  logoWrap: { alignItems: 'center', marginBottom: 32 },
  emblemStack: {
    width: 118,
    height: 118,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emblemHalo: {
    position: 'absolute',
    width: 118,
    height: 118,
    borderRadius: 59,
  },
  logoRing: {
    width: 84,
    height: 84,
    borderRadius: 26,
    padding: 2,
  },
  logoImage: { width: '100%', height: '100%', borderRadius: 24 },
  sparkAccent: { position: 'absolute', top: 8, right: 8 },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.6 },
  subtitle: { fontSize: 15, marginTop: 6 },

  card: {
    borderRadius: 28,
    borderWidth: 1,
    padding: 22,
    gap: 14,
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
  },
  errorBox: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: { fontSize: 13.5, fontWeight: '600', textAlign: 'center' },
  fieldGroup: { gap: 6 },
  label: { fontSize: 12.5, fontWeight: '700', marginLeft: 4, letterSpacing: 0.2 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15.5,
  },
  ctaWrap: { marginTop: 6 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    paddingVertical: 15,
  },
  primaryBtnText: { fontSize: 15.5, fontWeight: '700', color: '#FFFFFF' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 2,
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { marginHorizontal: 14, fontSize: 12.5, fontWeight: '600' },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    paddingVertical: 14,
    borderWidth: 1,
  },
  ghostBtnText: { fontSize: 15, fontWeight: '600' },

  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 22,
  },
  registerText: { fontSize: 14 },
  registerLink: { fontSize: 14, fontWeight: '700' },
});
