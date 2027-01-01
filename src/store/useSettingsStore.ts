import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { DEFAULT_MODEL_ID, isValidModelId, ModelProvider } from '@/src/config/models';
import { AvenTone } from '@/src/config/persona';
import {
  DEFAULT_KITTEN_VOICE_ID,
  DEFAULT_VOICE_SPEED,
} from '@/src/services/KittenTTSService';
import type { AccelerationMode } from '@/src/services/TinyASRService';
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
  avenPersonaEnabled: boolean;
  avenTone: AvenTone;
  customInstructions: string;
  voiceSpeechEnabled: boolean;
  kittenVoiceId: number;
  voiceSpeed: number;
  voiceAcceleration: AccelerationMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setModel: (model: string) => void;
  setGeminiApiKey: (key: string) => void;
  setTokenHarborApiKey: (key: string) => void;
  setNvidiaApiKey: (key: string) => void;
  setProviderApiKey: (provider: ModelProvider, key: string) => void;
  setAvenPersonaEnabled: (enabled: boolean) => void;
  setAvenTone: (tone: AvenTone) => void;
  setCustomInstructions: (text: string) => void;
  setVoiceSpeechEnabled: (enabled: boolean) => void;
  setKittenVoiceId: (id: number) => void;
  setVoiceSpeed: (speed: number) => void;
  setVoiceAcceleration: (mode: AccelerationMode) => void;
}

const DEFAULT_STATE = {
  theme: 'dark' as ThemeMode,
  model: DEFAULT_MODEL_ID,
  geminiApiKey: '',
  tokenHarborApiKey: '',
  nvidiaApiKey: '',
  avenPersonaEnabled: true,
  avenTone: 'companion' as AvenTone,
  customInstructions: '',
  voiceSpeechEnabled: true,
  kittenVoiceId: DEFAULT_KITTEN_VOICE_ID,
  voiceSpeed: DEFAULT_VOICE_SPEED,
  voiceAcceleration: 'auto' as AccelerationMode,
};

const VALID_TONES: AvenTone[] = ['companion', 'playful', 'focused', 'concise'];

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
      setAvenPersonaEnabled: (enabled) => set({ avenPersonaEnabled: enabled }),
      setAvenTone: (tone) => set({ avenTone: tone }),
      setCustomInstructions: (text) => set({ customInstructions: text }),
      setVoiceSpeechEnabled: (enabled) => set({ voiceSpeechEnabled: enabled }),
      setKittenVoiceId: (id) => set({ kittenVoiceId: id }),
      setVoiceSpeed: (voiceSpeed) => set({ voiceSpeed }),
      setVoiceAcceleration: (voiceAcceleration) => set({ voiceAcceleration }),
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
        const nextTone =
          saved.avenTone && VALID_TONES.includes(saved.avenTone)
            ? saved.avenTone
            : DEFAULT_STATE.avenTone;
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
          avenPersonaEnabled:
            typeof saved.avenPersonaEnabled === 'boolean'
              ? saved.avenPersonaEnabled
              : DEFAULT_STATE.avenPersonaEnabled,
          avenTone: nextTone,
          customInstructions:
            typeof saved.customInstructions === 'string'
              ? saved.customInstructions
              : '',
          voiceSpeechEnabled:
            typeof saved.voiceSpeechEnabled === 'boolean'
              ? saved.voiceSpeechEnabled
              : DEFAULT_STATE.voiceSpeechEnabled,
          kittenVoiceId:
            typeof saved.kittenVoiceId === 'number' &&
            saved.kittenVoiceId >= 0 &&
            saved.kittenVoiceId <= 7
              ? saved.kittenVoiceId
              : DEFAULT_STATE.kittenVoiceId,
          voiceSpeed:
            typeof saved.voiceSpeed === 'number' &&
            saved.voiceSpeed >= 0.85 &&
            saved.voiceSpeed <= 1.6
              ? saved.voiceSpeed
              : DEFAULT_STATE.voiceSpeed,
          voiceAcceleration:
            saved.voiceAcceleration === 'auto' ||
            saved.voiceAcceleration === 'nnapi' ||
            saved.voiceAcceleration === 'cpu'
              ? saved.voiceAcceleration
              : DEFAULT_STATE.voiceAcceleration,
        };
      },
    }
  )
);
