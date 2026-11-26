import { Disc3 } from 'lucide-react';
import { DEMO_ALBUM } from '../data/demoAlbum';
import { VINYL_THEMES } from '../data/themes';
import { AlbumViewer } from '../features/viewer/AlbumViewer';
import { isCleanCaptureMode } from '../lib/env';

interface DemoPageProps {
  onNavigate: (path: string) => void;
}

export function DemoPage({ onNavigate }: DemoPageProps) {
  const cleanMode = isCleanCaptureMode();
  const theme = VINYL_THEMES[DEMO_ALBUM.themeId];
  const shareUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://vinyl.srzf.asia';

  return (
    <AlbumViewer
      album={DEMO_ALBUM}
      cleanCaptureMode={cleanMode}
      shareUrl={shareUrl}
      footerSlot={
        <div className="mx-auto mt-8 max-w-md text-center">
          <div
            className="paper-grain rounded-2xl border p-5"
            style={{
              borderColor: theme.sleeveBorder,
              backgroundColor: theme.surfaceBg,
            }}
          >
            <p className="font-serif-cn text-sm font-semibold">
              把照片、语音与一封信，刻成专属黑胶唱片
            </p>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: theme.textMuted }}>
              支持免费上传照片先试听预览；满意后使用小红书订单兑换码即可生成永久分享链接与高清海报
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/create')}
              className="mt-4 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium transition active:scale-[0.98]"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText,
              }}
            >
              <Disc3 className="h-4 w-4" />
              免费试编我的专属唱片
            </button>
          </div>
        </div>
      }
    />
  );
}
