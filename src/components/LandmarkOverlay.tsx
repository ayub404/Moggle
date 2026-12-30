import { useEffect, useRef, useState } from 'react';
import { FaceLandmarker } from '@mediapipe/tasks-vision';
import { FACE_OVAL, IDX } from '../engine/landmarks';
import type { Landmarks } from '../engine/types';

export interface OverlayOptions {
  showMesh: boolean;
  showThirds: boolean;
  showSymmetry: boolean;
  showAngles: boolean;
}

/**
 * Renders the user's photo and the landmark overlay on one canvas.
 *
 * INVARIANT (do not break): the photo and every landmark are mapped through
 * ONE single rectangle -- (offsetX, offsetY, drawW, drawH) -- computed from
 * canvas.width/height and img.naturalWidth/Height with object-contain fit.
 * canvas.width/height are the fixed backing-store size (maxWidth x maxHeight);
 * never resize the canvas to the drawn image and then reuse letterbox
 * offsets computed against a different size -- that phantom offset is what
 * previously shifted the mesh off the face.
 */
export default function LandmarkOverlay({
  imageUrl,
  landmarks,
  options,
  maxWidth = 540,
  maxHeight = 720,
}: {
  imageUrl?: string;
  landmarks: Landmarks;
  options: OverlayOptions;
  maxWidth?: number;
  maxHeight?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!imageUrl) {
      setImg(null);
      return;
    }
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (!cancelled) setImg(image);
    };
    image.src = imageUrl;
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Fixed backing store; the photo is letterboxed INSIDE it. Every drawing
    // below (photo + landmarks) uses this one rectangle and nothing else.
    canvas.width = maxWidth;
    canvas.height = maxHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Fit image inside canvas while preserving aspect ratio (no cropping).
    // Fallback (image not loaded yet): the full canvas, offset (0, 0).
    let drawW = canvas.width;
    let drawH = canvas.height;
    let offsetX = 0;
    let offsetY = 0;
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const scale = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
      drawW = img.naturalWidth * scale;
      drawH = img.naturalHeight * scale;
      offsetX = (canvas.width - drawW) / 2;
      offsetY = (canvas.height - drawH) / 2;

      // 1. Photo first, at the exact rect the landmarks will use.
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    }

    if (!landmarks || landmarks.length < 2) return;

    // Normalized landmark -> pixel coordinate in the SAME rect as the photo.
    const toPx = (p: { x: number; y: number }) => ({
      x: offsetX + p.x * drawW,
      y: offsetY + p.y * drawH,
    });

    // Face bounding box (forehead 10 -> chin 152 vertically, oval horizontally).
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const idx of FACE_OVAL) {
      const p = landmarks[idx];
      if (!p) continue;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    if (landmarks[IDX.FOREHEAD_TOP]) minY = Math.min(minY, landmarks[IDX.FOREHEAD_TOP].y);
    if (landmarks[IDX.CHIN]) maxY = Math.max(maxY, landmarks[IDX.CHIN].y);
    const face = Number.isFinite(minX)
      ? {
          left: offsetX + minX * drawW,
          right: offsetX + maxX * drawW,
          top: offsetY + minY * drawH,
          bottom: offsetY + maxY * drawH,
        }
      : null;

    // 2. Face mesh (478-point MediaPipe tesselation, with oval fallback).
    if (options.showMesh) {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
      ctx.lineWidth = 0.8;
      const connections = FaceLandmarker.FACE_LANDMARKS_TESSELATION;
      if (connections && connections.length > 0) {
        ctx.beginPath();
        for (const c of connections) {
          const a = landmarks[c.start];
          const b = landmarks[c.end];
          if (!a || !b) continue;
          const pa = toPx(a);
          const pb = toPx(b);
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
        }
        ctx.stroke();
      } else {
        ctx.beginPath();
        FACE_OVAL.forEach((idx, i) => {
          const p = landmarks[idx];
          if (!p) return;
          const q = toPx(p);
          if (i === 0) ctx.moveTo(q.x, q.y);
          else ctx.lineTo(q.x, q.y);
        });
        ctx.closePath();
        ctx.stroke();
      }
    }

    // 3. Horizontal facial thirds / fifths lines — clipped strictly to face bbox.
    if (options.showThirds && face) {
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.6)';
      ctx.lineWidth = 1;
      for (const f of [0.2, 1 / 3, 0.4, 0.6, 2 / 3, 0.8]) {
        const y = face.top + (face.bottom - face.top) * f;
        ctx.beginPath();
        ctx.moveTo(face.left, y);
        ctx.lineTo(face.right, y);
        ctx.stroke();
      }
    }

    // 4. Symmetry midline — clipped strictly to face bbox (forehead 10 -> chin 152).
    if (options.showSymmetry && face && landmarks[IDX.GLABELLA]) {
      const x = toPx(landmarks[IDX.GLABELLA]).x;
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, face.top);
      ctx.lineTo(x, face.bottom);
      ctx.stroke();
    }

    // 5. Angle guides: rays from eye centers to eye corners.
    if (options.showAngles) {
      const eyePairs: Array<[number, number]> = [
        [IDX.LEFT_EYE_OUTER, IDX.LEFT_EYE_INNER],
        [IDX.RIGHT_EYE_OUTER, IDX.RIGHT_EYE_INNER],
      ];
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.lineWidth = 1;
      for (const [outerI, innerI] of eyePairs) {
        const outer = landmarks[outerI];
        const inner = landmarks[innerI];
        if (!outer || !inner) continue;
        const center = { x: (outer.x + inner.x) / 2, y: (outer.y + inner.y) / 2 };
        for (const p of [outer, inner]) {
          const a = toPx(center);
          const b = toPx(p);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
  }, [img, landmarks, options, maxWidth, maxHeight]);

  // width/height attributes = backing store, so CSS `w-full h-auto` only
  // scales the whole canvas uniformly and cannot separate photo from mesh.
  return (
    <canvas
      ref={canvasRef}
      width={maxWidth}
      height={maxHeight}
      className="h-auto w-full rounded-2xl border border-white/10"
    />
  );
}
