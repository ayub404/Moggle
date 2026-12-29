import { describe, it, expect } from 'vitest';
import { createSyntheticLandmarks, translate, scale } from '../../test/fixtures/facialLandmarks';
import * as M from '../measurements';
import { computeAllMetrics } from '../scoring';
import { IDX } from '../landmarks';

const ALL_FNS = [
  M.canthalTilt, M.eyeAspectRatio, M.ipdWidthRatio, M.intercanthalRatio,
  M.eyebrowTilt, M.lowerThirdRatio, M.chinPhiltrumRatio, M.bigonialBizygomatic,
  M.fwr, M.midfaceCompactness, M.noseToIntercanthal, M.symmetryDeviation,
  M.eyeHeightDelta, M.midlineDrift, M.mouthCornerSymmetry, M.thirdsBalance,
];

describe('measurements on synthetic landmarks', () => {
  const lm = createSyntheticLandmarks();

  it('every metric returns a finite number or null without throwing', () => {
    for (const fn of ALL_FNS) {
      expect(() => fn(lm)).not.toThrow();
      const v = fn(lm);
      expect(v === null || Number.isFinite(v)).toBe(true);
    }
  });

  it('all metrics are invariant under translation', () => {
    const base = ALL_FNS.map((f) => f(lm));
    const t = ALL_FNS.map((f) => f(translate(lm, 0.1, -0.2)));
    for (let i = 0; i < base.length; i++) {
      if (base[i] === null || t[i] === null) { expect(base[i]).toBe(t[i]); continue; }
      expect(t[i]!).toBeCloseTo(base[i]!, 5);
    }
  });

  it('ratio metrics are invariant under uniform scale', () => {
    const ratioFns = [M.eyeAspectRatio, M.ipdWidthRatio, M.intercanthalRatio, M.lowerThirdRatio,
      M.chinPhiltrumRatio, M.bigonialBizygomatic, M.fwr, M.midfaceCompactness,
      M.noseToIntercanthal, M.symmetryDeviation, M.eyeHeightDelta, M.midlineDrift,
      M.mouthCornerSymmetry, M.thirdsBalance];
    const base = ratioFns.map((f) => f(lm));
    const s = ratioFns.map((f) => f(scale(lm, 1.5)));
    for (let i = 0; i < base.length; i++) {
      if (base[i] === null || s[i] === null) { expect(base[i]).toBe(s[i]); continue; }
      expect(s[i]!).toBeCloseTo(base[i]!, 5);
    }
  });

  it('computeAllMetrics converts normalized coords to pixel space (aspect-correct)', () => {
    const lm = createSyntheticLandmarks();
    const portrait = computeAllMetrics(lm, 360, 640);
    const square = computeAllMetrics(lm, 500, 500);
    // Same aspect ratio -> identical normalized ratio
    const sameAspect = computeAllMetrics(lm, 720, 1280);
    expect(portrait.results.fwr.raw).toBeCloseTo(sameAspect.results.fwr.raw!, 6);
    // Different aspect ratio -> different fwr (pixel-space distances)
    expect(portrait.results.fwr.raw).not.toBeCloseTo(square.results.fwr.raw!, 3);
  });

  it('FWHR uses glabella(9)->subnasale(2) as the denominator', () => {
    const expected = Math.hypot(lm[IDX.CHEEK_LEFT].x - lm[IDX.CHEEK_RIGHT].x, lm[IDX.CHEEK_LEFT].y - lm[IDX.CHEEK_RIGHT].y) /
      Math.hypot(lm[IDX.GLABELLA].x - lm[IDX.SUBNASALE].x, lm[IDX.GLABELLA].y - lm[IDX.SUBNASALE].y);
    expect(M.fwr(lm)).toBeCloseTo(expected, 6);
  });
});

describe('computeAllMetrics', () => {
  it('builds all metric results and 5 pillars', () => {
    const m = computeAllMetrics(createSyntheticLandmarks(), 360, 640);
    expect(Object.keys(m.results)).toHaveLength(16);
    expect(Object.keys(m.pillars).sort()).toEqual(['cheeks', 'eyes', 'jawline', 'presentation', 'symmetry']);
    expect(m.overall).not.toBeNull();
    expect(m.potential).not.toBeNull();
  });
});
