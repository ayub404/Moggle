import { describe, it, expect } from 'vitest';
import { dist2, angleAtDeg, angleToHorizontalDeg, signedAngleDeg, safeRatio } from '../geometry';

describe('geometry', () => {
  it('dist2 computes euclidean distance', () => {
    expect(dist2({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 0 })).toBe(5);
  });

  it('angleAtDeg returns 90 for a right angle', () => {
    expect(angleAtDeg({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })).toBe(90);
  });

  it('angleToHorizontalDeg gives 45 for a 45 degree vector', () => {
    expect(angleToHorizontalDeg({ x: 1, y: 1, z: 0 }, { x: 0, y: 0, z: 0 })).toBeCloseTo(45, 5);
  });

  it('signedAngleDeg rotates counterclockwise in image coords', () => {
    expect(signedAngleDeg({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 })).toBeCloseTo(90, 5);
  });

  it('safeRatio returns null for zero denominator', () => {
    expect(safeRatio(1, 0)).toBeNull();
    expect(safeRatio(1, 2)).toBeCloseTo(0.5, 5);
  });
});
