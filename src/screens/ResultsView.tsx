import { useState } from 'react';
import type { MetricId } from '../engine/types';
import { METRICS } from '../engine/config';
import type { ScanResult } from '../scan';
import LandmarkOverlay, { type OverlayOptions } from '../components/LandmarkOverlay';
import PillarBars from '../components/PillarBars';
import MetricAccordion from '../components/MetricAccordion';

export default function ResultsView({ scan, onReset, onBreakdown }: { scan: ScanResult; onReset: () => void; onBreakdown: () => void }) {
  const [openId, setOpenId] = useState<MetricId | null>(null);
  const [overlayOpts, setOverlayOpts] = useState<OverlayOptions>({
    showMesh: true,
    showThirds: true,
    showSymmetry: true,
    showAngles: true,
  });

  const metrics = scan.metrics;
  const landmarks = scan.landmarks;
  const tips = scan.tips;
  const confidence = scan.confidence;

  return (
    <div className="space-y-6 pt-4">
      <h1 className="text-2xl font-bold">Results</h1>
      <p className="text-xs text-slate-500">
        Informational &amp; self-improvement estimate based on photo geometry — not medical, dermatological, or objective human-worth evaluation.
      </p>

      {/* Warnings */}
      {scan.warnings && scan.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          <ul className="list-disc space-y-1 pl-5">
            {scan.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>
      )}

      {/* Photo + interactive canvas overlay */}
      {landmarks && landmarks.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-panel p-4">
          <h2 className="mb-3 font-semibold">Photo &amp; Overlay</h2>
          <div className="mb-2 flex flex-wrap gap-2">
            {([
              ['showMesh', 'Mesh'],
              ['showThirds', 'Thirds/Fifths'],
              ['showSymmetry', 'Symmetry axis'],
              ['showAngles', 'Angle arcs'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setOverlayOpts((o) => ({ ...o, [key]: !o[key] }))}
                className={`rounded px-2 py-1 text-xs ${overlayOpts[key] ? 'bg-cyan-400/20 text-cyan-300' : 'bg-white/10 text-slate-400'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <LandmarkOverlay imageUrl={scan.imageDataUrl} landmarks={landmarks} options={overlayOpts} />
        </div>
      )}

      {/* Rating Card */}
      <div className="rounded-2xl border border-white/10 bg-panel p-6 text-center">
        <div className="text-sm text-slate-400">Overall</div>
        <div className="text-6xl font-extrabold text-cyan-400">
          {metrics.overall !== null ? metrics.overall.toFixed(1) : '—'}
        </div>
        <div className="text-xs text-slate-500">(0–100)</div>
        <div className="text-sm text-slate-400">Potential (current baseline)</div>
        <div className="text-4xl font-bold text-indigo-400">
          {metrics.potential !== null ? metrics.potential.toFixed(1) : '—'}
        </div>
        <div className="text-xs text-slate-500">(0.0–10.0 • no speculative uplift)</div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-panel p-4">
        <h2 className="mb-3 font-semibold">Pillar bars</h2>
        <PillarBars metrics={metrics} />
      </div>

      {/* Scan confidence + pose */}
      <div className="rounded-2xl border border-white/10 bg-panel p-4">
        <h2 className="mb-3 font-semibold">Scan Confidence</h2>
        <p className="text-sm">
          Scan Confidence: {confidence}% —{' '}
          {confidence >= 80 ? 'Good Lighting' : confidence >= 50 ? 'Acceptable' : 'Low — retake recommended'}
        </p>
        {scan.quality && (
          <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-slate-400">
            <div>Luminance: {(scan.quality.sLum * 100).toFixed(0)}%</div>
            <div>Light balance: {(scan.quality.sSym * 100).toFixed(0)}%</div>
            <div>Focus: {(scan.quality.sFocus * 100).toFixed(0)}%</div>
          </div>
        )}
        {scan.pose && (
          <p className="mt-2 text-xs text-slate-400">
            Pose: {scan.pose.quality} • yaw {scan.pose.yawDeg.toFixed(1)}° • pitch {scan.pose.pitchDeg.toFixed(1)}° • roll {scan.pose.rollDeg.toFixed(1)}°
            {scan.pose.fromMatrix ? ' (matrix)' : ' (landmarks)'}
          </p>
        )}
      </div>

      {/* Skin Estimate Card */}
      {scan.skin && (
        <div className="rounded-2xl border border-white/10 bg-panel p-4">
          <h2 className="mb-3 font-semibold">Skin Estimate (lighting-sensitive)</h2>
          <p className="text-xs text-slate-500">CV-only photo features — not medical advice.</p>
          <p className="mt-2 text-sm">Evenness estimate: {scan.skin.evennessScore.toFixed(1)} / 100</p>
          <p className="text-sm">CIELAB σL / σa / σb: {scan.skin.sigmaL.toFixed(2)} / {scan.skin.sigmaA.toFixed(2)} / {scan.skin.sigmaB.toFixed(2)}</p>
          <p className="text-sm">Specular fraction: {(scan.skin.specularFraction * 100).toFixed(1)}%</p>
          <p className="text-sm">Under-eye vs cheek L delta: {scan.skin.undereyeDarkness.toFixed(2)}</p>
        </div>
      )}

      {/* Metric Breakdown Accordion */}
      <div className="rounded-2xl border border-white/10 bg-panel p-4">
        <h2 className="mb-3 font-semibold">Breakdown &amp; transparent formulas</h2>
        {(Object.keys(METRICS) as MetricId[]).map((id) => (
          <MetricAccordion
            key={id}
            metric={id}
            result={metrics.results[id]}
            open={openId === id}
            onToggle={() => setOpenId(openId === id ? null : id)}
          />
        ))}
      </div>

      {/* Action Plan */}
      <div className="rounded-2xl border border-white/10 bg-panel p-4">
        <h2 className="mb-3 font-semibold">Action plan</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          {tips.map((t, i) => <li key={i}>{t}</li>)}
        </ul>
      </div>

      <button onClick={onReset} className="w-full rounded-xl bg-cyan-400 px-6 py-4 font-bold text-ink">
        Scan Another Photo
      </button>
      <button onClick={onBreakdown} className="w-full rounded-xl border border-white/10 py-3 text-sm">
        View full breakdown
      </button>
    </div>
  );
}
