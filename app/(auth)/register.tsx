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
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react-native';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useTheme } from '@/src/theme/useTheme';
import { GeminiBackdrop } from '@/src/components/GeminiBackdrop';
import { GeminiSpark } from '@/src/components/GeminiSpark';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'name' | 'email' | 'password' | null>(null);
  const [error, setError] = useState('');
  const { register } = useAuthStore();
  const router = useRouter();
  const c = useTheme();

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      setError('Please fill in all fields.');
      return;
    }
    setError('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const success = await register(email.trim(), password, name.trim());
    if (success) {
      router.replace('/(main)');
    } else {
      setError('Registration failed. That email may already exist.');
    }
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
          {/* Logo */}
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
                <GeminiSpark size={24} animated idSuffix="register" />
              </View>
            </View>
            <Text style={[styles.title, { color: c.text }]}>Create account</Text>
            <Text style={[styles.subtitle, { color: c.textSecondary }]}>
              Private, local-first AI workspace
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
              <Text style={[styles.label, { color: c.textSecondary }]}>Name</Text>
              <View
                style={[
                  styles.inputWrap,
                  {
                    backgroundColor: c.inputBg,
                    borderColor: focusedField === 'name' ? c.primary : c.border,
                  },
                ]}
              >
                <User
                  size={17}
                  color={focusedField === 'name' ? c.primary : c.textMuted}
                />
                <TextInput
                  style={[styles.input, { color: c.text }]}
                  placeholder="Your name"
                  placeholderTextColor={c.textMuted}
                  value={name}
                  onChangeText={setName}
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: c.textSecondary }]}>Email</Text>
              <View
                style={[
                  styles.inputWrap,
                  {
                    backgroundColor: c.inputBg,
                    borderColor: focusedField === 'email' ? c.primary : c.border,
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
                    borderColor: focusedField === 'password' ? c.primary : c.border,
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

            <TouchableOpacity onPress={handleRegister} activeOpacity={0.85} style={styles.ctaWrap}>
              <LinearGradient
                colors={c.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Create Account</Text>
                <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.4} />
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>

          <View style={styles.loginRow}>
            <Text style={[styles.loginText, { color: c.textSecondary }]}>
              Already have an account?{' '}
            </Text>
            <Link href="/(auth)/login" asChild>
              <TouchableOpacity>
                <Text style={[styles.loginLink, { color: c.accent }]}>Sign In</Text>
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
  logoWrap: { alignItems: 'center', marginBottom: 30 },
  emblemStack: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emblemHalo: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
  },
  logoRing: {
    width: 80,
    height: 80,
    borderRadius: 24,
    padding: 2,
  },
  logoImage: { width: '100%', height: '100%', borderRadius: 22 },
  sparkAccent: { position: 'absolute', top: 6, right: 6 },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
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

  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 22,
  },
  loginText: { fontSize: 14 },
  loginLink: { fontSize: 14, fontWeight: '700' },
});
