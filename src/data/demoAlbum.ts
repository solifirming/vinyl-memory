import type { PublicAlbum } from '../types/album';

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

const COVER_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <rect width="800" height="800" fill="#F3ECE0"/>
  <rect x="44" y="44" width="712" height="712" fill="none" stroke="#D7CCB8" stroke-width="2"/>
  <circle cx="400" cy="360" r="195" fill="#E6D5BE"/>
  <circle cx="465" cy="285" r="46" fill="#C84B31" opacity="0.88"/>
  <path d="M160 510 Q 320 430, 440 485 T 650 455" fill="none" stroke="#1E1B18" stroke-width="5" stroke-linecap="round"/>
  <path d="M185 555 Q 350 495, 520 545 T 640 520" fill="none" stroke="#1E1B18" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
  <path d="M350 315 C 345 270, 385 240, 405 275 C 425 240, 465 270, 460 315 C 455 365, 405 395, 405 395 C 405 395, 355 365, 350 315 Z" fill="none" stroke="#1E1B18" stroke-width="4.5"/>
  <text x="400" y="655" text-anchor="middle" font-family="serif" font-size="30" letter-spacing="8" fill="#1E1B18">AUTUMN TAPE NO.07</text>
</svg>
`);

const PHOTO_1_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <rect width="800" height="800" fill="#F7F1E7"/>
  <circle cx="560" cy="220" r="78" fill="#C84B31" opacity="0.85"/>
  <path d="M110 560 L 290 380 L 420 495 L 555 350 L 700 560 Z" fill="none" stroke="#1E1B18" stroke-width="5" stroke-linejoin="round"/>
  <path d="M90 610 H 710" stroke="#1E1B18" stroke-width="4"/>
  <path d="M220 265 Q 260 245, 295 265" fill="none" stroke="#1E1B18" stroke-width="4" stroke-linecap="round"/>
  <path d="M270 230 Q 305 210, 340 230" fill="none" stroke="#1E1B18" stroke-width="3.5" stroke-linecap="round"/>
</svg>
`);

const PHOTO_2_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <rect width="800" height="800" fill="#EFE8DA"/>
  <rect x="240" y="340" width="290" height="210" rx="18" fill="none" stroke="#1E1B18" stroke-width="5"/>
  <path d="M530 385 C 585 385, 585 480, 530 480" fill="none" stroke="#1E1B18" stroke-width="5"/>
  <line x1="205" y1="560" x2="575" y2="560" stroke="#1E1B18" stroke-width="5" stroke-linecap="round"/>
  <path d="M330 290 C 315 250, 355 230, 340 190" fill="none" stroke="#C84B31" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M395 290 C 380 250, 420 230, 405 190" fill="none" stroke="#C84B31" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M460 290 C 445 250, 485 230, 470 190" fill="none" stroke="#1E1B18" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
</svg>
`);

const PHOTO_3_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <rect width="800" height="800" fill="#F5EFE3"/>
  <circle cx="400" cy="400" r="180" fill="none" stroke="#1E1B18" stroke-width="5"/>
  <circle cx="400" cy="400" r="135" fill="none" stroke="#1E1B18" stroke-width="2" stroke-dasharray="10 12"/>
  <circle cx="400" cy="400" r="48" fill="#C84B31" opacity="0.88"/>
  <circle cx="400" cy="400" r="10" fill="#F5EFE3"/>
  <path d="M575 215 L 495 385" stroke="#1E1B18" stroke-width="6" stroke-linecap="round"/>
  <circle cx="575" cy="215" r="22" fill="none" stroke="#1E1B18" stroke-width="5"/>
</svg>
`);

const PHOTO_4_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <rect width="800" height="800" fill="#ECE4D4"/>
  <path d="M180 540 C 260 440, 320 440, 400 540 C 480 440, 540 440, 620 540" fill="none" stroke="#1E1B18" stroke-width="5" stroke-linecap="round"/>
  <circle cx="300" cy="310" r="42" fill="none" stroke="#1E1B18" stroke-width="5"/>
  <circle cx="500" cy="310" r="42" fill="none" stroke="#1E1B18" stroke-width="5"/>
  <path d="M400 185 A 65 65 0 1 1 360 285" fill="none" stroke="#C84B31" stroke-width="6" stroke-linecap="round"/>
  <line x1="150" y1="600" x2="650" y2="600" stroke="#1E1B18" stroke-width="3.5" stroke-dasharray="6 10"/>
</svg>
`);

export const DEMO_ALBUM: PublicAlbum = {
  slug: 'demo-walnut-01',
  themeId: 'walnut',
  title: '北山路的三点一刻',
  subtitle: '写给一起虚度过的第十九个秋天',
  dateLabel: '2026.10.18',
  catalogNo: 'VM-2026-07',
  coverDataUrl: COVER_SVG,
  photos: [
    {
      id: 'demo-1',
      imageDataUrl: PHOTO_1_SVG,
      caption: '西湖边等落日的那二十分钟，风吹散了整周赶方案的疲惫。',
      dateLabel: '10.02 · 傍晚',
    },
    {
      id: 'demo-2',
      imageDataUrl: PHOTO_2_SVG,
      caption: '街角手冲店窗台上两杯还没冷掉的深烘美式。',
      dateLabel: '10.09 · 午后',
    },
    {
      id: 'demo-3',
      imageDataUrl: PHOTO_3_SVG,
      caption: '旧唱片店里偶然翻到同一张七十年代爵士黑胶。',
      dateLabel: '10.14 · 晚间',
    },
    {
      id: 'demo-4',
      imageDataUrl: PHOTO_4_SVG,
      caption: '回程地铁上各自戴着一只耳机，听完这首三十二秒的循环吉他。',
      dateLabel: '10.18 · 归途',
    },
  ],
  audioMode: 'builtin',
  builtinTrackId: 'warm-guitar',
  hasCustomAudio: false,
  audioVersion: 1,
  sideBTitle: '翻到 B 面的一封短笺',
  hasSideBPasscode: false,
  sideBLetter:
    '如果日常总是被待办清单切得很碎，就把这张薄薄的电子黑胶留作一个小小的停顿按钮。\n\n不用等什么隆重的纪念日，只要在想喘口气的时候放上唱针，记住那天风里的桂花味和两杯半温的咖啡。\n\n下一段旋律响起的时候，我们再一起走过下一个秋天。',
  editExpiresAt: '2099-01-01T00:00:00.000Z',
  createdAt: '2026-10-18T15:15:00.000Z',
};
