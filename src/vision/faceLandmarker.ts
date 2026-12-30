import {
  FaceLandmarker,
  FilesetResolver,
  type FaceLandmarker as FaceLandmarkerTask,
  type FaceLandmarkerResult,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import type { Landmarks } from '../engine/types';

let task: FaceLandmarkerTask | null = null;

export interface Detection {
  landmarks: NormalizedLandmark[];
  result: FaceLandmarkerResult;
}

function toLandmarks(result: FaceLandmarkerResult): NormalizedLandmark[] {
  if (result.faceLandmarks.length === 0) return [];
  return result.faceLandmarks[0];
}

// Local assets first (dev server / Capacitor WebView serve `public/` at the
// root), then CDN — same fallback strategy as engine/landmarker.ts, so the
// standalone single-file HTML build (facemetric.html) works from file:// too.
const CDN_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm';
const CDN_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';

/** Initialize the MediaPipe FaceLandmarker (WASM + model). Must be called once. */
export async function initFaceLandmarker(): Promise<void> {
  if (task) return;
  const attempts: Array<{ wasmBase: string; modelAssetPath: string }> = [
    { wasmBase: '/wasm', modelAssetPath: '/models/face_landmarker.task' },
    { wasmBase: CDN_WASM, modelAssetPath: CDN_MODEL },
  ];
  let lastErr: unknown = null;
  for (const attempt of attempts) {
    try {
      const wasmFileset = await FilesetResolver.forVisionTasks(attempt.wasmBase);
      task = await FaceLandmarker.createFromOptions(wasmFileset, {
        baseOptions: { modelAssetPath: attempt.modelAssetPath },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
      return;
    } catch (e) {
      lastErr = e;
      console.warn(`[FaceMetric] FaceLandmarker init failed @ ${attempt.wasmBase}, trying next`, e);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Failed to initialize FaceLandmarker');
}

/** Detect on a single image (canvas, image element, video frame, or blob URL). */
type DetectImage = Parameters<FaceLandmarkerTask['detect']>[0];

export function detectOnImage(image: DetectImage): Detection | null {
  if (!task) return null;
  const result = task.detect(image);
  if (result.faceLandmarks.length === 0) return null;
  return { landmarks: toLandmarks(result), result };
}

/** Detect on a video frame (e.g. from a live video element). */
export function detectForVideoFrame(video: HTMLVideoElement): Detection | null {
  if (!task) return null;
  const result = task.detectForVideo(video, performance.now());
  if (result.faceLandmarks.length === 0) return null;
  return { landmarks: toLandmarks(result), result };
}

/** Convert MediaPipe normalized landmarks (478) to our Point3[] shape. */
export function toLandmarkPoints(landmarks: NormalizedLandmark[]): Landmarks {
  return landmarks.map((l) => ({ x: l.x, y: l.y, z: l.z }));
}

export function closeFaceLandmarker(): void {
  task?.close();
  task = null;
}
