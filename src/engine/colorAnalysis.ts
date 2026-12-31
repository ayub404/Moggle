/**
 * Pure, deterministic, on-device undertone & clothing-color guide.
 * Uses informational CIELAB cheek/forehead means from skinLab plus lighting
 * metadata. Lighting-sensitive styling estimate only — never a medical or
 * dermatological claim, and never a score penalty for deeper skin tones.
 */
import type { SkinLabMetrics } from './skinLab';

export interface Swatch {
  name: string;
  hex: string;
}

export interface ColorAnalysisInput {
  skinRaw: SkinLabMetrics | null | undefined;
  /** 0..1 lighting quality from the scan report. */
  lightingScore?: number | null;
  /** 0..1 overall confidence from the scan report. */
  confidence?: number | null;
}

export type ColorAnalysisResult =
  | { status: 'unavailable'; reason: string }
  | {
      status: 'ready';
      undertone: 'Warm' | 'Cool' | 'Neutral';
      depthBand: 'Deep' | 'Medium' | 'Light' | 'Fair';
      bestColors: Swatch[];
      toneDownColors: Swatch[];
      metal: 'Gold' | 'Silver' | 'Both Gold & Silver';
      reason: string;
    };

const RETAKE_REASON = 'Retake in even, natural daylight for a reliable color estimate.';

const PALETTES: Record<
  'Warm' | 'Cool' | 'Neutral',
  { bestColors: Swatch[]; toneDownColors: Swatch[]; metal: 'Gold' | 'Silver' | 'Both Gold & Silver'; reason: string }
> = {
  Warm: {
    bestColors: [
      { name: 'Olive', hex: '#6B7A3B' },
      { name: 'Warm Navy', hex: '#1E3A5F' },
      { name: 'Cream', hex: '#F1E4C8' },
      { name: 'Terracotta', hex: '#B85C38' },
      { name: 'Forest', hex: '#2F5D3A' },
      { name: 'Camel', hex: '#C19A6B' },
    ],
    toneDownColors: [
      { name: 'Lavender', hex: '#C9A0DC' },
      { name: 'Icy Blue', hex: '#7FA8D8' },
      { name: 'Stark White', hex: '#E5E7EB' },
    ],
    metal: 'Gold',
    reason: 'A golden yellow lean tends to harmonize with earthy, warm-neutral tones.',
  },
  Cool: {
    bestColors: [
      { name: 'Slate Blue', hex: '#4A5D7A' },
      { name: 'Berry', hex: '#7A3E57' },
      { name: 'Soft Lilac', hex: '#E8E4F0' },
      { name: 'Deep Navy', hex: '#2E4A6B' },
      { name: 'Dusty Blue', hex: '#8FA3B8' },
      { name: 'Cool Ivory', hex: '#D8DEE6' },
    ],
    toneDownColors: [
      { name: 'Orange', hex: '#D98C4A' },
      { name: 'Mustard', hex: '#C2A44B' },
      { name: 'Olive Brown', hex: '#8C7A4B' },
    ],
    metal: 'Silver',
    reason: 'A pink-blue lean tends to harmonize with crisp, cool-neutral tones.',
  },
  Neutral: {
    bestColors: [
      { name: 'Teal Navy', hex: '#3D5A6C' },
      { name: 'Warm Taupe', hex: '#8A6A54' },
      { name: 'Oatmeal', hex: '#EDE6DA' },
      { name: 'Sage', hex: '#5E6B4F' },
      { name: 'Mauve', hex: '#6E4E5E' },
      { name: 'Sand', hex: '#C4B39A' },
    ],
    toneDownColors: [
      { name: 'Neon Coral', hex: '#F25C54' },
      { name: 'Electric Violet', hex: '#9B8EE0' },
      { name: 'Harsh Yellow', hex: '#F3E600' },
    ],
    metal: 'Both Gold & Silver',
    reason: 'Balanced red and yellow values tend to suit both soft warm and crisp cool tones.',
  },
};

function finite(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Undertone from CIELAB a* and b*: b* - a* separates yellow-gold from pink-red bias. */
export function classifyUndertone(a: number, b: number): 'Warm' | 'Cool' | 'Neutral' {
  const diff = b - a;
  if (diff >= 11) return 'Warm';
  if (diff <= 5) return 'Cool';
  return 'Neutral';
}

/** Neutral styling depth band from L* — informational only, never a score. */
export function classifyDepthBand(lightness: number): 'Deep' | 'Medium' | 'Light' | 'Fair' {
  if (lightness < 45) return 'Deep';
  if (lightness < 62) return 'Medium';
  if (lightness < 78) return 'Light';
  return 'Fair';
}

export function analyzeColor(input: ColorAnalysisInput): ColorAnalysisResult {
  const { skinRaw, lightingScore, confidence } = input;
  if (!skinRaw) return { status: 'unavailable', reason: RETAKE_REASON };

  const a = skinRaw.cheekA;
  const b = skinRaw.cheekB;
  const l = skinRaw.cheekLightMean;
  if (
    !finite(a) || !finite(b) || !finite(l) ||
    !finite(skinRaw.validPixelCount) || skinRaw.validPixelCount < 100 ||
    Math.abs(a) > 60 || Math.abs(b) > 80 ||
    l <= 0 || l > 100
  ) {
    return { status: 'unavailable', reason: RETAKE_REASON };
  }
  if (finite(lightingScore) && lightingScore < 0.45) return { status: 'unavailable', reason: RETAKE_REASON };
  if (finite(confidence) && confidence < 0.35) return { status: 'unavailable', reason: RETAKE_REASON };
  if (finite(skinRaw.sideLightDelta) && skinRaw.sideLightDelta > 0.25) {
    return { status: 'unavailable', reason: RETAKE_REASON };
  }

  const undertone = classifyUndertone(a, b);
  const palette = PALETTES[undertone];
  const depthBand = classifyDepthBand(l);
  return {
    status: 'ready',
    undertone,
    depthBand,
    bestColors: palette.bestColors,
    toneDownColors: palette.toneDownColors,
    metal: palette.metal,
    reason: palette.reason,
  };
}
