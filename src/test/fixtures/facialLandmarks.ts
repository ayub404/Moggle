import type { Landmarks } from '../../engine/types';

/**
 * Deterministic synthetic 478-landmark set for unit tests.
 * Values are pseudo-random but stable; tests assert invariance properties
 * (translation/scale/mirror) rather than absolute face realism.
 */
export function createSyntheticLandmarks(): Landmarks {
  const lm: Landmarks = [];
  for (let i = 0; i < 478; i++) {
    const x = 0.5 + 0.28 * Math.sin(i * 1.3) * Math.cos(i * 0.7);
    const y = 0.5 + 0.22 * Math.cos(i * 1.9) * Math.sin(i * 0.9);
    lm.push({ x, y, z: Math.sin(i * 0.5) * 0.1 });
  }
  return lm;
}

/** Translate all points by dx/dy. */
export function translate(lm: Landmarks, dx: number, dy: number): Landmarks {
  return lm.map((p) => ({ x: p.x + dx, y: p.y + dy, z: p.z }));
}

/** Scale all points about (0.5, 0.5). */
export function scale(lm: Landmarks, factor: number): Landmarks {
  return lm.map((p) => {
    const x = 0.5 + (p.x - 0.5) * factor;
    const y = 0.5 + (p.y - 0.5) * factor;
    return { x, y, z: p.z * factor };
  });
}

/** Mirror x (image flip). */
export function mirrorX(lm: Landmarks): Landmarks {
  return lm.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z }));
}
