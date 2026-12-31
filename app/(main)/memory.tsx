import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useHeaderHeight } from '@react-navigation/elements';
import { Brain, Check, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import { MemoryCategory, useMemoryStore } from '@/src/store/useMemoryStore';
import { useTheme } from '@/src/theme/useTheme';
import { GeminiBackdrop } from '@/src/components/GeminiBackdrop';
import { TopBarFade } from '@/src/components/TopBarFade';

const CATEGORIES: { id: MemoryCategory; label: string }[] = [
  { id: 'fact', label: 'Fact' },
  { id: 'preference', label: 'Preference' },
  { id: 'project', label: 'Project' },
  { id: 'style', label: 'Style' },
];

function categoryLabel(cat: MemoryCategory): string {
  return CATEGORIES.find((x) => x.id === cat)?.label ?? 'Fact';
}

export default function MemoryScreen() {
  const {
    memories,
    memoryEnabled,
    autoLearnEnabled,
    addMemory,
    updateMemory,
    deleteMemory,
    clearMemories,
    setMemoryEnabled,
    setAutoLearnEnabled,
  } = useMemoryStore();
  const c = useTheme();
  const headerHeight = useHeaderHeight();

  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState<MemoryCategory>('fact');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  const handleAdd = () => {
    const trimmed = newText.trim();
    if (!trimmed) return;
    const added = addMemory(trimmed, newCategory, 'manual');
    if (added) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setNewText('');
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      Alert.alert('Already saved', 'A very similar memory is already stored.');
    }
  };

  const handleStartEdit = (id: string, content: string) => {
    setEditingId(id);
    setEditText(content);
  };

  const handleSaveEdit = () => {
    if (editingId && editText.trim()) {
      updateMemory(editingId, editText.trim());
      Haptics.selectionAsync().catch(() => {});
    }
    setEditingId(null);
    setEditText('');
  };

  const handleClearAll = () => {
    Alert.alert(
      'Clear all memories?',
      'Aven will forget all saved facts, preferences, and project notes.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear all',
          style: 'destructive',
          onPress: () => {
            clearMemories();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <GeminiBackdrop intensity="subtle" />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: headerHeight + 14 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Controls */}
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
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>Use memory</Text>
              <Text style={[styles.rowSub, { color: c.textMuted }]}>
                Shared across every chat and model
              </Text>
            </View>
            <Switch
              value={memoryEnabled}
              onValueChange={(next) => {
                Haptics.selectionAsync().catch(() => {});
                setMemoryEnabled(next);
              }}
              trackColor={{ false: c.surfaceLight, true: c.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>Auto-save</Text>
              <Text style={[styles.rowSub, { color: c.textMuted }]}>
                Learn durable facts &amp; preferences automatically
              </Text>
            </View>
            <Switch
              value={autoLearnEnabled}
              disabled={!memoryEnabled}
              onValueChange={(next) => {
                Haptics.selectionAsync().catch(() => {});
                setAutoLearnEnabled(next);
              }}
              trackColor={{ false: c.surfaceLight, true: c.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Add Memory */}
        <Text style={[styles.sectionLabel, { color: c.textMuted }]}>Add memory</Text>
        <View
          style={[
            styles.groupCard,
            styles.padCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <View style={styles.inputRow}>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: c.inputBg,
                  color: c.text,
                  borderColor: c.border,
                },
              ]}
              placeholder="e.g., Prefers TypeScript and concise answers"
              placeholderTextColor={c.textMuted}
              value={newText}
              onChangeText={setNewText}
              onSubmitEditing={handleAdd}
              returnKeyType="done"
              maxLength={200}
            />
            <TouchableOpacity
              onPress={handleAdd}
              disabled={!newText.trim()}
              activeOpacity={0.8}
              style={[
                styles.addBtn,
                {
                  backgroundColor: newText.trim() ? c.primary : c.surfaceLight,
                },
              ]}
            >
              <Plus
                size={18}
                color={newText.trim() ? '#FFFFFF' : c.textMuted}
                strokeWidth={2.4}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.catBar}>
            {CATEGORIES.map((cat) => {
              const active = newCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setNewCategory(cat.id);
                  }}
                  activeOpacity={0.78}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: active ? c.primaryGlow : c.surfaceLight,
                      borderColor: active ? c.primary + '55' : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      { color: active ? c.primary : c.textMuted },
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Saved Memories */}
        <View style={styles.listHeader}>
          <Text style={[styles.sectionLabel, { color: c.textMuted, marginTop: 0, marginBottom: 0 }]}>
            Saved ({memories.length})
          </Text>
          {memories.length > 0 && (
            <TouchableOpacity onPress={handleClearAll} activeOpacity={0.7}>
              <Text style={[styles.clearText, { color: c.danger }]}>Clear all</Text>
            </TouchableOpacity>
          )}
        </View>

        {memories.length === 0 ? (
          <View
            style={[
              styles.groupCard,
              styles.emptyCard,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <Brain size={24} color={c.textMuted} strokeWidth={1.6} />
            <Text style={[styles.emptyTitle, { color: c.textSecondary }]}>
              No memories yet
            </Text>
            <Text style={[styles.emptySub, { color: c.textMuted }]}>
              Add one above or just chat — Aven picks up lasting preferences automatically.
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.groupCard,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            {memories.map((item, idx) => {
              const isLast = idx === memories.length - 1;
              const isEditing = editingId === item.id;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.memoryRow,
                    !isLast && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: c.border,
                    },
                  ]}
                >
                  {isEditing ? (
                    <View style={styles.editWrap}>
                      <TextInput
                        style={[
                          styles.editInput,
                          {
                            backgroundColor: c.inputBg,
                            color: c.text,
                            borderColor: c.primary,
                          },
                        ]}
                        value={editText}
                        onChangeText={setEditText}
                        onSubmitEditing={handleSaveEdit}
                        autoFocus
                        multiline
                        maxLength={220}
                      />
                      <TouchableOpacity
                        onPress={handleSaveEdit}
                        style={[styles.miniBtn, { backgroundColor: c.primaryGlow }]}
                      >
                        <Check size={15} color={c.primary} strokeWidth={2.5} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setEditingId(null)}
                        style={[styles.miniBtn, { backgroundColor: c.surfaceLight }]}
                      >
                        <X size={15} color={c.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <>
                      <View style={styles.memoryMeta}>
                        <Text style={[styles.memoryContent, { color: c.text }]}>
                          {item.content}
                        </Text>
                        <Text style={[styles.memoryTag, { color: c.textMuted }]}>
                          {categoryLabel(item.category)} · {item.source === 'auto' ? 'Auto' : 'Manual'}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleStartEdit(item.id, item.content)}
                        hitSlop={8}
                        style={styles.actionIcon}
                      >
                        <Pencil size={14} color={c.textMuted} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          deleteMemory(item.id);
                        }}
                        hitSlop={8}
                        style={styles.actionIcon}
                      >
                        <Trash2 size={14} color={c.textMuted} />
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <TopBarFade />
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
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 8,
    paddingRight: 8,
  },
  clearText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  groupCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  padCard: {
    padding: 14,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 13.5,
    gap: 12,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 1,
  },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catBar: {
    flexDirection: 'row',
    gap: 7,
  },
  catChip: {
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 11.5,
    fontWeight: '600',
  },

  emptyCard: {
    padding: 26,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },

  memoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 13,
    gap: 10,
  },
  memoryMeta: {
    flex: 1,
    gap: 3,
  },
  memoryContent: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  memoryTag: {
    fontSize: 11,
    fontWeight: '500',
  },
  actionIcon: {
    padding: 5,
  },
  editWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editInput: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 14,
  },
  miniBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
