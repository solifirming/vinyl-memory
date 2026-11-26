import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { VinylTheme } from '../../data/themes';
import type { PhotoCardItem } from '../../types/album';

interface PolaroidDeckProps {
  theme: VinylTheme;
  photos: PhotoCardItem[];
}

export function PolaroidDeck({ theme, photos }: PolaroidDeckProps) {
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);

  if (photos.length === 0) return null;
  const safeIndex = Math.min(index, photos.length - 1);
  const current = photos[safeIndex];

  const goPrev = () => {
    setIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const goNext = () => {
    setIndex((prev) => (prev + 1) % photos.length);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    startX.current = e.clientX;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    startX.current = null;
    if (dx > 40) goPrev();
    else if (dx < -40) goNext();
  };

  return (
    <section className="mx-auto mt-6 w-full max-w-md">
      <div className="mb-2.5 flex items-center justify-between px-1 text-xs">
        <span className="font-mono-cn tracking-widest uppercase" style={{ color: theme.textMuted }}>
          SIDE A · 回忆留影
        </span>
        <span className="font-mono-cn" style={{ color: theme.textMuted }}>
          {String(safeIndex + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
        </span>
      </div>

      {/* 拍立得纸框 */}
      <div
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        className="sleeve-shadow relative cursor-grab overflow-hidden rounded-[6px] border p-3.5 pb-5 transition-all active:cursor-grabbing"
        style={{
          backgroundColor: theme.isDark ? '#24242A' : '#FFFEFA',
          borderColor: theme.sleeveBorder,
        }}
      >
        <div
          onClick={goNext}
          className="aspect-[4/3] w-full overflow-hidden rounded-[2px] border"
          style={{ borderColor: theme.sleeveBorder }}
        >
          <img
            src={current.imageDataUrl}
            alt={current.caption || `回忆照片 ${safeIndex + 1}`}
            className="h-full w-full object-cover transition-opacity duration-300"
            draggable={false}
          />
        </div>

        <div className="mt-3.5 px-1">
          <p
            className="font-serif-cn min-h-[3rem] text-sm leading-relaxed"
            style={{ color: theme.textPrimary }}
          >
            {current.caption || '这一刻没有写下太多话，但旋律替我们记住了。'}
          </p>
          <div className="mt-2 flex items-center justify-between">
            <span className="font-mono-cn text-[11px]" style={{ color: theme.textMuted }}>
              {current.dateLabel || ''}
            </span>
            {photos.length > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="上一张照片"
                  onClick={goPrev}
                  className="rounded-full border p-1.5 transition hover:opacity-80"
                  style={{
                    borderColor: theme.sleeveBorder,
                    color: theme.textPrimary,
                  }}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="下一张照片"
                  onClick={goNext}
                  className="rounded-full border p-1.5 transition hover:opacity-80"
                  style={{
                    borderColor: theme.sleeveBorder,
                    color: theme.textPrimary,
                  }}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {photos.length > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {photos.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              aria-label={`查看第 ${idx + 1} 张`}
              onClick={() => setIndex(idx)}
              className="h-1.5 rounded-full transition-all"
              style={{
                width: idx === safeIndex ? '20px' : '6px',
                backgroundColor: idx === safeIndex ? theme.accent : theme.sleeveBorder,
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}
