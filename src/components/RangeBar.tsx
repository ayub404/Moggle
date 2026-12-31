import { formatMetricValue } from '../services/format';

/** Slim range slider bound strictly to { rawValue, mu, sigmaNeg, sigmaPos }. */
export default function RangeBar({
  rawValue,
  mu,
  sigmaNeg,
  sigmaPos,
  metricKey,
  unit,
}: {
  rawValue: number;
  mu: number;
  sigmaNeg: number;
  sigmaPos: number;
  metricKey?: string;
  unit?: string;
  lowerIsBetter?: boolean;
}) {
  const lo = mu - 3 * Math.max(0.000001, sigmaNeg);
  const hi = mu + 3 * Math.max(0.000001, sigmaPos);
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
  const bandStart = pct(mu - sigmaNeg);
  const bandWidth = Math.max(2, pct(mu + sigmaPos) - bandStart);
  const display = formatMetricValue(rawValue, metricKey, unit);
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#8B9BB4]">
        <span>
          Your value: <strong className="font-semibold tabular-nums text-[#F8FAFC]">{display}</strong>
        </span>
        <span className="text-[10px] text-[#8B9BB4]">Typical band</span>
      </div>
      <div className="relative mt-1.5 h-1.5 w-full rounded-full bg-white/10">
        <div
          className="moggle-bar-fill absolute inset-y-0 rounded-full bg-gradient-to-r from-[#7C3AED]/55 to-[#38BDF8]/45"
          style={{ left: `${bandStart}%`, width: `${bandWidth}%` }}
        />
        <div className="absolute inset-y-0 w-px bg-[#A78BFA]" style={{ left: `${pct(mu)}%` }} />
        <div
          className="moggle-range-marker absolute -top-1.5 h-[18px] w-[18px] rounded-full border-2 border-white bg-[#38BDF8]"
          style={{ left: `${pct(rawValue)}%` }}
          title={display}
        />
      </div>
    </div>
  );
}
