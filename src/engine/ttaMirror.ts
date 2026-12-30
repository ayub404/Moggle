import type { Point3D } from './canonicalFace';
import type { ProcrustesResult } from './procrustes';

export function createMirroredCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const flipped = document.createElement('canvas');
  flipped.width = source.width;
  flipped.height = source.height;
  const ctx = flipped.getContext('2d');
  if (!ctx) throw new Error('Could not create 2D context for mirror TTA');
  ctx.translate(flipped.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(source, 0, 0);
  return flipped;
}

/**
 * Un-mirrors landmarks detected on a horizontally flipped image and swaps
 * left/right indices back into the original photo's anatomical order.
 */
export function unmirrorLandmarks(
  flippedLandmarks: Point3D[],
  mirrorPair468: number[]
): Point3D[] {
  const out: Point3D[] = new Array(flippedLandmarks.length);
  for (let i = 0; i < 468; i++) {
    const src = flippedLandmarks[mirrorPair468[i]];
    out[i] = { x: 1.0 - src.x, y: src.y, z: src.z };
  }
  if (flippedLandmarks.length >= 474) {
    out[468] = {
      x: 1.0 - flippedLandmarks[473].x,
      y: flippedLandmarks[473].y,
      z: flippedLandmarks[473].z,
    };
    out[473] = {
      x: 1.0 - flippedLandmarks[468].x,
      y: flippedLandmarks[468].y,
      z: flippedLandmarks[468].z,
    };
  }
  if (flippedLandmarks.length >= 478) {
    for (let i = 469; i <= 472; i++) {
      const twin = flippedLandmarks[i + 5];
      out[i] = { x: 1.0 - twin.x, y: twin.y, z: twin.z };
    }
    for (let i = 474; i <= 477; i++) {
      const twin = flippedLandmarks[i - 5];
      out[i] = { x: 1.0 - twin.x, y: twin.y, z: twin.z };
    }
  }
  return out;
}

export function averageMetricsRecord(
  a: Record<string, number>,
  b: Record<string, number>
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const key of Object.keys(a)) {
    out[key] = Number.isFinite(b[key]) ? (a[key] + b[key]) / 2 : a[key];
  }
  return out;
}

export function computeTtaDiscrepancy(
  orig: ProcrustesResult,
  unmirrored: ProcrustesResult
): number {
  let sumSq = 0;
  for (let i = 0; i < 468; i++) {
    const a = orig.qSpace[i];
    const b = unmirrored.qSpace[i];
    sumSq += (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  }
  return Math.sqrt(sumSq / 468);
}
