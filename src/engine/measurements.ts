import { IDX, SYMMETRY_PAIRS, MIDLINE_ANCHORS } from './landmarks';
import { dist2, dist3 } from './geometry';
import type { Landmarks, Point3 } from './types';

function req(lm: Landmarks, i: number): Point3 | null {
  return lm && i >= 0 && i < lm.length ? lm[i] : null;
}
function ratio(num: number | null, den: number | null): number | null {
  if (num === null || den === null || Math.abs(den) < 1e-9) return null;
  return num / den;
}
function d2(lm: Landmarks, a: number, b: number): number | null {
  const pa = req(lm, a);
  const pb = req(lm, b);
  return pa && pb ? dist2(pa, pb) : null;
}
function d3(lm: Landmarks, a: number, b: number): number | null {
  const pa = req(lm, a);
  const pb = req(lm, b);
  return pa && pb ? dist3(pa, pb) : null;
}
function mean(nums: number[]): number | null {
  return nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

/** 3D interpupillary distance from iris centers (468, 473), with eye-corner fallback. */
export function interpupillaryDistance(lm: Landmarks): number | null {
  return d3(lm, IDX.LEFT_IRIS_CENTER, IDX.RIGHT_IRIS_CENTER)
    ?? d2(lm, IDX.LEFT_EYE_OUTER, IDX.RIGHT_EYE_OUTER)
    ?? d2(lm, IDX.LEFT_EYE_INNER, IDX.RIGHT_EYE_INNER);
}

// ── Eyes ───────────────────────────────────────────────────────────────────

export function canthalTilt(lm: Landmarks): number | null {
  const tilts: number[] = [];
  for (const [outer, inner] of [
    [IDX.LEFT_EYE_OUTER, IDX.LEFT_EYE_INNER],
    [IDX.RIGHT_EYE_OUTER, IDX.RIGHT_EYE_INNER],
  ] as const) {
    const po = req(lm, outer);
    const pi = req(lm, inner);
    if (!po || !pi) continue;
    // Positive when the outer corner sits higher than the inner corner (y down).
    tilts.push((-Math.atan2(po.y - pi.y, po.x - pi.x) * 180) / Math.PI);
  }
  return mean(tilts);
}

export function eyeAspectRatio(lm: Landmarks): number | null {
  const ears: number[] = [];
  for (const [outer, inner, upper, lower] of [
    [IDX.LEFT_EYE_OUTER, IDX.LEFT_EYE_INNER, IDX.LEFT_EYE_UPPER, IDX.LEFT_EYE_LOWER],
    [IDX.RIGHT_EYE_OUTER, IDX.RIGHT_EYE_INNER, IDX.RIGHT_EYE_UPPER, IDX.RIGHT_EYE_LOWER],
  ] as const) {
    const v = d2(lm, upper, lower);
    const h = d2(lm, outer, inner);
    if (v !== null && h !== null && h > 1e-9) ears.push(v / h);
  }
  return mean(ears);
}

export function ipdWidthRatio(lm: Landmarks): number | null {
  return ratio(interpupillaryDistance(lm), d2(lm, IDX.CHEEK_LEFT, IDX.CHEEK_RIGHT));
}

export function intercanthalRatio(lm: Landmarks): number | null {
  const inter = d2(lm, IDX.LEFT_EYE_INNER, IDX.RIGHT_EYE_INNER);
  const wL = d2(lm, IDX.LEFT_EYE_OUTER, IDX.LEFT_EYE_INNER);
  const wR = d2(lm, IDX.RIGHT_EYE_OUTER, IDX.RIGHT_EYE_INNER);
  if (wL === null || wR === null) return null;
  return ratio(inter, (wL + wR) / 2);
}

export function eyebrowTilt(lm: Landmarks): number | null {
  const tilts: number[] = [];
  for (const [outer, inner] of [
    [IDX.LEFT_BROW_OUTER, IDX.LEFT_BROW_INNER],
    [IDX.RIGHT_BROW_OUTER, IDX.RIGHT_BROW_INNER],
  ] as const) {
    const po = req(lm, outer);
    const pi = req(lm, inner);
    if (!po || !pi) continue;
    tilts.push((Math.atan2(pi.y - po.y, pi.x - po.x) * 180) / Math.PI);
  }
  return mean(tilts);
}

// ── Jawline & Lips ─────────────────────────────────────────────────────────

export function lowerThirdRatio(lm: Landmarks): number | null {
  return ratio(d2(lm, IDX.CHIN, IDX.SUBNASALE), d2(lm, IDX.SUBNASALE, IDX.GLABELLA));
}

export function chinPhiltrumRatio(lm: Landmarks): number | null {
  return ratio(d2(lm, IDX.CHIN, IDX.PHILTRUM_TOP), d2(lm, IDX.PHILTRUM_TOP, IDX.SUBNASALE));
}

export function bigonialBizygomatic(lm: Landmarks): number | null {
  return ratio(d2(lm, IDX.GONION_LEFT, IDX.GONION_RIGHT), d2(lm, IDX.CHEEK_LEFT, IDX.CHEEK_RIGHT));
}

// ── Cheeks / Midface ───────────────────────────────────────────────────────

export function fwr(lm: Landmarks): number | null {
  return ratio(d2(lm, IDX.CHEEK_LEFT, IDX.CHEEK_RIGHT), d2(lm, IDX.GLABELLA, IDX.SUBNASALE));
}

export function midfaceCompactness(lm: Landmarks): number | null {
  return ratio(d2(lm, IDX.GLABELLA, IDX.SUBNASALE), d2(lm, IDX.GLABELLA, IDX.CHIN));
}

export function noseToIntercanthal(lm: Landmarks): number | null {
  return ratio(d2(lm, IDX.ALAR_LEFT, IDX.ALAR_RIGHT), d2(lm, IDX.LEFT_EYE_INNER, IDX.RIGHT_EYE_INNER));
}

// ── Symmetry & Harmony ─────────────────────────────────────────────────────

/** Mean normalized horizontal + vertical deviation across bilateral pairs. */
export function symmetryDeviation(lm: Landmarks): number | null {
  const glabella = req(lm, IDX.GLABELLA);
  const faceW = d2(lm, IDX.CHEEK_LEFT, IDX.CHEEK_RIGHT);
  if (!glabella || faceW === null || faceW < 1e-9) return null;
  const midX = glabella.x;
  const devs: number[] = [];
  for (const [ia, ib] of SYMMETRY_PAIRS) {
    const a = req(lm, ia);
    const b = req(lm, ib);
    if (!a || !b) continue;
    devs.push(Math.abs(a.x + b.x - 2 * midX) / 2 / faceW);
    devs.push(Math.abs(a.y - b.y) / faceW);
  }
  return mean(devs);
}

export function eyeHeightDelta(lm: Landmarks): number | null {
  const w = d2(lm, IDX.CHEEK_LEFT, IDX.CHEEK_RIGHT);
  const l = d2(lm, IDX.LEFT_EYE_UPPER, IDX.LEFT_EYE_LOWER);
  const r = d2(lm, IDX.RIGHT_EYE_UPPER, IDX.RIGHT_EYE_LOWER);
  const lTop = req(lm, IDX.LEFT_EYE_UPPER);
  const rTop = req(lm, IDX.RIGHT_EYE_UPPER);
  if (w === null || l === null || r === null || !lTop || !rTop) return null;
  return Math.abs(lTop.y - rTop.y + (l - r) / 2) / w;
}

export function midlineDrift(lm: Landmarks): number | null {
  const glabella = req(lm, IDX.GLABELLA);
  const faceW = d2(lm, IDX.CHEEK_LEFT, IDX.CHEEK_RIGHT);
  if (!glabella || faceW === null || faceW < 1e-9) return null;
  const drifts: number[] = [];
  for (const i of MIDLINE_ANCHORS) {
    const p = req(lm, i);
    if (p) drifts.push(Math.abs(p.x - glabella.x) / faceW);
  }
  return mean(drifts);
}

export function mouthCornerSymmetry(lm: Landmarks): number | null {
  const glabella = req(lm, IDX.GLABELLA);
  const faceW = d2(lm, IDX.CHEEK_LEFT, IDX.CHEEK_RIGHT);
  const ml = req(lm, IDX.MOUTH_LEFT);
  const mr = req(lm, IDX.MOUTH_RIGHT);
  if (!glabella || !ml || !mr || faceW === null || faceW < 1e-9) return null;
  return Math.abs(Math.abs(ml.x - glabella.x) - Math.abs(mr.x - glabella.x)) / faceW;
}

export function thirdsBalance(lm: Landmarks): number | null {
  const upper = d2(lm, IDX.FOREHEAD_TOP, IDX.GLABELLA);
  const mid = d2(lm, IDX.GLABELLA, IDX.SUBNASALE);
  if (upper === null || mid === null) return null;
  return ratio(Math.abs(upper - mid), mid);
}
