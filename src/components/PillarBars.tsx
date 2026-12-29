import type { FaceMetrics, PillarId } from '../engine/types';
import { PILLARS } from '../engine/config';

export default function PillarBars({ metrics }: { metrics: FaceMetrics }) {
  return (
    <div className="space-y-3">
      {(Object.keys(PILLARS) as PillarId[]).map((id) => {
        const score = metrics.pillars[id];
        const avg = score ?? 0;
        return (
          <div key={id}>
            <div className="flex justify-between text-sm">
              <span>{PILLARS[id].label}</span>
              <span>{score === null ? '—' : avg.toFixed(1)}</span>
            </div>
            <div className="mt-1 h-3 w-full rounded-full bg-white/10">
              <div className="h-3 rounded-full bg-cyan-400" style={{ width: `${avg}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
