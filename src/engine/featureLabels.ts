/**
 * Pure descriptive labels derived strictly from on-device geometry metrics
 * (`report.rawMetrics`). Descriptive only — no scores, no thresholds that
 * affect scoring math, no fabricated or demo classifications.
 */

export interface DescriptiveTile {
  key: 'faceShape' | 'canthalTilt' | 'eyeOpenness' | 'eyeSpacing' | 'facialThirds' | 'symmetryProfile';
  label: string;
  classification: string;
  note: string | null;
}

const MISSING = '—';

function num(raw: Record<string, number>, key: string): number | null {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function signedDeg(v: number): string {
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)}°`;
}

function cleanSmallValue(v: number, digits = 2): string {
  if (v !== 0 && Math.abs(v) < Math.pow(10, -digits) / 2) return `< 0.${'0'.repeat(digits - 1)}1`;
  return v.toFixed(digits);
}

/** Face-shape family from facial index, jaw-to-cheek width, and jaw taper angle. */
export function classifyFaceShape(
  facialIndex: number,
  bigonialToBizygomatic: number,
  jawTaperAngle: number,
): string {
  if (facialIndex >= 1.0) return 'Oblong';
  if (bigonialToBizygomatic >= 0.84 && jawTaperAngle < 34) return 'Square';
  if (facialIndex <= 0.8 && jawTaperAngle < 36) return 'Round';
  if (bigonialToBizygomatic <= 0.7 && jawTaperAngle >= 38) return 'Heart';
  if (bigonialToBizygomatic <= 0.73 && facialIndex < 0.88) return 'Diamond';
  return 'Oval';
}

export function buildFeatureLabels(rawMetrics: Record<string, number> | null | undefined): DescriptiveTile[] {
  const raw = rawMetrics ?? {};
  const facialIndex = num(raw, 'facial_index');
  const bigonial = num(raw, 'bigonial_to_bizygomatic');
  const jawTaper = num(raw, 'jaw_taper_angle');
  const tilt = num(raw, 'canthal_tilt');
  const ear = num(raw, 'eye_aspect_ratio');
  const esr = num(raw, 'eye_spacing_esr');
  const thirds = num(raw, 'lower_to_middle_third');
  const sym = num(raw, 'structural_symmetry');

  const shape =
    facialIndex !== null && bigonial !== null && jawTaper !== null
      ? classifyFaceShape(facialIndex, bigonial, jawTaper)
      : MISSING;

  const tiltLabel =
    tilt === null ? MISSING : tilt >= 3 ? 'Positive' : tilt >= -1 ? 'Neutral' : tilt >= -4 ? 'Slight Downward' : 'Downward';

  const eyeOpennessLabel =
    ear === null ? MISSING : ear >= 0.34 ? 'Open / Round' : ear >= 0.26 ? 'Almond' : 'Narrow / Hooded';

  const eyeSpacingLabel =
    esr === null ? MISSING : esr <= 0.86 ? 'Close-Set' : esr >= 1.16 ? 'Wide-Set' : 'Balanced';

  const thirdsLabel =
    thirds === null ? MISSING : thirds >= 1.12 ? 'Longer Lower Third' : thirds <= 0.88 ? 'Shorter Lower Third' : 'Balanced';

  const symmetryLabel =
    sym === null ? MISSING : sym < 0.015 ? 'Very Balanced' : sym < 0.032 ? 'Balanced' : 'Mild Variation';

  return [
    {
      key: 'faceShape',
      label: 'FACE SHAPE',
      classification: shape,
      note: bigonial !== null && jawTaper !== null
        ? `Jaw ${bigonial.toFixed(2)} · Taper ${jawTaper.toFixed(0)}°`
        : null,
    },
    {
      key: 'canthalTilt',
      label: 'CANTHAL TILT',
      classification: tiltLabel,
      note: tilt !== null ? `Tilt ${signedDeg(tilt)}` : null,
    },
    {
      key: 'eyeOpenness',
      label: 'EYE OPENNESS',
      classification: eyeOpennessLabel,
      note: ear !== null ? `Ratio ${ear.toFixed(2)}` : null,
    },
    {
      key: 'eyeSpacing',
      label: 'EYE SPACING',
      classification: eyeSpacingLabel,
      note: esr !== null ? `Ratio ${esr.toFixed(2)}` : null,
    },
    {
      key: 'facialThirds',
      label: 'FACIAL THIRDS',
      classification: thirdsLabel,
      note: thirds !== null ? `Ratio ${thirds.toFixed(2)}` : null,
    },
    {
      key: 'symmetryProfile',
      label: 'SYMMETRY PROFILE',
      classification: symmetryLabel,
      note: sym !== null ? `Deviation ${cleanSmallValue(sym, 3)}` : null,
    },
  ];
}
