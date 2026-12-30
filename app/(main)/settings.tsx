import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import {
  Check,
  ClipboardPaste,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  Palette,
  Pencil,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react-native';
import {
  AIModel,
  getModelsByProvider,
  ModelProvider,
  PROVIDER_META,
  PROVIDERS,
} from '@/src/config/models';
import { AVEN_TONES } from '@/src/config/persona';
import { ChatBackupService } from '@/src/services/ChatBackupService';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useChatStore } from '@/src/store/useChatStore';
import {
  getApiKeyForProvider,
  ThemeMode,
  useSettingsStore,
} from '@/src/store/useSettingsStore';
import { useTheme } from '@/src/theme/useTheme';
import { AvenAvatar } from '@/src/components/AvenAvatar';
import { GeminiBackdrop } from '@/src/components/GeminiBackdrop';
import { TopBarFade } from '@/src/components/TopBarFade';

type BackupNotice = { type: 'success' | 'error'; text: string } | null;

function getModelGradient(m: AIModel): [string, string] {
  if (m.accentType === 'helium') return ['#00D4FF', '#B84DFF'];
  if (m.accentType === 'hydrogen') return ['#34D399', '#5B7CFA'];
  if (m.accentType === 'tokenharbor') return ['#38BDF8', '#5B7CFA'];
  return ['#76B900', '#00D4FF'];
}

function ModelIcon({ m }: { m: AIModel }) {
  if (m.accentType === 'helium') return <Sparkles size={16} color="#FFFFFF" />;
  if (m.id.includes('vl')) return <Eye size={16} color="#FFFFFF" />;
  if (m.accentType === 'nvidia') return <Cpu size={16} color="#FFFFFF" />;
  return <Zap size={16} color="#FFFFFF" />;
}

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
  } = useSettingsStore();
  const user = useAuthStore((s) => s.user);
  const updateName = useAuthStore((s) => s.updateName);
  const sessions = useChatStore((s) => s.sessions);
  const importSessions = useChatStore((s) => s.importSessions);
  const c = useTheme();
  const headerHeight = useHeaderHeight();

  const [revealedKeys, setRevealedKeys] = useState<Record<ModelProvider, boolean>>({
    gemini: false,
    tokenharbor: false,
    nvidia: false,
  });
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(user?.name ?? '');
  const [backupBusy, setBackupBusy] = useState<'export' | 'import' | null>(null);
  const [backupNotice, setBackupNotice] = useState<BackupNotice>(null);

  const modelGroups = useMemo(() => getModelsByProvider(), []);
  const keys = { geminiApiKey, tokenHarborApiKey, nvidiaApiKey };
  const totalMessages = useMemo(
    () => sessions.reduce((acc, s) => acc + s.messages.length, 0),
    [sessions]
  );

  const handleThemeSelect = (next: ThemeMode) => {
    Haptics.selectionAsync().catch(() => {});
    setTheme(next);
  };

  const handleModelSelect = (modelId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setModel(modelId);
  };

  const handlePasteKey = async (provider: ModelProvider) => {
    const text = await Clipboard.getStringAsync();
    if (text.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setProviderApiKey(provider, text.trim());
    }
  };

  const toggleReveal = (provider: ModelProvider) => {
    setRevealedKeys((prev) => ({ ...prev, [provider]: !prev[provider] }));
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

  const handleExport = async () => {
    if (backupBusy) return;
    setBackupNotice(null);
    setBackupBusy('export');
    try {
      const result = await ChatBackupService.exportChats(sessions);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setBackupNotice({
        type: 'success',
        text: `Exported ${result.count} chat${result.count === 1 ? '' : 's'} (${result.filename}).`,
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
      const incoming = await ChatBackupService.pickAndParseBackup();
      if (!incoming) {
        setBackupBusy(null);
        return;
      }
      const summary = importSessions(incoming);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const parts: string[] = [];
      if (summary.added > 0) parts.push(`${summary.added} added`);
      if (summary.updated > 0) parts.push(`${summary.updated} updated`);
      if (summary.skipped > 0) parts.push(`${summary.skipped} unchanged`);
      setBackupNotice({
        type: 'success',
        text: `Import complete: ${parts.join(', ') || 'no changes'}.`,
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
        contentContainerStyle={[styles.content, { paddingTop: headerHeight + 12 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Profile Summary */}
        <View
          style={[
            styles.profileCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <AvenAvatar size={48} status="online" showStatusDot />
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
                style={[styles.editActionBtn, { backgroundColor: c.primaryGlow }]}
              >
                <Check size={16} color={c.primary} strokeWidth={2.5} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setEditingName(false)}
                style={[styles.editActionBtn, { backgroundColor: c.surfaceLight }]}
              >
                <X size={16} color={c.textSecondary} />
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.profileInfo}>
                <Text style={[styles.profileName, { color: c.text }]}>
                  {user?.name ?? 'Guest'}
                </Text>
                <Text style={[styles.profileSub, { color: c.textSecondary }]}>
                  {user?.isGuest ? 'Guest · Local Aven profile' : 'Local Aven profile'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleStartEditName}
                style={[styles.editTriggerBtn, { backgroundColor: c.surfaceLight }]}
                activeOpacity={0.75}
              >
                <Pencil size={14} color={c.textSecondary} />
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Appearance */}
        <View style={styles.sectionHeader}>
          <Palette size={15} color={c.accent} />
          <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>Appearance</Text>
        </View>
        <View
          style={[
            styles.segmentCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          {(['dark', 'light'] as ThemeMode[]).map((mode) => {
            const active = theme === mode;
            const Icon = mode === 'dark' ? Moon : Sun;
            return (
              <TouchableOpacity
                key={mode}
                onPress={() => handleThemeSelect(mode)}
                activeOpacity={0.8}
                style={[
                  styles.segmentBtn,
                  active && {
                    backgroundColor: c.primaryGlow,
                    borderColor: c.primary + '55',
                    borderWidth: 1,
                  },
                ]}
              >
                <Icon size={17} color={active ? c.primary : c.textSecondary} />
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: active ? c.text : c.textSecondary },
                  ]}
                >
                  {mode === 'dark' ? 'Cosmic Dark' : 'Pearl Light'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Aven Persona */}
        <View style={styles.sectionHeader}>
          <Sparkles size={15} color={c.accent} />
          <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>
            Aven Persona
          </Text>
        </View>
        <View
          style={[
            styles.personaCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <View style={styles.personaToggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.personaTitle, { color: c.text }]}>
                Friendly Companion Mode
              </Text>
              <Text style={[styles.personaSub, { color: c.textSecondary }]}>
                Every model introduces itself as Aven and replies in your chosen style.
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

          {avenPersonaEnabled && (
            <>
              <View style={styles.toneGrid}>
                {AVEN_TONES.map((tone) => {
                  const active = avenTone === tone.id;
                  return (
                    <TouchableOpacity
                      key={tone.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setAvenTone(tone.id);
                      }}
                      activeOpacity={0.78}
                      style={[
                        styles.toneChip,
                        {
                          backgroundColor: active ? c.primaryGlow : c.surfaceLight,
                          borderColor: active ? c.primary + '66' : c.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.toneLabel,
                          { color: active ? c.text : c.textSecondary },
                        ]}
                      >
                        {tone.label}
                      </Text>
                      <Text
                        style={[styles.toneDesc, { color: c.textMuted }]}
                        numberOfLines={1}
                      >
                        {tone.description}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <View style={styles.customInstrWrap}>
            <Text style={[styles.customInstrLabel, { color: c.textSecondary }]}>
              Custom instructions (optional)
            </Text>
            <TextInput
              style={[
                styles.customInstrInput,
                {
                  backgroundColor: c.inputBg,
                  color: c.text,
                  borderColor: c.borderStrong,
                },
              ]}
              placeholder="e.g., Prefer TypeScript examples, explain simply…"
              placeholderTextColor={c.textMuted}
              value={customInstructions}
              onChangeText={setCustomInstructions}
              multiline
              maxLength={600}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* Models by Provider */}
        <View style={styles.sectionHeader}>
          <Cpu size={15} color={c.accent} />
          <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>AI Models</Text>
        </View>
        <View style={styles.groupsStack}>
          {modelGroups.map(({ provider, models }) => (
            <View key={provider.id} style={styles.providerGroup}>
              <View style={styles.providerGroupHeader}>
                <Text style={[styles.providerGroupTitle, { color: c.text }]}>
                  {provider.label}
                </Text>
                <Text style={[styles.providerGroupSub, { color: c.textMuted }]}>
                  {provider.subtitle}
                </Text>
              </View>

              <View style={styles.modelsStack}>
                {models.map((m) => {
                  const isActive = model === m.id;
                  const gradColors = getModelGradient(m);
                  const badgeColor = PROVIDER_META[m.provider].badgeColor;

                  const inner = (
                    <View style={styles.modelRow}>
                      <LinearGradient
                        colors={gradColors}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.modelIconBox}
                      >
                        <ModelIcon m={m} />
                      </LinearGradient>

                      <View style={styles.modelMeta}>
                        <View style={styles.modelNameRow}>
                          <Text
                            style={[styles.modelName, { color: c.text }]}
                            numberOfLines={1}
                          >
                            {m.name}
                          </Text>
                          <View
                            style={[
                              styles.badgePill,
                              { backgroundColor: badgeColor + '22' },
                            ]}
                          >
                            <Text style={[styles.badgeText, { color: badgeColor }]}>
                              {m.badge}
                            </Text>
                          </View>
                        </View>
                        <Text
                          style={[styles.modelTagline, { color: c.textSecondary }]}
                          numberOfLines={1}
                        >
                          {m.tagline}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.radioCircle,
                          isActive
                            ? { backgroundColor: c.primary, borderColor: c.primary }
                            : { borderColor: c.borderStrong },
                        ]}
                      >
                        {isActive && <Check size={13} color="#FFFFFF" strokeWidth={3} />}
                      </View>
                    </View>
                  );

                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => handleModelSelect(m.id)}
                      activeOpacity={0.82}
                    >
                      {isActive ? (
                        <LinearGradient
                          colors={gradColors}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.activeModelBorder}
                        >
                          <View style={[styles.modelCard, { backgroundColor: c.surface }]}>
                            {inner}
                          </View>
                        </LinearGradient>
                      ) : (
                        <View
                          style={[
                            styles.modelCard,
                            styles.inactiveModelCard,
                            { backgroundColor: c.surface, borderColor: c.border },
                          ]}
                        >
                          {inner}
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))}
        </View>

        {/* API Keys */}
        <View style={styles.sectionHeader}>
          <KeyRound size={15} color={c.accent} />
          <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>API Keys</Text>
        </View>
        <View style={styles.keysStack}>
          {PROVIDERS.map((providerId) => {
            const meta = PROVIDER_META[providerId];
            const value = getApiKeyForProvider(keys, providerId);
            const hasKey = value.trim().length > 0;
            const revealed = revealedKeys[providerId];

            return (
              <View
                key={providerId}
                style={[
                  styles.apiCard,
                  { backgroundColor: c.surface, borderColor: c.border },
                ]}
              >
                <View style={styles.apiCardTop}>
                  <View style={styles.apiStatusRow}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: hasKey ? c.success : '#F59E0B' },
                      ]}
                    />
                    <Text style={[styles.apiCardTitle, { color: c.text }]}>
                      {meta.keyLabel}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => Linking.openURL(meta.keyUrl).catch(() => {})}
                    style={styles.getKeyLink}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.getKeyText, { color: meta.badgeColor }]}>
                      {meta.keyUrlLabel}
                    </Text>
                    <ExternalLink size={12} color={meta.badgeColor} />
                  </TouchableOpacity>
                </View>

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
                    onPress={() => toggleReveal(providerId)}
                    hitSlop={8}
                    style={styles.keyActionIcon}
                  >
                    {revealed ? (
                      <EyeOff size={17} color={c.textSecondary} />
                    ) : (
                      <Eye size={17} color={c.textSecondary} />
                    )}
                  </TouchableOpacity>
                </View>

                <View style={styles.keyBtnsRow}>
                  <TouchableOpacity
                    style={[styles.keyHelperBtn, { backgroundColor: c.surfaceLight }]}
                    onPress={() => handlePasteKey(providerId)}
                    activeOpacity={0.75}
                  >
                    <ClipboardPaste size={13} color={c.text} />
                    <Text style={[styles.keyHelperText, { color: c.text }]}>Paste</Text>
                  </TouchableOpacity>

                  {hasKey && (
                    <TouchableOpacity
                      style={[styles.keyHelperBtn, { backgroundColor: c.dangerGlow }]}
                      onPress={() => setProviderApiKey(providerId, '')}
                      activeOpacity={0.75}
                    >
                      <Trash2 size={13} color={c.danger} />
                      <Text style={[styles.keyHelperText, { color: c.danger }]}>Clear</Text>
                    </TouchableOpacity>
                  )}

                  <Text style={[styles.savedHint, { color: c.textMuted }]}>
                    {hasKey ? 'Saved locally' : 'Not configured'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Data & Backup */}
        <View style={styles.sectionHeader}>
          <Database size={15} color={c.accent} />
          <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>
            Chats Backup
          </Text>
        </View>
        <View
          style={[
            styles.backupCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <View style={styles.backupHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.backupTitle, { color: c.text }]}>
                Import &amp; Export
              </Text>
              <Text style={[styles.backupSub, { color: c.textSecondary }]}>
                Save or restore conversations as a local JSON file. Imports merge cleanly without wiping existing chats.
              </Text>
            </View>
            <View style={[styles.statsPill, { backgroundColor: c.surfaceLight }]}>
              <Text style={[styles.statsText, { color: c.accent }]}>
                {sessions.length}
              </Text>
              <Text style={[styles.statsLabel, { color: c.textMuted }]}>
                {sessions.length === 1 ? 'chat' : 'chats'}
              </Text>
            </View>
          </View>

          <Text style={[styles.backupMeta, { color: c.textMuted }]}>
            {totalMessages} total message{totalMessages === 1 ? '' : 's'} stored locally
          </Text>

          <View style={styles.backupActions}>
            <TouchableOpacity
              style={[
                styles.backupBtn,
                {
                  backgroundColor: c.accentGlow,
                  borderColor: c.accent + '44',
                  opacity: backupBusy ? 0.6 : 1,
                },
              ]}
              onPress={handleExport}
              disabled={backupBusy !== null}
              activeOpacity={0.78}
            >
              {backupBusy === 'export' ? (
                <ActivityIndicator size="small" color={c.accent} />
              ) : (
                <Download size={16} color={c.accent} />
              )}
              <Text style={[styles.backupBtnText, { color: c.accent }]}>Export</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.backupBtn,
                {
                  backgroundColor: c.primaryGlow,
                  borderColor: c.primary + '44',
                  opacity: backupBusy ? 0.6 : 1,
                },
              ]}
              onPress={handleImport}
              disabled={backupBusy !== null}
              activeOpacity={0.78}
            >
              {backupBusy === 'import' ? (
                <ActivityIndicator size="small" color={c.primary} />
              ) : (
                <Upload size={16} color={c.primary} />
              )}
              <Text style={[styles.backupBtnText, { color: c.primary }]}>Import</Text>
            </TouchableOpacity>
          </View>

          {backupNotice && (
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor:
                    backupNotice.type === 'success'
                      ? 'rgba(45, 212, 191, 0.12)'
                      : c.dangerGlow,
                },
              ]}
            >
              <Text
                style={[
                  styles.noticeText,
                  {
                    color: backupNotice.type === 'success' ? c.success : c.danger,
                  },
                ]}
              >
                {backupNotice.text}
              </Text>
            </View>
          )}
        </View>

        {/* Privacy note */}
        <View
          style={[
            styles.privacyCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <ShieldCheck size={18} color={c.success} />
          <Text style={[styles.privacyText, { color: c.textSecondary }]}>
            Your API keys, profile name, and conversations are stored exclusively in an
            isolated local SQLite database on this device.
          </Text>
        </View>
      </ScrollView>
      <TopBarFade />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    padding: 18,
    paddingBottom: 44,
  },

  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
  },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 16, fontWeight: '700' },
  profileSub: { fontSize: 12.5, marginTop: 2 },
  editTriggerBtn: {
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
  editActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 26,
    marginBottom: 10,
    marginLeft: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },

  segmentCard: {
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: 1,
    padding: 5,
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 13,
  },
  segmentLabel: { fontSize: 14, fontWeight: '600' },

  personaCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  personaToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  personaTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  personaSub: {
    fontSize: 12.5,
    lineHeight: 17.5,
    marginTop: 2,
  },
  toneGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  toneChip: {
    width: '48.5%',
    flexGrow: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  toneLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  toneDesc: {
    fontSize: 11,
  },
  customInstrWrap: {
    gap: 6,
  },
  customInstrLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 2,
  },
  customInstrInput: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    minHeight: 72,
    fontSize: 13.5,
    lineHeight: 19,
  },

  groupsStack: { gap: 18 },
  providerGroup: { gap: 8 },
  providerGroupHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  providerGroupTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  providerGroupSub: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  modelsStack: { gap: 8 },
  activeModelBorder: { borderRadius: 19, padding: 1.5 },
  modelCard: { borderRadius: 17.5, paddingHorizontal: 14, paddingVertical: 12 },
  inactiveModelCard: { borderWidth: 1, borderRadius: 19 },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modelIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modelMeta: { flex: 1, minWidth: 0 },
  modelNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  modelName: { fontSize: 14.5, fontWeight: '700', flexShrink: 1 },
  badgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: { fontSize: 9.5, fontWeight: '800' },
  modelTagline: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  keysStack: { gap: 10 },
  apiCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  apiCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  apiStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  apiCardTitle: { fontSize: 13.5, fontWeight: '700' },
  getKeyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  getKeyText: {
    fontSize: 12,
    fontWeight: '700',
  },
  keyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  keyInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: 'monospace',
  },
  keyActionIcon: { padding: 4 },
  keyBtnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  keyHelperBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7.5,
    borderRadius: 10,
  },
  keyHelperText: { fontSize: 12, fontWeight: '600' },
  savedHint: {
    fontSize: 11.5,
    fontWeight: '500',
    marginLeft: 'auto',
  },

  backupCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  backupHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  backupTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  backupSub: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 3,
  },
  statsPill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    minWidth: 54,
  },
  statsText: {
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statsLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  backupMeta: {
    fontSize: 12,
    fontWeight: '500',
  },
  backupActions: {
    flexDirection: 'row',
    gap: 10,
  },
  backupBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12.5,
    borderRadius: 14,
    borderWidth: 1,
  },
  backupBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  noticeBox: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  noticeText: {
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },

  privacyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
  },
  privacyText: { flex: 1, fontSize: 12.5, lineHeight: 18.5 },
});
