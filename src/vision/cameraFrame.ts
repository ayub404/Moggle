/**
 * Single shared camera-frame normalization for preview, analysis, and capture.
 *
 * Android WebView / Chrome Android deliver the front-camera sensor stream
 * already horizontally flipped by the platform (a "mirror selfie" view).
 * Desktop webcams and iOS WKWebView deliver the unflipped sensor stream.
 * We cancel the platform's pre-mirror once at the frame source so the preview
 * and saved photo both show the natural, non-mirrored orientation (how other
 * people see you), with no CSS mirroring and no double flips.
 */
import type { Landmarks } from '../engine/types';

export interface FrameCrop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  w: number;
  h: number;
}

/** Android WebView exposes a hardware-mirrored front-camera stream. */
export function platformPreMirrorsFrontCamera(userAgent: string): boolean {
  return /Android/i.test(userAgent);
}

/** Center-crop the raw video frame to the exact 3:4 portrait viewfinder. */
export function computeFrameCrop(vw: number, vh: number, aspect: number): FrameCrop | null {
  if (!Number.isFinite(vw) || !Number.isFinite(vh) || vw <= 0 || vh <= 0 || !Number.isFinite(aspect) || aspect <= 0) {
    return null;
  }
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  const sourceAspect = vw / vh;
  if (sourceAspect > aspect) {
    sw = vh * aspect;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / aspect;
    sy = (vh - sh) / 2;
  }
  return { sx, sy, sw, sh, w: Math.max(1, Math.round(sw)), h: Math.max(1, Math.round(sh)) };
}

/** Draw one normalized (upright, non-mirrored output) video frame into a canvas. */
export function drawNormalizedFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  aspect: number,
  cancelPlatformMirror: boolean,
): FrameCrop | null {
  const crop = computeFrameCrop(video.videoWidth, video.videoHeight, aspect);
  if (!crop) return null;
  if (canvas.width !== crop.w || canvas.height !== crop.h) {
    canvas.width = crop.w;
    canvas.height = crop.h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  if (cancelPlatformMirror) {
    // Cancels the platform's pre-mirror exactly once; the resulting bitmap is non-mirrored.
    ctx.setTransform(-1, 0, 0, 1, canvas.width, 0);
  } else {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ctx.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, crop.w, crop.h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return crop;
}

/** Map raw video-space normalized landmarks into the cropped, normalized frame. */
export function mapLandmarksToFrame(
  landmarks: Landmarks,
  videoWidth: number,
  videoHeight: number,
  crop: FrameCrop,
  cancelPlatformMirror: boolean,
): Landmarks {
  return landmarks.map((p) => {
    const x = ((p.x * videoWidth - crop.sx) / crop.sw);
    const y = ((p.y * videoHeight - crop.sy) / crop.sh);
    return {
      x: cancelPlatformMirror ? 1 - x : x,
      y,
      z: cancelPlatformMirror ? -p.z : p.z,
    };
  });
}
