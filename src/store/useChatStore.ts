import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AttachmentKind } from '@/src/config/models';
import { sqliteStorage } from './sqliteStorage';

export interface ChatAttachment {
  id: string;
  kind: AttachmentKind;
  name: string;
  mimeType: string;
  uri: string;
  size?: number;
  // Transient only — never persisted into SQLite to keep DB small & fast
  base64?: string;
  textContent?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  isLoading?: boolean;
  isStreaming?: boolean;
  modelName?: string;
  durationMs?: number;
  savedMemories?: string[];
  attachments?: ChatAttachment[];
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
}

export interface ImportSummary {
  added: number;
  updated: number;
  skipped: number;
}

interface ChatState {
  sessions: ChatSession[];
  activeSessionId: string | null;
  createSession: () => string;
  setActiveSession: (id: string) => void;
  addMessage: (sessionId: string, message: Message) => void;
  updateMessage: (
    sessionId: string,
    messageId: string,
    content: string,
    options?: {
      isLoading?: boolean;
      isStreaming?: boolean;
      durationMs?: number;
      savedMemories?: string[];
    }
  ) => void;
  setMessageLoading: (sessionId: string, messageId: string, loading: boolean) => void;
  setMessageStreaming: (sessionId: string, messageId: string, streaming: boolean) => void;
  deleteMessage: (sessionId: string, messageId: string) => void;
  deleteSession: (id: string) => void;
  renameSession: (id: string, title: string) => void;
  importSessions: (incoming: ChatSession[]) => ImportSummary;
}

const DEFAULT_STATE = {
  sessions: [],
  activeSessionId: null,
};

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      ...DEFAULT_STATE,

      createSession: () => {
        const newSession: ChatSession = {
          id: Date.now().toString(),
          title: 'New Chat',
          messages: [],
          updatedAt: Date.now(),
        };
        set((state) => ({
          sessions: [newSession, ...state.sessions],
          activeSessionId: newSession.id,
        }));
        return newSession.id;
      },

      setActiveSession: (id) => set({ activeSessionId: id }),

      addMessage: (sessionId, message) =>
        set((state) => ({
          sessions: state.sessions.map((s) => {
            if (s.id !== sessionId) return s;
            // Strip large in-memory base64/text payloads before persisting to SQLite
            const sanitizedMessage: Message = message.attachments
              ? {
                  ...message,
                  attachments: message.attachments.map(({ id, kind, name, mimeType, uri, size }) => ({
                    id,
                    kind,
                    name,
                    mimeType,
                    uri,
                    size,
                  })),
                }
              : message;
            return { ...s, messages: [...s.messages, sanitizedMessage], updatedAt: Date.now() };
          }),
        })),

      updateMessage: (sessionId, messageId, content, options) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === messageId
                      ? {
                          ...m,
                          content,
                          isLoading: options?.isLoading ?? false,
                          isStreaming: options?.isStreaming ?? false,
                          durationMs: options?.durationMs ?? m.durationMs,
                          savedMemories: options?.savedMemories ?? m.savedMemories,
                        }
                      : m
                  ),
                }
              : s
          ),
        })),

      setMessageLoading: (sessionId, messageId, loading) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === messageId ? { ...m, isLoading: loading } : m
                  ),
                }
              : s
          ),
        })),

      setMessageStreaming: (sessionId, messageId, streaming) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === messageId ? { ...m, isStreaming: streaming } : m
                  ),
                }
              : s
          ),
        })),

      deleteMessage: (sessionId, messageId) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? { ...s, messages: s.messages.filter((m) => m.id !== messageId) }
              : s
          ),
        })),

      deleteSession: (id) =>
        set((state) => ({
          sessions: state.sessions.filter((s) => s.id !== id),
          activeSessionId: state.activeSessionId === id ? null : state.activeSessionId,
        })),

      renameSession: (id, title) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === id ? { ...s, title } : s
          ),
        })),

      importSessions: (incoming) => {
        const summary: ImportSummary = { added: 0, updated: 0, skipped: 0 };
        set((state) => {
          const map = new Map<string, ChatSession>();
          for (const existing of state.sessions) {
            map.set(existing.id, existing);
          }

          for (const next of incoming) {
            const existing = map.get(next.id);
            if (!existing) {
              map.set(next.id, next);
              summary.added += 1;
            } else if (
              next.messages.length > existing.messages.length ||
              next.updatedAt > existing.updatedAt
            ) {
              map.set(next.id, next);
              summary.updated += 1;
            } else {
              summary.skipped += 1;
            }
          }

          const merged = Array.from(map.values()).sort(
            (a, b) => b.updatedAt - a.updatedAt
          );
          return {
            sessions: merged,
            activeSessionId: state.activeSessionId ?? merged[0]?.id ?? null,
          };
        });
        return summary;
      },
    }),
    {
      name: 'chat-storage',
      storage: createJSONStorage(() => sqliteStorage),
      merge: (persistedState: unknown, currentState: ChatState) => {
        if (!persistedState || typeof persistedState !== 'object') {
          return { ...currentState, ...DEFAULT_STATE };
        }
        const saved = persistedState as Partial<ChatState>;
        const sanitizedSessions: ChatSession[] = (saved.sessions ?? []).map((session) => ({
          ...session,
          messages: (session.messages ?? []).map((m) => ({
            ...m,
            isLoading: false,
            isStreaming: false,
          })),
        }));
        return {
          ...currentState,
          ...saved,
          sessions: sanitizedSessions,
        };
      },
    }
  )
);
