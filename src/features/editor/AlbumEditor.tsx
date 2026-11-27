import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Lock,
  Mic,
  Music,
  Play,
  Plus,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { THEME_LIST, VINYL_THEMES } from '../../data/themes';
import { BUILTIN_TRACKS } from '../../data/tracks';
import {
  MAX_RECORD_SECONDS,
  blobToAudioPayload,
  pickRecorderMimeType,
} from '../../lib/audioRecorder';
import { compressImageFile } from '../../lib/imageCompress';
import type {
  AlbumDraft,
  AudioMode,
  BuiltinTrackId,
  PhotoCardItem,
  PublicAlbum,
  ThemeId,
} from '../../types/album';
import { AlbumViewer } from '../viewer/AlbumViewer';

interface AlbumEditorProps {
  mode: 'create' | 'edit';
  draft: AlbumDraft;
  onChange: (next: AlbumDraft) => void;
  existingHasCustomAudio?: boolean;
  existingHasPasscode?: boolean;
  audioAction?: 'keep' | 'replace' | 'remove';
  onAudioActionChange?: (action: 'keep' | 'replace' | 'remove') => void;
  passcodeAction?: 'keep' | 'set' | 'clear';
  onPasscodeActionChange?: (action: 'keep' | 'set' | 'clear') => void;
  submitting?: boolean;
  submitLabel: string;
  onSubmit: () => void;
  headerBanner?: React.ReactNode;
}

export function AlbumEditor({
  mode,
  draft,
  onChange,
  existingHasCustomAudio = false,
  existingHasPasscode = false,
  audioAction = 'keep',
  onAudioActionChange,
  passcodeAction = 'keep',
  onPasscodeActionChange,
  submitting = false,
  submitLabel,
  onSubmit,
  headerBanner,
}: AlbumEditorProps) {
  const theme = VINYL_THEMES[draft.themeId];
  const [previewMode, setPreviewMode] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  // 内置试听器
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [auditionTrack, setAuditionTrack] = useState<BuiltinTrackId | null>(null);

  // 麦克风录音器
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  useEffect(() => {
    return () => {
      previewAudioRef.current?.pause();
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const updateField = <K extends keyof AlbumDraft>(key: K, value: AlbumDraft[K]) => {
    setFormError(null);
    onChange({ ...draft, [key]: value });
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCompressing(true);
    setFormError(null);
    try {
      const dataUrl = await compressImageFile(file);
      updateField('coverDataUrl', dataUrl);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '封面图处理失败');
    } finally {
      setCompressing(false);
    }
  };

  const handlePhotosUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = 8 - draft.photos.length;
    if (remaining <= 0) {
      setFormError('回忆照片最多支持 8 张');
      return;
    }

    setCompressing(true);
    setFormError(null);
    try {
      const selected = files.slice(0, remaining);
      const nextPhotos: PhotoCardItem[] = [...draft.photos];
      for (const f of selected) {
        const dataUrl = await compressImageFile(f);
        nextPhotos.push({
          id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          imageDataUrl: dataUrl,
          caption: '',
          dateLabel: draft.dateLabel || '',
        });
      }
      updateField('photos', nextPhotos);
      if (files.length > remaining) {
        setFormError(`最多 8 张照片，已自动取前 ${remaining} 张`);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '照片压缩处理失败');
    } finally {
      setCompressing(false);
    }
  };

  const movePhoto = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.photos.length) return;
    const next = [...draft.photos];
    [next[idx], next[target]] = [next[target], next[idx]];
    updateField('photos', next);
  };

  const removePhoto = (idx: number) => {
    const next = draft.photos.filter((_, i) => i !== idx);
    updateField('photos', next);
  };

  const updatePhotoField = (
    idx: number,
    key: 'caption' | 'dateLabel',
    value: string,
  ) => {
    const next = draft.photos.map((item, i) =>
      i === idx ? { ...item, [key]: value } : item,
    );
    updateField('photos', next);
  };

  const toggleAudition = (trackId: BuiltinTrackId, url: string) => {
    if (!previewAudioRef.current) {
      previewAudioRef.current = new Audio();
      previewAudioRef.current.onended = () => setAuditionTrack(null);
    }
    const el = previewAudioRef.current;
    if (auditionTrack === trackId) {
      el.pause();
      setAuditionTrack(null);
      return;
    }
    el.src = url;
    void el.play().then(() => setAuditionTrack(trackId)).catch(() => setAuditionTrack(null));
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError(null);
    try {
      const payload = await blobToAudioPayload(file, file.name);
      onChange({
        ...draft,
        customAudioDataUrl: payload.dataUrl,
        customAudioMimeType: payload.mimeType,
        customAudioName: payload.name,
      });
      onAudioActionChange?.('replace');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '音频处理失败');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);
  };

  const startRecording = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setFormError('当前浏览器不支持麦克风录音，请改用上传音频文件');
      return;
    }
    setFormError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64000 })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType || 'audio/webm',
        });
        try {
          const payload = await blobToAudioPayload(blob, '现场录音留言');
          onChange({
            ...draft,
            customAudioDataUrl: payload.dataUrl,
            customAudioMimeType: payload.mimeType,
            customAudioName: `现场录音（${recordSeconds || 1}秒）`,
          });
          onAudioActionChange?.('replace');
        } catch (err) {
          setFormError(err instanceof Error ? err.message : '录音转换失败');
        }
      };

      recorderRef.current = recorder;
      setRecordSeconds(0);
      setRecording(true);
      recorder.start(500);

      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORD_SECONDS) {
            stopRecording();
          }
          return next;
        });
      }, 1000);
    } catch {
      setFormError('未能获取麦克风权限，请在浏览器设置中允许或直接上传音频文件');
    }
  };

  const validateBeforeAction = (): boolean => {
    if (!draft.title.trim()) {
      setFormError('请填写唱片专辑标题');
      return false;
    }
    if (!draft.coverDataUrl) {
      setFormError('请上传一张专辑封面图');
      return false;
    }
    if (draft.photos.length === 0) {
      setFormError('请至少上传 1 张回忆照片（推荐 4–8 张）');
      return false;
    }
    if (draft.audioMode !== 'builtin') {
      const hasNew = Boolean(draft.customAudioDataUrl);
      const canKeep = mode === 'edit' && existingHasCustomAudio && audioAction === 'keep';
      if (!hasNew && !canKeep) {
        setFormError('已选择自定义音频模式，请录制或上传一段音频');
        return false;
      }
    }
    if (
      (mode === 'create' && draft.sideBPasscode.trim() !== '') ||
      (mode === 'edit' && passcodeAction === 'set')
    ) {
      if (!/^\d{4}$/.test(draft.sideBPasscode.trim())) {
        setFormError('B 面密码锁必须为 4 位纯数字（或留空不设密码）');
        return false;
      }
    }
    return true;
  };

  const handleOpenPreview = () => {
    if (!validateBeforeAction()) return;
    previewAudioRef.current?.pause();
    setAuditionTrack(null);
    setPreviewMode(true);
  };

  const handlePrimarySubmit = () => {
    if (!validateBeforeAction()) return;
    previewAudioRef.current?.pause();
    setAuditionTrack(null);
    onSubmit();
  };

  if (previewMode) {
    const previewAlbum: PublicAlbum = {
      slug: 'preview-local',
      themeId: draft.themeId,
      title: draft.title,
      subtitle: draft.subtitle,
      dateLabel: draft.dateLabel,
      catalogNo: draft.catalogNo,
      coverDataUrl: draft.coverDataUrl,
      photos: draft.photos,
      audioMode: draft.audioMode,
      builtinTrackId: draft.builtinTrackId,
      hasCustomAudio: Boolean(draft.customAudioDataUrl),
      audioVersion: 1,
      sideBTitle: draft.sideBTitle || '写给你的 B 面',
      hasSideBPasscode: false,
      sideBLetter: draft.sideBLetter,
      editExpiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
      createdAt: new Date().toISOString(),
    };

    return (
      <div className="relative">
        <div
          className="sticky top-0 z-40 flex items-center justify-between border-b px-4 py-2.5 text-xs backdrop-blur-md"
          style={{
            backgroundColor: theme.isDark
              ? 'rgba(20,20,24,0.92)'
              : 'rgba(250,247,242,0.92)',
            borderColor: theme.sleeveBorder,
            color: theme.textPrimary,
          }}
        >
          <button
            type="button"
            onClick={() => setPreviewMode(false)}
            className="rounded-full border px-3 py-1.5 font-medium"
            style={{ borderColor: theme.sleeveBorder }}
          >
            ← 返回继续编辑
          </button>
          <span style={{ color: theme.textMuted }}>本地实时试听 · 零服务端写入</span>
          <button
            type="button"
            onClick={() => {
              setPreviewMode(false);
              handlePrimarySubmit();
            }}
            className="rounded-full px-3.5 py-1.5 font-medium"
            style={{ backgroundColor: theme.accent, color: theme.accentText }}
          >
            {submitLabel}
          </button>
        </div>

        <AlbumViewer
          album={previewAlbum}
          customAudioLocalUrl={draft.customAudioDataUrl ?? null}
          previewWatermark={true}
          shareUrl="https://vinyl.srzf.asia"
        />
      </div>
    );
  }

  return (
    <div
      className="paper-grain min-h-screen px-4 pt-6 pb-28 transition-colors"
      style={{
        backgroundColor: theme.pageBg,
        color: theme.textPrimary,
      }}
    >
      <div className="mx-auto max-w-2xl space-y-6">
        {headerBanner}

        {/* 1. 实体材质主题 */}
        <section
          className="rounded-2xl border p-4 transition-colors duration-300 sm:p-5"
          style={{ backgroundColor: theme.surfaceBg, borderColor: theme.sleeveBorder }}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif-cn text-base font-semibold">1. 选择唱机与纸封套质感</h2>
            <span className="text-xs" style={{ color: theme.textMuted }}>
              当前：{theme.name}
            </span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {THEME_LIST.map((item) => {
              const selected = draft.themeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updateField('themeId', item.id as ThemeId)}
                  className="overflow-hidden rounded-xl border text-left transition-all active:scale-[0.99]"
                  style={{
                    borderColor: selected ? item.accent : theme.sleeveBorder,
                    borderWidth: selected ? '2px' : '1px',
                    backgroundColor: item.pageBg,
                    color: item.textPrimary,
                  }}
                >
                  {/* 迷你唱机 + 封套可视化预览条 */}
                  <div
                    className={`${item.plinthTextureClass} relative flex h-16 items-center justify-between border-b px-3`}
                    style={{
                      backgroundColor: item.plinthBg,
                      borderColor: item.sleeveBorder,
                    }}
                  >
                    <div className="relative flex items-center">
                      <div
                        className="relative z-10 h-10 w-10 rounded-[3px] border shadow-sm"
                        style={{
                          backgroundColor: item.sleeveBg,
                          borderColor: item.sleeveBorder,
                        }}
                      >
                        <span
                          className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full"
                          style={{ backgroundColor: item.accent }}
                        />
                      </div>
                      <div className="-ml-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#161514] shadow">
                        <div
                          className="h-4 w-4 rounded-full"
                          style={{ backgroundColor: item.accent }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span
                        className="block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.tonearmMetal }}
                      />
                      {selected && (
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
                          style={{
                            backgroundColor: item.accent,
                            color: item.accentText,
                          }}
                        >
                          已选
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-semibold">{item.name}</span>
                      <span
                        className="font-mono-cn text-[10px] opacity-75"
                        style={{ color: item.textMuted }}
                      >
                        {item.subtitle}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] leading-snug" style={{ color: item.textMuted }}>
                      {item.sceneHint}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. 专辑封面与基础文案 */}
        <section
          className="rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: theme.surfaceBg, borderColor: theme.sleeveBorder }}
        >
          <h2 className="font-serif-cn text-base font-semibold">2. 封套文字与主封面</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-[150px_1fr]">
            <div>
              <label className="block text-xs" style={{ color: theme.textMuted }}>
                主封面图（必填）
              </label>
              <label
                className="mt-1.5 flex aspect-square cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed text-xs transition hover:opacity-85"
                style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.pageBg }}
              >
                {draft.coverDataUrl ? (
                  <img
                    src={draft.coverDataUrl}
                    alt="专辑封面预览"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex flex-col items-center gap-1.5 p-3 text-center" style={{ color: theme.textMuted }}>
                    <Upload className="h-5 w-5" />
                    <span>点击上传封面</span>
                  </span>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleCoverUpload(e)}
                  className="hidden"
                />
              </label>
              {compressing && (
                <p className="mt-1 text-[11px]" style={{ color: theme.accent }}>
                  正在自动压缩图片…
                </p>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs" style={{ color: theme.textMuted }}>
                  唱片标题（必填，最多 60 字）
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="例如：北山路的三点一刻"
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                  style={{
                    borderColor: theme.sleeveBorder,
                    backgroundColor: theme.pageBg,
                    color: theme.textPrimary,
                  }}
                />
              </div>

              <div>
                <label className="block text-xs" style={{ color: theme.textMuted }}>
                  副标题 / 赠语落款（选填）
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.subtitle}
                  onChange={(e) => updateField('subtitle', e.target.value)}
                  placeholder="例如：写给一起虚度过的第十九个秋天"
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                  style={{
                    borderColor: theme.sleeveBorder,
                    backgroundColor: theme.pageBg,
                    color: theme.textPrimary,
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs" style={{ color: theme.textMuted }}>
                    日期 / 纪念日标贴
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={draft.dateLabel}
                    onChange={(e) => updateField('dateLabel', e.target.value)}
                    placeholder="2026.11.26"
                    className="font-mono-cn mt-1 w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                    style={{
                      borderColor: theme.sleeveBorder,
                      backgroundColor: theme.pageBg,
                      color: theme.textPrimary,
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs" style={{ color: theme.textMuted }}>
                    唱片压印编号
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={draft.catalogNo}
                    onChange={(e) => updateField('catalogNo', e.target.value)}
                    placeholder="VM-2026-01"
                    className="font-mono-cn mt-1 w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                    style={{
                      borderColor: theme.sleeveBorder,
                      backgroundColor: theme.pageBg,
                      color: theme.textPrimary,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. A 面拍立得回忆卡片 */}
        <section
          className="rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: theme.surfaceBg, borderColor: theme.sleeveBorder }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif-cn text-base font-semibold">
                3. A 面回忆照片（{draft.photos.length} / 8）
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: theme.textMuted }}>
                建议上传 4–8 张，系统会自动压缩以保证微信内秒开
              </p>
            </div>
            {draft.photos.length < 8 && (
              <label
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium"
                style={{ backgroundColor: theme.accent, color: theme.accentText }}
              >
                <Plus className="h-3.5 w-3.5" />
                批量添加照片
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(e) => void handlePhotosUpload(e)}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="mt-4 space-y-3">
            {draft.photos.length === 0 ? (
              <div
                className="rounded-xl border border-dashed py-8 text-center text-xs"
                style={{ borderColor: theme.sleeveBorder, color: theme.textMuted }}
              >
                还没有添加回忆照片，点击右上角「批量添加照片」开始挑选
              </div>
            ) : (
              draft.photos.map((photo, idx) => (
                <div
                  key={photo.id}
                  className="grid gap-3 rounded-xl border p-3 sm:grid-cols-[110px_1fr]"
                  style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.pageBg }}
                >
                  <img
                    src={photo.imageDataUrl}
                    alt={`回忆照片 ${idx + 1}`}
                    className="aspect-[4/3] w-full rounded-lg object-cover sm:aspect-square"
                  />
                  <div className="flex flex-col justify-between gap-2">
                    <textarea
                      rows={2}
                      maxLength={120}
                      value={photo.caption}
                      onChange={(e) => updatePhotoField(idx, 'caption', e.target.value)}
                      placeholder="写一句这张照片背后的短句（最多 120 字）"
                      className="w-full resize-none rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                      style={{
                        borderColor: theme.sleeveBorder,
                        backgroundColor: theme.surfaceBg,
                        color: theme.textPrimary,
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        maxLength={30}
                        value={photo.dateLabel}
                        onChange={(e) => updatePhotoField(idx, 'dateLabel', e.target.value)}
                        placeholder="小日期标签（选填）"
                        className="font-mono-cn w-36 rounded-lg border px-2.5 py-1 text-[11px] focus:outline-none"
                        style={{
                          borderColor: theme.sleeveBorder,
                          backgroundColor: theme.surfaceBg,
                          color: theme.textPrimary,
                        }}
                      />
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePhoto(idx, -1)}
                          className="rounded border p-1 disabled:opacity-35"
                          style={{ borderColor: theme.sleeveBorder }}
                          aria-label="上移"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.photos.length - 1}
                          onClick={() => movePhoto(idx, 1)}
                          className="rounded border p-1 disabled:opacity-35"
                          style={{ borderColor: theme.sleeveBorder }}
                          aria-label="下移"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removePhoto(idx)}
                          className="rounded border border-red-300/60 p-1 text-red-600"
                          aria-label="删除照片"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 4. 唱片配乐与隐藏语音 */}
        <section
          className="rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: theme.surfaceBg, borderColor: theme.sleeveBorder }}
        >
          <h2 className="font-serif-cn text-base font-semibold">4. 唱片配乐与语音留言</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {(
              [
                {
                  id: 'builtin',
                  title: '内置氛围纯音乐',
                  desc: '6 首零失效免版权循环伴奏',
                },
                {
                  id: 'custom_b',
                  title: '伴奏 + B面隐藏语音',
                  desc: 'A 面播音乐，翻至 B 面听语音',
                },
                {
                  id: 'custom_a',
                  title: '自备音乐作主音轨',
                  desc: '上传 ≤60s 自备歌曲或清唱',
                },
              ] as Array<{ id: AudioMode; title: string; desc: string }>
            ).map((opt) => {
              const active = draft.audioMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    updateField('audioMode', opt.id);
                    if (opt.id === 'builtin' && existingHasCustomAudio) {
                      onAudioActionChange?.('remove');
                    }
                  }}
                  className="rounded-xl border p-3 text-left transition"
                  style={{
                    borderColor: active ? theme.accent : theme.sleeveBorder,
                    backgroundColor: active
                      ? theme.isDark
                        ? 'rgba(255,255,255,0.06)'
                        : '#FFFFFF'
                      : 'transparent',
                  }}
                >
                  <div className="text-xs font-semibold">{opt.title}</div>
                  <div className="mt-0.5 text-[11px]" style={{ color: theme.textMuted }}>
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>

          {draft.audioMode !== 'custom_a' && (
            <div className="mt-4">
              <p className="mb-2 text-xs" style={{ color: theme.textMuted }}>
                选择 A 面内置循环伴奏（点右侧图标可试听）：
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {BUILTIN_TRACKS.map((track) => {
                  const selected = draft.builtinTrackId === track.id;
                  const playingThis = auditionTrack === track.id;
                  return (
                    <div
                      key={track.id}
                      onClick={() => updateField('builtinTrackId', track.id)}
                      className="flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2"
                      style={{
                        borderColor: selected ? theme.accent : theme.sleeveBorder,
                        backgroundColor: theme.pageBg,
                      }}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          <Music className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} />
                          <span className="truncate">{track.title}</span>
                        </div>
                        <p className="truncate text-[11px]" style={{ color: theme.textMuted }}>
                          {track.mood} · {track.durationLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleAudition(track.id, track.url);
                        }}
                        className="shrink-0 rounded-full border px-2.5 py-1 text-[11px]"
                        style={{ borderColor: theme.sleeveBorder }}
                      >
                        {playingThis ? '停止' : '试听'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {draft.audioMode !== 'builtin' && (
            <div
              className="mt-4 rounded-xl border p-3.5"
              style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.pageBg }}
            >
              <p className="text-xs font-medium">
                {draft.audioMode === 'custom_b'
                  ? '录制或上传 B 面隐藏语音（≤ 60 秒且 ≤ 1.5 MB）'
                  : '录制或上传 A 面主音轨（≤ 60 秒且 ≤ 1.5 MB）'}
              </p>

              {mode === 'edit' && existingHasCustomAudio && !draft.customAudioDataUrl && (
                <div className="mt-2 flex items-center justify-between rounded-lg border px-3 py-2 text-xs" style={{ borderColor: theme.sleeveBorder }}>
                  <span>当前已保留线上原声语音/音频</span>
                  <span style={{ color: theme.accent }}>如需更换可直接重录或上传新文件</span>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                {!recording ? (
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium"
                    style={{ backgroundColor: theme.accent, color: theme.accentText }}
                  >
                    <Mic className="h-3.5 w-3.5" />
                    现场录制语音（最长 60s）
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3.5 py-2 text-xs font-medium text-white"
                  >
                    <Square className="h-3.5 w-3.5" />
                    停止录音（{recordSeconds}s / 60s）
                  </button>
                )}

                <label
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium"
                  style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.surfaceBg }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  上传音频文件（MP3/M4A/WAV）
                  <input
                    type="file"
                    accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/webm,audio/ogg,.mp3,.m4a,.wav,.webm,.ogg"
                    onChange={(e) => void handleAudioFileUpload(e)}
                    className="hidden"
                  />
                </label>
              </div>

              {draft.customAudioDataUrl && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs" style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.surfaceBg }}>
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Play className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} />
                    已就绪：{draft.customAudioName || '自定义音频'}
                  </span>
                  <audio
                    controls
                    src={draft.customAudioDataUrl}
                    className="h-8 max-w-[180px]"
                  />
                </div>
              )}
            </div>
          )}
        </section>

        {/* 5. B 面私密长信与 4 位密码锁 */}
        <section
          className="rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: theme.surfaceBg, borderColor: theme.sleeveBorder }}
        >
          <h2 className="font-serif-cn text-base font-semibold">5. B 面私密长信与纪念日密码</h2>
          <div className="mt-3 space-y-3">
            <div>
              <label className="block text-xs" style={{ color: theme.textMuted }}>
                B 面标题
              </label>
              <input
                type="text"
                maxLength={60}
                value={draft.sideBTitle}
                onChange={(e) => updateField('sideBTitle', e.target.value)}
                placeholder="例如：翻到 B 面的一封短笺"
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                style={{
                  borderColor: theme.sleeveBorder,
                  backgroundColor: theme.pageBg,
                  color: theme.textPrimary,
                }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs" style={{ color: theme.textMuted }}>
                <label>写给对方的长信（最多 2,000 字）</label>
                <span className="font-mono-cn">{draft.sideBLetter.length} / 2000</span>
              </div>
              <textarea
                rows={5}
                maxLength={2000}
                value={draft.sideBLetter}
                onChange={(e) => updateField('sideBLetter', e.target.value)}
                placeholder="翻面才能看到的心里话……"
                className="font-serif-cn mt-1 w-full rounded-xl border p-3 text-sm leading-relaxed focus:outline-none"
                style={{
                  borderColor: theme.sleeveBorder,
                  backgroundColor: theme.pageBg,
                  color: theme.textPrimary,
                }}
              />
            </div>

            <div className="rounded-xl border p-3" style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.pageBg }}>
              <div className="flex items-center gap-1.5 text-xs font-medium">
                <Lock className="h-3.5 w-3.5" style={{ color: theme.accent }} />
                <span>4 位数字纪念日密码锁（选填，例如 1018）</span>
              </div>

              {mode === 'edit' && (
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {existingHasPasscode && (
                    <button
                      type="button"
                      onClick={() => onPasscodeActionChange?.('keep')}
                      className="rounded-lg border px-2.5 py-1"
                      style={{
                        borderColor: passcodeAction === 'keep' ? theme.accent : theme.sleeveBorder,
                        fontWeight: passcodeAction === 'keep' ? 600 : 400,
                      }}
                    >
                      保留原密码
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onPasscodeActionChange?.('set')}
                    className="rounded-lg border px-2.5 py-1"
                    style={{
                      borderColor: passcodeAction === 'set' ? theme.accent : theme.sleeveBorder,
                      fontWeight: passcodeAction === 'set' ? 600 : 400,
                    }}
                  >
                    设置新 4 位密码
                  </button>
                  {existingHasPasscode && (
                    <button
                      type="button"
                      onClick={() => {
                        updateField('sideBPasscode', '');
                        onPasscodeActionChange?.('clear');
                      }}
                      className="rounded-lg border px-2.5 py-1"
                      style={{
                        borderColor: passcodeAction === 'clear' ? theme.accent : theme.sleeveBorder,
                        fontWeight: passcodeAction === 'clear' ? 600 : 400,
                      }}
                    >
                      取消密码锁
                    </button>
                  )}
                </div>
              )}

              {(mode === 'create' || passcodeAction === 'set') && (
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={draft.sideBPasscode}
                  onChange={(e) =>
                    updateField('sideBPasscode', e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder={mode === 'create' ? '留空表示不加密，或填入 4 位数字' : '输入新的 4 位纯数字密码'}
                  className="font-mono-cn mt-2 w-full rounded-lg border px-3 py-2 text-sm tracking-[0.25em] focus:outline-none"
                  style={{
                    borderColor: theme.sleeveBorder,
                    backgroundColor: theme.surfaceBg,
                    color: theme.textPrimary,
                  }}
                />
              )}
            </div>
          </div>
        </section>

        {formError && (
          <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700">
            {formError}
          </div>
        )}
      </div>

      {/* 底部固定操作栏 */}
      <div
        className="fixed right-0 bottom-0 left-0 z-40 border-t px-4 py-3 backdrop-blur-md"
        style={{
          backgroundColor: theme.isDark
            ? 'rgba(20,20,24,0.94)'
            : 'rgba(250,247,242,0.94)',
          borderColor: theme.sleeveBorder,
        }}
      >
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button
            type="button"
            onClick={handleOpenPreview}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-3 text-sm font-medium transition active:scale-[0.99]"
            style={{ borderColor: theme.sleeveBorder, backgroundColor: theme.surfaceBg }}
          >
            <Eye className="h-4 w-4" />
            实时预览效果
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handlePrimarySubmit}
            className="inline-flex flex-[1.35] items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-medium transition active:scale-[0.99] disabled:opacity-60"
            style={{ backgroundColor: theme.accent, color: theme.accentText }}
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
