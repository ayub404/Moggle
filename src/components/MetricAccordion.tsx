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
    <div className="rounded-xl border border-white/10 bg-panel p-4">
      <button onClick={onToggle} className="flex w-full items-center justify-between text-left">
        <span className="font-semibold">{metric.replace(/([A-Z])/g, ' $1').toLowerCase()}</span>
        <span className="text-slate-400">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-2 text-sm text-slate-300">
          <p><span className="text-slate-400">Raw:</span> {result.raw === null ? '—' : result.raw} {cfg.unit}</p>
          <p>
            <span className="text-slate-400">Target range:</span>{' '}
            {scored ? `[${cfg.idealMin}, ${cfg.idealMax}] (σ=${cfg.sigma})` : 'Descriptive — no normative target'}
          </p>
          <p>
            <span className="text-slate-400">Score:</span>{' '}
            {result.score === null ? 'Not scored (descriptive)' : result.score.toFixed(1)}
          </p>
          {scored && result.raw !== null && (
            <p>
              <span className="text-slate-400">Deviation:</span>{' '}
              {deviationFromIdeal(result.raw, cfg.idealMin!, cfg.idealMax!)}
            </p>
          )}
          <p>{cfg.explanation}</p>
          <p><span className="text-slate-400">Formula:</span> {cfg.formula}</p>
          <p><span className="text-slate-400">Source:</span> {cfg.source}</p>
          <p>
            <span className="text-slate-400">Confidence:</span> {result.confidence}
            {result.reason ? ` (${result.reason})` : ''}
          </p>
        </div>
      )}
    </div>
  );
}
