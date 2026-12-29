import type { Point3 } from './types';

/** Euclidean distance in 2D (image x/y plane). */
export function dist2(a: Point3, b: Point3): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Euclidean distance in 3D. */
export function dist3(a: Point3, b: Point3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** Angle (in degrees, 0..180) at vertex between a and b. */
export function angleAtDeg(a: Point3, vertex: Point3, b: Point3): number {
  const ax = a.x - vertex.x;
  const ay = a.y - vertex.y;
  const bx = b.x - vertex.x;
  const by = b.y - vertex.y;
  const dot = ax * bx + ay * by;
  const cross = ax * by - ay * bx;
  const ang = Math.atan2(Math.abs(cross), dot);
  return (ang * 180) / Math.PI;
}

/** Signed angle in degrees (-180..180) from vector (a) to vector (b), using image y-down. */
export function signedAngleDeg(a: Point3, b: Point3, origin: Point3): number {
  const ax = a.x - origin.x;
  const ay = a.y - origin.y;
  const bx = b.x - origin.x;
  const by = b.y - origin.y;
  const dot = ax * bx + ay * by;
  const cross = ax * by - ay * bx;
  return (Math.atan2(cross, dot) * 180) / Math.PI;
}

/** Signed angle of vector (b) relative to the horizontal (image x-axis), in degrees. -90..90. */
export function angleToHorizontalDeg(b: Point3, origin: Point3): number {
  const dx = b.x - origin.x;
  const dy = b.y - origin.y;
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

/** Signed angle of vector (b) relative to the vertical (image y-axis), in degrees. -90..90. */
export function angleToVerticalDeg(b: Point3, origin: Point3): number {
  const dx = b.x - origin.x;
  const dy = b.y - origin.y;
  return (Math.atan2(dx, dy) * 180) / Math.PI;
}

/** a/b; null when |b| < epsilon. */
export function safeRatio(a: number, b: number, epsilon = 1e-9): number | null {
  if (Math.abs(b) < epsilon) return null;
  return a / b;
}

/** Midpoint of two 2D points. */
export function midpoint2(a: Point3, b: Point3): Point3 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

/** Linear interpolation between a and b with t in [0,1]. */
export function lerp2(a: Point3, b: Point3, t: number): Point3 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

/** Polygon centroid (average of vertices) in 2D. */
export function polygonCentroid(points: Point3[]): Point3 | null {
  if (points.length === 0) return null;
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / points.length, y: sy / points.length, z: 0 };
}

/** Signed distance from point p to the line through a and b (2D, image coords). */
export function pointToLineDistance(p: Point3, a: Point3, b: Point3): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  if (len2 < 1e-12) return dist2(p, a);
  const t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
  const cx = a.x + abx * t;
  const cy = a.y + aby * t;
  return dist2(p, { x: cx, y: cy, z: 0 });
}
