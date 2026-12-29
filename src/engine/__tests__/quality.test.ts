import { describe, it, expect } from 'vitest';
import { analyzeQuality, landmarkVisibility } from '../quality';
import { createSyntheticLandmarks } from '../../test/fixtures/facialLandmarks';

function makeImage(w: number, h: number, value: number): ImageData {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
    data[i + 3] = 255;
  }
  return { data, width: w, height: h } as unknown as ImageData;
}

describe('quality', () => {
  it('computes doc confidence on a mid-gray constant image', () => {
    const lm = createSyntheticLandmarks();
    const q = analyzeQuality(makeImage(8, 8, 128), lm);
    expect(q.meanLuma).toBeCloseTo(128, 0);
    expect(q.sLum).toBeCloseTo(1, 5);
    expect(q.shadowDelta).toBe(0);
    expect(q.sSym).toBe(1);
    expect(q.laplacianVariance).toBe(0);
    expect(q.sFocus).toBe(0);
    expect(q.scanConfidence).toBe(70); // 100*(0.4*1 + 0.3*1 + 0.3*0)
    expect(q.visibility).toBe(1);
  });

  it('landmarkVisibility is 0 for empty set and 1 for synthetic', () => {
    expect(landmarkVisibility([])).toBe(0);
    expect(landmarkVisibility(createSyntheticLandmarks())).toBe(1);
  });
});
