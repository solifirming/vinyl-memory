import { useEffect, useState } from 'react';
import { Disc3, Loader2 } from 'lucide-react';
import { VINYL_THEMES } from '../data/themes';
import { AlbumViewer } from '../features/viewer/AlbumViewer';
import { ApiClientError, fetchAlbum } from '../lib/api';
import { isCleanCaptureMode } from '../lib/env';
import type { PublicAlbum } from '../types/album';

interface ViewAlbumPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export function ViewAlbumPage({ slug, onNavigate }: ViewAlbumPageProps) {
  const [album, setAlbum] = useState<PublicAlbum | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cleanMode = isCleanCaptureMode();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setErrorMsg(null);

    const cacheBust = new URLSearchParams(window.location.search).get('v') ?? undefined;
    fetchAlbum(slug, cacheBust)
      .then((data) => {
        if (!cancelled) {
          setAlbum(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoading(false);
        if (err instanceof ApiClientError && err.code === 'ALBUM_NOT_FOUND') {
          setNotFound(true);
        } else {
          setErrorMsg(
            err instanceof Error ? err.message : '唱片加载失败，请稍后刷新重试',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="paper-grain flex min-h-screen flex-col items-center justify-center bg-[#F4EFE6] px-4 text-[#1E1B18]">
        <Loader2 className="h-7 w-7 animate-spin text-[#C84B31]" />
        <p className="font-serif-cn mt-3 text-sm tracking-wide">正在从唱片架取出这张黑胶…</p>
      </div>
    );
  }

  if (notFound || errorMsg || !album) {
    return (
      <div className="paper-grain flex min-h-screen items-center justify-center bg-[#F4EFE6] px-4 text-[#1E1B18]">
        <div className="sleeve-shadow max-w-sm rounded-2xl border border-[#D8CFC0] bg-[#FAF7F2] p-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#D8CFC0] bg-[#181716] text-[#F6F1E7]">
            <Disc3 className="h-7 w-7" />
          </div>
          <h1 className="font-serif-cn mt-4 text-lg font-semibold">
            {notFound ? '这张唱片已被收起或不存在' : '唱片暂时无法读取'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#6B6257]">
            {notFound
              ? '链接可能输入有误，或该唱片已根据寄件人请求下架。'
              : errorMsg}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="rounded-full bg-[#C84B31] py-2.5 text-xs font-medium text-white"
            >
              前往体验示范唱片
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/create')}
              className="rounded-full border border-[#D8CFC0] py-2.5 text-xs font-medium text-[#1E1B18]"
            >
              制作我自己的专属黑胶
            </button>
          </div>
        </div>
      </div>
    );
  }

  const theme = VINYL_THEMES[album.themeId] ?? VINYL_THEMES.walnut;
  const shareUrl = `${window.location.origin}/r/${album.slug}`;

  return (
    <AlbumViewer
      album={album}
      cleanCaptureMode={cleanMode}
      shareUrl={shareUrl}
      footerSlot={
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => onNavigate('/create')}
            className="text-xs underline opacity-65 transition hover:opacity-100"
            style={{ color: theme.textMuted }}
          >
            我也要定制一张这样的黑胶唱片
          </button>
        </div>
      }
    />
  );
}
