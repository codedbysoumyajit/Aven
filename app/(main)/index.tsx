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
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useHeaderHeight } from '@react-navigation/elements';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowUp,
  Check,
  Code2,
  Copy,
  FileText,
  KeyRound,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react-native';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useChatStore, Message } from '@/src/store/useChatStore';
import { useSettingsStore } from '@/src/store/useSettingsStore';
import { useTheme } from '@/src/theme/useTheme';
import { AIService, AIMessage } from '@/src/services/AIService';
import { getModelById, getModelDisplayName } from '@/src/config/models';
import { ThinkingAnimation } from '@/src/components/ThinkingAnimation';
import { MarkdownRenderer } from '@/src/components/MarkdownRenderer';
import { GeminiBackdrop } from '@/src/components/GeminiBackdrop';
import { GeminiSpark } from '@/src/components/GeminiSpark';

const STARTER_PROMPTS = [
  {
    icon: Code2,
    title: 'Write clean code',
    prompt: 'Write a concise TypeScript debounce utility with full type inference.',
    color: '#38BDF8',
  },
  {
    icon: Lightbulb,
    title: 'Brainstorm ideas',
    prompt: 'Give me 5 futuristic weekend app ideas powered by multimodal AI.',
    color: '#A855F7',
  },
  {
    icon: Sparkles,
    title: 'Explain simply',
    prompt: 'Explain how transformer attention works using an intuitive analogy.',
    color: '#4F8EF7',
  },
  {
    icon: FileText,
    title: 'Draft & polish',
    prompt: 'Help me write a crisp, confident launch announcement for my mobile app.',
    color: '#2DD4BF',
  },
];

// ─── Single Message Row ───────────────────────────────────────────────────────

const MessageRow = React.memo(
  ({
    item,
    c,
    onDelete,
    onRegenerate,
    canRegenerate,
  }: {
    item: Message;
    c: ReturnType<typeof useTheme>;
    onDelete: (messageId: string) => void;
    onRegenerate?: () => void;
    canRegenerate: boolean;
  }) => {
    const [copied, setCopied] = useState(false);
    const isUser = item.role === 'user';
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
            <View style={styles.userActions}>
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

    return (
      <Animated.View entering={FadeInDown.duration(260)} style={styles.aiRow}>
        {/* Header with glowing spark + model tag */}
        <View style={styles.aiHeader}>
          <View
            style={[
              styles.aiSparkWrap,
              { backgroundColor: c.surfaceLight, borderColor: c.border },
            ]}
          >
            <GeminiSpark
              size={15}
              spinning={Boolean(item.isLoading)}
              idSuffix={`msg_${item.id}`}
            />
          </View>
          <Text style={[styles.aiLabel, { color: c.text }]}>Neurova</Text>
          {item.modelName && (
            <View style={[styles.aiModelBadge, { backgroundColor: c.surfaceLight }]}>
              <Text style={[styles.aiModelBadgeText, { color: c.textSecondary }]}>
                {item.modelName}
              </Text>
            </View>
          )}
        </View>

        {/* Body */}
        <View style={styles.aiBody}>
          {item.isLoading ? (
            <ThinkingAnimation />
          ) : (
            <MarkdownRenderer content={item.content} />
          )}
        </View>

        {/* Actions */}
        {!item.isLoading && Boolean(item.content) && (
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
    prev.canRegenerate === next.canRegenerate &&
    prev.c === next.c
);
MessageRow.displayName = 'MessageRow';

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ChatScreen() {
  const [input, setInput] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const flatListRef = useRef<FlatList<Message>>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const {
    sessions,
    activeSessionId,
    createSession,
    addMessage,
    updateMessage,
    setMessageLoading,
    deleteMessage,
    renameSession,
  } = useChatStore();
  const { model, geminiApiKey } = useSettingsStore();
  const c = useTheme();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();

  const currentSession = sessions.find((s) => s.id === activeSessionId);
  const messages = useMemo(
    () => currentSession?.messages ?? [],
    [currentSession?.messages]
  );
  const activeModel = getModelById(model);
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';

  const scrollToEnd = useCallback(() => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 90);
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
        const currentSessions = useChatStore.getState().sessions;
        currentSessions.forEach((s) => {
          const loadingMsg = s.messages.find((m) => m.isLoading);
          if (loadingMsg) {
            useChatStore.getState().updateMessage(s.id, loadingMsg.id, '*Generation stopped.*');
            useChatStore.getState().setMessageLoading(s.id, loadingMsg.id, false);
          }
        });
        setLoading(false);
      }
    });
    return () => subscription.remove();
  }, []);

  const messagesLengthRef = useRef(messages.length);
  useEffect(() => {
    if (messages.length > messagesLengthRef.current) {
      scrollToEnd();
    }
    messagesLengthRef.current = messages.length;
  }, [messages.length, scrollToEnd]);

  const sendToAI = useCallback(
    async (sessionId: string, promptText: string, replaceAiId?: string) => {
      if (!geminiApiKey.trim()) {
        Alert.alert(
          'Gemini API Key Needed',
          'Add your Gemini API key in Settings to start chatting with Gemini Helium or Gemini 4 Hydrogen.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => router.push('/(main)/settings') },
          ]
        );
        return;
      }

      const aiMsgId = replaceAiId ?? `${Date.now() + 1}`;
      if (replaceAiId) {
        updateMessage(sessionId, aiMsgId, '');
        setMessageLoading(sessionId, aiMsgId, true);
      } else {
        addMessage(sessionId, {
          id: aiMsgId,
          role: 'assistant',
          content: '',
          createdAt: Date.now(),
          isLoading: true,
          modelName: getModelDisplayName(model),
        });
      }

      setLoading(true);
      scrollToEnd();

      try {
        abortControllerRef.current = new AbortController();

        const sessionMessages =
          useChatStore.getState().sessions.find((s) => s.id === sessionId)?.messages ?? [];
        const history: AIMessage[] = sessionMessages
          .filter((m) => m.content && !m.isLoading && m.id !== aiMsgId)
          .slice(-24)
          .map((m) => ({ role: m.role, content: m.content }));

        const response = await AIService.sendMessage({
          messages: history,
          model,
          geminiApiKey,
          signal: abortControllerRef.current.signal,
        });

        updateMessage(sessionId, aiMsgId, response);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

        if (sessionMessages.filter((m) => m.role === 'user').length <= 1 && !replaceAiId) {
          const shortTitle =
            promptText.length > 38 ? `${promptText.slice(0, 38)}…` : promptText;
          renameSession(sessionId, shortTitle);
        }
      } catch (error: any) {
        if (error?.name === 'AbortError' || error?.message?.includes('aborted')) {
          updateMessage(sessionId, aiMsgId, '*Generation stopped.*');
        } else {
          updateMessage(sessionId, aiMsgId, `**Error:** ${error?.message ?? 'Something went wrong.'}`);
        }
      } finally {
        abortControllerRef.current = null;
        setLoading(false);
        setMessageLoading(sessionId, aiMsgId, false);
        scrollToEnd();
      }
    },
    [
      geminiApiKey,
      model,
      addMessage,
      updateMessage,
      setMessageLoading,
      renameSession,
      router,
      scrollToEnd,
    ]
  );

  const handleSend = useCallback(
    async (overrideText?: string) => {
      if (loading && !overrideText) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        abortControllerRef.current?.abort();
        return;
      }

      const text = (overrideText ?? input).trim();
      if (!text) return;

      if (!geminiApiKey.trim()) {
        Alert.alert(
          'Gemini API Key Needed',
          'Add your Gemini API key in Settings to start chatting.',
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
      });

      if (!overrideText) setInput('');
      scrollToEnd();
      await sendToAI(sessionId, text);
    },
    [loading, input, geminiApiKey, activeSessionId, createSession, addMessage, router, scrollToEnd, sendToAI]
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

  const renderMessage = useCallback(
    ({ item }: { item: Message }) => (
      <MessageRow
        item={item}
        c={c}
        onDelete={handleDeleteMessage}
        onRegenerate={handleRegenerate}
        canRegenerate={!loading && item.role === 'assistant' && item.id === lastMessageId}
      />
    ),
    [c, handleDeleteMessage, handleRegenerate, loading, lastMessageId]
  );

  const canSend = input.trim().length > 0;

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
        keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}
      >
        {/* Chat Content */}
        {messages.length === 0 ? (
          <ScrollView
            contentContainerStyle={styles.emptyScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View entering={FadeIn.duration(500)} style={styles.heroWrap}>
              {/* API key banner */}
              {!geminiApiKey.trim() && (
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
                    Add your Gemini API key in{' '}
                    <Text style={{ color: c.primary, fontWeight: '700' }}>Settings</Text>
                  </Text>
                </TouchableOpacity>
              )}

              {/* Emblem */}
              <View style={styles.orbContainer}>
                <LinearGradient
                  colors={c.gradientSoft}
                  style={styles.orbHalo}
                />
                <LinearGradient
                  colors={c.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.orbRing}
                >
                  <Image
                    source={require('../../assets/images/icon.png')}
                    style={styles.orbImage}
                  />
                </LinearGradient>
                <View style={styles.orbSpark}>
                  <GeminiSpark size={22} animated idSuffix="hero" />
                </View>
              </View>

              {/* Greeting */}
              <Text style={[styles.greetingEyebrow, { color: c.accent }]}>
                Hello, {firstName}
              </Text>
              <Text style={[styles.emptyTitle, { color: c.text }]}>
                Where should we start?
              </Text>
              <Text style={[styles.emptySubtitle, { color: c.textSecondary }]}>
                Chatting with{' '}
                <Text style={{ color: c.text, fontWeight: '600' }}>
                  {activeModel?.name ?? model}
                </Text>{' '}
                · {activeModel?.contextWindow ?? '1M'} context
              </Text>

              {/* Starter Grid */}
              <View style={styles.starterGrid}>
                {STARTER_PROMPTS.map((item, idx) => {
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
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={15}
            maxToRenderPerBatch={10}
            windowSize={10}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        )}

        {/* Floating Aurora Composer */}
        <View
          style={[
            styles.composerOuter,
            {
              paddingBottom: isKeyboardVisible ? 10 : Math.max(insets.bottom, 12),
            },
          ]}
        >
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
            <View style={[styles.composerInner, { backgroundColor: c.inputBg }]}>
              <TextInput
                style={[styles.textInput, { color: c.text }]}
                placeholder={`Ask ${activeModel?.name ?? 'Neurova'}…`}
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
                onPress={() => handleSend()}
                disabled={!loading && !canSend}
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
                  <View style={[styles.sendBtn, { backgroundColor: c.surfaceLight }]}>
                    <ArrowUp size={19} color={c.textMuted} strokeWidth={2.2} />
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {!isKeyboardVisible && (
            <Text style={[styles.disclaimer, { color: c.textMuted }]}>
              Neurova can make mistakes. Verify important information.
            </Text>
          )}
        </View>
      </KeyboardAvoidingView>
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
  orbHalo: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
  },
  orbRing: {
    width: 78,
    height: 78,
    borderRadius: 24,
    padding: 2,
  },
  orbImage: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
  },
  orbSpark: {
    position: 'absolute',
    top: 8,
    right: 6,
  },
  greetingEyebrow: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
    marginBottom: 4,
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
    gap: 4,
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
  aiSparkWrap: {
    width: 26,
    height: 26,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiLabel: {
    fontSize: 13.5,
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
  aiBody: {
    paddingLeft: 34,
  },
  aiActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 34,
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
