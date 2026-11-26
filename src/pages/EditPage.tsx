import { useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { VINYL_THEMES } from '../data/themes';
import { AlbumEditor } from '../features/editor/AlbumEditor';
import { ApiClientError, createEditSession, updateAlbum } from '../lib/api';
import { isValidEditToken, normalizeEditTokenInput } from '../lib/codeFormat';
import type { AlbumDraft, EditableAlbumResponse } from '../types/album';

interface EditPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

function toDraft(res: EditableAlbumResponse): AlbumDraft {
  return {
    themeId: res.themeId,
    title: res.title,
    subtitle: res.subtitle,
    dateLabel: res.dateLabel,
    catalogNo: res.catalogNo,
    coverDataUrl: res.coverDataUrl,
    photos: res.photos,
    audioMode: res.audioMode,
    builtinTrackId: res.builtinTrackId,
    customAudioDataUrl: null,
    customAudioMimeType: null,
    customAudioName: null,
    sideBTitle: res.sideBTitle,
    sideBLetter: res.sideBLetter,
    sideBPasscode: '',
  };
}

export function EditPage({ slug, onNavigate }: EditPageProps) {
  const [tokenInput, setTokenInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [session, setSession] = useState<EditableAlbumResponse | null>(null);
  const [draft, setDraft] = useState<AlbumDraft | null>(null);
  const [audioAction, setAudioAction] = useState<'keep' | 'replace' | 'remove'>('keep');
  const [passcodeAction, setPasscodeAction] = useState<'keep' | 'set' | 'clear'>('keep');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [updatedStamp, setUpdatedStamp] = useState<number | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;
    const normalized = normalizeEditTokenInput(tokenInput);
    if (!isValidEditToken(normalized)) {
      setVerifyError('请输入完整的 6 位作者修改码');
      return;
    }

    setVerifying(true);
    setVerifyError(null);
    try {
      const res = await createEditSession(slug, normalized);
      setSession(res);
      setDraft(toDraft(res));
      setAudioAction(res.hasCustomAudio ? 'keep' : 'remove');
      setPasscodeAction(res.hasSideBPasscode ? 'keep' : 'clear');
    } catch (err) {
      setVerifyError(
        err instanceof ApiClientError ? err.message : '修改码校验失败，请重试',
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleSave = async () => {
    if (!draft || !session || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const effectiveAudioAction =
        draft.audioMode === 'builtin'
          ? 'remove'
          : draft.customAudioDataUrl
            ? 'replace'
            : audioAction;
      const effectivePasscodeAction =
        passcodeAction === 'set' || (draft.sideBPasscode.trim().length === 4 && passcodeAction !== 'clear')
          ? 'set'
          : passcodeAction;

      const res = await updateAlbum(slug, tokenInput, draft, {
        audioAction: effectiveAudioAction,
        passcodeAction: effectivePasscodeAction,
      });

      setSession({
        ...session,
        editsRemaining: res.editsRemaining,
        editExpiresAt: res.editExpiresAt,
        hasCustomAudio: draft.audioMode !== 'builtin',
        hasSideBPasscode:
          effectivePasscodeAction === 'clear'
            ? false
            : effectivePasscodeAction === 'set'
              ? true
              : session.hasSideBPasscode,
      });
      setUpdatedStamp(Date.now());
    } catch (err) {
      setSaveError(err instanceof ApiClientError ? err.message : '保存修改失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  if (!session || !draft) {
    return (
      <div className="paper-grain flex min-h-screen items-center justify-center bg-[#F4EFE6] px-4 text-[#1E1B18]">
        <div className="sleeve-shadow w-full max-w-sm rounded-2xl border border-[#D8CFC0] bg-[#FAF7F2] p-6">
          <button
            type="button"
            onClick={() => onNavigate(`/r/${slug}`)}
            className="inline-flex items-center gap-1 text-xs text-[#6B6257] hover:text-[#1E1B18]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回查看这张唱片
          </button>

          <div className="mt-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C84B31] text-white">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h1 className="font-serif-cn text-lg font-semibold">自助修改唱片内容</h1>
              <p className="font-mono-cn text-[11px] text-[#6B6257]">编号：{slug}</p>
            </div>
          </div>

          <form onSubmit={(e) => void handleVerify(e)} className="mt-5 space-y-3">
            <div>
              <label className="block text-xs text-[#6B6257]">
                请输入发布成功页保存的 6 位作者修改码
              </label>
              <input
                type="text"
                maxLength={6}
                value={tokenInput}
                onChange={(e) => {
                  setTokenInput(normalizeEditTokenInput(e.target.value));
                  setVerifyError(null);
                }}
                placeholder="6 位字母数字"
                className="font-mono-cn mt-1.5 w-full rounded-xl border border-[#D8CFC0] bg-[#F4EFE6] px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.26em] uppercase focus:outline-none"
              />
            </div>

            {verifyError && (
              <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">
                {verifyError}
              </div>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C84B31] py-2.5 text-sm font-medium text-white disabled:opacity-60"
            >
              {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
              验证并载入编辑内容
            </button>
          </form>
        </div>
      </div>
    );
  }

  const theme = VINYL_THEMES[draft.themeId];
  const expiresLabel = new Date(session.editExpiresAt).toLocaleString('zh-CN', {
    hour12: false,
  });

  return (
    <AlbumEditor
      mode="edit"
      draft={draft}
      onChange={setDraft}
      existingHasCustomAudio={session.hasCustomAudio}
      existingHasPasscode={session.hasSideBPasscode}
      audioAction={audioAction}
      onAudioActionChange={setAudioAction}
      passcodeAction={passcodeAction}
      onPasscodeActionChange={setPasscodeAction}
      submitting={saving}
      submitLabel={saving ? '正在保存修改…' : `保存修改（剩 ${session.editsRemaining} 次）`}
      onSubmit={() => void handleSave()}
      headerBanner={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="font-serif-cn text-2xl font-semibold">自助修改已发布唱片</h1>
              <p className="text-xs" style={{ color: theme.textMuted }}>
                剩余修改次数：<strong>{session.editsRemaining}</strong> / 3 · 有效期至 {expiresLabel}
              </p>
            </div>
            <a
              href={`/r/${slug}${updatedStamp ? `?v=${updatedStamp}` : ''}`}
              className="rounded-full border px-3.5 py-1.5 text-xs font-medium"
              style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.surfaceBg }}
            >
              前往查看正式唱片 →
            </a>
          </div>

          {saveError && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700">
              {saveError}
            </div>
          )}

          {updatedStamp && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/70 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                修改已保存！（线上旧缓存最多约 5 分钟刷新，点右侧可立即免缓存核对）
              </span>
              <a
                href={`/r/${slug}?v=${updatedStamp}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline"
              >
                免缓存核对效果
              </a>
            </div>
          )}
        </div>
      }
    />
  );
}
