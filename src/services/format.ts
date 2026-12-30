/**
 * Shared human-readable metric formatting and plain-English copy.
 * Pure helpers (no React/DOM) used by Results, Breakdown, RangeBar and reports.
 */
import type { MetricId } from '../engine/types';

/** Legacy breakdown id -> calibrated V2 raw metric key. */
export const V2_KEY_BY_LEGACY_ID: Partial<Record<MetricId, string>> = {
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

const DEGREE_KEYS = new Set([
  'canthal_tilt', 'jaw_taper_angle', 'canthalTilt',
]);

/** Lower-is-better metrics: [balanced, very close, slight gap] thresholds. */
const LOWER_BETTER_THRESHOLDS: Record<string, [number, number, number]> = {
  structural_symmetry: [0.015, 0.03, 0.05],
  symmetryScore: [0.015, 0.03, 0.05],
  soft_tissue_symmetry: [0.02, 0.04, 0.065],
  mouthCornerSymmetry: [0.01, 0.02, 0.04],
  midline_collinearity: [0.008, 0.018, 0.03],
  midlineDrift: [0.008, 0.018, 0.03],
  eye_symmetry: [0.35, 0.75, 1.3],
  eyebrowTilt: [0.35, 0.75, 1.3],
  eyeHeightDelta: [0.01, 0.025, 0.04],
  texture: [0.025, 0.045, 0.08],
  blemishes: [0.01, 0.025, 0.05],
  unevenness: [2, 4, 7],
  underEye: [0.05, 0.12, 0.2],
};

const LOWER_IS_BETTER_KEYS = new Set(Object.keys(LOWER_BETTER_THRESHOLDS));

export function isLowerIsBetterKey(key?: string): boolean {
  return !!key && LOWER_IS_BETTER_KEYS.has(key);
}

/** Human status for a lower-is-better metric (never renders 0.000001). */
export function lowerIsBetterStatus(key: string, value: number): string {
  const t = LOWER_BETTER_THRESHOLDS[key];
  if (!t) return 'Within range';
  if (!Number.isFinite(value)) return '—';
  if (value < t[0]) return 'Balanced';
  if (value < t[1]) return 'Very close';
  if (value < t[2]) return 'Slight gap';
  return 'More variance';
}

/**
 * Format any measured value for display:
 * - degrees -> one decimal + ° (never ° on unitless ratios)
 * - lower-is-better -> human status label
 * - ratios / everything else -> two decimals
 */
export function formatMetricValue(value: number | null | undefined, key?: string, unit?: string): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (unit === 'deg' || unit === '°' || (key && DEGREE_KEYS.has(key))) return `${value.toFixed(1)}°`;
  if (key && LOWER_IS_BETTER_KEYS.has(key)) return lowerIsBetterStatus(key, value);
  return value.toFixed(2);
}

/** Short plain-English target hint shown next to a result. */
export function metricTargetHint(key?: string, lowerIsBetter?: boolean): string {
  if (lowerIsBetter || (key && LOWER_IS_BETTER_KEYS.has(key))) return 'Lower is better';
  return 'Typical range shaded';
}

interface MetricCopy {
  label: string;
  meaning: string;
}

const METRIC_COPY: Record<string, MetricCopy> = {
  canthal_tilt: {
    label: 'Eye Corner Tilt',
    meaning: 'The subtle angle of your eye corners. A gentle upward lift can make the eyes look more awake and expressive.',
  },
  canthalTilt: {
    label: 'Eye Corner Tilt',
    meaning: 'The subtle angle of your eye corners. A gentle upward lift can make the eyes look more awake and expressive.',
  },
  eye_aspect_ratio: {
    label: 'Eye Openness',
    meaning: 'How open your eyes look relative to their width. Squinting, blinking, or tiredness can lower this reading in a single photo.',
  },
  ear: {
    label: 'Eye Openness',
    meaning: 'How open your eyes look relative to their width. Squinting, blinking, or tiredness can lower this reading in a single photo.',
  },
  eye_spacing_esr: {
    label: 'Eye Spacing',
    meaning: 'How evenly your eyes are spaced across your face width. Balanced spacing helps the eye area read as calm and harmonious.',
  },
  intercanthalRatio: {
    label: 'Eye Spacing',
    meaning: 'How evenly your eyes are spaced across your face width. Balanced spacing helps the eye area read as calm and harmonious.',
  },
  ipd_to_bizygomatic: {
    label: 'Eye Distance vs Face Width',
    meaning: 'How your eye distance compares with your overall face width. This is a natural proportion that frames how open your face looks.',
  },
  ipdWidthRatio: {
    label: 'Eye Distance vs Face Width',
    meaning: 'How your eye distance compares with your overall face width. This is a natural proportion that frames how open your face looks.',
  },
  eye_symmetry: {
    label: 'Eye Balance',
    meaning: 'How balanced the two eyes look in tilt, openness, and level. Small differences are normal and often come from expression or lighting.',
  },
  eyebrowTilt: {
    label: 'Eye Balance',
    meaning: 'How balanced the two eyes look in tilt, openness, and level. Small differences are normal and often come from expression or lighting.',
  },
  bigonial_to_bizygomatic: {
    label: 'Jaw Width vs Cheekbones',
    meaning: 'How your jaw width compares with your cheekbones. This fixed structural proportion shapes the lower half of your face.',
  },
  bigonialBizygomatic: {
    label: 'Jaw Width vs Cheekbones',
    meaning: 'How your jaw width compares with your cheekbones. This fixed structural proportion shapes the lower half of your face.',
  },
  chin_to_philtrum: {
    label: 'Chin-to-Philtrum Balance',
    meaning: 'The balance between your chin height and the space above your upper lip. It is a fixed proportion rather than something to change.',
  },
  chinPhiltrumRatio: {
    label: 'Chin-to-Philtrum Balance',
    meaning: 'The balance between your chin height and the space above your upper lip. It is a fixed proportion rather than something to change.',
  },
  mouth_to_nose_width: {
    label: 'Mouth vs Nose Width',
    meaning: 'How your mouth width compares with your nose width. It contributes to the overall balance of the lower face.',
  },
  lower_to_middle_third: {
    label: 'Lower Face Balance',
    meaning: 'How your lower face height compares with your midface. Even thirds help the face read as balanced and settled.',
  },
  lowerThirdRatio: {
    label: 'Lower Face Balance',
    meaning: 'How your lower face height compares with your midface. Even thirds help the face read as balanced and settled.',
  },
  jaw_taper_angle: {
    label: 'Jawline Taper',
    meaning: 'The angle of your jawline from the chin toward the jaw corners. A cleaner taper gives the lower face more definition.',
  },
  midface_ratio: {
    label: 'Midface Proportion',
    meaning: 'How compact your midface looks between the eyes and mouth area. It shapes whether the face reads as balanced and youthful.',
  },
  midfaceCompactness: {
    label: 'Midface Proportion',
    meaning: 'How compact your midface looks between the eyes and mouth area. It shapes whether the face reads as balanced and youthful.',
  },
  fwhr: {
    label: 'Face Width Ratio',
    meaning: 'How wide your face looks compared with its height. It is a classic proportion that frames your overall facial balance.',
  },
  fwr: {
    label: 'Face Width Ratio',
    meaning: 'How wide your face looks compared with its height. It is a classic proportion that frames your overall facial balance.',
  },
  facial_index: {
    label: 'Face Length vs Width',
    meaning: 'How your face length compares with its width. It is a neutral structure measurement that shapes your overall silhouette.',
  },
  nose_to_intercanthal: {
    label: 'Nose vs Eye Spacing',
    meaning: 'How your nose width compares with the distance between your eyes. Balanced proportions keep the center of the face feeling harmonious.',
  },
  noseToIntercanthal: {
    label: 'Nose vs Eye Spacing',
    meaning: 'How your nose width compares with the distance between your eyes. Balanced proportions keep the center of the face feeling harmonious.',
  },
  lip_ratio: {
    label: 'Lip Balance',
    meaning: 'The balance between your upper and lower lip fullness. It is a subtle detail of the mouth area.',
  },
  structural_symmetry: {
    label: 'Structural Symmetry',
    meaning: 'How closely the left and right halves of your face match in structure. Very small differences are normal and part of natural faces.',
  },
  symmetryScore: {
    label: 'Structural Symmetry',
    meaning: 'How closely the left and right halves of your face match in structure. Very small differences are normal and part of natural faces.',
  },
  soft_tissue_symmetry: {
    label: 'Soft-Tissue Symmetry',
    meaning: 'How evenly your cheeks, mouth, and softer features sit on both sides. Expression and sleep can shift this from photo to photo.',
  },
  mouthCornerSymmetry: {
    label: 'Soft-Tissue Symmetry',
    meaning: 'How evenly your cheeks, mouth, and softer features sit on both sides. Expression and sleep can shift this from photo to photo.',
  },
  midline_collinearity: {
    label: 'Center Alignment',
    meaning: 'How well the center features of your face line up. Good alignment helps the face read as settled and balanced.',
  },
  midlineDrift: {
    label: 'Center Alignment',
    meaning: 'How well the center features of your face line up. Good alignment helps the face read as settled and balanced.',
  },
  eyeHeightDelta: {
    label: 'Eye Level Balance',
    meaning: 'How level your eyes sit relative to each other. Small differences are normal and often depend on head tilt.',
  },
  thirdsBalance: {
    label: 'Facial Thirds Balance',
    meaning: 'How evenly your facial thirds are balanced from forehead to chin. Small differences are normal and often affected by hairline and angle.',
  },
  texture: {
    label: 'Surface Smoothness',
    meaning: 'How smooth your skin surface looks in this photo. Lighting and focus strongly affect this reading.',
  },
  blemishes: {
    label: 'Clarity',
    meaning: 'How clear your skin looks, based on visible spots in this photo. It is a lighting-sensitive estimate, not a skin diagnosis.',
  },
  unevenness: {
    label: 'Tone Evenness',
    meaning: 'How even your skin tone looks across the cheeks. It is a lighting-sensitive estimate, not a medical reading.',
  },
  underEye: {
    label: 'Under-Eye Brightness',
    meaning: 'How bright the under-eye area looks compared with your cheeks. Sleep and lighting can change this quickly.',
  },
};

const FALLBACK_LABEL = (key: string) =>
  key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^./, (c) => c.toUpperCase())
    .trim();

/** Plain-English metric title. */
export function humanMetricLabel(key: string): string {
  return METRIC_COPY[key]?.label ?? FALLBACK_LABEL(key);
}

/** Base visual meaning of a metric without any score verdict. */
export function humanMetricMeaning(key: string): string {
  return METRIC_COPY[key]?.meaning ?? 'A neutral facial proportion measured from your photo.';
}

/** 1-2 natural sentences: what it means visually + whether it reads as a strength or balanced. */
export function describeMetric(key: string, score?: number | null): string {
  const meaning = humanMetricMeaning(key);
  if (score === null || score === undefined || !Number.isFinite(score)) return meaning;
  if (score >= 70) return `${meaning} In this scan it reads as one of your stronger features.`;
  if (score >= 45) return `${meaning} In this scan it sits in a balanced range.`;
  return `${meaning} In this scan it is an area where lighting, expression, or grooming can make the biggest visible difference.`;
}
