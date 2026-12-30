import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { ChatSession, Message } from '@/src/store/useChatStore';

export interface AvenBackupPayload {
  app: 'Aven';
  version: 1;
  exportedAt: string;
  sessions: ChatSession[];
}

function buildFilename(): string {
  const date = new Date().toISOString().slice(0, 10);
  return `aven-chats-${date}.json`;
}

function sanitizeMessage(raw: unknown): Message | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (m.role !== 'user' && m.role !== 'assistant') return null;
  if (typeof m.content !== 'string') return null;

  return {
    id: typeof m.id === 'string' && m.id.trim() ? m.id : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    role: m.role,
    content: m.content,
    createdAt: typeof m.createdAt === 'number' && Number.isFinite(m.createdAt) ? m.createdAt : Date.now(),
    isLoading: false,
    isStreaming: false,
    modelName: typeof m.modelName === 'string' ? m.modelName : undefined,
    durationMs: typeof m.durationMs === 'number' && Number.isFinite(m.durationMs) ? m.durationMs : undefined,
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
    id: typeof s.id === 'string' && s.id.trim() ? s.id : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: typeof s.title === 'string' && s.title.trim() ? s.title.trim() : 'Imported Chat',
    messages,
    updatedAt: typeof s.updatedAt === 'number' && Number.isFinite(s.updatedAt) ? s.updatedAt : Date.now(),
  };
}

export function parseBackupJson(rawJson: string): ChatSession[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  let candidateSessions: unknown;
  if (Array.isArray(parsed)) {
    candidateSessions = parsed;
  } else if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { sessions?: unknown }).sessions)) {
    candidateSessions = (parsed as { sessions: unknown[] }).sessions;
  } else {
    throw new Error('Unrecognized backup format. Please select an Aven chat export file.');
  }

  const sanitized = (candidateSessions as unknown[])
    .map(sanitizeSession)
    .filter((s): s is ChatSession => s !== null);

  if (sanitized.length === 0) {
    throw new Error('No valid chats were found in this backup file.');
  }

  return sanitized;
}

export class ChatBackupService {
  static async exportChats(sessions: ChatSession[]): Promise<{ count: number; filename: string }> {
    if (sessions.length === 0) {
      throw new Error('You have no chats to export yet.');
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
      version: 1,
      exportedAt: new Date().toISOString(),
      sessions: cleanSessions,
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
      return { count: cleanSessions.length, filename };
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
      dialogTitle: 'Export Aven Chats',
      UTI: 'public.json',
    });

    return { count: cleanSessions.length, filename };
  }

  static async pickAndParseBackup(): Promise<ChatSession[] | null> {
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
