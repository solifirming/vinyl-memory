import { describe, expect, it } from 'vitest';
import {
  handleAdminCreateCodes,
  handleAdminDeleteAlbum,
  handleGetAlbum,
  handleGetAudio,
  handlePublish,
  type HandlerContext,
} from '../functions/lib/handlers';
import { InMemoryStorageAdapter } from '../functions/lib/storage/memoryAdapter';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

// 最小有效 MP3 帧头（ID3 + padding）
const TINY_MP3_BASE64 = Buffer.from([
  0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0xff, 0xfb, 0x90, 0x64, 0x00, 0x00,
]).toString('base64');

function makeCtx(storage = new InMemoryStorageAdapter()): HandlerContext {
  return {
    storage,
    adminSecret: 'top-secret-key',
    publicOrigin: 'https://vinyl.srzf.asia',
  };
}

function makeBaseAlbum() {
  return {
    themeId: 'linen' as const,
    title: '声画测试专辑',
    subtitle: '测试',
    dateLabel: '2026.11.26',
    catalogNo: 'VM-02',
    coverDataUrl: TINY_PNG_DATA_URL,
    photos: [
      {
        id: '1',
        imageDataUrl: TINY_PNG_DATA_URL,
        caption: '照片1',
        dateLabel: '11.26',
      },
    ],
    audioMode: 'builtin' as const,
    builtinTrackId: 'music-box' as const,
    sideBTitle: 'B 面',
    sideBLetter: '信件',
    sideBPasscode: null,
  };
}

describe('validationAndAudio', () => {
  it('blocks SVG images, forged image magic bytes, >8 photos, >1.8MB album, and >1.5MB audio', async () => {
    const storage = new InMemoryStorageAdapter();
    await storage.putCode('AAAA2222', {
      status: 'unused',
      createdAt: '2026-11-26T10:00:00.000Z',
    });
    const ctx = makeCtx(storage);

    // 拒绝 SVG DataURL（防存储型 XSS）
    const svgAlbum = makeBaseAlbum();
    svgAlbum.coverDataUrl = `data:image/svg+xml;base64,${Buffer.from('<svg></svg>').toString('base64')}`;
    await expect(
      handlePublish({ code: 'AAAA2222', requestId: 'req-svg-123456', album: svgAlbum }, ctx),
    ).rejects.toMatchObject({ code: 'INVALID_MEDIA_TYPE', status: 415 });

    // 拒绝伪装 JPEG 头的假数据
    const forgedAlbum = makeBaseAlbum();
    forgedAlbum.coverDataUrl = `data:image/jpeg;base64,${Buffer.from('not-a-real-jpeg-file-1234').toString('base64')}`;
    await expect(
      handlePublish({ code: 'AAAA2222', requestId: 'req-fake-123456', album: forgedAlbum }, ctx),
    ).rejects.toMatchObject({ code: 'INVALID_MEDIA_TYPE', status: 415 });

    // 拒绝超过 8 张照片
    const ninePhotos = makeBaseAlbum();
    ninePhotos.photos = Array.from({ length: 9 }, (_, i) => ({
      id: String(i),
      imageDataUrl: TINY_PNG_DATA_URL,
      caption: 'c',
      dateLabel: 'd',
    }));
    await expect(
      handlePublish({ code: 'AAAA2222', requestId: 'req-9p-1234567', album: ninePhotos }, ctx),
    ).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE', status: 413 });

    // 拒绝超过 1.8 MiB 专辑 JSON（构造合法 550KB JPEG 魔数图 × 4）
    const hugePngPayload = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(450_000, 0x41),
    ]).toString('base64');
    const hugeDataUrl = `data:image/png;base64,${hugePngPayload}`;
    const hugeAlbum = makeBaseAlbum();
    hugeAlbum.coverDataUrl = hugeDataUrl;
    hugeAlbum.photos = [0, 1, 2].map((i) => ({
      id: String(i),
      imageDataUrl: hugeDataUrl,
      caption: 'big',
      dateLabel: 'd',
    }));
    await expect(
      handlePublish({ code: 'AAAA2222', requestId: 'req-big-123456', album: hugeAlbum }, ctx),
    ).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE', status: 413 });

    // 拒绝超过 1.5 MiB 音频
    const oversizedMp3 = Buffer.concat([
      Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
      Buffer.alloc(1_600_000, 0x55),
    ]).toString('base64');
    const audioAlbum = { ...makeBaseAlbum(), audioMode: 'custom_b' as const };
    await expect(
      handlePublish(
        {
          code: 'AAAA2222',
          requestId: 'req-aud-123456',
          album: audioAlbum,
          audio: { mimeType: 'audio/mpeg', base64: oversizedMp3 },
        },
        ctx,
      ),
    ).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE', status: 413 });
  });

  it('supports Range 206 audio streaming, admin code batching, and album deletion', async () => {
    const storage = new InMemoryStorageAdapter();
    const ctx = makeCtx(storage);

    // 鉴权失败与超限批生成拦截
    await expect(
      handleAdminCreateCodes('Bearer wrong', { count: 5 }, ctx),
    ).rejects.toMatchObject({ code: 'EDIT_UNAUTHORIZED', status: 401 });

    await expect(
      handleAdminCreateCodes('Bearer top-secret-key', { count: 101 }, ctx),
    ).rejects.toMatchObject({ code: 'INVALID_CODE', status: 400 });

    const txtRes = await handleAdminCreateCodes(
      'Bearer top-secret-key',
      { count: 2, format: 'txt' },
      ctx,
    );
    expect(txtRes.status).toBe(200);
    const lines = String(txtRes.rawBody).trim().split('\n');
    expect(lines).toHaveLength(2);

    // 用生成的码发布带自定义音频的专辑
    const pubRes = await handlePublish(
      {
        code: lines[0],
        requestId: 'req-audio-stream-1',
        album: { ...makeBaseAlbum(), audioMode: 'custom_a' as const },
        audio: { mimeType: 'audio/mpeg', base64: TINY_MP3_BASE64 },
      },
      ctx,
    );
    const { slug } = pubRes.body as { slug: string };

    // 完整流 200
    const fullAudio = await handleGetAudio(slug, null, ctx);
    expect(fullAudio.status).toBe(200);
    expect(fullAudio.headers['Accept-Ranges']).toBe('bytes');

    // Range 206
    const partialAudio = await handleGetAudio(slug, 'bytes=0-3', ctx);
    expect(partialAudio.status).toBe(206);
    expect(partialAudio.headers['Content-Range']).toBe('bytes 0-3/16');
    expect((partialAudio.rawBody as ArrayBuffer).byteLength).toBe(4);

    // 越界 Range 416
    const badRange = await handleGetAudio(slug, 'bytes=500-600', ctx);
    expect(badRange.status).toBe(416);

    // 管理员紧急下架同步删除 album 与 audio，保留 code 的 used 状态
    const delRes = await handleAdminDeleteAlbum('Bearer top-secret-key', slug, ctx);
    expect(delRes.status).toBe(200);
    await expect(handleGetAlbum(slug, ctx)).rejects.toMatchObject({
      code: 'ALBUM_NOT_FOUND',
      status: 404,
    });
    await expect(handleGetAudio(slug, null, ctx)).rejects.toMatchObject({
      code: 'ALBUM_NOT_FOUND',
      status: 404,
    });
    const usedCode = await storage.getCode(lines[0].replace('-', ''));
    expect(usedCode?.status).toBe('used');
  });
});
