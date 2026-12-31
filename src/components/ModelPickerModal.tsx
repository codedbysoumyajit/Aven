import React, { useMemo } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Check, ChevronRight, Cpu, Eye, KeyRound, Sparkles, X, Zap } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { AIModel, getModelsByProvider } from '@/src/config/models';
import { getApiKeyForProvider, useSettingsStore } from '@/src/store/useSettingsStore';
import { useTheme } from '@/src/theme/useTheme';

interface ModelPickerModalProps {
  visible: boolean;
  selectedModel: string;
  onSelect: (modelId: string) => void;
  onClose: () => void;
}

function ModelGlyph({ item, color }: { item: AIModel; color: string }) {
  if (item.accentType === 'helium') return <Sparkles size={15} color={color} />;
  if (item.id.includes('vl')) return <Eye size={15} color={color} />;
  if (item.accentType === 'nvidia') return <Cpu size={15} color={color} />;
  return <Zap size={15} color={color} />;
}

function shortTag(item: AIModel): string {
  if (item.id.includes('vl')) return 'Vision';
  if (item.contextWindow === '1M') return '1M';
  if (item.provider !== 'gemini') return 'Free';
  return 'Fast';
}

export function ModelPickerModal({
  visible,
  selectedModel,
  onSelect,
  onClose,
}: ModelPickerModalProps) {
  const c = useTheme();
  const router = useRouter();
  const geminiApiKey = useSettingsStore((s) => s.geminiApiKey);
  const tokenHarborApiKey = useSettingsStore((s) => s.tokenHarborApiKey);
  const nvidiaApiKey = useSettingsStore((s) => s.nvidiaApiKey);

  const groups = useMemo(() => getModelsByProvider(), []);
  const keys = { geminiApiKey, tokenHarborApiKey, nvidiaApiKey };

  const handleSelect = (model: AIModel) => {
    Haptics.selectionAsync().catch(() => {});
    onSelect(model.id);
    onClose();
  };

  const handleOpenSettings = () => {
    onClose();
    router.push('/(main)/settings');
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.backdrop, { backgroundColor: c.overlay }]}>
          <TouchableWithoutFeedback>
            <Animated.View
              entering={FadeInDown.duration(240).springify().damping(22)}
              style={[
                styles.sheet,
                {
                  backgroundColor: c.bgElevated,
                  borderColor: c.border,
                },
              ]}
            >
              <View style={[styles.handle, { backgroundColor: c.borderStrong }]} />

              <View style={styles.header}>
                <Text style={[styles.title, { color: c.text }]}>Select model</Text>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeBtn, { backgroundColor: c.surfaceLight }]}
                  activeOpacity={0.7}
                  hitSlop={6}
                >
                  <X size={15} color={c.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
              >
                {groups.map(({ provider, models }) => {
                  const hasKey = getApiKeyForProvider(keys, provider.id).trim().length > 0;
                  return (
                    <View key={provider.id} style={styles.group}>
                      <View style={styles.groupHeader}>
                        <Text style={[styles.groupTitle, { color: c.textMuted }]}>
                          {provider.label}
                        </Text>
                        {!hasKey ? (
                          <TouchableOpacity onPress={handleOpenSettings} activeOpacity={0.7}>
                            <Text style={[styles.addKeyLink, { color: c.accent }]}>
                              Add key
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <View style={styles.readyWrap}>
                            <View style={[styles.readyDot, { backgroundColor: c.success }]} />
                            <Text style={[styles.readyText, { color: c.textMuted }]}>
                              Connected
                            </Text>
                          </View>
                        )}
                      </View>

                      <View
                        style={[
                          styles.groupCard,
                          { backgroundColor: c.surface, borderColor: c.border },
                        ]}
                      >
                        {models.map((item, idx) => {
                          const isActive = item.id === selectedModel;
                          const isLast = idx === models.length - 1;
                          return (
                            <TouchableOpacity
                              key={item.id}
                              onPress={() => handleSelect(item)}
                              activeOpacity={0.7}
                              style={[
                                styles.row,
                                isActive && { backgroundColor: c.primaryGlow },
                                !isLast && {
                                  borderBottomWidth: StyleSheet.hairlineWidth,
                                  borderBottomColor: c.border,
                                },
                              ]}
                            >
                              <View
                                style={[
                                  styles.iconCircle,
                                  {
                                    backgroundColor: isActive
                                      ? c.primary + '24'
                                      : c.surfaceLight,
                                  },
                                ]}
                              >
                                <ModelGlyph
                                  item={item}
                                  color={isActive ? c.primary : c.textSecondary}
                                />
                              </View>

                              <View style={styles.rowMeta}>
                                <View style={styles.nameRow}>
                                  <Text
                                    style={[
                                      styles.modelName,
                                      {
                                        color: c.text,
                                        fontWeight: isActive ? '700' : '600',
                                      },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {item.name}
                                  </Text>
                                  <View
                                    style={[
                                      styles.tag,
                                      { backgroundColor: c.surfaceLight },
                                    ]}
                                  >
                                    <Text
                                      style={[styles.tagText, { color: c.textMuted }]}
                                    >
                                      {shortTag(item)}
                                    </Text>
                                  </View>
                                </View>
                                <Text
                                  style={[styles.tagline, { color: c.textSecondary }]}
                                  numberOfLines={1}
                                >
                                  {item.tagline}
                                </Text>
                              </View>

                              {isActive && (
                                <Check size={17} color={c.primary} strokeWidth={2.6} />
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>

              <TouchableOpacity
                onPress={handleOpenSettings}
                activeOpacity={0.75}
                style={[styles.footerBtn, { borderTopColor: c.border }]}
              >
                <KeyRound size={14} color={c.textSecondary} />
                <Text style={[styles.footerText, { color: c.textSecondary }]}>
                  Manage API keys
                </Text>
                <ChevronRight size={14} color={c.textMuted} />
              </TouchableOpacity>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 12,
    paddingBottom: 20,
  },
  sheet: {
    borderRadius: 26,
    borderWidth: 1,
    paddingTop: 10,
    maxHeight: '80%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.35,
    shadowRadius: 28,
    elevation: 18,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  title: {
    fontSize: 17.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 16,
  },
  group: {
    gap: 7,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  groupTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  addKeyLink: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  readyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  readyDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  readyText: {
    fontSize: 11,
    fontWeight: '500',
  },
  groupCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12.5,
    gap: 12,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  modelName: {
    fontSize: 14.5,
    flexShrink: 1,
  },
  tag: {
    paddingHorizontal: 6.5,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  tagline: {
    fontSize: 12,
  },
  footerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
