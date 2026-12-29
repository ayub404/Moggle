import { estimatePose } from './pose';
import { METRICS, METRIC_PILLAR, PILLARS } from './config';
import * as M from './measurements';
import type {
  FaceMetrics,
  Landmarks,
  MetricId,
  MetricResult,
  PillarId,
  QualityReport,
} from './types';

/** Smooth Gaussian centered on mu (no flat 100 plateau), clamped to [25, 96]. */
export function gaussianScore(value: number, min: number, max: number, sigma: number): number {
  const mu = (min + max) / 2;
  const z = (value - mu) / sigma;
  return Math.round(Math.max(25, Math.min(96, 96 * Math.exp(-0.5 * z * z))));
}

/** Convert normalized MediaPipe landmarks to pixel space (z scales like x). */
export function toPixelSpace(lm: Landmarks, imageWidth: number, imageHeight: number): Landmarks {
  return lm.map((p) => ({ x: p.x * imageWidth, y: p.y * imageHeight, z: p.z * imageWidth }));
}

function isValidLandmarks(lm: Landmarks): boolean {
  if (!lm || lm.length < 478) return false;
  return lm.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
}

function buildResult(id: MetricId, raw: number | null, lmValid: boolean): MetricResult {
  const cfg = METRICS[id];
  const base = {
    id,
    raw,
    unit: cfg.unit,
    idealRange: cfg.idealMin !== null && cfg.idealMax !== null
      ? ([cfg.idealMin, cfg.idealMax] as [number, number])
      : null,
    sigma: cfg.sigma,
    formula: cfg.formula,
    explanation: cfg.explanation,
    source: cfg.source,
  };
  if (!lmValid || raw === null) {
    return { ...base, score: null, confidence: 'unavailable', reason: 'Landmarks missing or invalid' };
  }
  if (cfg.idealMin === null || cfg.idealMax === null || cfg.sigma === null) {
    return { ...base, score: null, confidence: 'high' };
  }
  return {
    ...base,
    score: gaussianScore(raw, cfg.idealMin, cfg.idealMax, cfg.sigma),
    confidence: 'high',
  };
}

/** Compute all metrics from roll-normalized landmarks. */
export function computeAllMetrics(
  lm: Landmarks,
  imageWidth: number,
  imageHeight: number,
  quality?: QualityReport | null,
  skinEvennessScore?: number | null,
): FaceMetrics {
  const lmValid = isValidLandmarks(lm) && imageWidth > 0 && imageHeight > 0;
  const pixelLm = lmValid ? toPixelSpace(lm, imageWidth, imageHeight) : lm;
  const measurementFns: Record<MetricId, (l: Landmarks) => number | null> = {
    canthalTilt: M.canthalTilt,
    ear: M.eyeAspectRatio,
    ipdWidthRatio: M.ipdWidthRatio,
    intercanthalRatio: M.intercanthalRatio,
    eyebrowTilt: M.eyebrowTilt,
    lowerThirdRatio: M.lowerThirdRatio,
    chinPhiltrumRatio: M.chinPhiltrumRatio,
    bigonialBizygomatic: M.bigonialBizygomatic,
    fwr: M.fwr,
    midfaceCompactness: M.midfaceCompactness,
    noseToIntercanthal: M.noseToIntercanthal,
    symmetryScore: M.symmetryDeviation,
    eyeHeightDelta: M.eyeHeightDelta,
    midlineDrift: M.midlineDrift,
    mouthCornerSymmetry: M.mouthCornerSymmetry,
    thirdsBalance: M.thirdsBalance,
  };

  const results = {} as Record<MetricId, MetricResult>;
  for (const id of Object.keys(METRICS) as MetricId[]) {
    const raw = lmValid ? measurementFns[id](pixelLm) : null;
    results[id] = buildResult(id, raw, lmValid);
  }

  const pillarIds = Object.keys(PILLARS) as PillarId[];
  const pillars = {} as Record<PillarId, number | null>;
  for (const p of pillarIds) {
    if (p === 'presentation') {
      const c = quality?.scanConfidence ?? null;
      pillars.presentation = skinEvennessScore !== null && skinEvennessScore !== undefined
        ? (c === null ? skinEvennessScore : (c + skinEvennessScore) / 2)
        : c;
      continue;
    }
    const ids = (Object.keys(METRICS) as MetricId[]).filter(
      (id) => METRIC_PILLAR[id] === p && METRICS[id].sigma !== null,
    );
    const scores = ids
      .map((id) => results[id].score)
      .filter((s): s is number => s !== null && s !== undefined);
    pillars[p] = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  }

  let overall: number | null = null;
  {
    let weighted = 0;
    let totalW = 0;
    for (const p of pillarIds) {
      const sc = pillars[p];
      if (sc === null) continue;
      weighted += sc * PILLARS[p].weight;
      totalW += PILLARS[p].weight;
    }
    if (totalW > 0) overall = weighted / totalW;
  }

  // No speculative uplift: Potential is the same measured baseline on a 0-10 scale.
  const potential = overall !== null ? Math.min(10, overall / 10) : null;

  return {
    results,
    pillars,
    overall,
    potential,
    pose: lmValid ? estimatePose(pixelLm) : null,
    quality: quality ?? null,
    durationMs: 0,
  };
}
