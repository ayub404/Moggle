import { useEffect, useState } from 'react';
import type { ScanResult } from '../scan';
import LandmarkOverlay, { type OverlayOptions } from '../components/LandmarkOverlay';
import PillarBars from '../components/PillarBars';
import RangeBar from '../components/RangeBar';
import { buildDeepBreakdown, buildExecutiveSummary, buildProfileAwarePlan } from '../services/report';
import { savePlan, type RoutineItem } from '../services/routine';
import type { UserProfile } from '../services/profile';
import { renderShareCard } from '../services/shareCard';
import { formatMetricValue, V2_KEY_BY_LEGACY_ID } from '../services/format';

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

export default function ResultsView({ scan, profile, onBack, onReset, onBreakdown }: {
  scan: ScanResult;
  profile: UserProfile;
  onBack?: () => void;
  onReset: () => void;
  onBreakdown: () => void;
}) {
  const [overlayOpts, setOverlayOpts] = useState<OverlayOptions>({
    showMesh: true, showThirds: true, showSymmetry: true, showAngles: true,
  });
  const [privacyPhoto, setPrivacyPhoto] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  const metrics = scan.metrics;
  const landmarks = scan.landmarks;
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

  const structureParts = [
    metrics.pillars.eyes,
    metrics.pillars.jawline,
    metrics.pillars.cheeks,
    metrics.pillars.symmetry,
  ].filter((v): v is number => v !== null);
  const structureScore = structureParts.length > 0
    ? structureParts.reduce((a, b) => a + b, 0) / structureParts.length
    : null;
  const skinScore = scan.report && scan.report.pillars.skin.metrics.length > 0
    ? scan.report.pillars.skin.score
    : null;

  useEffect(() => {
    savePlan(plan).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scan.id]);

  const exportShare = async () => {
    setSharing(true);
    setShareError(null);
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
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setShareError('Could not create the share card. Please try again.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="space-y-5 pt-2 pb-28">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to home"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#CBD5E1] active:opacity-70"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
          )}
          <h1 className="truncate text-2xl font-extrabold text-[#F8FAFC]">Your Report</h1>
        </div>
        <span className="pill shrink-0 bg-purpleTint tabular-nums text-[#A78BFA]">
          {new Date(scan.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </span>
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
            <p className="mt-2 text-xs tabular-nums text-white/70">out of 100</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold tabular-nums text-[#EDE9FE]">
                Confidence {scan.confidence}%
                {typeof scan.metrics.quality?.uncertaintyPts === 'number'
                  ? ` · ±${scan.metrics.quality.uncertaintyPts.toFixed(1)} pts`
                  : ''}
              </span>
              <span className="rounded-full border border-[#34D399]/25 bg-[#34D399]/10 px-2.5 py-1 text-[10px] font-semibold text-[#6EE7B7]">
                Saved on this device
              </span>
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
        <p className="text-sm leading-relaxed text-[#CBD5E1]/85">{summary.narrative}</p>
        {(structureScore !== null || skinScore !== null) && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold text-[#8B9BB4]">
            {structureScore !== null && (
              <span className="tabular-nums">
                Face structure: <span className="text-[#C4B5FD]">{structureScore.toFixed(1)} / 100</span>
              </span>
            )}
            {skinScore !== null && (
              <span className="tabular-nums">
                Skin: <span className="text-[#C4B5FD]">{skinScore.toFixed(1)} / 100</span>
              </span>
            )}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald/15 bg-emerald/10 p-4">
            <p className="text-xs font-bold text-emerald">Top strengths</p>
            {summary.strengths.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                No measurements landed in the top tier for this scan — your results are balanced overall.
              </p>
            ) : summary.strengths.map((s) => (
              <div key={s.id} className="mt-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <strong className="text-[#F8FAFC]">{s.label}</strong>
                  <span className="font-semibold tabular-nums text-emerald">{s.score.toFixed(1)} / 100</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-white/10">
                  <div className="moggle-bar-fill h-full rounded-full bg-emerald" style={{ width: `${Math.max(0, Math.min(100, s.score))}%` }} />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">{s.narrative}</p>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-[#A78BFA]/15 bg-purpleTint/80 p-4">
            <p className="text-xs font-bold text-[#A78BFA]">Focus areas</p>
            {summary.focus.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                Nothing stands out as an area needing extra attention in this scan.
              </p>
            ) : summary.focus.map((f) => (
              <div key={f.id} className="mt-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <strong className="text-[#F8FAFC]">{f.label}</strong>
                  <span className="font-semibold tabular-nums text-[#A78BFA]">{f.score.toFixed(1)} / 100</span>
                </div>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-[#8B9BB4]">
                  {f.kind === 'fixed' ? 'Natural structure' : 'Presentation factor'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{f.narrative}</p>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <p className="text-xs font-bold text-[#CBD5E1]">Pillar overview</p>
            <p className="text-[10px] text-[#8B9BB4]">Each pillar out of 100</p>
          </div>
          <PillarBars metrics={metrics} />
        </div>
      </section>

      {/* Expanded 4-Pillar Deep Breakdown */}
      {pillars.map((p, idx) => (
        <section key={p.key} className={`card moggle-enter ${idx === 0 ? 'moggle-delay-2' : 'moggle-delay-3'} space-y-4 p-5`}>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#F8FAFC]">{p.title}</h2>
            <span className="pill bg-purpleTint tabular-nums text-[#A78BFA]">
              {p.pillarScore !== null ? `${p.pillarScore.toFixed(1)} / 100` : '—'}
            </span>
          </div>
          {p.entries.length === 0 && <p className="text-xs text-[#8B9BB4]">No scored sub-metrics available for this pillar.</p>}
          {p.entries.map((e) => {
            const v2 = scan.report && Object.values(scan.report.pillars).flatMap((pl) => pl.metrics)
              .find((m) => m.key === V2_KEY_BY_LEGACY_ID[e.id]);
            const formattedRaw = formatMetricValue(
              e.raw,
              V2_KEY_BY_LEGACY_ID[e.id] ?? e.id,
              v2?.unit,
            );
            return (
              <div key={e.id} className="moggle-card-nested rounded-xl border p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#F8FAFC]">{e.label}</p>
                  <span className={`pill tabular-nums ${e.score >= 75 ? 'bg-emerald/15 text-emerald' : e.score >= 50 ? 'bg-amber/15 text-amber' : 'bg-rose/15 text-rose'}`}>
                    {e.score.toFixed(1)} / 100
                  </span>
                </div>
                {v2 ? (
                  <RangeBar
                    rawValue={v2.rawValue}
                    mu={v2.mu}
                    sigmaNeg={v2.sigmaNeg}
                    sigmaPos={v2.sigmaPos}
                    metricKey={v2.key}
                    unit={v2.unit}
                    lowerIsBetter={v2.lowerIsBetter}
                  />
                ) : (
                  <p className="mt-1 text-xs text-[#8B9BB4]">
                    Your result:{' '}
                    <strong className="font-semibold text-[#F8FAFC]">{formattedRaw}</strong>
                  </p>
                )}
                <p className="mt-3 text-xs leading-relaxed text-[#CBD5E1]">{e.deepExplanation}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#C4B5FD]/80">{e.context}</p>
                <details className="mt-2.5">
                  <summary className="cursor-pointer text-[11px] font-semibold text-[#A78BFA]">Technical details</summary>
                  <div className="mt-1.5 space-y-1 text-[11px] text-[#8B9BB4]">
                    <p><strong className="text-[#CBD5E1]">Formula:</strong> {e.formula}</p>
                    <p><strong className="text-[#CBD5E1]">Source:</strong> {e.source}</p>
                  </div>
                </details>
              </div>
            );
          })}
        </section>
      ))}

      {/* Skin Presentation Card */}
      {scan.skin && <SkinCard scan={scan} />}

      {/* Scan Confidence / quality breakdown */}
      {(scan.report?.quality || scan.quality) && (
        <section className="card space-y-2 p-5">
          <h2 className="text-base font-bold text-[#F8FAFC]">Scan quality</h2>
          {scan.report?.quality ? (
            <>
              <MetricBar label="Pose" value={scan.report.quality.poseScore * 100} max={100} display={`${Math.round(scan.report.quality.poseScore * 100)}%`} />
              <MetricBar label="Expression" value={scan.report.quality.expressionScore * 100} max={100} display={`${Math.round(scan.report.quality.expressionScore * 100)}%`} />
              <MetricBar label="Lighting" value={scan.report.quality.lightingScore * 100} max={100} display={`${Math.round(scan.report.quality.lightingScore * 100)}%`} />
              <MetricBar label="Sharpness" value={scan.report.quality.sharpnessScore * 100} max={100} display={`${Math.round(scan.report.quality.sharpnessScore * 100)}%`} />
              <MetricBar label="Camera perspective" value={scan.report.quality.perspectiveScore * 100} max={100} display={`${Math.round(scan.report.quality.perspectiveScore * 100)}%`} />
            </>
          ) : scan.quality ? (
            <>
              <MetricBar label="Brightness" value={scan.quality.sLum * 100} max={100} display={`${(scan.quality.sLum * 100).toFixed(0)}%`} />
              <MetricBar label="Sharpness" value={scan.quality.sFocus * 100} max={100} display={`${(scan.quality.sFocus * 100).toFixed(0)}%`} />
            </>
          ) : null}
        </section>
      )}

      {/* Profile-aware 4-week Action Plan */}
      <section className="card space-y-3 p-5">
        <h2 className="text-base font-bold text-[#F8FAFC]">Your 4-week action plan</h2>
        {GROUPS.map((group) => {
          const items = plan.items.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return <PlanGroup key={group} group={group} items={items} />;
        })}
      </section>

      {/* Actions */}
      <div className="space-y-3 rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#10172A] p-5">
        <label className="flex items-center gap-2 text-xs font-semibold text-[#CBD5E1]">
          <input type="checkbox" checked={privacyPhoto} onChange={(e) => setPrivacyPhoto(e.target.checked)} className="h-4 w-4 accent-[#7C3AED]" />
          Blur/crop photo on share card (privacy mode)
        </label>
        {shareError && (
          <p role="alert" className="rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/10 p-2.5 text-xs text-[#FB7185]">
            {shareError}
          </p>
        )}
        <button type="button" onClick={() => void exportShare()} disabled={sharing} className="moggle-btn-primary w-full px-6 py-3.5 text-sm disabled:opacity-50">
          {sharing ? 'Creating share card…' : 'Share Card'}
        </button>
        <button type="button" onClick={onReset} className="moggle-btn-secondary w-full px-6 py-3.5 text-sm font-semibold">
          Scan Another Photo
        </button>
        <button type="button" onClick={onBreakdown} className="w-full py-2 text-xs font-bold text-[#A78BFA]">
          View detailed breakdown
        </button>
        <details className="border-t border-white/10 pt-3">
          <summary className="cursor-pointer text-[11px] font-semibold text-[#8B9BB4]">Technical details &amp; scoring method</summary>
          <p className="mt-2 text-[11px] leading-relaxed text-[#8B9BB4]">
            Scores compare your scale-invariant facial proportions with asymmetric target curves (Gaussian–Cauchy decay), weighted across Eyes, Jawline, Cheekbones, Symmetry and Skin. Confidence combines pose, expression, lighting, sharpness and face perspective. Everything is computed on-device.
          </p>
        </details>
      </div>
    </div>
  );
}

function SkinCard({ scan }: { scan: ScanResult }) {
  const skinRaw = scan.report?.skinRaw;
  const rows: Array<{ key: string; label: string; value: string; score: number | null }> = [];
  if (skinRaw) {
    const skinMetrics = scan.report?.pillars.skin.metrics ?? [];
    const add = (key: string, label: string) => {
      const raw = (skinRaw as unknown as Record<string, number>)[key];
      if (!Number.isFinite(raw)) return;
      const m = skinMetrics.find((x) => x.key === key);
      rows.push({ key, label, value: formatMetricValue(raw, key, m?.unit), score: m ? m.score : null });
    };
    add('texture', 'Surface smoothness');
    add('blemishes', 'Clarity');
    add('unevenness', 'Tone evenness');
    add('underEye', 'Under-eye brightness');
  }
  if (rows.length === 0 && scan.skin) {
    const variation = Math.abs(scan.skin.sigmaA) + Math.abs(scan.skin.sigmaB);
    rows.push(
      { key: 'evenness', label: 'Tone evenness', value: `${scan.skin.evennessScore.toFixed(0)}%`, score: scan.skin.evennessScore },
      { key: 'variation', label: 'Redness & tone variation', value: variation < 0.15 ? 'Balanced' : variation < 0.35 ? 'Slight variation' : 'More variation', score: Math.max(0, Math.min(100, 100 - variation * 150)) },
      { key: 'shine', label: 'Surface shine', value: `${(scan.skin.specularFraction * 100).toFixed(0)}%`, score: 100 - Math.min(100, scan.skin.specularFraction * 100) },
      { key: 'undereye', label: 'Under-eye shadow', value: Math.abs(scan.skin.undereyeDarkness) < 0.3 ? 'Balanced' : Math.abs(scan.skin.undereyeDarkness) < 0.6 ? 'Slight shadow' : 'More shadow', score: Math.max(0, Math.min(100, 100 - Math.abs(scan.skin.undereyeDarkness) * 100)) },
    );
  }
  if (rows.length === 0) return null;
  return (
    <section className="card moggle-enter space-y-3 p-5">
      <div>
        <h2 className="text-base font-bold text-[#F8FAFC]">Skin presentation</h2>
        <p className="mt-0.5 text-xs text-[#8B9BB4]">Lighting-sensitive estimate — not medical or dermatological advice.</p>
      </div>
      {rows.map((r) => (
        <div key={r.key}>
          <div className="flex justify-between gap-2 text-xs">
            <span className="font-semibold text-[#CBD5E1]">{r.label}</span>
            <span className="font-bold text-[#A78BFA]">{r.value}</span>
          </div>
          {r.score !== null && (
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className="moggle-bar-fill h-full rounded-full bg-purpleGlow" style={{ width: `${Math.max(0, Math.min(100, r.score))}%` }} />
            </div>
          )}
        </div>
      ))}
    </section>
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
          {overall !== null ? animatedOverall.toFixed(1) : '—'}
        </span>
        <span className="mt-1 text-[10px] font-semibold tabular-nums text-white/60">/ 100</span>
      </div>
    </div>
  );
}

function MetricBar({ label, value, max, display }: { label: string; value: number; max: number; display: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="font-semibold text-[#CBD5E1]">{label}</span>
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
      <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#CBD5E1]/90">
        {items.map((i) => <li key={i.id}>• {i.label}</li>)}
      </ul>
    </div>
  );
}
