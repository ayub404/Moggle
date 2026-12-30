import {
  applyEmpiricalCalibration,
  asymmetricGaussianCauchy,
  getDefaultCalibration,
  PILLAR_WEIGHTS,
  type CalibrationTable,
  type EmpiricalCalibrationJson,
  type StylingPreset,
} from './calibration';
import { CANONICAL_FACE_468, MIRROR_PAIR_468, type Point3D } from './canonicalFace';
import {
  computeFaceImageStats,
  evaluateQualityConfidence,
  type BlendshapeCategory,
  type QualityBreakdown,
} from './confidence';
import { extractRawGeometryMetrics } from './metrics';
import { fuseMultipleScans } from './multiScan';
import { alignFaceProcrustes } from './procrustes';
import { analyzeSkinLab, type SkinLabMetrics } from './skinLab';
import {
  averageMetricsRecord,
  computeTtaDiscrepancy,
  createMirroredCanvas,
  unmirrorLandmarks,
} from './ttaMirror';

export interface MetricResult {
  key: string;
  label: string;
  rawValue: number;
  mu: number;
  sigmaNeg: number;
  sigmaPos: number;
  d: number;
  score: number;
  weight: number;
  formula: string;
  unit?: string;
  lowerIsBetter?: boolean;
  confidenceNote?: string;
}

export interface PillarResult {
  id: keyof CalibrationTable;
  score: number;
  effectiveWeight: number;
  metrics: MetricResult[];
}

export interface FullScoreReport {
  overall: number;              // 0..100, 1 decimal
  overall10: number;            // 0..10, 1 decimal
  potential10: number;          // 0..10, capped realistic uplift (+0..+1.2)
  potentialLabel: string;       // "Current baseline" if gap < 0.15
  presetUsed: StylingPreset;
  confidence: number;           // 0.15..1.0
  uncertaintyPts: number;       // ±X.X pts
  lowConfidence: boolean;
  poseDeg: { yaw: number; pitch: number; roll: number };
  fitRmse: number;
  expressionWarnings: string[];
  poseWarnings: string[];
  lightingWarnings: string[];
  ttaApplied: boolean;
  ttaDiscrepancy: number | null;
  photosUsed: number;
  skippedReasons: string[];
  quality: QualityBreakdown;
  pillars: Record<keyof CalibrationTable, PillarResult>;
  skinRaw: SkinLabMetrics | null;
  rawMetrics: Record<string, number>;
}

export interface DetectResult {
  landmarks: Point3D[];
  blendshapes?: BlendshapeCategory[];
  transformationMatrix4x4?: number[] | Float32Array;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function scorePillar(
  _pillarId: keyof CalibrationTable,
  defs: Record<string, { mu: number; sigmaNeg: number; sigmaPos: number; weight: number; formula: string; label: string; unit?: string; lowerIsBetter?: boolean }>,
  raw: Record<string, number>,
  note?: string
): { score: number; metrics: MetricResult[] } {
  const metrics: MetricResult[] = [];
  let sumW = 0;
  let sumWS = 0;
  for (const [key, def] of Object.entries(defs)) {
    const val = raw[key];
    if (!Number.isFinite(val)) continue;
    const { score, d } = asymmetricGaussianCauchy(val, def.mu, def.sigmaNeg, def.sigmaPos);
    metrics.push({
      key,
      label: def.label,
      rawValue: val,
      mu: def.mu,
      sigmaNeg: def.sigmaNeg,
      sigmaPos: def.sigmaPos,
      d,
      score: round1(score),
      weight: def.weight,
      formula: def.formula,
      unit: def.unit,
      lowerIsBetter: def.lowerIsBetter,
      confidenceNote: note,
    });
    sumW += def.weight;
    sumWS += def.weight * score;
  }
  const score = sumW > 0 ? sumWS / sumW : 50;
  return { score, metrics };
}

export function scoreFromRawMetrics(params: {
  rawMetrics: Record<string, number>;
  preset?: StylingPreset;
  quality: QualityBreakdown;
  poseDeg: { yaw: number; pitch: number; roll: number };
  fitRmse: number;
  ttaApplied: boolean;
  ttaDiscrepancy: number | null;
  photosUsed: number;
  skippedReasons?: string[];
  skinRaw: SkinLabMetrics | null;
  empiricalCalibration?: EmpiricalCalibrationJson;
  overrideUncertaintyPts?: number;
  overrideConfidence?: number;
}): FullScoreReport {
  const presetUsed = params.preset ?? 'neutral';
  let table = getDefaultCalibration(presetUsed);
  if (params.empiricalCalibration) {
    table = applyEmpiricalCalibration(table, params.empiricalCalibration);
  }

  const eyesP = scorePillar('eyes', table.eyes, params.rawMetrics);
  const jawP = scorePillar('jawline', table.jawline, params.rawMetrics);
  const cheekP = scorePillar('cheekbones', table.cheekbones, params.rawMetrics);
  const symP = scorePillar('symmetry', table.symmetry, params.rawMetrics);

  const hasSkin =
    Number.isFinite(params.rawMetrics.texture) &&
    Number.isFinite(params.rawMetrics.blemishes);
  const skinNote = 'Lighting-sensitive CIELAB estimate — not medical or dermatological advice.';
  const skinP = hasSkin
    ? scorePillar('skin', table.skin, params.rawMetrics, skinNote)
    : { score: 0, metrics: [] };

  // Dynamic lighting gating: unused skin weight redistributes proportionally to the 4 geometry pillars
  const effSkinW = hasSkin ? PILLAR_WEIGHTS.skin * params.quality.lightingScore : 0;
  const geoTotal =
    PILLAR_WEIGHTS.eyes +
    PILLAR_WEIGHTS.jawline +
    PILLAR_WEIGHTS.cheekbones +
    PILLAR_WEIGHTS.symmetry;
  const geoScale = (1.0 - effSkinW) / geoTotal;

  const effW = {
    eyes: PILLAR_WEIGHTS.eyes * geoScale,
    jawline: PILLAR_WEIGHTS.jawline * geoScale,
    cheekbones: PILLAR_WEIGHTS.cheekbones * geoScale,
    symmetry: PILLAR_WEIGHTS.symmetry * geoScale,
    skin: effSkinW,
  };

  const rawOverall =
    eyesP.score * effW.eyes +
    jawP.score * effW.jawline +
    cheekP.score * effW.cheekbones +
    symP.score * effW.symmetry +
    skinP.score * effW.skin;

  const safeOverall = Number.isFinite(rawOverall) ? Math.min(100, Math.max(0, rawOverall)) : 0;
  const overall = round1(safeOverall);
  const overall10 = round1(safeOverall / 10);

  // Honest potential: ONLY simulate modifiable skin/soft-tissue/puffiness gains (bone structure locked)
  let uplift100 = 0;
  if (hasSkin && skinP.score < 85) {
    uplift100 += effW.skin * 0.50 * (85 - skinP.score);
  }
  const softMetric = symP.metrics.find((m) => m.key === 'soft_tissue_symmetry');
  if (softMetric && softMetric.score < 90) {
    uplift100 += effW.symmetry * softMetric.weight * 0.10 * (90 - softMetric.score);
  }
  const earMetric = eyesP.metrics.find((m) => m.key === 'eye_aspect_ratio');
  if (earMetric && earMetric.score < 90 && earMetric.rawValue < earMetric.mu) {
    uplift100 += effW.eyes * earMetric.weight * 0.10 * (90 - earMetric.score);
  }
  const clampedUplift10 = Math.min(1.2, Math.max(0, uplift100 / 10));
  const potential10 = round1(Math.min(10, overall10 + clampedUplift10));
  const potentialLabel =
    potential10 - overall10 < 0.15 ? 'Current baseline' : `+${round1(potential10 - overall10)} realistic`;

  const confidence = params.overrideConfidence ?? params.quality.confidence;
  const uncertaintyPts = params.overrideUncertaintyPts ?? params.quality.uncertaintyPts;

  return {
    overall,
    overall10,
    potential10,
    potentialLabel,
    presetUsed,
    confidence,
    uncertaintyPts,
    lowConfidence: confidence < 0.45,
    poseDeg: params.poseDeg,
    fitRmse: params.fitRmse,
    expressionWarnings: params.quality.expressionWarnings,
    poseWarnings: params.quality.poseWarnings,
    lightingWarnings: params.quality.lightingWarnings,
    ttaApplied: params.ttaApplied,
    ttaDiscrepancy: params.ttaDiscrepancy,
    photosUsed: params.photosUsed,
    skippedReasons: params.skippedReasons ?? [],
    quality: params.quality,
    pillars: {
      eyes: { id: 'eyes', score: round1(eyesP.score), effectiveWeight: effW.eyes, metrics: eyesP.metrics },
      jawline: { id: 'jawline', score: round1(jawP.score), effectiveWeight: effW.jawline, metrics: jawP.metrics },
      cheekbones: { id: 'cheekbones', score: round1(cheekP.score), effectiveWeight: effW.cheekbones, metrics: cheekP.metrics },
      symmetry: { id: 'symmetry', score: round1(symP.score), effectiveWeight: effW.symmetry, metrics: symP.metrics },
      skin: { id: 'skin', score: round1(skinP.score), effectiveWeight: effW.skin, metrics: skinP.metrics },
    },
    skinRaw: params.skinRaw,
    rawMetrics: params.rawMetrics,
  };
}

/**
 * Full 1..3 photo scoring pipeline using Procrustes 3D, optional mirror TTA,
 * CIELAB skin analysis, and median fusion.
 */
export async function analyzeFacePipeline(options: {
  canvases: HTMLCanvasElement[];
  detectSingleFace: (canvas: HTMLCanvasElement) => Promise<DetectResult | null>;
  preset?: StylingPreset;
  enableMirrorTta?: boolean;
  empiricalCalibration?: EmpiricalCalibrationJson;
}): Promise<{ report: FullScoreReport; primaryDetection: DetectResult }> {
  const {
    canvases,
    detectSingleFace,
    preset = 'neutral',
    enableMirrorTta = true,
    empiricalCalibration,
  } = options;

  if (canvases.length === 0) throw new Error('No image provided for analysis.');

  const validRuns: Array<{
    rawMetrics: Record<string, number>;
    quality: QualityBreakdown;
    poseDeg: { yaw: number; pitch: number; roll: number };
    fitRmse: number;
    ttaApplied: boolean;
    ttaDiscrepancy: number | null;
    skinRaw: SkinLabMetrics | null;
    det: DetectResult;
  }> = [];
  const skippedReasons: string[] = [];

  for (let i = 0; i < canvases.length; i++) {
    const canvas = canvases[i];
    const det = await detectSingleFace(canvas);
    if (!det || det.landmarks.length < 468) {
      skippedReasons.push(`Photo ${i + 1}: No single clear face detected`);
      continue;
    }

    const orig = alignFaceProcrustes(
      det.landmarks,
      CANONICAL_FACE_468,
      canvas.width,
      canvas.height,
      det.transformationMatrix4x4
    );
    let rawMetrics = extractRawGeometryMetrics(orig.qSpace);
    let ttaApplied = false;
    let ttaDiscrepancy: number | null = null;

    if (enableMirrorTta) {
      try {
        const mirroredCanvas = createMirroredCanvas(canvas);
        const detMirror = await detectSingleFace(mirroredCanvas);
        if (detMirror && detMirror.landmarks.length >= 468) {
          const unmirrored = unmirrorLandmarks(detMirror.landmarks, MIRROR_PAIR_468);
          const mirrorAligned = alignFaceProcrustes(
            unmirrored,
            CANONICAL_FACE_468,
            canvas.width,
            canvas.height
          );
          const mirrorMetrics = extractRawGeometryMetrics(mirrorAligned.qSpace);
          rawMetrics = averageMetricsRecord(rawMetrics, mirrorMetrics);
          ttaDiscrepancy = computeTtaDiscrepancy(orig, mirrorAligned);
          ttaApplied = true;
        }
      } catch {
        ttaApplied = false;
      }
    }

    const skinRaw = analyzeSkinLab(canvas, det.landmarks, MIRROR_PAIR_468);
    if (skinRaw) {
      rawMetrics.texture = skinRaw.texture;
      rawMetrics.blemishes = skinRaw.blemishes;
      rawMetrics.unevenness = skinRaw.unevenness;
      rawMetrics.underEye = skinRaw.underEye;
    }

    const imgStats = computeFaceImageStats(canvas, det.landmarks);
    let minY = 1;
    let maxY = 0;
    for (let k = 0; k < 468; k++) {
      const y = det.landmarks[k].y;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const quality = evaluateQualityConfidence({
      yawDeg: orig.yawDeg,
      pitchDeg: orig.pitchDeg,
      rollDeg: orig.rollDeg,
      blendshapes: det.blendshapes,
      sideLightDelta: skinRaw?.sideLightDelta ?? 0,
      sharpnessVar: imgStats.sharpnessVar,
      meanGray: imgStats.meanGray,
      clippedFrac: imgStats.clippedFrac,
      faceHeightFrac: Math.max(0, maxY - minY),
    });

    validRuns.push({
      rawMetrics,
      quality,
      poseDeg: { yaw: orig.yawDeg, pitch: orig.pitchDeg, roll: orig.rollDeg },
      fitRmse: orig.fitRmse,
      ttaApplied,
      ttaDiscrepancy,
      skinRaw,
      det,
    });
  }

  if (validRuns.length === 0) {
    throw new Error(skippedReasons.join('; ') || 'Could not detect a clear face in the photo(s).');
  }

  const primary = validRuns[0];
  if (validRuns.length === 1) {
    return {
      primaryDetection: primary.det,
      report: scoreFromRawMetrics({
        rawMetrics: primary.rawMetrics,
        preset,
        quality: primary.quality,
        poseDeg: primary.poseDeg,
        fitRmse: primary.fitRmse,
        ttaApplied: primary.ttaApplied,
        ttaDiscrepancy: primary.ttaDiscrepancy,
        photosUsed: 1,
        skippedReasons,
        skinRaw: primary.skinRaw,
        empiricalCalibration,
      }),
    };
  }

  const fused = fuseMultipleScans(
    validRuns.map((r) => ({ rawMetrics: r.rawMetrics, confidence: r.quality.confidence })),
    skippedReasons
  );
  const avgLighting =
    validRuns.reduce((s, r) => s + r.quality.lightingScore, 0) / validRuns.length;
  const fusedQuality: QualityBreakdown = {
    ...primary.quality,
    lightingScore: avgLighting,
    confidence: fused.fusedConfidence,
    uncertaintyPts: fused.fusedUncertaintyPts,
    lowConfidence: fused.fusedConfidence < 0.45,
  };
  return {
    primaryDetection: primary.det,
    report: scoreFromRawMetrics({
      rawMetrics: fused.fusedRawMetrics,
      preset,
      quality: fusedQuality,
      poseDeg: primary.poseDeg,
      fitRmse: primary.fitRmse,
      ttaApplied: validRuns.some((r) => r.ttaApplied),
      ttaDiscrepancy: primary.ttaDiscrepancy,
      photosUsed: fused.photosUsed,
      skippedReasons: fused.skippedReasons,
      skinRaw: primary.skinRaw,
      empiricalCalibration,
      overrideConfidence: fused.fusedConfidence,
      overrideUncertaintyPts: fused.fusedUncertaintyPts,
    }),
  };
}
