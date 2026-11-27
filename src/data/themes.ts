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
  plinthTextureClass: string;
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
    sceneHint: '暖砂纸封套 · 朱砂红印章 · 纪念日主力款',
    pageBg: '#EAE0D0',
    surfaceBg: '#F6EFE4',
    sleeveBg: '#F4EBDD',
    sleeveBorder: '#CAB9A2',
    plinthBg: '#3A2317',
    plinthEdge: '#24140B',
    plinthTextureClass: 'plinth-walnut',
    platterRing: '#523424',
    tonearmMetal: '#DFD4C4',
    textPrimary: '#201814',
    textMuted: '#6D5C4E',
    accent: '#B93E28',
    accentText: '#FFFFFF',
    isDark: false,
    posterBg: '#EAE0D0',
    posterCardBg: '#F9F3E9',
    posterInk: '#201814',
    posterMuted: '#6D5C4E',
  },
  linen: {
    id: 'linen',
    name: '奶油松木',
    subtitle: 'Cream Linen',
    sceneHint: '清冷雾白纸 · 浅桦木底座 · 雾蓝点缀治愈款',
    pageBg: '#F1F5F5',
    surfaceBg: '#FFFFFF',
    sleeveBg: '#FBFBF9',
    sleeveBorder: '#CFD9DB',
    plinthBg: '#E3DCCA',
    plinthEdge: '#C7BDA9',
    plinthTextureClass: 'plinth-linen',
    platterRing: '#B7AD9A',
    tonearmMetal: '#6B7780',
    textPrimary: '#1F2930',
    textMuted: '#62737D',
    accent: '#486B7E',
    accentText: '#FFFFFF',
    isDark: false,
    posterBg: '#F1F5F5',
    posterCardBg: '#FFFFFF',
    posterInk: '#1F2930',
    posterMuted: '#62737D',
  },
  midnight: {
    id: 'midnight',
    name: '午夜丝绒',
    subtitle: 'Midnight Studio',
    sceneHint: '炭黑拉丝金属 · 香槟金字标 · 暗调应援款',
    pageBg: '#111115',
    surfaceBg: '#1B1B21',
    sleeveBg: '#23232B',
    sleeveBorder: '#3A3A46',
    plinthBg: '#18181E',
    plinthEdge: '#09090C',
    plinthTextureClass: 'plinth-midnight',
    platterRing: '#30303B',
    tonearmMetal: '#C9A96E',
    textPrimary: '#EAE6DD',
    textMuted: '#9B978E',
    accent: '#C9A96E',
    accentText: '#141311',
    isDark: true,
    posterBg: '#131318',
    posterCardBg: '#202028',
    posterInk: '#EAE6DD',
    posterMuted: '#9B978E',
  },
};

export const THEME_LIST: VinylTheme[] = [
  VINYL_THEMES.walnut,
  VINYL_THEMES.linen,
  VINYL_THEMES.midnight,
];
