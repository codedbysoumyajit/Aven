import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { DEFAULT_MODEL_ID, isValidModelId, ModelProvider } from '@/src/config/models';
import { sqliteStorage } from './sqliteStorage';

export type ThemeMode = 'light' | 'dark';

export interface ProviderApiKeys {
  geminiApiKey: string;
  tokenHarborApiKey: string;
  nvidiaApiKey: string;
}

interface SettingsState extends ProviderApiKeys {
  theme: ThemeMode;
  model: string;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setModel: (model: string) => void;
  setGeminiApiKey: (key: string) => void;
  setTokenHarborApiKey: (key: string) => void;
  setNvidiaApiKey: (key: string) => void;
  setProviderApiKey: (provider: ModelProvider, key: string) => void;
}

const DEFAULT_STATE = {
  theme: 'dark' as ThemeMode,
  model: DEFAULT_MODEL_ID,
  geminiApiKey: '',
  tokenHarborApiKey: '',
  nvidiaApiKey: '',
};

export function getApiKeyForProvider(
  keys: ProviderApiKeys,
  provider: ModelProvider
): string {
  switch (provider) {
    case 'gemini':
      return keys.geminiApiKey;
    case 'tokenharbor':
      return keys.tokenHarborApiKey;
    case 'nvidia':
      return keys.nvidiaApiKey;
  }
}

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
      setTokenHarborApiKey: (key) => set({ tokenHarborApiKey: key }),
      setNvidiaApiKey: (key) => set({ nvidiaApiKey: key }),
      setProviderApiKey: (provider, key) => {
        if (provider === 'gemini') set({ geminiApiKey: key });
        else if (provider === 'tokenharbor') set({ tokenHarborApiKey: key });
        else if (provider === 'nvidia') set({ nvidiaApiKey: key });
      },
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
          theme:
            saved.theme === 'light' || saved.theme === 'dark'
              ? saved.theme
              : DEFAULT_STATE.theme,
          model: nextModel,
          geminiApiKey:
            typeof saved.geminiApiKey === 'string' ? saved.geminiApiKey : '',
          tokenHarborApiKey:
            typeof saved.tokenHarborApiKey === 'string'
              ? saved.tokenHarborApiKey
              : '',
          nvidiaApiKey:
            typeof saved.nvidiaApiKey === 'string' ? saved.nvidiaApiKey : '',
        };
      },
    }
  )
);
