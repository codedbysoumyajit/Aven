import { MemoryCategory, MemoryItem } from '@/src/store/useMemoryStore';
import { ChatSession } from '@/src/store/useChatStore';

export interface ExtractedMemoryCandidate {
  content: string;
  category: MemoryCategory;
}

const SECRET_PATTERN =
  /(aiza[a-z0-9_-]{10,}|nvapi-[a-z0-9_-]{10,}|thk_live_[a-z0-9_-]{6,}|sk-[a-z0-9_-]{10,}|api[_\s-]?key|password|secret|bearer\s+[a-z0-9._-]{8,})/i;

const VALID_CATEGORIES = new Set<MemoryCategory>([
  'fact',
  'preference',
  'project',
  'style',
]);

function cleanCandidate(text: string): string {
  return text
    .trim()
    .replace(/^[:,\-\s]+/, '')
    .replace(/[.!?]+$/, '')
    .replace(/\s+/g, ' ')
    .slice(0, 180);
}

function isSafeMemory(text: string): boolean {
  if (text.length < 4 || text.length > 180) return false;
  if (SECRET_PATTERN.test(text)) return false;
  if (/^(this|that|it|they|he|she)\b/i.test(text)) return false;
  return true;
}

const EXTRACTION_RULES: {
  regex: RegExp;
  category: MemoryCategory;
  format: (match: RegExpMatchArray) => string;
}[] = [
  {
    regex: /\b(?:please\s+)?remember\s+(?:that\s+)?([^.!?\n]{4,140})/i,
    category: 'fact',
    format: (m) => m[1],
  },
  {
    regex: /\bdon'?t\s+forget\s+(?:that\s+)?([^.!?\n]{4,140})/i,
    category: 'fact',
    format: (m) => m[1],
  },
  {
    regex: /\bkeep\s+in\s+mind\s+(?:that\s+)?([^.!?\n]{4,140})/i,
    category: 'fact',
    format: (m) => m[1],
  },
  {
    regex: /\bi'?m\s+building\s+([^.!?\n]{3,110})/i,
    category: 'project',
    format: (m) => `Building ${m[1].trim()}`,
  },
  {
    regex: /\bi\s+am\s+working\s+on\s+([^.!?\n]{3,110})/i,
    category: 'project',
    format: (m) => `Working on ${m[1].trim()}`,
  },
  {
    regex: /\bmy\s+project\s+is\s+([^.!?\n]{3,110})/i,
    category: 'project',
    format: (m) => `Project: ${m[1].trim()}`,
  },
  {
    regex: /\bi\s+prefer\s+([^.!?\n]{3,110})/i,
    category: 'preference',
    format: (m) => `Prefers ${m[1].trim()}`,
  },
  {
    regex: /\bmy\s+favorite\s+([^.!?\n]{2,40}\s+is\s+[^.!?\n]{2,80})/i,
    category: 'preference',
    format: (m) => `Favorite ${m[1].trim()}`,
  },
  {
    regex: /\bi\s+(?:use|daily\s+drive)\s+(linux|ubuntu|arch|fedora|macos|windows|neovim|vscode|vim|react\s+native|expo|flutter|typescript|python|rust|go|kotlin|swift)([^.!?\n]{0,60})/i,
    category: 'fact',
    format: (m) => `Uses ${(m[1] + (m[2] ?? '')).trim()}`,
  },
  {
    regex: /\bi\s+(?:live\s+in|am\s+from|am\s+based\s+in)\s+([^.!?\n]{2,60})/i,
    category: 'fact',
    format: (m) => `Based in ${m[1].trim()}`,
  },
  {
    regex: /\balways\s+(answer|reply|respond|explain|write|use|keep)\s+([^.!?\n]{4,100})/i,
    category: 'style',
    format: (m) => `Always ${m[1].toLowerCase()} ${m[2].trim()}`,
  },
  {
    regex: /\bcall\s+me\s+([a-z][a-z0-9\s'-]{1,28})/i,
    category: 'preference',
    format: (m) => `Prefers to be called ${m[1].trim()}`,
  },
];

/**
 * Fast, offline, zero-latency extraction of durable facts/preferences
 * from a user message. Never stores secrets or questions.
 */
export function extractMemoriesFromUserMessage(
  message: string
): ExtractedMemoryCandidate[] {
  const trimmed = message.trim();
  if (!trimmed || trimmed.length > 1000) return [];
  // Ignore pure questions (unless explicitly asking to remember something)
  if (trimmed.endsWith('?') && !/\b(remember|don'?t forget|keep in mind)\b/i.test(trimmed)) {
    return [];
  }

  const found: ExtractedMemoryCandidate[] = [];
  for (const rule of EXTRACTION_RULES) {
    const match = trimmed.match(rule.regex);
    if (!match) continue;
    const candidate = cleanCandidate(rule.format(match));
    if (isSafeMemory(candidate)) {
      found.push({ content: candidate, category: rule.category });
    }
    if (found.length >= 2) break;
  }
  return found;
}

const COMPLETE_MEMORY_TAG_REGEX =
  /<aven_memory(?:\s+category=["']?([a-z]+)["']?)?\s*>([\s\S]*?)<\/aven_memory>/gi;

/**
 * Strips model-emitted <aven_memory category="...">...</aven_memory> tags
 * from visible output, hiding any incomplete trailing tag during streaming.
 */
export function stripAndExtractMemoryTags(
  rawText: string,
  options?: { isStreaming?: boolean }
): { cleanText: string; extracted: ExtractedMemoryCandidate[] } {
  const extracted: ExtractedMemoryCandidate[] = [];

  let cleanText = rawText.replace(
    COMPLETE_MEMORY_TAG_REGEX,
    (_full, rawCategory: string | undefined, inner: string) => {
      const candidate = cleanCandidate(inner);
      if (isSafeMemory(candidate)) {
        const lower = (rawCategory ?? 'fact').toLowerCase() as MemoryCategory;
        const category: MemoryCategory = VALID_CATEGORIES.has(lower)
          ? lower
          : 'fact';
        extracted.push({ content: candidate, category });
      }
      return '';
    }
  );

  // Hide partial opening tag while streaming so users never see raw markup flicker
  if (options?.isStreaming) {
    const partialIdx = cleanText.toLowerCase().lastIndexOf('<aven_memory');
    if (partialIdx !== -1) {
      cleanText = cleanText.slice(0, partialIdx);
    } else {
      const partialLt = cleanText.lastIndexOf('<aven_');
      if (partialLt !== -1 && cleanText.length - partialLt < 20) {
        cleanText = cleanText.slice(0, partialLt);
      }
    }
  }

  return {
    cleanText: cleanText.replace(/\n{3,}/g, '\n\n').trimEnd(),
    extracted,
  };
}

/**
 * Builds a concise cross-chat context summary of the user's most recent
 * conversations so every model retains light situational awareness.
 */
export function buildRecentTopicsSummary(
  sessions: ChatSession[],
  activeSessionId: string | null
): string | undefined {
  const titles = sessions
    .filter(
      (s) =>
        s.id !== activeSessionId &&
        s.messages.length > 0 &&
        s.title.trim().length > 0 &&
        s.title.trim().toLowerCase() !== 'new chat'
    )
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 5)
    .map((s) => s.title.trim());

  if (titles.length === 0) return undefined;
  return titles.join(' • ');
}

/**
 * Formats saved memories into a compact, structured system prompt block
 * readable by Gemini, DeepSeek, MiMo, and Nemotron models alike.
 */
export function formatMemoriesForPrompt(memories: MemoryItem[]): string | undefined {
  if (memories.length === 0) return undefined;

  const grouped: Record<MemoryCategory, string[]> = {
    fact: [],
    preference: [],
    project: [],
    style: [],
  };

  for (const m of memories.slice(0, 35)) {
    grouped[m.category].push(m.content);
  }

  const sections: string[] = [];
  if (grouped.fact.length) {
    sections.push(`Facts: ${grouped.fact.map((x) => `- ${x}`).join(' ')}`);
  }
  if (grouped.preference.length) {
    sections.push(`Preferences: ${grouped.preference.map((x) => `- ${x}`).join(' ')}`);
  }
  if (grouped.project.length) {
    sections.push(`Projects: ${grouped.project.map((x) => `- ${x}`).join(' ')}`);
  }
  if (grouped.style.length) {
    sections.push(`Response style: ${grouped.style.map((x) => `- ${x}`).join(' ')}`);
  }

  return sections.join('\n');
}
