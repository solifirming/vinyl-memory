import { describe, expect, it } from 'vitest';
import {
  handleAdminSetPassphrase,
  handlePublish,
  type HandlerContext,
} from '../functions/lib/handlers';
import { InMemoryStorageAdapter } from '../functions/lib/storage/memoryAdapter';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function makeAlbum() {
  return {
    themeId: 'walnut' as const,
    title: '通用口令发布唱片',
    subtitle: '测试',
    dateLabel: '2026.11.27',
    catalogNo: 'VM-10',
    coverDataUrl: TINY_PNG_DATA_URL,
    photos: [
      {
        id: 'p-1',
        imageDataUrl: TINY_PNG_DATA_URL,
        caption: '测试图',
        dateLabel: '11.27',
      },
    ],
    audioMode: 'builtin' as const,
    builtinTrackId: 'warm-guitar' as const,
    sideBTitle: 'B 面',
    sideBLetter: '长信',
    sideBPasscode: null,
  };
}

describe('passphraseFlow', () => {
  it('allows publishing via active passphrase with daily limit, idempotency, and rotation', async () => {
    const storage = new InMemoryStorageAdapter();
    const ctx: HandlerContext = {
      storage,
      adminSecret: 'admin-secret',
      publicOrigin: 'https://vinyl.srzf.asia',
      now: () => new Date('2026-11-27T04:00:00.000Z'), // 北京时间 12:00
    };

    // 非法鉴权被拒
    await expect(
      handleAdminSetPassphrase('Bearer wrong', { passphrase: 'VINYL2026' }, ctx),
    ).rejects.toMatchObject({ code: 'EDIT_UNAUTHORIZED', status: 401 });

    // 设置通用口令，每日限额 2 次
    const setRes = await handleAdminSetPassphrase(
      'Bearer admin-secret',
      { passphrase: 'vinyl-2026', dailyLimit: 2, enabled: true },
      ctx,
    );
    expect(setRes.status).toBe(200);
    expect((setRes.body as { passphrase: string }).passphrase).toBe('VINYL2026');

    // 第 1 单成功
    const p1 = await handlePublish(
      { code: 'vinyl 2026', requestId: 'req-pass-11111111', album: makeAlbum() },
      ctx,
    );
    expect(p1.status).toBe(200);
    const { slug: slug1, editToken: token1 } = p1.body as {
      slug: string;
      editToken: string;
    };

    // 同 requestId 幂等重放不消耗第 2 次名额
    const p1Retry = await handlePublish(
      { code: 'VINYL2026', requestId: 'req-pass-11111111', album: makeAlbum() },
      ctx,
    );
    expect((p1Retry.body as { idempotent: boolean; slug: string; editToken: string }).idempotent).toBe(true);
    expect((p1Retry.body as { slug: string }).slug).toBe(slug1);
    expect((p1Retry.body as { editToken: string }).editToken).toBe(token1);

    // 第 2 单成功
    const p2 = await handlePublish(
      { code: 'VINYL2026', requestId: 'req-pass-22222222', album: makeAlbum() },
      ctx,
    );
    expect(p2.status).toBe(200);

    // 第 3 单触及当日限额 2，被 429 拦截
    await expect(
      handlePublish(
        { code: 'VINYL2026', requestId: 'req-pass-33333333', album: makeAlbum() },
        ctx,
      ),
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', status: 429 });

    // 管理员轮换新口令后，旧口令立即失效
    await handleAdminSetPassphrase(
      'Bearer admin-secret',
      { passphrase: 'AUTUMN88', dailyLimit: 10, enabled: true },
      ctx,
    );
    await expect(
      handlePublish(
        { code: 'VINYL2026', requestId: 'req-pass-44444444', album: makeAlbum() },
        ctx,
      ),
    ).rejects.toMatchObject({ code: 'INVALID_CODE', status: 400 });

    const p3 = await handlePublish(
      { code: 'autumn88', requestId: 'req-pass-55555555', album: makeAlbum() },
      ctx,
    );
    expect(p3.status).toBe(200);
  });
});
