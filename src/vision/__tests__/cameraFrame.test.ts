import { describe, expect, it, vi } from 'vitest';
import {
  computeFrameCrop,
  drawNormalizedFrame,
  mapLandmarksToFrame,
  platformPreMirrorsFrontCamera,
} from '../cameraFrame';

describe('cameraFrame normalization', () => {
  it('detects Android WebView pre-mirrored front streams only on Android', () => {
    expect(platformPreMirrorsFrontCamera('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile')).toBe(true);
    expect(platformPreMirrorsFrontCamera('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(false);
    expect(platformPreMirrorsFrontCamera('Mozilla/5.0 (X11; Linux x86_64) Chrome/120')).toBe(false);
  });

  it('center-crops any stream to the 3:4 portrait frame', () => {
    expect(computeFrameCrop(720, 960, 3 / 4)).toEqual({ sx: 0, sy: 0, sw: 720, sh: 960, w: 720, h: 960 });
    const wide = computeFrameCrop(1280, 720, 3 / 4)!;
    expect(wide.w).toBe(540);
    expect(wide.h).toBe(720);
    expect(wide.sx).toBeCloseTo(370);
    expect(wide.sy).toBe(0);
    const tall = computeFrameCrop(720, 1280, 3 / 4)!;
    expect(tall.w).toBe(720);
    expect(tall.h).toBe(960);
    expect(tall.sy).toBeCloseTo(160);
    expect(computeFrameCrop(0, 0, 3 / 4)).toBeNull();
  });

  it('cancels the platform mirror exactly once in the shared frame pipeline', () => {
    const drawImage = vi.fn();
    const setTransform = vi.fn();
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage, setTransform }),
    } as unknown as HTMLCanvasElement;
    const video = { videoWidth: 720, videoHeight: 960 } as HTMLVideoElement;

    const crop = drawNormalizedFrame(video, canvas, 3 / 4, true);
    expect(crop?.w).toBe(720);
    expect(setTransform).toHaveBeenNthCalledWith(1, -1, 0, 0, 1, 720, 0);
    expect(setTransform).toHaveBeenNthCalledWith(2, 1, 0, 0, 1, 0, 0);
    expect(drawImage).toHaveBeenCalledTimes(1);

    setTransform.mockClear();
    drawNormalizedFrame(video, canvas, 3 / 4, false);
    expect(setTransform).toHaveBeenNthCalledWith(1, 1, 0, 0, 1, 0, 0);
  });

  it('maps landmarks from raw video coordinates into the normalized frame', () => {
    const crop = { sx: 100, sy: 0, sw: 540, sh: 720, w: 540, h: 720 };
    const lm = [{ x: 0.5, y: 0.5, z: 0.2 }];
    // Pixel x = 0.5 * 1280 = 640, crop x = (640 - 100)/540 = 1
    const mirrored = mapLandmarksToFrame(lm, 1280, 720, crop, true);
    expect(mirrored[0].x).toBe(0);
    expect(mirrored[0].y).toBeCloseTo(0.5);
    expect(mirrored[0].z).toBeCloseTo(-0.2);
    const direct = mapLandmarksToFrame(lm, 1280, 720, crop, false);
    expect(direct[0].x).toBeCloseTo(1);
    expect(direct[0].z).toBeCloseTo(0.2);
  });
});
