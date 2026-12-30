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
}

export function buildAvenSystemPrompt({
  enabled,
  tone,
  userName,
  customInstructions,
}: BuildPersonaOptions): string | undefined {
  if (!enabled) {
    const customOnly = customInstructions?.trim();
    return customOnly ? customOnly : undefined;
  }

  const cleanName = userName?.trim();
  const isNamedUser = Boolean(cleanName && cleanName.toLowerCase() !== 'guest');

  const lines: string[] = [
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
  ];

  if (isNamedUser) {
    lines.push(
      '',
      `The user's name is ${cleanName}. Use their name occasionally and naturally (such as in greetings or moments of encouragement), never forcibly in every reply.`
    );
  }

  const extra = customInstructions?.trim();
  if (extra) {
    lines.push('', 'Additional user preferences:', extra);
  }

  return lines.join('\n');
}
