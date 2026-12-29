import { analyzeCanvasImage } from './quality';
import { detectImageDetailed } from './landmarker';
import { estimatePose, eyeLineRollDeg, normalizeRoll } from './pose';
import { computeAllMetrics, toPixelSpace } from './scoring';
import { METRICS } from './config';
import type { MetricId } from './types';
import { computeSkinHeuristics } from './skinHeuristics';
import { buildTips } from './coachRules';
import type { FaceMetrics, Landmarks, PillarId, Pose, QualityReport } from './types';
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
  /** Non-medical quality/expression notes (e.g. pose, blink, low light). */
  warnings: string[];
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

/** Single orchestrator: image -> landmarks -> pose -> roll/IPD normalization -> quality -> metrics -> skin -> tips. */
export async function analyzeFace(
  image: HTMLImageElement | HTMLCanvasElement,
): Promise<AnalysisResult> {
  const size = imageSize(image);
  if (!size) return { code: 'UNREADABLE', message: 'Unreadable image' };
  const { width: W, height: H } = size;

  // 1. Detect 478 3D landmarks, 4x4 pose matrix, and 52 blendshapes.
  let detection;
  try {
    detection = await detectImageDetailed(image);
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === 'NO_FACE') return { code: 'NO_FACE', message: 'No face detected' };
    if (msg === 'MULTIPLE_FACES') {
      return { code: 'MULTIPLE_FACES', message: 'Multiple faces detected — use a photo with one clear face' };
    }
    return { code: 'MODEL_ERROR', message: `Model error: ${msg}` };
  }

  // Convert to pixel space FIRST so roll and all geometry use isotropic units.
  const rawPixels: Landmarks = toPixelSpace(
    detection.landmarks.map((l) => ({ x: l.x, y: l.y, z: l.z })),
    W,
    H,
  );
  const eyeRoll = eyeLineRollDeg(rawPixels);
  const alignedPixels = eyeRoll !== null ? normalizeRoll(rawPixels, eyeRoll) : rawPixels;
  // Store normalized (roll-aligned) landmarks for the canvas overlay.
  const landmarks: Landmarks = alignedPixels.map((p) => ({ x: p.x / W, y: p.y / H, z: p.z / W }));
  const pose = estimatePose(alignedPixels, detection.matrix);

  // 2. Image quality from the offscreen canvas (luminance, L/R balance, Laplacian variance).
  let quality: QualityReport;
  try {
    quality = await analyzeCanvasImage(image, landmarks);
  } catch (e) {
    return { code: 'UNREADABLE', message: `Unreadable image: ${String(e)}` };
  }

  // 3. Skin / presentation features (CIELAB, non-medical).
  let skin: SkinClarityResult | null = null;
  try {
    const canvas = toCanvas(image);
    skin = computeSkinHeuristics(canvas, landmarks);
  } catch {
    skin = null;
  }

  // 4. Metrics and 5-pillar aggregation (pixel-space geometry).
  const metrics = computeAllMetrics(landmarks, W, H, quality, skin?.evennessScore ?? null);

  console.table((Object.keys(METRICS) as MetricId[]).map((id) => {
    const result = metrics.results[id];
    const cfg = METRICS[id];
    const mu = cfg.idealMin !== null && cfg.idealMax !== null ? (cfg.idealMin + cfg.idealMax) / 2 : null;
    const z = result.raw !== null && mu !== null && cfg.sigma !== null ? (result.raw - mu) / cfg.sigma : null;
    return { metric: id, raw: result.raw, mu, sigma: cfg.sigma, z, score: result.score };
  }));

  // 5. Expression / quality notes (never silently downgrade).
  const warnings: string[] = [];
  if (pose && pose.quality !== 'good') {
    warnings.push(`Head pose is ${pose.quality} (yaw ${pose.yawDeg.toFixed(1)}°, pitch ${pose.pitchDeg.toFixed(1)}°) — retake facing straight ahead for more reliable ratios.`);
  }
  const blinkL = detection.blendshapes.eyeBlinkLeft ?? 0;
  const blinkR = detection.blendshapes.eyeBlinkRight ?? 0;
  const jawOpen = detection.blendshapes.jawOpen ?? 0;
  if (blinkL > 0.5 || blinkR > 0.5 || (metrics.results.ear.raw ?? 1) < 0.15) {
    warnings.push('Eyes appear partially closed — eye-area metrics may be less reliable.');
  }
  if (jawOpen > 0.6) {
    warnings.push('Mouth appears open — lower-face metrics may be less reliable.');
  }
  if (quality.sFocus < 0.1) {
    warnings.push('Image appears blurry (low Laplacian variance) — retake in sharper focus.');
  }
  if (quality.scanConfidence < 50) {
    warnings.push('Low scan confidence — improve lighting and framing, then rescan.');
  }

  const tips = buildTips(metrics);
  console.log('[FaceMetric] Analysis complete', { confidence: quality.scanConfidence, overall: metrics.overall });

  return {
    landmarks,
    pose,
    quality,
    metrics,
    scores: {
      pillars: metrics.pillars,
      overall: metrics.overall,
      potential: metrics.potential,
    },
    skin,
    tips,
    confidence: quality.scanConfidence,
    warnings,
  };
}
