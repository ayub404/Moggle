/**
 * Optional hybrid module. Disabled by default; a developer can plug in a
 * server-side Vision API endpoint by assigning a custom adapter.
 */

export interface VisionAdviceRequest {
  image: ImageData;
  metrics: unknown;
}

export interface VisionAdviceResponse {
  commentary: string;
}

export interface VisionAdviceAdapter {
  analyze(request: VisionAdviceRequest): Promise<VisionAdviceResponse>;
}

export const visionAdvice: VisionAdviceAdapter | null = null;

/**
 * Optional AI advice adapter (Part 3 of the research spec).
 * Only abstract numeric metrics may be passed — never raw face images.
 */
export interface AdvicePayload {
  metrics: Record<string, number>;
  overallScore: number;
  scanConfidence: number;
}

export interface AdviceResponse {
  suggestions: Array<{ metric: string; text: string }>;
}

export type AdviceProvider = (payload: AdvicePayload) => Promise<AdviceResponse>;

export const adviceProvider: AdviceProvider | null = null;
