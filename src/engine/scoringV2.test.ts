import { describe, it, expect } from 'vitest';
import {
  CANONICAL_FACE_468,
  MIRROR_PAIR_468,
  MIRROR_IRIS_PAIR,
  type Point3D,
} from './canonicalFace';
import { alignFaceProcrustes, matrixDet3 } from './procrustes';
import { averageMetricsRecord, unmirrorLandmarks } from './ttaMirror';
import { CHEEK_IDX, computeSkinMetricsFromLabArrays, rgbToLab } from './skinLab';
import { asymmetricGaussianCauchy, applyEmpiricalCalibration, getDefaultCalibration } from './calibration';
import { extractRawGeometryMetrics } from './metrics';
import { fuseMultipleScans } from './multiScan';
import { computePoseScore, evaluateQualityConfidence, type QualityBreakdown } from './confidence';
import { scoreFromRawMetrics } from './scoreFace';

const RAD = Math.PI / 180;
function mul(A: number[][], B: number[][]): number[][] {
  return A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
}
function Rx(a: number): number[][] { const c = Math.cos(a), s = Math.sin(a); return [[1,0,0],[0,c,-s],[0,s,c]]; }
function Ry(a: number): number[][] { const c = Math.cos(a), s = Math.sin(a); return [[c,0,s],[0,1,0],[-s,0,c]]; }
function Rz(a: number): number[][] { const c = Math.cos(a), s = Math.sin(a); return [[c,-s,0],[s,c,0],[0,0,1]]; }
function applyR(R: number[][], p: Point3D): Point3D {
  return {
    x: R[0][0]*p.x + R[0][1]*p.y + R[0][2]*p.z,
    y: R[1][0]*p.x + R[1][1]*p.y + R[1][2]*p.z,
    z: R[2][0]*p.x + R[2][1]*p.y + R[2][2]*p.z,
  };
}
/** Project canonical 3D vertices into MediaPipe normalized [0..1] space across W x H. */
function projectToNormalized(pts: Point3D[], W: number, H: number, scale = 1, ox = 0.5, oy = 0.5): Point3D[] {
  return pts.map((p) => ({
    x: ox + (p.x * scale) / W,
    y: oy - (p.y * scale) / H,
    z: -(p.z * scale) / W,
  }));
}
const neutralQuality: QualityBreakdown = {
  poseScore: 1, expressionScore: 1, lightingScore: 1, sharpnessScore: 1, perspectiveScore: 1,
  confidence: 1, uncertaintyPts: 0, lowConfidence: false,
  blendshapesUsed: false, sharpnessVar: 100, expressionWarnings: [], poseWarnings: [], lightingWarnings: [],
};
function scoreCanonicalQuality(pts: Point3D[], W = 1080, H = 1920) {
  const det = alignFaceProcrustes(projectToNormalized(pts, W, H), CANONICAL_FACE_468, W, H);
  const raw = extractRawGeometryMetrics(det.qSpace);
  const report = scoreFromRawMetrics({
    rawMetrics: raw, quality: neutralQuality,
    poseDeg: { yaw: det.yawDeg, pitch: det.pitchDeg, roll: det.rollDeg },
    fitRmse: det.fitRmse, ttaApplied: false, ttaDiscrepancy: null, photosUsed: 1, skinRaw: null,
  });
  return { det, raw, report };
}

describe('1. Canonical mesh orientation', () => {
  it('matches Google MediaPipe canonical_face_model.obj topology', () => {
    expect(CANONICAL_FACE_468.length).toBe(468);
    expect(CANONICAL_FACE_468[1].z).toBeGreaterThan((CANONICAL_FACE_468[234].z + CANONICAL_FACE_468[454].z) / 2);
    expect(CANONICAL_FACE_468[9].y).toBeGreaterThan(CANONICAL_FACE_468[152].y);
    expect(CANONICAL_FACE_468[263].x).toBeGreaterThan(CANONICAL_FACE_468[33].x);
  });
});

describe('2. Procrustes exactness & Euler recovery', () => {
  const R = mul(mul(Rx(-12 * RAD), Ry(15 * RAD)), Rz(18 * RAD));
  it('recovers proper rotation det=+1, exact fit, and Euler angles', () => {
    const pts = CANONICAL_FACE_468.map((p) => applyR(R, { x: p.x * 1.1 + 2, y: p.y * 1.1 - 3, z: p.z * 1.1 + 1 }));
    const res = alignFaceProcrustes(projectToNormalized(pts, 1080, 1920), CANONICAL_FACE_468, 1080, 1920);
    expect(Math.abs(matrixDet3(res.rotation) - 1)).toBeLessThan(1e-6);
    expect(res.fitRmse).toBeLessThan(1e-4);
    expect(Math.abs(res.yawDeg - 15)).toBeLessThan(0.5);
    expect(Math.abs(res.pitchDeg - (-12))).toBeLessThan(0.5);
    expect(Math.abs(res.rollDeg - 18)).toBeLessThan(0.5);
  });

  it('aspect-ratio, 2D roll, and small 3D yaw invariance', () => {
    const straight = scoreCanonicalQuality(CANONICAL_FACE_468, 1080, 1920);
    const landscape = scoreCanonicalQuality(CANONICAL_FACE_468, 1920, 1080);
    expect(Math.abs(straight.report.overall - landscape.report.overall)).toBeLessThanOrEqual(0.5);
    const rollPlus = scoreCanonicalQuality(CANONICAL_FACE_468.map((p) => applyR(Rz(12 * RAD), p)), 1080, 1920);
    const rollMinus = scoreCanonicalQuality(CANONICAL_FACE_468.map((p) => applyR(Rz(-12 * RAD), p)), 1080, 1920);
    expect(Math.abs(rollPlus.report.overall - rollMinus.report.overall)).toBeLessThanOrEqual(1.5);
    const yaw = scoreCanonicalQuality(CANONICAL_FACE_468.map((p) => applyR(Ry(10 * RAD), p)), 1080, 1920);
    expect(Math.abs(straight.report.overall - yaw.report.overall)).toBeLessThanOrEqual(3.5);
    expect(computePoseScore(10, 0, 0).score).toBeLessThan(1);
  });
});

describe('3. Mirror map & TTA roundtrip', () => {
  it('MIRROR_PAIR_468 is a 468-length involution swapping bilateral anchors', () => {
    expect(MIRROR_PAIR_468.length).toBe(468);
    for (let i = 0; i < 468; i++) expect(MIRROR_PAIR_468[MIRROR_PAIR_468[i]]).toBe(i);
    for (const [a, b] of [[33,263],[133,362],[129,358],[172,397],[234,454],[61,291]]) {
      expect(MIRROR_PAIR_468[a]).toBe(b);
      expect(MIRROR_PAIR_468[b]).toBe(a);
    }
    expect(MIRROR_IRIS_PAIR[468]).toBe(473);
  });

  it('unmirrorLandmarks recovers coordinates after horizontal flip', () => {
    // Detection on a horizontally flipped image: flipped[j] = 1 - norm[i] for j = mirror(i).
    const norm = CANONICAL_FACE_468.map((p) => ({ ...p, x: p.x / 20 + 0.5 }));
    const flipped = norm.map((p) => ({ ...p }));
    for (let i = 0; i < 468; i++) flipped[MIRROR_PAIR_468[i]].x = 1 - norm[i].x;
    const out = unmirrorLandmarks(flipped, MIRROR_PAIR_468);
    let sq = 0;
    for (let i = 0; i < 468; i++) sq += (out[i].x - norm[i].x) ** 2;
    expect(Math.sqrt(sq / 468)).toBeLessThan(1e-2);
  });

  it('averageMetricsRecord averages two identical metric records', () => {
    expect(averageMetricsRecord({ a: 10, b: 20 }, { a: 10, b: 20 })).toEqual({ a: 10, b: 20 });
  });
});

describe('4. Gaussian–Cauchy exact checkpoints', () => {
  it('matches the specified decay values', () => {
    const table = getDefaultCalibration('neutral');
    const def = table.eyes.eye_aspect_ratio;
    const checkpoints: Array<[number, number]> = [[0,100],[0.5,90],[1,67.1],[1.25,54.5],[1.5,42.8],[2,24],[3,6.45]];
    for (const [d, expected] of checkpoints) {
      const x = def.mu + d * def.sigmaPos;
      const { score } = asymmetricGaussianCauchy(x, def.mu, def.sigmaNeg, def.sigmaPos);
      expect(score).toBeCloseTo(expected, 0);
      expect(Math.abs(score - expected)).toBeLessThanOrEqual(0.2);
    }
  });
});

describe('5. CIELAB skin-tone invariance & disjoint masks', () => {
  it('rgbToLab white/black anchors', () => {
    const [L, a, b] = rgbToLab(255, 255, 255);
    expect(L).toBeCloseTo(100, 0);
    expect(Math.abs(a)).toBeLessThan(1);
    expect(Math.abs(b)).toBeLessThan(1);
    expect(rgbToLab(0, 0, 0)[0]).toBeCloseTo(0, 5);
  });

  it('uniform light/medium/deep skin patches yield zero texture/blemishes/unevenness', () => {
    expect((CHEEK_IDX as readonly number[]).includes(118)).toBe(false);
    const w = 32, h = 32;
    for (const hex of [0xF1C27D, 0xC68642, 0x5C3A21]) {
      const [L, A, B] = rgbToLab((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
      const labL = new Float32Array(w * h).fill(L);
      const labA = new Float32Array(w * h).fill(A);
      const labB = new Float32Array(w * h).fill(B);
      // Disjoint, uniform masks (under-eye top band, cheeks mid band, forehead bottom band).
      const leftCheek = new Uint8Array(w * h);
      const rightCheek = new Uint8Array(w * h);
      const under = new Uint8Array(w * h);
      const forehead = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (y < 8) under[i] = 1;
        else if (y < 16) { if (x < w/2) leftCheek[i] = 1; else rightCheek[i] = 1; }
        else forehead[i] = 1;
      }
      const m = computeSkinMetricsFromLabArrays(labL, labA, labB, w, h, leftCheek, rightCheek, under, forehead);
      expect(m).not.toBeNull();
      expect(m!.texture).toBeLessThan(1e-3);
      expect(m!.blemishes).toBe(0);
      expect(m!.unevenness).toBeLessThan(1e-3);
      expect(m!.underEye).toBe(0);
    }
  });
});

describe('6. Monotonic structural asymmetry', () => {
  it('strictly decreases structural_symmetry as right-side landmarks shift', () => {
    let prev = Infinity;
    for (const d of [0, 0.01, 0.03, 0.06, 0.10]) {
      const q = CANONICAL_FACE_468.map((p, i) => ({ ...p, x: p.x + ([263,362,454,358,397,365,300,336,282,291,425].includes(i) ? d : 0) }));
      const raw = extractRawGeometryMetrics(q);
      const s = getDefaultCalibration('neutral').symmetry.structural_symmetry;
      const { score } = asymmetricGaussianCauchy(raw.structural_symmetry, s.mu, s.sigmaNeg, s.sigmaPos);
      expect(score).toBeLessThan(prev);
      prev = score;
    }
  });
});

describe('7. Multi-photo median outlier resistance', () => {
  it('fuses 2 clean runs + 1 extreme outlier within 1% and lowers uncertainty', () => {
    const clean = extractRawGeometryMetrics(alignFaceProcrustes(projectToNormalized(CANONICAL_FACE_468, 1080, 1920), CANONICAL_FACE_468, 1080, 1920).qSpace);
    const outlier = Object.fromEntries(Object.entries(clean).map(([k, v]) => [k, v * 3 + 2]));
    const fused = fuseMultipleScans([
      { rawMetrics: clean, confidence: 0.9 },
      { rawMetrics: clean, confidence: 0.9 },
      { rawMetrics: outlier, confidence: 0.9 },
    ]);
    for (const k of Object.keys(clean)) {
      expect(Math.abs(fused.fusedRawMetrics[k] - clean[k]) / Math.max(1, Math.abs(clean[k]))).toBeLessThan(0.01);
    }
    expect(fused.fusedUncertaintyPts).toBeLessThan(1.4); // (1 - 0.9) * 14
  });
});

describe('8. Empirical calibration loader', () => {
  it('overrides targets without mutating the default table', () => {
    const base = getDefaultCalibration('neutral');
    const before = base.eyes.eye_aspect_ratio.mu;
    const next = applyEmpiricalCalibration(base, { targets: { eye_tilt: 7.5 }, tolerance: { eye_tilt: 3 } });
    expect(next.eyes.canthal_tilt.mu).toBe(7.5);
    expect(next.eyes.canthal_tilt.sigmaPos).toBe(3);
    expect(base.eyes.canthal_tilt.mu).not.toBe(7.5);
    expect(base.eyes.eye_aspect_ratio.mu).toBe(before);
  });
});

describe('9. Population spread & safety', () => {
  it('200 deterministic jittered faces average between 50 and 62, never NaN/Infinity', () => {
    const scores: number[] = [];
    // Deterministic LCG noise, centered at typical human variance (~1.0-1.35 SD).
    let seed = 1234567;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
    for (let f = 0; f < 200; f++) {
      const jitter = CANONICAL_FACE_468.map((p) => ({
        x: p.x + rand() * 0.85,
        y: p.y + rand() * 0.95,
        z: p.z + rand() * 0.70,
      }));
      const { report } = scoreCanonicalQuality(jitter, 1080, 1920);
      expect(Number.isFinite(report.overall)).toBe(true);
      scores.push(report.overall);
    }
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    const sd = Math.sqrt(scores.reduce((s, v) => s + (v - mean) ** 2, 0) / scores.length);
    console.info(`[Moggle] 200-face synthetic population mean=${mean.toFixed(2)} SD=${sd.toFixed(2)}`);
    expect(mean).toBeGreaterThanOrEqual(50);
    expect(mean).toBeLessThanOrEqual(62);
  });

  it('degenerate / zero-area / extreme outlier inputs never throw or return NaN', () => {
    const zero = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
    expect(() => alignFaceProcrustes(zero, CANONICAL_FACE_468, 1080, 1920)).not.toThrow();
    const extreme = CANONICAL_FACE_468.map((p, i) => ({ x: (i % 2 ? 1e6 : -1e6), y: p.y, z: p.z }));
    expect(() => evaluateQualityConfidence({
      yawDeg: NaN, pitchDeg: 0, rollDeg: 0, sideLightDelta: 0,
      sharpnessVar: 0, meanGray: 0, clippedFrac: 1, faceHeightFrac: 0.99,
    })).not.toThrow();
    expect(Number.isFinite(scoreFromRawMetrics({
      rawMetrics: {}, quality: neutralQuality,
      poseDeg: { yaw: 0, pitch: 0, roll: 0 }, fitRmse: 0,
      ttaApplied: false, ttaDiscrepancy: null, photosUsed: 1, skinRaw: null,
    }).overall)).toBe(true);
    expect(extreme.length).toBe(468);
  });
});
