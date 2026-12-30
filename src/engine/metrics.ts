import {
  MIDLINE_COLLINEAR_INDICES,
  MIDLINE_FIT_INDICES,
  SOFT_TISSUE_PAIRS,
  STRUCTURAL_PAIRS,
  type Point3D,
} from './canonicalFace';

const RAD2DEG = 180 / Math.PI;

function dist2D(a: Point3D, b: Point3D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function safeDiv(num: number, den: number, minDen = 0.015, fallback = 0): number {
  if (!Number.isFinite(num) || !Number.isFinite(den) || Math.abs(den) < minDen) return fallback;
  return num / den;
}

/** Ordinary least squares fit x = m*y + b across midline landmarks. */
export function fitMidsagittalLine(q: Point3D[]): { m: number; b: number; invNorm: number } {
  const n = MIDLINE_FIT_INDICES.length;
  let mx = 0;
  let my = 0;
  for (const idx of MIDLINE_FIT_INDICES) {
    mx += q[idx].x;
    my += q[idx].y;
  }
  mx /= n;
  my /= n;

  let cov = 0;
  let varY = 0;
  for (const idx of MIDLINE_FIT_INDICES) {
    const dy = q[idx].y - my;
    cov += dy * (q[idx].x - mx);
    varY += dy * dy;
  }
  const m = varY > 1e-9 ? cov / varY : 0;
  const b = mx - m * my;
  return { m, b, invNorm: 1 / Math.sqrt(1 + m * m) };
}

function mirrorAcrossLine(
  p: Point3D,
  line: { m: number; b: number; invNorm: number }
): { x: number; y: number } {
  const sd = (p.x - line.m * p.y - line.b) * line.invNorm;
  const nx = line.invNorm;
  const ny = -line.m * line.invNorm;
  return { x: p.x - 2 * sd * nx, y: p.y - 2 * sd * ny };
}

export function extractRawGeometryMetrics(q: Point3D[]): Record<string, number> {
  const tiltL = Math.atan2(q[33].y - q[133].y, Math.abs(q[33].x - q[133].x)) * RAD2DEG;
  const tiltR = Math.atan2(q[263].y - q[362].y, Math.abs(q[263].x - q[362].x)) * RAD2DEG;

  const wEyeL = Math.max(Math.abs(q[33].x - q[133].x), 1e-4);
  const wEyeR = Math.max(Math.abs(q[263].x - q[362].x), 1e-4);
  const earL = Math.abs(q[159].y - q[145].y) / wEyeL;
  const earR = Math.abs(q[386].y - q[374].y) / wEyeR;

  const avgEyeWidth = (wEyeL + wEyeR) / 2;
  const levelL = (q[33].y + q[133].y) / 2;
  const levelR = (q[362].y + q[263].y) / 2;

  const bizyg = Math.max(dist2D(q[234], q[454]), 0.05);
  const bigonial = dist2D(q[172], q[397]);
  const alarW = Math.max(dist2D(q[129], q[358]), 0.05);
  const mouthW = dist2D(q[61], q[291]);
  const intercanthal = Math.max(dist2D(q[133], q[362]), 0.05);

  const stomionY = (q[13].y + q[14].y) / 2;
  const philtrum = q[2].y - q[0].y;
  const jawAngleL = Math.atan2(q[172].y - q[152].y, Math.abs(q[172].x - q[152].x)) * RAD2DEG;
  const jawAngleR = Math.atan2(q[397].y - q[152].y, Math.abs(q[397].x - q[152].x)) * RAD2DEG;

  const line = fitMidsagittalLine(q);

  const structPairs =
    q.length >= 474 ? [...STRUCTURAL_PAIRS, [468, 473] as const] : STRUCTURAL_PAIRS;
  let structSq = 0;
  for (const [lIdx, rIdx] of structPairs) {
    const mr = mirrorAcrossLine(q[rIdx], line);
    const dx = mr.x - q[lIdx].x;
    const dy = mr.y - q[lIdx].y;
    structSq += dx * dx + dy * dy;
  }
  const structural_symmetry = Math.sqrt(structSq / structPairs.length);

  let softSq = 0;
  for (const [lIdx, rIdx] of SOFT_TISSUE_PAIRS) {
    const mr = mirrorAcrossLine(q[rIdx], line);
    const dx = mr.x - q[lIdx].x;
    const dy = mr.y - q[lIdx].y;
    softSq += dx * dx + dy * dy;
  }
  const soft_tissue_symmetry = Math.sqrt(softSq / SOFT_TISSUE_PAIRS.length);

  let colSq = 0;
  for (const idx of MIDLINE_COLLINEAR_INDICES) {
    const d = (q[idx].x - line.m * q[idx].y - line.b) * line.invNorm;
    colSq += d * d;
  }
  const midline_collinearity = Math.sqrt(colSq / MIDLINE_COLLINEAR_INDICES.length);

  return {
    canthal_tilt: (tiltL + tiltR) / 2,
    eye_aspect_ratio: (earL + earR) / 2,
    eye_spacing_esr: safeDiv(dist2D(q[133], q[362]), avgEyeWidth, 0.05, 1.0),
    ipd_to_bizygomatic: safeDiv(1.0, bizyg, 0.05, 0.455),
    eye_symmetry: Math.hypot((tiltL - tiltR) / 8, (earL - earR) / 0.08, (levelL - levelR) / 0.08),
    bigonial_to_bizygomatic: safeDiv(bigonial, bizyg, 0.05, 0.77),
    chin_to_philtrum: safeDiv(stomionY - q[152].y, philtrum, 0.04, 2.15),
    mouth_to_nose_width: safeDiv(mouthW, alarW, 0.05, 1.54),
    lower_to_middle_third: safeDiv(q[2].y - q[152].y, q[9].y - q[2].y, 0.05, 1.0),
    jaw_taper_angle: (jawAngleL + jawAngleR) / 2,
    midface_ratio: safeDiv(1.0, -q[0].y, 0.05, 1.0),
    fwhr: safeDiv(bizyg, q[9].y - q[0].y, 0.05, 1.86),
    facial_index: safeDiv(q[168].y - q[152].y, bizyg, 0.05, 0.88),
    nose_to_intercanthal: safeDiv(alarW, intercanthal, 0.05, 1.03),
    lip_ratio: safeDiv(q[0].y - q[13].y, q[14].y - q[17].y, 0.015, 0.68),
    structural_symmetry,
    soft_tissue_symmetry,
    midline_collinearity,
  };
}
