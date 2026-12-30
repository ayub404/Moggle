import { useEffect, useState } from 'react';
import type { ScanResult } from '../scan';
import LandmarkOverlay, { type OverlayOptions } from '../components/LandmarkOverlay';
import PillarBars from '../components/PillarBars';
import RangeBar from '../components/RangeBar';
import { buildDeepBreakdown, buildExecutiveSummary, buildProfileAwarePlan } from '../services/report';
import { savePlan, type RoutineItem } from '../services/routine';
import { isMinor, type UserProfile } from '../services/profile';
import { renderShareCard } from '../services/shareCard';
import type { MetricId } from '../engine/types';

/** Legacy breakdown id -> calibrated V2 metric key (for exact range bars). */
const V2_KEY_BY_LEGACY_ID: Partial<Record<MetricId, string>> = {
  canthalTilt: 'canthal_tilt', ear: 'eye_aspect_ratio', ipdWidthRatio: 'ipd_to_bizygomatic',
  intercanthalRatio: 'eye_spacing_esr', eyebrowTilt: 'eye_symmetry', lowerThirdRatio: 'lower_to_middle_third',
  chinPhiltrumRatio: 'chin_to_philtrum', bigonialBizygomatic: 'bigonial_to_bizygomatic',
  fwr: 'fwhr', midfaceCompactness: 'facial_index', noseToIntercanthal: 'nose_to_intercanthal',
  symmetryScore: 'structural_symmetry', eyeHeightDelta: 'eye_symmetry',
  midlineDrift: 'midline_collinearity', mouthCornerSymmetry: 'soft_tissue_symmetry',
  thirdsBalance: 'lower_to_middle_third',
};

const GROUPS = ['Morning', 'Evening', 'Grooming & Hair Framing', 'Weekly Check-In'] as const;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** ~600ms ease-out count-up for the Hero overall score (instant with reduced motion). */
function useCountUp(value: number, durationMs = 600): number {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!Number.isFinite(value) || value <= 0 || prefersReducedMotion()) {
      setDisplay(Number.isFinite(value) ? value : 0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(value * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs]);
  return display;
}

export default function ResultsView({ scan, profile, onReset, onBreakdown }: {
  scan: ScanResult;
  profile: UserProfile;
  onReset: () => void;
  onBreakdown: () => void;
}) {
  const [overlayOpts, setOverlayOpts] = useState<OverlayOptions>({
    showMesh: true, showThirds: true, showSymmetry: true, showAngles: true,
  });
  const [privacyPhoto, setPrivacyPhoto] = useState(false);
  const [sharing, setSharing] = useState(false);

  const metrics = scan.metrics;
  const landmarks = scan.landmarks;
  const minor = isMinor(profile);
  const summary = buildExecutiveSummary(scan, profile);
  const pillars = buildDeepBreakdown(scan, profile);
  const plan = buildProfileAwarePlan(scan, profile);
  const animatedOverall = useCountUp(metrics.overall ?? 0);
  const warningItems = Array.from(new Set([
    ...(scan.report?.expressionWarnings ?? []),
    ...(scan.report?.poseWarnings ?? []),
    ...(scan.report?.lightingWarnings ?? []),
    ...(scan.warnings ?? []),
    ...(scan.metrics.quality?.lowConfidence &&
    !(scan.warnings ?? []).some((w) => w.startsWith('Retake recommended'))
      ? ['Retake recommended for reliable score']
      : []),
  ].filter(Boolean)));

  useEffect(() => {
    savePlan(plan).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scan.id]);

  const exportShare = async () => {
    setSharing(true);
    try {
      let img: HTMLImageElement | undefined;
      if (scan.imageDataUrl) {
        img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('unreadable'));
          el.src = scan.imageDataUrl!;
        });
      }
      const blob = await renderShareCard(img, metrics, {
        includePhoto: !!img,
        blurPhoto: privacyPhoto,
        greeting: profile.name.trim() || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'moggle-share-card.png';
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="space-y-5 pt-2 pb-28">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Your Report</h1>
        <span className="pill bg-purpleTint text-[#A78BFA]">{new Date(scan.createdAt).toLocaleDateString()}</span>
      </div>

      <p className="rounded-xl border border-[rgba(148,163,184,0.08)] bg-[#0D1426] px-4 py-2.5 text-[11px] leading-relaxed text-[#8B9BB4]">
        Informational &amp; self-improvement estimate based on photo geometry — not medical, dermatological, or objective human-worth evaluation.
      </p>

      {warningItems.length > 0 && (
        <div role="alert" className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300">
          {warningItems.join(' · ')}
        </div>
      )}

      {/* Hero Summary */}
      <section className="moggle-hero moggle-enter relative overflow-hidden rounded-2xl p-6 text-white shadow-hero">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#C4B5FD]">Overall Score</p>
            <p className="moggle-score-gradient mt-2 text-6xl font-extrabold leading-none tabular-nums">
              {metrics.overall !== null ? animatedOverall.toFixed(1) : '—'}
            </p>
            <p className="mt-2 text-xs tabular-nums text-white/70">
              / 100 · {metrics.potential !== null ? metrics.potential.toFixed(1) : '—'} / 10.0 realistic baseline
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {scan.report?.ttaApplied && (
                <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-[#EDE9FE]">TTA Active</span>
              )}
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold tabular-nums text-[#EDE9FE]">
                Confidence {scan.confidence}% · ±{(scan.metrics.quality?.uncertaintyPts ?? 0).toFixed(1)} pts
              </span>
              {(scan.report?.photosUsed ?? 1) > 1 && (
                <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-[#EDE9FE]">3-Photo Median</span>
              )}
            </div>
          </div>
          <ScoreRing overall={metrics.overall} animatedOverall={animatedOverall} />
        </div>
        {scan.pose && (
          <p className="mt-3 border-t border-white/10 pt-2.5 text-[11px] tabular-nums text-white/60">
            Pose: {scan.pose.quality} · yaw {scan.pose.yawDeg.toFixed(1)}° · pitch {scan.pose.pitchDeg.toFixed(1)}° · roll {scan.pose.rollDeg.toFixed(1)}°
          </p>
        )}
      </section>

      {/* Photo + interactive canvas overlay (coordinate mapping untouched) */}
      {landmarks && landmarks.length > 0 && (
        <section className="card moggle-enter moggle-delay-1 p-5">
          <h2 className="mb-3 text-base font-bold text-[#F8FAFC]">Photo &amp; landmarks</h2>
          <div className="mb-3 inline-flex flex-wrap gap-1 rounded-full border border-white/10 bg-white/5 p-1">
            {([
              ['showMesh', 'Mesh'],
              ['showThirds', 'Thirds'],
              ['showSymmetry', 'Symmetry'],
              ['showAngles', 'Angles'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setOverlayOpts((o) => ({ ...o, [key]: !o[key] }))}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${overlayOpts[key] ? 'bg-[#7C3AED] text-white shadow-sm' : 'text-[#8B9BB4] hover:text-white'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <LandmarkOverlay imageUrl={scan.imageDataUrl} landmarks={landmarks} options={overlayOpts} />
        </section>
      )}

      {/* At-a-Glance Executive Summary */}
      <section className="card moggle-enter moggle-delay-2 space-y-4 p-5">
        <h2 className="text-base font-bold text-[#F8FAFC]">At a glance</h2>
        <p className="text-sm leading-relaxed text-slateDark/80">{summary.narrative}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-emerald/10 p-4">
            <p className="text-xs font-bold text-emerald">Top strengths</p>
            {summary.strengths.map((s) => (
              <p key={s.id} className="mt-2 text-xs leading-relaxed text-[#F8FAFC]">
                <strong>{s.label}</strong> · raw {s.raw.toFixed(3)} · {s.score.toFixed(0)}/100 — {s.narrative}
              </p>
            ))}
          </div>
          <div className="rounded-xl bg-purpleTint/80 p-4">
            <p className="text-xs font-bold text-[#A78BFA]">Focus areas</p>
            {summary.focus.map((f) => (
              <p key={f.id} className="mt-2 text-xs leading-relaxed text-[#F8FAFC]">
                <strong>{f.label}</strong> · raw {f.raw.toFixed(3)} · {f.score.toFixed(0)}/100 ·{' '}
                <span className="font-semibold">{f.kind === 'fixed' ? 'Fixed geometry' : 'Improvable presentation'}</span>
                {' — '}{f.narrative}
              </p>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-bold text-slateDark">Pillar overview</p>
          <PillarBars metrics={metrics} />
        </div>
      </section>

      {/* Expanded 4-Pillar Deep Breakdown */}
      {pillars.map((p) => (
        <section key={p.key} className="card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#F8FAFC]">{p.title}</h2>
            <span className="pill bg-purpleTint text-[#A78BFA]">{p.pillarScore !== null ? `${p.pillarScore.toFixed(0)}/100` : '—'}</span>
          </div>
          {p.entries.length === 0 && <p className="text-xs text-slateDark/60">No scored sub-metrics available for this pillar.</p>}
          {p.entries.map((e) => (
            <div key={e.id} className="moggle-card-nested moggle-enter moggle-delay-3 rounded-xl border p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#F8FAFC]">{e.label}</p>
                <span className={`pill ${e.score >= 75 ? 'bg-emerald/15 text-emerald' : e.score >= 50 ? 'bg-amber/15 text-amber' : 'bg-rose/15 text-rose'}`}>
                  {e.score.toFixed(0)}/100
                </span>
              </div>
              <p className="mt-1 text-xs text-slateDark/70">
                Raw: <strong>{e.raw.toFixed(3)}{e.unit === 'deg' ? '°' : ''}</strong> · Target: {e.idealRange ? `${e.idealRange[0]}–${e.idealRange[1]}` : 'descriptive'} · Deviation: {e.deviation.toFixed(3)}
              </p>
              {(() => {
                const v2 = scan.report && Object.values(scan.report.pillars).flatMap((p) => p.metrics)
                  .find((m) => m.key === V2_KEY_BY_LEGACY_ID[e.id]);
                if (!v2) return null;
                return <RangeBar rawValue={v2.rawValue} mu={v2.mu} sigmaNeg={v2.sigmaNeg} sigmaPos={v2.sigmaPos} />;
              })()}
              <p className="mt-3 text-xs leading-relaxed text-slateDark/85">{e.deepExplanation}</p>
              <p className="mt-2 text-xs leading-relaxed text-[#C4B5FD]/85">{e.context}</p>
              <details className="mt-2">
                <summary className="cursor-pointer text-[11px] font-semibold text-[#A78BFA]">Formula &amp; source</summary>
                <p className="mt-1 text-[11px] text-slateDark/65">{e.formula}</p>
                <p className="text-[11px] text-slateDark/55">Source: {e.source}</p>
              </details>
            </div>
          ))}
        </section>
      ))}

      {/* Skin Presentation Card */}
      {scan.skin && (
        <section className="card space-y-3 p-5">
          <h2 className="text-base font-bold text-[#F8FAFC]">Skin presentation</h2>
          <p className="text-xs text-slateDark/60">Lighting-sensitive CIELAB estimate — not medical or dermatological advice.</p>
          <MetricBar label="Evenness" value={scan.skin.evennessScore} max={100} display={`${scan.skin.evennessScore.toFixed(1)}/100`} />
          <MetricBar label="Redness variance (σa / σb)" value={Math.min(100, (scan.skin.sigmaA + scan.skin.sigmaB) * 10)} max={100} display={`${scan.skin.sigmaA.toFixed(2)} / ${scan.skin.sigmaB.toFixed(2)}`} />
          <MetricBar label="Specular shine" value={scan.skin.specularFraction * 100} max={100} display={`${(scan.skin.specularFraction * 100).toFixed(1)}%`} />
          <MetricBar label="Under-eye brightness delta" value={Math.min(100, Math.abs(scan.skin.undereyeDarkness) * 3)} max={100} display={scan.skin.undereyeDarkness.toFixed(2)} />
        </section>
      )}

      {/* Scan Confidence / quality breakdown */}
      {scan.quality && (
        <section className="card space-y-2 p-5">
          <h2 className="text-base font-bold text-[#F8FAFC]">Scan quality</h2>
          <MetricBar label="Brightness" value={scan.quality.sLum * 100} max={100} display={`${(scan.quality.sLum * 100).toFixed(0)}%`} />
          <MetricBar label="Left/right light balance" value={scan.quality.sSym * 100} max={100} display={`${(scan.quality.sSym * 100).toFixed(0)}%`} />
          <MetricBar label="Focus (Laplacian)" value={scan.quality.sFocus * 100} max={100} display={`${(scan.quality.sFocus * 100).toFixed(0)}%`} />
        </section>
      )}

      {/* Profile-aware 4-week Action Plan */}
      <section className="card space-y-3 p-5">
        <h2 className="text-base font-bold text-[#F8FAFC]">Your 4-week action plan{minor ? ' (gentle wellness edition)' : ''}</h2>
        {GROUPS.map((group) => {
          const items = plan.items.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return <PlanGroup key={group} group={group} items={items} />;
        })}
      </section>

      {/* Actions */}
      <div className="space-y-3 rounded-2xl border border-line bg-surface p-5">
        <label className="flex items-center gap-2 text-xs font-semibold text-slateDark">
          <input type="checkbox" checked={privacyPhoto} onChange={(e) => setPrivacyPhoto(e.target.checked)} className="accent-[#7C3AED]" />
          Blur/crop photo on share card (privacy mode)
        </label>
        <button onClick={exportShare} disabled={sharing} className="btn-primary w-full disabled:opacity-50">
          {sharing ? 'Rendering story card…' : 'Export 1080×1920 Share Card'}
        </button>
        <button onClick={onReset} className="btn-outline w-full">Scan Another Photo</button>
        <button onClick={onBreakdown} className="w-full py-2 text-xs font-bold text-[#A78BFA]">View full formula breakdown</button>
      </div>
    </div>
  );
}

function ScoreRing({ overall, animatedOverall }: { overall: number | null; animatedOverall: number }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const target = overall !== null ? Math.max(0, Math.min(100, overall)) : 0;
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setProgress(target);
      return;
    }
    let innerRaf = 0;
    const outerRaf = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => setProgress(target));
    });
    return () => {
      cancelAnimationFrame(outerRaf);
      cancelAnimationFrame(innerRaf);
    };
  }, [target]);

  return (
    <div className="relative h-28 w-28 shrink-0" aria-label={`Overall ${overall !== null ? overall.toFixed(1) : 'unavailable'} out of 100`}>
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id="moggleScoreRingGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="url(#moggleScoreRingGradient)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress / 100)}
          className="moggle-ring-progress"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold leading-none tabular-nums text-white">
          {overall !== null ? (animatedOverall / 10).toFixed(1) : '—'}
        </span>
        <span className="mt-1 text-[10px] font-semibold tabular-nums text-white/60">/ 10.0</span>
      </div>
    </div>
  );
}

function MetricBar({ label, value, max, display }: { label: string; value: number; max: number; display: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="font-semibold text-slateDark">{label}</span>
        <span className="font-bold text-[#A78BFA]">{display}</span>
      </div>
      <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
        <div className="moggle-bar-fill h-full rounded-full bg-purpleGlow" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
      </div>
    </div>
  );
}

function PlanGroup({ group, items }: { group: string; items: RoutineItem[] }) {
  return (
    <div className="moggle-card-nested rounded-xl p-3.5">
      <p className="text-xs font-bold text-[#A78BFA]">{group}</p>
      <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slateDark/85">
        {items.map((i) => <li key={i.id}>• {i.label}</li>)}
      </ul>
    </div>
  );
}
