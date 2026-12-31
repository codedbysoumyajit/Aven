export type ModelProvider = 'gemini' | 'tokenharbor' | 'nvidia';

export type AttachmentKind = 'image' | 'video' | 'document' | 'textFile' | 'audio';

export interface ModelCapabilities {
  image: boolean;
  video: boolean;
  document: boolean; // PDF / rich binary documents
  textFile: boolean; // plain text / code / markdown / json / csv
  audio: boolean;
}

export interface ProviderMeta {
  id: ModelProvider;
  label: string;
  shortLabel: string;
  subtitle: string;
  keyLabel: string;
  keyPlaceholder: string;
  keyUrl: string;
  keyUrlLabel: string;
  gradient: [string, string];
  badgeColor: string;
}

export const PROVIDERS: readonly ModelProvider[] = [
  'gemini',
  'tokenharbor',
  'nvidia',
] as const;

export const PROVIDER_META: Record<ModelProvider, ProviderMeta> = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    shortLabel: 'Gemini',
    subtitle: 'Direct Gemini API',
    keyLabel: 'Gemini API Key',
    keyPlaceholder: 'AIzaSy…',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyUrlLabel: 'AI Studio',
    gradient: ['#00D4FF', '#B84DFF'],
    badgeColor: '#00D4FF',
  },
  tokenharbor: {
    id: 'tokenharbor',
    label: 'TokenHarbor',
    shortLabel: 'TokenHarbor',
    subtitle: 'Free tier models',
    keyLabel: 'TokenHarbor API Key',
    keyPlaceholder: 'thk_live_…',
    keyUrl: 'https://tokenharbor.ai',
    keyUrlLabel: 'TokenHarbor',
    gradient: ['#38BDF8', '#5B7CFA'],
    badgeColor: '#38BDF8',
  },
  nvidia: {
    id: 'nvidia',
    label: 'NVIDIA NIM',
    shortLabel: 'NVIDIA',
    subtitle: 'Free catalog models',
    keyLabel: 'NVIDIA NIM API Key',
    keyPlaceholder: 'nvapi-…',
    keyUrl: 'https://build.nvidia.com',
    keyUrlLabel: 'NVIDIA Build',
    gradient: ['#76B900', '#00D4FF'],
    badgeColor: '#84CC16',
  },
};

export interface AIModel {
  id: string;
  name: string;
  shortName: string;
  provider: ModelProvider;
  providerLabel: string;
  badge: string;
  tagline: string;
  description: string;
  contextWindow: string;
  accentType: 'helium' | 'hydrogen' | 'tokenharbor' | 'nvidia';
  capabilities: ModelCapabilities;
}

export const AI_MODELS: readonly AIModel[] = [
  // ── Google Gemini ──────────────────────────────────────────
  {
    id: 'gemini-helium',
    name: 'Gemini Helium',
    shortName: 'Helium',
    provider: 'gemini',
    providerLabel: 'Google',
    badge: 'Flagship',
    tagline: 'Ultra-fast · 1M context',
    description:
      'Next-generation Gemini workhorse engineered for rapid reasoning, crisp writing, and high-throughput coding.',
    contextWindow: '1M',
    accentType: 'helium',
    capabilities: {
      image: true,
      video: true,
      document: true,
      textFile: true,
      audio: true,
    },
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    shortName: 'Hydrogen',
    provider: 'gemini',
    providerLabel: 'Google',
    badge: 'Fast',
    tagline: 'Balanced · 1M context',
    description:
      'Efficient Gemini 4 model tuned for everyday coding, agentic loops, and fluid real-time conversations.',
    contextWindow: '1M',
    accentType: 'hydrogen',
    capabilities: {
      image: true,
      video: true,
      document: true,
      textFile: true,
      audio: true,
    },
  },

  // ── TokenHarbor Free ───────────────────────────────────────
  {
    id: 'deepseek-v4.1-flash:free',
    name: 'DeepSeek V4.1 Flash',
    shortName: 'DeepSeek V4.1',
    provider: 'tokenharbor',
    providerLabel: 'TokenHarbor',
    badge: 'Free',
    tagline: 'Fast reasoning · Vision',
    description:
      'High-speed DeepSeek model via TokenHarbor built for coding, math, and sharp step-by-step answers.',
    contextWindow: '128K',
    accentType: 'tokenharbor',
    capabilities: {
      image: true,
      video: false,
      document: false,
      textFile: true,
      audio: false,
    },
  },
  {
    id: 'mimo-v2.6-flash:free',
    name: 'MiMo V2.6 Flash',
    shortName: 'MiMo V2.6',
    provider: 'tokenharbor',
    providerLabel: 'TokenHarbor',
    badge: 'Free',
    tagline: 'Omnimodal MoE · 1M ctx',
    description:
      'Xiaomi efficiency-focused reasoning MoE served free on TokenHarbor with deep context capacity.',
    contextWindow: '1M',
    accentType: 'tokenharbor',
    capabilities: {
      image: true,
      video: true,
      document: false,
      textFile: true,
      audio: false,
    },
  },

  // ── NVIDIA NIM Free ────────────────────────────────────────
  {
    id: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    name: 'Nemotron 3.5 Super VL',
    shortName: 'Nemotron VL',
    provider: 'nvidia',
    providerLabel: 'NVIDIA',
    badge: 'Free · VL',
    tagline: '120B MoE · Multimodal',
    description:
      'NVIDIA flagship multimodal MoE model combining visual reasoning and strong agentic coding.',
    contextWindow: '128K',
    accentType: 'nvidia',
    capabilities: {
      image: true,
      video: true,
      document: false,
      textFile: true,
      audio: false,
    },
  },
  {
    id: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    name: 'Nemotron 3.5 Lightning',
    shortName: 'Lightning 30B',
    provider: 'nvidia',
    providerLabel: 'NVIDIA',
    badge: 'Free · Fast',
    tagline: '30B MoE · Hybrid Mamba',
    description:
      'Ultra-responsive hybrid Mamba-2 MoE tuned for snappy interactive chats and agentic throughput.',
    contextWindow: '128K',
    accentType: 'nvidia',
    capabilities: {
      image: false,
      video: false,
      document: false,
      textFile: true,
      audio: false,
    },
  },
] as const;

export const DEFAULT_MODEL_ID = AI_MODELS[0].id;

export function getModelById(id: string): AIModel | undefined {
  return AI_MODELS.find((m) => m.id === id);
}

export function isValidModelId(id: string | undefined | null): id is string {
  if (!id) return false;
  return AI_MODELS.some((m) => m.id === id);
}

export function getModelDisplayName(id: string): string {
  return getModelById(id)?.name ?? id;
}

export function getModelsByProvider(): { provider: ProviderMeta; models: AIModel[] }[] {
  return PROVIDERS.map((providerId) => ({
    provider: PROVIDER_META[providerId],
    models: AI_MODELS.filter((m) => m.provider === providerId),
  }));
}

export function isAttachmentSupported(
  kind: AttachmentKind,
  model?: AIModel
): boolean {
  if (!model) return false;
  return Boolean(model.capabilities[kind]);
}

export function hasAnyAttachmentCapability(model?: AIModel): boolean {
  if (!model) return false;
  const c = model.capabilities;
  return c.image || c.video || c.document || c.textFile || c.audio;
}
