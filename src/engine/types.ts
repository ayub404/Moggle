/** Shared types for the FaceMetric engine. Pure modules only — no React/DOM/MediaPipe imports. */

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** MediaPipe 478-landmark output (468 mesh + 10 iris) for a single face. */
export type Landmarks = Point3[];

/** 4x4 facial transformation matrix (row-major, 16 numbers). */
export type Matrix4 = number[];

export interface Pose {
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  quality: 'good' | 'tilted' | 'turned';
  /** True when angles came from MediaPipe's transformation matrix. */
  fromMatrix: boolean;
}

/** Image-based quality metrics (per the deterministic geometry spec). */
export interface QualityReport {
  /** Mean grayscale luminance (0-255). */
  meanLuma: number;
  /** Left-right illumination asymmetry normalized by 255. */
  shadowDelta: number;
  /** Variance of the Laplacian (focus measure). */
  laplacianVariance: number;
  /** Component scores in [0,1]. */
  sLum: number;
  sSym: number;
  sFocus: number;
  /** 0-100 = 100*(0.4*sLum + 0.3*sSym + 0.3*sFocus). */
  scanConfidence: number;
  /** Fraction of the 478 landmarks with finite coordinates in [0, 1]. */
  visibility: number;
  /** Calibrated 5-factor confidence multiplier [0.15, 1]. */
  calibratedConfidence?: number;
  poseScore?: number;
  expressionScore?: number;
  lightingScore?: number;
  sharpnessScore?: number;
  perspectiveScore?: number;
  /** Honest error band in Overall points: round1((1 - confidence) * 14). */
  uncertaintyPts?: number;
  lowConfidence?: boolean;
  blendshapesUsed?: boolean;
  poseSource?: 'matrix' | 'basis';
}

export type MetricId =
  | 'canthalTilt'
  | 'ear'
  | 'ipdWidthRatio'
  | 'intercanthalRatio'
  | 'eyebrowTilt'
  | 'lowerThirdRatio'
  | 'chinPhiltrumRatio'
  | 'bigonialBizygomatic'
  | 'fwr'
  | 'midfaceCompactness'
  | 'noseToIntercanthal'
  | 'symmetryScore'
  | 'eyeHeightDelta'
  | 'midlineDrift'
  | 'mouthCornerSymmetry'
  | 'thirdsBalance';

export type Unit = 'ratio' | 'deg' | 'score';

export interface MetricResult {
  id: MetricId;
  /** Measured raw value (null when unavailable). */
  raw: number | null;
  /** 0-100 Gaussian-decay score; null for descriptive metrics with no normative target. */
  score: number | null;
  unit: Unit;
  /** Target reference range [idealMin, idealMax], or null when descriptive. */
  idealRange: [number, number] | null;
  /** Gaussian sigma (null when descriptive). */
  sigma: number | null;
  /** Formula used in the breakdown UI. */
  formula: string;
  /** Plain-language, neutral explanation. */
  explanation: string;
  /** Source of the reference range, or 'descriptive'. */
  source: string;
  confidence: 'high' | 'low' | 'unavailable';
  reason?: string;
}

/** Pillar identifiers (5 equal pillars per the research spec). */
export type PillarId = 'eyes' | 'jawline' | 'cheeks' | 'symmetry' | 'presentation';

export interface FaceMetrics {
  results: Record<MetricId, MetricResult>;
  pillars: Record<PillarId, number | null>;
  overall: number | null;
  potential: number | null;
  pose: Pose | null;
  quality: QualityReport | null;
  durationMs: number;
}
