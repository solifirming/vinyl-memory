import type { ThemeId } from '../types/album';

export interface VinylTheme {
  id: ThemeId;
  name: string;
  subtitle: string;
  sceneHint: string;
  pageBg: string;
  surfaceBg: string;
  sleeveBg: string;
  sleeveBorder: string;
  plinthBg: string;
  plinthEdge: string;
  platterRing: string;
  tonearmMetal: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  isDark: boolean;
  posterBg: string;
  posterCardBg: string;
  posterInk: string;
  posterMuted: string;
}

export const VINYL_THEMES: Record<ThemeId, VinylTheme> = {
  walnut: {
    id: 'walnut',
    name: '胡桃暖木',
    subtitle: 'Warm Walnut',
    sceneHint: '恋爱纪念日 · 生日赠礼主力款',
    pageBg: '#F4EFE6',
    surfaceBg: '#FAF7F2',
    sleeveBg: '#F6F1E7',
    sleeveBorder: '#D8CFC0',
    plinthBg: '#3A261B',
    plinthEdge: '#26170F',
    platterRing: '#4D3628',
    tonearmMetal: '#D8CFC2',
    textPrimary: '#1E1B18',
    textMuted: '#6B6257',
    accent: '#C84B31',
    accentText: '#FFFFFF',
    isDark: false,
    posterBg: '#F4EFE6',
    posterCardBg: '#FCF9F3',
    posterInk: '#1E1B18',
    posterMuted: '#6E6459',
  },
  linen: {
    id: 'linen',
    name: '奶油松木',
    subtitle: 'Cream Linen',
    sceneHint: '闺蜜记忆 · 宠物纪念 · 日常治愈',
    pageBg: '#F3EFE6',
    surfaceBg: '#FBF8F3',
    sleeveBg: '#FAF5EC',
    sleeveBorder: '#DDD3C2',
    plinthBg: '#DFD3C3',
    plinthEdge: '#C4B39D',
    platterRing: '#B5A38C',
    tonearmMetal: '#7E766C',
    textPrimary: '#2B241D',
    textMuted: '#786C5E',
    accent: '#9C6644',
    accentText: '#FFFFFF',
    isDark: false,
    posterBg: '#F3EFE6',
    posterCardBg: '#FFFDF8',
    posterInk: '#2B241D',
    posterMuted: '#786C5E',
  },
  midnight: {
    id: 'midnight',
    name: '午夜丝绒',
    subtitle: 'Midnight Studio',
    sceneHint: '追星应援 · 暗调高级黑胶质感',
    pageBg: '#121215',
    surfaceBg: '#1C1C21',
    sleeveBg: '#232328',
    sleeveBorder: '#383841',
    plinthBg: '#17171A',
    plinthEdge: '#0B0B0D',
    platterRing: '#2E2E36',
    tonearmMetal: '#C9A96E',
    textPrimary: '#E8E4DC',
    textMuted: '#9B968C',
    accent: '#C9A96E',
    accentText: '#141311',
    isDark: true,
    posterBg: '#151518',
    posterCardBg: '#212126',
    posterInk: '#E8E4DC',
    posterMuted: '#9E998E',
  },
};

export const THEME_LIST: VinylTheme[] = [
  VINYL_THEMES.walnut,
  VINYL_THEMES.linen,
  VINYL_THEMES.midnight,
];
