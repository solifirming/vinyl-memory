const MAX_LONG_EDGE = 1200;
const TARGET_MAX_BYTES = 140 * 1024; // 140 KB 硬上限，9 张图合计稳妥低于 1.8 MiB

let cachedWebpSupport: boolean | null = null;

function supportsWebpEncode(): boolean {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  const probe = document.createElement('canvas');
  probe.width = 2;
  probe.height = 2;
  cachedWebpSupport = probe.toDataURL('image/webp').startsWith('data:image/webp');
  return cachedWebpSupport;
}

function estimateBase64Bytes(dataUrl: string): number {
  const idx = dataUrl.indexOf('base64,');
  if (idx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(idx + 7);
  return Math.floor((b64.length * 3) / 4);
}

async function loadImageElement(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // 回退到 HTMLImageElement
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法读取该图片文件，请换一张 JPG/PNG/WebP 图片'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function compressImageFile(file: File): Promise<string> {
  if (file.type === 'image/svg+xml') {
    throw new Error('不支持 SVG 图片，请上传 JPG、PNG 或 WebP 照片');
  }

  const source = await loadImageElement(file);
  try {
    const mime = supportsWebpEncode() ? 'image/webp' : 'image/jpeg';
    const edges = [MAX_LONG_EDGE, 960, 760];
    const qualities = [0.82, 0.72, 0.62, 0.50];

    let bestDataUrl = '';
    for (const maxEdge of edges) {
      const ratio = Math.min(1, maxEdge / Math.max(source.width, source.height));
      const targetW = Math.max(1, Math.round(source.width * ratio));
      const targetH = Math.max(1, Math.round(source.height * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('浏览器画布初始化失败');
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      source.draw(ctx, targetW, targetH);

      for (const q of qualities) {
        const out = canvas.toDataURL(mime, q);
        bestDataUrl = out;
        if (estimateBase64Bytes(out) <= TARGET_MAX_BYTES) {
          return out;
        }
      }
    }
    return bestDataUrl;
  } finally {
    source.cleanup();
  }
}
