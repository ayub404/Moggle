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
              <span className="tabular-nums text-[#A78BFA]">
                {score === null ? '—' : `${avg.toFixed(1)} / 100`}
              </span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="moggle-bar-fill h-2.5 rounded-full"
                style={{
                  width: `${Math.max(0, Math.min(100, avg))}%`,
                  background: 'linear-gradient(90deg, #7C3AED 0%, #38BDF8 100%)',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
