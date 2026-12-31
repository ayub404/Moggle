import { describe, expect, it } from 'vitest';
import { analyzeColor, classifyDepthBand, classifyUndertone } from './colorAnalysis';
import { buildRecommendations } from './recommendations';
import { buildFeatureLabels } from './featureLabels';
import type { FullScoreReport, MetricResult } from './scoreFace';
import type { SkinLabMetrics } from './skinLab';
import type { UserProfile } from '../services/profile';

const baseSkin: SkinLabMetrics = {
  texture: 0.03,
  blemishes: 0.02,
  unevenness: 2.1,
  underEye: 0.08,
  cheekLightMean: 62,
  sideLightDelta: 0.05,
  validPixelCount: 5000,
  cheekA: 12,
  cheekB: 24,
};

function metric(key: string, score: number, rawValue: number): MetricResult {
  return { key, label: key, rawValue, mu: 0, sigmaNeg: 0.05, sigmaPos: 0.05, d: 0, score, weight: 1, formula: '', unit: '' };
}

function makeReport(skinRaw: SkinLabMetrics | null = baseSkin, lightingScore = 0.9): FullScoreReport {
  const pillar = (id: 'eyes' | 'jawline' | 'cheekbones' | 'symmetry' | 'skin', score: number, metrics: MetricResult[]) => ({
    id,
    score,
    effectiveWeight: 0.2,
    metrics,
  });
  return {
    overall: 72,
    overall10: 7.2,
    potential10: 7.2,
    potentialLabel: 'Current baseline',
    presetUsed: 'neutral',
    confidence: 0.9,
    uncertaintyPts: 1.4,
    lowConfidence: false,
    poseDeg: { yaw: 0, pitch: 0, roll: 0 },
    fitRmse: 0.01,
    expressionWarnings: [],
    poseWarnings: [],
    lightingWarnings: [],
    ttaApplied: true,
    ttaDiscrepancy: 0.01,
    photosUsed: 1,
    skippedReasons: [],
    quality: {
      poseScore: 0.95,
      expressionScore: 0.95,
      lightingScore,
      sharpnessScore: 0.9,
      perspectiveScore: 0.9,
      confidence: 0.9,
      uncertaintyPts: 1.4,
      lowConfidence: false,
      blendshapesUsed: true,
      expressionWarnings: [],
      poseWarnings: [],
      lightingWarnings: [],
      sharpnessVar: 0.2,
    },
    pillars: {
      eyes: pillar('eyes', 74, [metric('canthal_tilt', 80, 4.2)]),
      jawline: pillar('jawline', 61, [metric('bigonial_to_bizygomatic', 61, 0.76)]),
      cheekbones: pillar('cheekbones', 70, []),
      symmetry: pillar('symmetry', 82, [metric('structural_symmetry', 82, 0.012)]),
      skin: pillar('skin', 58, [
        metric('texture', 78, 0.03),
        metric('blemishes', 82, 0.02),
        metric('unevenness', 54, 2.1),
        metric('underEye', 64, 0.08),
      ]),
    },
    skinRaw,
    rawMetrics: {
      canthal_tilt: 4.2,
      bigonial_to_bizygomatic: 0.76,
      jaw_taper_angle: 37,
      eye_aspect_ratio: 0.31,
      eye_spacing_esr: 1.0,
      lower_to_middle_third: 1.0,
      structural_symmetry: 0.012,
    },
  };
}

const profile: Pick<UserProfile, 'stylingPreset' | 'skinType' | 'goals'> = {
  stylingPreset: 'Neutral',
  skinType: null,
  goals: [],
};

describe('color analysis', () => {
  it('classifies warm, cool, and neutral undertone boundaries deterministically', () => {
    expect(classifyUndertone(12, 24)).toBe('Warm');
    expect(classifyUndertone(12, 23)).toBe('Warm'); // diff 11 boundary
    expect(classifyUndertone(14, 20)).toBe('Neutral'); // diff 6 inside neutral band
    expect(classifyUndertone(14, 19)).toBe('Cool'); // diff 5 boundary
    expect(classifyDepthBand(40)).toBe('Deep');
    expect(classifyDepthBand(55)).toBe('Medium');
    expect(classifyDepthBand(70)).toBe('Light');
    expect(classifyDepthBand(85)).toBe('Fair');
  });

  it('returns 6 best swatches, 3 tone-down swatches, and a metal accent', () => {
    const result = analyzeColor({ skinRaw: baseSkin, lightingScore: 0.9, confidence: 0.9 });
    expect(result.status).toBe('ready');
    if (result.status !== 'ready') return;
    expect(result.undertone).toBe('Warm');
    expect(result.bestColors).toHaveLength(6);
    expect(result.toneDownColors).toHaveLength(3);
    expect(result.metal).toBe('Gold');
    expect(result.bestColors.every((s) => /^#[0-9A-F]{6}$/i.test(s.hex))).toBe(true);
    expect(result.reason.length).toBeGreaterThan(20);
  });

  it('returns unavailable without guessing on null skinRaw or poor lighting', () => {
    expect(analyzeColor({ skinRaw: null, lightingScore: 0.9 })).toEqual({
      status: 'unavailable',
      reason: 'Retake in even, natural daylight for a reliable color estimate.',
    });
    expect(analyzeColor({ skinRaw: baseSkin, lightingScore: 0.3 }).status).toBe('unavailable');
    expect(analyzeColor({ skinRaw: { ...baseSkin, sideLightDelta: 0.4 }, lightingScore: 0.9 }).status).toBe('unavailable');
    expect(analyzeColor({ skinRaw: { ...baseSkin, cheekA: undefined }, lightingScore: 0.9 }).status).toBe('unavailable');
    expect(analyzeColor({ skinRaw: { ...baseSkin, cheekB: Number.NaN }, lightingScore: 0.9 }).status).toBe('unavailable');
  });
});

describe('recommendations', () => {
  const build = (report: FullScoreReport) =>
    buildRecommendations({
      report,
      labels: buildFeatureLabels(report.rawMetrics),
      profile,
    });

  it('returns 3-4 unique, explainable cards grounded in real metrics', () => {
    const recs = build(makeReport());
    expect(recs.length).toBeGreaterThanOrEqual(3);
    expect(recs.length).toBeLessThanOrEqual(4);
    expect(new Set(recs.map((r) => r.title)).size).toBe(recs.length);
    for (const r of recs) {
      expect(r.title.split(' ').length).toBeGreaterThanOrEqual(2);
      expect(r.title.split(' ').length).toBeLessThanOrEqual(5);
      expect(r.detail.split('. ').length).toBeLessThanOrEqual(2);
    }
    expect(recs.some((r) => r.category === 'Skincare')).toBe(true);
    expect(recs.some((r) => r.category === 'Hair & Framing')).toBe(true);
  });

  it('never claims to change fixed bone proportions', () => {
    const recs = build(makeReport());
    for (const r of recs) {
      expect(r.detail.toLowerCase()).not.toMatch(/change (your|the) (bone|jaw|face) (structure|proportion|shape)/);
      expect(r.detail.toLowerCase()).not.toMatch(/mewing|chew.*jawline|reduce face fat/);
    }
    const framing = recs.find((r) => r.category === 'Hair & Framing');
    expect(framing?.detail).toContain('fixed');
  });

  it('does not invent recommendations when the report is missing', () => {
    expect(buildRecommendations({ report: null, labels: buildFeatureLabels(null), profile })).toEqual([]);
  });
});
