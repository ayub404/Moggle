import {
  FaceLandmarker,
  FilesetResolver,
  type FaceLandmarker as FaceLandmarkerTask,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import type { BlendshapeCategory } from './confidence';

const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';

const LOCAL_WASM = '/wasm';
const LOCAL_MODEL = '/models/face_landmarker.task';

let task: FaceLandmarkerTask | null = null;
let initPromise: Promise<void> | null = null;

interface CreateOptions {
  delegate: 'GPU' | 'CPU';
  wasmBase: string;
  modelAssetPath: string;
}

async function createTask(opts: CreateOptions): Promise<FaceLandmarkerTask> {
  console.log(`[FaceMetric] Loading wasm from ${opts.wasmBase}`);
  const wasmFileset = await FilesetResolver.forVisionTasks(opts.wasmBase);
  return await FaceLandmarker.createFromOptions(wasmFileset, {
    baseOptions: { modelAssetPath: opts.modelAssetPath, delegate: opts.delegate },
    runningMode: 'IMAGE',
    numFaces: 2,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });
}

/** Try local assets first, then CDN (GPU then CPU for each source). */
async function tryCreate(delegate: 'GPU' | 'CPU', wasmBase: string, modelAssetPath: string): Promise<FaceLandmarkerTask> {
  return await createTask({ delegate, wasmBase, modelAssetPath });
}

async function initLandmarkerTask(): Promise<FaceLandmarkerTask> {
  const attempts: CreateOptions[] = [
    { delegate: 'GPU', wasmBase: LOCAL_WASM, modelAssetPath: LOCAL_MODEL },
    { delegate: 'CPU', wasmBase: LOCAL_WASM, modelAssetPath: LOCAL_MODEL },
    { delegate: 'GPU', wasmBase: WASM_BASE, modelAssetPath: MODEL_URL },
    { delegate: 'CPU', wasmBase: WASM_BASE, modelAssetPath: MODEL_URL },
  ];
  let lastErr: unknown = null;
  for (const attempt of attempts) {
    try {
      return await tryCreate(attempt.delegate, attempt.wasmBase, attempt.modelAssetPath);
    } catch (e) {
      lastErr = e;
      console.warn(`[FaceMetric] Failed with ${attempt.delegate} @ ${attempt.wasmBase}, trying next`, e);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Failed to initialize FaceLandmarker');
}

/** Lazily initialize the FaceLandmarker task (local first, CDN fallback). */
export function initLandmarker(): Promise<void> {
  if (task) return Promise.resolve();
  if (!initPromise) {
    console.log('[FaceMetric] Loading model...');
    initPromise = initLandmarkerTask()
      .then((t) => {
        task = t;
      })
      .catch((e) => {
        initPromise = null;
        throw e;
      });
  }
  return initPromise;
}

/** Full detection output: landmarks, 4x4 pose matrix, blendshapes, face count. */
export interface DetectionResult {
  landmarks: NormalizedLandmark[];
  matrix: number[] | null;
  blendshapes: Record<string, number>;
  blendshapeCategories: BlendshapeCategory[];
  faceCount: number;
}

export async function detectImageDetailed(
  image: HTMLImageElement | HTMLCanvasElement,
): Promise<DetectionResult> {
  await initLandmarker();
  if (!task) throw new Error('Landmarker not initialized');
  console.log('[FaceMetric] Running detection...');
  const result = task.detect(image);
  const faceCount = result.faceLandmarks.length;
  if (faceCount === 0) throw new Error('NO_FACE');
  if (faceCount > 1) throw new Error('MULTIPLE_FACES');
  const blendshapes: Record<string, number> = {};
  const blendshapeCategories: BlendshapeCategory[] = [];
  for (const c of result.faceBlendshapes?.[0]?.categories ?? []) {
    blendshapes[c.categoryName] = c.score;
    blendshapeCategories.push({ categoryName: c.categoryName, score: c.score });
  }
  console.log('[FaceMetric] Analysis complete');
  return {
    landmarks: result.faceLandmarks[0],
    matrix: result.facialTransformationMatrixes?.[0]?.data ?? null,
    blendshapes,
    blendshapeCategories,
    faceCount,
  };
}

/** Detect on a single image (HTMLImageElement or HTMLCanvasElement). Throws if no face. */
export async function detectImage(
  image: HTMLImageElement | HTMLCanvasElement,
): Promise<NormalizedLandmark[]> {
  return (await detectImageDetailed(image)).landmarks;
}
