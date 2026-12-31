import { fetch as expoFetch } from 'expo/fetch';
import { getModelById, PROVIDER_META } from '@/src/config/models';
import { ChatAttachment } from '@/src/store/useChatStore';

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const TOKENHARBOR_API_URL = 'https://tokenharbor.ai/v1/chat/completions';
const NVIDIA_NIM_API_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

export interface AIMessage {
  role: 'user' | 'model' | 'assistant';
  parts?: { text: string }[];
  content?: string;
  attachments?: ChatAttachment[];
}

export interface ApiKeysInput {
  geminiApiKey: string;
  tokenHarborApiKey: string;
  nvidiaApiKey: string;
}

export interface SendMessageOptions extends ApiKeysInput {
  messages: AIMessage[];
  model: string;
  systemPrompt?: string;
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

interface OpenAIStreamPayload {
  choices?: {
    delta?: {
      content?: string | null;
      reasoning_content?: string | null;
      reasoning?: string | null;
    };
    message?: {
      content?: string | null;
    };
  }[];
  error?: {
    message?: string;
    code?: string | number;
  };
}

function parseProviderError(providerLabel: string, rawBody: string, status: number): string {
  try {
    const parsed = JSON.parse(rawBody);
    const message = parsed?.error?.message ?? parsed?.message ?? parsed?.detail;
    if (typeof message === 'string' && message.trim().length > 0) {
      return `${providerLabel} API (${status}): ${message.trim()}`;
    }
  } catch {
    // Fall back to raw body
  }
  return `${providerLabel} API (${status}): ${rawBody || 'Request failed'}`;
}

function formatTextFileBlock(att: ChatAttachment): string {
  return `\n\n--- Attached file: ${att.name} ---\n\`\`\`\n${att.textContent ?? ''}\n\`\`\``;
}

function buildGeminiContents(messages: AIMessage[]) {
  return messages.map((m) => {
    if (m.parts) {
      return {
        role: m.role === 'assistant' ? 'model' : m.role,
        parts: m.parts,
      };
    }

    const parts: Record<string, unknown>[] = [];
    let combinedText = m.content ?? '';

    if (m.attachments?.length) {
      for (const att of m.attachments) {
        if (att.kind === 'textFile' && att.textContent) {
          combinedText += formatTextFileBlock(att);
        } else if (att.base64) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.base64,
            },
          });
        }
      }
    }

    const textPart = combinedText.trim() || (parts.length > 0 ? 'Analyze this attachment.' : '');
    if (textPart) {
      parts.unshift({ text: textPart });
    }

    return {
      role: m.role === 'assistant' ? 'model' : m.role,
      parts,
    };
  });
}

function buildOpenAIMessages(messages: AIMessage[], systemPrompt?: string) {
  const mapped = messages.map((m) => {
    const role = m.role === 'model' ? 'assistant' : m.role;
    let combinedText = m.content ?? m.parts?.map((p) => p.text).join('') ?? '';
    const mediaParts: Record<string, unknown>[] = [];

    if (m.attachments?.length) {
      for (const att of m.attachments) {
        if (att.kind === 'textFile' && att.textContent) {
          combinedText += formatTextFileBlock(att);
        } else if (
          (att.kind === 'image' || att.kind === 'video') &&
          att.base64
        ) {
          mediaParts.push({
            type: 'image_url',
            image_url: {
              url: `data:${att.mimeType};base64,${att.base64}`,
            },
          });
        }
      }
    }

    if (mediaParts.length > 0) {
      const textPart = combinedText.trim() || 'Analyze this attachment.';
      return {
        role,
        content: [{ type: 'text', text: textPart }, ...mediaParts],
      };
    }

    return {
      role,
      content: combinedText,
    };
  });

  if (systemPrompt?.trim()) {
    return [{ role: 'system', content: systemPrompt.trim() }, ...mapped];
  }
  return mapped;
}

function buildGeminiBody(messages: AIMessage[], systemPrompt?: string) {
  const body: Record<string, unknown> = {
    contents: buildGeminiContents(messages),
  };
  if (systemPrompt?.trim()) {
    body.systemInstruction = {
      parts: [{ text: systemPrompt.trim() }],
    };
  }
  return body;
}

export class AIService {
  static async sendMessage({
    messages,
    model,
    geminiApiKey,
    tokenHarborApiKey,
    nvidiaApiKey,
    systemPrompt,
    signal,
  }: SendMessageOptions): Promise<string> {
    const modelConfig = getModelById(model);
    if (!modelConfig) {
      throw new Error(`Unsupported model "${model}". Please select a model in Settings.`);
    }

    switch (modelConfig.provider) {
      case 'gemini':
        return this.sendGeminiMessage(
          messages,
          modelConfig.id,
          geminiApiKey,
          systemPrompt,
          signal
        );
      case 'tokenharbor':
        return this.sendOpenAICompatible(
          TOKENHARBOR_API_URL,
          PROVIDER_META.tokenharbor.label,
          messages,
          modelConfig.id,
          tokenHarborApiKey,
          systemPrompt,
          signal
        );
      case 'nvidia':
        return this.sendOpenAICompatible(
          NVIDIA_NIM_API_URL,
          PROVIDER_META.nvidia.label,
          messages,
          modelConfig.id,
          nvidiaApiKey,
          systemPrompt,
          signal
        );
    }
  }

  static async streamMessage({
    messages,
    model,
    geminiApiKey,
    tokenHarborApiKey,
    nvidiaApiKey,
    systemPrompt,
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
          systemPrompt,
          signal
        );
      case 'tokenharbor':
        return this.streamOpenAICompatible(
          TOKENHARBOR_API_URL,
          PROVIDER_META.tokenharbor.label,
          messages,
          modelConfig.id,
          tokenHarborApiKey,
          onChunk,
          onStatus,
          systemPrompt,
          signal
        );
      case 'nvidia':
        return this.streamOpenAICompatible(
          NVIDIA_NIM_API_URL,
          PROVIDER_META.nvidia.label,
          messages,
          modelConfig.id,
          nvidiaApiKey,
          onChunk,
          onStatus,
          systemPrompt,
          signal
        );
    }
  }

  // ── Gemini ────────────────────────────────────────────────────────────────

  private static async sendGeminiMessage(
    messages: AIMessage[],
    model: string,
    apiKey: string,
    systemPrompt?: string,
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
      body: JSON.stringify(buildGeminiBody(messages, systemPrompt)),
      signal,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(parseProviderError('Gemini', errorBody, response.status));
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
    systemPrompt?: string,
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
      body: JSON.stringify(buildGeminiBody(messages, systemPrompt)),
      signal,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(parseProviderError('Gemini', errorBody, response.status));
    }

    const reader = response.body?.getReader();
    if (!reader) {
      const text = await this.sendGeminiMessage(messages, model, apiKey, systemPrompt, signal);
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

    const processLine = (rawLine: string) => {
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
        for (const line of lines) processLine(line);
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        for (const line of buffer.split(/\r?\n/)) processLine(line);
      }
    } finally {
      reader.releaseLock();
    }

    return accumulated;
  }

  // ── OpenAI-Compatible (TokenHarbor & NVIDIA NIM) ──────────────────────────

  private static async sendOpenAICompatible(
    endpoint: string,
    providerLabel: string,
    messages: AIMessage[],
    model: string,
    apiKey: string,
    systemPrompt?: string,
    signal?: AbortSignal
  ): Promise<string> {
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      throw new Error(`${providerLabel} API key is required. Add your key in Settings to start chatting.`);
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${trimmedKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: buildOpenAIMessages(messages, systemPrompt),
        stream: false,
      }),
      signal,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(parseProviderError(providerLabel, errorBody, response.status));
    }

    const data: OpenAIStreamPayload = await response.json();
    return data.choices?.[0]?.message?.content ?? '';
  }

  private static async streamOpenAICompatible(
    endpoint: string,
    providerLabel: string,
    messages: AIMessage[],
    model: string,
    apiKey: string,
    onChunk: (accumulatedText: string, delta: string) => void,
    onStatus?: (status: 'thinking' | 'streaming') => void,
    systemPrompt?: string,
    signal?: AbortSignal
  ): Promise<string> {
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      throw new Error(`${providerLabel} API key is required. Add your key in Settings to start chatting.`);
    }

    const response = await expoFetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${trimmedKey}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        model,
        messages: buildOpenAIMessages(messages, systemPrompt),
        stream: true,
      }),
      signal,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(parseProviderError(providerLabel, errorBody, response.status));
    }

    const reader = response.body?.getReader();
    if (!reader) {
      const text = await this.sendOpenAICompatible(
        endpoint,
        providerLabel,
        messages,
        model,
        apiKey,
        systemPrompt,
        signal
      );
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

    const processLine = (rawLine: string) => {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) return;

      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') return;

      let payload: OpenAIStreamPayload;
      try {
        payload = JSON.parse(jsonStr);
      } catch {
        return;
      }

      if (payload.error?.message) {
        throw new Error(
          `${providerLabel} API (${payload.error.code ?? 'error'}): ${payload.error.message}`
        );
      }

      const deltaObj = payload.choices?.[0]?.delta;
      if (!deltaObj) return;

      if (
        (deltaObj.reasoning_content || deltaObj.reasoning) &&
        !startedStreaming &&
        !sawThought
      ) {
        sawThought = true;
        onStatus?.('thinking');
      }

      const delta = typeof deltaObj.content === 'string' ? deltaObj.content : '';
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
        for (const line of lines) processLine(line);
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        for (const line of buffer.split(/\r?\n/)) processLine(line);
      }
    } finally {
      reader.releaseLock();
    }

    return accumulated;
  }
}
