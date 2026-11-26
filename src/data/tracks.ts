import type { BuiltinTrackId } from '../types/album';

export interface BuiltinTrackMeta {
  id: BuiltinTrackId;
  title: string;
  mood: string;
  durationLabel: string;
  url: string;
}

export const BUILTIN_TRACKS: BuiltinTrackMeta[] = [
  {
    id: 'warm-guitar',
    title: '午后暖调木吉他',
    mood: '日系告白 · 日常微光',
    durationLabel: '32s 循环',
    url: '/audio/warm-guitar.mp3',
  },
  {
    id: 'late-piano',
    title: '深夜爵士钢琴',
    mood: '纪念日 · 温柔沉静',
    durationLabel: '32s 循环',
    url: '/audio/late-piano.mp3',
  },
  {
    id: 'music-box',
    title: '旧橱窗八音盒',
    mood: '生日惊喜 · 复古童话',
    durationLabel: '29s 循环',
    url: '/audio/music-box.mp3',
  },
  {
    id: 'rainy-lofi',
    title: '窗边雨夜 Lo-fi',
    mood: '异地陪伴 · 深夜读信',
    durationLabel: '32s 循环',
    url: '/audio/rainy-lofi.mp3',
  },
  {
    id: 'ukulele-breeze',
    title: '海风尤克里里',
    mood: '闺蜜旅拍 · 宠物日常',
    durationLabel: '29s 循环',
    url: '/audio/ukulele-breeze.mp3',
  },
  {
    id: 'hearth-strings',
    title: '壁炉弦乐小品',
    mood: '深情致谢 · 厚重仪式感',
    durationLabel: '36s 循环',
    url: '/audio/hearth-strings.mp3',
  },
];

export function getBuiltinTrack(id: BuiltinTrackId): BuiltinTrackMeta {
  return BUILTIN_TRACKS.find((t) => t.id === id) ?? BUILTIN_TRACKS[0];
}
