/**
 * Stage 1: Isotropic 3D conversion + anatomical sanity + canonical head basis.
 * Output Q space is pose-invariant and expressed in IPD units:
 *   +x = viewer-right, +y = UP, +z = forward toward camera, IPD == 1.0.
 */
import { FACE_OVAL, IDX } from './landmarks';
import type { Landmarks, Matrix4, Point3, Pose } from './types';

export interface CanonicalFrame {
  /** Normalized 478 landmarks in IPD units (pose-invariant). */
  Q: Landmarks;
  origin: Point3;
  ipd: number;
  basis: { u_x: Point3; u_y: Point3; u_z: Point3 };
  pose: Pose;
  usedIris: boolean;
  warnings: string[];
}

const sub = (a: Point3, b: Point3): Point3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: Point3, b: Point3): Point3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a: Point3, s: number): Point3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const dot = (a: Point3, b: Point3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Point3, b: Point3): Point3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const len = (a: Point3): number => Math.sqrt(dot(a, a));
const normalize = (a: Point3): Point3 => {
  const l = len(a);
  return l < 1e-9 ? { x: 1, y: 0, z: 0 } : scale(a, 1 / l);
};
const mid = (a: Point3, b: Point3): Point3 => scale(add(a, b), 0.5);
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** P_i = { x: lm.x*W, y: lm.y*H, z: lm.z*W } — isotropic pixel units. */
export function toIsotropicPoints(lm: Landmarks, imgWidth: number, imgHeight: number): Landmarks {
  return lm.map((p) => ({ x: p.x * imgWidth, y: p.y * imgHeight, z: p.z * imgWidth }));
}

/** Anatomical sanity checks against verified MediaPipe FaceLandmarker indices. */
export function validateAnatomy(P: Landmarks): { ok: boolean; warnings: string[] } {
  const warnings: string[] = [];
  const req = (i: number): Point3 | null => (P && i >= 0 && i < P.length ? P[i] : null);
  const p33 = req(IDX.LEFT_EYE_OUTER);
  const p133 = req(IDX.LEFT_EYE_INNER);
  const p159 = req(IDX.LEFT_EYE_UPPER);
  const p145 = req(IDX.LEFT_EYE_LOWER);
  const p468 = req(IDX.LEFT_IRIS_CENTER);
  const p263 = req(IDX.RIGHT_EYE_OUTER);
  const p362 = req(IDX.RIGHT_EYE_INNER);
  const p386 = req(IDX.RIGHT_EYE_UPPER);
  const p374 = req(IDX.RIGHT_EYE_LOWER);
  const p473 = req(IDX.RIGHT_IRIS_CENTER);
  const p9 = req(IDX.GLABELLA);
  const p152 = req(IDX.CHIN);
  if (!p33 || !p133 || !p159 || !p145 || !p468 || !p263 || !p362 || !p386 || !p374 || !p473 || !p9 || !p152) {
    return { ok: false, warnings: ['Missing required facial landmarks'] };
  }
  if (!(p263.x > p33.x)) warnings.push('Eye corners not in expected viewer-left/viewer-right order');
  if (!(p152.y > p9.y)) warnings.push('Chin is not below glabella');
  if (!(p145.y > p159.y)) warnings.push('Viewer-left lower lid is not below upper lid');
  if (!(p374.y > p386.y)) warnings.push('Viewer-right lower lid is not below upper lid');
  const between = (v: number, a: number, b: number) => v > Math.min(a, b) && v < Math.max(a, b);
  if (!between(p468.x, p33.x, p133.x)) warnings.push('Viewer-left iris center outside eye corners');
  if (!between(p473.x, p362.x, p263.x)) warnings.push('Viewer-right iris center outside eye corners');
  // Gonion jaw-corner proxies must lie on the canonical FACE_OVAL inflection.
  if (FACE_OVAL.indexOf(IDX.GONION_LEFT) < 0 || FACE_OVAL.indexOf(IDX.GONION_RIGHT) < 0) {
    warnings.push('Gonion proxies missing from FACE_OVAL');
  }
  return { ok: warnings.length === 0, warnings };
}

/**
 * Extract yaw/pitch/roll from a 4x4 rigid facialTransformationMatrix
 * (column-major: R[r][c] = data[c*4 + r]), or from the canonical basis.
 */
export function extractPoseAngles(
  basis: { u_x: Point3; u_y: Point3; u_z: Point3 },
  matrix?: Matrix4 | null,
  matrixAvailable = false,
): Pose {
  const rad2deg = 180 / Math.PI;
  if (matrix && matrixAvailable && matrix.length >= 16) {
    // Column-major rotation matrix extraction (Z-Y-X Euler).
    const R = (r: number, c: number) => matrix[c * 4 + r];
    const pitch = Math.atan2(-R(2, 0), Math.hypot(R(2, 1), R(2, 2)));
    const yaw = Math.atan2(R(1, 0), R(0, 0));
    const roll = Math.atan2(R(2, 1), R(2, 2));
    const d = { yawDeg: yaw * rad2deg, pitchDeg: clamp(pitch * rad2deg, -90, 90), rollDeg: roll * rad2deg };
    return { ...d, quality: poseQuality(d), fromMatrix: true };
  }
  // Basis-derived fallback (raw isotropic space before y-flip).
  const rollDeg = Math.atan2(basis.u_x.y, basis.u_x.x) * rad2deg;
  const yawDeg = Math.asin(clamp(basis.u_x.z, -1, 1)) * rad2deg;
  const pitchDeg = clamp(Math.atan2(-basis.u_y.z, basis.u_z.z) * rad2deg, -90, 90);
  const d = { yawDeg, pitchDeg, rollDeg };
  return { ...d, quality: poseQuality(d), fromMatrix: false };
}

function poseQuality(d: { yawDeg: number; pitchDeg: number; rollDeg: number }): Pose['quality'] {
  if (Math.abs(d.yawDeg) > 15 || Math.abs(d.pitchDeg) > 15) return 'turned';
  if (Math.abs(d.rollDeg) > 10) return 'tilted';
  return 'good';
}

/** Build the orthonormal canonical head basis and transform all landmarks to Q space. */
export function normalizePose(
  lm: Landmarks,
  imgWidth: number,
  imgHeight: number,
  matrix?: Matrix4 | null,
  matrixAvailable = false,
): CanonicalFrame {
  const P = toIsotropicPoints(lm, imgWidth, imgHeight);
  const check = validateAnatomy(P);
  const at = (i: number): Point3 => P[i] ?? { x: 0, y: 0, z: 0 };

  // Horizontal axis from OUTER eye corners (gaze-invariant).
  const u_x = normalize(sub(at(IDX.RIGHT_EYE_OUTER), at(IDX.LEFT_EYE_OUTER)));
  // Vertical axis: chin -> glabella (points UP toward forehead in image coords).
  const v_y = sub(at(IDX.GLABELLA), at(IDX.CHIN));
  const v_y_orth = sub(v_y, scale(u_x, dot(v_y, u_x)));
  const u_y = normalize(v_y_orth);
  // Depth axis: cross(u_x, u_y), oriented OUT of the face toward the camera.
  let u_z = cross(u_x, u_y);
  const noseOffset = sub(at(IDX.NOSE_TIP), mid(at(IDX.CHEEK_LEFT), at(IDX.CHEEK_RIGHT)));
  if (dot(noseOffset, u_z) < 0) u_z = scale(u_z, -1);

  // Origin & scale: iris midpoint + IPD, with eye-corner midpoint fallback.
  const hasIris = P.length >= 478 && check.ok;
  const irisL = hasIris ? at(IDX.LEFT_IRIS_CENTER) : mid(at(IDX.LEFT_EYE_OUTER), at(IDX.LEFT_EYE_INNER));
  const irisR = hasIris ? at(IDX.RIGHT_IRIS_CENTER) : mid(at(IDX.RIGHT_EYE_INNER), at(IDX.RIGHT_EYE_OUTER));
  const O = mid(irisR, irisL);
  const ipd = Math.max(1e-6, hasIris ? len(sub(irisR, irisL)) : 0.68 * len(sub(at(IDX.RIGHT_EYE_OUTER), at(IDX.LEFT_EYE_OUTER))));

  const Q: Landmarks = P.map((p) => {
    const d = sub(p, O);
    return { x: dot(d, u_x) / ipd, y: dot(d, u_y) / ipd, z: dot(d, u_z) / ipd };
  });

  return {
    Q,
    origin: O,
    ipd,
    basis: { u_x, u_y, u_z },
    pose: extractPoseAngles({ u_x, u_y, u_z }, matrix, matrixAvailable),
    usedIris: hasIris,
    warnings: check.warnings,
  };
}

/** 3D distance in IPD units between two canonical landmarks. */
export function qDist(Q: Landmarks, ia: number, ib: number): number | null {
  const a = Q[ia];
  const b = Q[ib];
  if (!a || !b) return null;
  return len(sub(a, b));
}
