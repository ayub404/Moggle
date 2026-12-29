import { describe, it, expect } from 'vitest';
import { gaussianScore } from '../scoring';
import { METRICS } from '../config';

describe('gaussianScore (smooth curve centered on mu, no flat plateau)', () => {
  const cfg = METRICS.ear; // [0.25, 0.30], sigma 0.05, mu 0.275

  it('peaks at 96 at mu and slightly lower at band edges', () => {
    expect(gaussianScore(0.275, cfg.idealMin!, cfg.idealMax!, cfg.sigma!)).toBe(96);
    expect(gaussianScore(0.25, cfg.idealMin!, cfg.idealMax!, cfg.sigma!)).toBeLessThan(96);
    expect(gaussianScore(0.30, cfg.idealMin!, cfg.idealMax!, cfg.sigma!)).toBeLessThan(96);
  });

  it('returns ~58 at one sigma from the band center', () => {
    expect(gaussianScore(0.325, cfg.idealMin!, cfg.idealMax!, cfg.sigma!)).toBe(58);
  });

  it('clamps to [25, 96]', () => {
    expect(gaussianScore(-10, cfg.idealMin!, cfg.idealMax!, cfg.sigma!)).toBe(25);
    expect(gaussianScore(10, cfg.idealMin!, cfg.idealMax!, cfg.sigma!)).toBe(25);
  });
});
