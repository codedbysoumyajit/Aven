import { getModelById } from '@/src/config/models';

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export interface AIMessage {
  role: 'user' | 'model' | 'assistant';
  parts?: { text: string }[];
  content?: string;
}

export interface SendMessageOptions {
  messages: AIMessage[];
  model: string;
  geminiApiKey: string;
  signal?: AbortSignal;
}

function parseGeminiError(rawBody: string, status: number): string {
  try {
    const parsed = JSON.parse(rawBody);
    const message = parsed?.error?.message;
    if (typeof message === 'string' && message.trim().length > 0) {
      return `Gemini API (${status}): ${message.trim()}`;
    }
  } catch {
    // Fall back to raw body
  }
  return `Gemini API (${status}): ${rawBody || 'Request failed'}`;
}

export class AIService {
  static async sendMessage({
    messages,
    model,
    geminiApiKey,
    signal,
  }: SendMessageOptions): Promise<string> {
    const modelConfig = getModelById(model);
    if (!modelConfig) {
      throw new Error(`Unsupported model "${model}". Please select a model in Settings.`);
    }

    switch (modelConfig.provider) {
      case 'gemini':
        return this.sendGeminiMessage(messages, modelConfig.id, geminiApiKey, signal);
      default:
        throw new Error(`Provider "${modelConfig.provider}" is not configured yet.`);
    }
  }

  private static async sendGeminiMessage(
    messages: AIMessage[],
    model: string,
    apiKey: string,
    signal?: AbortSignal
  ): Promise<string> {
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      throw new Error('Gemini API key is required. Add your key in Settings to start chatting.');
    }

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : m.role,
      parts: m.parts ?? [{ text: m.content ?? '' }],
    }));

    const url = `${GEMINI_API_URL}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(trimmedKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents }),
      signal,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(parseGeminiError(errorBody, response.status));
    }

    const data = await response.json();
    const candidate = data?.candidates?.[0];
    if (!candidate) {
      const blockReason = data?.promptFeedback?.blockReason;
      if (blockReason) {
        throw new Error(`Response blocked by Gemini (${blockReason}).`);
      }
      throw new Error('Gemini returned no candidates.');
    }

    const text = candidate.content?.parts
      ?.map((p: { text?: string }) => p.text ?? '')
      .join('');

    return text ?? '';
  }
}
