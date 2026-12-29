import { describe, it, expect } from 'vitest';
import { extractSkinROIs, rgbToLab } from '../skinHeuristics';
import { createSyntheticLandmarks } from '../../test/fixtures/facialLandmarks';

describe('skinHeuristics', () => {
  it('converts sRGB white and black to CIELAB', () => {
    const [Lw, aw, bw] = rgbToLab(255, 255, 255);
    expect(Lw).toBeCloseTo(100, 0);
    expect(Math.abs(aw)).toBeLessThan(1);
    expect(Math.abs(bw)).toBeLessThan(1);
    const [Lb] = rgbToLab(0, 0, 0);
    expect(Lb).toBeCloseTo(0, 5);
  });

  it('extracts ROI polygons from synthetic landmarks', () => {
    const rois = extractSkinROIs(createSyntheticLandmarks());
    expect(rois).not.toBeNull();
    for (const key of ['forehead', 'leftCheek', 'rightCheek', 'underEyeLeft', 'underEyeRight'] as const) {
      expect(rois![key].length).toBeGreaterThan(0);
    }
  });
});
