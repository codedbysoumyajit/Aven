import { fetch as expoFetch } from 'expo/fetch';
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

export interface StreamMessageOptions extends SendMessageOptions {
  onChunk: (accumulatedText: string, delta: string) => void;
  onStatus?: (status: 'thinking' | 'streaming') => void;
}

interface GeminiPart {
  text?: string;
  thought?: boolean;
}

interface GeminiStreamPayload {
  candidates?: {
    content?: {
      parts?: GeminiPart[];
    };
  }[];
  promptFeedback?: {
    blockReason?: string;
  };
  error?: {
    code?: number;
    message?: string;
  };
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

function buildGeminiContents(messages: AIMessage[]) {
  return messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : m.role,
    parts: m.parts ?? [{ text: m.content ?? '' }],
  }));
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

  static async streamMessage({
    messages,
    model,
    geminiApiKey,
    signal,
    onChunk,
    onStatus,
  }: StreamMessageOptions): Promise<string> {
    const modelConfig = getModelById(model);
    if (!modelConfig) {
      throw new Error(`Unsupported model "${model}". Please select a model in Settings.`);
    }

    switch (modelConfig.provider) {
      case 'gemini':
        return this.streamGeminiMessage(
          messages,
          modelConfig.id,
          geminiApiKey,
          onChunk,
          onStatus,
          signal
        );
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

    const url = `${GEMINI_API_URL}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(trimmedKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: buildGeminiContents(messages) }),
      signal,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(parseGeminiError(errorBody, response.status));
    }

    const data: GeminiStreamPayload = await response.json();
    const candidate = data?.candidates?.[0];
    if (!candidate) {
      const blockReason = data?.promptFeedback?.blockReason;
      if (blockReason) {
        throw new Error(`Response blocked by Gemini (${blockReason}).`);
      }
      throw new Error('Gemini returned no candidates.');
    }

    return (
      candidate.content?.parts
        ?.filter((p) => !p.thought)
        .map((p) => p.text ?? '')
        .join('') ?? ''
    );
  }

  private static async streamGeminiMessage(
    messages: AIMessage[],
    model: string,
    apiKey: string,
    onChunk: (accumulatedText: string, delta: string) => void,
    onStatus?: (status: 'thinking' | 'streaming') => void,
    signal?: AbortSignal
  ): Promise<string> {
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      throw new Error('Gemini API key is required. Add your key in Settings to start chatting.');
    }

    const url = `${GEMINI_API_URL}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(trimmedKey)}`;
    const response = await expoFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({ contents: buildGeminiContents(messages) }),
      signal,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(parseGeminiError(errorBody, response.status));
    }

    const reader = response.body?.getReader();
    if (!reader) {
      // Graceful fallback if the runtime does not provide a readable stream
      const text = await this.sendGeminiMessage(messages, model, apiKey, signal);
      if (text) {
        onStatus?.('streaming');
        onChunk(text, text);
      }
      return text;
    }

    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let accumulated = '';
    let startedStreaming = false;
    let sawThought = false;

    const processEventLine = (rawLine: string) => {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) return;

      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') return;

      let payload: GeminiStreamPayload;
      try {
        payload = JSON.parse(jsonStr);
      } catch {
        return;
      }

      if (payload.error?.message) {
        throw new Error(
          `Gemini API (${payload.error.code ?? 'error'}): ${payload.error.message}`
        );
      }

      const blockReason = payload.promptFeedback?.blockReason;
      if (blockReason && !accumulated) {
        throw new Error(`Response blocked by Gemini (${blockReason}).`);
      }

      const parts = payload.candidates?.[0]?.content?.parts;
      if (!parts?.length) return;

      let delta = '';
      for (const part of parts) {
        if (part.thought) {
          if (!sawThought && !startedStreaming) {
            sawThought = true;
            onStatus?.('thinking');
          }
          continue;
        }
        if (typeof part.text === 'string' && part.text.length > 0) {
          delta += part.text;
        }
      }

      if (delta) {
        if (!startedStreaming) {
          startedStreaming = true;
          onStatus?.('streaming');
        }
        accumulated += delta;
        onChunk(accumulated, delta);
      }
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          processEventLine(line);
        }
      }

      buffer += decoder.decode();
      if (buffer.trim()) {
        for (const line of buffer.split(/\r?\n/)) {
          processEventLine(line);
        }
      }
    } finally {
      reader.releaseLock();
    }

    return accumulated;
  }
}
