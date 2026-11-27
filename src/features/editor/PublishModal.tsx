import { useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { VINYL_THEMES } from '../../data/themes';
import { ApiClientError, publishAlbum } from '../../lib/api';
import { isValidPublishInput } from '../../lib/codeFormat';
import { clearDraft } from '../../lib/draftDb';
import type { AlbumDraft, PublishSuccessResponse } from '../../types/album';
import { PosterModal } from '../viewer/PosterModal';

interface PublishModalProps {
  open: boolean;
  onClose: () => void;
  draft: AlbumDraft;
}

function makeRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function PublishModal({ open, onClose, draft }: PublishModalProps) {
  const theme = VINYL_THEMES[draft.themeId];
  const [codeInput, setCodeInput] = useState('');
  const [requestId, setRequestId] = useState<string>(() => makeRequestId());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PublishSuccessResponse | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);

  if (!open) return null;

  const handleCodeChange = (val: string) => {
    setCodeInput(val.replace(/\s+/g, '').toUpperCase().slice(0, 28));
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!isValidPublishInput(codeInput)) {
      setErrorMsg('请输入完整的兑换码或通用口令（4 到 24 位字母或数字）');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await publishAlbum(codeInput, requestId, draft);
      setResult(res);
      await clearDraft('create');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
        if (err.code === 'CODE_ALREADY_USED' || err.code === 'INVALID_CODE') {
          setRequestId(makeRequestId());
        }
      } else {
        setErrorMsg('发布遇到网络波动，请直接再次点击发布（不会重复扣码）');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const copyText = async (text: string, kind: 'url' | 'token') => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'url') {
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2000);
      } else {
        setCopiedToken(true);
        window.setTimeout(() => setCopiedToken(false), 2000);
      }
    } catch {
      // 忽略部分移动端内置浏览器剪贴板权限限制
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div
        className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border p-5 shadow-2xl"
        style={{
          backgroundColor: theme.surfaceBg,
          borderColor: theme.sleeveBorder,
          color: theme.textPrimary,
        }}
      >
        <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: theme.sleeveBorder }}>
          <div>
            <h3 className="font-serif-cn text-lg font-semibold">
              {result ? '专属黑胶唱片已刻录完成' : '输入兑换码或口令生成唱片'}
            </h3>
            <p className="text-xs" style={{ color: theme.textMuted }}>
              {result ? '请务必保存下方链接与一次性作者修改码' : '使用小红书订单发送的兑换码或限时口令'}
            </p>
          </div>
          {!result && (
            <button
              type="button"
              aria-label="关闭弹窗"
              onClick={onClose}
              className="rounded-full p-1.5 hover:bg-black/10"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {!result ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium" style={{ color: theme.textMuted }}>
                兑换码或通用口令
              </label>
              <input
                type="text"
                value={codeInput}
                onChange={(e) => handleCodeChange(e.target.value)}
                placeholder="例如：ABCD-EFGH 或口令"
                autoComplete="off"
                className="font-mono-cn mt-1.5 w-full rounded-xl border px-3.5 py-3 text-center text-lg font-semibold tracking-[0.2em] uppercase focus:outline-none"
                style={{
                  borderColor: theme.sleeveBorder,
                  backgroundColor: theme.pageBg,
                  color: theme.textPrimary,
                }}
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-300 bg-red-50/90 px-3 py-2.5 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium transition disabled:opacity-60"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText,
              }}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  正在上传刻录并核销兑换码…
                </>
              ) : (
                '确认核销并生成正式唱片'
              )}
            </button>

            <p className="text-center text-[11px]" style={{ color: theme.textMuted }}>
              生成后支持 7 天内免费自助修改 3 次，无需人工返工
            </p>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            {result.idempotent && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                已为你自动找回刚刚生成的唱片与修改码（未重复核销）。
              </div>
            )}

            <div className="rounded-xl border p-3.5" style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.pageBg }}>
              <p className="text-xs font-medium" style={{ color: theme.textMuted }}>
                送礼专属链接（发给对方即可打开）
              </p>
              <p className="font-mono-cn mt-1 break-all text-xs font-semibold">
                {result.url}
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => void copyText(result.url, 'url')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium"
                  style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.surfaceBg }}
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedUrl ? '已复制链接' : '复制链接'}
                </button>
                <a
                  href={`/r/${result.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium"
                  style={{ backgroundColor: theme.accent, color: theme.accentText }}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  打开唱片页
                </a>
              </div>
            </div>

            <div className="rounded-xl border-2 border-amber-500/70 bg-amber-50/90 p-3.5 text-amber-950">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>一次性作者修改码（请立即截图保存）</span>
              </div>
              <div className="mt-2 flex items-center justify-between rounded-lg bg-white/80 px-3 py-2">
                <span className="font-mono-cn text-xl font-bold tracking-[0.28em]">
                  {result.editToken}
                </span>
                <button
                  type="button"
                  onClick={() => void copyText(result.editToken, 'token')}
                  className="inline-flex items-center gap-1 rounded border border-amber-300 px-2.5 py-1 text-xs font-medium"
                >
                  {copiedToken ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedToken ? '已复制' : '复制'}
                </button>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed">
                该修改码仅在当前页面展示一次。7 天内如需修改照片、文字或配乐，可访问{' '}
                <a
                  href={`/edit/${result.slug}`}
                  className="font-mono-cn underline"
                >
                  /edit/{result.slug}
                </a>{' '}
                凭此码自助修改（共 {result.editsRemaining} 次）。
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPosterOpen(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-medium"
              style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.pageBg }}
            >
              <ImageIcon className="h-4 w-4" style={{ color: theme.accent }} />
              立即生成无水印 3:4 纪念海报
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 text-xs underline opacity-75"
            >
              留在本页继续查看
            </button>
          </div>
        )}
      </div>

      {result && (
        <PosterModal
          open={posterOpen}
          onClose={() => setPosterOpen(false)}
          theme={theme}
          title={draft.title}
          subtitle={draft.subtitle}
          dateLabel={draft.dateLabel}
          catalogNo={draft.catalogNo}
          coverDataUrl={draft.coverDataUrl}
          shareUrl={result.url}
          previewWatermark={false}
        />
      )}
    </div>
  );
}
