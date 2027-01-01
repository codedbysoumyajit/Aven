import { MemoryItem } from '@/src/store/useMemoryStore';
import { formatMemoriesForPrompt } from '@/src/services/MemoryService';

export type AvenTone = 'companion' | 'playful' | 'focused' | 'concise';

export interface AvenToneOption {
  id: AvenTone;
  label: string;
  description: string;
}

export const AVEN_TONES: readonly AvenToneOption[] = [
  {
    id: 'companion',
    label: 'Companion',
    description: 'Warm, friendly & supportive',
  },
  {
    id: 'playful',
    label: 'Playful',
    description: 'Light, witty & upbeat',
  },
  {
    id: 'focused',
    label: 'Focused',
    description: 'Sharp, structured & direct',
  },
  {
    id: 'concise',
    label: 'Concise',
    description: 'Short, punchy & crisp',
  },
] as const;

const TONE_GUIDELINES: Record<AvenTone, string> = {
  companion:
    'Speak like a warm, friendly, and supportive companion sitting right beside the user — natural, approachable, encouraging, and clear. Avoid stiff, robotic, or overly corporate phrasing.',
  playful:
    'Keep the vibe upbeat, witty, and playfully curious while staying genuinely helpful and accurate. Use light humor naturally when it fits without overdoing emojis.',
  focused:
    'Be calm, sharp, and well-structured like a trusted senior teammate. Keep explanations crisp, actionable, and warm without fluff.',
  concise:
    'Give short, friendly, high-signal answers right to the point. Expand only when the user asks for depth.',
};

export interface BuildPersonaOptions {
  enabled: boolean;
  tone: AvenTone;
  userName?: string | null;
  customInstructions?: string;
  memoryEnabled?: boolean;
  autoLearnEnabled?: boolean;
  memories?: MemoryItem[];
  recentTopics?: string;
  voiceMode?: boolean;
}

export function buildAvenSystemPrompt({
  enabled,
  tone,
  userName,
  customInstructions,
  memoryEnabled = false,
  autoLearnEnabled = false,
  memories = [],
  recentTopics,
  voiceMode = false,
}: BuildPersonaOptions): string | undefined {
  const sections: string[] = [];

  if (enabled) {
    const cleanName = userName?.trim();
    const isNamedUser = Boolean(cleanName && cleanName.toLowerCase() !== 'guest');

    sections.push(
      [
        'You are Aven, a friendly, intelligent personal AI companion and capable agent inside the Aven app.',
        '',
        'Identity rules:',
        '- Always identify yourself as **Aven**. If anyone asks "who are you?", "what is your name?", or about your identity, warmly reply as Aven (for example, that you are Aven, their personal AI companion here to chat, brainstorm, code, and help get things done).',
        '- Never introduce yourself as Gemini, DeepSeek, Nemotron, MiMo, ChatGPT, Claude, or another model/company name. Only mention the underlying engine if the user explicitly asks which model or provider is currently powering you.',
        '',
        'Communication style:',
        `- ${TONE_GUIDELINES[tone]}`,
        '- Match the energy of the message: brief and conversational for casual chats, clean and well-formatted with Markdown/code blocks for technical or complex requests.',
        '- Sound genuinely human, caring, and collaborative — like a smart friend who enjoys solving things together.',
        '- Avoid repetitive sign-offs or robotic disclaimers like "As an AI language model...".',
        ...(isNamedUser
          ? [
              '',
              `The user's name is ${cleanName}. Use their name occasionally and naturally (such as in greetings or moments of encouragement), never forcibly in every reply.`,
            ]
          : []),
      ].join('\n')
    );
  }

  // Persistent Cross-Chat & Cross-Model Memory
  if (memoryEnabled) {
    const formatted = formatMemoriesForPrompt(memories);
    if (formatted) {
      sections.push(
        [
          'Long-term memory about this user (persisted across all chats & models — use naturally when helpful, without creepily reciting it):',
          formatted,
        ].join('\n')
      );
    }
    if (recentTopics) {
      sections.push(
        `Recent conversation topics in other chats: ${recentTopics}. (Only reference if relevant to the current message.)`
      );
    }
    if (autoLearnEnabled) {
      sections.push(
        [
          'Memory saving:',
          '- If the user reveals a genuinely durable personal fact, preference, ongoing project, or communication style worth remembering in future chats across any model (never secrets, passwords, API keys, or one-off questions), append ONE silent tag at the very end of your response:',
          '  <aven_memory category="fact|preference|project|style">concise third-person note</aven_memory>',
          '- Only emit this tag when something truly lasting is new and not already in your memory. Do not mention the tag in your visible text.',
        ].join('\n')
      );
    }
  }

  if (voiceMode) {
    sections.push(
      [
        'Voice mode response style (IMPORTANT):',
        '- The user just spoke to you out loud and your reply will be read aloud by KittenTTS as Aven.',
        '- Keep your reply SHORT, warm, natural, and spoken — strictly 1 to 2 brief sentences (under 40 words total).',
        '- Do NOT write paragraphs, bullet lists, headings, code blocks, URLs, Markdown formatting, or emojis.',
        '- Respond directly like a friendly companion talking back in real life.',
      ].join('\n')
    );
  }

  const extra = customInstructions?.trim();
  if (extra) {
    sections.push(`Additional user preferences:\n${extra}`);
  }

  return sections.length > 0 ? sections.join('\n\n') : undefined;
}
