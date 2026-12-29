import { describe, it, expect } from 'vitest';
import { buildCoachPlan } from '../coachRules';
import { computeAllMetrics } from '../scoring';
import { createSyntheticLandmarks } from '../../test/fixtures/facialLandmarks';

describe('coachRules', () => {
  it('produces at most 4 ranked tasks and 4 habits', () => {
    const m = computeAllMetrics(createSyntheticLandmarks(), 360, 640);
    const plan = buildCoachPlan(m);
    expect(plan.tasks.length).toBeLessThanOrEqual(4);
    expect(plan.habits.length).toBe(4);
    expect(plan.rationale.length).toBeGreaterThan(0);
  });
});
