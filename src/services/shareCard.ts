import type { FaceMetrics } from '../engine/types';

export interface ShareCardOptions {
  /** Include the photo (cover-fit). */
  includePhoto?: boolean;
  /** Apply a blur filter to the photo (approximate "blurred/cropped photo toggle"). */
  blurPhoto?: boolean;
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
  ctx.font = '28px sans-serif';
  ctx.fillStyle = '#e5e7eb';
  ctx.fillText(label, 80, y);
  ctx.font = '72px sans-serif';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText(score.toFixed(0), 80, y + 70);
  // bar
  const barW = 900;
  const ratio = Math.max(0, Math.min(1, score / 100));
  roundRect(ctx, 80, y + 100, barW, 24, 12);
  ctx.fillStyle = `rgba(34, 211, 238, ${0.15 + 0.85 * ratio})`;
  ctx.fill();
}

export async function renderShareCard(
  image: HTMLImageElement | HTMLCanvasElement,
  metrics: FaceMetrics,
  options: ShareCardOptions = {},
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  // background
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0b0f19');
  grad.addColorStop(1, '#111827');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // photo (cover fit)
  if (options.includePhoto) {
    let sw = 0;
    let sh = 0;
    if (image instanceof HTMLImageElement) {
      sw = image.naturalWidth;
      sh = image.naturalHeight;
    } else if (image instanceof HTMLCanvasElement) {
      sw = image.width;
      sh = image.height;
    }
    if (sw > 0 && sh > 0) {
      const scale = Math.max(W / sw, H / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.save();
      if (options.blurPhoto) {
        ctx.filter = 'blur(10px)';
      }
      ctx.drawImage(image as HTMLImageElement, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.restore();
    }
  }

  // Overall / Potential
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '32px sans-serif';
  ctx.fillText('Overall', 80, 220);
  ctx.font = '96px sans-serif';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText(metrics.overall !== null ? metrics.overall.toFixed(1) : '—', 80, 340);
  ctx.font = '28px sans-serif';
  ctx.fillText('Potential', 80, 430);
  ctx.font = '96px sans-serif';
  ctx.fillStyle = '#818cf8';
  ctx.fillText(metrics.potential !== null ? metrics.potential.toFixed(1) : '—', 80, 540);

  // Pillar bars (5 equal pillars)
  const pillarDefs: Array<{ label: string; score: number | null }> = [
    { label: 'Eyes', score: metrics.pillars.eyes },
    { label: 'Jawline & Lips', score: metrics.pillars.jawline },
    { label: 'Cheeks / Midface', score: metrics.pillars.cheeks },
    { label: 'Symmetry', score: metrics.pillars.symmetry },
    { label: 'Presentation', score: metrics.pillars.presentation },
  ];
  let y = 620;
  for (const def of pillarDefs) {
    drawBar(ctx, def.label, def.score ?? 0, y);
    y += 110;
  }

  // Skin clarity note
  ctx.fillStyle = '#9ca3af';
  ctx.font = '24px sans-serif';
  ctx.fillText('Skin Clarity / Presentation Proxy (lighting-sensitive estimate, not medical)', 80, y + 40);

  // Disclaimer
  ctx.fillStyle = '#6b7280';
  ctx.font = '22px sans-serif';
  ctx.fillText('Informational & self-improvement estimate based on photo geometry — not medical, dermatological, or objective human-worth evaluation.', 80, H - 120);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to render share card'));
    }, 'image/png');
  });
}
