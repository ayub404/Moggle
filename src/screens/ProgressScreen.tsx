import { useEffect, useState } from 'react';
import { backend } from '../services/backend';
import type { ScanResult } from '../scan';
import { PILLARS } from '../engine/config';
import type { PillarId } from '../engine/types';

export default function ProgressScreen() {
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [beforeIdx, setBeforeIdx] = useState(0);
  const [afterIdx, setAfterIdx] = useState(0);
  const [split, setSplit] = useState(50);

  useEffect(() => {
    backend.scans.list().then((s) => {
      const sorted = [...s].sort((a, b) => a.createdAt - b.createdAt);
      setScans(sorted);
      setBeforeIdx(0);
      setAfterIdx(Math.max(0, sorted.length - 1));
    }).catch(() => setScans([]));
  }, []);

  if (scans.length === 0) {
    return (
      <div className="space-y-4 pt-2 pb-28">
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Progress</h1>
        <div className="card p-6 text-sm text-slateDark/70">Take your first scan to start tracking local geometry trends over time.</div>
      </div>
    );
  }

  const before = scans[beforeIdx] ?? scans[0];
  const after = scans[afterIdx] ?? scans[scans.length - 1];
  const overallSeries = scans.map((s) => s.metrics.overall).filter((v): v is number => v !== null);
  const pillarIds = Object.keys(PILLARS) as PillarId[];

  return (
    <div className="space-y-5 pt-2 pb-28">
      <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Progress</h1>
      <p className="text-xs text-slateDark/60">Compare local scans taken in similar lighting for meaningful apples-to-apples trends.</p>

      {/* Before / After comparison slider */}
      <section className="card space-y-3 p-5">
        <h2 className="text-base font-bold text-[#F8FAFC]">Before / After comparison</h2>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-semibold text-slateDark">
            Before
            <select className="input-field mt-1 text-xs" value={beforeIdx} onChange={(e) => setBeforeIdx(Number(e.target.value))}>
              {scans.map((s, i) => <option key={s.id} value={i}>{new Date(s.createdAt).toLocaleString()}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-slateDark">
            After
            <select className="input-field mt-1 text-xs" value={afterIdx} onChange={(e) => setAfterIdx(Number(e.target.value))}>
              {scans.map((s, i) => <option key={s.id} value={i}>{new Date(s.createdAt).toLocaleString()}</option>)}
            </select>
          </label>
        </div>

        {before.imageDataUrl && after.imageDataUrl ? (
          <div className="relative aspect-[3/4] w-full overflow-hidden moggle-card-nested rounded-xl border">
            <img src={before.imageDataUrl} alt="Before scan" className="absolute inset-0 h-full w-full object-contain" />
            <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
              <img src={after.imageDataUrl} alt="After scan" className="absolute inset-0 h-full w-full object-contain" />
            </div>
            <div className="absolute inset-y-0 w-0.5 bg-[#F8FAFC] shadow" style={{ left: `${split}%` }} />
            <input
              type="range"
              min={0}
              max={100}
              value={split}
              onChange={(e) => setSplit(Number(e.target.value))}
              aria-label="Before and after divider"
              className="absolute inset-x-0 bottom-2 mx-auto w-4/5 accent-[#7C3AED]"
            />
          </div>
        ) : (
          <p className="moggle-card-nested rounded-xl p-4 text-xs text-slateDark/60">Photos are available only for scans captured on this device.</p>
        )}

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="moggle-card-nested rounded-xl p-3">
            <p className="font-bold text-[#F8FAFC]">Before · {before.metrics.overall?.toFixed(1) ?? '—'}</p>
            <p className="text-slateDark/60">{new Date(before.createdAt).toLocaleDateString()} · {before.confidence}% confidence</p>
          </div>
          <div className="rounded-xl bg-purpleTint p-3">
            <p className="font-bold text-[#C4B5FD]">After · {after.metrics.overall?.toFixed(1) ?? '—'}</p>
            <p className="text-slateDark/60">{new Date(after.createdAt).toLocaleDateString()} · {after.confidence}% confidence</p>
          </div>
        </div>
      </section>

      {/* Trend sparklines */}
      <section className="card space-y-4 p-5">
        <h2 className="text-base font-bold text-[#F8FAFC]">Trends across {scans.length} scan{scans.length === 1 ? '' : 's'}</h2>
        <Sparkline label="Overall" values={overallSeries} />
        {pillarIds.map((p) => (
          <Sparkline
            key={p}
            label={PILLARS[p].label}
            values={scans.map((s) => s.metrics.pillars[p]).filter((v): v is number => v !== null)}
          />
        ))}
      </section>
    </div>
  );
}

function Sparkline({ label, values }: { label: string; values: number[] }) {
  if (values.length === 0) return null;
  const w = 300;
  const h = 44;
  const pts = values.map((v, i) => {
    const x = values.length === 1 ? w / 2 : (i / (values.length - 1)) * w;
    const y = h - (Math.max(0, Math.min(100, v)) / 100) * (h - 6) - 3;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="font-semibold text-slateDark">{label}</span>
        <span className="font-bold text-[#A78BFA]">{values[values.length - 1].toFixed(1)}</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-1 h-11 w-full" preserveAspectRatio="none">
        <polyline points={pts} fill="none" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
