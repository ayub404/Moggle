/// <reference types="vite/client" />
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  initFaceLandmarker,
  detectForVideoFrame,
  closeFaceLandmarker,
  toLandmarkPoints,
} from '../vision/faceLandmarker';
import { analyzeQuality } from '../engine/quality';
import { estimatePose } from '../engine/pose';
import { analyzeFace } from '../engine/analyzeFace';
import { newScanId, persistScan, type ScanResult } from '../scan';
import { getMirrorTta } from '../services/preferences';
import {
  drawNormalizedFrame,
  mapLandmarksToFrame,
  platformPreMirrorsFrontCamera,
} from '../vision/cameraFrame';
import type { Landmarks } from '../engine/types';

const VIEWFINDER_ASPECT = 3 / 4;
const MIN_LUM_SCORE = 0.5;
const MIN_FOCUS_SCORE = 0.1;
const MAX_FRONTAL_DEG = 15;

/**
 * Android WebView hands back a platform-mirrored front stream; cancel that
 * mirror once in the shared frame pipeline so preview and saved photo both
 * display the natural, non-mirrored orientation (no CSS flip, no double flip).
 */
const CANCEL_PLATFORM_MIRROR =
  typeof navigator !== 'undefined' && platformPreMirrorsFrontCamera(navigator.userAgent);

interface GateState {
  status: 'idle' | 'checking' | 'ready' | 'error';
  message: string;
}

type Phase = 'camera' | 'analyzing' | 'error';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unreadable image'));
    img.src = src;
  });
}

function drawToDataUrl(source: CanvasImageSource, width: number, height: number): string {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  c.getContext('2d')!.drawImage(source, 0, 0);
  return c.toDataURL('image/png');
}

export default function CaptureScreen({ onCapture, onClose }: { onCapture: (r: ScanResult) => void; onClose?: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lmRef = useRef<Landmarks>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const busyRef = useRef(false);
  const [cameraSession, setCameraSession] = useState(0);
  const [phase, setPhase] = useState<Phase>('camera');
  const [gate, setGate] = useState<GateState>({ status: 'idle', message: 'Connecting camera…' });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      // Always stop prior tracks before opening a new stream.
      stopCamera();
      setGate({ status: 'idle', message: 'Connecting camera…' });
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera not supported');
        // Front camera only, soft ideal hints so laptops/emulators still open.
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'user' },
            width: { ideal: 720 },
            height: { ideal: 960 },
            aspectRatio: { ideal: 3 / 4 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        await new Promise<void>((resolve) => {
          if (video.readyState >= 1 && video.videoWidth > 0) resolve();
          else video.addEventListener('loadedmetadata', () => resolve(), { once: true });
        });
        if (cancelled) return;
        await initFaceLandmarker();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const loop = () => {
          if (cancelled) return;
          if (video.readyState >= 2) {
            const crop = drawNormalizedFrame(video, canvas, VIEWFINDER_ASPECT, CANCEL_PLATFORM_MIRROR);
            const det = crop ? detectForVideoFrame(video) : null;
            if (crop && det && det.landmarks.length > 0) {
              const lm = mapLandmarksToFrame(
                toLandmarkPoints(det.landmarks),
                video.videoWidth,
                video.videoHeight,
                crop,
                CANCEL_PLATFORM_MIRROR,
              );
              lmRef.current = lm;
              const imageData = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
              const quality = analyzeQuality(imageData, lm);
              const pose = estimatePose(lm);
              const poseOk =
                pose !== null &&
                Math.abs(pose.yawDeg) <= MAX_FRONTAL_DEG &&
                Math.abs(pose.pitchDeg) <= MAX_FRONTAL_DEG;
              const ok =
                quality.sLum >= MIN_LUM_SCORE &&
                quality.sFocus >= MIN_FOCUS_SCORE &&
                poseOk;
              setGate({ status: ok ? 'ready' : 'checking', message: ok ? 'Ready' : 'Adjusting…' });
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        loop();
      } catch (e) {
        if (!cancelled) {
          const name = e instanceof DOMException ? e.name : '';
          const message =
            name === 'NotAllowedError' || name === 'SecurityError'
              ? 'Camera permission is blocked. Allow camera access or upload a front photo instead.'
              : name === 'NotFoundError' || name === 'OverconstrainedError'
                ? 'No front camera is available on this device. Upload a front photo instead.'
                : name === 'NotReadableError'
                  ? 'The camera is busy in another app. Close it and retry, or upload a photo instead.'
                  : 'Could not start the camera. Check permissions and retry, or upload a photo instead.';
          setGate({ status: 'error', message });
        }
      }
    }
    start();
    return () => {
      cancelled = true;
      stopCamera();
      closeFaceLandmarker();
    };
  }, [cameraSession, stopCamera]);

  const finishAnalysis = useCallback(
    async ({ dataUrl, image }: { dataUrl: string; image: HTMLImageElement }) => {
      if (busyRef.current) return;
      busyRef.current = true;
      stopCamera();
      setPhase('analyzing');
      setErrorMessage(null);
      try {
        const analysis = await analyzeFace(image, {
          // Hidden accuracy pass: mirror-TTA runs inside the scoring engine only.
          enableMirrorTta: getMirrorTta(),
        });
        if ('code' in analysis) {
          setErrorMessage(analysis.message === 'MULTIPLE_FACES' ? 'Multiple faces detected — use a photo with one clear face' : analysis.message);
          setPhase('error');
          return;
        }
        const result: ScanResult = {
          id: newScanId(),
          createdAt: Date.now(),
          imageDataUrl: dataUrl,
          metrics: analysis.metrics,
          landmarks: analysis.landmarks,
          skin: analysis.skin,
          tips: analysis.tips,
          confidence: analysis.confidence,
          pose: analysis.pose,
          quality: analysis.quality,
          warnings: analysis.warnings,
          report: analysis.report,
        };
        await persistScan(result);
        onCapture(result);
      } catch (e) {
        setErrorMessage(e instanceof Error ? e.message : String(e));
        setPhase('error');
      } finally {
        busyRef.current = false;
      }
    },
    [onCapture, stopCamera],
  );

  const capture = useCallback(async () => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    const crop = canvas && video && video.readyState >= 2
      ? drawNormalizedFrame(video, canvas, VIEWFINDER_ASPECT, CANCEL_PLATFORM_MIRROR)
      : null;
    if (!canvas || !crop) {
      stopCamera();
      setErrorMessage('Camera frame not available — please upload a front photo instead.');
      setPhase('error');
      return;
    }
    const dataUrl = canvas.toDataURL('image/png');
    let img: HTMLImageElement;
    try {
      img = await loadImage(dataUrl);
    } catch (e) {
      stopCamera();
      setErrorMessage(e instanceof Error ? e.message : String(e));
      setPhase('error');
      return;
    }
    setPreviewUrl(dataUrl);
    await finishAnalysis({ dataUrl, image: img });
  }, [finishAnalysis, stopCamera]);

  const onFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      stopCamera();
      setGate({ status: 'idle', message: 'Preparing photo…' });
      let img: HTMLImageElement;
      let dataUrl: string;
      try {
        // Decode with EXIF orientation honored so uploaded photos are always upright.
        if (typeof createImageBitmap === 'function') {
          const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
          dataUrl = drawToDataUrl(bitmap, bitmap.width, bitmap.height);
          bitmap.close();
          img = await loadImage(dataUrl);
        } else {
          const url = URL.createObjectURL(file);
          try {
            const raw = await loadImage(url);
            dataUrl = drawToDataUrl(raw, raw.naturalWidth, raw.naturalHeight);
            img = await loadImage(dataUrl);
          } finally {
            URL.revokeObjectURL(url);
          }
        }
      } catch (err) {
        stopCamera();
        setErrorMessage(err instanceof Error ? err.message : String(err));
        setPhase('error');
        return;
      }
      setPreviewUrl(dataUrl);
      await finishAnalysis({ dataUrl, image: img });
    },
    [finishAnalysis, stopCamera],
  );

  const retry = useCallback(() => {
    busyRef.current = false;
    setErrorMessage(null);
    setPreviewUrl(null);
    setGate({ status: 'idle', message: 'Connecting camera…' });
    setPhase('camera');
    setCameraSession((s) => s + 1);
  }, []);

  const close = useCallback(() => {
    stopCamera();
    onClose?.();
  }, [onClose, stopCamera]);

  if (phase === 'analyzing') {
    return (
      <div className="moggle-atmosphere flex min-h-[60dvh] flex-col items-center justify-center gap-5 rounded-3xl px-6 pt-4 text-center text-white">
        {previewUrl && (
          <img src={previewUrl} alt="Photo being analyzed" className="max-h-72 w-auto rounded-2xl border border-white/15 object-cover" />
        )}
        <div className="h-10 w-10 rounded-full border-4 border-white/20 border-t-[#A78BFA]" />
        <div>
          <h1 className="text-xl font-bold">Analyzing face...</h1>
          <p className="mt-1 text-sm text-[#CBD5E1]/80">100% on-device • Photos never leave your phone</p>
        </div>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="moggle-atmosphere flex min-h-[60dvh] flex-col justify-center space-y-5 rounded-3xl px-6 pt-8 text-white">
        <h1 className="text-2xl font-bold">Could not analyze photo</h1>
        <div role="alert" className="rounded-xl border border-rose/50 bg-rose/15 p-4 text-sm text-rose">
          {errorMessage ?? 'Unknown error'}
        </div>
        <button type="button" onClick={retry} className="moggle-btn-primary w-full px-6 py-4 text-base">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div
      className="relative flex min-h-[calc(100dvh-4.5rem)] flex-col items-center justify-between rounded-3xl border border-white/10 bg-[#070B14]/75 px-5 text-white backdrop-blur-md"
      style={{ paddingTop: 'max(env(safe-area-inset-top), 1rem)', paddingBottom: 'max(env(safe-area-inset-bottom), 7rem)' }}
    >
      {/* Minimal top bar: close + short hint only */}
      <div className="flex w-full max-w-[300px] items-center justify-between">
        <button
          type="button"
          onClick={close}
          aria-label="Close camera"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white active:opacity-70"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <p className="text-sm font-semibold tracking-tight text-white/90">Center your face</p>
        <span className="h-10 w-10" aria-hidden="true" />
      </div>

      {/* Compact face-only viewfinder: fixed 3:4 portrait, no animations, no CSS transforms */}
      <div className="relative my-5 aspect-[3/4] w-full max-w-[260px] overflow-hidden rounded-3xl border border-white/10 bg-[#0B1120] sm:max-w-[280px]">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
        {/* Single normalized frame: same non-mirrored pixels shown in preview and saved on capture */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Subtle static framing guide */}
        <div className="pointer-events-none absolute inset-x-[13%] inset-y-[9%] rounded-[50%] border border-dashed border-white/30" />
        <div className="pointer-events-none absolute left-4 top-4 h-5 w-5 border-l border-t border-white/30" />
        <div className="pointer-events-none absolute right-4 top-4 h-5 w-5 border-r border-t border-white/30" />
        <div className="pointer-events-none absolute bottom-4 left-4 h-5 w-5 border-b border-l border-white/30" />
        <div className="pointer-events-none absolute bottom-4 right-4 h-5 w-5 border-b border-r border-white/30" />
      </div>

      {/* Status + real-world camera control bar */}
      <div className="w-full max-w-[280px] space-y-3">
        <p className="min-h-[1rem] text-center text-xs font-medium text-white/60" aria-live="polite">
          {gate.status === 'error' ? '' : gate.message}
        </p>
        {gate.status === 'error' && (
          <div role="alert" className="rounded-xl border border-rose/50 bg-rose/15 p-3 text-xs text-rose">
            {gate.message}
          </div>
        )}
        <div className="grid grid-cols-3 items-center">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Upload photo"
            className="flex h-11 w-11 items-center justify-center justify-self-start rounded-full border border-white/15 bg-white/10 text-white active:opacity-70"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="8.5" cy="9.5" r="1.5" />
              <path d="M21 15l-4.5-4.5L7 20" />
            </svg>
          </button>
          <button
            type="button"
            onClick={capture}
            aria-label="Capture photo"
            className="flex h-16 w-16 items-center justify-center justify-self-center rounded-full border-[3px] border-white/70 bg-white/10 active:opacity-70"
          >
            <span className="block h-12 w-12 rounded-full bg-white" />
          </button>
          <span className="h-11 w-11 justify-self-end" aria-hidden="true" />
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
      </div>
    </div>
  );
}
