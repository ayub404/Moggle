import { IDX, FACE_OVAL } from './landmarks';
import type { Landmarks, QualityReport } from './types';

type ImageDataLike = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

function lumaAt(data: Uint8ClampedArray, i: number): number {
  return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
}

function isFinitePoint(p: { x: number; y: number; z: number } | undefined | null): boolean {
  return !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
}

export function landmarkVisibility(lm: Landmarks): number {
  if (!lm || lm.length === 0) return 0;
  let ok = 0;
  for (const p of lm) {
    if (isFinitePoint(p)) ok++;
  }
  return ok / lm.length;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Compute the full quality report per the research spec. */
export function analyzeImageQuality(image: ImageDataLike, lm?: Landmarks | null): QualityReport {
  const { data, width, height } = image;
  const nPixels = width * height;
  const gray = new Float64Array(nPixels);
  let sumLuma = 0;
  for (let i = 0; i < nPixels; i++) {
    const g = lumaAt(data, i * 4);
    gray[i] = g;
    sumLuma += g;
  }
  const meanLuma = nPixels > 0 ? sumLuma / nPixels : 0;

  // Left-right illumination asymmetry over the face region (else whole image).
  let x0 = 0;
  let x1 = width - 1;
  let y0 = 0;
  let y1 = height - 1;
  let midX = width / 2;
  if (lm && lm.length > IDX.GLABELLA) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const idx of FACE_OVAL) {
      const p = lm[idx];
      if (!isFinitePoint(p)) continue;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    if (Number.isFinite(minX) && Number.isFinite(maxX)) {
      x0 = Math.max(0, Math.floor(minX * width));
      x1 = Math.min(width - 1, Math.ceil(maxX * width));
      y0 = Math.max(0, Math.floor(minY * height));
      y1 = Math.min(height - 1, Math.ceil(maxY * height));
      const glabella = lm[IDX.GLABELLA];
      const li = lm[IDX.LEFT_EYE_INNER];
      const ri = lm[IDX.RIGHT_EYE_INNER];
      midX = glabella && isFinitePoint(glabella)
        ? glabella.x * width
        : li && ri ? ((li.x + ri.x) / 2) * width : (x0 + x1) / 2;
    }
  }
  let sumL = 0, nL = 0, sumR = 0, nR = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const g = gray[y * width + x];
      if (x < midX) { sumL += g; nL++; } else { sumR += g; nR++; }
    }
  }
  const meanL = nL > 0 ? sumL / nL : meanLuma;
  const meanR = nR > 0 ? sumR / nR : meanLuma;
  const shadowDelta = Math.abs(meanL - meanR) / 255;

  // Variance of the Laplacian (focus measure).
  let lapSum = 0;
  let lapSumSq = 0;
  let nLap = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap = gray[i - width] + gray[i + width] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      lapSum += lap;
      lapSumSq += lap * lap;
      nLap++;
    }
  }
  const lapMean = nLap > 0 ? lapSum / nLap : 0;
  const laplacianVariance = nLap > 0 ? Math.max(0, lapSumSq / nLap - lapMean * lapMean) : 0;

  const sLum = clamp01(1 - Math.abs(meanLuma - 128) / 128);
  const sSym = clamp01(1 - shadowDelta);
  const sFocus = clamp01(laplacianVariance / 100);
  const scanConfidence = Math.round(100 * (0.4 * sLum + 0.3 * sSym + 0.3 * sFocus));

  return {
    meanLuma,
    shadowDelta,
    laplacianVariance,
    sLum,
    sSym,
    sFocus,
    scanConfidence: clamp01(scanConfidence / 100) * 100,
    visibility: lm ? landmarkVisibility(lm) : 1,
  };
}

/** Analyze an offscreen canvas of the photo. */
export async function analyzeCanvasImage(
  image: HTMLImageElement | HTMLCanvasElement,
  lm?: Landmarks | null,
): Promise<QualityReport> {
  const size = image instanceof HTMLImageElement
    ? { width: image.naturalWidth, height: image.naturalHeight }
    : { width: image.width, height: image.height };
  if (size.width === 0 || size.height === 0) throw new Error('Unreadable image');
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(image, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return analyzeImageQuality({ data: imageData.data, width: canvas.width, height: canvas.height }, lm);
}

export function analyzeQuality(image: ImageDataLike, lm: Landmarks): QualityReport {
  return analyzeImageQuality(image, lm);
}
