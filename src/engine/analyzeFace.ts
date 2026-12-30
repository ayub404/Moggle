/**
 * Thin adapter from the calibrated V2 pipeline (scoreFace.ts) to the existing
 * AnalysisSuccess / ScanResult / FaceMetrics interfaces consumed by
 * CaptureScreen, ResultsView, Progress, and Routine.
 * Keeps primaryDetection.landmarks (original un-mirrored pass) for canvas overlay.
 */
import { detectImageDetailed, type DetectionResult } from './landmarker';
import { analyzeFacePipeline, type FullScoreReport } from './scoreFace';

import type { StylingPreset } from './calibration';
import { METRICS } from './config';
import { buildTips } from './coachRules';
import type {
  FaceMetrics,
  Landmarks,
  MetricId,
  MetricResult,
  PillarId,
  Point3,
  Pose,
  QualityReport,
} from './types';
import type { SkinClarityResult } from './skinHeuristics';

export interface AnalysisScores {
  pillars: Record<PillarId, number | null>;
  overall: number | null;
  potential: number | null;
}

export interface AnalysisSuccess {
  landmarks: Landmarks;
  pose: Pose | null;
  quality: QualityReport;
  metrics: FaceMetrics;
  scores: AnalysisScores;
  skin: SkinClarityResult | null;
  tips: string[];
  confidence: number;
  warnings: string[];
  /** Full calibrated V2 report available for minimal UI wiring. */
  report: FullScoreReport;
}

export interface AnalysisError {
  code: 'NO_FACE' | 'MULTIPLE_FACES' | 'UNREADABLE' | 'MODEL_ERROR' | 'UNKNOWN';
  message: string;
}

export type AnalysisResult = AnalysisSuccess | AnalysisError;

function imageSize(image: HTMLImageElement | HTMLCanvasElement): { width: number; height: number } | null {
  if (image instanceof HTMLImageElement) {
    if (image.naturalWidth === 0 || image.naturalHeight === 0) return null;
    return { width: image.naturalWidth, height: image.naturalHeight };
  }
  if (image.width === 0 || image.height === 0) return null;
  return { width: image.width, height: image.height };
}

function toCanvas(image: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const size = imageSize(image)!;
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(image as HTMLImageElement, 0, 0);
  return canvas;
}

/** Map V2 raw metric keys onto legacy MetricId slots for existing breakdown UI. */
const RAW_TO_METRIC_ID: Partial<Record<MetricId, string>> = {
  canthalTilt: 'canthal_tilt',
  ear: 'eye_aspect_ratio',
  ipdWidthRatio: 'ipd_to_bizygomatic',
  intercanthalRatio: 'eye_spacing_esr',
  eyebrowTilt: 'eye_symmetry',
  lowerThirdRatio: 'lower_to_middle_third',
  chinPhiltrumRatio: 'chin_to_philtrum',
  bigonialBizygomatic: 'bigonial_to_bizygomatic',
  fwr: 'fwhr',
  midfaceCompactness: 'facial_index',
  noseToIntercanthal: 'nose_to_intercanthal',
  symmetryScore: 'structural_symmetry',
  eyeHeightDelta: 'eye_symmetry',
  midlineDrift: 'midline_collinearity',
  mouthCornerSymmetry: 'soft_tissue_symmetry',
  thirdsBalance: 'lower_to_middle_third',
};

function mapMetrics(report: FullScoreReport): FaceMetrics {
  const results = {} as Record<MetricId, MetricResult>;
  for (const id of Object.keys(METRICS) as MetricId[]) {
    const cfg = METRICS[id];
    const rawKey = RAW_TO_METRIC_ID[id];
    const raw = rawKey ? report.rawMetrics[rawKey] : undefined;
    results[id] = {
      id,
      raw: typeof raw === 'number' && Number.isFinite(raw) ? raw : null,
      score: typeof raw === 'number' && Number.isFinite(raw)
        ? Math.round(report.pillars.eyes.score) // placeholder replaced below via calibrated helper
        : null,
      unit: cfg.unit,
      idealRange: cfg.idealMin !== null && cfg.idealMax !== null ? [cfg.idealMin, cfg.idealMax] : null,
      sigma: cfg.sigma,
      formula: cfg.formula,
      explanation: cfg.explanation,
      source: cfg.source,
      confidence: typeof raw === 'number' && Number.isFinite(raw) ? 'high' : 'unavailable',
      reason: typeof raw === 'number' && Number.isFinite(raw) ? undefined : 'Landmarks missing or invalid',
    };
  }
  // Populate exact calibrated scores from the V2 report's per-metric results.
  const allV2 = Object.values(report.pillars).flatMap((p) => p.metrics);
  for (const id of Object.keys(METRICS) as MetricId[]) {
    const rawKey = RAW_TO_METRIC_ID[id];
    if (!rawKey) continue;
    const match = allV2.find((m) => m.key === rawKey);
    if (match && results[id].raw !== null) {
      results[id].score = match.score;
      results[id].idealRange = [match.mu - match.sigmaNeg, match.mu + match.sigmaPos];
      results[id].sigma = (match.sigmaNeg + match.sigmaPos) / 2;
      results[id].source = match.confidenceNote ? 'CIELAB (lighting-sensitive)' : results[id].source;
    }
  }
  const pillars: Record<PillarId, number | null> = {
    eyes: report.pillars.eyes.score,
    jawline: report.pillars.jawline.score,
    cheeks: report.pillars.cheekbones.score,
    symmetry: report.pillars.symmetry.score,
    presentation: report.pillars.skin.score,
  };
  const q = report.quality;
  const pose: Pose = {
    yawDeg: report.poseDeg.yaw,
    pitchDeg: report.poseDeg.pitch,
    rollDeg: report.poseDeg.roll,
    quality: q.poseWarnings.length === 0 ? 'good' : q.poseWarnings.some((w) => w.includes('turned')) ? 'turned' : 'tilted',
    fromMatrix: true,
  };
  const quality: QualityReport = {
    meanLuma: 0,
    shadowDelta: 0,
    laplacianVariance: q.sharpnessVar,
    sLum: q.lightingScore,
    sSym: 1,
    sFocus: q.sharpnessScore,
    scanConfidence: Math.round(report.confidence * 100),
    visibility: 1,
    calibratedConfidence: report.confidence,
    poseScore: q.poseScore,
    expressionScore: q.expressionScore,
    lightingScore: q.lightingScore,
    sharpnessScore: q.sharpnessScore,
    perspectiveScore: q.perspectiveScore,
    uncertaintyPts: report.uncertaintyPts,
    lowConfidence: report.lowConfidence,
    blendshapesUsed: q.blendshapesUsed,
    poseSource: 'matrix',
  };
  return {
    results,
    pillars,
    overall: report.overall,
    potential: report.potential10,
    pose,
    quality,
    durationMs: 0,
  };
}

function mapSkin(report: FullScoreReport): SkinClarityResult | null {
  const s = report.skinRaw;
  if (!s) return null;
  return {
    sigmaL: s.texture,
    sigmaA: s.unevenness,
    sigmaB: s.blemishes,
    evennessScore: Math.max(0, Math.min(100, 100 * (1 - s.unevenness))),
    specularFraction: s.blemishes,
    undereyeDarkness: s.underEye * s.cheekLightMean,
  };
}

/** Single orchestrator using the V2 calibrated pipeline. */
export async function analyzeFace(
  image: HTMLImageElement | HTMLCanvasElement,
  options?: { enableMirrorTta?: boolean; preset?: StylingPreset; extraImages?: Array<HTMLImageElement | HTMLCanvasElement> },
): Promise<AnalysisResult> {
  if (!imageSize(image)) return { code: 'UNREADABLE', message: 'Unreadable image' };
  const canvas = toCanvas(image);
  const canvases = [canvas, ...(options?.extraImages ?? []).map((im) => toCanvas(im))];

  const detectSingleFace = async (c: HTMLCanvasElement) => {
    try {
      const det = await detectImageDetailed(c);
      return {
        landmarks: det.landmarks as Point3[],
        blendshapes: det.blendshapeCategories,
        transformationMatrix4x4: det.matrix ?? undefined,
      };
    } catch (e) {
      const msg = (e as Error).message;
      if (msg === 'NO_FACE' || msg === 'MULTIPLE_FACES') return null;
      throw e;
    }
  };

  let primaryDetection: DetectionResult | null = null;
  let report: FullScoreReport;
  try {
    const result = await analyzeFacePipeline({
      canvases,
      detectSingleFace,
      enableMirrorTta: options?.enableMirrorTta ?? true,
      preset: options?.preset ?? 'neutral',
    });
    report = result.report;
    primaryDetection = {
      landmarks: result.primaryDetection.landmarks as unknown as DetectionResult['landmarks'],
      matrix: (result.primaryDetection.transformationMatrix4x4 as number[] | undefined) ?? null,
      blendshapes: {},
      blendshapeCategories: result.primaryDetection.blendshapes ?? [],
      faceCount: 1,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/No single clear face|Could not detect a clear face/.test(msg)) {
      return { code: 'NO_FACE', message: 'No face detected' };
    }
    return { code: 'MODEL_ERROR', message: `Model error: ${msg}` };
  }

  // Debug table for calibration verification.
  console.table(Object.values(report.pillars).flatMap((p) => p.metrics).map((m) => ({
    key: m.key, raw: m.rawValue, mu: m.mu, sigmaNeg: m.sigmaNeg, sigmaPos: m.sigmaPos, d: m.d, score: m.score,
  })));

  const metrics = mapMetrics(report);
  const skin = mapSkin(report);
  const warnings = [...report.expressionWarnings, ...report.poseWarnings, ...report.lightingWarnings];
  if (report.lowConfidence && !warnings.includes('Retake recommended for reliable score')) {
    warnings.push('Retake recommended for reliable score');
  }
  const confidence = Math.round(report.confidence * 100);
  const landmarks: Landmarks = (primaryDetection?.landmarks ?? []).map((l) => ({ x: l.x, y: l.y, z: l.z }));

  console.log('[Moggle] Analysis complete', {
    confidence,
    uncertaintyPts: report.uncertaintyPts,
    overall: report.overall,
    ttaApplied: report.ttaApplied,
  });

  return {
    landmarks,
    pose: metrics.pose,
    quality: metrics.quality!,
    metrics,
    scores: { pillars: metrics.pillars, overall: metrics.overall, potential: metrics.potential },
    skin,
    tips: buildTips(metrics),
    confidence,
    warnings,
    report,
  };
}
