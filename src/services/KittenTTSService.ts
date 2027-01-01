import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import SherpaOnnx, { TTS } from '@siteed/sherpa-onnx.rn';
import { AvenTone } from '@/src/config/persona';

// Upgraded from nano-int8 (15M, sluggish & slurred words) to full-precision
// KittenTTS Mini v0.8 (80M FP32) for crisp, natural articulation.
const KITTEN_ARCHIVE_URL =
  'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kitten-mini-en-v0_8.tar.bz2';
const LEXICON_URL =
  'https://huggingface.co/csukuangfj/kokoro-multi-lang-v1_0/resolve/main/lexicon-us-en.txt';

const ARCHIVE_BYTES = 67_550_000;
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

export const DEFAULT_KITTEN_VOICE_ID = 6; // Luna — warm, calm, futuristic Aven vibe
export const DEFAULT_VOICE_SPEED = 1.22; // Natural lively pace for KittenTTS v0.8

export function getSpeakingRateForTone(
  tone: AvenTone,
  baseSpeed: number = DEFAULT_VOICE_SPEED
): number {
  const offset =
    tone === 'playful'
      ? 0.05
      : tone === 'concise'
        ? 0.08
        : tone === 'focused'
          ? 0.02
          : 0;
  return Math.min(1.6, Math.max(0.85, baseSpeed + offset));
}

/**
 * Normalizes LLM text so KittenTTS's US English lexicon matches contractions,
 * symbols, and punctuation reliably without silently dropping words.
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
    // Normalize smart/curly quotes & dashes so lexicon lookup matches contractions
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, ', ')
    .replace(/\u2026/g, '.')
    // Expand common symbols & tech abbreviations for clearer pronunciation
    .replace(/&/g, ' and ')
    .replace(/%/g, ' percent')
    .replace(/\bAI\b/g, 'A I')
    .replace(/\bAPI\b/g, 'A P I')
    .replace(/\bUI\b/g, 'U I')
    .replace(/\bNPU\b/g, 'N P U')
    .replace(/\bGPU\b/g, 'G P U')
    .replace(/\bCPU\b/g, 'C P U')
    .replace(/\bTTS\b/g, 'T T S')
    .replace(/\bASR\b/g, 'A S R')
    .replace(/[*_~>]+/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface KittenDownloadProgress {
  progress: number; // 0..1
  stage: 'archive' | 'extract' | 'lexicon';
  label: string;
}

function getRootDir(): Directory {
  return new Directory(Paths.document, 'models', 'kitten-mini-en-v0_8');
}

function cleanupLegacyKittenDir() {
  try {
    const legacy = new Directory(Paths.document, 'models', 'kitten-tts-en');
    if (legacy.exists) legacy.delete();
  } catch {
    // Best-effort cleanup of older nano INT8 pack
  }
}

function findModelSubdir(root: Directory): Directory | null {
  try {
    if (!root.exists) return null;
    if (new File(root, 'model.onnx').exists) return root;
    for (const entry of root.list()) {
      if (entry instanceof Directory && new File(entry, 'model.onnx').exists) {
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
    const required = ['model.onnx', 'voices.bin', 'tokens.txt', 'lexicon-us-en.txt'];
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

    cleanupLegacyKittenDir();

    const root = getRootDir();
    root.create({ intermediates: true, idempotent: true });

    const archiveFile = new File(Paths.cache, 'kitten-mini-en-v0_8.tar.bz2');

    onProgress?.({
      progress: 0.05,
      stage: 'archive',
      label: 'Downloading KittenTTS Mini…',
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
      // Non-fatal cleanup
    }

    const modelDir = findModelSubdir(root);
    if (!modelDir) {
      throw new Error('KittenTTS Mini model files were not found after extraction.');
    }

    onProgress?.({
      progress: 0.84,
      stage: 'lexicon',
      label: 'Downloading English lexicon…',
    });

    const lexiconDest = new File(modelDir, 'lexicon-us-en.txt');
    await File.downloadFileAsync(LEXICON_URL, lexiconDest, { idempotent: true });

    onProgress?.({
      progress: 1,
      stage: 'lexicon',
      label: 'KittenTTS Mini ready',
    });
  }

  static async deleteModel(): Promise<void> {
    await this.release();
    cleanupLegacyKittenDir();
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
      cleanupLegacyKittenDir();
      const modelDir = findModelSubdir(getRootDir());
      if (!modelDir || !this.isModelDownloaded()) {
        throw new Error('KittenTTS Mini voice model is not downloaded yet.');
      }

      // TtsModels.kt does not forward `provider` to OfflineTtsModelConfig;
      // KittenTTS runs on CPU using 4 threads.
      const res = await TTS.initialize({
        ttsModelType: 'kitten',
        modelDir: modelDir.uri,
        modelFile: 'model.onnx',
        voicesFile: 'voices.bin',
        tokensFile: 'tokens.txt',
        lexiconFile: 'lexicon-us-en.txt',
        numThreads: 4,
      });
      if (res.success) {
        this.initialized = true;
        return;
      }
      throw new Error(res.error ?? 'Failed to initialize KittenTTS Mini.');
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
      baseSpeed?: number;
      speakingRate?: number;
    }
  ): Promise<void> {
    const clean = cleanTextForSpeech(rawText);
    if (!clean) return;

    await this.ensureInitialized();
    await this.stop();

    const speakerId = options?.speakerId ?? DEFAULT_KITTEN_VOICE_ID;
    const speakingRate =
      options?.speakingRate ??
      getSpeakingRateForTone(options?.tone ?? 'companion', options?.baseSpeed);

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
