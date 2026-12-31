import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  Camera,
  FileCode2,
  FileText,
  Image as ImageIcon,
  Mic,
  Video,
  X,
} from 'lucide-react-native';
import { ModelCapabilities } from '@/src/config/models';
import { useTheme } from '@/src/theme/useTheme';

export type PickerAction = 'camera' | 'image' | 'video' | 'document' | 'audio';

interface AttachmentSheetProps {
  visible: boolean;
  modelName: string;
  capabilities: ModelCapabilities;
  onSelect: (action: PickerAction) => void;
  onClose: () => void;
}

interface ActionItem {
  id: PickerAction;
  label: string;
  subtitle: string;
  icon: typeof Camera;
}

export function AttachmentSheet({
  visible,
  modelName,
  capabilities,
  onSelect,
  onClose,
}: AttachmentSheetProps) {
  const c = useTheme();

  const items: ActionItem[] = [];

  if (capabilities.image) {
    items.push(
      {
        id: 'camera',
        label: 'Camera',
        subtitle: 'Take a photo',
        icon: Camera,
      },
      {
        id: 'image',
        label: 'Photo',
        subtitle: 'Choose from library',
        icon: ImageIcon,
      }
    );
  }

  if (capabilities.video) {
    items.push({
      id: 'video',
      label: 'Video',
      subtitle: 'Short clip (up to 20 MB)',
      icon: Video,
    });
  }

  if (capabilities.document || capabilities.textFile) {
    items.push({
      id: 'document',
      label: capabilities.document ? 'Document' : 'Text / Code file',
      subtitle: capabilities.document
        ? 'PDF, TXT, MD, CSV, JSON, code'
        : 'TXT, MD, CSV, JSON, source code',
      icon: capabilities.document ? FileText : FileCode2,
    });
  }

  if (capabilities.audio) {
    items.push({
      id: 'audio',
      label: 'Audio',
      subtitle: 'MP3, WAV, M4A, OGG (up to 15 MB)',
      icon: Mic,
    });
  }

  const handlePress = (action: PickerAction) => {
    Haptics.selectionAsync().catch(() => {});
    onClose();
    setTimeout(() => onSelect(action), 120);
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
              entering={FadeInDown.duration(220).springify().damping(22)}
              style={[
                styles.sheet,
                { backgroundColor: c.bgElevated, borderColor: c.border },
              ]}
            >
              <View style={[styles.handle, { backgroundColor: c.borderStrong }]} />

              <View style={styles.header}>
                <View>
                  <Text style={[styles.title, { color: c.text }]}>Add attachment</Text>
                  <Text style={[styles.subtitle, { color: c.textMuted }]}>
                    Supported by {modelName}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeBtn, { backgroundColor: c.surfaceLight }]}
                  hitSlop={6}
                >
                  <X size={15} color={c.textSecondary} />
                </TouchableOpacity>
              </View>

              <View
                style={[
                  styles.listCard,
                  { backgroundColor: c.surface, borderColor: c.border },
                ]}
              >
                {items.map((item, idx) => {
                  const Icon = item.icon;
                  const isLast = idx === items.length - 1;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      onPress={() => handlePress(item.id)}
                      activeOpacity={0.72}
                      style={[
                        styles.row,
                        !isLast && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: c.border,
                        },
                      ]}
                    >
                      <View
                        style={[styles.iconBox, { backgroundColor: c.surfaceLight }]}
                      >
                        <Icon size={17} color={c.text} />
                      </View>
                      <View style={styles.rowMeta}>
                        <Text style={[styles.rowLabel, { color: c.text }]}>
                          {item.label}
                        </Text>
                        <Text style={[styles.rowSub, { color: c.textMuted }]}>
                          {item.subtitle}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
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
    paddingBottom: 22,
  },
  sheet: {
    borderRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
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
    paddingHorizontal: 4,
    marginBottom: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 13,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMeta: {
    flex: 1,
    gap: 1,
  },
  rowLabel: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
  },
});
