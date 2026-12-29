import type { FaceMetrics, Landmarks, Pose, QualityReport } from './engine/types';
import type { SkinClarityResult } from './engine/skinHeuristics';
import { saveScan } from './services/storage';

export interface ScanResult {
  id: string;
  createdAt: number;
  /** Data URL of the captured/uploaded photo (local only). */
  imageDataUrl?: string;
  metrics: FaceMetrics;
  landmarks?: Landmarks;
  skin?: SkinClarityResult | null;
  tips: string[];
  confidence: number;
  pose?: Pose | null;
  quality?: QualityReport | null;
  warnings?: string[];
}

export async function persistScan(result: ScanResult): Promise<void> {
  await saveScan(result);
}

export function newScanId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
