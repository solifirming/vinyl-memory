import type {
  AlbumDraft,
  EditableAlbumResponse,
  ErrorCode,
  PublicAlbum,
  PublishSuccessResponse,
} from '../types/album';
import { normalizeCodeInput, normalizeEditTokenInput } from './codeFormat';

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  INVALID_CODE: '兑换码无效，请核对小红书订单发卡内容（注意不含数字 0 和 1）',
  CODE_ALREADY_USED: '该兑换码已被使用，如需重发链接请联系卖家核对订单',
  PAYLOAD_TOO_LARGE: '照片或音频体积超出限制，请减少照片张数或压缩音频后重试',
  INVALID_MEDIA_TYPE: '不支持该媒体格式，图片请选 JPG/PNG/WebP，音频请选 MP3/M4A/WAV/WebM/OGG',
  ALBUM_NOT_FOUND: '该唱片不存在或已下架',
  PASSCODE_INCORRECT: '纪念日密码不正确，请重试',
  EDIT_UNAUTHORIZED: '修改码不正确，请核对发布成功页保存的 6 位修改码',
  EDIT_EXPIRED: '已超过发布后 7 天自助修改期，当前内容已永久封存',
  NO_EDITS_LEFT: '3 次自助修改机会已全部用完',
  RATE_LIMITED: '操作过于频繁，请稍候几十秒再试',
  INTERNAL_ERROR: '服务暂时繁忙，请保留当前草稿稍后再试（草稿已自动保存在本地）',
};

export function mapErrorMessage(code: string | undefined, serverMessage?: string): string {
  if (code && code in ERROR_MESSAGES) {
    return serverMessage || ERROR_MESSAGES[code as ErrorCode];
  }
  return serverMessage || ERROR_MESSAGES.INTERNAL_ERROR;
}

export class ApiClientError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, status: number, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiClientError('INTERNAL_ERROR', 0, '网络连接异常，请检查网络后重试（本地草稿已保留）');
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const errObj =
      data && typeof data === 'object' && 'error' in data
        ? (data as { error?: { code?: string; message?: string } }).error
        : undefined;
    const code = (errObj?.code as ErrorCode | undefined) ?? 'INTERNAL_ERROR';
    const message = mapErrorMessage(code, errObj?.message);
    throw new ApiClientError(code, res.status, message);
  }

  return data as T;
}

function buildAlbumPayload(draft: AlbumDraft, includePasscode: boolean) {
  return {
    themeId: draft.themeId,
    title: draft.title,
    subtitle: draft.subtitle,
    dateLabel: draft.dateLabel,
    catalogNo: draft.catalogNo,
    coverDataUrl: draft.coverDataUrl,
    photos: draft.photos,
    audioMode: draft.audioMode,
    builtinTrackId: draft.builtinTrackId,
    sideBTitle: draft.sideBTitle,
    sideBLetter: draft.sideBLetter,
    sideBPasscode: includePasscode ? draft.sideBPasscode || null : undefined,
  };
}

function extractAudioUpload(draft: AlbumDraft) {
  if (draft.audioMode === 'builtin' || !draft.customAudioDataUrl) {
    return null;
  }
  const base64 = draft.customAudioDataUrl.includes('base64,')
    ? draft.customAudioDataUrl.split('base64,')[1]
    : draft.customAudioDataUrl;
  return {
    mimeType: draft.customAudioMimeType || 'audio/mpeg',
    base64,
  };
}

export async function publishAlbum(
  code: string,
  requestId: string,
  draft: AlbumDraft,
): Promise<PublishSuccessResponse> {
  return requestJson<PublishSuccessResponse>('/api/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: normalizeCodeInput(code),
      requestId,
      album: buildAlbumPayload(draft, true),
      audio: extractAudioUpload(draft),
    }),
  });
}

export async function fetchAlbum(slug: string, cacheBust?: string): Promise<PublicAlbum> {
  const query = cacheBust ? `?v=${encodeURIComponent(cacheBust)}` : '';
  return requestJson<PublicAlbum>(`/api/album/${encodeURIComponent(slug)}${query}`);
}

export async function unlockSideB(
  slug: string,
  passcode: string,
): Promise<{ letter: string }> {
  return requestJson<{ letter: string }>(
    `/api/album/${encodeURIComponent(slug)}/unlock`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    },
  );
}

export async function createEditSession(
  slug: string,
  editToken: string,
): Promise<EditableAlbumResponse> {
  return requestJson<EditableAlbumResponse>(
    `/api/album/${encodeURIComponent(slug)}/edit-session`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ editToken: normalizeEditTokenInput(editToken) }),
    },
  );
}

export async function updateAlbum(
  slug: string,
  editToken: string,
  draft: AlbumDraft,
  options: {
    audioAction: 'keep' | 'replace' | 'remove';
    passcodeAction: 'keep' | 'set' | 'clear';
  },
): Promise<{
  slug: string;
  editsRemaining: number;
  editExpiresAt: string;
  updatedAt: string;
}> {
  return requestJson(`/api/album/${encodeURIComponent(slug)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      editToken: normalizeEditTokenInput(editToken),
      album: buildAlbumPayload(draft, options.passcodeAction === 'set'),
      audioAction: options.audioAction,
      audio: options.audioAction === 'replace' ? extractAudioUpload(draft) : null,
      passcodeAction: options.passcodeAction,
    }),
  });
}

export function buildCustomAudioUrl(slug: string, audioVersion: number): string {
  return `/api/audio/${encodeURIComponent(slug)}?v=${audioVersion}`;
}
