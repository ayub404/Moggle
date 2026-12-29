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
