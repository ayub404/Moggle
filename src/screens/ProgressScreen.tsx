import { useEffect, useRef, useState } from 'react';
import { backend } from '../services/backend';
import type { ScanResult } from '../scan';
import { PILLARS } from '../engine/config';
import type { PillarId } from '../engine/types';

function shortDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function timeOf(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export default function ProgressScreen({
  onOpenScan,
  onScansChanged,
  onStartScan,
}: {
  onOpenScan?: (scan: ScanResult) => void;
  onScansChanged?: () => void;
  onStartScan?: () => void;
} = {}) {
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [beforeIdx, setBeforeIdx] = useState(0);
  const [afterIdx, setAfterIdx] = useState(0);
  const [split, setSplit] = useState(50);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const draggingRef = useRef(false);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    backend.scans.list()
      .then((s) => {
        const sorted = [...s].sort((a, b) => a.createdAt - b.createdAt);
        setScans(sorted);
        setBeforeIdx(0);
        setAfterIdx(Math.max(0, sorted.length - 1));
      })
      .catch(() => setScans([]))
      .finally(() => setLoading(false));
  }, []);

  const removeScan = async (id: string) => {
    try {
      await backend.scans.remove(id);
    } catch {
      setConfirmDeleteId(null);
      return;
    }
    setConfirmDeleteId(null);
    setScans((prev) => {
      const next = prev.filter((s) => s.id !== id);
      setBeforeIdx(0);
      setAfterIdx(Math.max(0, next.length - 1));
      return next;
    });
    onScansChanged?.();
  };

  if (loading) {
    return (
      <div className="space-y-4 pt-2 pb-28">
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Progress</h1>
        <div className="card p-6 text-sm text-[#8B9BB4]">Loading your scans…</div>
      </div>
    );
  }

  if (scans.length === 0) {
    return (
      <div className="space-y-4 pt-2 pb-28">
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Progress</h1>
        <div className="card p-6">
          <p className="text-sm font-semibold text-[#F8FAFC]">No scans yet</p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#8B9BB4]">
            Take your first scan to start tracking progress. Everything stays on this device.
          </p>
          {onStartScan && (
            <button
              type="button"
              onClick={onStartScan}
              className="moggle-btn-primary mt-4 px-5 py-2.5 text-xs"
            >
              Take your first scan
            </button>
          )}
        </div>
      </div>
    );
  }

  const before = scans[Math.min(beforeIdx, scans.length - 1)] ?? scans[0];
  const after = scans[Math.min(afterIdx, scans.length - 1)] ?? scans[scans.length - 1];
  const first = scans[0];
  const latest = scans[scans.length - 1];
  const latestScore = latest.metrics.overall;
  const firstScore = first.metrics.overall;
  const rawDelta = latestScore !== null && firstScore !== null ? latestScore - firstScore : null;
  const deltaRounded = rawDelta !== null ? Math.round(rawDelta * 10) / 10 : null;
  const deltaLabel = scans.length <= 1 || deltaRounded === null
    ? 'Baseline set'
    : `${deltaRounded > 0 ? '+' : ''}${deltaRounded.toFixed(1)} pts`;
  const deltaTone = scans.length <= 1 || deltaRounded === null
    ? 'bg-white/15 text-[#EDE9FE]'
    : deltaRounded > 0.05
      ? 'bg-emerald/20 text-emerald'
      : deltaRounded < -0.05
        ? 'bg-rose/20 text-rose'
        : 'bg-white/15 text-[#CBD5E1]';
  const pillarIds = Object.keys(PILLARS) as PillarId[];
  const newestFirst = [...scans].sort((a, b) => b.createdAt - a.createdAt);

  const updateSplit = (clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    setSplit(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
  };

  return (
    <div className="space-y-5 pt-2 pb-28">
      <div>
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Progress</h1>
        <p className="mt-1 text-xs text-[#8B9BB4]">Compare scans taken in similar lighting for honest, apple-to-apple trends.</p>
      </div>

      {/* Top summary card */}
      <section className="moggle-card moggle-enter rounded-2xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#8B9BB4]">Latest Score</p>
            <p className="moggle-score-gradient mt-1 text-4xl font-extrabold leading-none tabular-nums">
              {latestScore !== null ? latestScore.toFixed(1) : '—'}
            </p>
            <p className="mt-1.5 text-[11px] tabular-nums text-[#8B9BB4]">
              {shortDate(latest.createdAt)} · out of 100
            </p>
          </div>
          <span className={`rounded-full px-3 py-1.5 text-[11px] font-bold tabular-nums ${deltaTone}`}>
            {deltaLabel}
          </span>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
          <span className="text-[#8B9BB4]">Change since first scan</span>
          <span className="font-semibold tabular-nums text-[#CBD5E1]">
            {firstScore !== null ? firstScore.toFixed(1) : '—'} → {latestScore !== null ? latestScore.toFixed(1) : '—'}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs">
          <span className="text-[#8B9BB4]">Total Scans</span>
          <span className="font-bold tabular-nums text-[#F8FAFC]">{scans.length}</span>
        </div>
      </section>

      {/* Score trend chart */}
      <section className="card moggle-enter moggle-delay-1 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-bold text-[#F8FAFC]">Score trend</h2>
          <span className="text-[11px] text-[#8B9BB4]">Overall · out of 100</span>
        </div>
        <div className="mt-3">
          <TrendChart scans={scans} />
        </div>
        {scans.length === 1 && (
          <p className="mt-2 text-center text-[11px] text-[#8B9BB4]">
            Baseline set — take another scan to see your trend.
          </p>
        )}
      </section>

      {/* Pillar change pills */}
      <section className="card moggle-enter moggle-delay-2 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-bold text-[#F8FAFC]">Pillar changes</h2>
          <span className="text-[11px] text-[#8B9BB4]">{shortDate(before.createdAt)} → {shortDate(after.createdAt)}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {pillarIds.map((id) => {
            const b = before.metrics.pillars[id];
            const a = after.metrics.pillars[id];
            const dRaw = b !== null && a !== null ? a - b : null;
            const d = dRaw !== null ? Math.round(dRaw * 10) / 10 : null;
            const flat = d !== null && Math.abs(d) < 0.05;
            const deltaText = d === null ? '—' : flat ? '0.0' : `${d > 0 ? '+' : ''}${d.toFixed(1)}`;
            return (
              <div
                key={id}
                className="moggle-card-nested flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                title={b !== null && a !== null ? `${b.toFixed(1)} → ${a.toFixed(1)}` : undefined}
              >
                <span className="truncate font-semibold text-[#F8FAFC]">{PILLARS[id].label}</span>
                <span className={`shrink-0 font-bold tabular-nums ${d === null || flat ? 'text-[#8B9BB4]' : d > 0 ? 'text-emerald' : 'text-rose'}`}>
                  {deltaText}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Before / After comparison slider */}
      <section className="card moggle-enter moggle-delay-2 space-y-3 p-5">
        <h2 className="text-base font-bold text-[#F8FAFC]">Before / After comparison</h2>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-semibold text-[#CBD5E1]">
            Before
            <select className="input-field mt-1 text-xs" value={beforeIdx} onChange={(e) => setBeforeIdx(Number(e.target.value))}>
              {scans.map((s, i) => (
                <option key={s.id} value={i}>
                  {shortDate(s.createdAt)} · {s.metrics.overall?.toFixed(1) ?? '—'}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-[#CBD5E1]">
            After
            <select className="input-field mt-1 text-xs" value={afterIdx} onChange={(e) => setAfterIdx(Number(e.target.value))}>
              {scans.map((s, i) => (
                <option key={s.id} value={i}>
                  {shortDate(s.createdAt)} · {s.metrics.overall?.toFixed(1) ?? '—'}
                </option>
              ))}
            </select>
          </label>
        </div>

        {before.imageDataUrl && after.imageDataUrl ? (
          <div
            ref={frameRef}
            className="relative aspect-[3/4] w-full touch-none select-none overflow-hidden rounded-2xl border border-white/10 bg-[#0B1120]"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).tagName === 'INPUT') return;
              draggingRef.current = true;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              updateSplit(e.clientX);
            }}
            onPointerMove={(e) => {
              if (draggingRef.current) updateSplit(e.clientX);
            }}
            onPointerUp={(e) => {
              draggingRef.current = false;
              e.currentTarget.releasePointerCapture?.(e.pointerId);
            }}
            onPointerCancel={() => { draggingRef.current = false; }}
          >
            <img src={before.imageDataUrl} alt={`Before scan ${shortDate(before.createdAt)}`} className="absolute inset-0 h-full w-full object-cover object-center" />
            <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
              <img src={after.imageDataUrl} alt={`After scan ${shortDate(after.createdAt)}`} className="absolute inset-0 h-full w-full object-cover object-center" />
            </div>
            <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-[#070B14]/65 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
              Before · {shortDate(before.createdAt)}
            </span>
            <span className="absolute right-3 top-3 rounded-full border border-white/15 bg-[#070B14]/65 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
              After · {shortDate(after.createdAt)}
            </span>
            <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white/80 shadow" style={{ left: `${split}%` }}>
              <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-[#070B14]/65 text-white backdrop-blur-sm">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 7l-4 5 4 5M15 7l4 5-4 5" />
                </svg>
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(split)}
              onChange={(e) => setSplit(Number(e.target.value))}
              aria-label="Before and after divider"
              className="absolute inset-x-0 bottom-3 mx-auto w-4/5 accent-[#7C3AED]"
            />
          </div>
        ) : (
          <p className="moggle-card-nested rounded-2xl p-4 text-xs text-[#8B9BB4]">Photos are available only for scans captured on this device.</p>
        )}

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="moggle-card-nested rounded-xl p-3">
            <p className="font-bold tabular-nums text-[#F8FAFC]">Before · {before.metrics.overall?.toFixed(1) ?? '—'}</p>
            <p className="mt-0.5 text-[11px] text-[#8B9BB4]">{shortDate(before.createdAt)} · {before.confidence}% confidence</p>
          </div>
          <div className="rounded-xl border border-[#A78BFA]/20 bg-purpleTint p-3">
            <p className="font-bold tabular-nums text-[#C4B5FD]">After · {after.metrics.overall?.toFixed(1) ?? '—'}</p>
            <p className="mt-0.5 text-[11px] text-[#8B9BB4]">{shortDate(after.createdAt)} · {after.confidence}% confidence</p>
          </div>
        </div>
      </section>

      {/* Scan history */}
      <section className="card p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-bold text-[#F8FAFC]">Scan history</h2>
          <span className="text-[11px] text-[#8B9BB4]">{scans.length} total</span>
        </div>
        <ul className="mt-2 divide-y divide-white/10">
          {newestFirst.map((scan) => {
            const confirming = confirmDeleteId === scan.id;
            return (
              <li key={scan.id} className="flex items-center gap-3 py-3">
                <button
                  type="button"
                  onClick={() => onOpenScan?.(scan)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  {scan.imageDataUrl ? (
                    <img src={scan.imageDataUrl} alt="" className="h-16 w-12 shrink-0 rounded-lg border border-white/10 object-cover object-center" />
                  ) : (
                    <span className="h-16 w-12 shrink-0 rounded-lg border border-white/10 bg-white/5" aria-hidden="true" />
                  )}
                  <span className="min-w-0">
                    <span className="block text-sm font-bold tabular-nums text-[#F8FAFC]">
                      {shortDate(scan.createdAt)}
                      <span className="ml-2 text-[11px] font-semibold text-[#C4B5FD]">
                        {scan.metrics.overall !== null ? `${scan.metrics.overall.toFixed(1)} / 100` : 'No score'}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[11px] tabular-nums text-[#8B9BB4]">
                      {timeOf(scan.createdAt)} · {scan.confidence}% confidence
                    </span>
                    <span className="mt-0.5 block text-[10px] text-[#8B9BB4]">Tap to open report</span>
                  </span>
                </button>
                {confirming ? (
                  <span className="flex shrink-0 flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => void removeScan(scan.id)}
                      className="rounded-lg bg-rose/20 px-2 py-1 text-[10px] font-bold text-rose"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-lg bg-white/5 px-2 py-1 text-[10px] font-semibold text-[#8B9BB4]"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(scan.id)}
                    aria-label={`Delete scan from ${shortDate(scan.createdAt)}`}
                    className="shrink-0 rounded-lg p-2 text-[#8B9BB4] hover:text-rose"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M10 11v6M14 11v6" />
                    </svg>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function smoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function TrendChart({ scans }: { scans: ScanResult[] }) {
  const data = scans
    .map((scan) => ({ scan, value: scan.metrics.overall }))
    .filter((p): p is { scan: ScanResult; value: number } => p.value !== null && Number.isFinite(p.value));
  if (data.length === 0) {
    return <p className="py-6 text-center text-xs text-[#8B9BB4]">No overall scores yet.</p>;
  }
  const W = 320;
  const H = 156;
  const padL = 12;
  const padR = 14;
  const padT = 20;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xFor = (i: number) => (data.length === 1 ? W / 2 : padL + (i / (data.length - 1)) * plotW);
  const yFor = (v: number) => padT + (1 - Math.max(0, Math.min(100, v)) / 100) * plotH;
  const pts = data.map((p, i) => ({ x: xFor(i), y: yFor(p.value), value: p.value, scan: p.scan }));
  const linePath = smoothPath(pts);
  const bottom = (padT + plotH).toFixed(1);
  const areaPath = pts.length > 1
    ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${bottom} L ${pts[0].x.toFixed(1)} ${bottom} Z`
    : '';
  const labelIdxs = pts.length <= 4
    ? pts.map((_, i) => i)
    : [0, Math.round((pts.length - 1) / 2), pts.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Overall score trend across saved scans">
      <defs>
        <linearGradient id="moggleTrendArea" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#A78BFA" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="moggleTrendLine" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      {[0, 25, 50, 75, 100].map((v) => (
        <line
          key={v}
          x1={padL}
          x2={W - padR}
          y1={yFor(v)}
          y2={yFor(v)}
          stroke="rgba(148,163,184,0.12)"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
      ))}
      <text x={W - padR} y={yFor(100) - 4} textAnchor="end" fontSize="8.5" fill="#64748B">100</text>
      <text x={W - padR} y={yFor(0) - 4} textAnchor="end" fontSize="8.5" fill="#64748B">0</text>
      {areaPath && <path d={areaPath} fill="url(#moggleTrendArea)" />}
      {pts.length > 1 && (
        <path d={linePath} fill="none" stroke="url(#moggleTrendLine)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {pts.map((p, idx) => {
        const isLatest = idx === pts.length - 1;
        return (
          <g key={p.scan.id}>
            <circle
              cx={p.x}
              cy={p.y}
              r={isLatest ? 4.5 : 3.5}
              fill="#0B1120"
              stroke={isLatest ? '#38BDF8' : '#A78BFA'}
              strokeWidth="2"
            />
            {isLatest && (
              <text
                x={p.x}
                y={Math.max(11, p.y - 10)}
                textAnchor={pts.length > 1 ? 'end' : 'middle'}
                fontSize="10.5"
                fontWeight="700"
                fill="#F8FAFC"
              >
                {p.value.toFixed(1)}
              </text>
            )}
          </g>
        );
      })}
      {labelIdxs.map((i) => {
        const p = pts[i];
        const anchor: 'start' | 'middle' | 'end' = pts.length > 1 && i === 0 ? 'start' : pts.length > 1 && i === pts.length - 1 ? 'end' : 'middle';
        return (
          <text key={i} x={p.x} y={H - 8} textAnchor={anchor} fontSize="9.5" fill="#8B9BB4">
            {shortDate(p.scan.createdAt)}
          </text>
        );
      })}
    </svg>
  );
}
