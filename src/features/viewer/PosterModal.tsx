import { useEffect, useState } from 'react';
import { Download, Loader2, X } from 'lucide-react';
import type { VinylTheme } from '../../data/themes';
import { renderVinylPosterDataUrl } from '../../engine/poster/posterRenderer';
import { isWeChatBrowser } from '../../lib/env';

interface PosterModalProps {
  open: boolean;
  onClose: () => void;
  theme: VinylTheme;
  title: string;
  subtitle: string;
  dateLabel: string;
  catalogNo: string;
  coverDataUrl: string;
  shareUrl: string;
  previewWatermark: boolean;
}

export function PosterModal({
  open,
  onClose,
  theme,
  title,
  subtitle,
  dateLabel,
  catalogNo,
  coverDataUrl,
  shareUrl,
  previewWatermark,
}: PosterModalProps) {
  const [posterDataUrl, setPosterDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inWeChat = isWeChatBrowser();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setPosterDataUrl(null);
    setError(null);

    renderVinylPosterDataUrl({
      theme,
      title,
      subtitle,
      dateLabel,
      catalogNo,
      coverDataUrl,
      shareUrl,
      previewWatermark,
    })
      .then((url) => {
        if (!cancelled) setPosterDataUrl(url);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '生成海报失败，请稍后重试');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    theme,
    title,
    subtitle,
    dateLabel,
    catalogNo,
    coverDataUrl,
    shareUrl,
    previewWatermark,
  ]);

  if (!open) return null;

  const handleDownload = () => {
    if (!posterDataUrl) return;
    const link = document.createElement('a');
    link.href = posterDataUrl;
    link.download = `${(title || 'vinyl-memory').replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}_海报.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border p-4 shadow-2xl"
        style={{
          backgroundColor: theme.surfaceBg,
          borderColor: theme.sleeveBorder,
          color: theme.textPrimary,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="font-serif-cn text-base font-semibold">3:4 实体纪念海报</h3>
            <p className="text-xs" style={{ color: theme.textMuted }}>
              {previewWatermark
                ? '当前为试听样片水印版，核销兑换码发布后可去水印'
                : inWeChat
                  ? '长按下方海报图片即可保存到手机相册'
                  : '保存高清海报，扫码随时重温这张黑胶'}
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭海报弹窗"
            onClick={onClose}
            className="rounded-full p-1.5 transition hover:bg-black/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto rounded-xl border bg-black/5 p-2" style={{ borderColor: theme.sleeveBorder }}>
          {!posterDataUrl && !error && (
            <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 text-xs" style={{ color: theme.textMuted }}>
              <Loader2 className="h-6 w-6 animate-spin" />
              <span>正在用原生画布绘制高清纪念海报…</span>
            </div>
          )}
          {error && (
            <div className="flex aspect-[3/4] w-full items-center justify-center p-4 text-center text-xs text-red-600">
              {error}
            </div>
          )}
          {posterDataUrl && (
            <img
              src={posterDataUrl}
              alt="黑胶纪念海报"
              className="mx-auto block w-full rounded-lg shadow"
            />
          )}
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {inWeChat ? (
            <div
              className="rounded-xl px-3 py-2.5 text-center text-xs font-medium"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText,
              }}
            >
              微信内置浏览器已优化：请直接长按上方海报图保存至相册
            </div>
          ) : (
            <button
              type="button"
              disabled={!posterDataUrl}
              onClick={handleDownload}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition disabled:opacity-50"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText,
              }}
            >
              <Download className="h-4 w-4" />
              保存高清海报（PNG）
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
