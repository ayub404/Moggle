import type { FaceMetrics } from '../engine/types';
import { PILLARS } from '../engine/config';
import type { PillarId } from '../engine/types';

export interface ShareCardOptions {
  /** Include the photo (cover-fit). */
  includePhoto?: boolean;
  /** Blur/crop photo for privacy. */
  blurPhoto?: boolean;
  /** Optional greeting shown above the score. */
  greeting?: string;
}

const W = 1080;
const H = 1920;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBar(ctx: CanvasRenderingContext2D, label: string, score: number, y: number) {
  ctx.font = '600 30px sans-serif';
  ctx.fillStyle = '#0F172A';
  ctx.fillText(label, 90, y);
  ctx.font = '700 36px sans-serif';
  ctx.fillStyle = '#6D28D9';
  ctx.textAlign = 'right';
  ctx.fillText(score.toFixed(0), 990, y);
  ctx.textAlign = 'left';
  roundRect(ctx, 90, y + 22, 900, 20, 10);
  ctx.fillStyle = '#EDE9FE';
  ctx.fill();
  roundRect(ctx, 90, y + 22, Math.max(12, (Math.max(0, Math.min(100, score)) / 100) * 900), 20, 10);
  ctx.fillStyle = '#7C3AED';
  ctx.fill();
}

export async function renderShareCard(
  image: HTMLImageElement | HTMLCanvasElement | undefined,
  metrics: FaceMetrics,
  options: ShareCardOptions = {},
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Dark blue -> purple hero gradient
  const hero = ctx.createLinearGradient(0, 0, W, 820);
  hero.addColorStop(0, '#0F172A');
  hero.addColorStop(0.55, '#1E1B4B');
  hero.addColorStop(1, '#6D28D9');
  ctx.fillStyle = hero;
  ctx.fillRect(0, 0, W, H);

  // Optional photo with privacy blur/crop toggle
  if (options.includePhoto && image) {
    let sw = 0, sh = 0;
    if (image instanceof HTMLImageElement) { sw = image.naturalWidth; sh = image.naturalHeight; }
    else if (image instanceof HTMLCanvasElement) { sw = image.width; sh = image.height; }
    if (sw > 0 && sh > 0) {
      const photoY = options.blurPhoto ? 260 : 170;
      const photoH = options.blurPhoto ? 520 : 620;
      ctx.save();
      roundRect(ctx, 80, photoY, 920, photoH, 36);
      ctx.clip();
      if (options.blurPhoto) ctx.filter = 'blur(14px)';
      const scale = Math.max(920 / sw, photoH / sh);
      ctx.drawImage(image as HTMLImageElement, (W - sw * scale) / 2, photoY + (photoH - sh * scale) / 2, sw * scale, sh * scale);
      ctx.restore();
    }
  }

  // Brand
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 42px sans-serif';
  ctx.fillText('Moggle', 80, 115);
  ctx.font = '500 24px sans-serif';
  ctx.fillStyle = '#EDE9FE';
  ctx.fillText(options.greeting ? `Hey, ${options.greeting}` : 'On-device facial geometry', 80, 155);

  // Score area
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 28px sans-serif';
  ctx.fillText('Overall', 80, 855);
  ctx.font = '800 130px sans-serif';
  ctx.fillText(metrics.overall !== null ? metrics.overall.toFixed(1) : '—', 80, 990);
  ctx.font = '500 26px sans-serif';
  ctx.fillStyle = '#EDE9FE';
  ctx.fillText(`/ 100   •   ${metrics.potential !== null ? metrics.potential.toFixed(1) : '—'} / 10.0 potential`, 80, 1035);

  // White breakdown panel
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, 40, 1100, 1000, 680, 40);
  ctx.fill();

  const ids = Object.keys(PILLARS) as PillarId[];
  let y = 1180;
  for (const id of ids) {
    drawBar(ctx, PILLARS[id].label, metrics.pillars[id] ?? 0, y);
    y += 120;
  }

  // Disclaimer
  ctx.fillStyle = '#EDE9FE';
  ctx.font = '500 22px sans-serif';
  ctx.fillText('Informational self-improvement estimate — not medical advice.', 80, H - 110);
  ctx.fillText('Analyzed 100% on-device. Photos never uploaded.', 80, H - 72);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to render share card'));
    }, 'image/png');
  });
}
