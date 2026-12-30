import { useState } from 'react';
import { METRICS } from '../engine/config';
import type { FaceMetrics, MetricId } from '../engine/types';
import MetricAccordion from '../components/MetricAccordion';

export default function BreakdownScreen({ metrics }: { metrics: FaceMetrics }) {
  const [openId, setOpenId] = useState<MetricId | null>(null);
  return (
    <div className="space-y-3 pt-2 pb-28">
      <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Formulas &amp; breakdown</h1>
      {(Object.keys(METRICS) as MetricId[]).map((id) => (
        <MetricAccordion
          key={id}
          metric={id}
          result={metrics.results[id]}
          open={openId === id}
          onToggle={() => setOpenId(openId === id ? null : id)}
        />
      ))}
      <ConfidenceBadge metrics={metrics} />
    </div>
  );
}

function ConfidenceBadge({ metrics }: { metrics: FaceMetrics }) {
  const total = Object.keys(metrics.results).length;
  const high = Object.values(metrics.results).filter((r) => r.confidence === 'high').length;
  const pct = total > 0 ? Math.round((high / total) * 100) : 0;
  return <p className="text-xs text-slateDark/60">Metric availability: {pct}% — {pct >= 80 ? 'Good' : 'Partial'}</p>;
}
