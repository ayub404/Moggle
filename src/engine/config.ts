import type { MetricId, PillarId, Unit } from './types';

/**
 * All calibration parameters for the scoring engine.
 * Ranges and sigmas follow the deterministic facial-geometry research spec.
 * `idealMin/idealMax/sigma = null` means DESCRIPTIVE ONLY: the value is
 * reported without assigning an attractiveness score (no fabricated ideals).
 */

export interface MetricConfig {
  id: MetricId;
  unit: Unit;
  idealMin: number | null;
  idealMax: number | null;
  sigma: number | null;
  /** Pillar share (sums to 1.0 across the five pillars). */
  weight: number;
  formula: string;
  explanation: string;
  source: string;
}

export const PILLARS: Record<PillarId, { label: string; weight: number }> = {
  eyes: { label: 'Eyes', weight: 0.2 },
  jawline: { label: 'Jawline & Lips', weight: 0.2 },
  cheeks: { label: 'Cheeks / Midface', weight: 0.2 },
  symmetry: { label: 'Symmetry', weight: 0.2 },
  presentation: { label: 'Presentation', weight: 0.2 },
};

export const METRICS: Record<MetricId, MetricConfig> = {
  // ── Eyes (20%) ──────────────────────────────────────────────────────────
  canthalTilt: {
    id: 'canthalTilt',
    unit: 'deg',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.eyes.weight,
    formula: 'mean over eyes of atan2(y_outer - y_inner, x_outer - x_inner) (left: 33,133; right: 263,362), after roll normalization',
    explanation: 'Angle of the eye corners relative to horizontal. No normative aesthetic target is claimed; reported descriptively.',
    source: 'descriptive',
  },
  ear: {
    id: 'ear',
    unit: 'ratio',
    idealMin: 0.25,
    idealMax: 0.3,
    sigma: 0.05,
    weight: PILLARS.eyes.weight,
    formula: 'mean over eyes of (|upperLid - lowerLid|) / |outerCorner - innerCorner| (left: 159,153 / 33,133; right: 386,373 / 263,362)',
    explanation: 'Eye Aspect Ratio: vertical openness relative to eye width. Values far below the band can indicate squinting or a blink.',
    source: 'Soukupova & Cech 2016',
  },
  ipdWidthRatio: {
    id: 'ipdWidthRatio',
    unit: 'ratio',
    idealMin: 0.45,
    idealMax: 0.55,
    sigma: 0.05,
    weight: PILLARS.eyes.weight,
    formula: '3D IPD |468 - 473| / bizygomatic width |234 - 454|',
    explanation: 'Interpupillary distance relative to cheekbone width; a scale-invariant anthropometric proportion.',
    source: 'anthropometry (empirical, Farkas 1994)',
  },
  intercanthalRatio: {
    id: 'intercanthalRatio',
    unit: 'ratio',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.eyes.weight,
    formula: '|133 - 362| / mean(|33 - 133|, |263 - 362|)',
    explanation: 'Inner eye-corner distance relative to average eye width. No agreed ideal range; reported descriptively.',
    source: 'descriptive',
  },
  eyebrowTilt: {
    id: 'eyebrowTilt',
    unit: 'deg',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.eyes.weight,
    formula: 'mean over brows of atan2(y_inner - y_outer, x_inner - x_outer) (left: 70,107; right: 300,336)',
    explanation: 'Brow slope relative to horizontal. People vary widely; no normative ideal is asserted.',
    source: 'descriptive',
  },

  // ── Jawline & Lips (20%) ────────────────────────────────────────────────
  lowerThirdRatio: {
    id: 'lowerThirdRatio',
    unit: 'ratio',
    idealMin: 0.9,
    idealMax: 1.1,
    sigma: 0.05,
    weight: PILLARS.jawline.weight,
    formula: '|152 - 2| / |2 - 9| (chin-to-subnasale / subnasale-to-glabella)',
    explanation: 'Lower face height relative to midface height; the classical facial-thirds balance compares these two thirds.',
    source: 'facial thirds (ideal ≈ 1)',
  },
  chinPhiltrumRatio: {
    id: 'chinPhiltrumRatio',
    unit: 'ratio',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.jawline.weight,
    formula: '|152 - 13| / |13 - 2| (chin to upper lip / upper lip to subnasale)',
    explanation: 'Chin-to-philtrum proportion. No standard norm exists; reported descriptively.',
    source: 'descriptive',
  },
  bigonialBizygomatic: {
    id: 'bigonialBizygomatic',
    unit: 'ratio',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.jawline.weight,
    formula: '|172 - 397| / |234 - 454| (bigonial proxy / bizygomatic width)',
    explanation: 'Jaw width proxy relative to cheekbone width. A true gonial angle requires a side view and is not scored here.',
    source: 'descriptive',
  },

  // ── Cheeks / Midface (20%) ──────────────────────────────────────────────
  fwr: {
    id: 'fwr',
    unit: 'ratio',
    idealMin: 1.85,
    idealMax: 1.95,
    sigma: 0.05,
    weight: PILLARS.cheeks.weight,
    formula: '|234 - 454| / |9 - 2| (bizygomatic width / upper-face height, glabella to subnasale)',
    explanation: 'Facial Width-to-Height Ratio. The reference band is an anthropometric midface proportion, not a judgment of worth.',
    source: 'Weston et al. 2007 / Weinberg et al. 2016 (empirical)',
  },
  midfaceCompactness: {
    id: 'midfaceCompactness',
    unit: 'ratio',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.cheeks.weight,
    formula: '|9 - 2| / |9 - 152| (upper-face height / full-face height)',
    explanation: 'Relative height of the midface segment. No normative ideal is known; reported descriptively.',
    source: 'descriptive',
  },
  noseToIntercanthal: {
    id: 'noseToIntercanthal',
    unit: 'ratio',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.cheeks.weight,
    formula: '|129 - 358| / |133 - 362| (nose alar width / intercanthal distance)',
    explanation: 'Nose width relative to the distance between the inner eye corners. Reported descriptively.',
    source: 'descriptive',
  },

  // ── Symmetry (20%) ──────────────────────────────────────────────────────
  symmetryScore: {
    id: 'symmetryScore',
    unit: 'score',
    idealMin: 0,
    idealMax: 0,
    sigma: 0.04,
    weight: PILLARS.symmetry.weight,
    formula: 'mean normalized horizontal + vertical deviation over bilateral pairs (33↔263, 133↔362, 159↔386, 153↔373, 61↔291, 234↔454, 129↔358, 70↔300, 107↔336, 52↔282), divided by face width',
    explanation: 'Bilateral deviation from mirror symmetry: 0 is perfect symmetry; larger values indicate more deviation.',
    source: 'symmetry (ideal deviation = 0)',
  },
  eyeHeightDelta: {
    id: 'eyeHeightDelta',
    unit: 'ratio',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.symmetry.weight,
    formula: '|mean(y_159,y_153) - mean(y_386,y_373)| / |234 - 454|',
    explanation: 'Vertical difference between the two eyes relative to face width.',
    source: 'descriptive',
  },
  midlineDrift: {
    id: 'midlineDrift',
    unit: 'ratio',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.symmetry.weight,
    formula: 'mean |x_9, x_4, x_2, x_13, x_152 - midlineX| / |234 - 454|',
    explanation: 'Horizontal offset of midline landmarks from the facial midline.',
    source: 'descriptive',
  },
  mouthCornerSymmetry: {
    id: 'mouthCornerSymmetry',
    unit: 'ratio',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.symmetry.weight,
    formula: '| |x_61 - midlineX| - |x_291 - midlineX| | / |234 - 454|',
    explanation: 'Horizontal symmetry of the mouth corners about the midline.',
    source: 'descriptive',
  },
  thirdsBalance: {
    id: 'thirdsBalance',
    unit: 'ratio',
    idealMin: null,
    idealMax: null,
    sigma: null,
    weight: PILLARS.symmetry.weight,
    formula: '|H_upper - H_mid| / H_mid where H_upper = |10 - 9|, H_mid = |9 - 2|',
    explanation: 'Approximate upper-to-mid third balance using forehead point 10 as a hairline proxy.',
    source: 'descriptive (hairline not landmarked)',
  },
};

export const ALL_METRIC_IDS = Object.keys(METRICS) as MetricId[];

/** Maps each metric id to its pillar. */
export const METRIC_PILLAR: Record<MetricId, PillarId> = {
  canthalTilt: 'eyes',
  ear: 'eyes',
  ipdWidthRatio: 'eyes',
  intercanthalRatio: 'eyes',
  eyebrowTilt: 'eyes',
  lowerThirdRatio: 'jawline',
  chinPhiltrumRatio: 'jawline',
  bigonialBizygomatic: 'jawline',
  fwr: 'cheeks',
  midfaceCompactness: 'cheeks',
  noseToIntercanthal: 'cheeks',
  symmetryScore: 'symmetry',
  eyeHeightDelta: 'symmetry',
  midlineDrift: 'symmetry',
  mouthCornerSymmetry: 'symmetry',
  thirdsBalance: 'symmetry',
};
