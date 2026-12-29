import { useEffect, useState } from 'react';
import type { ScanResult } from '../scan';
import LandmarkOverlay, { type OverlayOptions } from '../components/LandmarkOverlay';
import PillarBars from '../components/PillarBars';
import RangeBar from '../components/RangeBar';
import { buildDeepBreakdown, buildExecutiveSummary, buildProfileAwarePlan } from '../services/report';
import { savePlan, type RoutineItem } from '../services/routine';
import { displayName, isMinor, type UserProfile } from '../services/profile';
import { renderShareCard } from '../services/shareCard';

const GROUPS = ['Morning', 'Evening', 'Grooming & Hair Framing', 'Weekly Check-In'] as const;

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
        <h1 className="text-2xl font-extrabold text-navy">Your Report</h1>
        <span className="pill bg-purpleTint text-purple">{new Date(scan.createdAt).toLocaleDateString()}</span>
      </div>

      <p className="rounded-xl border border-line bg-surface px-4 py-2.5 text-[11px] leading-relaxed text-slateDark/70">
        Informational &amp; self-improvement estimate based on photo geometry — not medical, dermatological, or objective human-worth evaluation.
      </p>

      {scan.warnings && scan.warnings.length > 0 && (
        <div className="rounded-2xl border border-amber/35 bg-amber/10 p-4 text-xs text-navy">
          <ul className="list-disc space-y-1 pl-5">{scan.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </div>
      )}

      {/* Hero Summary */}
      <section className="hero-gradient relative overflow-hidden rounded-2xl p-6 text-white shadow-hero">
        <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-purpleGlow/35 blur-2xl" />
        <p className="text-xs font-semibold text-purpleTint">Hey, {displayName(profile)}</p>
        <div className="mt-3 flex items-end justify-between">
          <div>
            <p className="text-xs text-purpleTint/80">Overall</p>
            <p className="text-6xl font-extrabold leading-none">{metrics.overall !== null ? metrics.overall.toFixed(1) : '—'}</p>
            <p className="mt-1 text-xs text-purpleTint/75">/ 100 · {metrics.potential !== null ? metrics.potential.toFixed(1) : '—'} / 10.0 realistic baseline</p>
          </div>
          <span className={`pill ${scan.confidence >= 80 ? 'bg-emerald/20 text-emerald' : scan.confidence >= 50 ? 'bg-amber/20 text-amber' : 'bg-rose/20 text-rose'}`}>
            {scan.confidence}% confidence
          </span>
        </div>
        {scan.pose && (
          <p className="mt-4 text-[11px] text-purpleTint/75">
            Pose: {scan.pose.quality} · yaw {scan.pose.yawDeg.toFixed(1)}° · pitch {scan.pose.pitchDeg.toFixed(1)}° · roll {scan.pose.rollDeg.toFixed(1)}°
          </p>
        )}
      </section>

      {/* Photo + interactive canvas overlay (coordinate mapping untouched) */}
      {landmarks && landmarks.length > 0 && (
        <section className="card p-5">
          <h2 className="mb-3 text-base font-bold text-navy">Photo &amp; landmarks</h2>
          <div className="mb-3 flex flex-wrap gap-2">
            {([
              ['showMesh', 'Mesh'],
              ['showThirds', 'Thirds'],
              ['showSymmetry', 'Symmetry'],
              ['showAngles', 'Angles'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setOverlayOpts((o) => ({ ...o, [key]: !o[key] }))}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${overlayOpts[key] ? 'border-purple bg-purple text-white' : 'border-line bg-soft text-slateDark'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <LandmarkOverlay imageUrl={scan.imageDataUrl} landmarks={landmarks} options={overlayOpts} />
        </section>
      )}

      {/* At-a-Glance Executive Summary */}
      <section className="card space-y-4 p-5">
        <h2 className="text-base font-bold text-navy">At a glance</h2>
        <p className="text-sm leading-relaxed text-slateDark/80">{summary.narrative}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-emerald/10 p-4">
            <p className="text-xs font-bold text-emerald">Top strengths</p>
            {summary.strengths.map((s) => (
              <p key={s.id} className="mt-2 text-xs leading-relaxed text-navy">
                <strong>{s.label}</strong> · raw {s.raw.toFixed(3)} · {s.score.toFixed(0)}/100 — {s.narrative}
              </p>
            ))}
          </div>
          <div className="rounded-xl bg-purpleTint/80 p-4">
            <p className="text-xs font-bold text-purple">Focus areas</p>
            {summary.focus.map((f) => (
              <p key={f.id} className="mt-2 text-xs leading-relaxed text-navy">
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
            <h2 className="text-base font-bold text-navy">{p.title}</h2>
            <span className="pill bg-purpleTint text-purple">{p.pillarScore !== null ? `${p.pillarScore.toFixed(0)}/100` : '—'}</span>
          </div>
          {p.entries.length === 0 && <p className="text-xs text-slateDark/60">No scored sub-metrics available for this pillar.</p>}
          {p.entries.map((e) => (
            <div key={e.id} className="rounded-xl border border-line bg-soft p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-navy">{e.label}</p>
                <span className={`pill ${e.score >= 75 ? 'bg-emerald/15 text-emerald' : e.score >= 50 ? 'bg-amber/15 text-amber' : 'bg-rose/15 text-rose'}`}>
                  {e.score.toFixed(0)}/100
                </span>
              </div>
              <p className="mt-1 text-xs text-slateDark/70">
                Raw: <strong>{e.raw.toFixed(3)}{e.unit === 'deg' ? '°' : ''}</strong> · Target: {e.idealRange ? `${e.idealRange[0]}–${e.idealRange[1]}` : 'descriptive'} · Deviation: {e.deviation.toFixed(3)}
              </p>
              {e.mu !== null && e.sigma !== null && <RangeBar raw={e.raw} min={e.idealRange![0]} max={e.idealRange![1]} sigma={e.sigma} />}
              <p className="mt-3 text-xs leading-relaxed text-slateDark/85">{e.deepExplanation}</p>
              <p className="mt-2 text-xs leading-relaxed text-indigoDeep/85">{e.context}</p>
              <details className="mt-2">
                <summary className="cursor-pointer text-[11px] font-semibold text-purple">Formula &amp; source</summary>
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
          <h2 className="text-base font-bold text-navy">Skin presentation</h2>
          <p className="text-xs text-slateDark/60">Lighting-sensitive photo estimate — not medical or dermatological advice.</p>
          <MetricBar label="Evenness" value={scan.skin.evennessScore} max={100} display={`${scan.skin.evennessScore.toFixed(1)}/100`} />
          <MetricBar label="Redness variance (σa / σb)" value={Math.min(100, (scan.skin.sigmaA + scan.skin.sigmaB) * 10)} max={100} display={`${scan.skin.sigmaA.toFixed(2)} / ${scan.skin.sigmaB.toFixed(2)}`} />
          <MetricBar label="Specular shine" value={scan.skin.specularFraction * 100} max={100} display={`${(scan.skin.specularFraction * 100).toFixed(1)}%`} />
          <MetricBar label="Under-eye brightness delta" value={Math.min(100, Math.abs(scan.skin.undereyeDarkness) * 3)} max={100} display={scan.skin.undereyeDarkness.toFixed(2)} />
        </section>
      )}

      {/* Scan Confidence / quality breakdown */}
      {scan.quality && (
        <section className="card space-y-2 p-5">
          <h2 className="text-base font-bold text-navy">Scan quality</h2>
          <MetricBar label="Brightness" value={scan.quality.sLum * 100} max={100} display={`${(scan.quality.sLum * 100).toFixed(0)}%`} />
          <MetricBar label="Left/right light balance" value={scan.quality.sSym * 100} max={100} display={`${(scan.quality.sSym * 100).toFixed(0)}%`} />
          <MetricBar label="Focus (Laplacian)" value={scan.quality.sFocus * 100} max={100} display={`${(scan.quality.sFocus * 100).toFixed(0)}%`} />
        </section>
      )}

      {/* Profile-aware 4-week Action Plan */}
      <section className="card space-y-3 p-5">
        <h2 className="text-base font-bold text-navy">Your 4-week action plan{minor ? ' (gentle wellness edition)' : ''}</h2>
        {GROUPS.map((group) => {
          const items = plan.items.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return <PlanGroup key={group} group={group} items={items} />;
        })}
      </section>

      {/* Actions */}
      <div className="space-y-3 rounded-2xl border border-line bg-surface p-5">
        <label className="flex items-center gap-2 text-xs font-semibold text-slateDark">
          <input type="checkbox" checked={privacyPhoto} onChange={(e) => setPrivacyPhoto(e.target.checked)} className="accent-purpleBright" />
          Blur/crop photo on share card (privacy mode)
        </label>
        <button onClick={exportShare} disabled={sharing} className="btn-primary w-full disabled:opacity-50">
          {sharing ? 'Rendering story card…' : 'Export 1080×1920 Share Card'}
        </button>
        <button onClick={onReset} className="btn-outline w-full">Scan Another Photo</button>
        <button onClick={onBreakdown} className="w-full py-2 text-xs font-bold text-purple">View full formula breakdown</button>
      </div>
    </div>
  );
}

function MetricBar({ label, value, max, display }: { label: string; value: number; max: number; display: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="font-semibold text-slateDark">{label}</span>
        <span className="font-bold text-purple">{display}</span>
      </div>
      <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-soft">
        <div className="h-full rounded-full bg-purpleGlow" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
      </div>
    </div>
  );
}

function PlanGroup({ group, items }: { group: string; items: RoutineItem[] }) {
  return (
    <div className="rounded-xl bg-soft p-3.5">
      <p className="text-xs font-bold text-purple">{group}</p>
      <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slateDark/85">
        {items.map((i) => <li key={i.id}>• {i.label}</li>)}
      </ul>
    </div>
  );
}
