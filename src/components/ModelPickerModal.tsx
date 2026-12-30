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
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Check, Cpu, Eye, Sparkles, X, Zap } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { AIModel, getModelsByProvider, PROVIDER_META } from '@/src/config/models';
import { getApiKeyForProvider, useSettingsStore } from '@/src/store/useSettingsStore';
import { useTheme } from '@/src/theme/useTheme';
import { GeminiSpark } from './GeminiSpark';

interface ModelPickerModalProps {
  visible: boolean;
  selectedModel: string;
  onSelect: (modelId: string) => void;
  onClose: () => void;
}

function getModelGradient(item: AIModel): [string, string] {
  if (item.accentType === 'helium') return ['#00D4FF', '#B84DFF'];
  if (item.accentType === 'hydrogen') return ['#34D399', '#5B7CFA'];
  if (item.accentType === 'tokenharbor') return ['#38BDF8', '#5B7CFA'];
  return ['#76B900', '#00D4FF'];
}

function ModelIcon({ item }: { item: AIModel }) {
  if (item.accentType === 'helium') return <Sparkles size={16} color="#FFFFFF" />;
  if (item.id.includes('vl')) return <Eye size={16} color="#FFFFFF" />;
  if (item.accentType === 'nvidia') return <Cpu size={16} color="#FFFFFF" />;
  return <Zap size={16} color="#FFFFFF" />;
}

export function ModelPickerModal({
  visible,
  selectedModel,
  onSelect,
  onClose,
}: ModelPickerModalProps) {
  const c = useTheme();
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
              entering={FadeInDown.duration(260).springify().damping(20)}
              style={[
                styles.sheet,
                {
                  backgroundColor: c.bgElevated,
                  borderColor: c.borderStrong,
                },
              ]}
            >
              <View style={[styles.handle, { backgroundColor: c.borderStrong }]} />

              <View style={styles.header}>
                <View style={styles.headerLeft}>
                  <GeminiSpark size={19} idSuffix="picker" />
                  <Text style={[styles.title, { color: c.text }]}>Switch model</Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeBtn, { backgroundColor: c.surfaceLight }]}
                  activeOpacity={0.7}
                >
                  <X size={16} color={c.textSecondary} />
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
                        <Text style={[styles.groupTitle, { color: c.textSecondary }]}>
                          {provider.label}
                        </Text>
                        <View style={styles.keyStatusPill}>
                          <View
                            style={[
                              styles.statusDot,
                              { backgroundColor: hasKey ? c.success : '#F59E0B' },
                            ]}
                          />
                          <Text style={[styles.keyStatusText, { color: c.textMuted }]}>
                            {hasKey ? 'Key ready' : 'Needs key'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.groupList}>
                        {models.map((item) => {
                          const isActive = item.id === selectedModel;
                          const gradColors = getModelGradient(item);
                          const inner = (
                            <View style={styles.cardRow}>
                              <LinearGradient
                                colors={gradColors}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.iconBadge}
                              >
                                <ModelIcon item={item} />
                              </LinearGradient>

                              <View style={styles.modelMetaWrap}>
                                <View style={styles.nameRow}>
                                  <Text
                                    style={[styles.modelName, { color: c.text }]}
                                    numberOfLines={1}
                                  >
                                    {item.name}
                                  </Text>
                                  <View
                                    style={[
                                      styles.chip,
                                      {
                                        backgroundColor:
                                          PROVIDER_META[item.provider].badgeColor + '22',
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.chipText,
                                        { color: PROVIDER_META[item.provider].badgeColor },
                                      ]}
                                    >
                                      {item.badge}
                                    </Text>
                                  </View>
                                </View>
                                <Text
                                  style={[styles.modelTagline, { color: c.textSecondary }]}
                                  numberOfLines={1}
                                >
                                  {item.tagline}
                                </Text>
                              </View>

                              <View
                                style={[
                                  styles.checkCircle,
                                  isActive
                                    ? {
                                        backgroundColor: c.primary,
                                        borderColor: c.primary,
                                      }
                                    : { borderColor: c.borderStrong },
                                ]}
                              >
                                {isActive && (
                                  <Check size={13} color="#FFFFFF" strokeWidth={3} />
                                )}
                              </View>
                            </View>
                          );

                          return (
                            <TouchableOpacity
                              key={item.id}
                              onPress={() => handleSelect(item)}
                              activeOpacity={0.82}
                            >
                              {isActive ? (
                                <LinearGradient
                                  colors={gradColors}
                                  start={{ x: 0, y: 0 }}
                                  end={{ x: 1, y: 1 }}
                                  style={styles.activeBorder}
                                >
                                  <View
                                    style={[
                                      styles.modelCard,
                                      { backgroundColor: c.surface },
                                    ]}
                                  >
                                    {inner}
                                  </View>
                                </LinearGradient>
                              ) : (
                                <View
                                  style={[
                                    styles.modelCard,
                                    styles.inactiveCard,
                                    {
                                      backgroundColor: c.surface,
                                      borderColor: c.border,
                                    },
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
                  );
                })}
              </ScrollView>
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
    padding: 14,
    paddingBottom: 22,
  },
  sheet: {
    borderRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
    maxHeight: '82%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 28,
    elevation: 16,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  title: {
    fontSize: 18.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    gap: 16,
    paddingBottom: 8,
  },
  group: {
    gap: 8,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  groupTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  keyStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  keyStatusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  groupList: {
    gap: 8,
  },
  activeBorder: {
    borderRadius: 18,
    padding: 1.5,
  },
  modelCard: {
    borderRadius: 16.5,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  inactiveCard: {
    borderWidth: 1,
    borderRadius: 18,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modelMetaWrap: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  modelName: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  chip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  modelTagline: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
