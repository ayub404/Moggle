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
import type { Landmarks } from '../engine/types';

/**
 * Opening non-flipped by default: Android WebView often hands back an already
 * correctly oriented stream, so mirroring the front camera would show it
 * backwards. Flip this to true only if mirror-selfie preview is desired.
 */
const MIRROR_FRONT_PREVIEW = false;

const VIEWFINDER_ASPECT = 3 / 4;
const MIN_LUM_SCORE = 0.5;
const MIN_FOCUS_SCORE = 0.1;
const MAX_FRONTAL_DEG = 15;

interface GateState {
  status: 'idle' | 'checking' | 'ready' | 'error';
  message: string;
}

type Phase = 'camera' | 'analyzing' | 'error';

/** Crop the raw video frame to the exact visible object-cover portrait area (upright, un-mirrored). */
function cropToViewfinder(video: HTMLVideoElement, canvas: HTMLCanvasElement): boolean {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw === 0 || vh === 0) return false;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  const sourceAspect = vw / vh;
  if (sourceAspect > VIEWFINDER_ASPECT) {
    sw = vh * VIEWFINDER_ASPECT;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / VIEWFINDER_ASPECT;
    sy = (vh - sh) / 2;
  }
  const w = Math.max(1, Math.round(sw));
  const h = Math.max(1, Math.round(sh));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
  return true;
}

export default function CaptureScreen({ onCapture, onClose }: { onCapture: (r: ScanResult) => void; onClose?: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lmRef = useRef<Landmarks>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraSession, setCameraSession] = useState(0);
  const [streamReady, setStreamReady] = useState(false);
  const [phase, setPhase] = useState<Phase>('camera');
  const [gate, setGate] = useState<GateState>({ status: 'idle', message: 'Connecting camera…' });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mirrorTta, setMirrorTta] = useState(true);
  const [photoCount, setPhotoCount] = useState<1 | 3>(1);
  const [queue, setQueue] = useState<Array<{ id: string; dataUrl: string; image: HTMLImageElement }>>([]);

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
    setStreamReady(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function start(mode: 'environment' | 'user') {
      // Always stop prior tracks before opening a new stream.
      stopCamera();
      setGate({ status: 'idle', message: 'Connecting camera…' });
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera not supported');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: mode,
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
        const track = stream.getVideoTracks()[0];
        if (import.meta.env.DEV) {
          console.debug('[Moggle camera] stream started', {
            facingMode: mode,
            videoWidth: video.videoWidth,
            videoHeight: video.videoHeight,
            screenAngle: screen.orientation?.angle,
            trackSettings: track?.getSettings?.() ?? null,
          });
        }
        setStreamReady(true);
        await initFaceLandmarker();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const loop = () => {
          if (cancelled) return;
          if (video.readyState >= 2 && cropToViewfinder(video, canvas)) {
            const det = detectForVideoFrame(video);
            if (det && det.landmarks.length > 0) {
              const lm = toLandmarkPoints(det.landmarks);
              lmRef.current = lm;
              const imageData = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
              const quality = analyzeQuality(imageData, lm);
              const pose = estimatePose(lm);
              const poseOk =
                pose !== null &&
                Math.abs(pose.yawDeg) <= MAX_FRONTAL_DEG &&
                Math.abs(pose.pitchDeg) <= MAX_FRONTAL_DEG;
              const sideOk = mode === 'environment' || (pose !== null && Math.abs(pose.yawDeg) > 45);
              const ok =
                quality.sLum >= MIN_LUM_SCORE &&
                quality.sFocus >= MIN_FOCUS_SCORE &&
                poseOk &&
                sideOk;
              setGate({ status: ok ? 'ready' : 'checking', message: ok ? 'Ready' : 'Adjusting…' });
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        loop();
      } catch (e) {
        if (!cancelled) {
          setGate({ status: 'error', message: `Camera error: ${String(e)}` });
        }
      }
    }
    start(facingMode);
    return () => {
      cancelled = true;
      stopCamera();
      closeFaceLandmarker();
    };
  }, [facingMode, cameraSession, stopCamera]);

  const finishAnalysis = useCallback(
    async (images: Array<{ dataUrl: string; image: HTMLImageElement }>) => {
      stopCamera();
      setPhase('analyzing');
      setErrorMessage(null);
      try {
        const analysis = await analyzeFace(images[0].image, {
          enableMirrorTta: mirrorTta,
          extraImages: images.slice(1).map((x) => x.image),
        });
        if ('code' in analysis) {
          setErrorMessage(analysis.message === 'MULTIPLE_FACES' ? 'Multiple faces detected — use a photo with one clear face' : analysis.message);
          setPhase('error');
          return;
        }
        const result: ScanResult = {
          id: newScanId(),
          createdAt: Date.now(),
          imageDataUrl: images[0].dataUrl,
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
      }
    },
    [onCapture, stopCamera, mirrorTta],
  );

  const capture = useCallback(async () => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || video.readyState < 2 || !cropToViewfinder(video, canvas)) {
      stopCamera();
      setErrorMessage('Camera frame not available — please upload a front photo instead.');
      setPhase('error');
      return;
    }
    const dataUrl = canvas.toDataURL('image/png');
    const img = new Image();
    try {
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Unreadable image'));
        img.src = dataUrl;
      });
    } catch (e) {
      stopCamera();
      setErrorMessage(e instanceof Error ? e.message : String(e));
      setPhase('error');
      return;
    }
    setPreviewUrl(dataUrl);
    if (photoCount === 3) {
      setQueue((q) => (q.length >= 3 ? [...q.slice(1), { id: String(Date.now()), dataUrl, image: img }] : [...q, { id: String(Date.now()), dataUrl, image: img }]));
      return;
    }
    await finishAnalysis([{ dataUrl, image: img }]);
  }, [finishAnalysis, stopCamera, photoCount]);

  const onFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      // Decode with EXIF orientation honored so uploaded photos are always upright.
      let img: HTMLImageElement;
      try {
        if (typeof createImageBitmap === 'function') {
          const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
          const c = document.createElement('canvas');
          c.width = bitmap.width;
          c.height = bitmap.height;
          c.getContext('2d')!.drawImage(bitmap, 0, 0);
          bitmap.close();
          img = new Image();
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Unreadable image'));
            img.src = c.toDataURL('image/png');
          });
        } else {
          img = new Image();
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Unreadable image'));
            img.src = url;
          });
        }
      } catch (err) {
        stopCamera();
        setErrorMessage(err instanceof Error ? err.message : String(err));
        setPhase('error');
        return;
      }
      setPreviewUrl(url);
      if (photoCount === 3) {
        setQueue((q) => (q.length >= 3 ? [...q.slice(1), { id: String(Date.now()), dataUrl: url, image: img }] : [...q, { id: String(Date.now()), dataUrl: url, image: img }]));
        return;
      }
      await finishAnalysis([{ dataUrl: url, image: img }]);
    },
    [finishAnalysis, stopCamera, photoCount],
  );

  const retry = useCallback(() => {
    setErrorMessage(null);
    setPreviewUrl(null);
    setQueue([]);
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
      <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-5 bg-navy px-6 pt-4 text-center text-white">
        {previewUrl && (
          <img src={previewUrl} alt="Photo being analyzed" className="max-h-72 w-auto rounded-2xl border border-white/15 object-cover" />
        )}
        <div className="h-10 w-10 rounded-full border-4 border-white/20 border-t-cyan-400" />
        <div>
          <h1 className="text-xl font-bold">Analyzing face...</h1>
          <p className="mt-1 text-sm text-slate-300">100% on-device • Photos never leave your phone</p>
        </div>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="flex min-h-[60dvh] flex-col justify-center space-y-5 bg-navy px-6 pt-8 text-white">
        <h1 className="text-2xl font-bold">Could not analyze photo</h1>
        <div role="alert" className="rounded-xl border border-rose/50 bg-rose/15 p-4 text-sm text-rose">
          {errorMessage ?? 'Unknown error'}
        </div>
        <button onClick={retry} className="w-full rounded-2xl bg-[#38BDF8] px-6 py-4 font-bold text-[#F8FAFC]">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-[calc(100dvh-4.5rem)] flex-col items-center justify-between bg-navy px-5 text-white"
      style={{ paddingTop: 'max(env(safe-area-inset-top), 1rem)', paddingBottom: 'max(env(safe-area-inset-bottom), 7rem)' }}
    >
      <div className="w-full max-w-[280px] pt-3 text-center">
        <h1 className="text-lg font-bold tracking-tight">Frame your face</h1>
        <p className="mt-1 text-xs text-slate-300">Center your face in the oval, good light, neutral expression</p>
      </div>

      {/* Compact face-only viewfinder: fixed 3:4 portrait box, no animations, no transforms */}
      <div className="relative my-6 w-full max-w-[260px] sm:max-w-[280px] aspect-[3/4] overflow-hidden rounded-2xl border border-cyan-400/40 bg-ink shadow-lg">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={() => setStreamReady(true)}
          style={{
            opacity: streamReady ? 1 : 0,
            transform: MIRROR_FRONT_PREVIEW && facingMode === 'user' ? 'scaleX(-1)' : undefined,
          }}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Static face-alignment guide */}
        <div className="pointer-events-none absolute inset-x-[14%] inset-y-[10%] rounded-[50%] border-2 border-cyan-400/50" />
        <div className="pointer-events-none absolute left-4 top-4 h-5 w-5 border-l-2 border-t-2 border-cyan-400/60" />
        <div className="pointer-events-none absolute right-4 top-4 h-5 w-5 border-r-2 border-t-2 border-cyan-400/60" />
        <div className="pointer-events-none absolute bottom-4 left-4 h-5 w-5 border-b-2 border-l-2 border-cyan-400/60" />
        <div className="pointer-events-none absolute bottom-4 right-4 h-5 w-5 border-b-2 border-r-2 border-cyan-400/60" />
      </div>

      {/* Controls cleanly outside the viewfinder */}
      <div className="w-full max-w-[280px] space-y-3 pb-2">
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setMirrorTta((v) => !v)}
            className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${mirrorTta ? 'border-cyan-400/60 bg-[#38BDF8]/15 text-cyan-200' : 'border-white/20 text-slate-300'}`}
          >
            Mirror Check (TTA): {mirrorTta ? 'On' : 'Off'}
          </button>
          <div className="inline-flex rounded-full border border-white/20 p-0.5">
            {([1, 3] as const).map((n) => (
              <button
                key={n}
                onClick={() => { setPhotoCount(n); setQueue([]); }}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${photoCount === n ? 'bg-[#10172A] text-[#F8FAFC]' : 'text-slate-300'}`}
              >
                {n} Photo{n === 1 ? '' : 's'}
              </button>
            ))}
          </div>
        </div>
        {queue.length > 0 && (
          <div className="flex gap-2">
            {queue.map((item) => (
              <div key={item.id} className="relative h-16 w-12 overflow-hidden rounded-lg border border-white/20">
                <img src={item.dataUrl} alt="Queued" className="h-full w-full object-cover" />
                <button
                  onClick={() => setQueue((q) => q.filter((x) => x.id !== item.id))}
                  className="absolute right-0 top-0 rounded-bl-md bg-black/70 px-1 text-xs text-white"
                  aria-label="Remove photo"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {photoCount === 3 && (
          <button
            disabled={queue.length === 0 || queue.length > 3}
            onClick={() => finishAnalysis(queue)}
            className="w-full rounded-2xl border border-cyan-400/60 py-2.5 text-xs font-bold text-cyan-200 disabled:opacity-40"
          >
            Analyze ({queue.length}/3 photos)
          </button>
        )}
        <p className="text-center text-xs font-semibold text-[#38BDF8]">{gate.message}</p>
        {gate.status === 'error' && (
          <div role="alert" className="rounded-xl border border-rose/50 bg-rose/15 p-3 text-xs text-rose">
            {gate.message}
          </div>
        )}
        <button onClick={capture} className="w-full rounded-2xl bg-[#38BDF8] py-3.5 text-sm font-bold text-[#F8FAFC]">
          Capture
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
            className="rounded-xl border border-white/20 py-2.5 text-xs font-semibold text-white"
          >
            Flip lens
          </button>
          <button onClick={close} className="rounded-xl border border-white/20 py-2.5 text-xs font-semibold text-white">
            Close
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
        <button className="w-full py-1 text-xs text-slate-300" onClick={() => fileRef.current?.click()}>
          Upload a front photo
        </button>
      </div>
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
