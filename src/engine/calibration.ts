export type StylingPreset = 'masculine' | 'feminine' | 'neutral';

export interface MetricTarget {
  mu: number;
  sigmaNeg: number;
  sigmaPos: number;
  weight: number;
  formula: string;
  label: string;
  lowerIsBetter?: boolean;
  unit?: string;
}

export interface PillarWeights {
  eyes: number;
  jawline: number;
  cheekbones: number;
  symmetry: number;
  skin: number;
}

export const PILLAR_WEIGHTS: PillarWeights = {
  eyes: 0.25,
  jawline: 0.25,
  cheekbones: 0.22,
  symmetry: 0.18,
  skin: 0.10,
};

/**
 * Asymmetric Softened Gaussian–Cauchy Decay:
 *   d = x >= mu ? (x - mu) / sigmaPos : (mu - x) / sigmaNeg
 *   score = clamp(100 * (0.75 * exp(-d^2 / (2 * 1.15^2)) + 0.25 / (1 + (d / 1.30)^2)), 0, 100)
 * Checkpoints: d=0 -> 100.0, d=0.5 -> 90.0, d=1.0 -> 67.1, d=1.25 -> 54.5, d=1.5 -> 42.8, d=2.0 -> 24.0, d=3.0 -> 6.45
 */
export function asymmetricGaussianCauchy(
  x: number,
  mu: number,
  sigmaNeg: number,
  sigmaPos: number
): { score: number; d: number } {
  if (!Number.isFinite(x)) return { score: 0, d: 10 };
  const sPos = Math.max(sigmaPos, 1e-6);
  const sNeg = Math.max(sigmaNeg, 1e-6);
  const d = x >= mu ? (x - mu) / sPos : (mu - x) / sNeg;
  const c = 1.15;
  const k = 1.30;
  const raw =
    100 * (0.75 * Math.exp(-(d * d) / (2 * c * c)) + 0.25 / (1 + (d / k) * (d / k)));
  const score = raw < 0 ? 0 : raw > 100 ? 100 : raw;
  return { score, d };
}

export interface CalibrationTable {
  eyes: Record<string, MetricTarget>;
  jawline: Record<string, MetricTarget>;
  cheekbones: Record<string, MetricTarget>;
  symmetry: Record<string, MetricTarget>;
  skin: Record<string, MetricTarget>;
}

export function getDefaultCalibration(preset: StylingPreset = 'neutral'): CalibrationTable {
  const byPreset = <T,>(masc: T, fem: T, neut: T): T =>
    preset === 'masculine' ? masc : preset === 'feminine' ? fem : neut;

  return {
    eyes: {
      canthal_tilt: {
        ...byPreset(
          { mu: 4.5, sigmaNeg: 3.0, sigmaPos: 5.0 },
          { mu: 6.0, sigmaNeg: 3.5, sigmaPos: 5.5 },
          { mu: 5.0, sigmaNeg: 3.2, sigmaPos: 5.2 }
        ),
        weight: 0.28,
        label: 'Canthal Tilt',
        unit: '°',
        formula: 'avg(atan2(Q_outer.y - Q_inner.y, |Q_outer.x - Q_inner.x|))',
      },
      eye_aspect_ratio: {
        ...byPreset(
          { mu: 0.28, sigmaNeg: 0.055, sigmaPos: 0.065 },
          { mu: 0.34, sigmaNeg: 0.065, sigmaPos: 0.065 },
          { mu: 0.31, sigmaNeg: 0.060, sigmaPos: 0.060 }
        ),
        weight: 0.20,
        label: 'Eye Aspect Ratio',
        formula: 'avg(|Q_upper.y - Q_lower.y| / |Q_outer.x - Q_inner.x|)',
      },
      eye_spacing_esr: {
        mu: 1.0,
        sigmaNeg: 0.14,
        sigmaPos: 0.16,
        weight: 0.20,
        label: 'Eye Spacing Ratio',
        formula: 'dist2D(Q_133, Q_362) / avgEyeWidth',
      },
      ipd_to_bizygomatic: {
        mu: 0.455,
        sigmaNeg: 0.028,
        sigmaPos: 0.028,
        weight: 0.18,
        label: 'IPD to Cheek Width',
        formula: '1.0 / dist2D(Q_234, Q_454)',
      },
      eye_symmetry: {
        mu: 0.0,
        sigmaNeg: 1e-6,
        sigmaPos: 1.0,
        weight: 0.14,
        label: 'Eye Symmetry',
        lowerIsBetter: true,
        formula: 'hypot((tiltL - tiltR)/8, (earL - earR)/0.08, (levelL - levelR)/0.08)',
      },
    },
    jawline: {
      bigonial_to_bizygomatic: {
        ...byPreset(
          { mu: 0.80, sigmaNeg: 0.075, sigmaPos: 0.070 },
          { mu: 0.74, sigmaNeg: 0.065, sigmaPos: 0.075 },
          { mu: 0.77, sigmaNeg: 0.070, sigmaPos: 0.070 }
        ),
        weight: 0.28,
        label: 'Jaw to Cheek Width',
        formula: 'dist2D(Q_172, Q_397) / dist2D(Q_234, Q_454)',
      },
      chin_to_philtrum: {
        ...byPreset(
          { mu: 2.25, sigmaNeg: 0.35, sigmaPos: 0.40 },
          { mu: 2.05, sigmaNeg: 0.35, sigmaPos: 0.35 },
          { mu: 2.15, sigmaNeg: 0.35, sigmaPos: 0.38 }
        ),
        weight: 0.26,
        label: 'Chin to Philtrum',
        formula: '(Q_stomion.y - Q_152.y) / (Q_2.y - Q_0.y)',
      },
      mouth_to_nose_width: {
        mu: 1.54,
        sigmaNeg: 0.18,
        sigmaPos: 0.22,
        weight: 0.18,
        label: 'Mouth to Nose Width',
        formula: 'dist2D(Q_61, Q_291) / dist2D(Q_129, Q_358)',
      },
      lower_to_middle_third: {
        ...byPreset(
          { mu: 1.03, sigmaNeg: 0.11, sigmaPos: 0.12 },
          { mu: 0.97, sigmaNeg: 0.11, sigmaPos: 0.11 },
          { mu: 1.00, sigmaNeg: 0.11, sigmaPos: 0.11 }
        ),
        weight: 0.16,
        label: 'Lower to Middle Third',
        formula: '(Q_2.y - Q_152.y) / (Q_9.y - Q_2.y)',
      },
      jaw_taper_angle: {
        ...byPreset(
          { mu: 34.0, sigmaNeg: 6.0, sigmaPos: 7.5 },
          { mu: 40.0, sigmaNeg: 7.0, sigmaPos: 6.5 },
          { mu: 37.0, sigmaNeg: 6.5, sigmaPos: 7.0 }
        ),
        weight: 0.12,
        label: 'Jaw Taper Angle',
        unit: '°',
        formula: 'avg(atan2(Q_gonion.y - Q_152.y, |Q_gonion.x - Q_152.x|))',
      },
    },
    cheekbones: {
      midface_ratio: {
        mu: 1.0,
        sigmaNeg: 0.11,
        sigmaPos: 0.13,
        weight: 0.28,
        label: 'Midface Ratio',
        formula: '1.0 / (0.0 - Q_0.y)',
      },
      fwhr: {
        ...byPreset(
          { mu: 1.92, sigmaNeg: 0.18, sigmaPos: 0.22 },
          { mu: 1.80, sigmaNeg: 0.18, sigmaPos: 0.20 },
          { mu: 1.86, sigmaNeg: 0.18, sigmaPos: 0.21 }
        ),
        weight: 0.24,
        label: 'Facial Width-to-Height',
        formula: 'dist2D(Q_234, Q_454) / (Q_9.y - Q_0.y)',
      },
      facial_index: {
        mu: 0.88,
        sigmaNeg: 0.08,
        sigmaPos: 0.09,
        weight: 0.18,
        label: 'Facial Index',
        formula: '(Q_168.y - Q_152.y) / dist2D(Q_234, Q_454)',
      },
      nose_to_intercanthal: {
        mu: 1.03,
        sigmaNeg: 0.14,
        sigmaPos: 0.16,
        weight: 0.16,
        label: 'Nose to Intercanthal',
        formula: 'dist2D(Q_129, Q_358) / dist2D(Q_133, Q_362)',
      },
      lip_ratio: {
        ...byPreset(
          { mu: 0.72, sigmaNeg: 0.18, sigmaPos: 0.18 },
          { mu: 0.65, sigmaNeg: 0.16, sigmaPos: 0.16 },
          { mu: 0.68, sigmaNeg: 0.17, sigmaPos: 0.17 }
        ),
        weight: 0.14,
        label: 'Upper to Lower Lip Ratio',
        formula: '(Q_0.y - Q_13.y) / (Q_14.y - Q_17.y)',
      },
    },
    symmetry: {
      structural_symmetry: {
        mu: 0.0,
        sigmaNeg: 1e-6,
        sigmaPos: 0.045,
        weight: 0.55,
        label: 'Structural Symmetry',
        lowerIsBetter: true,
        formula: 'RMS(dist2D(mirror(R_struct), L_struct)) in IPD',
      },
      soft_tissue_symmetry: {
        mu: 0.0,
        sigmaNeg: 1e-6,
        sigmaPos: 0.060,
        weight: 0.25,
        label: 'Soft-Tissue Symmetry',
        lowerIsBetter: true,
        formula: 'RMS(dist2D(mirror(R_soft), L_soft)) in IPD',
      },
      midline_collinearity: {
        mu: 0.0,
        sigmaNeg: 1e-6,
        sigmaPos: 0.025,
        weight: 0.20,
        label: 'Midline Alignment',
        lowerIsBetter: true,
        formula: 'RMS perpendicular distance of midline to OLS axis',
      },
    },
    skin: {
      texture: {
        mu: 0.025,
        sigmaNeg: 1e-6,
        sigmaPos: 0.020,
        weight: 0.25,
        label: 'Surface Smoothness',
        lowerIsBetter: true,
        formula: 'std(L* - blur(L*, σ=1)) / median(L*)',
      },
      blemishes: {
        mu: 0.010,
        sigmaNeg: 1e-6,
        sigmaPos: 0.040,
        weight: 0.30,
        label: 'Clarity (Spot Fraction)',
        lowerIsBetter: true,
        formula: 'fraction(Δa* > 5 or blur(L*) - L* > 0.09·base)',
      },
      unevenness: {
        mu: 2.0,
        sigmaNeg: 1e-6,
        sigmaPos: 2.0,
        weight: 0.25,
        label: 'Tone Evenness',
        lowerIsBetter: true,
        formula: '(std(smooth a*) + std(smooth b*)) / 2',
      },
      underEye: {
        mu: 0.05,
        sigmaNeg: 1e-6,
        sigmaPos: 0.12,
        weight: 0.20,
        label: 'Under-Eye Brightness',
        lowerIsBetter: true,
        formula: 'max(0, (median(L_cheek) - median(L_under)) / median(L_cheek))',
      },
    },
  };
}

export interface EmpiricalCalibrationJson {
  targets?: Record<string, number>;
  tolerance?: Record<string, number>;
  lower?: Record<string, [number, number]>;
}

const PY_TO_MOGGLE_KEY: Record<string, [keyof CalibrationTable, string]> = {
  eye_spacing: ['eyes', 'eye_spacing_esr'],
  eye_tilt: ['eyes', 'canthal_tilt'],
  lower_to_middle: ['jawline', 'lower_to_middle_third'],
  nose_to_eye_gap: ['cheekbones', 'nose_to_intercanthal'],
  mouth_to_nose: ['jawline', 'mouth_to_nose_width'],
  jaw_to_cheek: ['jawline', 'bigonial_to_bizygomatic'],
  face_width_to_height: ['cheekbones', 'fwhr'],
  asymmetry: ['symmetry', 'structural_symmetry'],
  texture: ['skin', 'texture'],
  blemishes: ['skin', 'blemishes'],
  unevenness: ['skin', 'unevenness'],
  under_eye: ['skin', 'underEye'],
};

/**
 * Applies empirical medians/IQRs output by `python face_score.py --calibrate`.
 * Leaves preset defaults intact unless explicitly invoked.
 */
export function applyEmpiricalCalibration(
  base: CalibrationTable,
  json: EmpiricalCalibrationJson
): CalibrationTable {
  const next: CalibrationTable = {
    eyes: { ...base.eyes },
    jawline: { ...base.jawline },
    cheekbones: { ...base.cheekbones },
    symmetry: { ...base.symmetry },
    skin: { ...base.skin },
  };
  if (json.targets) {
    for (const [pyKey, val] of Object.entries(json.targets)) {
      const map = PY_TO_MOGGLE_KEY[pyKey];
      if (!map || !Number.isFinite(val)) continue;
      const [pillar, key] = map;
      const tol = json.tolerance?.[pyKey];
      next[pillar][key] = {
        ...next[pillar][key],
        mu: val,
        ...(tol && tol > 0 ? { sigmaNeg: tol, sigmaPos: tol } : {}),
      };
    }
  }
  if (json.lower) {
    for (const [pyKey, pair] of Object.entries(json.lower)) {
      const map = PY_TO_MOGGLE_KEY[pyKey];
      if (!map || !Array.isArray(pair) || pair.length !== 2) continue;
      const [good, tol] = pair;
      if (!Number.isFinite(good) || !Number.isFinite(tol) || tol <= 0) continue;
      const [pillar, key] = map;
      next[pillar][key] = { ...next[pillar][key], mu: good, sigmaNeg: 1e-6, sigmaPos: tol };
    }
  }
  return next;
}
