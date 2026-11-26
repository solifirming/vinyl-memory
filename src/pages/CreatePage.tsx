import { useEffect, useState } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { VINYL_THEMES } from '../data/themes';
import { AlbumEditor } from '../features/editor/AlbumEditor';
import { PublishModal } from '../features/editor/PublishModal';
import { clearDraft, loadDraft, saveDraft } from '../lib/draftDb';
import type { AlbumDraft } from '../types/album';

interface CreatePageProps {
  onNavigate: (path: string) => void;
}

function createInitialDraft(): AlbumDraft {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return {
    themeId: 'walnut',
    title: '',
    subtitle: '',
    dateLabel: `${y}.${m}.${d}`,
    catalogNo: `VM-${y}-01`,
    coverDataUrl: '',
    photos: [],
    audioMode: 'builtin',
    builtinTrackId: 'warm-guitar',
    customAudioDataUrl: null,
    customAudioMimeType: null,
    customAudioName: null,
    sideBTitle: '写给你的 B 面',
    sideBLetter: '',
    sideBPasscode: '',
  };
}

export function CreatePage({ onNavigate }: CreatePageProps) {
  const [draft, setDraft] = useState<AlbumDraft>(createInitialDraft);
  const [hydrated, setHydrated] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);

  useEffect(() => {
    let active = true;
    loadDraft('create').then((saved) => {
      if (active && saved) {
        setDraft(saved);
      }
      if (active) setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const id = window.setTimeout(() => {
      void saveDraft(draft, 'create');
    }, 300);
    return () => window.clearTimeout(id);
  }, [draft, hydrated]);

  const theme = VINYL_THEMES[draft.themeId];

  const handleReset = async () => {
    await clearDraft('create');
    setDraft(createInitialDraft());
  };

  return (
    <>
      <AlbumEditor
        mode="create"
        draft={draft}
        onChange={setDraft}
        submitLabel="兑换码核销并生成唱片"
        onSubmit={() => setPublishOpen(true)}
        headerBanner={
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
            <div>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-1 text-xs opacity-75 hover:opacity-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                先听一听示范唱片
              </button>
              <h1 className="font-serif-cn mt-1 text-2xl font-semibold">
                制作专属电子黑胶唱片
              </h1>
              <p className="text-xs" style={{ color: theme.textMuted }}>
                编辑过程自动缓存在本机，支持先预览全部互动效果再输码发布
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleReset()}
              className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs"
              style={{ borderColor: theme.sleeveBorder, color: theme.textMuted }}
            >
              <RotateCcw className="h-3 w-3" />
              清空草稿
            </button>
          </div>
        }
      />

      <PublishModal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        draft={draft}
      />
    </>
  );
}
