import { METRICS } from '../engine/config';
import type { MetricId, MetricResult } from '../engine/types';
import { describeMetric, formatMetricValue, humanMetricLabel, V2_KEY_BY_LEGACY_ID } from '../services/format';

export default function MetricAccordion({
  metric,
  result,
  open,
  onToggle,
}: {
  metric: MetricId;
  result: MetricResult;
  open: boolean;
  onToggle: () => void;
}) {
  const cfg = METRICS[metric];
  const v2Key = V2_KEY_BY_LEGACY_ID[metric] ?? metric;
  const label = humanMetricLabel(v2Key);
  const status =
    result.confidence === 'high' ? 'Reliable' : result.confidence === 'low' ? 'Limited' : 'Not available';
  const displayValue = result.raw === null ? null : formatMetricValue(result.raw, v2Key);
  return (
    <div className="moggle-card-nested rounded-2xl border p-4">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-[#F8FAFC]">{label}</span>
          <span className="mt-0.5 block text-[11px] tabular-nums text-[#8B9BB4]">
            {displayValue ?? 'Not available in this photo'}
            {result.score !== null ? ` · ${result.score.toFixed(1)} / 100` : ' · Not scored'}
          </span>
        </span>
        <span className="text-[#A78BFA]" aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#CBD5E1]">
          <p>{describeMetric(v2Key, result.score)}</p>
          <p className="text-[11px] text-[#8B9BB4]">
            Your result:{' '}
            <strong className="font-semibold text-[#F8FAFC]">{displayValue ?? '—'}</strong>
            {' · '}
            {result.score === null ? 'Not scored' : `Score ${result.score.toFixed(1)} / 100`}
          </p>
          <details className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
            <summary className="cursor-pointer text-[11px] font-semibold text-[#A78BFA]">Technical details</summary>
            <div className="mt-2 space-y-1.5 text-[11px] text-[#8B9BB4]">
              <p><strong className="text-[#CBD5E1]">Formula:</strong> {cfg.formula}</p>
              <p><strong className="text-[#CBD5E1]">Source:</strong> {cfg.source}</p>
              <p><strong className="text-[#CBD5E1]">Reading quality:</strong> {status}</p>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
