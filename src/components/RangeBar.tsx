import { formatMetricValue, metricTargetHint } from '../services/format';

/** Mini range bar bound strictly to { rawValue, mu, sigmaNeg, sigmaPos }. */
export default function RangeBar({
  rawValue,
  mu,
  sigmaNeg,
  sigmaPos,
  metricKey,
  unit,
  lowerIsBetter,
}: {
  rawValue: number;
  mu: number;
  sigmaNeg: number;
  sigmaPos: number;
  metricKey?: string;
  unit?: string;
  lowerIsBetter?: boolean;
}) {
  const lo = mu - 3 * Math.max(1e-6, sigmaNeg);
  const hi = mu + 3 * Math.max(1e-6, sigmaPos);
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
  const bandStart = pct(mu - sigmaNeg);
  const bandWidth = Math.max(2, pct(mu + sigmaPos) - bandStart);
  const display = formatMetricValue(rawValue, metricKey, unit);
  const isLower = lowerIsBetter ?? false;
  return (
    <div className="mt-2.5">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#8B9BB4]">
        <span>
          Your result: <strong className="font-semibold text-[#F8FAFC]">{display}</strong>
        </span>
        <span className="text-right">{metricTargetHint(metricKey, isLower)}</span>
      </div>
      <div className="relative mt-1.5 h-2.5 w-full rounded-full bg-white/10">
        <div
          className="moggle-bar-fill absolute inset-y-0 rounded-full bg-gradient-to-r from-[#7C3AED]/45 to-[#38BDF8]/35"
          style={{ left: `${bandStart}%`, width: `${bandWidth}%` }}
        />
        <div className="absolute inset-y-0 w-px bg-[#A78BFA]" style={{ left: `${pct(mu)}%` }} />
        <div
          className="moggle-range-marker absolute -top-1 h-[18px] w-[18px] rounded-full border-2 border-white bg-[#38BDF8]"
          style={{ left: `${pct(rawValue)}%` }}
          title={display}
        />
      </div>
    </div>
  );
}
