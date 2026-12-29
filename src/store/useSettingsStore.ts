import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { DEFAULT_MODEL_ID, isValidModelId } from '@/src/config/models';
import { sqliteStorage } from './sqliteStorage';

export type ThemeMode = 'light' | 'dark';

interface SettingsState {
  theme: ThemeMode;
  model: string;
  geminiApiKey: string;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setModel: (model: string) => void;
  setGeminiApiKey: (key: string) => void;
}

const DEFAULT_STATE = {
  theme: 'dark' as ThemeMode,
  model: DEFAULT_MODEL_ID,
  geminiApiKey: '',
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_STATE,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setModel: (model) =>
        set({ model: isValidModelId(model) ? model : DEFAULT_MODEL_ID }),
      setGeminiApiKey: (key) => set({ geminiApiKey: key }),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => sqliteStorage),
      merge: (persistedState: unknown, currentState: SettingsState) => {
        if (!persistedState || typeof persistedState !== 'object') {
          return { ...currentState, ...DEFAULT_STATE };
        }
        const saved = persistedState as Partial<SettingsState>;
        const nextModel = isValidModelId(saved.model)
          ? saved.model
          : DEFAULT_MODEL_ID;
        return {
          ...currentState,
          theme: saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : DEFAULT_STATE.theme,
          model: nextModel,
          geminiApiKey: typeof saved.geminiApiKey === 'string' ? saved.geminiApiKey : '',
        };
      },
    }
  )
);
