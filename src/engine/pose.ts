import { IDX } from './landmarks';
import { angleToHorizontalDeg } from './geometry';
import type { Landmarks, Matrix4, Point3, Pose } from './types';

const MAX_FRONTAL_DEG = 15;

function req(lm: Landmarks, i: number): Point3 | null {
  return lm && i >= 0 && i < lm.length ? lm[i] : null;
}

/**
 * Euler angles (degrees) from the top-left 3x3 rotation matrix R of a 4x4
 * facialTransformationMatrix, assuming Z-Y-X order.
 * pitch = atan2(-R[2][0], sqrt(R[2][1]^2 + R[2][2]^2))
 * yaw   = atan2(R[1][0], R[0][0])
 * roll  = atan2(R[2][1], R[2][2])
 */
export function computeYawPitchRoll(matrix: Matrix4): { yawDeg: number; pitchDeg: number; rollDeg: number } | null {
  if (!matrix || matrix.length < 16) return null;
  const r = matrix;
  const r00 = r[0], r01 = r[1], r02 = r[2];
  const r10 = r[4], r11 = r[5], r12 = r[6];
  const r20 = r[8], r21 = r[9], r22 = r[10];
  void r01; void r02; void r11; void r12;
  const pitch = Math.atan2(-r20, Math.sqrt(r21 * r21 + r22 * r22));
  const yaw = Math.atan2(r10, r00);
  const roll = Math.atan2(r21, r22);
  const toDeg = 180 / Math.PI;
  return { yawDeg: yaw * toDeg, pitchDeg: pitch * toDeg, rollDeg: roll * toDeg };
}

/** Eye-line roll in degrees: atan2(y_263 - y_33, x_263 - x_33). */
export function eyeLineRollDeg(lm: Landmarks): number | null {
  const l = req(lm, IDX.LEFT_EYE_OUTER);
  const r = req(lm, IDX.RIGHT_EYE_OUTER);
  if (!l || !r) return null;
  return (Math.atan2(r.y - l.y, r.x - l.x) * 180) / Math.PI;
}

/** Rotate all landmarks by -rollDeg around the face center so the eye line is horizontal. */
export function normalizeRoll(lm: Landmarks, rollDeg: number): Landmarks {
  const l = req(lm, IDX.LEFT_EYE_OUTER);
  const r = req(lm, IDX.RIGHT_EYE_OUTER);
  const cx = l && r ? (l.x + r.x) / 2 : 0.5;
  const cy = l && r ? (l.y + r.y) / 2 : 0.5;
  const rad = (-rollDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return lm.map((p) => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos, z: p.z };
  });
}

/**
 * Estimate head pose. Prefers MediaPipe's 4x4 transformation matrix;
 * falls back to a 2D landmark estimate if no matrix is available.
 */
export function estimatePose(lm: Landmarks, matrix?: Matrix4 | null): Pose | null {
  const eyeRoll = eyeLineRollDeg(lm);
  let angles: { yawDeg: number; pitchDeg: number; rollDeg: number } | null = null;
  let fromMatrix = false;

  const fromMatrixAngles = matrix ? computeYawPitchRoll(matrix) : null;
  if (fromMatrixAngles) {
    angles = fromMatrixAngles;
    fromMatrix = true;
  } else {
    const noseTip = req(lm, IDX.NOSE_TIP);
    const forehead = req(lm, IDX.FOREHEAD_TOP);
    const chin = req(lm, IDX.CHIN);
    const lEye = req(lm, IDX.LEFT_EYE_OUTER);
    const rEye = req(lm, IDX.RIGHT_EYE_OUTER);
    if (!noseTip || !forehead || !chin || !lEye || !rEye) return null;
    const eyeMid = { x: (lEye.x + rEye.x) / 2, y: (lEye.y + rEye.y) / 2, z: 0 };
    angles = {
      yawDeg: angleToHorizontalDeg(noseTip, eyeMid),
      pitchDeg: angleToHorizontalDeg(chin, forehead),
      rollDeg: eyeRoll ?? 0,
    };
  }

  let quality: Pose['quality'] = 'good';
  if (Math.abs(angles.yawDeg) > MAX_FRONTAL_DEG) quality = 'turned';
  else if (Math.abs(angles.pitchDeg) > MAX_FRONTAL_DEG) quality = 'tilted';

  return { ...angles, quality, fromMatrix };
}
