import { useState } from 'react';
import { METRICS } from '../engine/config';
import type { FaceMetrics, MetricId } from '../engine/types';
import MetricAccordion from '../components/MetricAccordion';

export default function BreakdownScreen({ metrics, onBack }: { metrics: FaceMetrics; onBack?: () => void }) {
  const [openId, setOpenId] = useState<MetricId | null>(null);
  const total = Object.keys(metrics.results).length;
  const available = Object.values(metrics.results).filter((r) => r.raw !== null).length;
  const pct = total > 0 ? Math.round((available / total) * 100) : 0;
  return (
    <div className="space-y-4 pt-2 pb-28">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to report"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#CBD5E1] active:opacity-70"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
          )}
          <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Breakdown</h1>
        </div>
        <span className="pill bg-purpleTint tabular-nums text-[#A78BFA]">{pct}% measured</span>
      </div>
      <p className="text-xs leading-relaxed text-[#8B9BB4]">
        Plain-English explanations of each measurement. Tap a card for details.
      </p>
      <div className="space-y-3">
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
    </div>
  );
}
