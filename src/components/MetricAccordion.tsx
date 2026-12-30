import { METRICS } from '../engine/config';
import type { MetricId, MetricResult } from '../engine/types';

function deviationFromIdeal(raw: number, min: number, max: number): number {
  if (raw >= min && raw <= max) return 0;
  return raw < min ? min - raw : raw - max;
}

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
  const scored = cfg.sigma !== null && cfg.idealMin !== null && cfg.idealMax !== null;
  return (
    <div className="moggle-card-nested rounded-xl border p-4">
      <button onClick={onToggle} className="flex w-full items-center justify-between text-left">
        <span className="text-sm font-semibold text-[#F8FAFC]">{metric.replace(/([A-Z])/g, ' $1').toLowerCase()}</span>
        <span className="text-[#A78BFA]">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-2 text-xs leading-relaxed text-slateDark">
          <p><strong>Raw:</strong> {result.raw === null ? '—' : result.raw} {cfg.unit}</p>
          <p><strong>Target range:</strong> {scored ? `[${cfg.idealMin}, ${cfg.idealMax}] (σ=${cfg.sigma})` : 'Descriptive — no normative target'}</p>
          <p><strong>Score:</strong> {result.score === null ? 'Not scored (descriptive)' : result.score.toFixed(1)}</p>
          {scored && result.raw !== null && (
            <p><strong>Deviation:</strong> {deviationFromIdeal(result.raw, cfg.idealMin!, cfg.idealMax!)}</p>
          )}
          <p>{cfg.explanation}</p>
          <p className="text-slateDark/70"><strong>Formula:</strong> {cfg.formula}</p>
          <p className="text-slateDark/60"><strong>Source:</strong> {cfg.source}</p>
          <p><strong>Confidence:</strong> {result.confidence}{result.reason ? ` (${result.reason})` : ''}</p>
        </div>
      )}
    </div>
  );
}
