import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LandmarkOverlay from '../LandmarkOverlay';
import type { Landmarks } from '../../engine/types';

vi.mock('@mediapipe/tasks-vision', () => ({
  FaceLandmarker: {
    FACE_LANDMARKS_TESSELATION: [{ start: 0, end: 1 }],
  },
}));

type Call = ['drawImage' | 'moveTo' | 'lineTo', ...number[]];

/** Every landmark sits at the same normalized point, so every mesh vertex
 *  must land on exactly one pixel: offset + point * drawnSize. */
const landmarks: Landmarks = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.25, z: 0 }));
const options = { showMesh: true, showThirds: false, showSymmetry: false, showAngles: false };

let calls: Call[] = [];
let imgW = 1200;
let imgH = 800;

class FakeImage {
  naturalWidth = imgW;
  naturalHeight = imgH;
  onload: (() => void) | null = null;
  set src(_v: string) {
    // onload is assigned before src, mirroring the component.
    queueMicrotask(() => this.onload?.());
  }
}

beforeEach(() => {
  calls = [];
  const ctx = {
    clearRect: vi.fn(),
    drawImage: vi.fn((..._a: unknown[]) => {
      const [, x, y, w, h] = _a as [unknown, number, number, number, number];
      calls.push(['drawImage', x, y, w, h]);
    }),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    stroke: vi.fn(),
    moveTo: vi.fn((x: number, y: number) => calls.push(['moveTo', x, y])),
    lineTo: vi.fn((x: number, y: number) => calls.push(['lineTo', x, y])),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  vi.stubGlobal('Image', FakeImage);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function renderAndSettle(width: number, height: number) {
  imgW = width;
  imgH = height;
  render(<LandmarkOverlay imageUrl="data:fake" landmarks={landmarks} options={options} />);
  await waitFor(() => expect(calls.some((c) => c[0] === 'drawImage')).toBe(true));
  // Only vertices drawn after the (final) photo draw belong to the aligned frame.
  const lastPhoto = [...calls].reverse().findIndex((c) => c[0] === 'drawImage');
  return calls.slice(calls.length - 1 - lastPhoto);
}

describe('LandmarkOverlay photo/landmark alignment', () => {
  it('landscape photo: mesh uses the letterbox offset, not a phantom one', async () => {
    // 540x720 canvas, 1200x800 image: scale 0.45, drawn 540x360 at (0, 180).
    // Landmark (0.5, 0.25) -> (270, 180 + 90) = (270, 270). The old bug added
    // offsetY to the mesh but drew the photo at y=0, shifting it by +180.
    const frame = await renderAndSettle(1200, 800);
    expect(frame[0]).toEqual(['drawImage', 0, 180, 540, 360]);
    const vertices = frame.filter((c) => c[0] !== 'drawImage');
    expect(vertices.length).toBeGreaterThan(0);
    for (const v of vertices) expect(v.slice(1)).toEqual([270, 270]);
  });

  it('tall portrait photo: mesh is offset horizontally by the same rect', async () => {
    // 600x1200 image: scale 0.6, drawn 360x720 at (90, 0).
    // Landmark (0.5, 0.25) -> (90 + 180, 180) = (270, 180).
    const frame = await renderAndSettle(600, 1200);
    expect(frame[0]).toEqual(['drawImage', 90, 0, 360, 720]);
    const vertices = frame.filter((c) => c[0] !== 'drawImage');
    expect(vertices.length).toBeGreaterThan(0);
    for (const v of vertices) expect(v.slice(1)).toEqual([270, 180]);
  });
});
