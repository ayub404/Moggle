Execute the complete end-to-end upgrade of Moggle (`com.moggle.app`) in a single cohesive run: redesign the UI into the "Midnight Navy & Electric Iris" dark-luxe visual system (Phase 1), enable MediaPipe blendshapes & transformation matrix output with the real offline 468-vertex canonical face model and Horn's unit-quaternion 3D Procrustes aligner (Phase 2), add horizontal-flip Mirror Test-Time Augmentation and skin-tone-neutral CIELAB skin analysis (Phase 3), add the soft multiplicative confidence gate, calibration table with presets & empirical JSON loader, geometry metrics, and multi-photo median fusion (Phase 4), and finally wire `scoreFace.ts`, minimal UI controls in `CaptureScreen.tsx` & `ResultsView.tsx`, pass the full strict Vitest suite `src/engine/scoringV2.test.ts`, build the web bundle, and sync Capacitor Android (Phase 5). Complete every phase in strict order without skipping any file or line of code.

### GLOBAL STRICT DO-NOT-TOUCH RULES (APPLY TO ALL PHASES)
- Zero Python, zero OpenCV, zero new npm packages.
- Do NOT rewrite or break camera capture, front/back camera flip, `imageLoader`, `AuthScreen` logic, `OnboardingScreen` logic, `Routine`, `Progress`, `Profile`, `src/services/backend.ts`, or `.github/workflows/build-apk.yml`.
- In `src/vision/faceLandmarker.ts`, ONLY add `outputFaceBlendshapes: true` and `outputFacialTransformationMatrixes: true` — keep existing `baseOptions`, `modelAssetPath`, WASM paths, and `runningMode` fallback logic completely untouched.
- Never invent/hallucinate the 468 vertices of `canonical_face_model.obj` — fetch the real file once from Google's MediaPipe repo and save locally as JSON. If the shell has no network access to fetch it, STOP and report that clearly rather than faking coordinates.
- Keep the single-canvas landmark drawing aligned strictly to `primaryDetection.landmarks` from the original un-mirrored pass.
- Do NOT revert scores to flat `100`s, `40–95` floor compression, or hard photo rejection.
- Do NOT run `git push`.

## PHASE 1 — Midnight Navy & Electric Iris UI Redesign
Update ONLY visual styling, Tailwind classes, CSS variables, `<title>` / `theme-color`, and bottom-nav framing across all screens.

### 1A. `index.html`
- Change `<title>` from `FaceMetric` to **`Moggle`**.
- Add `<meta name="theme-color" content="#070B14" />`.

### 1B. `src/index.css` & `tailwind.config.js`
Replace any flat light/white theme tokens with these exact CSS variables and rules:

File: `src/index.css`
```css
:root {
  --bg-canvas: #070b14;
  --bg-surface-1: #10172a;
  --bg-surface-2: #162038;
  --bg-disclaimer: #0d1426;
  --border-subtle: rgba(148, 163, 184, 0.12);
  --border-nested: rgba(148, 163, 184, 0.10);
  --border-hero: rgba(167, 139, 250, 0.34);
  --text-primary: #f8fafc;
  --text-body: #cbd5e1;
  --text-muted: #8b9bb4;
  --brand-iris: #a78bfa;
  --brand-violet: #7c3aed;
  --brand-lavender: #c4b5fd;
  --accent-cyan: #38bdf8;
  --status-good: #34d399;
  --status-good-bg: rgba(16, 185, 129, 0.14);
  --status-warn: #fbbf24;
  --status-warn-bg: rgba(245, 158, 11, 0.14);
  --status-alert: #fb7185;
  --status-alert-bg: rgba(244, 63, 94, 0.14);
}

html,
body,
#root {
  background-color: var(--bg-canvas);
  color: var(--text-primary);
  min-height: 100%;
}

.moggle-atmosphere {
  background-color: var(--bg-canvas);
  background-image:
    radial-gradient(ellipse 85% 42% at 50% -12%, rgba(124, 58, 237, 0.24), rgba(30, 58, 138, 0.14) 48%, transparent 78%),
    radial-gradient(circle at 92% 86%, rgba(56, 189, 248, 0.08), transparent 45%);
  background-attachment: fixed;
}

.moggle-card {
  background: var(--bg-surface-1);
  border: 1px solid var(--border-subtle);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 12px 32px -16px rgba(0, 0, 0, 0.55);
}

.moggle-card-nested {
  background: var(--bg-surface-2);
  border: 1px solid var(--border-nested);
}

.moggle-hero {
  background: linear-gradient(135deg, #1e1b4b 0%, #2e2a7a 50%, #5b21b6 100%);
  border: 1px solid var(--border-hero);
  box-shadow: 0 20px 48px -14px rgba(109, 40, 217, 0.40), inset 0 1px 0 rgba(255, 255, 255, 0.14);
}

.moggle-glass-bar {
  background: rgba(7, 11, 20, 0.80);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid var(--border-subtle);
}

.moggle-btn-primary {
  background: #ffffff;
  color: #0b1120;
  font-weight: 600;
  border-radius: 9999px;
  box-shadow: 0 6px 20px rgba(255, 255, 255, 0.16);
}
.moggle-btn-primary:hover {
  background: #eef2ff;
}

.moggle-btn-secondary {
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f1f5f9;
  border-radius: 9999px;
}

.moggle-score-gradient {
  background: linear-gradient(90deg, #c4b5fd 0%, #38bdf8 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
```

### 1C. Apply Across Every Screen
Audit `AuthScreen`, `OnboardingScreen`, `Home`, `CaptureScreen`, `ResultsView`, `Progress`, `Routine`, `Profile`, `ShareCard`, and `docs/*.html` for ANY leftover `bg-white`, `bg-gray-50`, `bg-slate-50`, `text-slate-900`, or light-mode inputs/modals:
- Main app wrapper uses `.moggle-atmosphere`, safe-area padding (`pt-[env(safe-area-inset-top)] pb-24`).
- Header uses `.moggle-glass-bar`, crisp `#F8FAFC` `Moggle` title, and user initials badge `bg-[#7C3AED]/20 border border-[#A78BFA]/35 text-[#EDE9FE]`.
- Hero cards (`Scan Face` on Home, `Overall Score` on ResultsView) use `.moggle-hero` with `.moggle-btn-primary` (crisp white pill CTA, `#0B1120` text).
- Eyebrow labels (`100% ON-DEVICE`, `START YOUR SCAN`) use `#C4B5FD`, `uppercase tracking-widest text-[11px] font-semibold`.
- `Latest Score` & `Daily Streak` cards use `.moggle-card`, `tabular-nums`, `.moggle-score-gradient` for Latest Score and `#34D399` for Daily Streak, plus a clean mini progress bar (`linear-gradient(90deg, #7C3AED 0%, #38BDF8 100%)` and `#34D399`).
- Habit rows use `.moggle-card-nested` with hover border `rgba(167,139,250,0.30)`; unchecked border `#475569`; checked fill `#7C3AED` with white check and `#64748B` line-through text; `See all` link in `#A78BFA`.
- Disclaimer boxes use `#0D1426` with `border: 1px solid rgba(148,163,184,0.08)` and `#8B9BB4` text.
- Bottom Navigation Bar: centered in `max-w-[460px]` as a floating glass dock (`bottom-3 mx-auto rounded-2xl .moggle-glass-bar` on desktop/tablet, compact full-width with `pb-[env(safe-area-inset-bottom)]` on narrow phones). Active tab: `#A78BFA` with `bg-[#7C3AED]/20` rounded pill; inactive tabs: `#8B9BB4`.
- All scores, metrics, timers, and streaks use `tabular-nums`.

## PHASE 2 — Blendshapes, Canonical 468 Face Mesh & 3D Procrustes Alignment
Enable Face Landmarker blendshapes & transformation matrix output, bundle Google MediaPipe's real 468-vertex canonical face model offline, and create the pure TypeScript Horn's unit-quaternion 3D Procrustes aligner (`det(R) === +1`).

### 2A. Update `src/vision/faceLandmarker.ts`
Only update the `FaceLandmarker.createFromOptions` config inside `src/vision/faceLandmarker.ts` to include:

File: `src/vision/faceLandmarker.ts` (options snippet)
```ts
outputFaceBlendshapes: true,
outputFacialTransformationMatrixes: true,
```
Do NOT change `baseOptions`, `modelAssetPath`, WASM paths, or `runningMode` fallback logic. Export the detected blendshape categories array and transformation matrix alongside `faceLandmarks` from the existing detection return object (with optional typing so callers stay backward-compatible).

### 2B. Fetch `src/engine/canonicalFace.data.json` & Ensure `resolveJsonModule`
Ensure `"resolveJsonModule": true` is enabled in `tsconfig.json`. Then run once in terminal to fetch the exact 468 vertices offline:

Terminal command (run once)
```bash
node -e "
fetch('https://raw.githubusercontent.com/google-ai-edge/mediapipe/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj')
  .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
  .then(t => {
    const verts = t.split('\n').filter(l => l.startsWith('v ')).map(l => l.trim().split(/\s+/).slice(1, 4).map(Number));
    if (verts.length !== 468) throw new Error('Expected 468 verts, got ' + verts.length);
    require('fs').writeFileSync('src/engine/canonicalFace.data.json', JSON.stringify(verts));
    console.log('Saved', verts.length, 'canonical vertices');
  });
"
```

### 2C. Create `src/engine/canonicalFace.ts`
File: `src/engine/canonicalFace.ts`
```ts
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
```

### 2D. Create `src/engine/procrustes.ts`
File: `src/engine/procrustes.ts`
```ts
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
```

## PHASE 3 — Mirror Check (TTA) & CIELAB Skin Analysis
Add horizontal-flip Mirror Test-Time Augmentation (`src/engine/ttaMirror.ts`) and skin-tone-neutral CIELAB skin analysis (`src/engine/skinLab.ts`) in pure, dependency-free TypeScript.

### 3A. Create `src/engine/ttaMirror.ts`
File: `src/engine/ttaMirror.ts`
```ts
import type { Point3D } from './canonicalFace';
import type { ProcrustesResult } from './procrustes';

export function createMirroredCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const flipped = document.createElement('canvas');
  flipped.width = source.width;
  flipped.height = source.height;
  const ctx = flipped.getContext('2d');
  if (!ctx) throw new Error('Could not create 2D context for mirror TTA');
  ctx.translate(flipped.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(source, 0, 0);
  return flipped;
}

/**
 * Un-mirrors landmarks detected on a horizontally flipped image and swaps
 * left/right indices back into the original photo's anatomical order.
 */
export function unmirrorLandmarks(
  flippedLandmarks: Point3D[],
  mirrorPair468: number[]
): Point3D[] {
  const out: Point3D[] = new Array(flippedLandmarks.length);
  for (let i = 0; i < 468; i++) {
    const src = flippedLandmarks[mirrorPair468[i]];
    out[i] = { x: 1.0 - src.x, y: src.y, z: src.z };
  }
  if (flippedLandmarks.length >= 474) {
    out[468] = {
      x: 1.0 - flippedLandmarks[473].x,
      y: flippedLandmarks[473].y,
      z: flippedLandmarks[473].z,
    };
    out[473] = {
      x: 1.0 - flippedLandmarks[468].x,
      y: flippedLandmarks[468].y,
      z: flippedLandmarks[468].z,
    };
  }
  if (flippedLandmarks.length >= 478) {
    for (let i = 469; i <= 472; i++) {
      const twin = flippedLandmarks[i + 5];
      out[i] = { x: 1.0 - twin.x, y: twin.y, z: twin.z };
    }
    for (let i = 474; i <= 477; i++) {
      const twin = flippedLandmarks[i - 5];
      out[i] = { x: 1.0 - twin.x, y: twin.y, z: twin.z };
    }
  }
  return out;
}

export function averageMetricsRecord(
  a: Record<string, number>,
  b: Record<string, number>
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const key of Object.keys(a)) {
    out[key] = Number.isFinite(b[key]) ? (a[key] + b[key]) / 2 : a[key];
  }
  return out;
}

export function computeTtaDiscrepancy(
  orig: ProcrustesResult,
  unmirrored: ProcrustesResult
): number {
  let sumSq = 0;
  for (let i = 0; i < 468; i++) {
    const a = orig.qSpace[i];
    const b = unmirrored.qSpace[i];
    sumSq += (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  }
  return Math.sqrt(sumSq / 468);
}
```

### 3B. Create `src/engine/skinLab.ts`
File: `src/engine/skinLab.ts`
```ts
export interface SkinLabMetrics {
  texture: number;        // std(fine L*) / median(L*); lower is smoother
  blemishes: number;      // fraction of outlier red/dark spots; lower is clearer
  unevenness: number;     // avg std of smoothed a* & b*; lower is more even
  underEye: number;       // normalized cheek-vs-undereye L* drop; lower is brighter
  cheekLightMean: number; // 0..100 L* (informational only — never used to penalize deep skin tones)
  sideLightDelta: number; // |L_left - L_right| / max(L_left, L_right, 1) strictly on cheek skin
  validPixelCount: number;
}

// Landmark 118 intentionally excluded from CHEEK_IDX so cheek and under-eye are strictly disjoint
export const CHEEK_IDX = [117, 101, 205, 207, 187, 123] as const;
export const UNDER_IDX = [24, 23, 22, 121, 120, 119, 118] as const;
export const FOREHEAD_IDX = [109, 10, 338, 337, 336, 9, 107, 108] as const;

const WARP_W = 350;
const WARP_H = 400;
const TARGET_EYE_DIST = 110;
const TARGET_CX = 175;
const TARGET_CY = 150;

export function srgbToLinear(c: number): number {
  const u = c / 255;
  return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
}

function labF(t: number): number {
  return t > 0.008856451679 ? Math.cbrt(t) : 7.787037 * t + 16 / 116;
}

export function rgbToLab(r8: number, g8: number, b8: number): [number, number, number] {
  const r = srgbToLinear(r8);
  const g = srgbToLinear(g8);
  const b = srgbToLinear(b8);
  const xr = labF((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const yr = labF(0.2126729 * r + 0.7151522 * g + 0.0721750 * b);
  const zr = labF((0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883);
  return [116 * yr - 16, 500 * (xr - yr), 200 * (yr - zr)];
}

export function gaussianKernel1D(sigma: number): Float32Array {
  const radius = Math.max(1, Math.ceil(sigma * 3));
  const kernel = new Float32Array(radius * 2 + 1);
  const denom = 2 * sigma * sigma;
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const w = Math.exp(-(i * i) / denom);
    kernel[i + radius] = w;
    sum += w;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;
  return kernel;
}

export function blurChannel(
  src: Float32Array,
  w: number,
  h: number,
  sigma: number
): Float32Array {
  const k = gaussianKernel1D(sigma);
  const rad = (k.length - 1) >> 1;
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -rad; i <= rad; i++) {
        const sx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i;
        acc += src[row + sx] * k[i + rad];
      }
      tmp[row + x] = acc;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -rad; i <= rad; i++) {
        const sy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i;
        acc += tmp[sy * w + x] * k[i + rad];
      }
      out[y * w + x] = acc;
    }
  }
  return out;
}

export function convexHull(pts: Array<[number, number]>): Array<[number, number]> {
  const sorted = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Array<[number, number]> = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

export function medianOf(arr: number[]): number {
  if (arr.length === 0) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length & 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function stdOf(arr: number[]): number {
  if (arr.length < 2) return 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  const mean = sum / arr.length;
  let v = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - mean;
    v += d * d;
  }
  return Math.sqrt(v / arr.length);
}

/**
 * Pure computation helper (testable in Node without DOM canvas).
 */
export function computeSkinMetricsFromLabArrays(
  L: Float32Array,
  A: Float32Array,
  B: Float32Array,
  w: number,
  h: number,
  leftCheekMask: Uint8Array,
  rightCheekMask: Uint8Array,
  underMask: Uint8Array,
  foreheadMask: Uint8Array
): SkinLabMetrics | null {
  const pxCount = w * h;
  const Lfine = blurChannel(L, w, h, 1.0);
  const Lspot = blurChannel(L, w, h, 4.5);
  const Aspot = blurChannel(A, w, h, 4.5);
  const Asmooth = blurChannel(A, w, h, 3.0);
  const Bsmooth = blurChannel(B, w, h, 3.0);

  const skinL: number[] = [];
  const cheekL: number[] = [];
  const leftCheekL: number[] = [];
  const rightCheekL: number[] = [];
  const underL: number[] = [];

  for (let i = 0; i < pxCount; i++) {
    const isUnder = underMask[i] === 1;
    const isLeftCheek = leftCheekMask[i] === 1 && !isUnder;
    const isRightCheek = rightCheekMask[i] === 1 && !isUnder;
    const isCheek = isLeftCheek || isRightCheek;
    const isSkin = isCheek || foreheadMask[i] === 1;

    if (isUnder) underL.push(L[i]);
    if (isLeftCheek) leftCheekL.push(L[i]);
    if (isRightCheek) rightCheekL.push(L[i]);
    if (isCheek) cheekL.push(L[i]);
    if (isSkin) skinL.push(L[i]);
  }

  if (skinL.length < 20 || cheekL.length < 10 || underL.length < 5) return null;

  const base = Math.max(medianOf(skinL), 1.0);
  const cheekMed = Math.max(medianOf(cheekL), 1.0);
  const underMed = medianOf(underL);
  const medLeft = medianOf(leftCheekL);
  const medRight = medianOf(rightCheekL);
  const sideLightDelta =
    medLeft > 0 || medRight > 0
      ? Math.abs(medLeft - medRight) / Math.max(medLeft, medRight, 1.0)
      : 0;

  const fineVals: number[] = [];
  const smoothAVals: number[] = [];
  const smoothBVals: number[] = [];
  let spotHits = 0;
  let skinTotal = 0;

  for (let i = 0; i < pxCount; i++) {
    const isUnder = underMask[i] === 1;
    const isCheek = (leftCheekMask[i] === 1 || rightCheekMask[i] === 1) && !isUnder;
    if (!isCheek && foreheadMask[i] !== 1) continue;

    skinTotal++;
    fineVals.push(L[i] - Lfine[i]);
    smoothAVals.push(Asmooth[i]);
    smoothBVals.push(Bsmooth[i]);

    const isRedSpot = A[i] - Aspot[i] > 5.0;
    const isDarkSpot = Lspot[i] - L[i] > 0.09 * base;
    if (isRedSpot || isDarkSpot) spotHits++;
  }

  return {
    texture: stdOf(fineVals) / base,
    blemishes: spotHits / Math.max(skinTotal, 1),
    unevenness: (stdOf(smoothAVals) + stdOf(smoothBVals)) / 2,
    underEye: Math.max(0, (cheekMed - underMed) / cheekMed),
    cheekLightMean: cheekMed,
    sideLightDelta,
    validPixelCount: skinTotal,
  };
}

function rasterizeMasks(polygons: Array<Array<[number, number]>>): Uint8Array {
  const c = document.createElement('canvas');
  c.width = WARP_W;
  c.height = WARP_H;
  const ctx = c.getContext('2d');
  if (!ctx) return new Uint8Array(WARP_W * WARP_H);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, WARP_W, WARP_H);
  ctx.fillStyle = '#fff';
  for (const poly of polygons) {
    const hull = convexHull(poly);
    if (hull.length < 3) continue;
    ctx.beginPath();
    ctx.moveTo(hull[0][0], hull[0][1]);
    for (let i = 1; i < hull.length; i++) ctx.lineTo(hull[i][0], hull[i][1]);
    ctx.closePath();
    ctx.fill();
  }
  const rgba = ctx.getImageData(0, 0, WARP_W, WARP_H).data;
  const mask = new Uint8Array(WARP_W * WARP_H);
  for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4] > 127 ? 1 : 0;
  return mask;
}

export function analyzeSkinLab(
  sourceCanvas: HTMLCanvasElement,
  rawLandmarks: Array<{ x: number; y: number }>,
  mirrorPair468: number[]
): SkinLabMetrics | null {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  if (sw < 16 || sh < 16 || rawLandmarks.length < 468) return null;

  const pts = rawLandmarks.slice(0, 468).map((l) => [l.x * sw, l.y * sh] as [number, number]);
  const eyeR: [number, number] = [(pts[33][0] + pts[133][0]) / 2, (pts[33][1] + pts[133][1]) / 2];
  const eyeL: [number, number] = [(pts[362][0] + pts[263][0]) / 2, (pts[362][1] + pts[263][1]) / 2];
  const dx = eyeL[0] - eyeR[0];
  const dy = eyeL[1] - eyeR[1];
  const eyeDist = Math.hypot(dx, dy);
  if (eyeDist < 12) return null;

  const angle = Math.atan2(dy, dx);
  const scale = TARGET_EYE_DIST / eyeDist;
  const midX = (eyeR[0] + eyeL[0]) / 2;
  const midY = (eyeR[1] + eyeL[1]) / 2;

  const warp = document.createElement('canvas');
  warp.width = WARP_W;
  warp.height = WARP_H;
  const wctx = warp.getContext('2d');
  if (!wctx) return null;
  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.translate(TARGET_CX, TARGET_CY);
  wctx.rotate(-angle);
  wctx.scale(scale, scale);
  wctx.translate(-midX, -midY);
  wctx.drawImage(sourceCanvas, 0, 0);

  const cosA = Math.cos(-angle);
  const sinA = Math.sin(-angle);
  const wpts = pts.map(([px, py]): [number, number] => {
    const tx = (px - midX) * scale;
    const ty = (py - midY) * scale;
    return [TARGET_CX + tx * cosA - ty * sinA, TARGET_CY + tx * sinA + ty * cosA];
  });

  const pick = (ids: readonly number[]) => ids.map((id) => wpts[id]);
  const rightCheekIds = CHEEK_IDX.map((id) => mirrorPair468[id]);
  const rightUnderIds = UNDER_IDX.map((id) => mirrorPair468[id]);

  const underMask = rasterizeMasks([pick(UNDER_IDX), pick(rightUnderIds)]);
  const leftCheekMask = rasterizeMasks([pick(CHEEK_IDX)]);
  const rightCheekMask = rasterizeMasks([pick(rightCheekIds)]);
  const foreheadMask = rasterizeMasks([pick(FOREHEAD_IDX)]);

  const pxCount = WARP_W * WARP_H;
  const rgba = wctx.getImageData(0, 0, WARP_W, WARP_H).data;
  const L = new Float32Array(pxCount);
  const A = new Float32Array(pxCount);
  const B = new Float32Array(pxCount);
  for (let i = 0; i < pxCount; i++) {
    const o = i * 4;
    const [l, a, b] = rgbToLab(rgba[o], rgba[o + 1], rgba[o + 2]);
    L[i] = l;
    A[i] = a;
    B[i] = b;
  }

  const res = computeSkinMetricsFromLabArrays(
    L,
    A,
    B,
    WARP_W,
    WARP_H,
    leftCheekMask,
    rightCheekMask,
    underMask,
    foreheadMask
  );
  if (!res || res.validPixelCount < 200) return null;
  return res;
}
```

## PHASE 4 — Confidence Gate, Calibration Table, Geometry Metrics & Multi-Photo Median
Create `src/engine/confidence.ts`, `src/engine/calibration.ts`, `src/engine/metrics.ts`, and `src/engine/multiScan.ts`.

### 4A. Create `src/engine/confidence.ts`
File: `src/engine/confidence.ts`
```ts
export interface BlendshapeCategory {
  categoryName: string;
  score: number;
}

export interface QualityBreakdown {
  poseScore: number;
  expressionScore: number;
  lightingScore: number;
  sharpnessScore: number;
  perspectiveScore: number;
  confidence: number;        // 0.15..1.0
  uncertaintyPts: number;    // round1((1 - confidence) * 14)
  lowConfidence: boolean;    // confidence < 0.45
  blendshapesUsed: boolean;
  expressionWarnings: string[];
  poseWarnings: string[];
  lightingWarnings: string[];
  sharpnessVar: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export function computePoseScore(yawDeg: number, pitchDeg: number, rollDeg: number): {
  score: number;
  warnings: string[];
} {
  const warnings: string[] = [];
  const exYaw = Math.max(0, Math.abs(yawDeg) - 5);
  const exPitch = Math.max(0, Math.abs(pitchDeg) - 5);
  const exRoll = Math.max(0, Math.abs(rollDeg) - 4);
  const totalExcess = Math.hypot(exYaw * 1.1, exPitch * 1.0, exRoll * 0.9);
  // Smooth decay: 0 excess -> 1.0, ~11 excess -> ~0.55, ~22+ excess -> ~0.12
  const score = clamp(Math.exp(-0.005 * totalExcess * totalExcess), 0.10, 1.0);

  if (Math.abs(yawDeg) > 10) {
    warnings.push(`Head turned ${Math.round(Math.abs(yawDeg))}° ${yawDeg > 0 ? 'right' : 'left'}`);
  }
  if (Math.abs(pitchDeg) > 10) {
    warnings.push(`Head tilted ${Math.round(Math.abs(pitchDeg))}° ${pitchDeg > 0 ? 'down' : 'up'}`);
  }
  if (Math.abs(rollDeg) > 8) {
    warnings.push(`Head rolled ${Math.round(Math.abs(rollDeg))}°`);
  }
  return { score, warnings };
}

export function computeExpressionScore(blendshapes?: BlendshapeCategory[]): {
  score: number;
  used: boolean;
  warnings: string[];
} {
  if (!blendshapes || blendshapes.length === 0) {
    return { score: 1.0, used: false, warnings: [] };
  }
  const map = new Map<string, number>();
  for (const b of blendshapes) map.set(b.categoryName, b.score);

  const smile = Math.max(map.get('mouthSmileLeft') ?? 0, map.get('mouthSmileRight') ?? 0);
  const jawOpen = map.get('jawOpen') ?? 0;
  const blink = Math.max(map.get('eyeBlinkLeft') ?? 0, map.get('eyeBlinkRight') ?? 0);
  const browUp = map.get('browInnerUp') ?? 0;
  const pucker = map.get('mouthPucker') ?? 0;

  const vals = [smile, jawOpen, blink, browUp, pucker].sort((a, b) => b - a);
  const maxExpr = vals[0];
  const meanTop2 = (vals[0] + vals[1]) / 2;
  const score = clamp(1 - 0.85 * maxExpr - 0.35 * meanTop2, 0.10, 1.0);

  const warnings: string[] = [];
  if (smile > 0.35) warnings.push('Smile detected — relax face for neutral geometry');
  if (jawOpen > 0.22) warnings.push('Mouth open — close lips gently for lower-third accuracy');
  if (blink > 0.45) warnings.push('Eyes partially closed');
  if (browUp > 0.45) warnings.push('Eyebrows raised');
  if (pucker > 0.40) warnings.push('Lips puckered');
  return { score, used: true, warnings };
}

export function computeFaceImageStats(
  sourceCanvas: HTMLCanvasElement,
  rawLandmarks: Array<{ x: number; y: number }>
): { sharpnessVar: number; meanGray: number; clippedFrac: number } {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let i = 0; i < Math.min(rawLandmarks.length, 468); i++) {
    const px = rawLandmarks[i].x * w;
    const py = rawLandmarks[i].y * h;
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  const x0 = Math.max(0, Math.floor(minX));
  const y0 = Math.max(0, Math.floor(minY));
  const bw = Math.max(1, Math.min(w - x0, Math.ceil(maxX - minX)));
  const bh = Math.max(1, Math.min(h - y0, Math.ceil(maxY - minY)));

  const targetW = Math.max(16, Math.min(256, bw));
  const targetH = Math.max(16, Math.round((targetW * bh) / bw));
  const crop = document.createElement('canvas');
  crop.width = targetW;
  crop.height = targetH;
  const ctx = crop.getContext('2d');
  if (!ctx) return { sharpnessVar: 100, meanGray: 128, clippedFrac: 0 };

  ctx.drawImage(sourceCanvas, x0, y0, bw, bh, 0, 0, targetW, targetH);
  const rgba = ctx.getImageData(0, 0, targetW, targetH).data;
  const n = targetW * targetH;
  const gray = new Float32Array(n);
  let sum = 0;
  let clipped = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const g = 0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2];
    gray[i] = g;
    sum += g;
    if (g > 245 || g < 15) clipped++;
  }

  // 3x3 Laplacian variance inside crop
  let lapSum = 0;
  let lapSq = 0;
  let count = 0;
  for (let y = 1; y < targetH - 1; y++) {
    for (let x = 1; x < targetW - 1; x++) {
      const idx = y * targetW + x;
      const lap =
        gray[idx - 1] + gray[idx + 1] + gray[idx - targetW] + gray[idx + targetW] - 4 * gray[idx];
      lapSum += lap;
      lapSq += lap * lap;
      count++;
    }
  }
  const lapMean = count > 0 ? lapSum / count : 0;
  const lapVar = count > 0 ? Math.max(0, lapSq / count - lapMean * lapMean) : 0;

  return {
    sharpnessVar: lapVar,
    meanGray: sum / Math.max(n, 1),
    clippedFrac: clipped / Math.max(n, 1),
  };
}

export function evaluateQualityConfidence(params: {
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  blendshapes?: BlendshapeCategory[];
  sideLightDelta: number;
  sharpnessVar: number;
  meanGray: number;
  clippedFrac: number;
  faceHeightFrac: number;
}): QualityBreakdown {
  const pose = computePoseScore(params.yawDeg, params.pitchDeg, params.rollDeg);
  const expr = computeExpressionScore(params.blendshapes);

  // Skin-tone-fair lighting score: relies on cheek side-light delta & exposure clipping (not lightness target)
  const lightingWarnings: string[] = [];
  const sidePenalty = Math.max(0, params.sideLightDelta - 0.10) * 2.2;
  const clipPenalty = Math.max(0, params.clippedFrac - 0.04) * 3.0;
  const exposurePenalty =
    params.meanGray < 45
      ? (45 - params.meanGray) / 45
      : params.meanGray > 220
        ? (params.meanGray - 220) / 35
        : 0;
  const lightingScore = clamp(1.0 - sidePenalty - clipPenalty - 0.65 * exposurePenalty, 0.15, 1.0);
  if (params.sideLightDelta > 0.22) lightingWarnings.push('Uneven side lighting on cheeks — face the light');
  if (params.clippedFrac > 0.12) lightingWarnings.push('Highlights or shadows clipped — use softer diffused light');
  if (params.meanGray < 45) lightingWarnings.push('Photo too dark');
  if (params.meanGray > 220) lightingWarnings.push('Photo overexposed');

  // Sharpness score: >= 65 variance is crisp, <= 12 is blurry
  const sharpnessScore = clamp((params.sharpnessVar - 8) / 57, 0.20, 1.0);

  // Perspective score: ideal faceHeight / imgHeight in 0.30..0.68
  const fh = params.faceHeightFrac;
  let perspectiveScore = 1.0;
  if (fh > 0.68) {
    perspectiveScore = clamp(1 - (fh - 0.68) * 3.2, 0.25, 1.0);
  } else if (fh < 0.30) {
    perspectiveScore = clamp(1 - (0.30 - fh) * 3.4, 0.25, 1.0);
  }

  const confidence = clamp(
    Math.pow(pose.score, 0.34) *
      Math.pow(expr.score, 0.22) *
      Math.pow(lightingScore, 0.18) *
      Math.pow(sharpnessScore, 0.14) *
      Math.pow(perspectiveScore, 0.12),
    0.15,
    1.0
  );
  const uncertaintyPts = round1((1 - confidence) * 14);

  return {
    poseScore: pose.score,
    expressionScore: expr.score,
    lightingScore,
    sharpnessScore,
    perspectiveScore,
    confidence,
    uncertaintyPts,
    lowConfidence: confidence < 0.45,
    blendshapesUsed: expr.used,
    expressionWarnings: expr.warnings,
    poseWarnings: pose.warnings,
    lightingWarnings,
    sharpnessVar: params.sharpnessVar,
  };
}
```

### 4B. Create `src/engine/calibration.ts`
File: `src/engine/calibration.ts`
```ts
export type StylingPreset = 'masculine' | 'feminine' | 'neutral';

export interface MetricTarget {
  mu: number;
  sigmaNeg: number;
  sigmaPos: number;
  weight: number;
  formula: string;
  label: string;
  lowerIsBetter?: boolean;
  unit?: string;
}

export interface PillarWeights {
  eyes: number;
  jawline: number;
  cheekbones: number;
  symmetry: number;
  skin: number;
}

export const PILLAR_WEIGHTS: PillarWeights = {
  eyes: 0.25,
  jawline: 0.25,
  cheekbones: 0.22,
  symmetry: 0.18,
  skin: 0.10,
};

/**
 * Asymmetric Softened Gaussian–Cauchy Decay:
 *   d = x >= mu ? (x - mu) / sigmaPos : (mu - x) / sigmaNeg
 *   score = clamp(100 * (0.75 * exp(-d^2 / (2 * 1.15^2)) + 0.25 / (1 + (d / 1.30)^2)), 0, 100)
 * Checkpoints: d=0 -> 100.0, d=0.5 -> 90.0, d=1.0 -> 67.1, d=1.25 -> 54.5, d=1.5 -> 42.8, d=2.0 -> 24.0, d=3.0 -> 6.45
 */
export function asymmetricGaussianCauchy(
  x: number,
  mu: number,
  sigmaNeg: number,
  sigmaPos: number
): { score: number; d: number } {
  if (!Number.isFinite(x)) return { score: 0, d: 10 };
  const sPos = Math.max(sigmaPos, 1e-6);
  const sNeg = Math.max(sigmaNeg, 1e-6);
  const d = x >= mu ? (x - mu) / sPos : (mu - x) / sNeg;
  const c = 1.15;
  const k = 1.30;
  const raw =
    100 * (0.75 * Math.exp(-(d * d) / (2 * c * c)) + 0.25 / (1 + (d / k) * (d / k)));
  const score = raw < 0 ? 0 : raw > 100 ? 100 : raw;
  return { score, d };
}

export interface CalibrationTable {
  eyes: Record<string, MetricTarget>;
  jawline: Record<string, MetricTarget>;
  cheekbones: Record<string, MetricTarget>;
  symmetry: Record<string, MetricTarget>;
  skin: Record<string, MetricTarget>;
}

export function getDefaultCalibration(preset: StylingPreset = 'neutral'): CalibrationTable {
  const byPreset = <T,>(masc: T, fem: T, neut: T): T =>
    preset === 'masculine' ? masc : preset === 'feminine' ? fem : neut;

  return {
    eyes: {
      canthal_tilt: {
        ...byPreset(
          { mu: 4.5, sigmaNeg: 3.0, sigmaPos: 5.0 },
          { mu: 6.0, sigmaNeg: 3.5, sigmaPos: 5.5 },
          { mu: 5.0, sigmaNeg: 3.2, sigmaPos: 5.2 }
        ),
        weight: 0.28,
        label: 'Canthal Tilt',
        unit: '°',
        formula: 'avg(atan2(Q_outer.y - Q_inner.y, |Q_outer.x - Q_inner.x|))',
      },
      eye_aspect_ratio: {
        ...byPreset(
          { mu: 0.28, sigmaNeg: 0.055, sigmaPos: 0.065 },
          { mu: 0.34, sigmaNeg: 0.065, sigmaPos: 0.065 },
          { mu: 0.31, sigmaNeg: 0.060, sigmaPos: 0.060 }
        ),
        weight: 0.20,
        label: 'Eye Aspect Ratio',
        formula: 'avg(|Q_upper.y - Q_lower.y| / |Q_outer.x - Q_inner.x|)',
      },
      eye_spacing_esr: {
        mu: 1.0,
        sigmaNeg: 0.14,
        sigmaPos: 0.16,
        weight: 0.20,
        label: 'Eye Spacing Ratio',
        formula: 'dist2D(Q_133, Q_362) / avgEyeWidth',
      },
      ipd_to_bizygomatic: {
        mu: 0.455,
        sigmaNeg: 0.028,
        sigmaPos: 0.028,
        weight: 0.18,
        label: 'IPD to Cheek Width',
        formula: '1.0 / dist2D(Q_234, Q_454)',
      },
      eye_symmetry: {
        mu: 0.0,
        sigmaNeg: 1e-6,
        sigmaPos: 1.0,
        weight: 0.14,
        label: 'Eye Symmetry',
        lowerIsBetter: true,
        formula: 'hypot((tiltL - tiltR)/8, (earL - earR)/0.08, (levelL - levelR)/0.08)',
      },
    },
    jawline: {
      bigonial_to_bizygomatic: {
        ...byPreset(
          { mu: 0.80, sigmaNeg: 0.075, sigmaPos: 0.070 },
          { mu: 0.74, sigmaNeg: 0.065, sigmaPos: 0.075 },
          { mu: 0.77, sigmaNeg: 0.070, sigmaPos: 0.070 }
        ),
        weight: 0.28,
        label: 'Jaw to Cheek Width',
        formula: 'dist2D(Q_172, Q_397) / dist2D(Q_234, Q_454)',
      },
      chin_to_philtrum: {
        ...byPreset(
          { mu: 2.25, sigmaNeg: 0.35, sigmaPos: 0.40 },
          { mu: 2.05, sigmaNeg: 0.35, sigmaPos: 0.35 },
          { mu: 2.15, sigmaNeg: 0.35, sigmaPos: 0.38 }
        ),
        weight: 0.26,
        label: 'Chin to Philtrum',
        formula: '(Q_stomion.y - Q_152.y) / (Q_2.y - Q_0.y)',
      },
      mouth_to_nose_width: {
        mu: 1.54,
        sigmaNeg: 0.18,
        sigmaPos: 0.22,
        weight: 0.18,
        label: 'Mouth to Nose Width',
        formula: 'dist2D(Q_61, Q_291) / dist2D(Q_129, Q_358)',
      },
      lower_to_middle_third: {
        ...byPreset(
          { mu: 1.03, sigmaNeg: 0.11, sigmaPos: 0.12 },
          { mu: 0.97, sigmaNeg: 0.11, sigmaPos: 0.11 },
          { mu: 1.00, sigmaNeg: 0.11, sigmaPos: 0.11 }
        ),
        weight: 0.16,
        label: 'Lower to Middle Third',
        formula: '(Q_2.y - Q_152.y) / (Q_9.y - Q_2.y)',
      },
      jaw_taper_angle: {
        ...byPreset(
          { mu: 34.0, sigmaNeg: 6.0, sigmaPos: 7.5 },
          { mu: 40.0, sigmaNeg: 7.0, sigmaPos: 6.5 },
          { mu: 37.0, sigmaNeg: 6.5, sigmaPos: 7.0 }
        ),
        weight: 0.12,
        label: 'Jaw Taper Angle',
        unit: '°',
        formula: 'avg(atan2(Q_gonion.y - Q_152.y, |Q_gonion.x - Q_152.x|))',
      },
    },
    cheekbones: {
      midface_ratio: {
        mu: 1.0,
        sigmaNeg: 0.11,
        sigmaPos: 0.13,
        weight: 0.28,
        label: 'Midface Ratio',
        formula: '1.0 / (0.0 - Q_0.y)',
      },
      fwhr: {
        ...byPreset(
          { mu: 1.92, sigmaNeg: 0.18, sigmaPos: 0.22 },
          { mu: 1.80, sigmaNeg: 0.18, sigmaPos: 0.20 },
          { mu: 1.86, sigmaNeg: 0.18, sigmaPos: 0.21 }
        ),
        weight: 0.24,
        label: 'Facial Width-to-Height',
        formula: 'dist2D(Q_234, Q_454) / (Q_9.y - Q_0.y)',
      },
      facial_index: {
        mu: 0.88,
        sigmaNeg: 0.08,
        sigmaPos: 0.09,
        weight: 0.18,
        label: 'Facial Index',
        formula: '(Q_168.y - Q_152.y) / dist2D(Q_234, Q_454)',
      },
      nose_to_intercanthal: {
        mu: 1.03,
        sigmaNeg: 0.14,
        sigmaPos: 0.16,
        weight: 0.16,
        label: 'Nose to Intercanthal',
        formula: 'dist2D(Q_129, Q_358) / dist2D(Q_133, Q_362)',
      },
      lip_ratio: {
        ...byPreset(
          { mu: 0.72, sigmaNeg: 0.18, sigmaPos: 0.18 },
          { mu: 0.65, sigmaNeg: 0.16, sigmaPos: 0.16 },
          { mu: 0.68, sigmaNeg: 0.17, sigmaPos: 0.17 }
        ),
        weight: 0.14,
        label: 'Upper to Lower Lip Ratio',
        formula: '(Q_0.y - Q_13.y) / (Q_14.y - Q_17.y)',
      },
    },
    symmetry: {
      structural_symmetry: {
        mu: 0.0,
        sigmaNeg: 1e-6,
        sigmaPos: 0.045,
        weight: 0.55,
        label: 'Structural Symmetry',
        lowerIsBetter: true,
        formula: 'RMS(dist2D(mirror(R_struct), L_struct)) in IPD',
      },
      soft_tissue_symmetry: {
        mu: 0.0,
        sigmaNeg: 1e-6,
        sigmaPos: 0.060,
        weight: 0.25,
        label: 'Soft-Tissue Symmetry',
        lowerIsBetter: true,
        formula: 'RMS(dist2D(mirror(R_soft), L_soft)) in IPD',
      },
      midline_collinearity: {
        mu: 0.0,
        sigmaNeg: 1e-6,
        sigmaPos: 0.025,
        weight: 0.20,
        label: 'Midline Alignment',
        lowerIsBetter: true,
        formula: 'RMS perpendicular distance of midline to OLS axis',
      },
    },
    skin: {
      texture: {
        mu: 0.025,
        sigmaNeg: 1e-6,
        sigmaPos: 0.020,
        weight: 0.25,
        label: 'Surface Smoothness',
        lowerIsBetter: true,
        formula: 'std(L* - blur(L*, σ=1)) / median(L*)',
      },
      blemishes: {
        mu: 0.010,
        sigmaNeg: 1e-6,
        sigmaPos: 0.040,
        weight: 0.30,
        label: 'Clarity (Spot Fraction)',
        lowerIsBetter: true,
        formula: 'fraction(Δa* > 5 or blur(L*) - L* > 0.09·base)',
      },
      unevenness: {
        mu: 2.0,
        sigmaNeg: 1e-6,
        sigmaPos: 2.0,
        weight: 0.25,
        label: 'Tone Evenness',
        lowerIsBetter: true,
        formula: '(std(smooth a*) + std(smooth b*)) / 2',
      },
      underEye: {
        mu: 0.05,
        sigmaNeg: 1e-6,
        sigmaPos: 0.12,
        weight: 0.20,
        label: 'Under-Eye Brightness',
        lowerIsBetter: true,
        formula: 'max(0, (median(L_cheek) - median(L_under)) / median(L_cheek))',
      },
    },
  };
}

export interface EmpiricalCalibrationJson {
  targets?: Record<string, number>;
  tolerance?: Record<string, number>;
  lower?: Record<string, [number, number]>;
}

const PY_TO_MOGGLE_KEY: Record<string, [keyof CalibrationTable, string]> = {
  eye_spacing: ['eyes', 'eye_spacing_esr'],
  eye_tilt: ['eyes', 'canthal_tilt'],
  lower_to_middle: ['jawline', 'lower_to_middle_third'],
  nose_to_eye_gap: ['cheekbones', 'nose_to_intercanthal'],
  mouth_to_nose: ['jawline', 'mouth_to_nose_width'],
  jaw_to_cheek: ['jawline', 'bigonial_to_bizygomatic'],
  face_width_to_height: ['cheekbones', 'fwhr'],
  asymmetry: ['symmetry', 'structural_symmetry'],
  texture: ['skin', 'texture'],
  blemishes: ['skin', 'blemishes'],
  unevenness: ['skin', 'unevenness'],
  under_eye: ['skin', 'underEye'],
};

/**
 * Applies empirical medians/IQRs output by `python face_score.py --calibrate`.
 * Leaves preset defaults intact unless explicitly invoked.
 */
export function applyEmpiricalCalibration(
  base: CalibrationTable,
  json: EmpiricalCalibrationJson
): CalibrationTable {
  const next: CalibrationTable = {
    eyes: { ...base.eyes },
    jawline: { ...base.jawline },
    cheekbones: { ...base.cheekbones },
    symmetry: { ...base.symmetry },
    skin: { ...base.skin },
  };
  if (json.targets) {
    for (const [pyKey, val] of Object.entries(json.targets)) {
      const map = PY_TO_MOGGLE_KEY[pyKey];
      if (!map || !Number.isFinite(val)) continue;
      const [pillar, key] = map;
      const tol = json.tolerance?.[pyKey];
      next[pillar][key] = {
        ...next[pillar][key],
        mu: val,
        ...(tol && tol > 0 ? { sigmaNeg: tol, sigmaPos: tol } : {}),
      };
    }
  }
  if (json.lower) {
    for (const [pyKey, pair] of Object.entries(json.lower)) {
      const map = PY_TO_MOGGLE_KEY[pyKey];
      if (!map || !Array.isArray(pair) || pair.length !== 2) continue;
      const [good, tol] = pair;
      if (!Number.isFinite(good) || !Number.isFinite(tol) || tol <= 0) continue;
      const [pillar, key] = map;
      next[pillar][key] = { ...next[pillar][key], mu: good, sigmaNeg: 1e-6, sigmaPos: tol };
    }
  }
  return next;
}
```

### 4C. Create `src/engine/metrics.ts`
File: `src/engine/metrics.ts`
```ts
import {
  MIDLINE_COLLINEAR_INDICES,
  MIDLINE_FIT_INDICES,
  SOFT_TISSUE_PAIRS,
  STRUCTURAL_PAIRS,
  type Point3D,
} from './canonicalFace';

const RAD2DEG = 180 / Math.PI;

function dist2D(a: Point3D, b: Point3D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function safeDiv(num: number, den: number, minDen = 0.015, fallback = 0): number {
  if (!Number.isFinite(num) || !Number.isFinite(den) || Math.abs(den) < minDen) return fallback;
  return num / den;
}

/** Ordinary least squares fit x = m*y + b across midline landmarks. */
export function fitMidsagittalLine(q: Point3D[]): { m: number; b: number; invNorm: number } {
  const n = MIDLINE_FIT_INDICES.length;
  let mx = 0;
  let my = 0;
  for (const idx of MIDLINE_FIT_INDICES) {
    mx += q[idx].x;
    my += q[idx].y;
  }
  mx /= n;
  my /= n;

  let cov = 0;
  let varY = 0;
  for (const idx of MIDLINE_FIT_INDICES) {
    const dy = q[idx].y - my;
    cov += dy * (q[idx].x - mx);
    varY += dy * dy;
  }
  const m = varY > 1e-9 ? cov / varY : 0;
  const b = mx - m * my;
  return { m, b, invNorm: 1 / Math.sqrt(1 + m * m) };
}

function mirrorAcrossLine(
  p: Point3D,
  line: { m: number; b: number; invNorm: number }
): { x: number; y: number } {
  const sd = (p.x - line.m * p.y - line.b) * line.invNorm;
  const nx = line.invNorm;
  const ny = -line.m * line.invNorm;
  return { x: p.x - 2 * sd * nx, y: p.y - 2 * sd * ny };
}

export function extractRawGeometryMetrics(q: Point3D[]): Record<string, number> {
  const tiltL = Math.atan2(q[33].y - q[133].y, Math.abs(q[33].x - q[133].x)) * RAD2DEG;
  const tiltR = Math.atan2(q[263].y - q[362].y, Math.abs(q[263].x - q[362].x)) * RAD2DEG;

  const wEyeL = Math.max(Math.abs(q[33].x - q[133].x), 1e-4);
  const wEyeR = Math.max(Math.abs(q[263].x - q[362].x), 1e-4);
  const earL = Math.abs(q[159].y - q[145].y) / wEyeL;
  const earR = Math.abs(q[386].y - q[374].y) / wEyeR;

  const avgEyeWidth = (wEyeL + wEyeR) / 2;
  const levelL = (q[33].y + q[133].y) / 2;
  const levelR = (q[362].y + q[263].y) / 2;

  const bizyg = Math.max(dist2D(q[234], q[454]), 0.05);
  const bigonial = dist2D(q[172], q[397]);
  const alarW = Math.max(dist2D(q[129], q[358]), 0.05);
  const mouthW = dist2D(q[61], q[291]);
  const intercanthal = Math.max(dist2D(q[133], q[362]), 0.05);

  const stomionY = (q[13].y + q[14].y) / 2;
  const philtrum = q[2].y - q[0].y;
  const jawAngleL = Math.atan2(q[172].y - q[152].y, Math.abs(q[172].x - q[152].x)) * RAD2DEG;
  const jawAngleR = Math.atan2(q[397].y - q[152].y, Math.abs(q[397].x - q[152].x)) * RAD2DEG;

  const line = fitMidsagittalLine(q);

  const structPairs =
    q.length >= 474 ? [...STRUCTURAL_PAIRS, [468, 473] as const] : STRUCTURAL_PAIRS;
  let structSq = 0;
  for (const [lIdx, rIdx] of structPairs) {
    const mr = mirrorAcrossLine(q[rIdx], line);
    const dx = mr.x - q[lIdx].x;
    const dy = mr.y - q[lIdx].y;
    structSq += dx * dx + dy * dy;
  }
  const structural_symmetry = Math.sqrt(structSq / structPairs.length);

  let softSq = 0;
  for (const [lIdx, rIdx] of SOFT_TISSUE_PAIRS) {
    const mr = mirrorAcrossLine(q[rIdx], line);
    const dx = mr.x - q[lIdx].x;
    const dy = mr.y - q[lIdx].y;
    softSq += dx * dx + dy * dy;
  }
  const soft_tissue_symmetry = Math.sqrt(softSq / SOFT_TISSUE_PAIRS.length);

  let colSq = 0;
  for (const idx of MIDLINE_COLLINEAR_INDICES) {
    const d = (q[idx].x - line.m * q[idx].y - line.b) * line.invNorm;
    colSq += d * d;
  }
  const midline_collinearity = Math.sqrt(colSq / MIDLINE_COLLINEAR_INDICES.length);

  return {
    canthal_tilt: (tiltL + tiltR) / 2,
    eye_aspect_ratio: (earL + earR) / 2,
    eye_spacing_esr: safeDiv(dist2D(q[133], q[362]), avgEyeWidth, 0.05, 1.0),
    ipd_to_bizygomatic: safeDiv(1.0, bizyg, 0.05, 0.455),
    eye_symmetry: Math.hypot((tiltL - tiltR) / 8, (earL - earR) / 0.08, (levelL - levelR) / 0.08),
    bigonial_to_bizygomatic: safeDiv(bigonial, bizyg, 0.05, 0.77),
    chin_to_philtrum: safeDiv(stomionY - q[152].y, philtrum, 0.04, 2.15),
    mouth_to_nose_width: safeDiv(mouthW, alarW, 0.05, 1.54),
    lower_to_middle_third: safeDiv(q[2].y - q[152].y, q[9].y - q[2].y, 0.05, 1.0),
    jaw_taper_angle: (jawAngleL + jawAngleR) / 2,
    midface_ratio: safeDiv(1.0, -q[0].y, 0.05, 1.0),
    fwhr: safeDiv(bizyg, q[9].y - q[0].y, 0.05, 1.86),
    facial_index: safeDiv(q[168].y - q[152].y, bizyg, 0.05, 0.88),
    nose_to_intercanthal: safeDiv(alarW, intercanthal, 0.05, 1.03),
    lip_ratio: safeDiv(q[0].y - q[13].y, q[14].y - q[17].y, 0.015, 0.68),
    structural_symmetry,
    soft_tissue_symmetry,
    midline_collinearity,
  };
}
```

### 4D. Create `src/engine/multiScan.ts`
File: `src/engine/multiScan.ts`
```ts
export interface MultiScanFusionResult {
  fusedRawMetrics: Record<string, number>;
  photosUsed: number;
  skippedReasons: string[];
  fusedConfidence: number;
  fusedUncertaintyPts: number;
}

function median(values: number[]): number {
  const s = values.slice().sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length & 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function fuseMultipleScans(
  validRuns: Array<{ rawMetrics: Record<string, number>; confidence: number }>,
  skippedReasons: string[] = []
): MultiScanFusionResult {
  if (validRuns.length === 0) {
    throw new Error('At least one valid photo scan is required for fusion.');
  }

  const keys = Object.keys(validRuns[0].rawMetrics);
  const fusedRawMetrics: Record<string, number> = {};
  for (const key of keys) {
    const vals = validRuns.map((r) => r.rawMetrics[key]).filter(Number.isFinite);
    if (vals.length > 0) fusedRawMetrics[key] = median(vals);
  }

  const avgConf = validRuns.reduce((s, r) => s + r.confidence, 0) / validRuns.length;
  const baseUncertainty = (1 - avgConf) * 14;
  const fusedUncertaintyPts =
    Math.round(Math.max(0.5, baseUncertainty / Math.sqrt(validRuns.length)) * 10) / 10;

  return {
    fusedRawMetrics,
    photosUsed: validRuns.length,
    skippedReasons,
    fusedConfidence: Math.min(1, avgConf + (validRuns.length > 1 ? 0.06 * (validRuns.length - 1) : 0)),
    fusedUncertaintyPts,
  };
}
```

## PHASE 5 — Full Scoring Pipeline, UI Wiring, Strict Tests & Android Sync
Create `src/engine/scoreFace.ts`, wire existing callers and minimal UI toggles/badges in `CaptureScreen.tsx` and `ResultsView.tsx`, write & pass the full strict Vitest suite `src/engine/scoringV2.test.ts`, and verify everything compiles and syncs cleanly with Capacitor Android.

### 5A. Create `src/engine/scoreFace.ts`
File: `src/engine/scoreFace.ts`
```ts
import {
  applyEmpiricalCalibration,
  asymmetricGaussianCauchy,
  getDefaultCalibration,
  PILLAR_WEIGHTS,
  type CalibrationTable,
  type EmpiricalCalibrationJson,
  type StylingPreset,
} from './calibration';
import { CANONICAL_FACE_468, MIRROR_PAIR_468, type Point3D } from './canonicalFace';
import {
  computeFaceImageStats,
  evaluateQualityConfidence,
  type BlendshapeCategory,
  type QualityBreakdown,
} from './confidence';
import { extractRawGeometryMetrics } from './metrics';
import { fuseMultipleScans } from './multiScan';
import { alignFaceProcrustes } from './procrustes';
import { analyzeSkinLab, type SkinLabMetrics } from './skinLab';
import {
  averageMetricsRecord,
  computeTtaDiscrepancy,
  createMirroredCanvas,
  unmirrorLandmarks,
} from './ttaMirror';

export interface MetricResult {
  key: string;
  label: string;
  rawValue: number;
  mu: number;
  sigmaNeg: number;
  sigmaPos: number;
  d: number;
  score: number;
  weight: number;
  formula: string;
  unit?: string;
  lowerIsBetter?: boolean;
  confidenceNote?: string;
}

export interface PillarResult {
  id: keyof CalibrationTable;
  score: number;
  effectiveWeight: number;
  metrics: MetricResult[];
}

export interface FullScoreReport {
  overall: number;              // 0..100, 1 decimal
  overall10: number;            // 0..10, 1 decimal
  potential10: number;          // 0..10, capped realistic uplift (+0..+1.2)
  potentialLabel: string;       // "Current baseline" if gap < 0.15
  presetUsed: StylingPreset;
  confidence: number;           // 0.15..1.0
  uncertaintyPts: number;       // ±X.X pts
  lowConfidence: boolean;
  poseDeg: { yaw: number; pitch: number; roll: number };
  fitRmse: number;
  expressionWarnings: string[];
  poseWarnings: string[];
  lightingWarnings: string[];
  ttaApplied: boolean;
  ttaDiscrepancy: number | null;
  photosUsed: number;
  skippedReasons: string[];
  quality: QualityBreakdown;
  pillars: Record<keyof CalibrationTable, PillarResult>;
  skinRaw: SkinLabMetrics | null;
  rawMetrics: Record<string, number>;
}

export interface DetectResult {
  landmarks: Point3D[];
  blendshapes?: BlendshapeCategory[];
  transformationMatrix4x4?: number[] | Float32Array;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function scorePillar(
  pillarId: keyof CalibrationTable,
  defs: Record<string, { mu: number; sigmaNeg: number; sigmaPos: number; weight: number; formula: string; label: string; unit?: string; lowerIsBetter?: boolean }>,
  raw: Record<string, number>,
  note?: string
): { score: number; metrics: MetricResult[] } {
  const metrics: MetricResult[] = [];
  let sumW = 0;
  let sumWS = 0;
  for (const [key, def] of Object.entries(defs)) {
    const val = raw[key];
    if (!Number.isFinite(val)) continue;
    const { score, d } = asymmetricGaussianCauchy(val, def.mu, def.sigmaNeg, def.sigmaPos);
    metrics.push({
      key,
      label: def.label,
      rawValue: val,
      mu: def.mu,
      sigmaNeg: def.sigmaNeg,
      sigmaPos: def.sigmaPos,
      d,
      score: round1(score),
      weight: def.weight,
      formula: def.formula,
      unit: def.unit,
      lowerIsBetter: def.lowerIsBetter,
      confidenceNote: note,
    });
    sumW += def.weight;
    sumWS += def.weight * score;
  }
  const score = sumW > 0 ? sumWS / sumW : 50;
  return { score, metrics };
}

export function scoreFromRawMetrics(params: {
  rawMetrics: Record<string, number>;
  preset?: StylingPreset;
  quality: QualityBreakdown;
  poseDeg: { yaw: number; pitch: number; roll: number };
  fitRmse: number;
  ttaApplied: boolean;
  ttaDiscrepancy: number | null;
  photosUsed: number;
  skippedReasons?: string[];
  skinRaw: SkinLabMetrics | null;
  empiricalCalibration?: EmpiricalCalibrationJson;
  overrideUncertaintyPts?: number;
  overrideConfidence?: number;
}): FullScoreReport {
  const presetUsed = params.preset ?? 'neutral';
  let table = getDefaultCalibration(presetUsed);
  if (params.empiricalCalibration) {
    table = applyEmpiricalCalibration(table, params.empiricalCalibration);
  }

  const eyesP = scorePillar('eyes', table.eyes, params.rawMetrics);
  const jawP = scorePillar('jawline', table.jawline, params.rawMetrics);
  const cheekP = scorePillar('cheekbones', table.cheekbones, params.rawMetrics);
  const symP = scorePillar('symmetry', table.symmetry, params.rawMetrics);

  const hasSkin =
    Number.isFinite(params.rawMetrics.texture) &&
    Number.isFinite(params.rawMetrics.blemishes);
  const skinNote = 'Lighting-sensitive CIELAB estimate — not medical or dermatological advice.';
  const skinP = hasSkin
    ? scorePillar('skin', table.skin, params.rawMetrics, skinNote)
    : { score: 0, metrics: [] };

  // Dynamic lighting gating: unused skin weight redistributes proportionally to the 4 geometry pillars
  const effSkinW = hasSkin ? PILLAR_WEIGHTS.skin * params.quality.lightingScore : 0;
  const geoTotal =
    PILLAR_WEIGHTS.eyes +
    PILLAR_WEIGHTS.jawline +
    PILLAR_WEIGHTS.cheekbones +
    PILLAR_WEIGHTS.symmetry;
  const geoScale = (1.0 - effSkinW) / geoTotal;

  const effW = {
    eyes: PILLAR_WEIGHTS.eyes * geoScale,
    jawline: PILLAR_WEIGHTS.jawline * geoScale,
    cheekbones: PILLAR_WEIGHTS.cheekbones * geoScale,
    symmetry: PILLAR_WEIGHTS.symmetry * geoScale,
    skin: effSkinW,
  };

  const rawOverall =
    eyesP.score * effW.eyes +
    jawP.score * effW.jawline +
    cheekP.score * effW.cheekbones +
    symP.score * effW.symmetry +
    skinP.score * effW.skin;

  const safeOverall = Number.isFinite(rawOverall) ? Math.min(100, Math.max(0, rawOverall)) : 0;
  const overall = round1(safeOverall);
  const overall10 = round1(safeOverall / 10);

  // Honest potential: ONLY simulate modifiable skin/soft-tissue/puffiness gains (bone structure locked)
  let uplift100 = 0;
  if (hasSkin && skinP.score < 85) {
    uplift100 += effW.skin * 0.50 * (85 - skinP.score);
  }
  const softMetric = symP.metrics.find((m) => m.key === 'soft_tissue_symmetry');
  if (softMetric && softMetric.score < 90) {
    uplift100 += effW.symmetry * softMetric.weight * 0.10 * (90 - softMetric.score);
  }
  const earMetric = eyesP.metrics.find((m) => m.key === 'eye_aspect_ratio');
  if (earMetric && earMetric.score < 90 && earMetric.rawValue < earMetric.mu) {
    uplift100 += effW.eyes * earMetric.weight * 0.10 * (90 - earMetric.score);
  }
  const clampedUplift10 = Math.min(1.2, Math.max(0, uplift100 / 10));
  const potential10 = round1(Math.min(10, overall10 + clampedUplift10));
  const potentialLabel =
    potential10 - overall10 < 0.15 ? 'Current baseline' : `+${round1(potential10 - overall10)} realistic`;

  const confidence = params.overrideConfidence ?? params.quality.confidence;
  const uncertaintyPts = params.overrideUncertaintyPts ?? params.quality.uncertaintyPts;

  return {
    overall,
    overall10,
    potential10,
    potentialLabel,
    presetUsed,
    confidence,
    uncertaintyPts,
    lowConfidence: confidence < 0.45,
    poseDeg: params.poseDeg,
    fitRmse: params.fitRmse,
    expressionWarnings: params.quality.expressionWarnings,
    poseWarnings: params.quality.poseWarnings,
    lightingWarnings: params.quality.lightingWarnings,
    ttaApplied: params.ttaApplied,
    ttaDiscrepancy: params.ttaDiscrepancy,
    photosUsed: params.photosUsed,
    skippedReasons: params.skippedReasons ?? [],
    quality: params.quality,
    pillars: {
      eyes: { id: 'eyes', score: round1(eyesP.score), effectiveWeight: effW.eyes, metrics: eyesP.metrics },
      jawline: { id: 'jawline', score: round1(jawP.score), effectiveWeight: effW.jawline, metrics: jawP.metrics },
      cheekbones: { id: 'cheekbones', score: round1(cheekP.score), effectiveWeight: effW.cheekbones, metrics: cheekP.metrics },
      symmetry: { id: 'symmetry', score: round1(symP.score), effectiveWeight: effW.symmetry, metrics: symP.metrics },
      skin: { id: 'skin', score: round1(skinP.score), effectiveWeight: effW.skin, metrics: skinP.metrics },
    },
    skinRaw: params.skinRaw,
    rawMetrics: params.rawMetrics,
  };
}

/**
 * Full 1..3 photo scoring pipeline using Procrustes 3D, optional mirror TTA,
 * CIELAB skin analysis, and median fusion.
 */
export async function analyzeFacePipeline(options: {
  canvases: HTMLCanvasElement[];
  detectSingleFace: (canvas: HTMLCanvasElement) => Promise<DetectResult | null>;
  preset?: StylingPreset;
  enableMirrorTta?: boolean;
  empiricalCalibration?: EmpiricalCalibrationJson;
}): Promise<{ report: FullScoreReport; primaryDetection: DetectResult }> {
  const {
    canvases,
    detectSingleFace,
    preset = 'neutral',
    enableMirrorTta = true,
    empiricalCalibration,
  } = options;

  if (canvases.length === 0) throw new Error('No image provided for analysis.');

  const validRuns: Array<{
    rawMetrics: Record<string, number>;
    quality: QualityBreakdown;
    poseDeg: { yaw: number; pitch: number; roll: number };
    fitRmse: number;
    ttaApplied: boolean;
    ttaDiscrepancy: number | null;
    skinRaw: SkinLabMetrics | null;
    det: DetectResult;
  }> = [];
  const skippedReasons: string[] = [];

  for (let i = 0; i < canvases.length; i++) {
    const canvas = canvases[i];
    const det = await detectSingleFace(canvas);
    if (!det || det.landmarks.length < 468) {
      skippedReasons.push(`Photo ${i + 1}: No single clear face detected`);
      continue;
    }

    const orig = alignFaceProcrustes(
      det.landmarks,
      CANONICAL_FACE_468,
      canvas.width,
      canvas.height,
      det.transformationMatrix4x4
    );
    let rawMetrics = extractRawGeometryMetrics(orig.qSpace);
    let ttaApplied = false;
    let ttaDiscrepancy: number | null = null;

    if (enableMirrorTta) {
      try {
        const mirroredCanvas = createMirroredCanvas(canvas);
        const detMirror = await detectSingleFace(mirroredCanvas);
        if (detMirror && detMirror.landmarks.length >= 468) {
          const unmirrored = unmirrorLandmarks(detMirror.landmarks, MIRROR_PAIR_468);
          const mirrorAligned = alignFaceProcrustes(
            unmirrored,
            CANONICAL_FACE_468,
            canvas.width,
            canvas.height
          );
          const mirrorMetrics = extractRawGeometryMetrics(mirrorAligned.qSpace);
          rawMetrics = averageMetricsRecord(rawMetrics, mirrorMetrics);
          ttaDiscrepancy = computeTtaDiscrepancy(orig, mirrorAligned);
          ttaApplied = true;
        }
      } catch {
        ttaApplied = false;
      }
    }

    const skinRaw = analyzeSkinLab(canvas, det.landmarks, MIRROR_PAIR_468);
    if (skinRaw) {
      rawMetrics.texture = skinRaw.texture;
      rawMetrics.blemishes = skinRaw.blemishes;
      rawMetrics.unevenness = skinRaw.unevenness;
      rawMetrics.underEye = skinRaw.underEye;
    }

    const imgStats = computeFaceImageStats(canvas, det.landmarks);
    let minY = 1;
    let maxY = 0;
    for (let k = 0; k < 468; k++) {
      const y = det.landmarks[k].y;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const quality = evaluateQualityConfidence({
      yawDeg: orig.yawDeg,
      pitchDeg: orig.pitchDeg,
      rollDeg: orig.rollDeg,
      blendshapes: det.blendshapes,
      sideLightDelta: skinRaw?.sideLightDelta ?? 0,
      sharpnessVar: imgStats.sharpnessVar,
      meanGray: imgStats.meanGray,
      clippedFrac: imgStats.clippedFrac,
      faceHeightFrac: Math.max(0, maxY - minY),
    });

    validRuns.push({
      rawMetrics,
      quality,
      poseDeg: { yaw: orig.yawDeg, pitch: orig.pitchDeg, roll: orig.rollDeg },
      fitRmse: orig.fitRmse,
      ttaApplied,
      ttaDiscrepancy,
      skinRaw,
      det,
    });
  }

  if (validRuns.length === 0) {
    throw new Error(skippedReasons.join('; ') || 'Could not detect a clear face in the photo(s).');
  }

  const primary = validRuns[0];
  if (validRuns.length === 1) {
    return {
      primaryDetection: primary.det,
      report: scoreFromRawMetrics({
        rawMetrics: primary.rawMetrics,
        preset,
        quality: primary.quality,
        poseDeg: primary.poseDeg,
        fitRmse: primary.fitRmse,
        ttaApplied: primary.ttaApplied,
        ttaDiscrepancy: primary.ttaDiscrepancy,
        photosUsed: 1,
        skippedReasons,
        skinRaw: primary.skinRaw,
        empiricalCalibration,
      }),
    };
  }

  const fused = fuseMultipleScans(
    validRuns.map((r) => ({ rawMetrics: r.rawMetrics, confidence: r.quality.confidence })),
    skippedReasons
  );
  const avgLighting =
    validRuns.reduce((s, r) => s + r.quality.lightingScore, 0) / validRuns.length;
  const fusedQuality: QualityBreakdown = {
    ...primary.quality,
    lightingScore: avgLighting,
    confidence: fused.fusedConfidence,
    uncertaintyPts: fused.fusedUncertaintyPts,
    lowConfidence: fused.fusedConfidence < 0.45,
  };
  return {
    primaryDetection: primary.det,
    report: scoreFromRawMetrics({
      rawMetrics: fused.fusedRawMetrics,
      preset,
      quality: fusedQuality,
      poseDeg: primary.poseDeg,
      fitRmse: primary.fitRmse,
      ttaApplied: validRuns.some((r) => r.ttaApplied),
      ttaDiscrepancy: primary.ttaDiscrepancy,
      photosUsed: fused.photosUsed,
      skippedReasons: fused.skippedReasons,
      skinRaw: primary.skinRaw,
      empiricalCalibration,
      overrideConfidence: fused.fusedConfidence,
      overrideUncertaintyPts: fused.fusedUncertaintyPts,
    }),
  };
}
```

### 5B. Adapt Existing Callers & Wire Minimal UI (`CaptureScreen.tsx` & `ResultsView.tsx`)
Inspect existing callers of `src/engine/` (`CaptureScreen.tsx`, `ResultsView.tsx`, `Progress`, `Routine`, `shareCard.ts`) and map/export thin adapter properties so no existing screen breaks. Keep the single-canvas landmark drawing aligned strictly to `primaryDetection.landmarks` from the original un-mirrored pass.
- `CaptureScreen.tsx` (preserving Midnight Navy UI, camera flip, and `imageLoader`):
  * Add a subtle pill toggle `Mirror Check (TTA)` (default `true`).
  * Add a `1 Photo` / `3 Photos` mode selector; in 3-Photo mode allow capturing/picking up to 3 photos, render crisp mini thumbnails with an `×` remove chip, and enable Analyze when `1..3` photos are queued.
- `ResultsView.tsx`:
  * Under the Hero Overall Score, display `Confidence XX% · ±X.X pts`, plus quiet glass chips for `TTA Active` (when `report.ttaApplied`) and `3-Photo Median` (when `report.photosUsed > 1`).
  * If `lowConfidence || expressionWarnings.length > 0 || poseWarnings.length > 0 || lightingWarnings.length > 0`, render a subtle Amber callout pill listing the exact warning(s) (`#FBBF24` on `rgba(245,158,11,0.14)`).
  * Bind every metric range bar strictly to `{ rawValue, mu, sigmaNeg, sigmaPos }` so the marker tracks the exact normalized position.
  * Keep gentle, wellness-focused phrasing automatically whenever `profile.age < 18`.
  * Keep `"Lighting-sensitive CIELAB estimate — not medical or dermatological advice."` on the Skin card.

### 5C. Create Strict Unit & Invariance Tests (`src/engine/scoringV2.test.ts`)
Create and pass this complete Vitest suite:
1. Canonical mesh orientation assertions: `CANONICAL_FACE_468.length === 468`, `CANONICAL_FACE_468[1].z > (CANONICAL_FACE_468[234].z + CANONICAL_FACE_468[454].z) / 2`, `CANONICAL_FACE_468[9].y > CANONICAL_FACE_468[152].y`, `CANONICAL_FACE_468[263].x > CANONICAL_FACE_468[33].x`.
2. Procrustes exactness & Euler recovery:
   * Apply combined rigid rotation `Rx(-12°) * Ry(+15°) * Rz(+18°)` + arbitrary translation & scale to `CANONICAL_FACE_468`, project into normalized `[0..1]` space across `1080×1920` and `1920×1080`.
   * Assert `Math.abs(matrixDet3(res.rotation) - 1) < 1e-6`, `res.fitRmse < 1e-4`, `yawDeg` within `±0.5°` of `15`, `pitchDeg` within `±0.5°` of `-12`, `rollDeg` within `±0.5°` of `18`.
   * Aspect-ratio invariance: `1080×1920` vs `1920×1080` -> `|Δoverall| <= 0.5`.
   * 2D roll invariance (`+12°` vs `-12°`) -> `|Δoverall| <= 1.5`.
   * Small 3D yaw resilience (`±10°`) -> `|Δoverall| <= 3.5` and `poseScore` drops measurably.
3. Mirror map & TTA roundtrip:
   * `MIRROR_PAIR_468.length === 468` and swaps `[33, 263]`, `[133, 362]`, `[129, 358]`, `[172, 397]`, `[234, 454]`, `[61, 291]`.
   * Flipping canonical `x -> 1 - x` and running `unmirrorLandmarks` recovers original canonical coordinates within `< 1e-2` RMS (note any tiny non-symmetric vertices in `canonical_face_model.obj` if present).
4. Gaussian–Cauchy exact checkpoints: `d=0.00 -> 100.0`, `d=0.50 -> 90.0`, `d=1.00 -> 67.1`, `d=1.25 -> 54.5`, `d=1.50 -> 42.8`, `d=2.00 -> 24.0`, `d=3.00 -> 6.45` (all within `±0.2`).
5. CIELAB skin-tone invariance & disjoint masks:
   * `rgbToLab(255, 255, 255)` -> `L≈100, |a|<1, |b|<1`; `rgbToLab(0, 0, 0)` -> `L≈0`.
   * Uniform patches in light (`#F1C27D`), medium (`#C68642`), and deep (`#5C3A21`) passed through `computeSkinMetricsFromLabArrays` produce `texture < 1e-3`, `blemishes === 0`, `unevenness < 1e-3`, `underEye === 0`.
   * Assert `!(CHEEK_IDX as readonly number[]).includes(118)`.
6. Monotonic asymmetry: perturbing right-side structural landmarks by `0.01 -> 0.03 -> 0.06 -> 0.10` IPD strictly decreases `structural_symmetry` score monotonically.
7. Multi-photo median outlier resistance: fusing 2 clean runs + 1 extreme outlier run yields fused metrics within `< 1%` of the clean runs and strictly smaller `fusedUncertaintyPts`.
8. Empirical calibration loader: `applyEmpiricalCalibration` overrides targets/lower thresholds from `face_score.py` JSON keys without mutating the default table.
9. Population spread & safety: 200 deterministic jittered faces centered at typical human variance (`~1.0–1.35 SD`) average between `50` and `62` (never inflated to `75+`, never flat `100`s). Degenerate/zero-area/extreme-outlier inputs never throw or return `NaN`/`Infinity`.

### 5D. Final Verification & Report
Run these commands in order and fix every error before finishing:

Terminal verification commands
```bash
npx tsc --noEmit
npx vitest run
npm run build
npx cap sync android
```

When finished, report:
- Every file created and modified across Phases 1–5
- Canonical mesh vertex count saved (must be 468) and confirmation that `MIRROR_PAIR_468` length is 468
- Exact Vitest summary (including the 200-face synthetic population mean & SD, plus `MIRROR_PAIR_468` involution check)
- Confirmation that camera flip, `imageLoader`, MediaPipe loading paths, Auth/Onboarding/Routine/Progress logic, and GitHub Actions workflows were NOT broken
- Reminder that `git push` was NOT run.