export interface SkinLabMetrics {
  texture: number;        // std(fine L*) / median(L*); lower is smoother
  blemishes: number;      // fraction of outlier red/dark spots; lower is clearer
  unevenness: number;     // avg std of smoothed a* & b*; lower is more even
  underEye: number;       // normalized cheek-vs-undereye L* drop; lower is brighter
  cheekLightMean: number; // 0..100 L* (informational only — never used to penalize deep skin tones)
  sideLightDelta: number; // |L_left - L_right| / max(L_left, L_right, 1) strictly on cheek skin
  validPixelCount: number;
  /** Informational mean CIELAB a* and b* over cheek+forehead skin; never used in scoring. */
  cheekA?: number;
  cheekB?: number;
}

// Landmark 118 intentionally excluded from CHEEK_IDX so cheek and under-eye are strictly disjoint
export const CHEEK_IDX = [117, 101, 205, 207, 187, 123] as const;
export const UNDER_IDX = [24, 23, 22, 121, 120, 119, 118] as const;
export const FOREHEAD_IDX = [109, 10, 338, 337, 336, 9, 107, 108] as const;

const WARP_W = 350;
const WARP_H = 400;
const TARGET_EYE_DIST = 110;
const TARGET_CX = 175;
const TARGET_CY = 150;

export function srgbToLinear(c: number): number {
  const u = c / 255;
  return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
}

function labF(t: number): number {
  return t > 0.008856451679 ? Math.cbrt(t) : 7.787037 * t + 16 / 116;
}

export function rgbToLab(r8: number, g8: number, b8: number): [number, number, number] {
  const r = srgbToLinear(r8);
  const g = srgbToLinear(g8);
  const b = srgbToLinear(b8);
  const xr = labF((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const yr = labF(0.2126729 * r + 0.7151522 * g + 0.0721750 * b);
  const zr = labF((0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883);
  return [116 * yr - 16, 500 * (xr - yr), 200 * (yr - zr)];
}

export function gaussianKernel1D(sigma: number): Float32Array {
  const radius = Math.max(1, Math.ceil(sigma * 3));
  const kernel = new Float32Array(radius * 2 + 1);
  const denom = 2 * sigma * sigma;
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const w = Math.exp(-(i * i) / denom);
    kernel[i + radius] = w;
    sum += w;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;
  return kernel;
}

export function blurChannel(
  src: Float32Array,
  w: number,
  h: number,
  sigma: number
): Float32Array {
  const k = gaussianKernel1D(sigma);
  const rad = (k.length - 1) >> 1;
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -rad; i <= rad; i++) {
        const sx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i;
        acc += src[row + sx] * k[i + rad];
      }
      tmp[row + x] = acc;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -rad; i <= rad; i++) {
        const sy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i;
        acc += tmp[sy * w + x] * k[i + rad];
      }
      out[y * w + x] = acc;
    }
  }
  return out;
}

export function convexHull(pts: Array<[number, number]>): Array<[number, number]> {
  const sorted = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Array<[number, number]> = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

export function medianOf(arr: number[]): number {
  if (arr.length === 0) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length & 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function meanOf(arr: number[]): number {
  if (arr.length === 0) return 0;
  let sum = 0;
  for (const v of arr) sum += v;
  return sum / arr.length;
}

export function stdOf(arr: number[]): number {
  if (arr.length < 2) return 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  const mean = sum / arr.length;
  let v = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - mean;
    v += d * d;
  }
  return Math.sqrt(v / arr.length);
}

/**
 * Pure computation helper (testable in Node without DOM canvas).
 */
export function computeSkinMetricsFromLabArrays(
  L: Float32Array,
  A: Float32Array,
  B: Float32Array,
  w: number,
  h: number,
  leftCheekMask: Uint8Array,
  rightCheekMask: Uint8Array,
  underMask: Uint8Array,
  foreheadMask: Uint8Array
): SkinLabMetrics | null {
  const pxCount = w * h;
  const Lfine = blurChannel(L, w, h, 1.0);
  const Lspot = blurChannel(L, w, h, 4.5);
  const Aspot = blurChannel(A, w, h, 4.5);
  const Asmooth = blurChannel(A, w, h, 3.0);
  const Bsmooth = blurChannel(B, w, h, 3.0);

  const skinL: number[] = [];
  const cheekL: number[] = [];
  const leftCheekL: number[] = [];
  const rightCheekL: number[] = [];
  const underL: number[] = [];

  for (let i = 0; i < pxCount; i++) {
    const isUnder = underMask[i] === 1;
    const isLeftCheek = leftCheekMask[i] === 1 && !isUnder;
    const isRightCheek = rightCheekMask[i] === 1 && !isUnder;
    const isCheek = isLeftCheek || isRightCheek;
    const isSkin = isCheek || foreheadMask[i] === 1;

    if (isUnder) underL.push(L[i]);
    if (isLeftCheek) leftCheekL.push(L[i]);
    if (isRightCheek) rightCheekL.push(L[i]);
    if (isCheek) cheekL.push(L[i]);
    if (isSkin) skinL.push(L[i]);
  }

  if (skinL.length < 20 || cheekL.length < 10 || underL.length < 5) return null;

  const base = Math.max(medianOf(skinL), 1.0);
  const cheekMed = Math.max(medianOf(cheekL), 1.0);
  const underMed = medianOf(underL);
  const medLeft = medianOf(leftCheekL);
  const medRight = medianOf(rightCheekL);
  const sideLightDelta =
    medLeft > 0 || medRight > 0
      ? Math.abs(medLeft - medRight) / Math.max(medLeft, medRight, 1.0)
      : 0;

  const fineVals: number[] = [];
  const smoothAVals: number[] = [];
  const smoothBVals: number[] = [];
  let spotHits = 0;
  let skinTotal = 0;

  for (let i = 0; i < pxCount; i++) {
    const isUnder = underMask[i] === 1;
    const isCheek = (leftCheekMask[i] === 1 || rightCheekMask[i] === 1) && !isUnder;
    if (!isCheek && foreheadMask[i] !== 1) continue;

    skinTotal++;
    fineVals.push(L[i] - Lfine[i]);
    smoothAVals.push(Asmooth[i]);
    smoothBVals.push(Bsmooth[i]);

    const isRedSpot = A[i] - Aspot[i] > 5.0;
    const isDarkSpot = Lspot[i] - L[i] > 0.09 * base;
    if (isRedSpot || isDarkSpot) spotHits++;
  }

  return {
    texture: stdOf(fineVals) / base,
    blemishes: spotHits / Math.max(skinTotal, 1),
    unevenness: (stdOf(smoothAVals) + stdOf(smoothBVals)) / 2,
    underEye: Math.max(0, (cheekMed - underMed) / cheekMed),
    cheekLightMean: cheekMed,
    sideLightDelta,
    validPixelCount: skinTotal,
    cheekA: meanOf(smoothAVals),
    cheekB: meanOf(smoothBVals),
  };
}

function rasterizeMasks(polygons: Array<Array<[number, number]>>): Uint8Array {
  const c = document.createElement('canvas');
  c.width = WARP_W;
  c.height = WARP_H;
  const ctx = c.getContext('2d');
  if (!ctx) return new Uint8Array(WARP_W * WARP_H);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, WARP_W, WARP_H);
  ctx.fillStyle = '#fff';
  for (const poly of polygons) {
    const hull = convexHull(poly);
    if (hull.length < 3) continue;
    ctx.beginPath();
    ctx.moveTo(hull[0][0], hull[0][1]);
    for (let i = 1; i < hull.length; i++) ctx.lineTo(hull[i][0], hull[i][1]);
    ctx.closePath();
    ctx.fill();
  }
  const rgba = ctx.getImageData(0, 0, WARP_W, WARP_H).data;
  const mask = new Uint8Array(WARP_W * WARP_H);
  for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4] > 127 ? 1 : 0;
  return mask;
}

export function analyzeSkinLab(
  sourceCanvas: HTMLCanvasElement,
  rawLandmarks: Array<{ x: number; y: number }>,
  mirrorPair468: number[]
): SkinLabMetrics | null {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  if (sw < 16 || sh < 16 || rawLandmarks.length < 468) return null;

  const pts = rawLandmarks.slice(0, 468).map((l) => [l.x * sw, l.y * sh] as [number, number]);
  const eyeR: [number, number] = [(pts[33][0] + pts[133][0]) / 2, (pts[33][1] + pts[133][1]) / 2];
  const eyeL: [number, number] = [(pts[362][0] + pts[263][0]) / 2, (pts[362][1] + pts[263][1]) / 2];
  const dx = eyeL[0] - eyeR[0];
  const dy = eyeL[1] - eyeR[1];
  const eyeDist = Math.hypot(dx, dy);
  if (eyeDist < 12) return null;

  const angle = Math.atan2(dy, dx);
  const scale = TARGET_EYE_DIST / eyeDist;
  const midX = (eyeR[0] + eyeL[0]) / 2;
  const midY = (eyeR[1] + eyeL[1]) / 2;

  const warp = document.createElement('canvas');
  warp.width = WARP_W;
  warp.height = WARP_H;
  const wctx = warp.getContext('2d');
  if (!wctx) return null;
  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.translate(TARGET_CX, TARGET_CY);
  wctx.rotate(-angle);
  wctx.scale(scale, scale);
  wctx.translate(-midX, -midY);
  wctx.drawImage(sourceCanvas, 0, 0);

  const cosA = Math.cos(-angle);
  const sinA = Math.sin(-angle);
  const wpts = pts.map(([px, py]): [number, number] => {
    const tx = (px - midX) * scale;
    const ty = (py - midY) * scale;
    return [TARGET_CX + tx * cosA - ty * sinA, TARGET_CY + tx * sinA + ty * cosA];
  });

  const pick = (ids: readonly number[]) => ids.map((id) => wpts[id]);
  const rightCheekIds = CHEEK_IDX.map((id) => mirrorPair468[id]);
  const rightUnderIds = UNDER_IDX.map((id) => mirrorPair468[id]);

  const underMask = rasterizeMasks([pick(UNDER_IDX), pick(rightUnderIds)]);
  const leftCheekMask = rasterizeMasks([pick(CHEEK_IDX)]);
  const rightCheekMask = rasterizeMasks([pick(rightCheekIds)]);
  const foreheadMask = rasterizeMasks([pick(FOREHEAD_IDX)]);

  const pxCount = WARP_W * WARP_H;
  const rgba = wctx.getImageData(0, 0, WARP_W, WARP_H).data;
  const L = new Float32Array(pxCount);
  const A = new Float32Array(pxCount);
  const B = new Float32Array(pxCount);
  for (let i = 0; i < pxCount; i++) {
    const o = i * 4;
    const [l, a, b] = rgbToLab(rgba[o], rgba[o + 1], rgba[o + 2]);
    L[i] = l;
    A[i] = a;
    B[i] = b;
  }

  const res = computeSkinMetricsFromLabArrays(
    L,
    A,
    B,
    WARP_W,
    WARP_H,
    leftCheekMask,
    rightCheekMask,
    underMask,
    foreheadMask
  );
  if (!res || res.validPixelCount < 200) return null;
  return res;
}
