import { describe, expect, it } from 'vitest';
import { buildFeatureLabels, classifyFaceShape } from '../featureLabels';

describe('descriptive feature labels', () => {
  it('returns six named tiles derived strictly from real rawMetrics', () => {
    const tiles = buildFeatureLabels({
      facial_index: 0.86,
      bigonial_to_bizygomatic: 0.76,
      jaw_taper_angle: 37,
      canthal_tilt: 4.2,
      eye_aspect_ratio: 0.31,
      eye_spacing_esr: 1.0,
      lower_to_middle_third: 1.0,
      structural_symmetry: 0.018,
    });
    expect(tiles.map((t) => t.label)).toEqual([
      'FACE SHAPE',
      'CANTHAL TILT',
      'EYE OPENNESS',
      'EYE SPACING',
      'FACIAL THIRDS',
      'SYMMETRY PROFILE',
    ]);
    expect(tiles.map((t) => t.classification)).toEqual([
      'Oval',
      'Positive',
      'Almond',
      'Balanced',
      'Balanced',
      'Balanced',
    ]);
    expect(tiles[1].note).toBe('Tilt +4.2°');
    expect(tiles[5].note).toBe('Deviation 0.018');
  });

  it('classifies distinct face-shape families deterministically', () => {
    expect(classifyFaceShape(1.08, 0.77, 37)).toBe('Oblong');
    expect(classifyFaceShape(0.9, 0.88, 30)).toBe('Square');
    expect(classifyFaceShape(0.76, 0.82, 32)).toBe('Round');
    expect(classifyFaceShape(0.94, 0.66, 42)).toBe('Heart');
    expect(classifyFaceShape(0.84, 0.7, 36)).toBe('Diamond');
    expect(classifyFaceShape(0.88, 0.77, 37)).toBe('Oval');
  });

  it('renders negative tilt, downward categories, and never scientific notation', () => {
    const tiles = buildFeatureLabels({
      canthal_tilt: -2.35,
      eye_aspect_ratio: 0.22,
      eye_spacing_esr: 1.25,
      lower_to_middle_third: 1.2,
      structural_symmetry: 0.0000004,
    });
    expect(tiles[1].classification).toBe('Slight Downward');
    expect(tiles[1].note).toBe('Tilt -2.4°');
    expect(tiles[2].classification).toBe('Narrow / Hooded');
    expect(tiles[3].classification).toBe('Wide-Set');
    expect(tiles[4].classification).toBe('Longer Lower Third');
    expect(tiles[5].note).toBe('Deviation < 0.001');
    for (const tile of tiles) {
      expect(tile.note ?? '').not.toMatch(/e-\d/i);
      expect(tile.note ?? '').not.toMatch(/\d\.\d{5,}/);
    }
  });

  it('never invents a classification for missing metrics', () => {
    const tiles = buildFeatureLabels(null);
    expect(tiles.every((t) => t.classification === '—' && t.note === null)).toBe(true);
  });
});
