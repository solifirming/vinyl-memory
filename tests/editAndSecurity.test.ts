import { describe, expect, it } from 'vitest';
import {
  handleCreateEditSession,
  handleGetAlbum,
  handlePublish,
  handleUnlockSideB,
  handleUpdateAlbum,
  type HandlerContext,
} from '../functions/lib/handlers';
import { InMemoryStorageAdapter } from '../functions/lib/storage/memoryAdapter';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function makeAlbum(passcode: string | null) {
  return {
    themeId: 'midnight' as const,
    title: '夜色专场黑胶',
    subtitle: '仅限 B 面密码可见',
    dateLabel: '2026.11.26',
    catalogNo: 'VM-09',
    coverDataUrl: TINY_PNG_DATA_URL,
    photos: [
      {
        id: 'p-1',
        imageDataUrl: TINY_PNG_DATA_URL,
        caption: '首张留影',
        dateLabel: '11.26',
      },
    ],
    audioMode: 'builtin' as const,
    builtinTrackId: 'late-piano' as const,
    sideBTitle: '秘密 B 面',
    sideBLetter: '这是受 4 位密码保护的私密长信正文。',
    sideBPasscode: passcode,
  };
}

describe('editAndSecurity', () => {
  it('hides side B letter when passcode-locked and unlocks only via /unlock', async () => {
    const storage = new InMemoryStorageAdapter();
    await storage.putCode('MNPR3456', {
      status: 'unused',
      createdAt: '2026-11-26T10:00:00.000Z',
    });
    const ctx: HandlerContext = {
      storage,
      adminSecret: 'admin-secret',
      publicOrigin: 'https://vinyl.srzf.asia',
      now: () => new Date('2026-11-26T12:00:00.000Z'),
    };

    const pub = await handlePublish(
      {
        code: 'MNPR-3456',
        requestId: 'req-lock-12345678',
        album: makeAlbum('1018'),
      },
      ctx,
    );
    const { slug } = pub.body as { slug: string };

    const getRes = await handleGetAlbum(slug, ctx);
    const pubJson = JSON.stringify(getRes.body);
    expect(pubJson).not.toContain('这是受 4 位密码保护的私密长信正文');
    expect(pubJson).not.toContain('editTokenHash');
    expect(pubJson).not.toContain('sideBPasscodeHash');
    expect((getRes.body as { hasSideBPasscode: boolean; sideBLetter: null }).hasSideBPasscode).toBe(true);
    expect((getRes.body as { sideBLetter: null }).sideBLetter).toBeNull();

    await expect(
      handleUnlockSideB(slug, { passcode: '0000' }, ctx),
    ).rejects.toMatchObject({ code: 'PASSCODE_INCORRECT', status: 403 });

    const unlocked = await handleUnlockSideB(slug, { passcode: '1018' }, ctx);
    expect(unlocked.headers['Cache-Control']).toBe('no-store');
    expect((unlocked.body as { letter: string }).letter).toBe(
      '这是受 4 位密码保护的私密长信正文。',
    );
  });

  it('enforces editToken auth, 3 edits limit, and 7-day expiration window', async () => {
    const storage = new InMemoryStorageAdapter();
    await storage.putCode('QRST6789', {
      status: 'unused',
      createdAt: '2026-11-26T10:00:00.000Z',
    });
    let currentMs = Date.parse('2026-11-26T12:00:00.000Z');
    const ctx: HandlerContext = {
      storage,
      adminSecret: 'admin-secret',
      publicOrigin: 'https://vinyl.srzf.asia',
      now: () => new Date(currentMs),
    };

    const pub = await handlePublish(
      {
        code: 'QRST-6789',
        requestId: 'req-edit-12345678',
        album: makeAlbum('2026'),
      },
      ctx,
    );
    const { slug, editToken } = pub.body as { slug: string; editToken: string };

    // 错修改码拒绝
    await expect(
      handleCreateEditSession(slug, { editToken: '222222' }, ctx),
    ).rejects.toMatchObject({ code: 'EDIT_UNAUTHORIZED', status: 401 });

    // 正修改码可取回明文长信草稿
    const sess = await handleCreateEditSession(slug, { editToken }, ctx);
    expect((sess.body as { sideBLetter: string }).sideBLetter).toBe(
      '这是受 4 位密码保护的私密长信正文。',
    );

    // 连续修改 3 次成功
    for (let i = 1; i <= 3; i++) {
      const updated = await handleUpdateAlbum(
        slug,
        {
          editToken,
          album: { ...makeAlbum(null), title: `第 ${i} 次修改标题` },
          passcodeAction: 'keep',
          audioAction: 'remove',
        },
        ctx,
      );
      expect((updated.body as { editsRemaining: number }).editsRemaining).toBe(3 - i);
    }

    // 第 4 次修改拦截
    await expect(
      handleUpdateAlbum(
        slug,
        {
          editToken,
          album: makeAlbum(null),
        },
        ctx,
      ),
    ).rejects.toMatchObject({ code: 'NO_EDITS_LEFT', status: 403 });

    // 新专辑测试 7 天过期与长缓存切换
    await storage.putCode('UVWX2345', {
      status: 'unused',
      createdAt: '2026-11-26T10:00:00.000Z',
    });
    const pub2 = await handlePublish(
      {
        code: 'UVWX-2345',
        requestId: 'req-expire-12345678',
        album: makeAlbum(null),
      },
      ctx,
    );
    const { slug: slug2, editToken: token2 } = pub2.body as {
      slug: string;
      editToken: string;
    };

    currentMs += 8 * 24 * 60 * 60 * 1000;
    await expect(
      handleCreateEditSession(slug2, { editToken: token2 }, ctx),
    ).rejects.toMatchObject({ code: 'EDIT_EXPIRED', status: 403 });

    const afterExpiryGet = await handleGetAlbum(slug2, ctx);
    expect(afterExpiryGet.headers['Cache-Control']).toContain('max-age=86400');
  });
});
