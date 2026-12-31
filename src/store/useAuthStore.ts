import { create } from 'zustand';
import { getDB } from '../services/DatabaseService';
import { useChatStore } from './useChatStore';
import { useMemoryStore } from './useMemoryStore';
import { useSettingsStore } from './useSettingsStore';

export interface User {
  id: string;
  name: string;
  isGuest: boolean;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isReady: boolean;
  loadSession: () => Promise<void>;
  startSession: (name: string, isGuest?: boolean) => Promise<void>;
  updateName: (name: string) => Promise<void>;
  resetProfile: () => Promise<void>;
}

const rehydrateUserStores = async () => {
  await useChatStore.persist.rehydrate();
  await useSettingsStore.persist.rehydrate();
  await useMemoryStore.persist.rehydrate();
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isReady: false,

  loadSession: async () => {
    try {
      const db = await getDB();
      const sessionResult = await db.getFirstAsync<{ user_id: string }>(
        'SELECT user_id FROM session LIMIT 1'
      );
      if (sessionResult) {
        const row = await db.getFirstAsync<{ id: string; name: string; isGuest: number }>(
          'SELECT id, name, isGuest FROM users WHERE id = ?',
          [sessionResult.user_id]
        );
        if (row) {
          set({
            user: { id: row.id, name: row.name || 'Guest', isGuest: Boolean(row.isGuest) },
            isAuthenticated: true,
            isReady: true,
          });
          await rehydrateUserStores();
          return;
        }
      }
    } catch (e) {
      console.error('Failed to load session', e);
    }
    set({ user: null, isAuthenticated: false, isReady: true });
    await rehydrateUserStores();
  },

  startSession: async (rawName: string, isGuest = false) => {
    const cleanName = rawName.trim() || 'Guest';
    try {
      const db = await getDB();
      const id = isGuest ? `guest_${Date.now()}` : `user_${Date.now()}`;
      await db.runAsync(
        'INSERT INTO users (id, email, password, name, isGuest) VALUES (?, ?, ?, ?, ?)',
        [id, null, '', cleanName, isGuest ? 1 : 0]
      );
      await db.runAsync('DELETE FROM session');
      await db.runAsync('INSERT INTO session (id, user_id) VALUES (?, ?)', [
        Date.now().toString(),
        id,
      ]);
      set({
        user: { id, name: cleanName, isGuest },
        isAuthenticated: true,
      });
      await rehydrateUserStores();
    } catch (e) {
      console.error('Failed to start session', e);
      // Fallback in-memory profile so user is never blocked
      set({
        user: { id: `local_${Date.now()}`, name: cleanName, isGuest },
        isAuthenticated: true,
      });
    }
  },

  updateName: async (rawName: string) => {
    const cleanName = rawName.trim();
    if (!cleanName) return;
    const current = get().user;
    if (!current) return;
    try {
      const db = await getDB();
      await db.runAsync('UPDATE users SET name = ?, isGuest = 0 WHERE id = ?', [
        cleanName,
        current.id,
      ]);
    } catch (e) {
      console.error('Failed to update name', e);
    }
    set({ user: { ...current, name: cleanName, isGuest: false } });
  },

  resetProfile: async () => {
    try {
      const db = await getDB();
      await db.runAsync('DELETE FROM session');
    } catch (e) {
      console.error('Failed to reset profile', e);
    }
    set({ user: null, isAuthenticated: false });
    await rehydrateUserStores();
  },
}));
