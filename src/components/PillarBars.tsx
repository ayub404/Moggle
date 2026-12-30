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
            <div className="flex justify-between text-xs font-semibold text-[#F8FAFC]">
              <span>{PILLARS[id].label}</span>
              <span className="text-[#A78BFA]">{score === null ? '—' : avg.toFixed(1)}</span>
            </div>
            <div className="mt-1 h-2.5 w-full rounded-full bg-white/10">
              <div className="moggle-bar-fill h-2.5 rounded-full bg-purpleBright" style={{ width: `${avg}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
