import rawVerts from './canonicalFace.data.json';

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

const verts = rawVerts as number[][];
if (!Array.isArray(verts) || verts.length !== 468) {
  throw new Error(`canonicalFace.data.json must contain exactly 468 vertices, got ${verts?.length}`);
}

export const CANONICAL_FACE_468: Point3D[] = verts.map(([x, y, z]) => ({ x, y, z }));

function buildMirrorPair468(canon: Point3D[]): number[] {
  const pair = new Array<number>(468);
  for (let i = 0; i < 468; i++) {
    const tx = -canon[i].x;
    const ty = canon[i].y;
    const tz = canon[i].z;
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let j = 0; j < 468; j++) {
      const dx = canon[j].x - tx;
      const dy = canon[j].y - ty;
      const dz = canon[j].z - tz;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = j;
      }
    }
    pair[i] = bestIdx;
  }
  return pair;
}

export const MIRROR_PAIR_468: number[] = buildMirrorPair468(CANONICAL_FACE_468);

export const MIRROR_IRIS_PAIR: Record<number, number> = {
  468: 473,
  473: 468,
};

export const MIDLINE_FIT_INDICES = [9, 168, 6, 197, 195, 5, 4, 1, 2, 0, 17, 152] as const;
export const MIDLINE_COLLINEAR_INDICES = [168, 1, 2, 0, 152] as const;

// Viewer-left (person's right), Viewer-right (person's left)
export const STRUCTURAL_PAIRS: ReadonlyArray<readonly [number, number]> = [
  [33, 263],   // outer canthi
  [133, 362],  // inner canthi
  [234, 454],  // bizygomatic width
  [129, 358],  // alar base
  [172, 397],  // gonion / jaw corner
  [136, 365],  // mid-jaw contour
];

export const SOFT_TISSUE_PAIRS: ReadonlyArray<readonly [number, number]> = [
  [70, 300],   // brow outer
  [105, 334],  // brow peak
  [107, 336],  // brow inner
  [61, 291],   // mouth corners
  [205, 425],  // soft cheek
];
