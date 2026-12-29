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

const MIN_LUM_SCORE = 0.5;
const MIN_FOCUS_SCORE = 0.1;
const MAX_FRONTAL_DEG = 15;

interface GateState {
  status: 'idle' | 'checking' | 'ready' | 'error';
  message: string;
}

type Phase = 'camera' | 'analyzing' | 'error';

export default function CaptureScreen({ onCapture }: { onCapture: (r: ScanResult) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lmRef = useRef<Landmarks>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraSession, setCameraSession] = useState(0);
  const [phase, setPhase] = useState<Phase>('camera');
  const [gate, setGate] = useState<GateState>({ status: 'idle', message: 'Initializing…' });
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

  // camera + MediaPipe quality gate
  useEffect(() => {
    let cancelled = false;
    async function start(mode: 'environment' | 'user') {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera not supported');
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: mode } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        await initFaceLandmarker();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const loop = () => {
          if (cancelled) return;
          if (video.readyState >= 2) {
            if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
            }
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const det = detectForVideoFrame(video);
            if (det && det.landmarks.length > 0) {
              const lm = toLandmarkPoints(det.landmarks);
              lmRef.current = lm;
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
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
    async (image: HTMLImageElement, imageDataUrl?: string) => {
      stopCamera();
      setPhase('analyzing');
      setErrorMessage(null);
      try {
        const analysis = await analyzeFace(image);
        if ('code' in analysis) {
          setErrorMessage(analysis.message === 'MULTIPLE_FACES' ? 'Multiple faces detected — use a photo with one clear face' : analysis.message);
          setPhase('error');
          return;
        }
        const result: ScanResult = {
          id: newScanId(),
          createdAt: Date.now(),
          imageDataUrl,
          metrics: analysis.metrics,
          landmarks: analysis.landmarks,
          skin: analysis.skin,
          tips: analysis.tips,
          confidence: analysis.confidence,
          pose: analysis.pose,
          quality: analysis.quality,
          warnings: analysis.warnings,
        };
        await persistScan(result);
        onCapture(result);
      } catch (e) {
        setErrorMessage(e instanceof Error ? e.message : String(e));
        setPhase('error');
      }
    },
    [onCapture, stopCamera],
  );

  const capture = useCallback(async () => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || canvas.width === 0 || video.readyState < 2) {
      stopCamera();
      setErrorMessage('Camera frame not available — please upload a front photo instead.');
      setPhase('error');
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setErrorMessage('Canvas unavailable');
      setPhase('error');
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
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
    await finishAnalysis(img, dataUrl);
  }, [finishAnalysis, stopCamera]);

  const onFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      const img = new Image();
      try {
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Unreadable image'));
          img.src = url;
        });
      } catch (err) {
        stopCamera();
        setErrorMessage(err instanceof Error ? err.message : String(err));
        setPhase('error');
        return;
      }
      setPreviewUrl(url);
      await finishAnalysis(img, url);
    },
    [finishAnalysis, stopCamera],
  );

  const retry = useCallback(() => {
    setErrorMessage(null);
    setPreviewUrl(null);
    setGate({ status: 'idle', message: 'Initializing…' });
    setPhase('camera');
    setCameraSession((s) => s + 1);
  }, []);

  if (phase === 'analyzing') {
    return (
      <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-5 pt-4 text-center">
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Photo being analyzed"
            className="max-h-72 w-auto rounded-xl border border-white/10 object-cover"
          />
        )}
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/10 border-t-cyan-400" />
        <div>
          <h1 className="text-xl font-bold">Analyzing face...</h1>
          <p className="mt-1 text-sm text-slate-400">100% on-device • Photos never leave your phone</p>
        </div>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="space-y-5 pt-8">
        <h1 className="text-2xl font-bold">Could not analyze photo</h1>
        <div role="alert" className="rounded-xl border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-300">
          {errorMessage ?? 'Unknown error'}
        </div>
        <button
          onClick={retry}
          className="w-full rounded-xl bg-cyan-400 px-6 py-4 font-bold text-ink"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-4">
      <h1 className="text-2xl font-bold">Capture Face</h1>
      <div className="relative">
        <video ref={videoRef} className="w-full rounded-xl border border-white/10" playsInline muted />
        <div className="pointer-events-none absolute inset-x-[18%] inset-y-[8%] rounded-[50%] border-2 border-cyan-400/40" />
      </div>
      <canvas ref={canvasRef} className="hidden" />
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-white/10 px-3 py-1">Center face</span>
        <span className="rounded-full bg-white/10 px-3 py-1">More light</span>
        <span className="rounded-full bg-white/10 px-3 py-1">Hold still</span>
        <span className="rounded-full bg-white/10 px-3 py-1">{gate.message}</span>
      </div>
      {gate.status === 'error' && (
        <div role="alert" className="rounded-xl border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-300">
          {gate.message}
        </div>
      )}
      <button
        onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
        className="w-full rounded-xl border border-white/10 py-2 text-sm"
      >
        Toggle side profile
      </button>
      <button
        onClick={capture}
        className="w-full rounded-xl bg-cyan-400 px-6 py-4 font-bold text-ink"
      >
        Capture
      </button>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <button className="w-full rounded-xl border border-white/10 py-3 text-sm" onClick={() => fileRef.current?.click()}>
        Upload a front photo
      </button>
    </div>
  );
}
