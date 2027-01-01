import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import SherpaOnnx, { TTS } from '@siteed/sherpa-onnx.rn';
import { AvenTone } from '@/src/config/persona';

const KITTEN_ARCHIVE_URL =
  'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kitten-nano-en-v0_8-int8.tar.bz2';
const LEXICON_URL =
  'https://huggingface.co/csukuangfj/kokoro-multi-lang-v1_0/resolve/main/lexicon-us-en.txt';

const ARCHIVE_BYTES = 31_220_690;
const LEXICON_BYTES = 5_956_885;
export const KITTEN_TTS_TOTAL_MB = Math.round((ARCHIVE_BYTES + LEXICON_BYTES) / 1_000_000);

export interface KittenVoice {
  id: number;
  name: string;
  vibe: string;
}

export const KITTEN_VOICES: readonly KittenVoice[] = [
  { id: 0, name: 'Bella', vibe: 'Warm & clear' },
  { id: 1, name: 'Bruno', vibe: 'Calm & deep' },
  { id: 2, name: 'Hugo', vibe: 'Steady & warm' },
  { id: 3, name: 'Jasper', vibe: 'Bright & upbeat' },
  { id: 4, name: 'Kiki', vibe: 'Playful & light' },
  { id: 5, name: 'Leo', vibe: 'Friendly & natural' },
  { id: 6, name: 'Luna', vibe: 'Soft & companion' },
  { id: 7, name: 'Rosie', vibe: 'Cheerful & crisp' },
] as const;

export const DEFAULT_KITTEN_VOICE_ID = 6; // Luna — warm, calm, futuristic Aven companion vibe

export function getSpeakingRateForTone(tone: AvenTone): number {
  switch (tone) {
    case 'playful':
      return 1.08;
    case 'concise':
      return 1.12;
    case 'focused':
      return 1.02;
    case 'companion':
    default:
      return 1.0;
  }
}

/**
 * Strips Markdown formatting and symbols so KittenTTS reads naturally.
 */
export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, 'I put the code on screen for you.')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~>]+/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface KittenDownloadProgress {
  progress: number; // 0..1
  stage: 'archive' | 'extract' | 'lexicon';
  label: string;
}

function getRootDir(): Directory {
  return new Directory(Paths.document, 'models', 'kitten-tts-en');
}

function findModelSubdir(root: Directory): Directory | null {
  try {
    if (!root.exists) return null;
    if (new File(root, 'model.int8.onnx').exists) return root;
    const entries = root.list();
    for (const entry of entries) {
      if (entry instanceof Directory && new File(entry, 'model.int8.onnx').exists) {
        return entry;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export class KittenTTSService {
  private static initialized = false;
  private static initPromise: Promise<void> | null = null;
  private static speaking = false;

  static isSupported(): boolean {
    return Platform.OS === 'android' || Platform.OS === 'ios';
  }

  static isSpeaking(): boolean {
    return this.speaking;
  }

  static isModelDownloaded(): boolean {
    if (!this.isSupported()) return false;
    const modelDir = findModelSubdir(getRootDir());
    if (!modelDir) return false;
    const required = ['model.int8.onnx', 'voices.bin', 'tokens.txt', 'lexicon-us-en.txt'];
    return required.every((name) => {
      const f = new File(modelDir, name);
      return f.exists && (f.size ?? 0) > 100;
    });
  }

  static async downloadModel(
    onProgress?: (info: KittenDownloadProgress) => void
  ): Promise<void> {
    if (!this.isSupported()) {
      throw new Error('On-device KittenTTS is supported on Android and iOS.');
    }

    const root = getRootDir();
    root.create({ intermediates: true, idempotent: true });

    const archiveFile = new File(Paths.cache, 'kitten-nano-en-v0_8-int8.tar.bz2');

    onProgress?.({
      progress: 0.05,
      stage: 'archive',
      label: 'Downloading KittenTTS voice…',
    });

    await File.downloadFileAsync(KITTEN_ARCHIVE_URL, archiveFile, { idempotent: true });

    onProgress?.({
      progress: 0.65,
      stage: 'extract',
      label: 'Extracting voice files…',
    });

    const extractResult = await SherpaOnnx.Archive.extractTarBz2(
      archiveFile.uri.replace(/^file:\/\//, ''),
      root.uri.replace(/^file:\/\//, '')
    );

    if (!extractResult.success) {
      throw new Error(extractResult.message ?? 'Failed to extract KittenTTS archive.');
    }

    try {
      if (archiveFile.exists) archiveFile.delete();
    } catch {
      // Non-fatal cache cleanup
    }

    const modelDir = findModelSubdir(root);
    if (!modelDir) {
      throw new Error('KittenTTS model files were not found after extraction.');
    }

    onProgress?.({
      progress: 0.82,
      stage: 'lexicon',
      label: 'Downloading English lexicon…',
    });

    const lexiconDest = new File(modelDir, 'lexicon-us-en.txt');
    await File.downloadFileAsync(LEXICON_URL, lexiconDest, { idempotent: true });

    onProgress?.({
      progress: 1,
      stage: 'lexicon',
      label: 'KittenTTS ready',
    });
  }

  static async deleteModel(): Promise<void> {
    await this.release();
    try {
      const root = getRootDir();
      if (root.exists) root.delete();
    } catch {
      // Ignore cleanup errors
    }
  }

  static async ensureInitialized(): Promise<void> {
    if (!this.isSupported()) {
      throw new Error('On-device KittenTTS is supported on Android and iOS.');
    }
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const modelDir = findModelSubdir(getRootDir());
      if (!modelDir || !this.isModelDownloaded()) {
        throw new Error('KittenTTS voice model is not downloaded yet.');
      }

      const res = await TTS.initialize({
        ttsModelType: 'kitten',
        modelDir: modelDir.uri,
        modelFile: 'model.int8.onnx',
        voicesFile: 'voices.bin',
        tokensFile: 'tokens.txt',
        lexiconFile: 'lexicon-us-en.txt',
        numThreads: 2,
      });

      if (!res.success) {
        throw new Error(res.error ?? 'Failed to initialize KittenTTS.');
      }
      this.initialized = true;
    })();

    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  static async speak(
    rawText: string,
    options?: {
      speakerId?: number;
      tone?: AvenTone;
      speakingRate?: number;
    }
  ): Promise<void> {
    const clean = cleanTextForSpeech(rawText);
    if (!clean) return;

    await this.ensureInitialized();
    await this.stop();

    const speakerId = options?.speakerId ?? DEFAULT_KITTEN_VOICE_ID;
    const speakingRate =
      options?.speakingRate ?? getSpeakingRateForTone(options?.tone ?? 'companion');

    this.speaking = true;
    try {
      const res = await TTS.generateSpeech(clean, {
        speakerId,
        speakingRate,
        playAudio: true,
      });
      if (!res.success) {
        throw new Error(res.error ?? 'Speech synthesis failed.');
      }
    } finally {
      this.speaking = false;
    }
  }

  static async stop(): Promise<void> {
    if (!this.speaking && !this.initialized) return;
    this.speaking = false;
    try {
      await TTS.stopSpeech();
    } catch {
      // Ignore stop errors
    }
  }

  static async release(): Promise<void> {
    await this.stop();
    if (!this.initialized) return;
    try {
      await TTS.release();
    } catch {
      // Ignore release errors
    } finally {
      this.initialized = false;
    }
  }
}
