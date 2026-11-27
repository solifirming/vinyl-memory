import { useEffect, useRef, useState } from 'react';
import { Disc3, Volume2, VolumeX, RotateCw, ArrowLeft } from 'lucide-react';
import type { VinylTheme } from '../../data/themes';
import { getBuiltinTrack } from '../../data/tracks';
import type { AudioMode, BuiltinTrackId } from '../../types/album';

type SleeveStage = 'sealed' | 'pulling' | 'placing' | 'ready';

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
  const [stage, setStage] = useState<SleeveStage>('sealed');
  const [dragOffset, setDragOffset] = useState(0);
  const [isFlipping, setIsFlipping] = useState(false);
  const dragStartX = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearAllTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => clearAllTimers, []);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const trackLabel =
    audioMode === 'custom_a'
      ? '定制专属音轨'
      : getBuiltinTrack(builtinTrackId).title;

  const isLightPlinth = theme.id === 'linen';
  const onPlinthMuted = isLightPlinth ? '#4B453B' : '#E8DFD1';
  const onPlinthHint = isLightPlinth ? theme.accent : theme.isDark ? theme.accent : '#F5E6D3';

  const handleOpenSleeve = () => {
    if (stage !== 'sealed') return;
    clearAllTimers();
    setDragOffset(0);
    setStage('pulling');

    schedule(() => {
      setStage('placing');
      schedule(() => {
        setStage('ready');
      }, 520);
    }, 520);
  };

  const handleCloseSleeve = () => {
    if (stage === 'sealed' || stage === 'pulling') return;
    clearAllTimers();
    setIsFlipping(false);
    if (isPlaying) {
      void onTogglePlay();
    }
    setStage('sealed');
    setDragOffset(0);
  };

  const handleFlipWithArm = () => {
    if (isFlipping || stage !== 'ready') return;
    setIsFlipping(true);
    const delayMs = isPlaying ? 150 : 0;
    schedule(() => {
      onFlipSide();
    }, delayMs);
    schedule(() => {
      setIsFlipping(false);
    }, delayMs + 680);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (stage !== 'sealed') return;
    dragStartX.current = e.clientX;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragStartX.current === null || stage !== 'sealed') return;
    const dx = Math.max(0, Math.min(96, e.clientX - dragStartX.current));
    setDragOffset(dx);
  };

  const handlePointerUp = () => {
    if (dragStartX.current === null || stage !== 'sealed') return;
    dragStartX.current = null;
    if (dragOffset >= 36) {
      handleOpenSleeve();
    } else {
      setDragOffset(0);
    }
  };

  const showSleevePhase = stage === 'sealed' || stage === 'pulling';
  const armDown = isPlaying && !isFlipping && stage === 'ready';

  // 计算封套抽出过程变换
  const discTranslateX =
    stage === 'pulling' ? 146 : 26 + dragOffset * 0.95;
  const discRotateDeg =
    stage === 'pulling' ? 42 : dragOffset * 0.35;
  const sleeveTranslateX =
    stage === 'pulling' ? -56 : -dragOffset * 0.16;

  return (
    <div className="relative w-full select-none">
      {showSleevePhase ? (
        /* 阶段 1：实体纸纹封套开箱与连续抽拉黑胶过程 */
        <div
          className="mx-auto flex max-w-sm flex-col items-center py-3"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div
            className="relative w-full max-w-[295px] cursor-pointer"
            onClick={handleOpenSleeve}
          >
            {/* 封套内可丝滑抽出的黑胶唱片（外层 aspect-square 锁定 1:1 正圆） */}
            <div className="pointer-events-none absolute top-1/2 right-0 aspect-square w-[86%] -translate-y-1/2">
              <div
                className="relative h-full w-full rounded-full"
                style={{
                  transform: `translate3d(${discTranslateX}px, ${stage === 'pulling' ? -8 : 0}px, 0) rotate(${discRotateDeg}deg) scale(${stage === 'pulling' ? 1.04 : 1})`,
                  opacity: stage === 'pulling' ? 0.96 : 1,
                  transition:
                    dragStartX.current !== null && stage === 'sealed'
                      ? 'none'
                      : 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease',
                  background:
                    'repeating-radial-gradient(circle at center, #141414 0px, #141414 3px, #1F1E1C 4px, #151413 6px)',
                  boxShadow: '0 16px 32px rgba(0,0,0,0.36)',
                }}
              >
                {/* 黑胶高光反光 */}
                <div
                  className="absolute inset-0 rounded-full opacity-20"
                  style={{
                    background:
                      'conic-gradient(from 30deg, transparent 0deg, rgba(255,255,255,0.5) 30deg, transparent 70deg)',
                  }}
                />
                {/* 唱片中心标贴 */}
                <div
                  className="absolute inset-[33%] flex items-center justify-center rounded-full border"
                  style={{
                    backgroundColor: theme.accent,
                    borderColor: 'rgba(255,255,255,0.22)',
                  }}
                >
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1B1917]" />
                </div>
              </div>
            </div>

            {/* 方形特种纸封套（去除强裁切，完整露出底部标题与日期） */}
            <div
              className="paper-grain sleeve-shadow relative z-10 w-full rounded-[6px] border p-4"
              style={{
                backgroundColor: theme.sleeveBg,
                borderColor: theme.sleeveBorder,
                transform: `translate3d(${sleeveTranslateX}px, 0, 0) rotate(${stage === 'pulling' ? -4 : 0}deg)`,
                opacity: stage === 'pulling' ? 0 : 1,
                transition:
                  dragStartX.current !== null && stage === 'sealed'
                    ? 'none'
                    : 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1), opacity 460ms ease',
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

              <div className="mt-3 pl-2">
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
            disabled={stage === 'pulling'}
            onClick={handleOpenSleeve}
            className="mt-6 inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium tracking-wide transition active:scale-[0.98] disabled:opacity-70"
            style={{
              backgroundColor: theme.accent,
              color: theme.accentText,
              borderColor: 'transparent',
            }}
          >
            <Disc3 className={`h-4 w-4 ${stage === 'pulling' ? 'animate-spin' : ''}`} />
            {stage === 'pulling' ? '正在抽出唱片…' : '抽出黑胶 · 放上唱盘'}
          </button>
          <p className="mt-2 text-xs" style={{ color: theme.textMuted }}>
            点击封套或向右拖动抽出唱片
          </p>
        </div>
      ) : (
        /* 阶段 2：实体唱机底座 + 黑胶落盘 + 真实 3D 翻面 + 联动唱臂 */
        <div className="plinth-enter mx-auto flex max-w-md flex-col items-center">
          <div
            className={`${theme.plinthTextureClass} plinth-shadow relative w-full rounded-[20px] border p-4 sm:p-5`}
            style={{
              backgroundColor: theme.plinthBg,
              borderColor: theme.plinthEdge,
            }}
          >
            {/* 四角复古铜钉/金属钉点缀 */}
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
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 transition hover:opacity-100"
                style={{
                  color: onPlinthMuted,
                  backgroundColor: isLightPlinth
                    ? 'rgba(30,28,24,0.08)'
                    : 'rgba(0,0,0,0.24)',
                }}
              >
                <ArrowLeft className="h-3 w-3" />
                收起封套
              </button>
              <span
                className="font-mono-cn tracking-widest uppercase opacity-85"
                style={{ color: onPlinthMuted }}
              >
                {activeSide === 'A' ? 'SIDE A' : 'SIDE B'} · {catalogNo || 'VM-01'}
              </span>
            </div>

            {/* 唱盘与唱臂交互舞台 */}
            <div className="relative mx-auto flex aspect-square max-w-[290px] items-center justify-center">
              {/* 金属承盘底座 */}
              <div
                className="relative flex h-[92%] w-[92%] items-center justify-center rounded-full border-4"
                style={{
                  borderColor: theme.platterRing,
                  backgroundColor: '#111110',
                  boxShadow: 'inset 0 0 24px rgba(0,0,0,0.8)',
                }}
              >
                {/* 落盘进场容器 + 外部抬升缩放壳 + 纯净 3D 翻面舞台 */}
                <div
                  className={`relative h-[94%] w-[94%] ${
                    stage === 'placing' ? 'disc-drop-in' : ''
                  }`}
                >
                  {/* 独立底层翻面投影 */}
                  <div
                    className="pointer-events-none absolute inset-1 rounded-full transition-all duration-500"
                    style={{
                      backgroundColor: 'rgba(0,0,0,0.62)',
                      transform: isFlipping ? 'translateY(14px) scale(0.94)' : 'scale(0.98)',
                      opacity: isFlipping ? 0.55 : 0,
                      filter: 'blur(12px)',
                    }}
                  />

                  {/* 外部抬升缩放壳（与 3D 翻面节点完全隔离，避免干扰 rotateY） */}
                  <div
                    className="h-full w-full transition-transform duration-300 ease-out"
                    style={{
                      transform: isFlipping
                        ? 'translateY(-8px) scale(1.06)'
                        : 'translateY(0) scale(1)',
                    }}
                  >
                    <div className="perspective-1000 h-full w-full">
                      {/* 翻面 3D 变换容器：只控制 pure rotateY */}
                      <div
                        className="preserve-3d relative h-full w-full"
                        style={{
                          transform: activeSide === 'B' ? 'rotateY(180deg)' : 'rotateY(0deg)',
                          transition:
                            'transform 640ms cubic-bezier(0.35, 1.1, 0.64, 1)',
                        }}
                      >
                        {/* Side A 外层保持 preserve-3d，使子旋转层严格跟随 3D 背面隐藏 */}
                        <div
                          onClick={() =>
                            stage === 'ready' &&
                            !isFlipping &&
                            void (isPlaying ? onTogglePlay() : onStartPlay())
                          }
                          className="preserve-3d backface-hidden absolute inset-0 cursor-pointer rounded-full"
                          style={{
                            transform: 'translateZ(2px)',
                            zIndex: activeSide === 'A' ? 2 : 1,
                          }}
                        >
                          <div
                            className="backface-hidden vinyl-disc-spin relative h-full w-full rounded-full"
                            data-spinning={isPlaying && !isFlipping ? 'true' : 'false'}
                            style={{
                              background:
                                'repeating-radial-gradient(circle at center, #141414 0px, #141414 3px, #1F1E1C 4px, #151413 6px)',
                              boxShadow: '0 8px 20px rgba(0,0,0,0.55)',
                            }}
                          >
                            <div
                              className="pointer-events-none absolute inset-0 rounded-full opacity-22"
                              style={{
                                background:
                                  'conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.48) 28deg, transparent 62deg, transparent 180deg, rgba(255,255,255,0.35) 210deg, transparent 245deg)',
                              }}
                            />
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
                              <span className="relative z-10 mt-1 h-2.5 w-2.5 rounded-full border border-black/30 bg-[#1B1917]" />
                            </div>
                          </div>
                        </div>

                        {/* Side B 外层保持 preserve-3d + rotateY(180deg) + Z 轴分离 */}
                        <div
                          onClick={() =>
                            stage === 'ready' &&
                            !isFlipping &&
                            void (isPlaying ? onTogglePlay() : onStartPlay())
                          }
                          className="preserve-3d backface-hidden absolute inset-0 cursor-pointer rounded-full"
                          style={{
                            transform: 'rotateY(180deg) translateZ(2px)',
                            zIndex: activeSide === 'B' ? 2 : 1,
                          }}
                        >
                          <div
                            className="backface-hidden vinyl-disc-spin relative h-full w-full rounded-full"
                            data-spinning={isPlaying && !isFlipping ? 'true' : 'false'}
                            style={{
                              background:
                                'repeating-radial-gradient(circle at center, #141414 0px, #141414 3px, #1F1E1C 4px, #151413 6px)',
                              boxShadow: '0 8px 20px rgba(0,0,0,0.55)',
                            }}
                          >
                            <div
                              className="pointer-events-none absolute inset-0 rounded-full opacity-22"
                              style={{
                                background:
                                  'conic-gradient(from 120deg, transparent 0deg, rgba(255,255,255,0.45) 30deg, transparent 66deg, transparent 210deg, rgba(255,255,255,0.3) 245deg, transparent 280deg)',
                              }}
                            />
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
                  </div>
                </div>
              </div>

              {/* 右上角实体唱臂（翻面时自动抬针避让） */}
              <button
                type="button"
                aria-label={isPlaying ? '抬起唱针暂停播放' : '拨动唱针落盘播放'}
                onClick={() =>
                  stage === 'ready' &&
                  !isFlipping &&
                  void (isPlaying ? onTogglePlay() : onStartPlay())
                }
                className="group absolute -top-1 right-0 z-20 h-44 w-24 cursor-pointer bg-transparent p-0 focus:outline-none"
              >
                <span
                  className="absolute top-2 right-2 flex h-11 w-11 items-center justify-center rounded-full border shadow-md"
                  style={{
                    backgroundColor: theme.tonearmMetal,
                    borderColor: 'rgba(0,0,0,0.35)',
                  }}
                >
                  <span className="h-5 w-5 rounded-full bg-black/35" />
                </span>

                <span
                  className="absolute top-7 right-7 origin-top-right transition-transform duration-500 ease-out"
                  style={{
                    transform: armDown ? 'rotate(19deg)' : 'rotate(-18deg)',
                  }}
                >
                  <span
                    className="block h-32 w-1.5 rounded-full shadow"
                    style={{ backgroundColor: theme.tonearmMetal }}
                  />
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
              {stage === 'placing' && (
                <p className="text-xs tracking-wide" style={{ color: onPlinthMuted }}>
                  唱片已平稳落盘…
                </p>
              )}
              {stage === 'ready' && !isPlaying && !audioLoadError && (
                <p
                  className="animate-pulse text-xs tracking-wide"
                  style={{ color: onPlinthHint }}
                >
                  轻拨右上角唱针，放上唱片开始播放
                </p>
              )}
              {isFlipping && (
                <p className="text-xs tracking-wide" style={{ color: onPlinthMuted }}>
                  正在抬针并翻转至 {activeSide === 'A' ? 'B 面' : 'A 面'}…
                </p>
              )}
              {isBuffering && (
                <p className="text-xs" style={{ color: onPlinthMuted }}>
                  正在缓冲音轨，请稍候…
                </p>
              )}
              {audioLoadError && (
                <button
                  type="button"
                  onClick={() => void onStartPlay()}
                  className="text-xs underline"
                  style={{ color: '#C84B31' }}
                >
                  {audioLoadError}
                </button>
              )}
              {audioFallbackNotice && (
                <p className="mt-1 text-[11px] opacity-90" style={{ color: onPlinthMuted }}>
                  {audioFallbackNotice}
                </p>
              )}
            </div>

            {/* 唱机底部实体控制条 */}
            <div
              className="mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
              style={{
                backgroundColor: isLightPlinth
                  ? 'rgba(30,28,24,0.08)'
                  : 'rgba(0,0,0,0.24)',
              }}
            >
              <button
                type="button"
                onClick={onToggleNoise}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition"
                style={{
                  color: noiseEnabled
                    ? isLightPlinth
                      ? '#1F2930'
                      : '#FFFDF9'
                    : isLightPlinth
                      ? '#7A7469'
                      : '#A89F94',
                  backgroundColor: noiseEnabled
                    ? isLightPlinth
                      ? 'rgba(255,255,255,0.65)'
                      : 'rgba(255,255,255,0.12)'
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
                disabled={stage !== 'ready' || isFlipping}
                onClick={() => void (isPlaying ? onTogglePlay() : onStartPlay())}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-medium transition active:scale-[0.97] disabled:opacity-60"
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
                disabled={stage !== 'ready' || isFlipping}
                onClick={handleFlipWithArm}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition disabled:opacity-60"
                style={{
                  color: isLightPlinth ? '#1F2930' : '#FFFDF9',
                  backgroundColor: isLightPlinth
                    ? 'rgba(255,255,255,0.65)'
                    : 'rgba(255,255,255,0.12)',
                }}
              >
                <RotateCw className={`h-3.5 w-3.5 ${isFlipping ? 'animate-spin' : ''}`} />
                <span>翻至 {activeSide === 'A' ? 'B面' : 'A面'}</span>
              </button>
            </div>

            <div
              className="mt-2 flex items-center justify-between px-1 text-[11px] opacity-80"
              style={{ color: onPlinthMuted }}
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
