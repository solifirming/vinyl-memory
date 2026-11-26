import {
  ALLOWED_AUDIO_MIMES,
  ALLOWED_IMAGE_MIMES,
  AUDIO_MODES,
  BUILTIN_TRACK_IDS,
  MAX_ALBUM_BYTES,
  MAX_AUDIO_BYTES,
  MAX_CAPTION_LEN,
  MAX_CATALOG_LEN,
  MAX_DATE_LEN,
  MAX_LETTER_LEN,
  MAX_PHOTOS,
  MAX_SUBTITLE_LEN,
  MAX_TITLE_LEN,
  MIN_PHOTOS,
  THEME_IDS,
} from './constants';
import {
  ApiError,
  type AlbumInput,
  type AudioUploadInput,
  type PhotoCardInput,
} from './types';

const utf8Encoder = new TextEncoder();

export function measureUtf8Bytes(value: string): number {
  return utf8Encoder.encode(value).byteLength;
}

export function assertAlbumSizeWithinLimit(serializedJson: string): void {
  if (measureUtf8Bytes(serializedJson) > MAX_ALBUM_BYTES) {
    throw new ApiError(
      413,
      'PAYLOAD_TOO_LARGE',
      '专辑图文总体积超过 1.8 MB 上限，请适当减少照片张数',
    );
  }
}

export function decodeBase64(base64Str: string): Uint8Array {
  const cleaned = base64Str.replace(/\s+/g, '');
  if (!cleaned || !/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
    throw new ApiError(415, 'INVALID_MEDIA_TYPE', '媒体数据编码格式无效');
  }
  let binary: string;
  try {
    binary = atob(cleaned);
  } catch {
    throw new ApiError(415, 'INVALID_MEDIA_TYPE', '媒体数据无法解码');
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function matchesMagicImage(mime: string, bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  if (mime === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (mime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

export function validateImageDataUrl(dataUrl: string, label: string): string {
  if (typeof dataUrl !== 'string') {
    throw new ApiError(415, 'INVALID_MEDIA_TYPE', `${label}格式无效`);
  }
  const match = dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    throw new ApiError(415, 'INVALID_MEDIA_TYPE', `${label}必须为 Base64 DataURL`);
  }
  const mime = match[1].toLowerCase();
  if (!(ALLOWED_IMAGE_MIMES as readonly string[]).includes(mime)) {
    throw new ApiError(
      415,
      'INVALID_MEDIA_TYPE',
      `${label}仅支持 WebP / JPEG / PNG 格式`,
    );
  }
  const bytes = decodeBase64(match[2]);
  if (bytes.byteLength === 0 || bytes.byteLength > 600_000) {
    throw new ApiError(413, 'PAYLOAD_TOO_LARGE', `${label}单张体积过大`);
  }
  if (!matchesMagicImage(mime, bytes)) {
    throw new ApiError(415, 'INVALID_MEDIA_TYPE', `${label}文件头与声明类型不符`);
  }
  return `data:${mime};base64,${match[2].replace(/\s+/g, '')}`;
}

function normalizeAudioMime(rawMime: string): string {
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-m4a') return 'audio/mp4';
  return base;
}

function matchesMagicAudio(mime: string, bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  if (mime === 'audio/mpeg') {
    const isId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
    const isFrameSync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
    return isId3 || isFrameSync;
  }
  if (mime === 'audio/wav') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x41 &&
      bytes[10] === 0x56 &&
      bytes[11] === 0x45
    );
  }
  if (mime === 'audio/ogg') {
    return (
      bytes[0] === 0x4f &&
      bytes[1] === 0x67 &&
      bytes[2] === 0x67 &&
      bytes[3] === 0x53
    );
  }
  if (mime === 'audio/webm') {
    return (
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    );
  }
  if (mime === 'audio/mp4') {
    return (
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70
    );
  }
  return false;
}

export function decodeAndValidateAudio(audio: AudioUploadInput): {
  bytes: Uint8Array;
  contentType: string;
} {
  if (!audio || typeof audio.mimeType !== 'string' || typeof audio.base64 !== 'string') {
    throw new ApiError(415, 'INVALID_MEDIA_TYPE', '音频上传载荷格式无效');
  }
  const baseMime = audio.mimeType.split(';')[0].trim().toLowerCase();
  if (!(ALLOWED_AUDIO_MIMES as readonly string[]).includes(baseMime)) {
    throw new ApiError(
      415,
      'INVALID_MEDIA_TYPE',
      '不支持的音频格式，仅支持 MP3 / M4A / WAV / WebM / OGG',
    );
  }
  const stripped = audio.base64.includes('base64,')
    ? audio.base64.split('base64,')[1]
    : audio.base64;
  const bytes = decodeBase64(stripped);
  if (bytes.byteLength === 0) {
    throw new ApiError(415, 'INVALID_MEDIA_TYPE', '音频文件内容为空');
  }
  if (bytes.byteLength > MAX_AUDIO_BYTES) {
    throw new ApiError(413, 'PAYLOAD_TOO_LARGE', '自定义音频大小超过 1.5 MB 上限');
  }
  const canonicalMime = normalizeAudioMime(baseMime);
  if (!matchesMagicAudio(canonicalMime, bytes)) {
    throw new ApiError(415, 'INVALID_MEDIA_TYPE', '音频文件头与声明格式不符');
  }
  return { bytes, contentType: canonicalMime };
}

function sanitizeText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

export function validateAlbumInput(raw: unknown): AlbumInput {
  if (!raw || typeof raw !== 'object') {
    throw new ApiError(400, 'INVALID_CODE', '专辑内容不能为空');
  }
  const input = raw as Record<string, unknown>;

  const themeId = input.themeId;
  if (typeof themeId !== 'string' || !(THEME_IDS as readonly string[]).includes(themeId)) {
    throw new ApiError(400, 'INVALID_MEDIA_TYPE', '主题参数无效');
  }

  const title = sanitizeText(input.title, MAX_TITLE_LEN);
  if (!title) {
    throw new ApiError(400, 'INVALID_MEDIA_TYPE', '请填写唱片专辑标题');
  }

  const subtitle = sanitizeText(input.subtitle, MAX_SUBTITLE_LEN);
  const dateLabel = sanitizeText(input.dateLabel, MAX_DATE_LEN);
  const catalogNo = sanitizeText(input.catalogNo, MAX_CATALOG_LEN, 'SIDE-A 01');
  const coverDataUrl = validateImageDataUrl(String(input.coverDataUrl ?? ''), '专辑封面');

  if (!Array.isArray(input.photos)) {
    throw new ApiError(400, 'INVALID_MEDIA_TYPE', '回忆照片列表格式无效');
  }
  if (input.photos.length < MIN_PHOTOS || input.photos.length > MAX_PHOTOS) {
    throw new ApiError(
      input.photos.length > MAX_PHOTOS ? 413 : 400,
      input.photos.length > MAX_PHOTOS ? 'PAYLOAD_TOO_LARGE' : 'INVALID_MEDIA_TYPE',
      `回忆照片数量须在 ${MIN_PHOTOS} 到 ${MAX_PHOTOS} 张之间`,
    );
  }

  const photos: PhotoCardInput[] = input.photos.map((p, idx) => {
    const item = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    return {
      id: sanitizeText(item.id, 32, `photo-${idx + 1}`),
      imageDataUrl: validateImageDataUrl(
        String(item.imageDataUrl ?? ''),
        `第 ${idx + 1} 张回忆照片`,
      ),
      caption: sanitizeText(item.caption, MAX_CAPTION_LEN),
      dateLabel: sanitizeText(item.dateLabel, MAX_DATE_LEN),
    };
  });

  const audioMode = input.audioMode;
  if (typeof audioMode !== 'string' || !(AUDIO_MODES as readonly string[]).includes(audioMode)) {
    throw new ApiError(400, 'INVALID_MEDIA_TYPE', '音频模式无效');
  }

  const builtinTrackId = input.builtinTrackId;
  if (
    typeof builtinTrackId !== 'string' ||
    !(BUILTIN_TRACK_IDS as readonly string[]).includes(builtinTrackId)
  ) {
    throw new ApiError(400, 'INVALID_MEDIA_TYPE', '内置氛围音乐选项无效');
  }

  const sideBTitle = sanitizeText(input.sideBTitle, MAX_TITLE_LEN, '写给你的 B 面');
  const sideBLetter =
    typeof input.sideBLetter === 'string'
      ? input.sideBLetter.trim().slice(0, MAX_LETTER_LEN)
      : '';

  let sideBPasscode: string | null = null;
  if (input.sideBPasscode !== undefined && input.sideBPasscode !== null && input.sideBPasscode !== '') {
    const rawPass = String(input.sideBPasscode).trim();
    if (!/^\d{4}$/.test(rawPass)) {
      throw new ApiError(400, 'INVALID_MEDIA_TYPE', 'B 面密码锁必须为 4 位纯数字');
    }
    sideBPasscode = rawPass;
  }

  return {
    themeId: themeId as AlbumInput['themeId'],
    title,
    subtitle,
    dateLabel,
    catalogNo,
    coverDataUrl,
    photos,
    audioMode: audioMode as AlbumInput['audioMode'],
    builtinTrackId: builtinTrackId as AlbumInput['builtinTrackId'],
    sideBTitle,
    sideBLetter,
    sideBPasscode,
  };
}
