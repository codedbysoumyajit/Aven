import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import SherpaOnnx, { ASR } from '@siteed/sherpa-onnx.rn';

// Moonshine v2 Tiny EN (quantized, ~30 MB) — dramatically better accuracy,
// punctuation, and capitalization than 2023 Zipformer 20M, and fast on-device.
const MOONSHINE_ARCHIVE_URL =
  'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-moonshine-tiny-en-quantized-2026-02-27.tar.bz2';

export const TINY_ASR_TOTAL_BYTES = 29_900_000;
export const TINY_ASR_TOTAL_MB = 30;

export type AccelerationMode = 'auto' | 'nnapi' | 'cpu';

export interface TinyASRDownloadProgress {
  progress: number; // 0..1
  stage: 'archive' | 'extract';
  label: string;
}

const B64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Pure-JS base64 16-bit signed little-endian PCM decoder -> Float32Array [-1, 1].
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
  return Math.min(1, Math.max(0, (rms - 0.006) * 6.5));
}

function getRootDir(): Directory {
  return new Directory(Paths.document, 'models', 'moonshine-v2-tiny-en');
}

function findModelSubdir(root: Directory): Directory | null {
  try {
    if (!root.exists) return null;
    if (new File(root, 'encoder_model.ort').exists) return root;
    for (const entry of root.list()) {
      if (entry instanceof Directory && new File(entry, 'encoder_model.ort').exists) {
        return entry;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function cleanupLegacyAsrDirs() {
  for (const name of ['tinyasr-en', 'zipformer-stream-en-20m']) {
    try {
      const legacy = new Directory(Paths.document, 'models', name);
      if (legacy.exists) legacy.delete();
    } catch {
      // Best-effort cleanup
    }
  }
}

export class TinyASRService {
  private static initialized = false;
  private static initPromise: Promise<void> | null = null;
  private static activeProvider: 'nnapi' | 'cpu' | null = null;
  private static configuredAcceleration: AccelerationMode = 'auto';

  static isSupported(): boolean {
    return Platform.OS === 'android' || Platform.OS === 'ios';
  }

  static getActiveProvider(): 'nnapi' | 'cpu' | null {
    return this.activeProvider;
  }

  static isModelDownloaded(): boolean {
    if (!this.isSupported()) return false;
    const modelDir = findModelSubdir(getRootDir());
    if (!modelDir) return false;
    const required = ['encoder_model.ort', 'decoder_model_merged.ort', 'tokens.txt'];
    return required.every((name) => {
      const f = new File(modelDir, name);
      return f.exists && (f.size ?? 0) > 512;
    });
  }

  static async downloadModel(
    onProgress?: (info: TinyASRDownloadProgress) => void
  ): Promise<void> {
    if (!this.isSupported()) {
      throw new Error('On-device speech recognition is supported on Android and iOS.');
    }

    cleanupLegacyAsrDirs();

    const root = getRootDir();
    root.create({ intermediates: true, idempotent: true });

    const archiveFile = new File(Paths.cache, 'moonshine-tiny-en-v2.tar.bz2');

    onProgress?.({
      progress: 0.08,
      stage: 'archive',
      label: 'Downloading Moonshine v2…',
    });

    await File.downloadFileAsync(MOONSHINE_ARCHIVE_URL, archiveFile, {
      idempotent: true,
    });

    onProgress?.({
      progress: 0.72,
      stage: 'extract',
      label: 'Extracting speech model…',
    });

    const extractResult = await SherpaOnnx.Archive.extractTarBz2(
      archiveFile.uri.replace(/^file:\/\//, ''),
      root.uri.replace(/^file:\/\//, '')
    );

    if (!extractResult.success) {
      throw new Error(extractResult.message ?? 'Failed to extract Moonshine v2 archive.');
    }

    try {
      if (archiveFile.exists) archiveFile.delete();
    } catch {
      // Non-fatal cleanup
    }

    if (!this.isModelDownloaded()) {
      throw new Error('Moonshine v2 model files were missing after extraction.');
    }

    onProgress?.({
      progress: 1,
      stage: 'extract',
      label: 'Speech model ready',
    });
  }

  static async deleteModel(): Promise<void> {
    await this.release();
    cleanupLegacyAsrDirs();
    try {
      const dir = getRootDir();
      if (dir.exists) dir.delete();
    } catch {
      // Ignore cleanup errors
    }
  }

  static async ensureInitialized(
    acceleration: AccelerationMode = 'auto'
  ): Promise<'nnapi' | 'cpu'> {
    if (!this.isSupported()) {
      throw new Error('On-device speech recognition is supported on Android and iOS.');
    }

    if (
      this.initialized &&
      this.activeProvider &&
      this.configuredAcceleration === acceleration
    ) {
      return this.activeProvider;
    }

    if (this.initialized && this.configuredAcceleration !== acceleration) {
      await this.release();
    }

    if (this.initPromise) {
      await this.initPromise;
      return this.activeProvider ?? 'cpu';
    }

    this.initPromise = (async () => {
      cleanupLegacyAsrDirs();
      const modelDir = findModelSubdir(getRootDir());
      if (!modelDir || !this.isModelDownloaded()) {
        throw new Error('Speech model is not downloaded yet.');
      }

      const tryProviders: ('nnapi' | 'cpu')[] =
        acceleration === 'cpu'
          ? ['cpu']
          : Platform.OS === 'android'
            ? ['nnapi', 'cpu']
            : ['cpu'];

      let lastError: unknown = null;

      for (const provider of tryProviders) {
        try {
          const result = await ASR.initialize({
            modelDir: modelDir.uri,
            modelType: 'moonshine',
            streaming: false,
            // ASRHandler.kt forwards the raw provider string to OfflineModelConfig.provider
            // and libonnxruntime.so exports NNAPI, though the JS union only lists 'cpu' | 'gpu'.
            provider: provider as unknown as 'cpu' | 'gpu',
            numThreads: 4,
            decodingMethod: 'greedy_search',
            modelFiles: {
              encoder: 'encoder_model.ort',
              mergedDecoder: 'decoder_model_merged.ort',
              tokens: 'tokens.txt',
            },
          });

          if (result.success) {
            this.initialized = true;
            this.activeProvider = provider;
            this.configuredAcceleration = acceleration;
            return;
          }
          lastError = new Error(result.error ?? `Failed with provider ${provider}`);
        } catch (err) {
          lastError = err;
        }
      }

      throw lastError ?? new Error('Failed to initialize speech engine.');
    })();

    try {
      await this.initPromise;
      return this.activeProvider ?? 'cpu';
    } finally {
      this.initPromise = null;
    }
  }

  static async transcribeSamples(
    samples: number[],
    sampleRate = 16000,
    acceleration: AccelerationMode = 'auto'
  ): Promise<string> {
    if (samples.length < sampleRate * 0.25) return '';
    await this.ensureInitialized(acceleration);
    const res = await ASR.recognizeFromSamples(sampleRate, samples);
    if (!res.success) {
      throw new Error(res.error ?? 'Speech recognition failed.');
    }
    return (res.text ?? '').trim();
  }

  static async transcribeFile(
    fileUri: string,
    acceleration: AccelerationMode = 'auto'
  ): Promise<string> {
    await this.ensureInitialized(acceleration);
    const res = await ASR.recognizeFromFile(fileUri);
    if (!res.success) {
      throw new Error(res.error ?? 'Speech file transcription failed.');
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
      this.activeProvider = null;
    }
  }
}
