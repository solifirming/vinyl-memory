import { describe, expect, it } from 'vitest';
import {
  handleGetAlbum,
  handlePublish,
  type HandlerContext,
} from '../functions/lib/handlers';
import { InMemoryStorageAdapter } from '../functions/lib/storage/memoryAdapter';
import { ApiError } from '../functions/lib/types';

// 1x1 合法 PNG base64
const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function makeCtx(storage = new InMemoryStorageAdapter()): HandlerContext {
  return {
    storage,
    adminSecret: 'test-admin-secret-value',
    publicOrigin: 'https://vinyl.srzf.asia',
    now: () => new Date('2026-11-26T12:00:00.000Z'),
  };
}

function makeSampleAlbum() {
  return {
    themeId: 'walnut' as const,
    title: '给你的秋日黑胶',
    subtitle: '2026 纪念版',
    dateLabel: '2026.11.26',
    catalogNo: 'VM-01',
    coverDataUrl: TINY_PNG_DATA_URL,
    photos: [
      {
        id: 'p-1',
        imageDataUrl: TINY_PNG_DATA_URL,
        caption: '第一次一起逛唱片店',
        dateLabel: '10.18',
      },
    ],
    audioMode: 'builtin' as const,
    builtinTrackId: 'warm-guitar' as const,
    sideBTitle: '写给你的长信',
    sideBLetter: '希望每次放上唱针，都能想起那天傍晚的风。',
    sideBPasscode: null,
  };
}

describe('publishFlow', () => {
  it('redeems unused code, supports idempotent retry, and rejects second requestId', async () => {
    const storage = new InMemoryStorageAdapter();
    await storage.putCode('ABCDEFGH', {
      status: 'unused',
      createdAt: '2026-11-26T10:00:00.000Z',
    });
    const ctx = makeCtx(storage);

    const first = await handlePublish(
      {
        code: 'abcd-efgh',
        requestId: 'req-uuid-12345678',
        album: makeSampleAlbum(),
      },
      ctx,
    );

    expect(first.status).toBe(200);
    const body1 = first.body as {
      slug: string;
      url: string;
      editToken: string;
      editsRemaining: number;
      idempotent: boolean;
    };
    expect(body1.idempotent).toBe(false);
    expect(body1.editsRemaining).toBe(3);
    expect(body1.url).toBe(`https://vinyl.srzf.asia/r/${body1.slug}`);
    expect(body1.editToken).toHaveLength(6);

    // 同一 requestId 超时重放应幂等找回原 slug 和 editToken
    const retry = await handlePublish(
      {
        code: 'ABCD-EFGH',
        requestId: 'req-uuid-12345678',
        album: makeSampleAlbum(),
      },
      ctx,
    );
    const body2 = retry.body as typeof body1;
    expect(body2.idempotent).toBe(true);
    expect(body2.slug).toBe(body1.slug);
    expect(body2.editToken).toBe(body1.editToken);

    // 不同 requestId 再用同一码应拒绝
    await expect(
      handlePublish(
        {
          code: 'ABCD-EFGH',
          requestId: 'req-uuid-99999999',
          album: makeSampleAlbum(),
        },
        ctx,
      ),
    ).rejects.toMatchObject({ code: 'CODE_ALREADY_USED', status: 409 });

    const pub = await handleGetAlbum(body1.slug, ctx);
    expect(pub.status).toBe(200);
  });

  it('preserves unused code and rolls back partial writes when storage fails mid-publish', async () => {
    const storage = new InMemoryStorageAdapter();
    await storage.putCode('WXYZ2345', {
      status: 'unused',
      createdAt: '2026-11-26T10:00:00.000Z',
    });
    storage.failOnPutCode = true;

    const ctx = makeCtx(storage);
    await expect(
      handlePublish(
        {
          code: 'WXYZ-2345',
          requestId: 'req-fail-12345678',
          album: makeSampleAlbum(),
        },
        ctx,
      ),
    ).rejects.toBeInstanceOf(ApiError);

    // 码必须保持 unused，且专辑未残留
    const codeState = await storage.getCode('WXYZ2345');
    expect(codeState?.status).toBe('unused');
    expect(storage.albums.size).toBe(0);
  });
});
