import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { sqliteStorage } from './sqliteStorage';

export type MemoryCategory = 'fact' | 'preference' | 'project' | 'style';

export interface MemoryItem {
  id: string;
  content: string;
  category: MemoryCategory;
  source: 'auto' | 'manual';
  createdAt: number;
  updatedAt: number;
}

export interface MemoryImportSummary {
  added: number;
  skipped: number;
}

const MAX_MEMORIES = 60;

function normalizeMemoryText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isDuplicateContent(existing: MemoryItem[], candidate: string): boolean {
  const norm = normalizeMemoryText(candidate);
  if (!norm) return true;
  return existing.some((item) => {
    const existingNorm = normalizeMemoryText(item.content);
    return (
      existingNorm === norm ||
      (norm.length > 18 && existingNorm.includes(norm)) ||
      (existingNorm.length > 18 && norm.includes(existingNorm))
    );
  });
}

interface MemoryState {
  memories: MemoryItem[];
  memoryEnabled: boolean;
  autoLearnEnabled: boolean;
  addMemory: (
    content: string,
    category?: MemoryCategory,
    source?: 'auto' | 'manual'
  ) => MemoryItem | null;
  updateMemory: (id: string, content: string, category?: MemoryCategory) => void;
  deleteMemory: (id: string) => void;
  clearMemories: () => void;
  setMemoryEnabled: (enabled: boolean) => void;
  setAutoLearnEnabled: (enabled: boolean) => void;
  importMemories: (incoming: MemoryItem[]) => MemoryImportSummary;
}

const DEFAULT_STATE = {
  memories: [] as MemoryItem[],
  memoryEnabled: true,
  autoLearnEnabled: true,
};

export const useMemoryStore = create<MemoryState>()(
  persist(
    (set, get) => ({
      ...DEFAULT_STATE,

      addMemory: (rawContent, category = 'fact', source = 'manual') => {
        const content = rawContent.trim().replace(/\s+/g, ' ').slice(0, 220);
        if (content.length < 3) return null;

        const current = get().memories;
        if (isDuplicateContent(current, content)) return null;

        const now = Date.now();
        const item: MemoryItem = {
          id: `mem_${now}_${Math.random().toString(36).slice(2, 7)}`,
          content,
          category,
          source,
          createdAt: now,
          updatedAt: now,
        };

        let next = [item, ...current];
        if (next.length > MAX_MEMORIES) {
          // Drop oldest auto-learned items first before ever trimming manual ones
          const dropIdx = [...next]
            .reverse()
            .findIndex((m) => m.source === 'auto');
          if (dropIdx !== -1) {
            const actualIdx = next.length - 1 - dropIdx;
            next.splice(actualIdx, 1);
          } else {
            next = next.slice(0, MAX_MEMORIES);
          }
        }

        set({ memories: next });
        return item;
      },

      updateMemory: (id, rawContent, category) => {
        const content = rawContent.trim().replace(/\s+/g, ' ').slice(0, 220);
        if (content.length < 2) return;
        set((state) => ({
          memories: state.memories.map((m) =>
            m.id === id
              ? {
                  ...m,
                  content,
                  category: category ?? m.category,
                  updatedAt: Date.now(),
                }
              : m
          ),
        }));
      },

      deleteMemory: (id) =>
        set((state) => ({
          memories: state.memories.filter((m) => m.id !== id),
        })),

      clearMemories: () => set({ memories: [] }),

      setMemoryEnabled: (memoryEnabled) => set({ memoryEnabled }),

      setAutoLearnEnabled: (autoLearnEnabled) => set({ autoLearnEnabled }),

      importMemories: (incoming) => {
        const summary: MemoryImportSummary = { added: 0, skipped: 0 };
        set((state) => {
          const next = [...state.memories];
          for (const item of incoming) {
            if (
              !item?.content?.trim() ||
              next.some((m) => m.id === item.id) ||
              isDuplicateContent(next, item.content)
            ) {
              summary.skipped += 1;
              continue;
            }
            next.push({
              ...item,
              content: item.content.trim().slice(0, 220),
            });
            summary.added += 1;
          }
          next.sort((a, b) => b.updatedAt - a.updatedAt);
          return { memories: next.slice(0, MAX_MEMORIES) };
        });
        return summary;
      },
    }),
    {
      name: 'memory-storage',
      storage: createJSONStorage(() => sqliteStorage),
      merge: (persistedState: unknown, currentState: MemoryState) => {
        if (!persistedState || typeof persistedState !== 'object') {
          return { ...currentState, ...DEFAULT_STATE };
        }
        const saved = persistedState as Partial<MemoryState>;
        const memories: MemoryItem[] = Array.isArray(saved.memories)
          ? saved.memories.filter(
              (m): m is MemoryItem =>
                Boolean(m && typeof m.id === 'string' && typeof m.content === 'string')
            )
          : [];
        return {
          ...currentState,
          memories,
          memoryEnabled:
            typeof saved.memoryEnabled === 'boolean'
              ? saved.memoryEnabled
              : DEFAULT_STATE.memoryEnabled,
          autoLearnEnabled:
            typeof saved.autoLearnEnabled === 'boolean'
              ? saved.autoLearnEnabled
              : DEFAULT_STATE.autoLearnEnabled,
        };
      },
    }
  )
);
