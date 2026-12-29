import { describe, it, expect } from 'vitest';
import { computeYawPitchRoll, eyeLineRollDeg, normalizeRoll, estimatePose } from '../pose';
import { IDX } from '../landmarks';
import { createSyntheticLandmarks } from '../../test/fixtures/facialLandmarks';

describe('pose', () => {
  it('identity matrix gives zero Euler angles', () => {
    const identity = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
    const a = computeYawPitchRoll(identity)!;
    expect(a.yawDeg).toBeCloseTo(0, 5);
    expect(a.pitchDeg).toBeCloseTo(0, 5);
    expect(a.rollDeg).toBeCloseTo(0, 5);
  });

  it('45-degree Z-rotation matrix gives yaw 45 per the spec Euler formula', () => {
    const c = Math.SQRT1_2;
    const m = [c,-c,0,0, c,c,0,0, 0,0,1,0, 0,0,0,1];
    const a = computeYawPitchRoll(m)!;
    expect(a.yawDeg).toBeCloseTo(45, 5);
  });

  it('eyeLineRollDeg + normalizeRoll levels the eye line', () => {
    const lm = createSyntheticLandmarks();
    const roll = eyeLineRollDeg(lm)!;
    expect(Number.isFinite(roll)).toBe(true);
    const normalized = normalizeRoll(lm, roll);
    const l = normalized[IDX.LEFT_EYE_OUTER];
    const r = normalized[IDX.RIGHT_EYE_OUTER];
    expect(Math.abs(l.y - r.y)).toBeLessThan(1e-6);
  });

  it('estimatePose returns a pose with quality flag', () => {
    const pose = estimatePose(createSyntheticLandmarks());
    expect(pose).not.toBeNull();
    expect(['good', 'tilted', 'turned']).toContain(pose!.quality);
  });
});
