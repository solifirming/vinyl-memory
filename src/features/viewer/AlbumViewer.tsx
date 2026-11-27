import { useState } from 'react';
import { Image as ImageIcon, Share2, Check } from 'lucide-react';
import { VINYL_THEMES } from '../../data/themes';
import { TurntablePlayer } from '../../engine/turntable/TurntablePlayer';
import { useTurntableAudio } from '../../engine/turntable/useTurntableAudio';
import { buildCustomAudioUrl } from '../../lib/api';
import type { PublicAlbum } from '../../types/album';
import { PolaroidDeck } from './PolaroidDeck';
import { PosterModal } from './PosterModal';
import { SideBPanel } from './SideBPanel';

interface AlbumViewerProps {
  album: PublicAlbum;
  customAudioLocalUrl?: string | null;
  previewWatermark?: boolean;
  cleanCaptureMode?: boolean;
  shareUrl?: string;
  footerSlot?: React.ReactNode;
}

export function AlbumViewer({
  album,
  customAudioLocalUrl = null,
  previewWatermark = false,
  cleanCaptureMode = false,
  shareUrl,
  footerSlot,
}: AlbumViewerProps) {
  const theme = VINYL_THEMES[album.themeId] ?? VINYL_THEMES.walnut;
  const [activeSide, setActiveSide] = useState<'A' | 'B'>('A');
  const [posterOpen, setPosterOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const resolvedCustomAudioUrl =
    customAudioLocalUrl ??
    (album.hasCustomAudio ? buildCustomAudioUrl(album.slug, album.audioVersion) : null);

  const audio = useTurntableAudio({
    audioMode: album.audioMode,
    builtinTrackId: album.builtinTrackId,
    customAudioSrc: resolvedCustomAudioUrl,
  });

  const resolvedShareUrl =
    shareUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}/r/${album.slug}`
      : `https://vinyl.srzf.asia/r/${album.slug}`);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(resolvedShareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // 某些微信内置浏览器禁用 clipboard API，改用原生提示
    }
  };

  return (
    <div
      className="paper-grain min-h-screen w-full px-4 pt-6 pb-16 transition-colors duration-300"
      style={{
        backgroundColor: theme.pageBg,
        color: theme.textPrimary,
      }}
    >
      <div className="mx-auto max-w-lg">
        {/* 顶部极简专辑抬头 */}
        <header className="mb-5 text-center">
          <p
            className="font-mono-cn text-[11px] tracking-[0.22em] uppercase"
            style={{ color: theme.textMuted }}
          >
            {album.catalogNo || 'VINYL MEMORY'} · {album.dateLabel || 'EDITION'}
          </p>
          <h1 className="font-serif-cn mt-1.5 text-2xl font-semibold tracking-wide">
            {album.title}
          </h1>
          {album.subtitle && (
            <p className="mt-1 text-xs leading-relaxed" style={{ color: theme.textMuted }}>
              {album.subtitle}
            </p>
          )}
        </header>

        {/* 核心黑胶唱机引擎 */}
        <TurntablePlayer
          theme={theme}
          title={album.title}
          subtitle={album.subtitle}
          dateLabel={album.dateLabel}
          catalogNo={album.catalogNo}
          coverDataUrl={album.coverDataUrl}
          sideBTitle={album.sideBTitle}
          audioMode={album.audioMode}
          builtinTrackId={album.builtinTrackId}
          isPlaying={audio.isPlaying}
          isBuffering={audio.isBuffering}
          noiseEnabled={audio.noiseEnabled}
          activeSide={activeSide}
          previewWatermark={previewWatermark}
          audioFallbackNotice={audio.audioFallbackNotice}
          audioLoadError={audio.audioLoadError}
          onStartPlay={audio.startMainPlayback}
          onTogglePlay={audio.toggleMainPlayback}
          onToggleNoise={audio.toggleNoise}
          onFlipSide={() => setActiveSide((s) => (s === 'A' ? 'B' : 'A'))}
        />

        {/* A 面照片卡片 vs B 面长信与隐藏语音（带切换浮现动效） */}
        <div key={activeSide} className="side-panel-enter">
          {activeSide === 'A' ? (
            <PolaroidDeck theme={theme} photos={album.photos} />
          ) : (
            <SideBPanel
              theme={theme}
              slug={album.slug}
              sideBTitle={album.sideBTitle}
              hasPasscode={album.hasSideBPasscode}
              initialLetter={album.sideBLetter}
              hasSideBVoice={audio.hasSideBVoice}
              sideBVoicePlaying={audio.sideBVoicePlaying}
              onToggleSideBVoice={audio.toggleSideBVoice}
            />
          )}
        </div>

        {/* 纯净录屏模式（?clean=1）下自动隐去推广与操作按钮，方便直接手机录屏发小红书 */}
        {!cleanCaptureMode && (
          <>
            <div className="mx-auto mt-7 flex max-w-md flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setPosterOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition active:scale-[0.98]"
                style={{
                  borderColor: theme.sleeveBorder,
                  backgroundColor: theme.surfaceBg,
                  color: theme.textPrimary,
                }}
              >
                <ImageIcon className="h-3.5 w-3.5" style={{ color: theme.accent }} />
                生成 3:4 纪念海报
              </button>

              {!previewWatermark && (
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition active:scale-[0.98]"
                  style={{
                    borderColor: theme.sleeveBorder,
                    backgroundColor: theme.surfaceBg,
                    color: theme.textPrimary,
                  }}
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5" style={{ color: theme.accent }} />
                      已复制唱片链接
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" style={{ color: theme.accent }} />
                      复制分享链接
                    </>
                  )}
                </button>
              )}
            </div>

            {footerSlot}
          </>
        )}
      </div>

      <PosterModal
        open={posterOpen}
        onClose={() => setPosterOpen(false)}
        theme={theme}
        title={album.title}
        subtitle={album.subtitle}
        dateLabel={album.dateLabel}
        catalogNo={album.catalogNo}
        coverDataUrl={album.coverDataUrl}
        shareUrl={resolvedShareUrl}
        previewWatermark={previewWatermark}
      />
    </div>
  );
}
