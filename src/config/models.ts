export type ModelProvider = 'gemini';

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
  accentType: 'helium' | 'hydrogen';
}

export const AI_MODELS: readonly AIModel[] = [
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
