import { IDX } from './landmarks';
import type { Landmarks, Point3 } from './types';

/**
 * Skin ROIs defined by landmark polygons (from the research spec:
 * forehead triangle glabella-outer brows-forehead, left/right cheek,
 * under-eye regions). All statistics come from real canvas pixels.
 */
export const SKIN_ROI_IDS = {
  forehead: [IDX.FOREHEAD_TOP, IDX.LEFT_BROW_OUTER, IDX.GLABELLA, IDX.RIGHT_BROW_OUTER],
  leftCheek: [IDX.LEFT_BROW_OUTER, IDX.CHEEK_LEFT, IDX.ALAR_LEFT, IDX.LEFT_EYE_LOWER],
  rightCheek: [IDX.RIGHT_BROW_OUTER, IDX.CHEEK_RIGHT, IDX.ALAR_RIGHT, IDX.RIGHT_EYE_LOWER],
  underEyeLeft: [IDX.LEFT_EYE_OUTER, IDX.LEFT_EYE_INNER, IDX.LEFT_EYE_LOWER],
  underEyeRight: [IDX.RIGHT_EYE_OUTER, IDX.RIGHT_EYE_INNER, IDX.RIGHT_EYE_LOWER],
} as const;

export interface SkinClarityResult {
  /** CIELAB L standard deviation of the forehead ROI. */
  sigmaL: number;
  /** CIELAB a standard deviation. */
  sigmaA: number;
  /** CIELAB b standard deviation. */
  sigmaB: number;
  /** Fraction of specular highlight pixels in cheek ROIs. */
  specularFraction: number;
  /** L_underEyeAvg - L_cheekAvg (negative = darker under-eye area). */
  undereyeDarkness: number;
  /** 0-100 presentation estimate derived from LAB variance (heuristic, non-medical). */
  evennessScore: number;
}

/** sRGB [0..255] -> CIELAB (D65). */
export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const lin = (c: number) => {
    const v = c / 255;
    return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92;
  };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = (R * 0.2126 + G * 0.7152 + B * 0.0722) / 1.0;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function pointInPolygon(px: number, py: number, poly: Point3[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

interface RoiStats {
  meanL: number;
  sigmaL: number;
  sigmaA: number;
  sigmaB: number;
  specularFraction: number;
}

function samplePolygon(data: Uint8ClampedArray, width: number, height: number, poly: Point3[]): RoiStats | null {
  if (poly.length < 3) return null;
  const xs = poly.map((p) => p.x);
  const ys = poly.map((p) => p.y);
  const x0 = Math.max(0, Math.floor(Math.min(...xs) * width));
  const x1 = Math.min(width - 1, Math.ceil(Math.max(...xs) * width));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) * height));
  const y1 = Math.min(height - 1, Math.ceil(Math.max(...ys) * height));
  const samples: Array<[number, number, number, boolean]> = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!pointInPolygon((x + 0.5) / width, (y + 0.5) / height, poly)) continue;
      const i = (y * width + x) * 4;
      if (i + 3 > data.length) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const [L, a, bb] = rgbToLab(r, g, b);
      samples.push([L, a, bb, 0.2126 * r + 0.7152 * g + 0.0722 * b > 240]);
    }
  }
  if (samples.length === 0) return null;
  const n = samples.length;
  const sum = (idx: 0 | 1 | 2) => samples.reduce((s, v) => s + v[idx], 0);
  const avg = (idx: 0 | 1 | 2) => sum(idx) / n;
  const std = (idx: 0 | 1 | 2, m: number) => Math.sqrt(samples.reduce((s, v) => s + (v[idx] - m) ** 2, 0) / n);
  const meanL = avg(0);
  return {
    meanL,
    sigmaL: std(0, meanL),
    sigmaA: std(1, avg(1)),
    sigmaB: std(2, avg(2)),
    specularFraction: samples.filter((v) => v[3]).length / n,
  };
}

export function extractSkinROIs(lm: Landmarks): Record<keyof typeof SKIN_ROI_IDS, Point3[]> | null {
  const maxIdx = Math.max(...Object.values(SKIN_ROI_IDS).flatMap((v) => v as readonly number[]));
  if (!lm || lm.length <= maxIdx) return null;
  const out = {} as Record<keyof typeof SKIN_ROI_IDS, Point3[]>;
  for (const [key, ids] of Object.entries(SKIN_ROI_IDS) as Array<[keyof typeof SKIN_ROI_IDS, readonly number[]]>) {
    out[key] = ids.map((i) => lm[i]).filter((p): p is Point3 => !!p);
  }
  return out;
}

/** Compute non-medical skin/presentation features from an offscreen canvas. */
export function computeSkinHeuristics(canvas: HTMLCanvasElement, lm: Landmarks): SkinClarityResult | null {
  const rois = extractSkinROIs(lm);
  if (!rois) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data, width, height } = imageData;

  const shiftDown = (poly: Point3[], dy: number): Point3[] => poly.map((p) => ({ ...p, y: p.y + dy }));
  const forehead = samplePolygon(data, width, height, rois.forehead);
  const cheekL = samplePolygon(data, width, height, rois.leftCheek);
  const cheekR = samplePolygon(data, width, height, rois.rightCheek);
  const underL = samplePolygon(data, width, height, shiftDown(rois.underEyeLeft, 0.025));
  const underR = samplePolygon(data, width, height, shiftDown(rois.underEyeRight, 0.025));
  if (!forehead || !cheekL || !cheekR || !underL || !underR) return null;

  const cheekLmean = (cheekL.meanL + cheekR.meanL) / 2;
  const underMean = (underL.meanL + underR.meanL) / 2;
  const meanSigma = (forehead.sigmaL + forehead.sigmaA + forehead.sigmaB) / 3;
  const normalizedVariance = Math.max(0, Math.min(1, meanSigma / 30));
  const evennessScore = Math.max(10, Math.min(100, 100 * (1 - normalizedVariance)));

  return {
    sigmaL: forehead.sigmaL,
    sigmaA: forehead.sigmaA,
    sigmaB: forehead.sigmaB,
    specularFraction: (cheekL.specularFraction + cheekR.specularFraction) / 2,
    undereyeDarkness: underMean - cheekLmean,
    evennessScore,
  };
}
