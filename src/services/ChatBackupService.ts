import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { ChatSession, Message } from '@/src/store/useChatStore';
import { MemoryCategory, MemoryItem } from '@/src/store/useMemoryStore';

export interface AvenBackupPayload {
  app: 'Aven';
  version: 2;
  exportedAt: string;
  sessions: ChatSession[];
  memories?: MemoryItem[];
}

export interface ParsedBackup {
  sessions: ChatSession[];
  memories: MemoryItem[];
}

const VALID_MEMORY_CATEGORIES = new Set<MemoryCategory>([
  'fact',
  'preference',
  'project',
  'style',
]);

function buildFilename(): string {
  const date = new Date().toISOString().slice(0, 10);
  return `aven-backup-${date}.json`;
}

function sanitizeMessage(raw: unknown): Message | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (m.role !== 'user' && m.role !== 'assistant') return null;
  if (typeof m.content !== 'string') return null;

  return {
    id:
      typeof m.id === 'string' && m.id.trim()
        ? m.id
        : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    role: m.role,
    content: m.content,
    createdAt:
      typeof m.createdAt === 'number' && Number.isFinite(m.createdAt)
        ? m.createdAt
        : Date.now(),
    isLoading: false,
    isStreaming: false,
    modelName: typeof m.modelName === 'string' ? m.modelName : undefined,
    durationMs:
      typeof m.durationMs === 'number' && Number.isFinite(m.durationMs)
        ? m.durationMs
        : undefined,
    savedMemories: Array.isArray(m.savedMemories)
      ? m.savedMemories.filter((x): x is string => typeof x === 'string')
      : undefined,
  };
}

function sanitizeSession(raw: unknown): ChatSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (!Array.isArray(s.messages)) return null;

  const messages = s.messages
    .map(sanitizeMessage)
    .filter((m): m is Message => m !== null);

  return {
    id:
      typeof s.id === 'string' && s.id.trim()
        ? s.id
        : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title:
      typeof s.title === 'string' && s.title.trim()
        ? s.title.trim()
        : 'Imported Chat',
    messages,
    updatedAt:
      typeof s.updatedAt === 'number' && Number.isFinite(s.updatedAt)
        ? s.updatedAt
        : Date.now(),
  };
}

function sanitizeMemory(raw: unknown): MemoryItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.content !== 'string' || !m.content.trim()) return null;
  const category = VALID_MEMORY_CATEGORIES.has(m.category as MemoryCategory)
    ? (m.category as MemoryCategory)
    : 'fact';
  const now = Date.now();
  return {
    id:
      typeof m.id === 'string' && m.id.trim()
        ? m.id
        : `mem_${now}_${Math.random().toString(36).slice(2, 7)}`,
    content: m.content.trim().slice(0, 220),
    category,
    source: m.source === 'auto' ? 'auto' : 'manual',
    createdAt: typeof m.createdAt === 'number' ? m.createdAt : now,
    updatedAt: typeof m.updatedAt === 'number' ? m.updatedAt : now,
  };
}

export function parseBackupJson(rawJson: string): ParsedBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  let candidateSessions: unknown = [];
  let candidateMemories: unknown = [];

  if (Array.isArray(parsed)) {
    candidateSessions = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as { sessions?: unknown; memories?: unknown };
    if (Array.isArray(obj.sessions)) candidateSessions = obj.sessions;
    if (Array.isArray(obj.memories)) candidateMemories = obj.memories;
  } else {
    throw new Error('Unrecognized backup format. Please select an Aven backup file.');
  }

  const sessions = (candidateSessions as unknown[])
    .map(sanitizeSession)
    .filter((s): s is ChatSession => s !== null);

  const memories = (candidateMemories as unknown[])
    .map(sanitizeMemory)
    .filter((m): m is MemoryItem => m !== null);

  if (sessions.length === 0 && memories.length === 0) {
    throw new Error('No valid chats or memories were found in this backup file.');
  }

  return { sessions, memories };
}

export class ChatBackupService {
  static async exportChats(
    sessions: ChatSession[],
    memories: MemoryItem[] = []
  ): Promise<{ count: number; memoryCount: number; filename: string }> {
    if (sessions.length === 0 && memories.length === 0) {
      throw new Error('You have no chats or memories to export yet.');
    }

    const cleanSessions: ChatSession[] = sessions.map((s) => ({
      ...s,
      messages: s.messages.map((m) => ({
        ...m,
        isLoading: false,
        isStreaming: false,
      })),
    }));

    const payload: AvenBackupPayload = {
      app: 'Aven',
      version: 2,
      exportedAt: new Date().toISOString(),
      sessions: cleanSessions,
      memories,
    };

    const json = JSON.stringify(payload, null, 2);
    const filename = buildFilename();

    if (Platform.OS === 'web') {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return { count: cleanSessions.length, memoryCount: memories.length, filename };
    }

    const file = new File(Paths.cache, filename);
    file.create({ overwrite: true });
    await file.write(json);

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      throw new Error('Sharing is not available on this device.');
    }

    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Export Aven Backup',
      UTI: 'public.json',
    });

    return { count: cleanSessions.length, memoryCount: memories.length, filename };
  }

  static async pickAndParseBackup(): Promise<ParsedBackup | null> {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled || !result.assets?.[0]) {
      return null;
    }

    const asset = result.assets[0];
    let rawText = '';

    if (Platform.OS === 'web') {
      if (asset.file) {
        rawText = await asset.file.text();
      } else {
        const res = await fetch(asset.uri);
        rawText = await res.text();
      }
    } else {
      const file = new File(asset.uri);
      rawText = await file.text();
    }

    return parseBackupJson(rawText);
  }
}
