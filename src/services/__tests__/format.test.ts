import { describe, expect, it } from 'vitest';
import {
  formatMetricValue,
  metricSpecificTip,
  scoreTone,
  shortMetricTakeaway,
} from '../format';
import { framingAdvice } from '../report';

describe('compact metric copy & formatting', () => {
  it('formats clean values with no scientific notation or stray degree signs', () => {
    expect(formatMetricValue(0.78, 'bigonial_to_bizygomatic')).toBe('0.78');
    expect(formatMetricValue(7.42, 'canthal_tilt', 'deg')).toBe('7.4°');
    expect(formatMetricValue(0.000001, 'structural_symmetry')).toBe('Balanced');
    expect(formatMetricValue(null, 'fwhr')).toBe('—');
  });

  it('gives short, unique takeaways under 11 words for strong and low scores', () => {
    const strong = shortMetricTakeaway('bigonial_to_bizygomatic', 99);
    const low = shortMetricTakeaway('chin_to_philtrum', 21);
    expect(strong).toBe('Strong jaw-to-cheek proportion');
    expect(low).toBe('Longer chin relative to philtrum');
    expect(strong.split(' ').length).toBeLessThanOrEqual(10);
    expect(low.split(' ').length).toBeLessThanOrEqual(10);
    expect(shortMetricTakeaway('bigonialBizygomatic', 99)).toBe(strong);
    expect(shortMetricTakeaway('bigonial_to_bizygomatic', null)).toBe('Descriptive reading');
  });

  it('only offers honest metric-specific tips where presentation actually applies', () => {
    expect(metricSpecificTip('bigonial_to_bizygomatic', 40)).toBeNull();
    expect(metricSpecificTip('chin_to_philtrum', 40)).toBeNull();
    expect(metricSpecificTip('underEye', 40)).toContain('sleep');
    expect(metricSpecificTip('underEye', 90)).toBeNull();
  });

  it('classifies score bands for card color coding', () => {
    expect(scoreTone(99)).toBe('strong');
    expect(scoreTone(72)).toBe('balanced');
    expect(scoreTone(40)).toBe('below');
    expect(scoreTone(21)).toBe('low');
    expect(scoreTone(null)).toBe('neutral');
  });

  it('keeps framing advice as one concise report-level note', () => {
    const advice = framingAdvice({
      name: '',
      age: null,
      heightCm: null,
      weightKg: null,
      goals: [],
      skinType: null,
      stylingPreset: 'Neutral',
      onboardingComplete: true,
      updatedAt: 0,
    });
    expect(advice).toContain('balanced, untucked style');
    expect(advice.split('. ').length).toBeLessThanOrEqual(2);
  });
});
