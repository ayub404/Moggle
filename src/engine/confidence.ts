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
