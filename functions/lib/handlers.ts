import {
  EDIT_WINDOW_MS,
  INITIAL_EDITS,
  MAX_ADMIN_CODE_BATCH,
  SLUG_ALPHABET,
  SLUG_LENGTH,
} from './constants';
import {
  constantTimeEqual,
  createSaltedHash,
  deriveEditToken,
  formatRedeemCode,
  generateRedeemCode,
  generateSlug,
  normalizeRedeemCode,
  verifySaltedHash,
} from './crypto';
import type { StorageAdapter } from './storage/adapter';
import {
  ApiError,
  type CodeRecord,
  type EditableAlbumView,
  type PublicAlbumView,
  type PublishRequestBody,
  type StoredAlbumRecord,
  type StoredAudio,
  type UpdateAlbumRequestBody,
} from './types';
import {
  assertAlbumSizeWithinLimit,
  decodeAndValidateAudio,
  validateAlbumInput,
} from './validation';

export interface HandlerContext {
  storage: StorageAdapter;
  adminSecret: string;
  publicOrigin: string;
  now?: () => Date;
}

export interface HandlerResponse {
  status: number;
  headers: Record<string, string>;
  body?: unknown;
  rawBody?: ArrayBuffer | Uint8Array | string;
}

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

function isValidSlug(slug: string): boolean {
  if (typeof slug !== 'string' || slug.length !== SLUG_LENGTH) return false;
  for (const ch of slug) {
    if (!SLUG_ALPHABET.includes(ch)) return false;
  }
  return true;
}

function assertAdminAuth(authHeader: string | null, adminSecret: string): void {
  if (!adminSecret) {
    throw new ApiError(500, 'INTERNAL_ERROR', '服务端未配置管理密钥');
  }
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'EDIT_UNAUTHORIZED', '缺少管理鉴权凭证');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!constantTimeEqual(token, adminSecret)) {
    throw new ApiError(401, 'EDIT_UNAUTHORIZED', '管理鉴权凭证无效');
  }
}

async function allocateUniqueSlug(storage: StorageAdapter): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const candidate = generateSlug();
    const existing = await storage.getAlbum(candidate);
    if (!existing) return candidate;
  }
  throw new ApiError(500, 'INTERNAL_ERROR', '生成唯一专辑编号失败，请重试');
}

function toPublicAlbum(record: StoredAlbumRecord): PublicAlbumView {
  return {
    slug: record.slug,
    themeId: record.themeId,
    title: record.title,
    subtitle: record.subtitle,
    dateLabel: record.dateLabel,
    catalogNo: record.catalogNo,
    coverDataUrl: record.coverDataUrl,
    photos: record.photos,
    audioMode: record.audioMode,
    builtinTrackId: record.builtinTrackId,
    hasCustomAudio: record.hasCustomAudio,
    audioVersion: record.audioVersion,
    sideBTitle: record.sideBTitle,
    hasSideBPasscode: record.hasSideBPasscode,
    sideBLetter: record.hasSideBPasscode ? null : record.sideBLetter,
    editExpiresAt: record.editExpiresAt,
    createdAt: record.createdAt,
  };
}

function toEditableAlbum(record: StoredAlbumRecord): EditableAlbumView {
  return {
    slug: record.slug,
    themeId: record.themeId,
    title: record.title,
    subtitle: record.subtitle,
    dateLabel: record.dateLabel,
    catalogNo: record.catalogNo,
    coverDataUrl: record.coverDataUrl,
    photos: record.photos,
    audioMode: record.audioMode,
    builtinTrackId: record.builtinTrackId,
    hasCustomAudio: record.hasCustomAudio,
    audioVersion: record.audioVersion,
    sideBTitle: record.sideBTitle,
    sideBLetter: record.sideBLetter,
    hasSideBPasscode: record.hasSideBPasscode,
    editsRemaining: record.editsRemaining,
    editExpiresAt: record.editExpiresAt,
  };
}

function normalizeEditTokenInput(token: unknown): string {
  if (typeof token !== 'string') return '';
  return token.replace(/[\s-]+/g, '').toUpperCase();
}

function parseByteRange(
  rangeHeader: string,
  totalLength: number,
): { start: number; end: number } | null {
  const match = rangeHeader.trim().match(/^bytes=(\d*)-(\d*)$/i);
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return null;

  let start: number;
  let end: number;

  if (!rawStart) {
    const suffixLen = Number.parseInt(rawEnd, 10);
    if (!Number.isFinite(suffixLen) || suffixLen <= 0) return null;
    start = Math.max(0, totalLength - suffixLen);
    end = totalLength - 1;
  } else {
    start = Number.parseInt(rawStart, 10);
    end = rawEnd ? Number.parseInt(rawEnd, 10) : totalLength - 1;
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
    end = Math.min(end, totalLength - 1);
  }

  if (start < 0 || start > end || start >= totalLength) return null;
  return { start, end };
}

function getBeijingDateKey(now: Date): string {
  const utc8 = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return utc8.toISOString().slice(0, 10);
}

async function tryRecoverIdempotentPublish(
  slug: string,
  requestId: string,
  ctx: HandlerContext,
): Promise<HandlerResponse | null> {
  const existingAlbum = await ctx.storage.getAlbum(slug);
  if (!existingAlbum || existingAlbum.editsRemaining !== INITIAL_EDITS) {
    return null;
  }
  const recoveredToken = await deriveEditToken(
    ctx.adminSecret,
    existingAlbum.slug,
    requestId,
  );
  const matches = await verifySaltedHash(
    recoveredToken,
    existingAlbum.editTokenSalt,
    existingAlbum.editTokenHash,
  );
  if (!matches) return null;

  return {
    status: 200,
    headers: NO_STORE_HEADERS,
    body: {
      slug: existingAlbum.slug,
      url: `${ctx.publicOrigin.replace(/\/+$/, '')}/r/${existingAlbum.slug}`,
      editToken: recoveredToken,
      editExpiresAt: existingAlbum.editExpiresAt,
      editsRemaining: existingAlbum.editsRemaining,
      idempotent: true,
    },
  };
}

export async function handlePublish(
  rawBody: unknown,
  ctx: HandlerContext,
): Promise<HandlerResponse> {
  if (!ctx.adminSecret) {
    throw new ApiError(500, 'INTERNAL_ERROR', '服务端密钥配置缺失');
  }
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Partial<PublishRequestBody>;
  const rawInput = typeof body.code === 'string' ? body.code.replace(/[\s-]+/g, '').toUpperCase() : '';
  if (!rawInput) {
    throw new ApiError(400, 'INVALID_CODE', '请输入兑换码或通用口令');
  }
  const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
  if (requestId.length < 8 || requestId.length > 100) {
    throw new ApiError(400, 'INVALID_CODE', '缺少有效的请求幂等标识 requestId');
  }

  const now = ctx.now ? ctx.now() : new Date();
  const passphraseCfg = await ctx.storage.getPassphraseConfig();
  const isPassphraseMode = Boolean(
    passphraseCfg &&
      passphraseCfg.enabled &&
      constantTimeEqual(rawInput, passphraseCfg.passphrase),
  );

  let normalizedCode = '';
  let codeRecord: CodeRecord | null = null;
  let dateKey = '';
  let currentUsage = 0;

  if (isPassphraseMode && passphraseCfg) {
    const existingSlug = await ctx.storage.getPassphraseRequest(requestId);
    if (existingSlug) {
      const recovered = await tryRecoverIdempotentPublish(existingSlug, requestId, ctx);
      if (recovered) return recovered;
    }
    dateKey = getBeijingDateKey(now);
    currentUsage = await ctx.storage.getPassphraseUsage(dateKey);
    if (currentUsage >= passphraseCfg.dailyLimit) {
      throw new ApiError(
        429,
        'RATE_LIMITED',
        '今日通用口令核销名额已满，请联系卖家更换或明日再试',
      );
    }
  } else {
    normalizedCode = normalizeRedeemCode(String(body.code ?? ''));
    codeRecord = await ctx.storage.getCode(normalizedCode);
    if (!codeRecord) {
      throw new ApiError(
        400,
        'INVALID_CODE',
        '兑换码无效，请核对小红书订单发卡内容（注意不含数字 0 和 1）',
      );
    }
    if (codeRecord.status === 'used') {
      if (codeRecord.requestId === requestId && codeRecord.slug) {
        const recovered = await tryRecoverIdempotentPublish(codeRecord.slug, requestId, ctx);
        if (recovered) return recovered;
      }
      throw new ApiError(
        409,
        'CODE_ALREADY_USED',
        '该兑换码已被使用，如需重发链接请联系卖家核对订单',
      );
    }
  }

  const albumInput = validateAlbumInput(body.album);
  let storedAudio: StoredAudio | null = null;
  if (albumInput.audioMode !== 'builtin') {
    if (!body.audio) {
      throw new ApiError(400, 'INVALID_MEDIA_TYPE', '选择自定义音频模式时请上传或录制音频');
    }
    const decoded = decodeAndValidateAudio(body.audio);
    const bufferCopy = decoded.bytes.slice().buffer;
    storedAudio = {
      bytes: bufferCopy,
      contentType: decoded.contentType,
      byteLength: decoded.bytes.byteLength,
    };
  }

  const nowIso = now.toISOString();
  const editExpiresAt = new Date(now.getTime() + EDIT_WINDOW_MS).toISOString();
  const slug = await allocateUniqueSlug(ctx.storage);
  const editToken = await deriveEditToken(ctx.adminSecret, slug, requestId);
  const editSalted = await createSaltedHash(editToken);

  let sideBPasscodeSalt: string | undefined;
  let sideBPasscodeHash: string | undefined;
  const hasSideBPasscode = Boolean(albumInput.sideBPasscode);
  if (albumInput.sideBPasscode) {
    const hashed = await createSaltedHash(albumInput.sideBPasscode);
    sideBPasscodeSalt = hashed.salt;
    sideBPasscodeHash = hashed.hash;
  }

  const albumRecord: StoredAlbumRecord = {
    slug,
    themeId: albumInput.themeId,
    title: albumInput.title,
    subtitle: albumInput.subtitle,
    dateLabel: albumInput.dateLabel,
    catalogNo: albumInput.catalogNo,
    coverDataUrl: albumInput.coverDataUrl,
    photos: albumInput.photos,
    audioMode: albumInput.audioMode,
    builtinTrackId: albumInput.builtinTrackId,
    hasCustomAudio: storedAudio !== null,
    audioVersion: storedAudio !== null ? 1 : 0,
    sideBTitle: albumInput.sideBTitle,
    sideBLetter: albumInput.sideBLetter,
    hasSideBPasscode,
    sideBPasscodeSalt,
    sideBPasscodeHash,
    editTokenSalt: editSalted.salt,
    editTokenHash: editSalted.hash,
    editsRemaining: INITIAL_EDITS,
    editExpiresAt,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  assertAlbumSizeWithinLimit(JSON.stringify(albumRecord));

  let audioWritten = false;
  let albumWritten = false;

  try {
    if (storedAudio) {
      await ctx.storage.putAudio(slug, storedAudio);
      audioWritten = true;
    }
    await ctx.storage.putAlbum(slug, albumRecord);
    albumWritten = true;

    if (isPassphraseMode) {
      await ctx.storage.putPassphraseRequest(requestId, slug);
      await ctx.storage.putPassphraseUsage(dateKey, currentUsage + 1);
    } else if (codeRecord) {
      const updatedCode: CodeRecord = {
        status: 'used',
        slug,
        requestId,
        createdAt: codeRecord.createdAt,
        usedAt: nowIso,
      };
      await ctx.storage.putCode(normalizedCode, updatedCode);
    }
  } catch (err) {
    if (albumWritten) {
      await ctx.storage.deleteAlbum(slug).catch(() => undefined);
    }
    if (audioWritten) {
      await ctx.storage.deleteAudio(slug).catch(() => undefined);
    }
    if (err instanceof ApiError) throw err;
    throw new ApiError(500, 'INTERNAL_ERROR', '保存唱片失败，兑换码未被消耗，请稍后重试');
  }

  return {
    status: 200,
    headers: NO_STORE_HEADERS,
    body: {
      slug,
      url: `${ctx.publicOrigin.replace(/\/+$/, '')}/r/${slug}`,
      editToken,
      editExpiresAt,
      editsRemaining: INITIAL_EDITS,
      idempotent: false,
    },
  };
}

export async function handleGetAlbum(
  slug: string,
  ctx: HandlerContext,
): Promise<HandlerResponse> {
  if (!isValidSlug(slug)) {
    throw new ApiError(404, 'ALBUM_NOT_FOUND', '该唱片不存在或已下架');
  }
  const record = await ctx.storage.getAlbum(slug);
  if (!record) {
    throw new ApiError(404, 'ALBUM_NOT_FOUND', '该唱片不存在或已下架');
  }

  const nowMs = (ctx.now ? ctx.now() : new Date()).getTime();
  const isExpiredEditWindow = nowMs > Date.parse(record.editExpiresAt);
  const cacheControl = isExpiredEditWindow
    ? 'public, max-age=86400, stale-while-revalidate=604800'
    : 'public, max-age=300, stale-while-revalidate=86400';

  return {
    status: 200,
    headers: {
      'Cache-Control': cacheControl,
    },
    body: toPublicAlbum(record),
  };
}

export async function handleUnlockSideB(
  slug: string,
  rawBody: unknown,
  ctx: HandlerContext,
): Promise<HandlerResponse> {
  if (!isValidSlug(slug)) {
    throw new ApiError(404, 'ALBUM_NOT_FOUND', '该唱片不存在或已下架');
  }
  const record = await ctx.storage.getAlbum(slug);
  if (!record) {
    throw new ApiError(404, 'ALBUM_NOT_FOUND', '该唱片不存在或已下架');
  }

  if (!record.hasSideBPasscode) {
    return {
      status: 200,
      headers: NO_STORE_HEADERS,
      body: { letter: record.sideBLetter },
    };
  }

  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as { passcode?: unknown };
  const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
  if (!/^\d{4}$/.test(passcode)) {
    throw new ApiError(403, 'PASSCODE_INCORRECT', '纪念日密码不正确，请重试');
  }

  const ok = await verifySaltedHash(
    passcode,
    record.sideBPasscodeSalt ?? '',
    record.sideBPasscodeHash ?? '',
  );
  if (!ok) {
    throw new ApiError(403, 'PASSCODE_INCORRECT', '纪念日密码不正确，请重试');
  }

  return {
    status: 200,
    headers: NO_STORE_HEADERS,
    body: { letter: record.sideBLetter },
  };
}

export async function handleGetAudio(
  slug: string,
  rangeHeader: string | null,
  ctx: HandlerContext,
): Promise<HandlerResponse> {
  if (!isValidSlug(slug)) {
    throw new ApiError(404, 'ALBUM_NOT_FOUND', '音频不存在或已下架');
  }
  const audio = await ctx.storage.getAudio(slug);
  if (!audio) {
    throw new ApiError(404, 'ALBUM_NOT_FOUND', '音频不存在或已下架');
  }

  const total = audio.bytes.byteLength;
  const baseHeaders: Record<string, string> = {
    'Content-Type': audio.contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
  };

  if (rangeHeader) {
    const parsed = parseByteRange(rangeHeader, total);
    if (!parsed) {
      return {
        status: 416,
        headers: {
          ...baseHeaders,
          'Content-Range': `bytes */${total}`,
        },
        rawBody: '',
      };
    }
    const slice = audio.bytes.slice(parsed.start, parsed.end + 1);
    return {
      status: 206,
      headers: {
        ...baseHeaders,
        'Content-Range': `bytes ${parsed.start}-${parsed.end}/${total}`,
        'Content-Length': String(slice.byteLength),
      },
      rawBody: slice,
    };
  }

  return {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(total),
    },
    rawBody: audio.bytes,
  };
}

async function assertEditableRecord(
  slug: string,
  rawToken: unknown,
  ctx: HandlerContext,
): Promise<StoredAlbumRecord> {
  if (!isValidSlug(slug)) {
    throw new ApiError(404, 'ALBUM_NOT_FOUND', '该唱片不存在或已下架');
  }
  const record = await ctx.storage.getAlbum(slug);
  if (!record) {
    throw new ApiError(404, 'ALBUM_NOT_FOUND', '该唱片不存在或已下架');
  }

  const token = normalizeEditTokenInput(rawToken);
  const authorized = await verifySaltedHash(
    token,
    record.editTokenSalt,
    record.editTokenHash,
  );
  if (!authorized) {
    throw new ApiError(401, 'EDIT_UNAUTHORIZED', '修改码不正确，请核对发布成功页保存的 6 位修改码');
  }

  const nowMs = (ctx.now ? ctx.now() : new Date()).getTime();
  if (nowMs > Date.parse(record.editExpiresAt)) {
    throw new ApiError(403, 'EDIT_EXPIRED', '已超过发布后 7 天自助修改期，当前内容已永久封存');
  }
  if (record.editsRemaining <= 0) {
    throw new ApiError(403, 'NO_EDITS_LEFT', '3 次自助修改机会已全部用完');
  }

  return record;
}

export async function handleCreateEditSession(
  slug: string,
  rawBody: unknown,
  ctx: HandlerContext,
): Promise<HandlerResponse> {
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as { editToken?: unknown };
  const record = await assertEditableRecord(slug, body.editToken, ctx);
  return {
    status: 200,
    headers: NO_STORE_HEADERS,
    body: toEditableAlbum(record),
  };
}

export async function handleUpdateAlbum(
  slug: string,
  rawBody: unknown,
  ctx: HandlerContext,
): Promise<HandlerResponse> {
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Partial<UpdateAlbumRequestBody>;
  const existing = await assertEditableRecord(slug, body.editToken, ctx);

  const albumInput = validateAlbumInput(body.album);
  const audioAction = body.audioAction ?? (body.audio ? 'replace' : 'keep');

  let nextHasCustomAudio = existing.hasCustomAudio;
  let nextAudioVersion = existing.audioVersion;
  let newAudioToPut: StoredAudio | null = null;
  let shouldDeleteAudio = false;

  if (albumInput.audioMode === 'builtin') {
    if (existing.hasCustomAudio) {
      shouldDeleteAudio = true;
      nextHasCustomAudio = false;
      nextAudioVersion = existing.audioVersion + 1;
    }
  } else {
    if (audioAction === 'replace') {
      if (!body.audio) {
        throw new ApiError(400, 'INVALID_MEDIA_TYPE', '替换自定义音频时请先上传或录制新音频');
      }
      const decoded = decodeAndValidateAudio(body.audio);
      newAudioToPut = {
        bytes: decoded.bytes.slice().buffer,
        contentType: decoded.contentType,
        byteLength: decoded.bytes.byteLength,
      };
      nextHasCustomAudio = true;
      nextAudioVersion = existing.audioVersion + 1;
    } else if (audioAction === 'keep') {
      if (!existing.hasCustomAudio) {
        throw new ApiError(400, 'INVALID_MEDIA_TYPE', '当前专辑尚无自定义音频，请先录制或上传音频');
      }
      nextHasCustomAudio = true;
    } else {
      throw new ApiError(400, 'INVALID_MEDIA_TYPE', '自定义音频模式下不可移除音频');
    }
  }

  let hasSideBPasscode = existing.hasSideBPasscode;
  let sideBPasscodeSalt = existing.sideBPasscodeSalt;
  let sideBPasscodeHash = existing.sideBPasscodeHash;
  const passcodeAction = body.passcodeAction ?? (albumInput.sideBPasscode ? 'set' : 'keep');

  if (passcodeAction === 'clear') {
    hasSideBPasscode = false;
    sideBPasscodeSalt = undefined;
    sideBPasscodeHash = undefined;
  } else if (passcodeAction === 'set') {
    if (!albumInput.sideBPasscode) {
      throw new ApiError(400, 'INVALID_MEDIA_TYPE', '请填写 4 位纯数字新密码');
    }
    const hashed = await createSaltedHash(albumInput.sideBPasscode);
    hasSideBPasscode = true;
    sideBPasscodeSalt = hashed.salt;
    sideBPasscodeHash = hashed.hash;
  }

  const nowIso = (ctx.now ? ctx.now() : new Date()).toISOString();
  const nextRecord: StoredAlbumRecord = {
    ...existing,
    themeId: albumInput.themeId,
    title: albumInput.title,
    subtitle: albumInput.subtitle,
    dateLabel: albumInput.dateLabel,
    catalogNo: albumInput.catalogNo,
    coverDataUrl: albumInput.coverDataUrl,
    photos: albumInput.photos,
    audioMode: albumInput.audioMode,
    builtinTrackId: albumInput.builtinTrackId,
    hasCustomAudio: nextHasCustomAudio,
    audioVersion: nextAudioVersion,
    sideBTitle: albumInput.sideBTitle,
    sideBLetter: albumInput.sideBLetter,
    hasSideBPasscode,
    sideBPasscodeSalt,
    sideBPasscodeHash,
    editsRemaining: existing.editsRemaining - 1,
    updatedAt: nowIso,
  };

  assertAlbumSizeWithinLimit(JSON.stringify(nextRecord));

  if (newAudioToPut) {
    await ctx.storage.putAudio(slug, newAudioToPut);
  }
  await ctx.storage.putAlbum(slug, nextRecord);
  if (shouldDeleteAudio) {
    await ctx.storage.deleteAudio(slug);
  }

  return {
    status: 200,
    headers: NO_STORE_HEADERS,
    body: {
      slug,
      editsRemaining: nextRecord.editsRemaining,
      editExpiresAt: nextRecord.editExpiresAt,
      updatedAt: nextRecord.updatedAt,
    },
  };
}

export async function handleAdminCreateCodes(
  authHeader: string | null,
  rawBody: unknown,
  ctx: HandlerContext,
): Promise<HandlerResponse> {
  assertAdminAuth(authHeader, ctx.adminSecret);

  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as {
    count?: unknown;
    format?: unknown;
  };
  const count = Number(body.count ?? 10);
  if (!Number.isInteger(count) || count < 1 || count > MAX_ADMIN_CODE_BATCH) {
    throw new ApiError(
      400,
      'INVALID_CODE',
      `单次生成数量必须为 1 到 ${MAX_ADMIN_CODE_BATCH} 之间的整数`,
    );
  }

  const format = body.format === 'txt' ? 'txt' : 'json';
  const nowIso = (ctx.now ? ctx.now() : new Date()).toISOString();
  const normalizedList: string[] = [];
  const formattedList: string[] = [];

  for (let i = 0; i < count; i++) {
    let code = '';
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateRedeemCode();
      const exists = await ctx.storage.getCode(candidate);
      if (!exists && !normalizedList.includes(candidate)) {
        code = candidate;
        break;
      }
    }
    if (!code) {
      throw new ApiError(500, 'INTERNAL_ERROR', '生成唯一兑换码失败，请重试');
    }
    await ctx.storage.putCode(code, {
      status: 'unused',
      createdAt: nowIso,
    });
    normalizedList.push(code);
    formattedList.push(formatRedeemCode(code));
  }

  if (format === 'txt') {
    return {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        'Content-Type': 'text/plain; charset=utf-8',
      },
      rawBody: `${formattedList.join('\n')}\n`,
    };
  }

  return {
    status: 200,
    headers: NO_STORE_HEADERS,
    body: {
      count: formattedList.length,
      codes: formattedList,
      rawCodes: normalizedList,
    },
  };
}

export async function handleAdminDeleteAlbum(
  authHeader: string | null,
  slug: string,
  ctx: HandlerContext,
): Promise<HandlerResponse> {
  assertAdminAuth(authHeader, ctx.adminSecret);
  if (!isValidSlug(slug)) {
    throw new ApiError(404, 'ALBUM_NOT_FOUND', '该唱片不存在');
  }
  const existingAlbum = await ctx.storage.getAlbum(slug);
  const existingAudio = await ctx.storage.getAudio(slug);
  if (!existingAlbum && !existingAudio) {
    throw new ApiError(404, 'ALBUM_NOT_FOUND', '该唱片不存在或已删除');
  }
  await ctx.storage.deleteAlbum(slug);
  await ctx.storage.deleteAudio(slug);

  return {
    status: 200,
    headers: NO_STORE_HEADERS,
    body: {
      deleted: true,
      slug,
    },
  };
}

export async function handleAdminSetPassphrase(
  authHeader: string | null,
  rawBody: unknown,
  ctx: HandlerContext,
): Promise<HandlerResponse> {
  assertAdminAuth(authHeader, ctx.adminSecret);

  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as {
    passphrase?: unknown;
    dailyLimit?: unknown;
    enabled?: unknown;
  };
  const enabled = body.enabled !== false;
  const rawPass =
    typeof body.passphrase === 'string'
      ? body.passphrase.replace(/[\s-]+/g, '').toUpperCase()
      : '';
  if (enabled && (rawPass.length < 4 || rawPass.length > 24 || !/^[A-Z0-9]+$/.test(rawPass))) {
    throw new ApiError(
      400,
      'INVALID_CODE',
      '通用口令须为 4 到 24 位字母或数字',
    );
  }

  const dailyLimit = Number(body.dailyLimit ?? 30);
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 500) {
    throw new ApiError(
      400,
      'INVALID_CODE',
      '每日限额必须为 1 到 500 之间的整数',
    );
  }

  const nowIso = (ctx.now ? ctx.now() : new Date()).toISOString();
  const record = {
    passphrase: rawPass,
    dailyLimit,
    enabled,
    updatedAt: nowIso,
  };
  await ctx.storage.putPassphraseConfig(record);

  return {
    status: 200,
    headers: NO_STORE_HEADERS,
    body: record,
  };
}
