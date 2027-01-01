import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { ASR } from '@siteed/sherpa-onnx.rn';

const MODEL_BASE_URL =
  'https://huggingface.co/csukuangfj/sherpa-onnx-tiny-asr-zipformer-en-int8/resolve/main';

export interface TinyASRFileSpec {
  name: string;
  approxBytes: number;
  label: string;
}

export const TINY_ASR_FILES: readonly TinyASRFileSpec[] = [
  { name: 'encoder.int8.onnx', approxBytes: 63_830_000, label: 'encoder' },
  { name: 'decoder.int8.onnx', approxBytes: 2_130_000, label: 'decoder' },
  { name: 'joiner.int8.onnx', approxBytes: 2_690_000, label: 'joiner' },
  { name: 'tokens.txt', approxBytes: 40_000, label: 'vocabulary' },
] as const;

export const TINY_ASR_TOTAL_BYTES = TINY_ASR_FILES.reduce(
  (sum, f) => sum + f.approxBytes,
  0
);

export const TINY_ASR_TOTAL_MB = Math.round(TINY_ASR_TOTAL_BYTES / 1_000_000);

export interface TinyASRDownloadProgress {
  progress: number; // 0..1
  fileIndex: number; // 1..4
  totalFiles: number;
  fileLabel: string;
}

const B64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Pure-JS base64 16-bit signed little-endian PCM decoder -> Float32Array [-1, 1].
 * Works on Hermes/Android/iOS/Web without requiring Node Buffer.
 */
export function base64Pcm16ToFloat32(base64: string): Float32Array {
  const clean = base64.replace(/=+$/, '');
  const byteLength = Math.floor((clean.length * 3) / 4);
  const bytes = new Uint8Array(byteLength);

  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const enc1 = B64_CHARS.indexOf(clean[i] ?? 'A');
    const enc2 = B64_CHARS.indexOf(clean[i + 1] ?? 'A');
    const enc3 = B64_CHARS.indexOf(clean[i + 2] ?? 'A');
    const enc4 = B64_CHARS.indexOf(clean[i + 3] ?? 'A');

    const b1 = (enc1 << 2) | (enc2 >> 4);
    const b2 = ((enc2 & 15) << 4) | (enc3 >> 2);
    const b3 = ((enc3 & 3) << 6) | (enc4 & 63);

    if (p < byteLength) bytes[p++] = b1;
    if (i + 2 < clean.length && p < byteLength) bytes[p++] = b2;
    if (i + 3 < clean.length && p < byteLength) bytes[p++] = b3;
  }

  const sampleCount = Math.floor(bytes.length / 2);
  const output = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    const lo = bytes[i * 2] ?? 0;
    const hi = bytes[i * 2 + 1] ?? 0;
    const raw = (hi << 8) | lo;
    output[i] = (raw > 32767 ? raw - 65536 : raw) / 32768;
  }
  return output;
}

/** Computes a normalized visual audio level in [0, 1] from PCM samples. */
export function computeAudioLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  const step = Math.max(1, Math.floor(samples.length / 256));
  let count = 0;
  for (let i = 0; i < samples.length; i += step) {
    const s = samples[i] ?? 0;
    sumSq += s * s;
    count += 1;
  }
  const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
  // Speech typically sits around RMS 0.02..0.22; map cleanly into [0, 1]
  return Math.min(1, Math.max(0, (rms - 0.006) * 6.5));
}

function getModelDir(): Directory {
  return new Directory(Paths.document, 'models', 'tinyasr-en');
}

export class TinyASRService {
  private static initialized = false;
  private static initPromise: Promise<void> | null = null;

  static isSupported(): boolean {
    return Platform.OS === 'android' || Platform.OS === 'ios';
  }

  static isModelDownloaded(): boolean {
    if (!this.isSupported()) return false;
    try {
      const dir = getModelDir();
      if (!dir.exists) return false;
      return TINY_ASR_FILES.every((spec) => {
        const file = new File(dir, spec.name);
        return file.exists && (file.size ?? 0) > 1024;
      });
    } catch {
      return false;
    }
  }

  static async downloadModel(
    onProgress?: (info: TinyASRDownloadProgress) => void
  ): Promise<void> {
    if (!this.isSupported()) {
      throw new Error('On-device TinyASR is supported on Android and iOS.');
    }

    const dir = getModelDir();
    dir.create({ intermediates: true, idempotent: true });

    let completedBytes = 0;
    for (let idx = 0; idx < TINY_ASR_FILES.length; idx++) {
      const spec = TINY_ASR_FILES[idx]!;
      const destination = new File(dir, spec.name);

      onProgress?.({
        progress: completedBytes / TINY_ASR_TOTAL_BYTES,
        fileIndex: idx + 1,
        totalFiles: TINY_ASR_FILES.length,
        fileLabel: spec.label,
      });

      const url = `${MODEL_BASE_URL}/${spec.name}`;
      await File.downloadFileAsync(url, destination, { idempotent: true });

      completedBytes += spec.approxBytes;
      onProgress?.({
        progress: Math.min(1, completedBytes / TINY_ASR_TOTAL_BYTES),
        fileIndex: idx + 1,
        totalFiles: TINY_ASR_FILES.length,
        fileLabel: spec.label,
      });
    }
  }

  static async deleteModel(): Promise<void> {
    await this.release();
    try {
      const dir = getModelDir();
      if (dir.exists) {
        dir.delete();
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  static async ensureInitialized(): Promise<void> {
    if (!this.isSupported()) {
      throw new Error('On-device TinyASR is supported on Android and iOS.');
    }
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      if (!this.isModelDownloaded()) {
        throw new Error('TinyASR model is not downloaded yet.');
      }

      const dir = getModelDir();
      const result = await ASR.initialize({
        modelDir: dir.uri,
        modelType: 'zipformer',
        streaming: false,
        numThreads: 2,
        decodingMethod: 'greedy_search',
        modelFiles: {
          encoder: 'encoder.int8.onnx',
          decoder: 'decoder.int8.onnx',
          joiner: 'joiner.int8.onnx',
          tokens: 'tokens.txt',
        },
      });

      if (!result.success) {
        throw new Error(result.error ?? 'Failed to initialize TinyASR engine.');
      }
      this.initialized = true;
    })();

    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  static async transcribeSamples(
    samples: number[],
    sampleRate = 16000
  ): Promise<string> {
    if (samples.length < 1600) return '';
    await this.ensureInitialized();
    const res = await ASR.recognizeFromSamples(sampleRate, samples);
    if (!res.success) {
      throw new Error(res.error ?? 'TinyASR transcription failed.');
    }
    return (res.text ?? '').trim();
  }

  static async transcribeFile(fileUri: string): Promise<string> {
    await this.ensureInitialized();
    const res = await ASR.recognizeFromFile(fileUri);
    if (!res.success) {
      throw new Error(res.error ?? 'TinyASR file transcription failed.');
    }
    return (res.text ?? '').trim();
  }

  static async release(): Promise<void> {
    if (!this.initialized) return;
    try {
      await ASR.release();
    } catch {
      // Ignore release errors
    } finally {
      this.initialized = false;
    }
  }
}
