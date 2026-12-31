import React, { useMemo, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  ScrollView,
} from 'react-native';
import { Drawer } from 'expo-router/drawer';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  ChevronDown,
  ChevronLeft,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Settings,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react-native';
import { useAuthStore } from '@/src/store/useAuthStore';
import { ChatSession, useChatStore } from '@/src/store/useChatStore';
import { useSettingsStore } from '@/src/store/useSettingsStore';
import { useTheme } from '@/src/theme/useTheme';
import { getModelById } from '@/src/config/models';
import { AvenAvatar } from '@/src/components/AvenAvatar';
import { GeminiSpark } from '@/src/components/GeminiSpark';
import { ModelPickerModal } from '@/src/components/ModelPickerModal';

function groupSessionsByDate(sessions: ChatSession[]) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOfWeek = startOfToday - 7 * 86_400_000;

  const groups: { label: string; items: ChatSession[] }[] = [
    { label: 'Today', items: [] },
    { label: 'Yesterday', items: [] },
    { label: 'Last 7 days', items: [] },
    { label: 'Earlier', items: [] },
  ];

  const sorted = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);

  for (const s of sorted) {
    if (s.updatedAt >= startOfToday) groups[0].items.push(s);
    else if (s.updatedAt >= startOfYesterday) groups[1].items.push(s);
    else if (s.updatedAt >= startOfWeek) groups[2].items.push(s);
    else groups[3].items.push(s);
  }

  return groups.filter((g) => g.items.length > 0);
}

function CustomDrawerContent(props: any) {
  const resetProfile = useAuthStore((s) => s.resetProfile);
  const user = useAuthStore((s) => s.user);
  const { sessions, activeSessionId, createSession, setActiveSession, deleteSession } =
    useChatStore();
  const router = useRouter();
  const c = useTheme();

  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const filteredSessions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => s.title.toLowerCase().includes(q));
  }, [sessions, query]);

  const grouped = useMemo(() => groupSessionsByDate(filteredSessions), [filteredSessions]);

  const initials = useMemo(() => {
    const name = user?.name?.trim() || 'Guest';
    const parts = name.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }, [user?.name]);

  const handleNewChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    createSession();
    router.push('/(main)');
    props.navigation.closeDrawer();
  };

  const handleSelectChat = (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setActiveSession(id);
    router.push('/(main)');
    props.navigation.closeDrawer();
  };

  const handleResetProfile = async () => {
    await resetProfile();
    router.replace('/(auth)/onboarding');
  };

  const confirmDelete = () => {
    if (deleteTarget) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      deleteSession(deleteTarget.id);
    }
    setDeleteTarget(null);
  };

  return (
    <View style={[styles.drawerContainer, { backgroundColor: c.drawerBg }]}>
      {/* Brand Header */}
      <View style={styles.drawerHeader}>
        <View style={styles.brandRow}>
          <AvenAvatar size={40} status="online" />
          <Text style={[styles.drawerTitle, { color: c.text }]}>Aven</Text>
        </View>

        {/* New Chat Button */}
        <TouchableOpacity
          onPress={handleNewChat}
          activeOpacity={0.8}
          style={[
            styles.newChatBtn,
            { backgroundColor: c.surfaceLight, borderColor: c.borderStrong },
          ]}
        >
          <SquarePen size={16} color={c.text} strokeWidth={2} />
          <Text style={[styles.newChatText, { color: c.text }]}>New chat</Text>
        </TouchableOpacity>

        {/* Search */}
        <View
          style={[
            styles.searchWrap,
            { backgroundColor: c.surfaceLight, borderColor: c.border },
          ]}
        >
          <Search size={15} color={c.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: c.text }]}
            placeholder="Search chats…"
            placeholderTextColor={c.textMuted}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
              <X size={14} color={c.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Conversations */}
      <ScrollView
        style={styles.chatList}
        contentContainerStyle={styles.chatListContent}
        showsVerticalScrollIndicator={false}
      >
        {grouped.map((group) => (
          <View key={group.label} style={styles.groupWrap}>
            <Text style={[styles.groupLabel, { color: c.textMuted }]}>{group.label}</Text>
            {group.items.map((session) => {
              const isActive = session.id === activeSessionId;
              return (
                <TouchableOpacity
                  key={session.id}
                  style={[
                    styles.chatItem,
                    {
                      backgroundColor: isActive ? c.primaryGlow : 'transparent',
                      borderColor: isActive ? c.primary + '38' : 'transparent',
                    },
                  ]}
                  onPress={() => handleSelectChat(session.id)}
                  onLongPress={() => setDeleteTarget({ id: session.id, title: session.title })}
                  delayLongPress={380}
                  activeOpacity={0.72}
                >
                  {isActive && (
                    <LinearGradient
                      colors={c.gradient}
                      style={styles.activeIndicator}
                    />
                  )}
                  <MessageSquare
                    size={15}
                    color={isActive ? c.primary : c.textMuted}
                    strokeWidth={isActive ? 2.2 : 1.8}
                  />
                  <Text
                    style={[
                      styles.chatItemText,
                      {
                        color: isActive ? c.text : c.textSecondary,
                        fontWeight: isActive ? '600' : '500',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {session.title}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setDeleteTarget({ id: session.id, title: session.title })}
                    hitSlop={8}
                    style={styles.deleteIconBtn}
                  >
                    <Trash2 size={14} color={c.textMuted} />
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}

        {filteredSessions.length === 0 && (
          <View style={styles.emptyWrap}>
            <MessageSquare size={28} color={c.textMuted} strokeWidth={1.5} />
            <Text style={[styles.emptyTitle, { color: c.textSecondary }]}>
              {query ? 'No matching chats' : 'No conversations yet'}
            </Text>
            <Text style={[styles.emptySub, { color: c.textMuted }]}>
              {query ? 'Try a different search term' : 'Tap New chat to begin'}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Footer */}
      <View style={[styles.drawerFooter, { borderTopColor: c.border }]}>
        <TouchableOpacity
          style={[styles.footerAction, { backgroundColor: c.surfaceLight }]}
          onPress={() => {
            router.push('/(main)/settings');
            props.navigation.closeDrawer();
          }}
          activeOpacity={0.75}
        >
          <Settings size={17} color={c.textSecondary} />
          <Text style={[styles.footerActionText, { color: c.text }]}>Settings</Text>
        </TouchableOpacity>

        <View style={styles.profileRow}>
          <LinearGradient
            colors={c.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.profileAvatar}
          >
            <Text style={styles.profileInitials}>{initials}</Text>
          </LinearGradient>
          <View style={styles.profileMeta}>
            <Text style={[styles.profileName, { color: c.text }]} numberOfLines={1}>
              {user?.name ?? 'Guest'}
            </Text>
            <Text style={[styles.profileSub, { color: c.textMuted }]} numberOfLines={1}>
              {user?.isGuest ? 'Guest mode · Local only' : 'Local profile'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleResetProfile}
            style={[styles.logoutBtn, { backgroundColor: c.dangerGlow }]}
            activeOpacity={0.75}
          >
            <LogOut size={16} color={c.danger} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={deleteTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteTarget(null)}
        statusBarTranslucent
      >
        <TouchableWithoutFeedback onPress={() => setDeleteTarget(null)}>
          <View style={[styles.modalOverlay, { backgroundColor: c.overlay }]}>
            <TouchableWithoutFeedback>
              <View
                style={[
                  styles.modalContent,
                  { backgroundColor: c.bgElevated, borderColor: c.borderStrong },
                ]}
              >
                <View style={[styles.modalIconContainer, { backgroundColor: c.dangerGlow }]}>
                  <Trash2 size={24} color={c.danger} />
                </View>
                <Text style={[styles.modalTitle, { color: c.text }]}>Delete chat?</Text>
                <Text style={[styles.modalMessage, { color: c.textSecondary }]}>
                  <Text style={{ fontWeight: '700', color: c.text }}>
                    &ldquo;{deleteTarget?.title}&rdquo;
                  </Text>{' '}
                  will be permanently removed from this device.
                </Text>
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={[styles.modalBtn, { borderColor: c.borderStrong, borderWidth: 1 }]}
                    onPress={() => setDeleteTarget(null)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.modalBtnText, { color: c.textSecondary }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalBtn, { backgroundColor: c.danger }]}
                    onPress={confirmDelete}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

export default function MainLayout() {
  const c = useTheme();
  const router = useRouter();
  const model = useSettingsStore((s) => s.model);
  const setModel = useSettingsStore((s) => s.setModel);
  const createSession = useChatStore((s) => s.createSession);
  const [pickerOpen, setPickerOpen] = useState(false);

  const activeModel = getModelById(model);

  return (
    <>
      <Drawer
        drawerContent={(props) => <CustomDrawerContent {...props} />}
        screenOptions={({ navigation }) => ({
          headerTransparent: true,
          headerStyle: {
            backgroundColor: 'transparent',
            elevation: 0,
            shadowOpacity: 0,
          },
          headerBackgroundContainerStyle: {
            backgroundColor: 'transparent',
          },
          headerShadowVisible: false,
          headerTintColor: c.text,
          headerTitleStyle: { fontWeight: '700', fontSize: 16.5 },
          drawerStyle: { backgroundColor: c.drawerBg, width: 304 },
          sceneStyle: { backgroundColor: c.bg },
          headerLeft: () => (
            <TouchableOpacity
              onPress={() => navigation.toggleDrawer()}
              style={[
                styles.headerIconBtn,
                {
                  marginLeft: 14,
                  backgroundColor: c.headerGlass,
                  borderColor: c.headerBorder,
                },
              ]}
              activeOpacity={0.75}
            >
              <Menu size={18} color={c.text} />
            </TouchableOpacity>
          ),
        })}
      >
        <Drawer.Screen
          name="index"
          options={{
            headerTitleAlign: 'center',
            headerTitle: () => (
              <TouchableOpacity
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setPickerOpen(true);
                }}
                style={[
                  styles.modelPill,
                  {
                    backgroundColor: c.headerGlass,
                    borderColor: c.headerBorder,
                  },
                ]}
                activeOpacity={0.78}
              >
                <GeminiSpark
                  size={15}
                  variant={activeModel?.accentType ?? 'default'}
                  idSuffix="header"
                />
                <Text style={[styles.modelPillText, { color: c.text }]} numberOfLines={1}>
                  {activeModel?.name ?? model}
                </Text>
                <ChevronDown size={14} color={c.textSecondary} />
              </TouchableOpacity>
            ),
            headerRight: () => (
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  createSession();
                  router.push('/(main)');
                }}
                style={[
                  styles.headerIconBtn,
                  {
                    marginRight: 14,
                    backgroundColor: c.headerGlass,
                    borderColor: c.headerBorder,
                  },
                ]}
                activeOpacity={0.75}
              >
                <SquarePen size={17} color={c.text} />
              </TouchableOpacity>
            ),
          }}
        />
        <Drawer.Screen
          name="settings"
          options={{
            headerTitleAlign: 'center',
            headerTitle: () => (
              <View
                style={[
                  styles.titlePill,
                  {
                    backgroundColor: c.headerGlass,
                    borderColor: c.headerBorder,
                  },
                ]}
              >
                <Text style={[styles.titlePillText, { color: c.text }]}>Settings</Text>
              </View>
            ),
          }}
        />
        <Drawer.Screen
          name="memory"
          options={{
            drawerItemStyle: { display: 'none' },
            headerTitleAlign: 'center',
            headerLeft: () => (
              <TouchableOpacity
                onPress={() => router.push('/(main)/settings')}
                style={[
                  styles.headerIconBtn,
                  {
                    marginLeft: 14,
                    backgroundColor: c.headerGlass,
                    borderColor: c.headerBorder,
                  },
                ]}
                activeOpacity={0.75}
              >
                <ChevronLeft size={20} color={c.text} />
              </TouchableOpacity>
            ),
            headerTitle: () => (
              <View
                style={[
                  styles.titlePill,
                  {
                    backgroundColor: c.headerGlass,
                    borderColor: c.headerBorder,
                  },
                ]}
              >
                <Text style={[styles.titlePillText, { color: c.text }]}>Memory</Text>
              </View>
            ),
          }}
        />
      </Drawer>

      <ModelPickerModal
        visible={pickerOpen}
        selectedModel={model}
        onSelect={setModel}
        onClose={() => setPickerOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 40,
    paddingHorizontal: 15,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 230,
  },
  modelPillText: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  titlePill: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titlePillText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.1,
  },

  drawerContainer: { flex: 1 },
  drawerHeader: {
    paddingTop: 56,
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 4,
  },
  drawerTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  newChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 13,
    borderWidth: 1,
    paddingVertical: 11.5,
  },
  newChatText: { fontWeight: '600', fontSize: 14.5 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },

  chatList: { flex: 1 },
  chatListContent: { paddingHorizontal: 12, paddingBottom: 16 },
  groupWrap: { marginTop: 12 },
  groupLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    paddingHorizontal: 10,
    marginBottom: 6,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    marginBottom: 3,
    borderWidth: 1,
    overflow: 'hidden',
  },
  activeIndicator: {
    position: 'absolute',
    left: 0,
    top: 8,
    bottom: 8,
    width: 3,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
  chatItemText: { flex: 1, fontSize: 14 },
  deleteIconBtn: { opacity: 0.55, padding: 2 },

  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 56,
    gap: 6,
  },
  emptyTitle: { fontSize: 14, fontWeight: '600', marginTop: 6 },
  emptySub: { fontSize: 12.5 },

  drawerFooter: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 22,
    borderTopWidth: 1,
    gap: 10,
  },
  footerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  footerActionText: { fontSize: 14, fontWeight: '600' },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  profileAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitials: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  profileMeta: { flex: 1 },
  profileName: { fontSize: 13.5, fontWeight: '700' },
  profileSub: { fontSize: 11.5, marginTop: 1 },
  logoutBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 26,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 14,
  },
  modalIconContainer: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 19, fontWeight: '700', marginBottom: 8 },
  modalMessage: {
    fontSize: 14.5,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 22,
  },
  modalActions: { flexDirection: 'row', width: '100%', gap: 10 },
  modalBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: { fontSize: 15, fontWeight: '700' },
});
