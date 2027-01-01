import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  Alert,
  Keyboard,
  AppState,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useHeaderHeight } from '@react-navigation/elements';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowUp,
  AudioLines,
  Brain,
  Bug,
  Check,
  Copy,
  FileText,
  KeyRound,
  Mic,
  Plus,
  Radar,
  RotateCcw,
  Square,
  Terminal,
  Trash2,
  Video,
  Volume2,
  Workflow,
  X,
} from 'lucide-react-native';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useChatStore, ChatAttachment, Message } from '@/src/store/useChatStore';
import { useMemoryStore } from '@/src/store/useMemoryStore';
import { getApiKeyForProvider, useSettingsStore } from '@/src/store/useSettingsStore';
import { useTheme } from '@/src/theme/useTheme';
import { AIService, AIMessage } from '@/src/services/AIService';
import { AttachmentService, formatBytes } from '@/src/services/AttachmentService';
import { KittenTTSService } from '@/src/services/KittenTTSService';
import {
  buildRecentTopicsSummary,
  extractMemoriesFromUserMessage,
  stripAndExtractMemoryTags,
} from '@/src/services/MemoryService';
import {
  getModelById,
  getModelDisplayName,
  hasAnyAttachmentCapability,
  isAttachmentSupported,
  PROVIDER_META,
} from '@/src/config/models';
import { buildAvenSystemPrompt } from '@/src/config/persona';
import { ThinkingAnimation } from '@/src/components/ThinkingAnimation';
import { MarkdownRenderer } from '@/src/components/MarkdownRenderer';
import { AvenAvatar } from '@/src/components/AvenAvatar';
import { AttachmentSheet, PickerAction } from '@/src/components/AttachmentSheet';
import { VoiceModeModal } from '@/src/components/VoiceModeModal';
import { GeminiBackdrop } from '@/src/components/GeminiBackdrop';
import { TopBarFade } from '@/src/components/TopBarFade';

const AGENT_TASKS = [
  {
    icon: Terminal,
    title: 'Build & ship',
    prompt: 'Write a clean TypeScript debounce utility with full type inference and edge-case handling.',
    color: '#00D4FF',
  },
  {
    icon: Radar,
    title: 'Deep research',
    prompt: 'Break down how transformer attention works using a crisp, memorable mental model.',
    color: '#B84DFF',
  },
  {
    icon: Workflow,
    title: 'Plan & execute',
    prompt: 'Create a step-by-step launch plan for shipping a new AI mobile app this weekend.',
    color: '#5B7CFA',
  },
  {
    icon: Bug,
    title: 'Debug & optimize',
    prompt: 'What are the top causes of React Native FlatList jank and how do I fix each one?',
    color: '#2DD4BF',
  },
];

function formatDuration(ms?: number): string | null {
  if (!ms || ms <= 0) return null;
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

// ─── Streaming Cursor Pulse ──────────────────────────────────────────────────

function StreamingPulse({ colors }: { colors: [string, string, string] }) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.95);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.35, { duration: 480 }),
        withTiming(0.85, { duration: 480 })
      ),
      -1,
      false
    );
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.45, { duration: 480 }),
        withTiming(1, { duration: 480 })
      ),
      -1,
      false
    );
  }, [opacity, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.streamPulseWrap, animStyle]}>
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.streamPulseDot}
      />
    </Animated.View>
  );
}

// ─── Single Message Row ───────────────────────────────────────────────────────

const MessageRow = React.memo(
  ({
    item,
    c,
    onDelete,
    onRegenerate,
    onOpenMemory,
    onToggleSpeak,
    isSpeaking,
    canRegenerate,
    thinkingStatus,
  }: {
    item: Message;
    c: ReturnType<typeof useTheme>;
    onDelete: (messageId: string) => void;
    onRegenerate?: () => void;
    onOpenMemory?: () => void;
    onToggleSpeak?: (messageId: string, text: string) => void;
    isSpeaking: boolean;
    canRegenerate: boolean;
    thinkingStatus?: string;
  }) => {
    const [copied, setCopied] = useState(false);
    const isUser = item.role === 'user';
    const isActive = Boolean(item.isLoading || item.isStreaming);
    const { width } = useWindowDimensions();
    const maxUserWidth = Math.min(width * 0.82, 560);

    const handleCopy = async () => {
      await Clipboard.setStringAsync(item.content);
      Haptics.selectionAsync().catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    };

    if (isUser) {
      return (
        <Animated.View entering={FadeInDown.duration(240)} style={styles.userRow}>
          <View style={styles.userColumn}>
            {item.attachments && item.attachments.length > 0 && (
              <View style={[styles.userAttachWrap, { maxWidth: maxUserWidth }]}>
                {item.attachments.map((att) =>
                  att.kind === 'image' ? (
                    <Image
                      key={att.id}
                      source={{ uri: att.uri }}
                      style={[styles.userAttachImage, { borderColor: c.borderStrong }]}
                    />
                  ) : (
                    <View
                      key={att.id}
                      style={[
                        styles.userAttachPill,
                        { backgroundColor: c.surface, borderColor: c.borderStrong },
                      ]}
                    >
                      {att.kind === 'video' ? (
                        <Video size={14} color={c.accent} />
                      ) : att.kind === 'audio' ? (
                        <Mic size={14} color={c.accent} />
                      ) : (
                        <FileText size={14} color={c.accent} />
                      )}
                      <Text
                        style={[styles.userAttachName, { color: c.text }]}
                        numberOfLines={1}
                      >
                        {att.name}
                      </Text>
                    </View>
                  )
                )}
              </View>
            )}
            {Boolean(item.content.trim()) && (
              <View
                style={[
                  styles.userBubble,
                  {
                    backgroundColor: c.userBubble,
                    borderColor: c.userBubbleBorder,
                    maxWidth: maxUserWidth,
                  },
                ]}
              >
                <Text style={[styles.userText, { color: c.text }]} selectable>
                  {item.content}
                </Text>
              </View>
            )}
            <View style={styles.userActions}>
              {Boolean(item.content.trim()) && (
                <TouchableOpacity
                  onPress={handleCopy}
                  hitSlop={8}
                  style={styles.inlineIconBtn}
                >
                  {copied ? (
                    <Check size={13} color={c.primary} />
                  ) : (
                    <Copy size={13} color={c.textMuted} />
                  )}
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => onDelete(item.id)}
                hitSlop={8}
                style={styles.inlineIconBtn}
              >
                <Trash2 size={13} color={c.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      );
    }

    const avatarStatus = item.isLoading
      ? 'thinking'
      : item.isStreaming
        ? 'streaming'
        : 'idle';
    const durationLabel = !isActive ? formatDuration(item.durationMs) : null;

    return (
      <Animated.View entering={FadeInDown.duration(260)} style={styles.aiRow}>
        {/* Header with living Aven avatar + model & telemetry badges */}
        <View style={styles.aiHeader}>
          <AvenAvatar size={30} status={avatarStatus} active={isActive} />
          <Text style={[styles.aiLabel, { color: c.text }]}>Aven</Text>
          {item.modelName && (
            <View style={[styles.aiModelBadge, { backgroundColor: c.surfaceLight }]}>
              <Text style={[styles.aiModelBadgeText, { color: c.textSecondary }]}>
                {item.modelName}
              </Text>
            </View>
          )}
          {item.isStreaming && (
            <View style={[styles.liveBadge, { backgroundColor: c.accentGlow }]}>
              <View style={[styles.liveDot, { backgroundColor: c.accent }]} />
              <Text style={[styles.liveBadgeText, { color: c.accent }]}>LIVE</Text>
            </View>
          )}
          {durationLabel && (
            <Text style={[styles.durationText, { color: c.textMuted }]}>
              {durationLabel}
            </Text>
          )}
        </View>

        {/* Body */}
        <View style={styles.aiBody}>
          {item.isLoading ? (
            <ThinkingAnimation status={thinkingStatus} />
          ) : (
            <View style={styles.aiContentWrap}>
              <MarkdownRenderer content={item.content} />
              {item.isStreaming && <StreamingPulse colors={c.gradient} />}
              {!isActive && item.savedMemories && item.savedMemories.length > 0 && (
                <TouchableOpacity
                  onPress={onOpenMemory}
                  activeOpacity={0.75}
                  style={[
                    styles.memorySavedChip,
                    { backgroundColor: c.surfaceLight, borderColor: c.border },
                  ]}
                >
                  <Brain size={12} color={c.accent} />
                  <Text
                    style={[styles.memorySavedText, { color: c.textSecondary }]}
                    numberOfLines={1}
                  >
                    Memory saved · {item.savedMemories[0]}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {/* Actions */}
        {!isActive && Boolean(item.content) && (
          <View style={styles.aiActions}>
            <TouchableOpacity
              onPress={handleCopy}
              style={[styles.aiActionPill, { backgroundColor: c.surfaceLight }]}
              activeOpacity={0.7}
            >
              {copied ? (
                <Check size={13} color={c.primary} strokeWidth={2.5} />
              ) : (
                <Copy size={13} color={c.textSecondary} />
              )}
              <Text
                style={[
                  styles.aiActionText,
                  { color: copied ? c.primary : c.textSecondary },
                ]}
              >
                {copied ? 'Copied' : 'Copy'}
              </Text>
            </TouchableOpacity>

            {onToggleSpeak && (
              <TouchableOpacity
                onPress={() => onToggleSpeak(item.id, item.content)}
                style={[
                  styles.aiActionPill,
                  { backgroundColor: isSpeaking ? c.accentGlow : c.surfaceLight },
                ]}
                activeOpacity={0.7}
              >
                {isSpeaking ? (
                  <Square size={11} color={c.accent} fill={c.accent} />
                ) : (
                  <Volume2 size={13} color={c.textSecondary} />
                )}
                <Text
                  style={[
                    styles.aiActionText,
                    { color: isSpeaking ? c.accent : c.textSecondary },
                  ]}
                >
                  {isSpeaking ? 'Stop' : 'Speak'}
                </Text>
              </TouchableOpacity>
            )}

            {canRegenerate && onRegenerate && (
              <TouchableOpacity
                onPress={onRegenerate}
                style={[styles.aiActionPill, { backgroundColor: c.surfaceLight }]}
                activeOpacity={0.7}
              >
                <RotateCcw size={13} color={c.textSecondary} />
                <Text style={[styles.aiActionText, { color: c.textSecondary }]}>
                  Retry
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={() => onDelete(item.id)}
              style={[styles.aiActionIconOnly, { backgroundColor: c.surfaceLight }]}
              activeOpacity={0.7}
            >
              <Trash2 size={13} color={c.textMuted} />
            </TouchableOpacity>
          </View>
        )}
      </Animated.View>
    );
  },
  (prev, next) =>
    prev.item.id === next.item.id &&
    prev.item.content === next.item.content &&
    prev.item.isLoading === next.item.isLoading &&
    prev.item.isStreaming === next.item.isStreaming &&
    prev.item.durationMs === next.item.durationMs &&
    prev.item.savedMemories?.length === next.item.savedMemories?.length &&
    prev.isSpeaking === next.isSpeaking &&
    prev.thinkingStatus === next.thinkingStatus &&
    prev.canRegenerate === next.canRegenerate &&
    prev.c === next.c
);
MessageRow.displayName = 'MessageRow';

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ChatScreen() {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [thinkingStatus, setThinkingStatus] = useState<string | undefined>(undefined);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const flatListRef = useRef<FlatList<Message>>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isNearBottomRef = useRef(true);
  const streamedContentRef = useRef<string>('');
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const {
    sessions,
    activeSessionId,
    createSession,
    addMessage,
    updateMessage,
    setMessageLoading,
    setMessageStreaming,
    deleteMessage,
    renameSession,
  } = useChatStore();
  const {
    model,
    geminiApiKey,
    tokenHarborApiKey,
    nvidiaApiKey,
    avenPersonaEnabled,
    avenTone,
    customInstructions,
    voiceSpeechEnabled,
    kittenVoiceId,
    voiceSpeed,
  } = useSettingsStore();
  const c = useTheme();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();

  const currentSession = sessions.find((s) => s.id === activeSessionId);
  const messages = useMemo(
    () => currentSession?.messages ?? [],
    [currentSession?.messages]
  );
  const activeModel = getModelById(model);
  const canAttach = hasAnyAttachmentCapability(activeModel);
  const activeProviderMeta = activeModel ? PROVIDER_META[activeModel.provider] : PROVIDER_META.gemini;
  const activeApiKey = activeModel
    ? getApiKeyForProvider({ geminiApiKey, tokenHarborApiKey, nvidiaApiKey }, activeModel.provider)
    : geminiApiKey;
  const hasActiveKey = activeApiKey.trim().length > 0;
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';

  const scrollToEnd = useCallback((animated = true) => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated }), 60);
  }, []);

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const distanceFromBottom =
      contentSize.height - (contentOffset.y + layoutMeasurement.height);
    isNearBottomRef.current = distanceFromBottom < 120;
  }, []);

  const clearFlushTimer = useCallback(() => {
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardVisible(true);
        if (Platform.OS === 'android') {
          setKeyboardHeight(e.endCoordinates.height + 6);
        }
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardVisible(false);
        if (Platform.OS === 'android') {
          setKeyboardHeight(0);
        }
        scrollToEnd();
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollToEnd]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState.match(/inactive|background/)) {
        abortControllerRef.current?.abort();
        KittenTTSService.stop();
        setSpeakingMessageId(null);
        clearFlushTimer();
        const currentSessions = useChatStore.getState().sessions;
        currentSessions.forEach((s) => {
          s.messages.forEach((m) => {
            if (m.isLoading || m.isStreaming) {
              const finalContent = m.content.trim()
                ? m.content
                : '*Generation stopped.*';
              useChatStore
                .getState()
                .updateMessage(s.id, m.id, finalContent, {
                  isLoading: false,
                  isStreaming: false,
                });
            }
          });
        });
        setLoading(false);
        setThinkingStatus(undefined);
      }
    });
    return () => {
      subscription.remove();
      clearFlushTimer();
    };
  }, [clearFlushTimer]);

  const messagesLengthRef = useRef(messages.length);
  useEffect(() => {
    if (messages.length > messagesLengthRef.current) {
      scrollToEnd();
    }
    messagesLengthRef.current = messages.length;
  }, [messages.length, scrollToEnd]);

  const handleToggleSpeak = useCallback(
    async (messageId: string, text: string) => {
      if (speakingMessageId === messageId) {
        await KittenTTSService.stop();
        setSpeakingMessageId(null);
        return;
      }

      if (!KittenTTSService.isSupported()) {
        Alert.alert('Mobile only', 'KittenTTS voice playback is available on Android and iOS.');
        return;
      }

      if (!KittenTTSService.isModelDownloaded()) {
        Alert.alert(
          'Download KittenTTS',
          'Download the offline KittenTTS voice pack (~37 MB) in Settings to hear Aven speak.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => router.push('/(main)/settings') },
          ]
        );
        return;
      }

      setSpeakingMessageId(messageId);
      try {
        await KittenTTSService.speak(text, {
          speakerId: kittenVoiceId,
          tone: avenTone,
          baseSpeed: voiceSpeed,
        });
      } catch (err: any) {
        Alert.alert('Speech error', err?.message ?? 'Could not play speech.');
      } finally {
        setSpeakingMessageId((curr) => (curr === messageId ? null : curr));
      }
    },
    [avenTone, kittenVoiceId, voiceSpeed, router, speakingMessageId]
  );

  const sendToAI = useCallback(
    async (
      sessionId: string,
      promptText: string,
      replaceAiId?: string,
      pendingAttachments?: ChatAttachment[],
      isVoiceMode = false
    ) => {
      if (!activeApiKey.trim()) {
        Alert.alert(
          `${activeProviderMeta.label} API Key Needed`,
          `Add your ${activeProviderMeta.keyLabel} in Settings to chat with ${activeModel?.name ?? model}.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => router.push('/(main)/settings') },
          ]
        );
        return;
      }

      const aiMsgId = replaceAiId ?? `${Date.now() + 1}`;
      const startedAt = Date.now();
      streamedContentRef.current = '';
      clearFlushTimer();
      setThinkingStatus(undefined);
      isNearBottomRef.current = true;

      if (replaceAiId) {
        updateMessage(sessionId, aiMsgId, '', {
          isLoading: true,
          isStreaming: false,
        });
      } else {
        addMessage(sessionId, {
          id: aiMsgId,
          role: 'assistant',
          content: '',
          createdAt: Date.now(),
          isLoading: true,
          isStreaming: false,
          modelName: getModelDisplayName(model),
        });
      }

      setLoading(true);
      scrollToEnd();

      const flushChunk = () => {
        flushTimerRef.current = null;
        if (!streamedContentRef.current) return;
        const { cleanText } = stripAndExtractMemoryTags(streamedContentRef.current, {
          isStreaming: true,
        });
        if (!cleanText) return;
        updateMessage(sessionId, aiMsgId, cleanText, {
          isLoading: false,
          isStreaming: true,
        });
        if (isNearBottomRef.current) {
          flatListRef.current?.scrollToEnd({ animated: false });
        }
      };

      try {
        abortControllerRef.current = new AbortController();

        const allSessions = useChatStore.getState().sessions;
        const sessionMessages =
          allSessions.find((s) => s.id === sessionId)?.messages ?? [];
        const targetUserMsgIndex = sessionMessages
          .slice()
          .reverse()
          .findIndex((m) => m.role === 'user');
        const lastUserId =
          targetUserMsgIndex >= 0
            ? sessionMessages[sessionMessages.length - 1 - targetUserMsgIndex]?.id
            : undefined;

        const historySlice = sessionMessages
          .filter((m) => (m.content || m.attachments?.length) && !m.isLoading && m.id !== aiMsgId)
          .slice(-24);

        const history: AIMessage[] = await Promise.all(
          historySlice.map(async (m) => {
            // Attach hydrated media payloads for the active turn's attachments
            const isActiveTurn = m.id === lastUserId && pendingAttachments?.length;
            const rawAtts = isActiveTurn ? pendingAttachments : undefined;
            const hydrated = rawAtts
              ? await Promise.all(rawAtts.map((a) => AttachmentService.hydrateAttachment(a)))
              : undefined;
            return {
              role: m.role,
              content: m.content,
              attachments: hydrated,
            };
          })
        );

        const memoryState = useMemoryStore.getState();
        const savedNotes: string[] = [];

        // Zero-latency local extraction from user message (only on fresh sends)
        if (!replaceAiId && memoryState.memoryEnabled && memoryState.autoLearnEnabled) {
          const userCandidates = extractMemoriesFromUserMessage(promptText);
          for (const candidate of userCandidates) {
            const added = memoryState.addMemory(candidate.content, candidate.category, 'auto');
            if (added) savedNotes.push(added.content);
          }
        }

        const latestMemoryState = useMemoryStore.getState();
        const recentTopics = buildRecentTopicsSummary(allSessions, sessionId);

        const systemPrompt = buildAvenSystemPrompt({
          enabled: avenPersonaEnabled,
          tone: avenTone,
          userName: user?.name,
          customInstructions,
          memoryEnabled: latestMemoryState.memoryEnabled,
          autoLearnEnabled: latestMemoryState.autoLearnEnabled,
          memories: latestMemoryState.memories,
          recentTopics,
          voiceMode: isVoiceMode,
        });

        const finalRaw = await AIService.streamMessage({
          messages: history,
          model,
          geminiApiKey,
          tokenHarborApiKey,
          nvidiaApiKey,
          systemPrompt,
          signal: abortControllerRef.current.signal,
          onStatus: (status) => {
            if (status === 'thinking') {
              setThinkingStatus('Reasoning…');
            } else {
              setThinkingStatus(undefined);
            }
          },
          onChunk: (accumulated) => {
            const isFirstChunk = streamedContentRef.current.length === 0;
            streamedContentRef.current = accumulated;
            if (isFirstChunk) {
              clearFlushTimer();
              flushChunk();
            } else if (!flushTimerRef.current) {
              flushTimerRef.current = setTimeout(flushChunk, 32);
            }
          },
        });

        clearFlushTimer();
        const { cleanText, extracted } = stripAndExtractMemoryTags(
          finalRaw || streamedContentRef.current
        );

        // Save any durable memories emitted by the model across chats & models
        if (latestMemoryState.memoryEnabled && latestMemoryState.autoLearnEnabled) {
          for (const candidate of extracted) {
            const added = useMemoryStore
              .getState()
              .addMemory(candidate.content, candidate.category, 'auto');
            if (added) savedNotes.push(added.content);
          }
        }

        updateMessage(sessionId, aiMsgId, cleanText, {
          isLoading: false,
          isStreaming: false,
          durationMs: Date.now() - startedAt,
          savedMemories: savedNotes.length > 0 ? savedNotes : undefined,
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

        // Speak short voice-mode responses automatically with KittenTTS
        if (
          isVoiceMode &&
          voiceSpeechEnabled &&
          cleanText &&
          KittenTTSService.isModelDownloaded()
        ) {
          setSpeakingMessageId(aiMsgId);
          KittenTTSService.speak(cleanText, {
            speakerId: kittenVoiceId,
            tone: avenTone,
            baseSpeed: voiceSpeed,
          })
            .catch(() => {})
            .finally(() => {
              setSpeakingMessageId((curr) => (curr === aiMsgId ? null : curr));
            });
        }

        if (sessionMessages.filter((m) => m.role === 'user').length <= 1 && !replaceAiId) {
          const shortTitle =
            promptText.length > 38 ? `${promptText.slice(0, 38)}…` : promptText;
          renameSession(sessionId, shortTitle);
        }
      } catch (error: any) {
        clearFlushTimer();
        const partial = streamedContentRef.current.trim();
        if (error?.name === 'AbortError' || error?.message?.includes('aborted')) {
          updateMessage(
            sessionId,
            aiMsgId,
            partial ? streamedContentRef.current : '*Generation stopped.*',
            { isLoading: false, isStreaming: false }
          );
        } else if (partial) {
          updateMessage(
            sessionId,
            aiMsgId,
            `${streamedContentRef.current}\n\n**Error:** ${error?.message ?? 'Stream interrupted.'}`,
            { isLoading: false, isStreaming: false }
          );
        } else {
          updateMessage(
            sessionId,
            aiMsgId,
            `**Error:** ${error?.message ?? 'Something went wrong.'}`,
            { isLoading: false, isStreaming: false }
          );
        }
      } finally {
        clearFlushTimer();
        abortControllerRef.current = null;
        setLoading(false);
        setThinkingStatus(undefined);
        setMessageLoading(sessionId, aiMsgId, false);
        setMessageStreaming(sessionId, aiMsgId, false);
        if (isNearBottomRef.current) scrollToEnd();
      }
    },
    [
      activeApiKey,
      activeProviderMeta.keyLabel,
      activeProviderMeta.label,
      activeModel?.name,
      geminiApiKey,
      tokenHarborApiKey,
      nvidiaApiKey,
      avenPersonaEnabled,
      avenTone,
      customInstructions,
      voiceSpeechEnabled,
      kittenVoiceId,
      voiceSpeed,
      user?.name,
      model,
      addMessage,
      updateMessage,
      setMessageLoading,
      setMessageStreaming,
      renameSession,
      router,
      scrollToEnd,
      clearFlushTimer,
    ]
  );

  const handlePickAttachment = useCallback(
    async (action: PickerAction) => {
      if (!activeModel) return;
      if (attachments.length >= 5) {
        Alert.alert('Limit reached', 'You can attach up to 5 files per message.');
        return;
      }
      try {
        let picked: ChatAttachment | null = null;
        if (action === 'camera') picked = await AttachmentService.pickFromCamera();
        else if (action === 'image') picked = await AttachmentService.pickImage();
        else if (action === 'video') picked = await AttachmentService.pickVideo();
        else if (action === 'document') {
          picked = await AttachmentService.pickDocument(activeModel.capabilities);
        } else if (action === 'audio') {
          picked = await AttachmentService.pickAudio();
        }
        if (picked) {
          setAttachments((prev) => [...prev, picked!]);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      } catch (error: any) {
        Alert.alert('Could not attach file', error?.message ?? 'Please try another file.');
      }
    },
    [activeModel, attachments.length]
  );

  const handleRemoveAttachment = useCallback((id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const handleSend = useCallback(
    async (overrideText?: string, isVoiceMode = false) => {
      if (loading && !overrideText) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        abortControllerRef.current?.abort();
        return;
      }

      if (speakingMessageId) {
        KittenTTSService.stop();
        setSpeakingMessageId(null);
      }

      const text = (overrideText ?? input).trim();
      const outgoingAttachments = overrideText
        ? []
        : attachments.filter((a) => isAttachmentSupported(a.kind, activeModel));
      const unsupportedCount = overrideText
        ? 0
        : attachments.length - outgoingAttachments.length;

      if (unsupportedCount > 0) {
        Alert.alert(
          'Unsupported attachment',
          `${activeModel?.name ?? 'This model'} does not support ${unsupportedCount} attached file${unsupportedCount === 1 ? '' : 's'}. Remove them or switch models.`
        );
        return;
      }

      if (!text && outgoingAttachments.length === 0) return;

      if (!activeApiKey.trim()) {
        Alert.alert(
          `${activeProviderMeta.label} API Key Needed`,
          `Add your ${activeProviderMeta.keyLabel} in Settings to start chatting.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => router.push('/(main)/settings') },
          ]
        );
        return;
      }

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      let sessionId = activeSessionId;
      if (!sessionId) sessionId = createSession();

      addMessage(sessionId, {
        id: `${Date.now()}`,
        role: 'user',
        content: text,
        createdAt: Date.now(),
        attachments: outgoingAttachments.length > 0 ? outgoingAttachments : undefined,
      });

      if (!overrideText) {
        setInput('');
        setAttachments([]);
      }
      scrollToEnd();
      const titleSeed = text || outgoingAttachments[0]?.name || 'New Chat';
      await sendToAI(sessionId, titleSeed, undefined, outgoingAttachments, isVoiceMode);
    },
    [
      loading,
      speakingMessageId,
      input,
      attachments,
      activeModel,
      activeApiKey,
      activeProviderMeta.keyLabel,
      activeProviderMeta.label,
      activeSessionId,
      createSession,
      addMessage,
      router,
      scrollToEnd,
      sendToAI,
    ]
  );

  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      if (!activeSessionId) return;
      Haptics.selectionAsync().catch(() => {});
      deleteMessage(activeSessionId, messageId);
    },
    [activeSessionId, deleteMessage]
  );

  const handleRegenerate = useCallback(() => {
    if (!activeSessionId || loading || messages.length === 0) return;
    const lastMsg = messages[messages.length - 1];
    if (lastMsg.role !== 'assistant') return;
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    sendToAI(activeSessionId, lastUser.content, lastMsg.id);
  }, [activeSessionId, loading, messages, sendToAI]);

  const lastMessageId = messages[messages.length - 1]?.id;

  const handleOpenMemory = useCallback(() => {
    router.push('/(main)/memory');
  }, [router]);

  const renderMessage = useCallback(
    ({ item }: { item: Message }) => (
      <MessageRow
        item={item}
        c={c}
        onDelete={handleDeleteMessage}
        onRegenerate={handleRegenerate}
        onOpenMemory={handleOpenMemory}
        onToggleSpeak={handleToggleSpeak}
        isSpeaking={speakingMessageId === item.id}
        thinkingStatus={item.isLoading ? thinkingStatus : undefined}
        canRegenerate={!loading && item.role === 'assistant' && item.id === lastMessageId}
      />
    ),
    [
      c,
      handleDeleteMessage,
      handleRegenerate,
      handleOpenMemory,
      handleToggleSpeak,
      speakingMessageId,
      loading,
      lastMessageId,
      thinkingStatus,
    ]
  );

  const canSend = input.trim().length > 0 || attachments.length > 0;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: c.bg,
          paddingBottom: Platform.OS === 'android' ? keyboardHeight : 0,
        },
      ]}
    >
      <GeminiBackdrop intensity="subtle" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {/* Chat Content */}
        {messages.length === 0 ? (
          <ScrollView
            contentContainerStyle={[
              styles.emptyScroll,
              { paddingTop: headerHeight + 16 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View entering={FadeIn.duration(500)} style={styles.heroWrap}>
              {/* API key banner */}
              {!hasActiveKey && (
                <TouchableOpacity
                  onPress={() => router.push('/(main)/settings')}
                  activeOpacity={0.8}
                  style={[
                    styles.keyBanner,
                    { backgroundColor: c.primaryGlow, borderColor: c.primary + '44' },
                  ]}
                >
                  <KeyRound size={15} color={c.primary} />
                  <Text style={[styles.keyBannerText, { color: c.text }]}>
                    Add your {activeProviderMeta.shortLabel} API key in{' '}
                    <Text style={{ color: c.primary, fontWeight: '700' }}>Settings</Text>
                  </Text>
                </TouchableOpacity>
              )}

              {/* Aven Hero */}
              <View style={styles.orbContainer}>
                <AvenAvatar size={92} status="online" showHalo />
              </View>

              {/* Greeting */}
              <Text style={[styles.emptyTitle, { color: c.text }]}>
                Hey {firstName}, I&apos;m Aven
              </Text>
              <Text style={[styles.emptySubtitle, { color: c.textSecondary }]}>
                What can I help you with?
              </Text>

              {/* Agentic Task Grid */}
              <View style={styles.starterGrid}>
                {AGENT_TASKS.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <Animated.View
                      key={item.title}
                      entering={FadeInDown.delay(80 + idx * 60).duration(340)}
                      style={styles.starterCardWrap}
                    >
                      <TouchableOpacity
                        style={[
                          styles.starterCard,
                          { backgroundColor: c.surface, borderColor: c.border },
                        ]}
                        onPress={() => setInput(item.prompt)}
                        activeOpacity={0.78}
                      >
                        <View
                          style={[
                            styles.starterIconWrap,
                            { backgroundColor: item.color + '1E' },
                          ]}
                        >
                          <Icon size={16} color={item.color} />
                        </View>
                        <Text style={[styles.starterTitle, { color: c.text }]}>
                          {item.title}
                        </Text>
                        <Text
                          style={[styles.starterPrompt, { color: c.textMuted }]}
                          numberOfLines={2}
                        >
                          {item.prompt}
                        </Text>
                      </TouchableOpacity>
                    </Animated.View>
                  );
                })}
              </View>
            </Animated.View>
          </ScrollView>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.listContent,
              { paddingTop: headerHeight + 12 },
            ]}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={15}
            maxToRenderPerBatch={10}
            windowSize={10}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        )}

        <TopBarFade />

        {/* Floating Aurora Composer */}
        <View
          style={[
            styles.composerOuter,
            {
              paddingBottom: isKeyboardVisible ? 10 : Math.max(insets.bottom, 12),
            },
          ]}
        >
          {/* Attachment Previews */}
          {attachments.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pendingStrip}
            >
              {attachments.map((att) => {
                const supported = isAttachmentSupported(att.kind, activeModel);
                return (
                  <View
                    key={att.id}
                    style={[
                      styles.pendingItem,
                      {
                        backgroundColor: c.surface,
                        borderColor: supported ? c.borderStrong : c.danger,
                      },
                    ]}
                  >
                    {att.kind === 'image' ? (
                      <Image
                        source={{ uri: att.uri }}
                        style={styles.pendingThumb}
                      />
                    ) : (
                      <View
                        style={[styles.pendingIcon, { backgroundColor: c.surfaceLight }]}
                      >
                        {att.kind === 'video' ? (
                          <Video size={15} color={supported ? c.accent : c.danger} />
                        ) : att.kind === 'audio' ? (
                          <Mic size={15} color={supported ? c.accent : c.danger} />
                        ) : (
                          <FileText size={15} color={supported ? c.accent : c.danger} />
                        )}
                      </View>
                    )}
                    <View style={styles.pendingMeta}>
                      <Text
                        style={[styles.pendingName, { color: c.text }]}
                        numberOfLines={1}
                      >
                        {att.name}
                      </Text>
                      <Text
                        style={[
                          styles.pendingSub,
                          { color: supported ? c.textMuted : c.danger },
                        ]}
                      >
                        {supported
                          ? formatBytes(att.size) || AttachmentService.getKindLabel(att.kind)
                          : 'Not supported'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleRemoveAttachment(att.id)}
                      style={[styles.pendingRemove, { backgroundColor: c.surfaceLight }]}
                      hitSlop={6}
                    >
                      <X size={12} color={c.textSecondary} />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>
          )}

          <LinearGradient
            colors={
              isFocused || loading
                ? c.gradient
                : [c.borderStrong, c.border, c.borderStrong]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.composerGradientBorder}
          >
            <View
              style={[
                styles.composerInner,
                { backgroundColor: c.inputBg, paddingLeft: canAttach ? 8 : 18 },
              ]}
            >
              {canAttach && (
                <TouchableOpacity
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setAttachSheetOpen(true);
                  }}
                  disabled={loading}
                  activeOpacity={0.75}
                  style={[styles.attachBtn, { backgroundColor: c.surfaceLight }]}
                >
                  <Plus size={19} color={c.text} strokeWidth={2.2} />
                </TouchableOpacity>
              )}

              <TextInput
                style={[styles.textInput, { color: c.text }]}
                placeholder={`Ask Aven (${activeModel?.shortName ?? 'AI'})…`}
                placeholderTextColor={c.textMuted}
                multiline
                maxLength={8000}
                value={input}
                onChangeText={setInput}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                editable={!loading}
              />

              <TouchableOpacity
                onPress={() => {
                  if (loading || canSend) {
                    handleSend();
                  } else {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setVoiceModeOpen(true);
                  }
                }}
                activeOpacity={0.82}
              >
                {loading ? (
                  <View style={[styles.sendBtn, { backgroundColor: c.danger }]}>
                    <Square size={14} color="#FFFFFF" fill="#FFFFFF" />
                  </View>
                ) : canSend ? (
                  <LinearGradient
                    colors={c.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.sendBtn}
                  >
                    <ArrowUp size={20} color="#FFFFFF" strokeWidth={2.5} />
                  </LinearGradient>
                ) : (
                  <LinearGradient
                    colors={c.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.sendBtn}
                  >
                    <AudioLines size={19} color="#FFFFFF" strokeWidth={2.2} />
                  </LinearGradient>
                )}
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {!isKeyboardVisible && (
            <Text style={[styles.disclaimer, { color: c.textMuted }]}>
              Aven can make mistakes. Verify important information.
            </Text>
          )}
        </View>
      </KeyboardAvoidingView>

      {activeModel && canAttach && (
        <AttachmentSheet
          visible={attachSheetOpen}
          modelName={activeModel.name}
          capabilities={activeModel.capabilities}
          onSelect={handlePickAttachment}
          onClose={() => setAttachSheetOpen(false)}
        />
      )}

      <VoiceModeModal
        visible={voiceModeOpen}
        onClose={() => setVoiceModeOpen(false)}
        onSendTranscript={(spokenText) => handleSend(spokenText, true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 18,
    gap: 20,
  },

  // Empty State
  emptyScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  heroWrap: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  keyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 24,
  },
  keyBannerText: {
    fontSize: 13,
    fontWeight: '500',
  },
  orbContainer: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  emptyTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13.5,
    marginTop: 6,
    marginBottom: 26,
    textAlign: 'center',
  },
  starterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    width: '100%',
  },
  starterCardWrap: {
    width: '48.4%',
    flexGrow: 1,
  },
  starterCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 6,
    minHeight: 112,
  },
  starterIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  starterTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  starterPrompt: {
    fontSize: 12,
    lineHeight: 16.5,
  },

  // User Message
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  userColumn: {
    alignItems: 'flex-end',
    gap: 5,
  },
  userAttachWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
  },
  userAttachImage: {
    width: 148,
    height: 148,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: '#000',
  },
  userAttachPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: 220,
  },
  userAttachName: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  userBubble: {
    paddingHorizontal: 16,
    paddingVertical: 11.5,
    borderRadius: 22,
    borderBottomRightRadius: 6,
    borderWidth: 1,
  },
  userText: {
    fontSize: 15.5,
    lineHeight: 22.5,
  },
  userActions: {
    flexDirection: 'row',
    gap: 10,
    paddingRight: 4,
    opacity: 0.75,
  },
  inlineIconBtn: {
    padding: 3,
  },

  // AI Message (Gemini Editorial Style)
  aiRow: {
    width: '100%',
    gap: 8,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aiLabel: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  aiModelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  aiModelBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  liveBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  durationText: {
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 'auto',
    fontVariant: ['tabular-nums'],
  },
  aiBody: {
    paddingLeft: 38,
  },
  aiContentWrap: {
    gap: 6,
  },
  streamPulseWrap: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 2,
    overflow: 'hidden',
  },
  streamPulseDot: {
    flex: 1,
    borderRadius: 5,
  },
  memorySavedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '92%',
  },
  memorySavedText: {
    fontSize: 11.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  aiActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 38,
    marginTop: 2,
  },
  aiActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  aiActionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  aiActionIconOnly: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Floating Aurora Composer
  composerOuter: {
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  pendingStrip: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 9,
    paddingHorizontal: 2,
  },
  pendingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 14,
    borderWidth: 1,
    padding: 6,
    paddingRight: 8,
    maxWidth: 210,
  },
  pendingThumb: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: '#000',
  },
  pendingIcon: {
    width: 38,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingMeta: {
    flex: 1,
    minWidth: 50,
  },
  pendingName: {
    fontSize: 12,
    fontWeight: '600',
  },
  pendingSub: {
    fontSize: 10.5,
    marginTop: 1,
  },
  pendingRemove: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  composerGradientBorder: {
    borderRadius: 28,
    padding: 1.5,
    shadowColor: '#4F8EF7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 8,
  },
  composerInner: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 26.5,
    paddingLeft: 18,
    paddingRight: 7,
    paddingVertical: 7,
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 15.5,
    lineHeight: 22,
    maxHeight: 132,
    minHeight: 38,
    paddingTop: Platform.OS === 'ios' ? 8 : 6,
    paddingBottom: Platform.OS === 'ios' ? 8 : 6,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disclaimer: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 7,
    opacity: 0.85,
  },
});
