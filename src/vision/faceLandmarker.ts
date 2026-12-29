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

/** Initialize the MediaPipe FaceLandmarker (WASM + model). Must be called once. */
export async function initFaceLandmarker(): Promise<void> {
  if (task) return;
  const wasmFileset = await FilesetResolver.forVisionTasks('/wasm');
  task = await FaceLandmarker.createFromOptions(wasmFileset, {
    baseOptions: { modelAssetPath: '/models/face_landmarker.task' },
    runningMode: 'VIDEO',
    numFaces: 1,
  });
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
