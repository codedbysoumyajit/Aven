import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  FadeIn,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowUp, Download, Mic, Square, X } from 'lucide-react-native';
import { AudioStudioModule, useAudioRecorder } from '@siteed/audio-studio';
import {
  base64Pcm16ToFloat32,
  computeAudioLevel,
  TINY_ASR_TOTAL_MB,
  TinyASRService,
} from '@/src/services/TinyASRService';
import {
  KITTEN_TTS_TOTAL_MB,
  KittenTTSService,
} from '@/src/services/KittenTTSService';
import { useSettingsStore } from '@/src/store/useSettingsStore';
import { useTheme } from '@/src/theme/useTheme';
import { AvenAvatar } from './AvenAvatar';
import { GeminiBackdrop } from './GeminiBackdrop';

const BAR_WEIGHTS = [0.35, 0.55, 0.78, 0.92, 1.0, 0.85, 0.95, 1.0, 0.88, 0.72, 0.5, 0.32];
const SAMPLE_RATE = 16000;
const MAX_BUFFER_SAMPLES = SAMPLE_RATE * 45;
const LIVE_DECODE_INTERVAL_MS = 950;

type VoicePhase =
  | 'checking'
  | 'needs_model'
  | 'downloading'
  | 'loading_engine'
  | 'ready'
  | 'listening'
  | 'finalizing'
  | 'error';

interface VoiceModeModalProps {
  visible: boolean;
  onClose: () => void;
  onSendTranscript: (text: string) => void;
}

function WaveBar({
  index,
  weight,
  level,
  active,
  colors,
}: {
  index: number;
  weight: number;
  level: SharedValue<number>;
  active: boolean;
  colors: [string, string, string];
}) {
  const shimmer = useSharedValue(0.18);

  useEffect(() => {
    if (active) {
      shimmer.value = withRepeat(
        withSequence(
          withTiming(0.45 + weight * 0.2, {
            duration: 420 + index * 45,
            easing: Easing.inOut(Easing.ease),
          }),
          withTiming(0.18 + weight * 0.12, {
            duration: 420 + index * 45,
            easing: Easing.inOut(Easing.ease),
          })
        ),
        -1,
        false
      );
    } else {
      shimmer.value = withTiming(0.16, { duration: 240 });
    }
  }, [active, index, shimmer, weight]);

  const animStyle = useAnimatedStyle(() => {
    const height = active
      ? 10 + (level.value * 44 + shimmer.value * 14) * weight
      : 8;
    return {
      height,
      opacity: active ? 0.55 + Math.min(0.45, level.value * 0.6) : 0.3,
    };
  });

  return (
    <Animated.View style={[styles.waveBar, animStyle]}>
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

export function VoiceModeModal({
  visible,
  onClose,
  onSendTranscript,
}: VoiceModeModalProps) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const voiceAcceleration = useSettingsStore((s) => s.voiceAcceleration);
  const { startRecording, stopRecording } = useAudioRecorder();

  const [phase, setPhase] = useState<VoicePhase>('checking');
  const [transcript, setTranscript] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [activeBackend, setActiveBackend] = useState<'nnapi' | 'cpu' | null>(null);
  const [dlStatus, setDlStatus] = useState({
    progress: 0,
    label: 'Preparing download…',
  });

  const audioLevel = useSharedValue(0);
  const idlePulse = useSharedValue(1);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const totalSamplesRef = useRef(0);
  const decodingRef = useRef(false);
  const lastDecodeAtRef = useRef(0);
  const isRecordingRef = useRef(false);
  const closedRef = useRef(false);
  const transcriptRef = useRef('');

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    idlePulse.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.96, { duration: 1600, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [idlePulse]);

  const outerRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: idlePulse.value + audioLevel.value * 0.42 }],
    opacity: 0.16 + audioLevel.value * 0.34,
  }));

  const midRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + audioLevel.value * 0.24 }],
    opacity: 0.24 + audioLevel.value * 0.4,
  }));

  const progressStyle = useAnimatedStyle(() => ({
    width: `${Math.min(100, Math.round(dlStatus.progress * 100))}%`,
  }));

  const resetAudioBuffer = () => {
    pcmChunksRef.current = [];
    totalSamplesRef.current = 0;
    lastDecodeAtRef.current = 0;
    decodingRef.current = false;
  };

  const materializePcm = (): number[] => {
    const total = totalSamplesRef.current;
    const out = new Array<number>(total);
    let offset = 0;
    for (const chunk of pcmChunksRef.current) {
      for (let i = 0; i < chunk.length; i++) {
        out[offset++] = chunk[i]!;
      }
    }
    return out;
  };

  const runLiveDecode = useCallback(async () => {
    if (decodingRef.current || !isRecordingRef.current || closedRef.current) return;
    if (totalSamplesRef.current < SAMPLE_RATE * 0.45) return;

    decodingRef.current = true;
    lastDecodeAtRef.current = Date.now();
    try {
      const text = await TinyASRService.transcribeSamples(
        materializePcm(),
        SAMPLE_RATE,
        voiceAcceleration
      );
      if (!closedRef.current && text) {
        setTranscript(text);
      }
    } catch {
      // Non-fatal during live preview; final decode will handle errors cleanly
    } finally {
      decodingRef.current = false;
    }
  }, [voiceAcceleration]);

  const stopRecorderSafe = useCallback(async () => {
    if (!isRecordingRef.current) return null;
    isRecordingRef.current = false;
    try {
      return await stopRecording();
    } catch {
      return null;
    }
  }, [stopRecording]);

  const startListening = useCallback(async () => {
    if (closedRef.current) return;
    setErrorMsg('');
    setTranscript('');
    resetAudioBuffer();

    try {
      const perm = await AudioStudioModule.requestPermissionsAsync();
      if (!perm?.granted) {
        setErrorMsg('Microphone permission is required for Voice Mode.');
        setPhase('error');
        return;
      }

      setPhase('loading_engine');
      const provider = await TinyASRService.ensureInitialized(voiceAcceleration);
      if (closedRef.current) return;
      setActiveBackend(provider);

      isRecordingRef.current = true;
      setPhase('listening');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

      await startRecording({
        sampleRate: SAMPLE_RATE,
        channels: 1,
        encoding: 'pcm_16bit',
        interval: 180,
        keepAwake: true,
        android: {
          audioSource: 'voiceRecognition',
          audioFocusStrategy: 'interactive',
        },
        ios: {
          audioSession: {
            category: 'Record',
            mode: 'Measurement',
          },
        },
        onAudioStream: async (event) => {
          if (!isRecordingRef.current || closedRef.current) return;

          let samples: Float32Array;
          if (typeof event.data === 'string') {
            samples = base64Pcm16ToFloat32(event.data);
          } else if (event.data instanceof Float32Array) {
            samples = event.data;
          } else if (event.data instanceof Int16Array) {
            samples = new Float32Array(event.data.length);
            for (let i = 0; i < event.data.length; i++) {
              samples[i] = event.data[i]! / 32768;
            }
          } else {
            return;
          }

          if (samples.length === 0) return;

          const level = computeAudioLevel(samples);
          audioLevel.set(withTiming(level, { duration: 120 }));

          pcmChunksRef.current.push(samples);
          totalSamplesRef.current += samples.length;
          while (
            totalSamplesRef.current > MAX_BUFFER_SAMPLES &&
            pcmChunksRef.current.length > 1
          ) {
            const dropped = pcmChunksRef.current.shift()!;
            totalSamplesRef.current -= dropped.length;
          }

          if (Date.now() - lastDecodeAtRef.current >= LIVE_DECODE_INTERVAL_MS) {
            runLiveDecode();
          }
        },
      });
    } catch (err: any) {
      isRecordingRef.current = false;
      audioLevel.set(withTiming(0, { duration: 200 }));
      setErrorMsg(err?.message ?? 'Could not start voice capture.');
      setPhase('error');
    }
  }, [audioLevel, runLiveDecode, startRecording, voiceAcceleration]);

  const handleStopAndSend = useCallback(async () => {
    if (phase === 'finalizing') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    audioLevel.set(withTiming(0, { duration: 180 }));

    const hadRecording = isRecordingRef.current;
    setPhase('finalizing');
    const recording = await stopRecorderSafe();

    let waits = 0;
    while (decodingRef.current && waits < 18) {
      await new Promise((r) => setTimeout(r, 80));
      waits += 1;
    }

    let finalText = transcriptRef.current.trim();
    try {
      if (hadRecording && totalSamplesRef.current >= SAMPLE_RATE * 0.3) {
        finalText = await TinyASRService.transcribeSamples(
          materializePcm(),
          SAMPLE_RATE,
          voiceAcceleration
        );
      } else if (!finalText && recording?.fileUri) {
        finalText = await TinyASRService.transcribeFile(
          recording.fileUri,
          voiceAcceleration
        );
      }
    } catch (err: any) {
      if (!finalText) {
        setErrorMsg(err?.message ?? 'Transcription failed.');
        setPhase('error');
        return;
      }
    }

    finalText = finalText.trim();
    if (!finalText) {
      setErrorMsg("Didn't catch anything. Tap the mic and try again.");
      setPhase('ready');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    resetAudioBuffer();
    onClose();
    setTimeout(() => onSendTranscript(finalText), 140);
  }, [audioLevel, onClose, onSendTranscript, phase, stopRecorderSafe, voiceAcceleration]);

  const handleDownloadModel = useCallback(async () => {
    setErrorMsg('');
    setPhase('downloading');
    const needAsr = !TinyASRService.isModelDownloaded();
    const needTts = !KittenTTSService.isModelDownloaded();

    try {
      if (needAsr) {
        await TinyASRService.downloadModel((info) => {
          if (closedRef.current) return;
          const scaled = needTts ? info.progress * 0.38 : info.progress;
          setDlStatus({ progress: scaled, label: info.label });
        });
      }

      if (needTts && !closedRef.current) {
        await KittenTTSService.downloadModel((info) => {
          if (closedRef.current) return;
          const scaled = needAsr ? 0.38 + info.progress * 0.62 : info.progress;
          setDlStatus({ progress: scaled, label: info.label });
        });
      }

      if (!closedRef.current) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        startListening();
      }
    } catch (err: any) {
      if (!closedRef.current) {
        setErrorMsg(err?.message ?? 'Download failed. Check your connection and retry.');
        setPhase('needs_model');
      }
    }
  }, [startListening]);

  const handleCancel = useCallback(async () => {
    closedRef.current = true;
    audioLevel.set(0);
    await stopRecorderSafe();
    resetAudioBuffer();
    setTranscript('');
    setErrorMsg('');
    onClose();
  }, [audioLevel, onClose, stopRecorderSafe]);

  useEffect(() => {
    if (!visible) {
      closedRef.current = true;
      audioLevel.set(0);
      stopRecorderSafe();
      resetAudioBuffer();
      return;
    }

    closedRef.current = false;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled || closedRef.current) return;
      setTranscript('');
      setErrorMsg('');

      if (!TinyASRService.isSupported()) {
        setErrorMsg('On-device voice mode is available on Android and iOS builds.');
        setPhase('error');
        return;
      }

      if (
        TinyASRService.isModelDownloaded() &&
        KittenTTSService.isModelDownloaded()
      ) {
        startListening();
      } else {
        setPhase('needs_model');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [visible, audioLevel, startListening, stopRecorderSafe]);

  const isListening = phase === 'listening';
  const avatarStatus =
    phase === 'listening'
      ? 'streaming'
      : phase === 'loading_engine' || phase === 'finalizing'
        ? 'thinking'
        : 'online';

  const backendLabel =
    activeBackend === 'nnapi' ? 'NPU / NNAPI' : activeBackend === 'cpu' ? 'CPU' : 'On-device';

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      onRequestClose={handleCancel}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={[styles.root, { backgroundColor: c.bg }]}>
        <GeminiBackdrop intensity="vivid" />

        {/* Top Bar */}
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 16) + 8 }]}>
          <View
            style={[
              styles.enginePill,
              { backgroundColor: c.headerGlass, borderColor: c.headerBorder },
            ]}
          >
            <View
              style={[
                styles.engineDot,
                { backgroundColor: isListening ? c.accent : c.success },
              ]}
            />
            <Text style={[styles.engineText, { color: c.text }]}>
              Voice · {backendLabel}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleCancel}
            style={[
              styles.closeBtn,
              { backgroundColor: c.headerGlass, borderColor: c.headerBorder },
            ]}
            activeOpacity={0.75}
          >
            <X size={19} color={c.text} />
          </TouchableOpacity>
        </View>

        {/* Center Stage */}
        <View style={styles.center}>
          {/* Reactive Orb */}
          <View style={styles.orbStage}>
            <Animated.View style={[styles.ringOuter, outerRingStyle]}>
              <LinearGradient
                colors={c.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[StyleSheet.absoluteFill, { borderRadius: 110 }]}
              />
            </Animated.View>
            <Animated.View style={[styles.ringMid, midRingStyle]}>
              <LinearGradient
                colors={c.gradient}
                start={{ x: 1, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={[StyleSheet.absoluteFill, { borderRadius: 84 }]}
              />
            </Animated.View>
            <AvenAvatar
              size={118}
              status={avatarStatus}
              active={isListening || phase === 'finalizing'}
            />
          </View>

          {/* Waveform Bars */}
          {(phase === 'listening' || phase === 'ready' || phase === 'finalizing') && (
            <View style={styles.waveRow}>
              {BAR_WEIGHTS.map((w, idx) => (
                <WaveBar
                  key={idx}
                  index={idx}
                  weight={w}
                  level={audioLevel}
                  active={isListening}
                  colors={c.gradient}
                />
              ))}
            </View>
          )}

          {/* Setup / Download Card */}
          {(phase === 'needs_model' || phase === 'downloading') && (
            <Animated.View
              entering={FadeIn.duration(260)}
              style={[
                styles.downloadCard,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <Text style={[styles.dlTitle, { color: c.text }]}>
                {phase === 'downloading'
                  ? 'Updating voice pack…'
                  : 'Download upgraded voice pack'}
              </Text>
              <Text style={[styles.dlSub, { color: c.textSecondary }]}>
                {phase === 'downloading'
                  ? `${dlStatus.label} (${Math.round(dlStatus.progress * 100)}%)`
                  : `Moonshine v2 + KittenTTS Mini · ~${TINY_ASR_TOTAL_MB + KITTEN_TTS_TOTAL_MB} MB\nCrisp punctuation, natural voice & NPU support.`}
              </Text>

              {errorMsg ? (
                <Text style={[styles.errorText, { color: c.danger }]}>
                  {errorMsg}
                </Text>
              ) : null}

              {phase === 'downloading' ? (
                <View
                  style={[styles.dlTrack, { backgroundColor: c.surfaceLight }]}
                >
                  <Animated.View style={[styles.dlFillWrap, progressStyle]}>
                    <LinearGradient
                      colors={c.gradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={StyleSheet.absoluteFill}
                    />
                  </Animated.View>
                </View>
              ) : (
                <TouchableOpacity onPress={handleDownloadModel} activeOpacity={0.85}>
                  <LinearGradient
                    colors={c.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.dlBtn}
                  >
                    <Download size={17} color="#FFFFFF" />
                    <Text style={styles.dlBtnText}>
                      Download (~{TINY_ASR_TOTAL_MB + KITTEN_TTS_TOTAL_MB} MB)
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </Animated.View>
          )}

          {/* Status & Live Transcript */}
          {(phase === 'loading_engine' ||
            phase === 'listening' ||
            phase === 'ready' ||
            phase === 'finalizing') && (
            <View style={styles.transcriptWrap}>
              <Text style={[styles.statusLabel, { color: c.textSecondary }]}>
                {phase === 'loading_engine'
                  ? 'Starting Moonshine v2…'
                  : phase === 'finalizing'
                    ? 'Polishing transcript…'
                    : phase === 'listening'
                      ? transcript
                        ? 'Listening live'
                        : 'Listening… speak naturally'
                      : errorMsg || 'Tap mic to speak'}
              </Text>

              {transcript.length > 0 && (
                <Animated.Text
                  entering={FadeIn.duration(200)}
                  style={[styles.transcriptText, { color: c.text }]}
                >
                  {transcript}
                </Animated.Text>
              )}

              {(phase === 'loading_engine' || phase === 'finalizing') && (
                <ActivityIndicator
                  size="small"
                  color={c.accent}
                  style={{ marginTop: 10 }}
                />
              )}
            </View>
          )}

          {/* Error state */}
          {phase === 'error' && (
            <View style={styles.transcriptWrap}>
              <Text style={[styles.errorText, { color: c.danger, fontSize: 15 }]}>
                {errorMsg || 'Voice mode unavailable.'}
              </Text>
            </View>
          )}
        </View>

        {/* Bottom Dock */}
        <View
          style={[
            styles.dock,
            { paddingBottom: Math.max(insets.bottom, 22) + 12 },
          ]}
        >
          <TouchableOpacity
            onPress={handleCancel}
            style={[
              styles.dockSideBtn,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
            activeOpacity={0.75}
          >
            <X size={21} color={c.textSecondary} />
          </TouchableOpacity>

          {phase === 'listening' ? (
            <TouchableOpacity onPress={handleStopAndSend} activeOpacity={0.85}>
              <LinearGradient
                colors={['#FF5C72', '#B84DFF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.dockMainBtn}
              >
                <Square size={22} color="#FFFFFF" fill="#FFFFFF" />
              </LinearGradient>
            </TouchableOpacity>
          ) : phase === 'ready' || phase === 'error' ? (
            <TouchableOpacity onPress={startListening} activeOpacity={0.85}>
              <LinearGradient
                colors={c.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.dockMainBtn}
              >
                <Mic size={26} color="#FFFFFF" />
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <View
              style={[
                styles.dockMainBtn,
                { backgroundColor: c.surfaceLight, borderColor: c.border, borderWidth: 1 },
              ]}
            >
              <ActivityIndicator size="small" color={c.textSecondary} />
            </View>
          )}

          <TouchableOpacity
            onPress={handleStopAndSend}
            disabled={!isListening && !transcript.trim()}
            activeOpacity={0.8}
            style={[
              styles.dockSideBtn,
              isListening || transcript.trim()
                ? { backgroundColor: c.primary, borderColor: c.primary }
                : { backgroundColor: c.surface, borderColor: c.border, opacity: 0.45 },
            ]}
          >
            <ArrowUp
              size={21}
              color={isListening || transcript.trim() ? '#FFFFFF' : c.textMuted}
              strokeWidth={2.5}
            />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    zIndex: 10,
  },
  enginePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  engineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  engineText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 28,
  },
  orbStage: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringOuter: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
  },
  ringMid: {
    position: 'absolute',
    width: 164,
    height: 164,
    borderRadius: 82,
  },

  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 64,
  },
  waveBar: {
    width: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },

  downloadCard: {
    width: '100%',
    maxWidth: 350,
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },
  dlTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  dlSub: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  dlTrack: {
    width: '100%',
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 4,
  },
  dlFillWrap: {
    height: '100%',
    borderRadius: 999,
    overflow: 'hidden',
  },
  dlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 2,
  },
  dlBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },

  transcriptWrap: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    minHeight: 84,
    gap: 8,
  },
  statusLabel: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  transcriptText: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 19,
  },

  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    paddingHorizontal: 24,
  },
  dockSideBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockMainBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00D4FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 10,
  },
});
