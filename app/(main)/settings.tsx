import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useHeaderHeight } from '@react-navigation/elements';
import { useRouter } from 'expo-router';
import {
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardPaste,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Mic,
  Moon,
  Pencil,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react-native';
import {
  getModelById,
  ModelProvider,
  PROVIDER_META,
  PROVIDERS,
} from '@/src/config/models';
import { AVEN_TONES } from '@/src/config/persona';
import { ChatBackupService } from '@/src/services/ChatBackupService';
import {
  AccelerationMode,
  TINY_ASR_TOTAL_MB,
  TinyASRService,
} from '@/src/services/TinyASRService';
import {
  KITTEN_TTS_TOTAL_MB,
  KITTEN_VOICES,
  KittenTTSService,
} from '@/src/services/KittenTTSService';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useChatStore } from '@/src/store/useChatStore';
import { useMemoryStore } from '@/src/store/useMemoryStore';
import {
  getApiKeyForProvider,
  ThemeMode,
  useSettingsStore,
} from '@/src/store/useSettingsStore';
import { useTheme } from '@/src/theme/useTheme';
import { GeminiBackdrop } from '@/src/components/GeminiBackdrop';
import { ModelPickerModal } from '@/src/components/ModelPickerModal';
import { TopBarFade } from '@/src/components/TopBarFade';

type BackupNotice = { type: 'success' | 'error'; text: string } | null;

export default function SettingsScreen() {
  const {
    theme,
    setTheme,
    model,
    setModel,
    geminiApiKey,
    tokenHarborApiKey,
    nvidiaApiKey,
    setProviderApiKey,
    avenPersonaEnabled,
    setAvenPersonaEnabled,
    avenTone,
    setAvenTone,
    customInstructions,
    setCustomInstructions,
    voiceSpeechEnabled,
    setVoiceSpeechEnabled,
    kittenVoiceId,
    setKittenVoiceId,
    voiceSpeed,
    setVoiceSpeed,
    voiceAcceleration,
    setVoiceAcceleration,
  } = useSettingsStore();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const updateName = useAuthStore((s) => s.updateName);
  const sessions = useChatStore((s) => s.sessions);
  const importSessions = useChatStore((s) => s.importSessions);
  const memories = useMemoryStore((s) => s.memories);
  const memoryEnabled = useMemoryStore((s) => s.memoryEnabled);
  const importMemories = useMemoryStore((s) => s.importMemories);
  const c = useTheme();
  const headerHeight = useHeaderHeight();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [expandedKey, setExpandedKey] = useState<ModelProvider | null>(null);
  const [revealedKeys, setRevealedKeys] = useState<Record<ModelProvider, boolean>>({
    gemini: false,
    tokenharbor: false,
    nvidia: false,
  });
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(user?.name ?? '');
  const [backupBusy, setBackupBusy] = useState<'export' | 'import' | null>(null);
  const [backupNotice, setBackupNotice] = useState<BackupNotice>(null);
  const [asrReady, setAsrReady] = useState(() => TinyASRService.isModelDownloaded());
  const [asrBusy, setAsrBusy] = useState(false);
  const [ttsReady, setTtsReady] = useState(() => KittenTTSService.isModelDownloaded());
  const [ttsBusy, setTtsBusy] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState(false);

  const activeModel = getModelById(model);
  const profileInitial = (user?.name?.trim() || 'G').charAt(0).toUpperCase();
  const keys = { geminiApiKey, tokenHarborApiKey, nvidiaApiKey };
  const totalMessages = useMemo(
    () => sessions.reduce((acc, s) => acc + s.messages.length, 0),
    [sessions]
  );

  const handleThemeSelect = (next: ThemeMode) => {
    Haptics.selectionAsync().catch(() => {});
    setTheme(next);
  };

  const handlePasteKey = async (provider: ModelProvider) => {
    const text = await Clipboard.getStringAsync();
    if (text.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setProviderApiKey(provider, text.trim());
    }
  };

  const handleStartEditName = () => {
    setDraftName(user?.name ?? '');
    setEditingName(true);
  };

  const handleSaveName = async () => {
    const trimmed = draftName.trim();
    if (!trimmed) {
      setEditingName(false);
      return;
    }
    await updateName(trimmed);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setEditingName(false);
  };

  const handleVoiceModelAction = async () => {
    if (asrBusy) return;
    if (!TinyASRService.isSupported()) {
      Alert.alert('Mobile only', 'On-device TinyASR runs on Android and iOS.');
      return;
    }

    if (asrReady) {
      Alert.alert(
        'Remove speech model?',
        `This frees ~${TINY_ASR_TOTAL_MB} MB of local storage. You can download it again anytime.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: async () => {
              await TinyASRService.deleteModel();
              setAsrReady(false);
              Haptics.selectionAsync().catch(() => {});
            },
          },
        ]
      );
      return;
    }

    setAsrBusy(true);
    try {
      await TinyASRService.downloadModel();
      setAsrReady(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err: any) {
      Alert.alert('Download failed', err?.message ?? 'Could not download TinyASR.');
    } finally {
      setAsrBusy(false);
    }
  };

  const handleTtsModelAction = async () => {
    if (ttsBusy) return;
    if (!KittenTTSService.isSupported()) {
      Alert.alert('Mobile only', 'On-device KittenTTS runs on Android and iOS.');
      return;
    }

    if (ttsReady) {
      Alert.alert(
        'Remove KittenTTS model?',
        `This frees ~${KITTEN_TTS_TOTAL_MB} MB of local storage. You can download it again anytime.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: async () => {
              await KittenTTSService.deleteModel();
              setTtsReady(false);
              Haptics.selectionAsync().catch(() => {});
            },
          },
        ]
      );
      return;
    }

    setTtsBusy(true);
    try {
      await KittenTTSService.downloadModel();
      setTtsReady(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err: any) {
      Alert.alert('Download failed', err?.message ?? 'Could not download KittenTTS.');
    } finally {
      setTtsBusy(false);
    }
  };

  const handlePreviewVoice = async (voiceId: number, voiceName: string) => {
    setKittenVoiceId(voiceId);
    Haptics.selectionAsync().catch(() => {});
    if (!ttsReady || previewingVoice) return;
    setPreviewingVoice(true);
    try {
      await KittenTTSService.speak(`Hey, I'm Aven. Nice to chat with you!`, {
        speakerId: voiceId,
        tone: avenTone,
        baseSpeed: voiceSpeed,
      });
    } catch (err: any) {
      Alert.alert(`Preview (${voiceName})`, err?.message ?? 'Could not play preview.');
    } finally {
      setPreviewingVoice(false);
    }
  };

  const handleExport = async () => {
    if (backupBusy) return;
    setBackupNotice(null);
    setBackupBusy('export');
    try {
      const result = await ChatBackupService.exportChats(sessions, memories);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setBackupNotice({
        type: 'success',
        text: `Exported ${result.count} chat${result.count === 1 ? '' : 's'} & ${result.memoryCount} memor${result.memoryCount === 1 ? 'y' : 'ies'}`,
      });
    } catch (error: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setBackupNotice({
        type: 'error',
        text: error?.message ?? 'Failed to export chats.',
      });
    } finally {
      setBackupBusy(null);
    }
  };

  const handleImport = async () => {
    if (backupBusy) return;
    setBackupNotice(null);
    setBackupBusy('import');
    try {
      const parsed = await ChatBackupService.pickAndParseBackup();
      if (!parsed) {
        setBackupBusy(null);
        return;
      }
      const summary = importSessions(parsed.sessions);
      const memSummary =
        parsed.memories.length > 0 ? importMemories(parsed.memories) : { added: 0, skipped: 0 };
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const parts: string[] = [];
      if (summary.added > 0) parts.push(`${summary.added} chats added`);
      if (summary.updated > 0) parts.push(`${summary.updated} updated`);
      if (memSummary.added > 0) parts.push(`${memSummary.added} memories`);
      if (parts.length === 0 && summary.skipped > 0) parts.push(`${summary.skipped} unchanged`);
      setBackupNotice({
        type: 'success',
        text: parts.length ? `Imported: ${parts.join(', ')}` : 'Already up to date',
      });
    } catch (error: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setBackupNotice({
        type: 'error',
        text: error?.message ?? 'Failed to import chats.',
      });
    } finally {
      setBackupBusy(null);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <GeminiBackdrop intensity="subtle" />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: headerHeight + 14 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Profile Header */}
        <View
          style={[
            styles.groupCard,
            styles.profileRow,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <LinearGradient
            colors={c.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.profileInitialAvatar}
          >
            <Text style={styles.profileInitialText}>{profileInitial}</Text>
          </LinearGradient>
          {editingName ? (
            <View style={styles.editNameRow}>
              <TextInput
                style={[
                  styles.editNameInput,
                  {
                    backgroundColor: c.inputBg,
                    color: c.text,
                    borderColor: c.primary,
                  },
                ]}
                value={draftName}
                onChangeText={setDraftName}
                onSubmitEditing={handleSaveName}
                autoFocus
                maxLength={32}
                placeholder="Your name"
                placeholderTextColor={c.textMuted}
                returnKeyType="done"
              />
              <TouchableOpacity
                onPress={handleSaveName}
                style={[styles.iconPill, { backgroundColor: c.primaryGlow }]}
              >
                <Check size={16} color={c.primary} strokeWidth={2.5} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setEditingName(false)}
                style={[styles.iconPill, { backgroundColor: c.surfaceLight }]}
              >
                <X size={16} color={c.textSecondary} />
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.profileMeta}>
                <Text style={[styles.profileName, { color: c.text }]}>
                  {user?.name ?? 'Guest'}
                </Text>
                <Text style={[styles.profileSub, { color: c.textMuted }]}>
                  {user?.isGuest ? 'Guest' : 'Local profile'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleStartEditName}
                style={[styles.iconPill, { backgroundColor: c.surfaceLight }]}
                activeOpacity={0.75}
              >
                <Pencil size={14} color={c.textSecondary} />
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* General */}
        <Text style={[styles.sectionLabel, { color: c.textMuted }]}>General</Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          {/* Appearance Row */}
          <View
            style={[
              styles.row,
              { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
            ]}
          >
            <View style={[styles.rowIcon, { backgroundColor: c.surfaceLight }]}>
              {theme === 'dark' ? (
                <Moon size={16} color={c.textSecondary} />
              ) : (
                <Sun size={16} color={c.textSecondary} />
              )}
            </View>
            <Text style={[styles.rowTitle, { color: c.text }]}>Theme</Text>
            <View style={[styles.themeSwitch, { backgroundColor: c.surfaceLight }]}>
              {(['dark', 'light'] as ThemeMode[]).map((mode) => {
                const active = theme === mode;
                return (
                  <TouchableOpacity
                    key={mode}
                    onPress={() => handleThemeSelect(mode)}
                    activeOpacity={0.8}
                    style={[
                      styles.themeOption,
                      active && { backgroundColor: c.bgElevated },
                    ]}
                  >
                    <Text
                      style={[
                        styles.themeOptionText,
                        { color: active ? c.text : c.textMuted },
                      ]}
                    >
                      {mode === 'dark' ? 'Dark' : 'Light'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Active Model Row */}
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setPickerOpen(true);
            }}
            activeOpacity={0.72}
            style={[
              styles.row,
              { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
            ]}
          >
            <View style={[styles.rowIcon, { backgroundColor: c.surfaceLight }]}>
              <Cpu size={16} color={c.textSecondary} />
            </View>
            <Text style={[styles.rowTitle, { color: c.text }]}>Model</Text>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: c.textSecondary }]} numberOfLines={1}>
                {activeModel?.name ?? model}
              </Text>
              <ChevronRight size={15} color={c.textMuted} />
            </View>
          </TouchableOpacity>

          {/* Memory Row */}
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push('/(main)/memory');
            }}
            activeOpacity={0.72}
            style={[
              styles.row,
              { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
            ]}
          >
            <View style={[styles.rowIcon, { backgroundColor: c.surfaceLight }]}>
              <Brain size={16} color={c.textSecondary} />
            </View>
            <Text style={[styles.rowTitle, { color: c.text }]}>Memory</Text>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: c.textSecondary }]} numberOfLines={1}>
                {memoryEnabled ? `${memories.length} saved` : 'Off'}
              </Text>
              <ChevronRight size={15} color={c.textMuted} />
            </View>
          </TouchableOpacity>

          {/* Companion Mode Row */}
          <View style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: c.surfaceLight }]}>
              <Sparkles size={16} color={c.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>Aven persona</Text>
              <Text style={[styles.rowSubtitle, { color: c.textMuted }]}>
                Reply as Aven in friendly style
              </Text>
            </View>
            <Switch
              value={avenPersonaEnabled}
              onValueChange={(next) => {
                Haptics.selectionAsync().catch(() => {});
                setAvenPersonaEnabled(next);
              }}
              trackColor={{ false: c.surfaceLight, true: c.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Style & Instructions */}
        <Text style={[styles.sectionLabel, { color: c.textMuted }]}>
          Personalization
        </Text>
        <View
          style={[
            styles.groupCard,
            styles.padCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          {avenPersonaEnabled && (
            <View style={styles.toneWrap}>
              <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>Tone</Text>
              <View style={[styles.toneBar, { backgroundColor: c.surfaceLight }]}>
                {AVEN_TONES.map((tone) => {
                  const active = avenTone === tone.id;
                  return (
                    <TouchableOpacity
                      key={tone.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setAvenTone(tone.id);
                      }}
                      activeOpacity={0.8}
                      style={[
                        styles.toneSegment,
                        active && { backgroundColor: c.bgElevated },
                      ]}
                    >
                      <Text
                        style={[
                          styles.toneSegmentText,
                          { color: active ? c.text : c.textMuted },
                        ]}
                        numberOfLines={1}
                      >
                        {tone.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          <View style={styles.instrWrap}>
            <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
              Custom instructions
            </Text>
            <TextInput
              style={[
                styles.instrInput,
                {
                  backgroundColor: c.inputBg,
                  color: c.text,
                  borderColor: c.border,
                },
              ]}
              placeholder="Optional guidance for Aven…"
              placeholderTextColor={c.textMuted}
              value={customInstructions}
              onChangeText={setCustomInstructions}
              multiline
              maxLength={600}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* Voice (TinyASR + KittenTTS) */}
        <Text style={[styles.sectionLabel, { color: c.textMuted }]}>Voice</Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <View
            style={[
              styles.row,
              { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
            ]}
          >
            <View style={[styles.rowIcon, { backgroundColor: c.surfaceLight }]}>
              <Volume2 size={16} color={c.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>Speak replies</Text>
              <Text style={[styles.rowSubtitle, { color: c.textMuted }]}>
                Short spoken replies in voice mode
              </Text>
            </View>
            <Switch
              value={voiceSpeechEnabled}
              onValueChange={(next) => {
                Haptics.selectionAsync().catch(() => {});
                setVoiceSpeechEnabled(next);
              }}
              trackColor={{ false: c.surfaceLight, true: c.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <TouchableOpacity
            onPress={handleVoiceModelAction}
            disabled={asrBusy}
            activeOpacity={0.72}
            style={[
              styles.row,
              { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
            ]}
          >
            <View style={[styles.rowIcon, { backgroundColor: c.surfaceLight }]}>
              <Mic size={16} color={c.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>Moonshine v2 (input)</Text>
              <Text style={[styles.rowSubtitle, { color: c.textMuted }]}>
                On-device · Punctuated · ~{TINY_ASR_TOTAL_MB} MB
              </Text>
            </View>
            {asrBusy ? (
              <ActivityIndicator size="small" color={c.accent} />
            ) : (
              <Text style={[styles.rowValue, { color: asrReady ? c.success : c.accent }]}>
                {asrReady ? 'Ready' : 'Download'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleTtsModelAction}
            disabled={ttsBusy}
            activeOpacity={0.72}
            style={[
              styles.row,
              { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
            ]}
          >
            <View style={[styles.rowIcon, { backgroundColor: c.surfaceLight }]}>
              <Volume2 size={16} color={c.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>KittenTTS Mini (voice)</Text>
              <Text style={[styles.rowSubtitle, { color: c.textMuted }]}>
                Full precision · ~{KITTEN_TTS_TOTAL_MB} MB
              </Text>
            </View>
            {ttsBusy ? (
              <ActivityIndicator size="small" color={c.accent} />
            ) : (
              <Text style={[styles.rowValue, { color: ttsReady ? c.success : c.accent }]}>
                {ttsReady ? 'Ready' : 'Download'}
              </Text>
            )}
          </TouchableOpacity>

          {/* Hardware Acceleration Row */}
          <View
            style={[
              styles.row,
              { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>Acceleration</Text>
              <Text style={[styles.rowSubtitle, { color: c.textMuted }]}>
                NNAPI uses NPU/GPU for speech input
              </Text>
            </View>
            <View style={[styles.themeSwitch, { backgroundColor: c.surfaceLight }]}>
              {(
                [
                  { id: 'auto', label: 'Auto NPU' },
                  { id: 'cpu', label: 'CPU' },
                ] as { id: AccelerationMode; label: string }[]
              ).map((opt) => {
                const active = voiceAcceleration === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setVoiceAcceleration(opt.id);
                    }}
                    activeOpacity={0.8}
                    style={[
                      styles.themeOption,
                      active && { backgroundColor: c.bgElevated },
                    ]}
                  >
                    <Text
                      style={[
                        styles.themeOptionText,
                        { color: active ? c.text : c.textMuted },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Voice Speed Row */}
          <View
            style={[
              styles.row,
              { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
            ]}
          >
            <Text style={[styles.rowTitle, { color: c.text, flex: 1 }]}>Speed</Text>
            <View style={[styles.themeSwitch, { backgroundColor: c.surfaceLight }]}>
              {[
                { label: '1.0×', value: 1.0 },
                { label: '1.2×', value: 1.22 },
                { label: '1.35×', value: 1.35 },
              ].map((opt) => {
                const active = Math.abs(voiceSpeed - opt.value) < 0.05;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setVoiceSpeed(opt.value);
                    }}
                    activeOpacity={0.8}
                    style={[
                      styles.themeOption,
                      active && { backgroundColor: c.bgElevated },
                    ]}
                  >
                    <Text
                      style={[
                        styles.themeOptionText,
                        { color: active ? c.text : c.textMuted },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.voicePickerWrap}>
            <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
              Aven voice {ttsReady ? '(tap to preview)' : ''}
            </Text>
            <View style={styles.voiceChips}>
              {KITTEN_VOICES.map((voice) => {
                const active = kittenVoiceId === voice.id;
                return (
                  <TouchableOpacity
                    key={voice.id}
                    onPress={() => handlePreviewVoice(voice.id, voice.name)}
                    activeOpacity={0.75}
                    style={[
                      styles.voiceChip,
                      {
                        backgroundColor: active ? c.primaryGlow : c.surfaceLight,
                        borderColor: active ? c.primary + '66' : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.voiceChipName,
                        { color: active ? c.text : c.textSecondary },
                      ]}
                    >
                      {voice.name}
                    </Text>
                    <Text style={[styles.voiceChipVibe, { color: c.textMuted }]}>
                      {voice.vibe}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* API Keys (Clean Accordion) */}
        <Text style={[styles.sectionLabel, { color: c.textMuted }]}>API Keys</Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          {PROVIDERS.map((providerId, idx) => {
            const meta = PROVIDER_META[providerId];
            const value = getApiKeyForProvider(keys, providerId);
            const hasKey = value.trim().length > 0;
            const isExpanded = expandedKey === providerId;
            const revealed = revealedKeys[providerId];
            const isLast = idx === PROVIDERS.length - 1;

            return (
              <View
                key={providerId}
                style={
                  !isLast
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: c.border,
                      }
                    : undefined
                }
              >
                <TouchableOpacity
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setExpandedKey(isExpanded ? null : providerId);
                  }}
                  activeOpacity={0.72}
                  style={styles.row}
                >
                  <View style={[styles.rowIcon, { backgroundColor: c.surfaceLight }]}>
                    <KeyRound size={15} color={c.textSecondary} />
                  </View>
                  <Text style={[styles.rowTitle, { color: c.text, flex: 1 }]}>
                    {meta.label}
                  </Text>
                  <View style={styles.keyStatusWrap}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: hasKey ? c.success : '#F59E0B' },
                      ]}
                    />
                    <Text style={[styles.keyStatusText, { color: c.textMuted }]}>
                      {hasKey ? 'Saved' : 'Add'}
                    </Text>
                    {isExpanded ? (
                      <ChevronUp size={15} color={c.textMuted} />
                    ) : (
                      <ChevronDown size={15} color={c.textMuted} />
                    )}
                  </View>
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.expandedKey}>
                    <View
                      style={[
                        styles.keyInputWrap,
                        { backgroundColor: c.inputBg, borderColor: c.borderStrong },
                      ]}
                    >
                      <TextInput
                        style={[styles.keyInput, { color: c.text }]}
                        placeholder={meta.keyPlaceholder}
                        placeholderTextColor={c.textMuted}
                        value={value}
                        onChangeText={(next) => setProviderApiKey(providerId, next)}
                        secureTextEntry={!revealed}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <TouchableOpacity
                        onPress={() =>
                          setRevealedKeys((prev) => ({
                            ...prev,
                            [providerId]: !prev[providerId],
                          }))
                        }
                        hitSlop={8}
                      >
                        {revealed ? (
                          <EyeOff size={16} color={c.textSecondary} />
                        ) : (
                          <Eye size={16} color={c.textSecondary} />
                        )}
                      </TouchableOpacity>
                    </View>

                    <View style={styles.keyActionsRow}>
                      <TouchableOpacity
                        style={[styles.smallBtn, { backgroundColor: c.surfaceLight }]}
                        onPress={() => handlePasteKey(providerId)}
                        activeOpacity={0.75}
                      >
                        <ClipboardPaste size={13} color={c.text} />
                        <Text style={[styles.smallBtnText, { color: c.text }]}>Paste</Text>
                      </TouchableOpacity>

                      {hasKey && (
                        <TouchableOpacity
                          style={[styles.smallBtn, { backgroundColor: c.dangerGlow }]}
                          onPress={() => setProviderApiKey(providerId, '')}
                          activeOpacity={0.75}
                        >
                          <Trash2 size={13} color={c.danger} />
                          <Text style={[styles.smallBtnText, { color: c.danger }]}>
                            Clear
                          </Text>
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        onPress={() => Linking.openURL(meta.keyUrl).catch(() => {})}
                        style={styles.providerLink}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.providerLinkText, { color: c.accent }]}>
                          Get key
                        </Text>
                        <ExternalLink size={12} color={c.accent} />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Data */}
        <Text style={[styles.sectionLabel, { color: c.textMuted }]}>Data</Text>
        <View
          style={[
            styles.groupCard,
            styles.padCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <View style={styles.backupTop}>
            <Text style={[styles.rowTitle, { color: c.text }]}>Chat backup</Text>
            <Text style={[styles.backupCount, { color: c.textMuted }]}>
              {sessions.length} chats · {memories.length} mems · {totalMessages} msgs
            </Text>
          </View>

          <View style={styles.backupRow}>
            <TouchableOpacity
              style={[
                styles.backupBtn,
                {
                  backgroundColor: c.surfaceLight,
                  borderColor: c.border,
                  opacity: backupBusy ? 0.6 : 1,
                },
              ]}
              onPress={handleExport}
              disabled={backupBusy !== null}
              activeOpacity={0.75}
            >
              {backupBusy === 'export' ? (
                <ActivityIndicator size="small" color={c.text} />
              ) : (
                <Download size={15} color={c.text} />
              )}
              <Text style={[styles.backupBtnText, { color: c.text }]}>Export</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.backupBtn,
                {
                  backgroundColor: c.surfaceLight,
                  borderColor: c.border,
                  opacity: backupBusy ? 0.6 : 1,
                },
              ]}
              onPress={handleImport}
              disabled={backupBusy !== null}
              activeOpacity={0.75}
            >
              {backupBusy === 'import' ? (
                <ActivityIndicator size="small" color={c.text} />
              ) : (
                <Upload size={15} color={c.text} />
              )}
              <Text style={[styles.backupBtnText, { color: c.text }]}>Import</Text>
            </TouchableOpacity>
          </View>

          {backupNotice && (
            <Text
              style={[
                styles.noticeText,
                { color: backupNotice.type === 'success' ? c.success : c.danger },
              ]}
            >
              {backupNotice.text}
            </Text>
          )}
        </View>

        <Text style={[styles.footerNote, { color: c.textMuted }]}>
          All data stays locally on your device · Aven v1.0
        </Text>
      </ScrollView>

      <TopBarFade />

      <ModelPickerModal
        visible={pickerOpen}
        selectedModel={model}
        onSelect={setModel}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },

  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginTop: 22,
    marginBottom: 8,
    marginLeft: 10,
  },

  groupCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  padCard: {
    padding: 15,
    gap: 14,
  },

  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 13,
  },
  profileInitialAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitialText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  profileMeta: { flex: 1 },
  profileName: { fontSize: 16.5, fontWeight: '700', letterSpacing: -0.2 },
  profileSub: { fontSize: 12.5, marginTop: 1 },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editNameRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editNameInput: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
    fontWeight: '600',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  rowSubtitle: {
    fontSize: 11.5,
    marginTop: 1,
  },
  rowRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  rowValue: {
    fontSize: 13.5,
    fontWeight: '500',
    flexShrink: 1,
  },

  themeSwitch: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    marginLeft: 'auto',
  },
  themeOption: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  themeOptionText: {
    fontSize: 12.5,
    fontWeight: '600',
  },

  toneWrap: { gap: 8 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 2,
  },
  toneBar: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
  },
  toneSegment: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
  },
  toneSegmentText: {
    fontSize: 12,
    fontWeight: '600',
  },
  instrWrap: { gap: 6 },
  instrInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 68,
    fontSize: 13.5,
    lineHeight: 19,
  },

  voicePickerWrap: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  voiceChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  voiceChip: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 1,
  },
  voiceChipName: {
    fontSize: 13,
    fontWeight: '700',
  },
  voiceChipVibe: {
    fontSize: 11,
  },

  keyStatusWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
  },
  keyStatusText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  expandedKey: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 10,
  },
  keyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  keyInput: {
    flex: 1,
    paddingVertical: 10.5,
    fontSize: 13.5,
    fontFamily: 'monospace',
  },
  keyActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  providerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
    paddingVertical: 4,
  },
  providerLinkText: {
    fontSize: 12,
    fontWeight: '600',
  },

  backupTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backupCount: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  backupRow: {
    flexDirection: 'row',
    gap: 10,
  },
  backupBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  backupBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  noticeText: {
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },

  footerNote: {
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 22,
  },
});
