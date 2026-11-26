import QRCode from 'qrcode';
import type { VinylTheme } from '../../data/themes';

export interface PosterRenderInput {
  theme: VinylTheme;
  title: string;
  subtitle: string;
  dateLabel: string;
  catalogNo: string;
  coverDataUrl: string;
  shareUrl: string;
  previewWatermark: boolean;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapChineseLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const chars = Array.from(text.trim());
  if (chars.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length === maxLines - 1) {
        // 最后一行剩余截断加省略号
        let tail = current;
        for (let j = i + 1; j < chars.length; j++) {
          const nextTail = tail + chars[j];
          if (ctx.measureText(`${nextTail}…`).width > maxWidth) {
            lines.push(`${tail}…`);
            return lines;
          }
          tail = nextTail;
        }
        lines.push(tail);
        return lines;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  size: number,
) {
  const iw = img.naturalWidth || img.width || size;
  const ih = img.naturalHeight || img.height || size;
  const scale = Math.max(size / iw, size / ih);
  const sw = size / scale;
  const sh = size / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, size, size);
}

export async function renderVinylPosterDataUrl(
  input: PosterRenderInput,
): Promise<string> {
  const W = 1200;
  const H = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('浏览器画布不可用，无法生成海报');
  }

  const { theme } = input;

  // 1. 纸感背景与细微颗粒
  ctx.fillStyle = theme.posterBg;
  ctx.fillRect(0, 0, W, H);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  ctx.fillStyle = theme.isDark
    ? 'rgba(255, 255, 255, 0.025)'
    : 'rgba(40, 30, 20, 0.028)';
  for (let i = 0; i < 4800; i++) {
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }

  // 外框压线
  ctx.strokeStyle = theme.sleeveBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  // 2. 顶部编目头
  ctx.fillStyle = theme.posterMuted;
  ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText((input.catalogNo || 'VM-01').toUpperCase(), 92, 118);

  const badgeText = `${theme.name} · 33⅓ RPM`;
  const badgeMetrics = ctx.measureText(badgeText);
  ctx.fillText(badgeText, W - 92 - badgeMetrics.width, 118);

  // 强调色圆形印章
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.arc(W - 110 - badgeMetrics.width - 14, 110, 7, 0, Math.PI * 2);
  ctx.fill();

  // 3. 主视觉：左方实体封套 + 右侧半露黑胶唱片
  const sleeveX = 112;
  const sleeveY = 210;
  const sleeveSize = 680;
  const discCx = sleeveX + sleeveSize - 40;
  const discCy = sleeveY + sleeveSize / 2;
  const discR = 315;

  // 黑胶唱片投影
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.34)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetX = 14;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#151413';
  ctx.beginPath();
  ctx.arc(discCx, discCy, discR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 黑胶同心沟槽
  for (let r = 135; r < discR - 12; r += 8) {
    ctx.strokeStyle = r % 24 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(discCx, discCy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 黑胶弧形高光
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 44;
  ctx.beginPath();
  ctx.arc(discCx, discCy, 225, -0.55, 0.25);
  ctx.stroke();

  // 中心标贴
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.arc(discCx, discCy, 108, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.posterBg;
  ctx.beginPath();
  ctx.arc(discCx, discCy, 14, 0, Math.PI * 2);
  ctx.fill();

  // 封套投影与底纸
  ctx.save();
  ctx.shadowColor = 'rgba(18, 14, 10, 0.28)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = theme.posterCardBg;
  ctx.fillRect(sleeveX, sleeveY, sleeveSize, sleeveSize);
  ctx.restore();

  ctx.strokeStyle = theme.sleeveBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(sleeveX, sleeveY, sleeveSize, sleeveSize);

  // 左侧封套折痕线
  ctx.strokeStyle = theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(30,27,24,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sleeveX + 24, sleeveY + 14);
  ctx.lineTo(sleeveX + 24, sleeveY + sleeveSize - 14);
  ctx.stroke();

  // 封套封面图
  const coverPad = 48;
  const imgSize = sleeveSize - coverPad * 2;
  const coverImg = await loadImageSafe(input.coverDataUrl);
  if (coverImg) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(sleeveX + coverPad, sleeveY + coverPad, imgSize, imgSize);
    ctx.clip();
    drawCoverImage(ctx, coverImg, sleeveX + coverPad, sleeveY + coverPad, imgSize);
    ctx.restore();
  } else {
    ctx.fillStyle = theme.sleeveBg;
    ctx.fillRect(sleeveX + coverPad, sleeveY + coverPad, imgSize, imgSize);
  }
  ctx.strokeStyle = theme.sleeveBorder;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(sleeveX + coverPad, sleeveY + coverPad, imgSize, imgSize);

  // 4. 专辑标题、副标题与日期印章
  ctx.fillStyle = theme.posterInk;
  ctx.font = 'bold 54px "Songti SC", "Noto Serif SC", Georgia, serif';
  const titleLines = wrapChineseLines(ctx, input.title || '未命名唱片', W - 184, 2);
  let textY = 995;
  for (const line of titleLines) {
    ctx.fillText(line, 92, textY);
    textY += 70;
  }

  ctx.fillStyle = theme.posterMuted;
  ctx.font = '400 30px "PingFang SC", "Microsoft YaHei", sans-serif';
  const subLines = wrapChineseLines(
    ctx,
    input.subtitle || '有些声音和画面，值得单独刻成一张唱片',
    W - 220,
    2,
  );
  let subY = textY + 12;
  for (const line of subLines) {
    ctx.fillText(line, 92, subY);
    subY += 44;
  }

  // 日期小标签
  if (input.dateLabel) {
    ctx.fillStyle = theme.accent;
    ctx.font = '600 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(input.dateLabel, 92, Math.max(subY + 26, 1205));
  }

  // 分隔虚线
  ctx.save();
  ctx.setLineDash([8, 10]);
  ctx.strokeStyle = theme.sleeveBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(92, 1265);
  ctx.lineTo(W - 92, 1265);
  ctx.stroke();
  ctx.restore();

  // 5. 底部二维码与指引语
  const qrSize = 206;
  const qrX = W - 92 - qrSize;
  const qrY = 1310;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX - 14, qrY - 14, qrSize + 28, qrSize + 28);
  ctx.strokeStyle = theme.sleeveBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX - 14, qrY - 14, qrSize + 28, qrSize + 28);

  const qr = QRCode.create(input.shareUrl, { errorCorrectionLevel: 'M' });
  const count = qr.modules.size;
  const cell = qrSize / count;
  ctx.fillStyle = '#141311';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.modules.get(r, c)) {
        ctx.fillRect(
          qrX + c * cell,
          qrY + r * cell,
          Math.ceil(cell),
          Math.ceil(cell),
        );
      }
    }
  }

  ctx.fillStyle = theme.posterInk;
  ctx.font = 'bold 30px "Songti SC", "Noto Serif SC", Georgia, serif';
  ctx.fillText('扫码放上唱针，聆听专属黑胶', 92, 1378);

  ctx.fillStyle = theme.posterMuted;
  ctx.font = '400 23px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('建议长按保存本海报，作为线下实体留念卡片', 92, 1428);

  ctx.font = '400 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  const safeHostLabel = input.shareUrl.replace(/^https?:\/\//, '');
  ctx.fillText(
    safeHostLabel.length > 46 ? `${safeHostLabel.slice(0, 45)}…` : safeHostLabel,
    92,
    1476,
  );

  // 6. 试编预览态斜向水印
  if (input.previewWatermark) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.42);
    ctx.fillStyle = theme.isDark
      ? 'rgba(255, 255, 255, 0.14)'
      : 'rgba(30, 27, 24, 0.14)';
    ctx.font = 'bold 48px "PingFang SC", sans-serif';
    for (let row = -600; row <= 600; row += 280) {
      for (let col = -500; col <= 500; col += 560) {
        ctx.fillText('试听样片 · PREVIEW', col, row);
      }
    }
    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}
