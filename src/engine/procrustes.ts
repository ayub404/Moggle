import type { Point3D } from './canonicalFace';

export type { Point3D };

export interface ProcrustesResult {
  aligned: Point3D[];
  qSpace: Point3D[];
  rotation: number[][]; // 3x3 proper rotation R mapping observed -> canonical (det = +1)
  scale: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  fitRmse: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function dist2D(a: Point3D, b: Point3D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function midpoint(a: Point3D, b: Point3D): Point3D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

function jacobiEigen4x4(mat: number[][]): { values: number[]; vectors: number[][] } {
  const A = mat.map((row) => row.slice());
  const V = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];

  for (let iter = 0; iter < 50; iter++) {
    let p = 0;
    let q = 1;
    let maxOff = Math.abs(A[0][1]);
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        const val = Math.abs(A[i][j]);
        if (val > maxOff) {
          maxOff = val;
          p = i;
          q = j;
        }
      }
    }
    if (maxOff < 1e-12) break;

    const diff = A[q][q] - A[p][p];
    const apq = A[p][q];
    let t: number;
    if (Math.abs(apq) < Math.abs(diff) * 1e-36) {
      t = apq / diff;
    } else {
      const phi = diff / (2 * apq);
      t = 1 / (Math.abs(phi) + Math.sqrt(phi * phi + 1));
      if (phi < 0) t = -t;
    }

    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;
    const tau = s / (1 + c);

    A[p][q] = 0;
    A[q][p] = 0;
    A[p][p] -= t * apq;
    A[q][q] += t * apq;

    for (let r = 0; r < 4; r++) {
      if (r !== p && r !== q) {
        const arp = A[r][p];
        const arq = A[r][q];
        const newP = arp - s * (arq + tau * arp);
        const newQ = arq + s * (arp - tau * arq);
        A[r][p] = newP;
        A[p][r] = newP;
        A[r][q] = newQ;
        A[q][r] = newQ;
      }
    }
    for (let r = 0; r < 4; r++) {
      const vrp = V[r][p];
      const vrq = V[r][q];
      V[r][p] = vrp - s * (vrq + tau * vrp);
      V[r][q] = vrq + s * (vrp - tau * vrq);
    }
  }

  return { values: [A[0][0], A[1][1], A[2][2], A[3][3]], vectors: V };
}

function quatToMatrix(w: number, x: number, y: number, z: number): number[][] {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
  ];
}

export function matrixDet3(m: number[][]): number {
  return (
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
  );
}

/**
 * Extracts yaw/pitch/roll from R_head = Rx(pitch) * Ry(yaw) * Rz(roll) in degrees.
 * Given column-major 4x4 transformation matrix (from MediaPipe) or 3x3 R_head.
 */
export function extractEulerFromHeadRotation(rh: number[][]): {
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
} {
  const RAD2DEG = 180 / Math.PI;
  const sinYaw = clamp(rh[0][2], -1, 1);
  const yawRad = Math.asin(sinYaw);
  const cosYaw = Math.cos(yawRad);

  let pitchRad: number;
  let rollRad: number;
  if (Math.abs(cosYaw) > 1e-5) {
    pitchRad = Math.atan2(-rh[1][2], rh[2][2]);
    rollRad = Math.atan2(-rh[0][1], rh[0][0]);
  } else {
    pitchRad = Math.atan2(rh[2][1], rh[1][1]);
    rollRad = 0;
  }

  return {
    yawDeg: yawRad * RAD2DEG,
    pitchDeg: pitchRad * RAD2DEG,
    rollDeg: rollRad * RAD2DEG,
  };
}

/**
 * Aligns MediaPipe normalized landmarks onto the 468-vertex canonical face model
 * using Horn's closed-form quaternion Procrustes algorithm.
 * Isotropic conversion: [x * W, -y * H, -z * W] (+x right, +y up, +z forward).
 */
export function alignFaceProcrustes(
  rawLandmarks: Point3D[],
  canonical468: Point3D[],
  imgWidth: number,
  imgHeight: number,
  transformationMatrix4x4?: number[] | Float32Array
): ProcrustesResult {
  if (rawLandmarks.length < 468) {
    throw new Error(`Expected at least 468 landmarks, received ${rawLandmarks.length}`);
  }
  const n = 468;
  const W = Math.max(imgWidth, 1);
  const H = Math.max(imgHeight, 1);

  const pts: Point3D[] = rawLandmarks.map((l) => ({
    x: l.x * W,
    y: -l.y * H,
    z: -l.z * W,
  }));

  let mx = 0, my = 0, mz = 0;
  let qx = 0, qy = 0, qz = 0;
  for (let i = 0; i < n; i++) {
    mx += pts[i].x; my += pts[i].y; mz += pts[i].z;
    qx += canonical468[i].x; qy += canonical468[i].y; qz += canonical468[i].z;
  }
  mx /= n; my /= n; mz /= n;
  qx /= n; qy /= n; qz /= n;

  let Sxx = 0, Sxy = 0, Sxz = 0;
  let Syx = 0, Syy = 0, Syz = 0;
  let Szx = 0, Szy = 0, Szz = 0;
  let normPSq = 0;

  for (let i = 0; i < n; i++) {
    const px = pts[i].x - mx;
    const py = pts[i].y - my;
    const pz = pts[i].z - mz;
    const cx = canonical468[i].x - qx;
    const cy = canonical468[i].y - qy;
    const cz = canonical468[i].z - qz;

    normPSq += px * px + py * py + pz * pz;
    Sxx += px * cx; Sxy += px * cy; Sxz += px * cz;
    Syx += py * cx; Syy += py * cy; Syz += py * cz;
    Szx += pz * cx; Szy += pz * cy; Szz += pz * cz;
  }

  const N = [
    [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx],
    [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
    [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy],
    [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz],
  ];

  const { values, vectors } = jacobiEigen4x4(N);
  let bestIdx = 0;
  for (let i = 1; i < 4; i++) {
    if (values[i] > values[bestIdx]) bestIdx = i;
  }

  let w = vectors[0][bestIdx];
  let x = vectors[1][bestIdx];
  let y = vectors[2][bestIdx];
  let z = vectors[3][bestIdx];
  const qLen = Math.hypot(w, x, y, z) || 1;
  w /= qLen; x /= qLen; y /= qLen; z /= qLen;

  const R = quatToMatrix(w, x, y, z);
  const scale = normPSq > 1e-12 ? Math.max(values[bestIdx], 1e-12) / normPSq : 1;

  // R maps observed -> canonical; R_head = R^T maps canonical -> observed
  let rHead: number[][] = [
    [R[0][0], R[1][0], R[2][0]],
    [R[0][1], R[1][1], R[2][1]],
    [R[0][2], R[1][2], R[2][2]],
  ];

  // Prefer MediaPipe's 4x4 column-major facialTransformationMatrix when valid & orthonormal
  if (transformationMatrix4x4 && transformationMatrix4x4.length === 16) {
    const m = transformationMatrix4x4;
    const cand = [
      [m[0], m[4], m[8]],
      [m[1], m[5], m[9]],
      [m[2], m[6], m[10]],
    ];
    const detCand = matrixDet3(cand);
    if (Number.isFinite(detCand) && Math.abs(detCand - 1) < 0.05) {
      rHead = cand;
    }
  }
  const { yawDeg, pitchDeg, rollDeg } = extractEulerFromHeadRotation(rHead);

  const aligned: Point3D[] = pts.map((p) => {
    const dx = p.x - mx;
    const dy = p.y - my;
    const dz = p.z - mz;
    return {
      x: scale * (R[0][0] * dx + R[0][1] * dy + R[0][2] * dz),
      y: scale * (R[1][0] * dx + R[1][1] * dy + R[1][2] * dz),
      z: scale * (R[2][0] * dx + R[2][1] * dy + R[2][2] * dz),
    };
  });

  let sqErr = 0;
  let canonNormSq = 0;
  for (let i = 0; i < n; i++) {
    const cx = canonical468[i].x - qx;
    const cy = canonical468[i].y - qy;
    const cz = canonical468[i].z - qz;
    canonNormSq += cx * cx + cy * cy + cz * cz;
    const ex = aligned[i].x - cx;
    const ey = aligned[i].y - cy;
    const ez = aligned[i].z - cz;
    sqErr += ex * ex + ey * ey + ez * ez;
  }
  const fitRmse = canonNormSq > 1e-12 ? Math.sqrt(sqErr / canonNormSq) : 0;

  // Re-center at iris midpoint and scale to IPD == 1.0 units
  const hasIris = aligned.length >= 474;
  const leftEye = hasIris ? aligned[468] : midpoint(aligned[33], aligned[133]);
  const rightEye = hasIris ? aligned[473] : midpoint(aligned[362], aligned[263]);
  const origin = midpoint(leftEye, rightEye);
  const ipdRaw = dist2D(leftEye, rightEye);
  const fallbackIpd = 0.68 * dist2D(aligned[33], aligned[263]);
  const ipd = ipdRaw > 1e-6 ? ipdRaw : Math.max(fallbackIpd, 1e-6);

  const qSpace: Point3D[] = aligned.map((p) => ({
    x: (p.x - origin.x) / ipd,
    y: (p.y - origin.y) / ipd,
    z: (p.z - origin.z) / ipd,
  }));

  return { aligned, qSpace, rotation: R, scale, yawDeg, pitchDeg, rollDeg, fitRmse };
}
