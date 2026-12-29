import { useEffect, useState } from 'react';
import { getScans } from '../services/storage';
import { buildCoachPlan } from '../engine/coachRules';
import type { ScanResult } from '../scan';
import type { FaceMetrics } from '../engine/types';

export default function RoutineScreen() {
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    getScans()
      .then((s) => setScans(s))
      .catch(() => setScans([]));
  }, []);

  const latest = scans.length > 0 ? scans[scans.length - 1] : null;
  const plan = latest ? buildCoachPlan(latest.metrics) : null;

  return (
    <div className="space-y-6 pt-4">
      <h1 className="text-2xl font-bold">Routine &amp; Progress</h1>

      {plan ? (
        <>
          <div className="rounded-2xl border border-white/10 bg-panel p-4">
            <h2 className="mb-3 font-semibold">Action plan (4-week)</h2>
            <ol className="space-y-2 text-sm">
              {plan.tasks.map((t) => (
                <li key={t.week}>
                  <span className="font-semibold">Week {t.week}:</span> {t.title} — {t.detail}
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-white/10 bg-panel p-4">
            <h2 className="mb-3 font-semibold">Daily habits (streak: {scans.length})</h2>
            <ul className="space-y-2 text-sm">
              {plan.habits.map((h) => (
                <li key={h.id}>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={done[h.id] ?? false}
                      onChange={() => setDone((d) => ({ ...d, [h.id]: !d[h.id] }))}
                    />
                    {h.label}
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-400">No scans yet. Take a scan to build your routine.</p>
      )}

      <div className="rounded-2xl border border-white/10 bg-panel p-4">
        <h2 className="mb-3 font-semibold">Progress comparison</h2>
        {scans.length < 2 ? (
          <p className="text-sm text-slate-400">Take at least two scans to compare.</p>
        ) : (
          <Comparison scans={scans} />
        )}
      </div>
    </div>
  );
}

function Comparison({ scans }: { scans: ScanResult[] }) {
  const [i, setI] = useState(0);
  const [j, setJ] = useState(1);
  const a = scans[i];
  const b = scans[j] ?? scans[0];
  const fmt = (m: FaceMetrics) => (m.overall !== null ? m.overall.toFixed(1) : '—');
  return (
    <div className="space-y-3 text-sm">
      <label>
        Scan A:{' '}
        <select value={i} onChange={(e) => setI(Number(e.target.value))} className="rounded bg-panel">
          {scans.map((s, idx) => (
            <option key={s.id} value={idx}>{new Date(s.createdAt).toLocaleString()}</option>
          ))}
        </select>
      </label>
      <label>
        Scan B:{' '}
        <select value={j} onChange={(e) => setJ(Number(e.target.value))} className="rounded bg-panel">
          {scans.map((s, idx) => (
            <option key={s.id} value={idx}>{new Date(s.createdAt).toLocaleString()}</option>
          ))}
        </select>
      </label>
      <div className="flex justify-between">
        <span>Overall A: {fmt(a.metrics)}</span>
        <span>Overall B: {fmt(b.metrics)}</span>
      </div>
      <input type="range" min={0} max={scans.length - 1} value={i} onChange={(e) => setI(Number(e.target.value))} />
      <input type="range" min={0} max={scans.length - 1} value={j} onChange={(e) => setJ(Number(e.target.value))} />
    </div>
  );
}
