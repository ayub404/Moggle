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
