import { describe, it, expect } from 'vitest';
import { createSyntheticLandmarks } from '../../test/fixtures/facialLandmarks';
import { symmetryDeviation, mouthCornerSymmetry } from '../measurements';
import { computeAllMetrics } from '../scoring';
import { IDX, SYMMETRY_PAIRS, MIDLINE_ANCHORS } from '../landmarks';
import type { QualityReport } from '../types';

const testQuality: QualityReport = { meanLuma: 128, shadowDelta: 0, laplacianVariance: 100, sLum: 1, sSym: 1, sFocus: 1, scanConfidence: 100, visibility: 1 };

function makeSymmetricLandmarks(): ReturnType<typeof createSyntheticLandmarks> {
  const lm = createSyntheticLandmarks();
  const midX = lm[IDX.GLABELLA].x;
  for (const [ia, ib] of SYMMETRY_PAIRS) {
    const a = lm[ia];
    const b = lm[ib];
    b.x = 2 * midX - a.x;
    b.y = a.y;
  }
  for (const i of MIDLINE_ANCHORS) lm[i].x = midX;
  return lm;
}

describe('symmetric vs asymmetric landmark sets', () => {
  it('symmetric set gives ~0 symmetry deviation and mouth corner symmetry', () => {
    const sym = makeSymmetricLandmarks();
    expect(symmetryDeviation(sym)).not.toBeNull();
    expect(symmetryDeviation(sym)!).toBeLessThan(0.01);
    expect(mouthCornerSymmetry(sym)!).toBeLessThan(0.01);
  });

  it('asymmetric set gives larger deviation', () => {
    const asym = createSyntheticLandmarks();
    expect(symmetryDeviation(asym)!).toBeGreaterThan(symmetryDeviation(makeSymmetricLandmarks())!);
  });
});

describe('scoring: 5 equal pillar aggregation', () => {
  it('overall is average of the 5 pillars and potential = overall/10', () => {
    const m = computeAllMetrics(createSyntheticLandmarks(), 360, 640, testQuality, 80);
    const vals = Object.values(m.pillars).filter((v): v is number => v !== null);
    expect(vals).toHaveLength(5);
    expect(m.overall).toBeCloseTo(vals.reduce((a, b) => a + b, 0) / vals.length, 5);
    expect(m.potential).toBeCloseTo(m.overall! / 10, 5);
  });
});
