import {
  handleAdminCreateCodes,
  handleAdminDeleteAlbum,
  handleAdminSetPassphrase,
  handleCreateEditSession,
  handleGetAlbum,
  handleGetAudio,
  handlePublish,
  handleUnlockSideB,
  handleUpdateAlbum,
  type HandlerContext,
  type HandlerResponse,
} from './handlers';
import { KvStorageAdapter } from './storage/kvAdapter';
import { ApiError } from './types';

export interface WorkerApiEnv {
  VINYL_KV?: KVNamespace;
  ADMIN_SECRET?: string;
  PUBLIC_ORIGIN?: string;
}

function toWebResponse(result: HandlerResponse): Response {
  const headers = new Headers(result.headers);
  if (result.rawBody !== undefined) {
    return new Response(result.rawBody, {
      status: result.status,
      headers,
    });
  }
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json; charset=utf-8');
  }
  return new Response(JSON.stringify(result.body ?? {}), {
    status: result.status,
    headers,
  });
}

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, 'INVALID_MEDIA_TYPE', '请求体必须是有效的 JSON');
  }
}

export async function handleApiRequest(
  request: Request,
  env: WorkerApiEnv,
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '');
  const method = request.method.toUpperCase();

  try {
    if (!env.VINYL_KV) {
      throw new ApiError(500, 'INTERNAL_ERROR', '存储服务 VINYL_KV 未绑定');
    }
    const ctx: HandlerContext = {
      storage: new KvStorageAdapter(env.VINYL_KV),
      adminSecret: env.ADMIN_SECRET ?? '',
      publicOrigin: env.PUBLIC_ORIGIN || url.origin,
    };

    if (pathname === '/api/publish' && method === 'POST') {
      const body = await readJsonBody(request);
      return toWebResponse(await handlePublish(body, ctx));
    }

    if (pathname === '/api/admin/codes' && method === 'POST') {
      const body = await readJsonBody(request);
      return toWebResponse(
        await handleAdminCreateCodes(request.headers.get('Authorization'), body, ctx),
      );
    }

    if (pathname === '/api/admin/passphrase' && method === 'POST') {
      const body = await readJsonBody(request);
      return toWebResponse(
        await handleAdminSetPassphrase(request.headers.get('Authorization'), body, ctx),
      );
    }

    const adminAlbumMatch = pathname.match(/^\/api\/admin\/album\/([^/]+)$/);
    if (adminAlbumMatch && method === 'DELETE') {
      return toWebResponse(
        await handleAdminDeleteAlbum(
          request.headers.get('Authorization'),
          adminAlbumMatch[1],
          ctx,
        ),
      );
    }

    const unlockMatch = pathname.match(/^\/api\/album\/([^/]+)\/unlock$/);
    if (unlockMatch && method === 'POST') {
      const body = await readJsonBody(request);
      return toWebResponse(await handleUnlockSideB(unlockMatch[1], body, ctx));
    }

    const editSessionMatch = pathname.match(/^\/api\/album\/([^/]+)\/edit-session$/);
    if (editSessionMatch && method === 'POST') {
      const body = await readJsonBody(request);
      return toWebResponse(
        await handleCreateEditSession(editSessionMatch[1], body, ctx),
      );
    }

    const albumMatch = pathname.match(/^\/api\/album\/([^/]+)$/);
    if (albumMatch) {
      if (method === 'GET') {
        return toWebResponse(await handleGetAlbum(albumMatch[1], ctx));
      }
      if (method === 'PUT') {
        const body = await readJsonBody(request);
        return toWebResponse(await handleUpdateAlbum(albumMatch[1], body, ctx));
      }
    }

    const audioMatch = pathname.match(/^\/api\/audio\/([^/]+)$/);
    if (audioMatch && method === 'GET') {
      return toWebResponse(
        await handleGetAudio(audioMatch[1], request.headers.get('Range'), ctx),
      );
    }

    return toWebResponse({
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
      body: {
        error: {
          code: 'ALBUM_NOT_FOUND',
          message: '请求的接口路径不存在',
        },
      },
    });
  } catch (err) {
    if (err instanceof ApiError) {
      return toWebResponse({
        status: err.status,
        headers: { 'Cache-Control': 'no-store' },
        body: {
          error: {
            code: err.code,
            message: err.message,
          },
        },
      });
    }
    return toWebResponse({
      status: 500,
      headers: { 'Cache-Control': 'no-store' },
      body: {
        error: {
          code: 'INTERNAL_ERROR',
          message: '服务暂时繁忙，请保留当前草稿稍后再试',
        },
      },
    });
  }
}
