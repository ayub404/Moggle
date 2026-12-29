import { describe, it, expect } from 'vitest';
import { IDX, IRIS_INDICES, EYE_INDICES, SYMMETRY_PAIRS, FACE_OVAL } from '../landmarks';

describe('landmarks index constants', () => {
  it('all used indices are within 0..477', () => {
    const all = [
      ...Object.values(IDX),
      ...IRIS_INDICES.LEFT,
      ...IRIS_INDICES.RIGHT,
      ...EYE_INDICES.LEFT,
      ...EYE_INDICES.RIGHT,
      ...SYMMETRY_PAIRS.flat(),
      ...FACE_OVAL,
    ];
    for (const i of all) {
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(478);
    }
  });
});
