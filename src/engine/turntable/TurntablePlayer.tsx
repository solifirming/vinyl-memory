import { useRef, useState } from 'react';
import { Disc3, Volume2, VolumeX, RotateCw, ArrowLeft } from 'lucide-react';
import type { VinylTheme } from '../../data/themes';
import { getBuiltinTrack } from '../../data/tracks';
import type { AudioMode, BuiltinTrackId } from '../../types/album';

interface TurntablePlayerProps {
  theme: VinylTheme;
  title: string;
  subtitle: string;
  dateLabel: string;
  catalogNo: string;
  coverDataUrl: string;
  sideBTitle: string;
  audioMode: AudioMode;
  builtinTrackId: BuiltinTrackId;
  isPlaying: boolean;
  isBuffering: boolean;
  noiseEnabled: boolean;
  activeSide: 'A' | 'B';
  previewWatermark?: boolean;
  audioFallbackNotice: string | null;
  audioLoadError: string | null;
  onStartPlay: () => Promise<void>;
  onTogglePlay: () => Promise<void>;
  onToggleNoise: () => void;
  onFlipSide: () => void;
}

export function TurntablePlayer({
  theme,
  title,
  subtitle,
  dateLabel,
  catalogNo,
  coverDataUrl,
  sideBTitle,
  audioMode,
  builtinTrackId,
  isPlaying,
  isBuffering,
  noiseEnabled,
  activeSide,
  previewWatermark = false,
  audioFallbackNotice,
  audioLoadError,
  onStartPlay,
  onTogglePlay,
  onToggleNoise,
  onFlipSide,
}: TurntablePlayerProps) {
  const [sleeveOpened, setSleeveOpened] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartX = useRef<number | null>(null);

  const trackLabel =
    audioMode === 'custom_a'
      ? '定制专属音轨'
      : getBuiltinTrack(builtinTrackId).title;

  const handleOpenSleeve = () => {
    setSleeveOpened(true);
    setDragOffset(0);
  };

  const handleCloseSleeve = () => {
    if (isPlaying) {
      void onTogglePlay();
    }
    setSleeveOpened(false);
    setDragOffset(0);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (sleeveOpened) return;
    dragStartX.current = e.clientX;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragStartX.current === null || sleeveOpened) return;
    const dx = Math.max(0, Math.min(90, e.clientX - dragStartX.current));
    setDragOffset(dx);
  };

  const handlePointerUp = () => {
    if (dragStartX.current === null || sleeveOpened) return;
    dragStartX.current = null;
    if (dragOffset >= 38) {
      handleOpenSleeve();
    } else {
      setDragOffset(0);
    }
  };

  return (
    <div className="relative w-full select-none">
      {!sleeveOpened ? (
        /* 阶段 1：实体纸纹封套开箱 */
        <div
          className="mx-auto flex max-w-sm flex-col items-center py-3"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div className="relative w-full max-w-[300px] cursor-pointer" onClick={handleOpenSleeve}>
            {/* 封套内半露黑胶 */}
            <div
              className="absolute top-3 right-0 h-[92%] w-[92%] rounded-full transition-transform duration-500 ease-out"
              style={{
                transform: `translateX(${34 + dragOffset * 0.45}px)`,
                background:
                  'radial-gradient(circle at center, #141414 0%, #1C1B1A 38%, #101010 58%, #22211F 76%, #141414 100%)',
                boxShadow: '0 14px 28px rgba(0,0,0,0.34)',
              }}
            >
              <div
                className="absolute inset-[34%] rounded-full border"
                style={{
                  backgroundColor: theme.accent,
                  borderColor: 'rgba(255,255,255,0.2)',
                }}
              />
            </div>

            {/* 方形特种纸封套 */}
            <div
              className="paper-grain sleeve-shadow relative z-10 aspect-square w-full overflow-hidden rounded-[6px] border p-4 transition-transform duration-300"
              style={{
                backgroundColor: theme.sleeveBg,
                borderColor: theme.sleeveBorder,
              }}
            >
              {/* 左侧封套折痕压线 */}
              <div
                className="pointer-events-none absolute top-0 bottom-0 left-3 w-px opacity-30"
                style={{ backgroundColor: theme.textMuted }}
              />

              <div className="flex items-center justify-between pl-2 text-[10px] tracking-[0.18em] uppercase">
                <span className="font-mono-cn" style={{ color: theme.textMuted }}>
                  {catalogNo || 'VM-01'}
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[9px] font-medium"
                  style={{
                    backgroundColor: theme.accent,
                    color: theme.accentText,
                  }}
                >
                  33⅓ RPM
                </span>
              </div>

              <div className="mt-2.5 pl-2">
                <div
                  className="aspect-square w-full overflow-hidden rounded-[3px] border"
                  style={{ borderColor: theme.sleeveBorder }}
                >
                  <img
                    src={coverDataUrl}
                    alt={title}
                    className="h-full w-full object-cover"
                    draggable={false}
                  />
                </div>
              </div>

              <div className="mt-2.5 pl-2">
                <h2
                  className="font-serif-cn truncate text-base font-semibold tracking-wide"
                  style={{ color: theme.textPrimary }}
                >
                  {title}
                </h2>
                <div className="mt-0.5 flex items-center justify-between text-[11px]">
                  <span className="truncate pr-2" style={{ color: theme.textMuted }}>
                    {subtitle || '专属于你的声画唱片'}
                  </span>
                  <span className="font-mono-cn shrink-0" style={{ color: theme.textMuted }}>
                    {dateLabel}
                  </span>
                </div>
              </div>

              {previewWatermark && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div
                    className="-rotate-24 border-y px-6 py-1 text-xs font-medium tracking-[0.28em]"
                    style={{
                      color: theme.textPrimary,
                      borderColor: theme.textMuted,
                      backgroundColor: theme.isDark
                        ? 'rgba(18,18,21,0.55)'
                        : 'rgba(255,255,255,0.58)',
                    }}
                  >
                    试听样片 · PREVIEW
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenSleeve}
            className="mt-6 inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium tracking-wide transition active:scale-[0.98]"
            style={{
              backgroundColor: theme.accent,
              color: theme.accentText,
              borderColor: 'transparent',
            }}
          >
            <Disc3 className="h-4 w-4" />
            抽出黑胶 · 放上唱盘
          </button>
          <p className="mt-2 text-xs" style={{ color: theme.textMuted }}>
            点击封套或向右轻滑抽出唱片
          </p>
        </div>
      ) : (
        /* 阶段 2：实体唱机底座 + 黑胶转盘 + 阻尼唱臂 */
        <div className="mx-auto flex max-w-md flex-col items-center">
          <div
            className="plinth-shadow relative w-full rounded-[20px] border p-4 sm:p-5"
            style={{
              backgroundColor: theme.plinthBg,
              borderColor: theme.plinthEdge,
            }}
          >
            {/* 四角复古铜钉点缀 */}
            {['top-3 left-3', 'top-3 right-3', 'bottom-3 left-3', 'bottom-3 right-3'].map(
              (pos) => (
                <span
                  key={pos}
                  className={`pointer-events-none absolute ${pos} h-1.5 w-1.5 rounded-full opacity-55`}
                  style={{ backgroundColor: theme.tonearmMetal }}
                />
              ),
            )}

            {/* 顶部状态栏：回封套 + 编目号 */}
            <div className="mb-3 flex items-center justify-between px-1 text-[11px]">
              <button
                type="button"
                onClick={handleCloseSleeve}
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 opacity-80 transition hover:opacity-100"
                style={{
                  color: theme.isDark ? theme.textMuted : '#E8DFD1',
                  backgroundColor: 'rgba(0,0,0,0.22)',
                }}
              >
                <ArrowLeft className="h-3 w-3" />
                收起封套
              </button>
              <span
                className="font-mono-cn tracking-widest uppercase opacity-80"
                style={{ color: theme.isDark ? theme.textMuted : '#E8DFD1' }}
              >
                {activeSide === 'A' ? 'SIDE A' : 'SIDE B'} · {catalogNo || 'VM-01'}
              </span>
            </div>

            {/* 唱盘与唱臂交互舞台 */}
            <div className="relative mx-auto flex aspect-square max-w-[290px] items-center justify-center">
              {/* 金属承盘底座与频闪点圈 */}
              <div
                className="relative flex h-[92%] w-[92%] items-center justify-center rounded-full border-4"
                style={{
                  borderColor: theme.platterRing,
                  backgroundColor: '#111110',
                  boxShadow: 'inset 0 0 24px rgba(0,0,0,0.8)',
                }}
              >
                {/* 3D 翻面黑胶盘体 */}
                <div className="perspective-1000 h-[94%] w-[94%]">
                  <div
                    className="preserve-3d relative h-full w-full transition-transform duration-700 ease-in-out"
                    style={{
                      transform:
                        activeSide === 'B' ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    }}
                  >
                    {/* Side A 盘面 */}
                    <div
                      onClick={() => void (isPlaying ? onTogglePlay() : onStartPlay())}
                      className="backface-hidden vinyl-disc-spin absolute inset-0 cursor-pointer rounded-full"
                      data-spinning={isPlaying ? 'true' : 'false'}
                      style={{
                        background:
                          'repeating-radial-gradient(circle at center, #141414 0px, #141414 3px, #1F1E1C 4px, #151413 6px)',
                        boxShadow: '0 8px 20px rgba(0,0,0,0.55)',
                      }}
                    >
                      {/* 唱片高光反光扇形 */}
                      <div
                        className="pointer-events-none absolute inset-0 rounded-full opacity-20"
                        style={{
                          background:
                            'conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.45) 28deg, transparent 62deg, transparent 180deg, rgba(255,255,255,0.35) 210deg, transparent 245deg)',
                        }}
                      />
                      {/* A 面中心厂牌贴纸 */}
                      <div
                        className="absolute top-1/2 left-1/2 flex h-[38%] w-[38%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center overflow-hidden rounded-full border-2 p-1.5 text-center"
                        style={{
                          borderColor: theme.accent,
                          backgroundColor: theme.sleeveBg,
                        }}
                      >
                        <img
                          src={coverDataUrl}
                          alt={title}
                          className="absolute inset-0 h-full w-full object-cover opacity-30"
                        />
                        <span
                          className="relative z-10 font-serif-cn line-clamp-2 px-1 text-[10px] leading-tight font-semibold"
                          style={{ color: theme.textPrimary }}
                        >
                          {title}
                        </span>
                        {/* 中心金属轴孔 */}
                        <span className="relative z-10 mt-1 h-2.5 w-2.5 rounded-full border border-black/30 bg-[#1B1917]" />
                      </div>
                    </div>

                    {/* Side B 盘面 */}
                    <div
                      onClick={() => void (isPlaying ? onTogglePlay() : onStartPlay())}
                      className="backface-hidden vinyl-disc-spin absolute inset-0 cursor-pointer rounded-full"
                      data-spinning={isPlaying ? 'true' : 'false'}
                      style={{
                        transform: 'rotateY(180deg)',
                        background:
                          'repeating-radial-gradient(circle at center, #141414 0px, #141414 3px, #1F1E1C 4px, #151413 6px)',
                        boxShadow: '0 8px 20px rgba(0,0,0,0.55)',
                      }}
                    >
                      <div
                        className="absolute top-1/2 left-1/2 flex h-[38%] w-[38%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 p-2 text-center"
                        style={{
                          borderColor: theme.accent,
                          backgroundColor: theme.accent,
                          color: theme.accentText,
                        }}
                      >
                        <span className="font-mono-cn text-[9px] tracking-[0.22em] opacity-90">
                          SIDE B
                        </span>
                        <span className="font-serif-cn mt-0.5 line-clamp-2 text-[10px] leading-tight font-semibold">
                          {sideBTitle || '私密长笺'}
                        </span>
                        <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#1B1917]" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 右上角实体唱臂（支持点击拨动落针/抬针） */}
              <button
                type="button"
                aria-label={isPlaying ? '抬起唱针暂停播放' : '拨动唱针落盘播放'}
                onClick={() => void (isPlaying ? onTogglePlay() : onStartPlay())}
                className="group absolute -top-1 right-0 z-20 h-44 w-24 cursor-pointer bg-transparent p-0 focus:outline-none"
              >
                {/* 轴座基座 */}
                <span
                  className="absolute top-2 right-2 flex h-11 w-11 items-center justify-center rounded-full border shadow-md"
                  style={{
                    backgroundColor: theme.tonearmMetal,
                    borderColor: 'rgba(0,0,0,0.35)',
                  }}
                >
                  <span className="h-5 w-5 rounded-full bg-black/35" />
                </span>

                {/* 旋转臂杆 */}
                <span
                  className="absolute top-7 right-7 origin-top-right transition-transform duration-700 ease-out"
                  style={{
                    transform: isPlaying ? 'rotate(19deg)' : 'rotate(-18deg)',
                  }}
                >
                  {/* 金属长臂 */}
                  <span
                    className="block h-32 w-1.5 rounded-full shadow"
                    style={{ backgroundColor: theme.tonearmMetal }}
                  />
                  {/* 唱头壳与强调色针徽 */}
                  <span
                    className="absolute -bottom-2 -left-1.5 block h-5 w-4 rotate-12 rounded-[3px] border border-black/30 shadow"
                    style={{ backgroundColor: theme.accent }}
                  />
                </span>
              </button>

              {previewWatermark && (
                <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                  <div
                    className="-rotate-18 rounded border px-4 py-1 text-[11px] font-medium tracking-[0.26em]"
                    style={{
                      color: '#FFFFFF',
                      borderColor: 'rgba(255,255,255,0.45)',
                      backgroundColor: 'rgba(18,16,14,0.52)',
                    }}
                  >
                    试听样片 · PREVIEW
                  </div>
                </div>
              )}
            </div>

            {/* 唱臂下方提示与音轨标签 */}
            <div className="mt-3 text-center">
              {!isPlaying && !audioLoadError && (
                <p
                  className="animate-pulse text-xs tracking-wide"
                  style={{ color: theme.isDark ? theme.accent : '#F5E6D3' }}
                >
                  轻拨右上角唱针，放上唱片开始播放
                </p>
              )}
              {isBuffering && (
                <p className="text-xs" style={{ color: '#E8DFD1' }}>
                  正在缓冲音轨，请稍候…
                </p>
              )}
              {audioLoadError && (
                <button
                  type="button"
                  onClick={() => void onStartPlay()}
                  className="text-xs underline"
                  style={{ color: '#FCD5CE' }}
                >
                  {audioLoadError}
                </button>
              )}
              {audioFallbackNotice && (
                <p className="mt-1 text-[11px] opacity-90" style={{ color: '#FDE8D7' }}>
                  {audioFallbackNotice}
                </p>
              )}
            </div>

            {/* 唱机底部实体控制条 */}
            <div
              className="mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
              style={{ backgroundColor: 'rgba(0,0,0,0.24)' }}
            >
              <button
                type="button"
                onClick={onToggleNoise}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition"
                style={{
                  color: noiseEnabled ? '#FFFDF9' : '#A89F94',
                  backgroundColor: noiseEnabled
                    ? 'rgba(255,255,255,0.12)'
                    : 'transparent',
                }}
              >
                {noiseEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span>底噪{noiseEnabled ? '开' : '关'}</span>
              </button>

              <button
                type="button"
                onClick={() => void (isPlaying ? onTogglePlay() : onStartPlay())}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-medium transition active:scale-[0.97]"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.accentText,
                }}
              >
                <Disc3 className={`h-3.5 w-3.5 ${isPlaying ? 'animate-spin' : ''}`} />
                <span>{isPlaying ? '抬针暂停' : '落针播放'}</span>
              </button>

              <button
                type="button"
                onClick={onFlipSide}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition"
                style={{
                  color: '#FFFDF9',
                  backgroundColor: 'rgba(255,255,255,0.12)',
                }}
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>翻至 {activeSide === 'A' ? 'B面' : 'A面'}</span>
              </button>
            </div>

            <div
              className="mt-2 flex items-center justify-between px-1 text-[11px] opacity-75"
              style={{ color: theme.isDark ? theme.textMuted : '#E8DFD1' }}
            >
              <span className="truncate">当前声轨：{trackLabel}</span>
              <span className="font-mono-cn shrink-0">{dateLabel}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
