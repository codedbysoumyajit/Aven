import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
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
import { AI_MODELS } from '@/src/config/models';
import { ChatBackupService } from '@/src/services/ChatBackupService';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useChatStore } from '@/src/store/useChatStore';
import { ThemeMode, useSettingsStore } from '@/src/store/useSettingsStore';
import { useTheme } from '@/src/theme/useTheme';
import { AvenAvatar } from '@/src/components/AvenAvatar';
import { GeminiBackdrop } from '@/src/components/GeminiBackdrop';
import { TopBarFade } from '@/src/components/TopBarFade';

type BackupNotice = { type: 'success' | 'error'; text: string } | null;

export default function SettingsScreen() {
  const { theme, setTheme, model, setModel, geminiApiKey, setGeminiApiKey } =
    useSettingsStore();
  const user = useAuthStore((s) => s.user);
  const updateName = useAuthStore((s) => s.updateName);
  const sessions = useChatStore((s) => s.sessions);
  const importSessions = useChatStore((s) => s.importSessions);
  const c = useTheme();
  const headerHeight = useHeaderHeight();

  const [showKey, setShowKey] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(user?.name ?? '');
  const [backupBusy, setBackupBusy] = useState<'export' | 'import' | null>(null);
  const [backupNotice, setBackupNotice] = useState<BackupNotice>(null);

  const hasKey = geminiApiKey.trim().length > 0;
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

  const handlePasteKey = async () => {
    const text = await Clipboard.getStringAsync();
    if (text.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setGeminiApiKey(text.trim());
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

        {/* Model Selection */}
        <View style={styles.sectionHeader}>
          <Cpu size={15} color={c.accent} />
          <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>AI Model</Text>
        </View>
        <View style={styles.modelsStack}>
          {AI_MODELS.map((m) => {
            const isActive = model === m.id;
            const isHelium = m.accentType === 'helium';
            const gradColors: [string, string] = isHelium
              ? ['#00D4FF', '#B84DFF']
              : ['#34D399', '#5B7CFA'];

            const inner = (
              <View style={styles.modelRow}>
                <LinearGradient
                  colors={gradColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.modelIconBox}
                >
                  {isHelium ? (
                    <Sparkles size={18} color="#FFFFFF" />
                  ) : (
                    <Zap size={18} color="#FFFFFF" />
                  )}
                </LinearGradient>

                <View style={styles.modelMeta}>
                  <View style={styles.modelNameRow}>
                    <Text style={[styles.modelName, { color: c.text }]}>{m.name}</Text>
                    <View
                      style={[
                        styles.badgePill,
                        { backgroundColor: isHelium ? c.violetGlow : c.accentGlow },
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          { color: isHelium ? c.violet : c.accent },
                        ]}
                      >
                        {m.badge}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.modelTagline, { color: c.textSecondary }]}>
                    {m.tagline} · {m.providerLabel}
                  </Text>
                  <Text style={[styles.modelDesc, { color: c.textMuted }]}>
                    {m.description}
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

        {/* API Key */}
        <View style={styles.sectionHeader}>
          <KeyRound size={15} color={c.accent} />
          <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>
            Gemini API Key
          </Text>
        </View>
        <View
          style={[
            styles.apiCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <View style={styles.apiStatusRow}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: hasKey ? c.success : '#F59E0B' },
              ]}
            />
            <Text style={[styles.apiStatusText, { color: c.textSecondary }]}>
              {hasKey ? 'Key saved locally on device' : 'Required to send messages'}
            </Text>
          </View>

          <View
            style={[
              styles.keyInputWrap,
              { backgroundColor: c.inputBg, borderColor: c.borderStrong },
            ]}
          >
            <TextInput
              style={[styles.keyInput, { color: c.text }]}
              placeholder="AIzaSy…"
              placeholderTextColor={c.textMuted}
              value={geminiApiKey}
              onChangeText={setGeminiApiKey}
              secureTextEntry={!showKey}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity
              onPress={() => setShowKey((v) => !v)}
              hitSlop={8}
              style={styles.keyActionIcon}
            >
              {showKey ? (
                <EyeOff size={18} color={c.textSecondary} />
              ) : (
                <Eye size={18} color={c.textSecondary} />
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.keyBtnsRow}>
            <TouchableOpacity
              style={[styles.keyHelperBtn, { backgroundColor: c.surfaceLight }]}
              onPress={handlePasteKey}
              activeOpacity={0.75}
            >
              <ClipboardPaste size={14} color={c.text} />
              <Text style={[styles.keyHelperText, { color: c.text }]}>Paste</Text>
            </TouchableOpacity>

            {hasKey && (
              <TouchableOpacity
                style={[styles.keyHelperBtn, { backgroundColor: c.dangerGlow }]}
                onPress={() => setGeminiApiKey('')}
                activeOpacity={0.75}
              >
                <Trash2 size={14} color={c.danger} />
                <Text style={[styles.keyHelperText, { color: c.danger }]}>Clear</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.keyHelperBtn, { backgroundColor: c.primaryGlow, flex: 1 }]}
              onPress={() => Linking.openURL('https://aistudio.google.com/apikey').catch(() => {})}
              activeOpacity={0.75}
            >
              <ExternalLink size={14} color={c.primary} />
              <Text style={[styles.keyHelperText, { color: c.primary }]}>
                Get key at AI Studio
              </Text>
            </TouchableOpacity>
          </View>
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
                    color:
                      backupNotice.type === 'success' ? c.success : c.danger,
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
            Your API key, profile name, and conversations are stored exclusively in an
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

  modelsStack: { gap: 12 },
  activeModelBorder: { borderRadius: 22, padding: 1.5 },
  modelCard: { borderRadius: 20.5, padding: 15 },
  inactiveModelCard: { borderWidth: 1, borderRadius: 22 },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  modelIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modelMeta: { flex: 1 },
  modelNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modelName: { fontSize: 15.5, fontWeight: '700' },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: { fontSize: 10.5, fontWeight: '700' },
  modelTagline: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  modelDesc: { fontSize: 12, lineHeight: 16.5, marginTop: 4 },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  apiCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  apiStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  apiStatusText: { fontSize: 12.5, fontWeight: '600' },
  keyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  keyInput: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 14.5,
    fontFamily: 'monospace',
  },
  keyActionIcon: { padding: 4 },
  keyBtnsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  keyHelperBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9.5,
    borderRadius: 11,
  },
  keyHelperText: { fontSize: 12.5, fontWeight: '600' },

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
