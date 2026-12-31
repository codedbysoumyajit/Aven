import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ChatAttachment } from '@/src/store/useChatStore';
import { AttachmentKind, ModelCapabilities } from '@/src/config/models';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB
const MAX_DOC_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_TEXT_CHARS = 120_000;

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'yaml', 'yml', 'toml',
  'xml', 'html', 'htm', 'css', 'scss', 'js', 'jsx', 'mjs', 'cjs',
  'ts', 'tsx', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'kts', 'swift',
  'c', 'h', 'cpp', 'hpp', 'cs', 'php', 'sql', 'sh', 'bash', 'zsh',
  'env', 'ini', 'cfg', 'conf', 'log', 'gradle', 'dockerfile',
]);

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getExtension(name: string): string {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function isTextFileAsset(name: string, mimeType?: string): boolean {
  const mime = (mimeType ?? '').toLowerCase();
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    mime === 'application/javascript' ||
    mime === 'application/typescript' ||
    mime === 'application/x-yaml' ||
    mime === 'application/csv'
  ) {
    return true;
  }
  return TEXT_EXTENSIONS.has(getExtension(name));
}

function inferMimeType(name: string, fallback: string, provided?: string): string {
  if (provided && provided !== 'application/octet-stream') return provided;
  const ext = getExtension(name);
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'mp4':
      return 'video/mp4';
    case 'mov':
      return 'video/quicktime';
    case 'webm':
      return 'video/webm';
    case 'pdf':
      return 'application/pdf';
    case 'mp3':
      return 'audio/mpeg';
    case 'wav':
      return 'audio/wav';
    case 'm4a':
      return 'audio/mp4';
    case 'ogg':
      return 'audio/ogg';
    default:
      return fallback;
  }
}

function checkSize(size: number | undefined, limit: number, label: string) {
  if (size && size > limit) {
    throw new Error(
      `${label} is too large (${formatBytes(size)}). Maximum supported size is ${formatBytes(limit)}.`
    );
  }
}

async function readUriAsBase64(uri: string): Promise<string> {
  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result ?? '');
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  return await new File(uri).base64();
}

async function readUriAsText(uri: string): Promise<string> {
  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    return (await res.text()).slice(0, MAX_TEXT_CHARS);
  }
  return (await new File(uri).text()).slice(0, MAX_TEXT_CHARS);
}

export class AttachmentService {
  static async pickFromCamera(): Promise<ChatAttachment | null> {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        throw new Error('Camera permission is required to take a photo.');
      }
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.72,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) return null;
    const asset = result.assets[0];
    checkSize(asset.fileSize, MAX_IMAGE_BYTES, 'Photo');

    const name = asset.fileName ?? `photo-${Date.now()}.jpg`;
    const mimeType = inferMimeType(name, 'image/jpeg', asset.mimeType);
    const base64 = asset.base64 ?? (await readUriAsBase64(asset.uri));

    return {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'image',
      name,
      mimeType,
      uri: asset.uri,
      size: asset.fileSize,
      base64,
    };
  }

  static async pickImage(): Promise<ChatAttachment | null> {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        throw new Error('Photo library permission is required to attach images.');
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.72,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) return null;
    const asset = result.assets[0];
    checkSize(asset.fileSize, MAX_IMAGE_BYTES, 'Image');

    const name = asset.fileName ?? `image-${Date.now()}.jpg`;
    const mimeType = inferMimeType(name, 'image/jpeg', asset.mimeType);
    const base64 = asset.base64 ?? (await readUriAsBase64(asset.uri));

    return {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'image',
      name,
      mimeType,
      uri: asset.uri,
      size: asset.fileSize,
      base64,
    };
  }

  static async pickVideo(): Promise<ChatAttachment | null> {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        throw new Error('Media library permission is required to attach videos.');
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 0.7,
    });

    if (result.canceled || !result.assets?.[0]) return null;
    const asset = result.assets[0];
    checkSize(asset.fileSize, MAX_VIDEO_BYTES, 'Video');

    const name = asset.fileName ?? `video-${Date.now()}.mp4`;
    const mimeType = inferMimeType(name, 'video/mp4', asset.mimeType);
    const base64 = await readUriAsBase64(asset.uri);

    return {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'video',
      name,
      mimeType,
      uri: asset.uri,
      size: asset.fileSize,
      base64,
    };
  }

  static async pickDocument(
    capabilities: ModelCapabilities
  ): Promise<ChatAttachment | null> {
    const pickerTypes = capabilities.document
      ? ['application/pdf', 'text/*', 'application/json', '*/*']
      : ['text/*', 'application/json', 'application/xml', '*/*'];

    const result = await DocumentPicker.getDocumentAsync({
      type: pickerTypes,
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled || !result.assets?.[0]) return null;
    const asset = result.assets[0];
    const name = asset.name || `document-${Date.now()}`;
    const mimeType = inferMimeType(name, 'application/octet-stream', asset.mimeType);

    if (isTextFileAsset(name, mimeType)) {
      const textContent = await readUriAsText(asset.uri);
      return {
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'textFile',
        name,
        mimeType: mimeType.startsWith('text/') ? mimeType : 'text/plain',
        uri: asset.uri,
        size: asset.size,
        textContent,
      };
    }

    if (mimeType === 'application/pdf' || getExtension(name) === 'pdf') {
      if (!capabilities.document) {
        throw new Error(
          'This model only supports plain text/code files. Switch to Gemini for PDFs.'
        );
      }
      checkSize(asset.size, MAX_DOC_BYTES, 'Document');
      const base64 = await readUriAsBase64(asset.uri);
      return {
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'document',
        name,
        mimeType: 'application/pdf',
        uri: asset.uri,
        size: asset.size,
        base64,
      };
    }

    throw new Error(
      capabilities.document
        ? 'Unsupported file type. Pick a PDF, text, markdown, CSV, JSON, or code file.'
        : 'Unsupported file type for this model. Pick a text, markdown, CSV, JSON, or code file.'
    );
  }

  static async pickAudio(): Promise<ChatAttachment | null> {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['audio/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled || !result.assets?.[0]) return null;
    const asset = result.assets[0];
    checkSize(asset.size, MAX_AUDIO_BYTES, 'Audio file');

    const name = asset.name || `audio-${Date.now()}.mp3`;
    const mimeType = inferMimeType(name, 'audio/mpeg', asset.mimeType);
    const base64 = await readUriAsBase64(asset.uri);

    return {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'audio',
      name,
      mimeType,
      uri: asset.uri,
      size: asset.size,
      base64,
    };
  }

  static async hydrateAttachment(att: ChatAttachment): Promise<ChatAttachment> {
    if (att.kind === 'textFile') {
      if (att.textContent !== undefined) return att;
      try {
        const textContent = await readUriAsText(att.uri);
        return { ...att, textContent };
      } catch {
        return att;
      }
    }

    if (att.base64) return att;
    try {
      const base64 = await readUriAsBase64(att.uri);
      return { ...att, base64 };
    } catch {
      return att;
    }
  }

  static getKindLabel(kind: AttachmentKind): string {
    switch (kind) {
      case 'image':
        return 'Image';
      case 'video':
        return 'Video';
      case 'document':
        return 'PDF';
      case 'textFile':
        return 'File';
      case 'audio':
        return 'Audio';
    }
  }
}
