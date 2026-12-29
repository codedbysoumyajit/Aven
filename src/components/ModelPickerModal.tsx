import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Check, Sparkles, X, Zap } from 'lucide-react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { AI_MODELS, AIModel } from '@/src/config/models';
import { useTheme } from '@/src/theme/useTheme';
import { GeminiSpark } from './GeminiSpark';

interface ModelPickerModalProps {
  visible: boolean;
  selectedModel: string;
  onSelect: (modelId: string) => void;
  onClose: () => void;
}

export function ModelPickerModal({
  visible,
  selectedModel,
  onSelect,
  onClose,
}: ModelPickerModalProps) {
  const c = useTheme();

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
              {/* Handle */}
              <View style={[styles.handle, { backgroundColor: c.borderStrong }]} />

              {/* Header */}
              <View style={styles.header}>
                <View style={styles.headerLeft}>
                  <GeminiSpark size={20} idSuffix="picker" />
                  <Text style={[styles.title, { color: c.text }]}>Choose model</Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeBtn, { backgroundColor: c.surfaceLight }]}
                  activeOpacity={0.7}
                >
                  <X size={16} color={c.textSecondary} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.subtitle, { color: c.textSecondary }]}>
                Powered by Google Gemini API
              </Text>

              {/* Models */}
              <View style={styles.list}>
                {AI_MODELS.map((item) => {
                  const isActive = item.id === selectedModel;
                  const isHelium = item.accentType === 'helium';
                  const gradColors: [string, string] = isHelium
                    ? ['#2DD4F7', '#9B6BFF']
                    : ['#34D399', '#4F8EF7'];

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
                          <View style={[styles.modelCard, { backgroundColor: c.surface }]}>
                            <ModelCardContent
                              item={item}
                              isActive
                              isHelium={isHelium}
                              c={c}
                            />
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
                          <ModelCardContent
                            item={item}
                            isActive={false}
                            isHelium={isHelium}
                            c={c}
                          />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Animated.View
                entering={FadeIn.delay(120).duration(250)}
                style={[styles.footerNote, { backgroundColor: c.surfaceLight }]}
              >
                <Sparkles size={13} color={c.accent} />
                <Text style={[styles.footerText, { color: c.textSecondary }]}>
                  More providers will be added here soon.
                </Text>
              </Animated.View>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

function ModelCardContent({
  item,
  isActive,
  isHelium,
  c,
}: {
  item: AIModel;
  isActive: boolean;
  isHelium: boolean;
  c: ReturnType<typeof useTheme>;
}) {
  const iconColors: [string, string] = isHelium
    ? ['#2DD4F7', '#9B6BFF']
    : ['#34D399', '#4F8EF7'];

  return (
    <View style={styles.cardRow}>
      <LinearGradient
        colors={iconColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.iconBadge}
      >
        {isHelium ? (
          <Sparkles size={18} color="#FFFFFF" />
        ) : (
          <Zap size={18} color="#FFFFFF" />
        )}
      </LinearGradient>

      <View style={styles.modelMetaWrap}>
        <View style={styles.nameRow}>
          <Text style={[styles.modelName, { color: c.text }]}>{item.name}</Text>
          <View
            style={[
              styles.chip,
              {
                backgroundColor: isHelium ? c.violetGlow : c.accentGlow,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                { color: isHelium ? c.violet : c.accent },
              ]}
            >
              {item.badge}
            </Text>
          </View>
        </View>
        <Text style={[styles.modelTagline, { color: c.textSecondary }]}>
          {item.tagline}
        </Text>
        <Text style={[styles.modelDesc, { color: c.textMuted }]} numberOfLines={2}>
          {item.description}
        </Text>
      </View>

      <View
        style={[
          styles.checkCircle,
          isActive
            ? { backgroundColor: c.primary, borderColor: c.primary }
            : { borderColor: c.borderStrong, backgroundColor: 'transparent' },
        ]}
      >
        {isActive && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 16,
    paddingBottom: 28,
  },
  sheet: {
    borderRadius: 28,
    borderWidth: 1,
    padding: 20,
    paddingTop: 12,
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
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 19,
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
  subtitle: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 18,
    marginLeft: 30,
  },
  list: {
    gap: 12,
  },
  activeBorder: {
    borderRadius: 20,
    padding: 1.5,
  },
  modelCard: {
    borderRadius: 18.5,
    padding: 15,
  },
  inactiveCard: {
    borderWidth: 1,
    borderRadius: 20,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modelMetaWrap: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modelName: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  modelTagline: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  modelDesc: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
