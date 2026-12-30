/** Mini range bar bound strictly to { rawValue, mu, sigmaNeg, sigmaPos }. */
export default function RangeBar({
  rawValue,
  mu,
  sigmaNeg,
  sigmaPos,
}: {
  rawValue: number;
  mu: number;
  sigmaNeg: number;
  sigmaPos: number;
}) {
  const lo = mu - 3 * Math.max(1e-6, sigmaNeg);
  const hi = mu + 3 * Math.max(1e-6, sigmaPos);
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
  const bandStart = pct(mu - sigmaNeg);
  const bandWidth = Math.max(2, pct(mu + sigmaPos) - bandStart);
  return (
    <div className="relative mt-2 h-2.5 w-full rounded-full bg-white/10">
      <div
        className="moggle-bar-fill absolute inset-y-0 rounded-full bg-[#A78BFA]/35"
        style={{ left: `${bandStart}%`, width: `${bandWidth}%` }}
      />
      <div className="absolute inset-y-0 w-px bg-[#A78BFA]" style={{ left: `${pct(mu)}%` }} />
      <div
        className="moggle-range-marker absolute -top-1 h-[18px] w-[18px] rounded-full border-2 border-white bg-[#38BDF8]"
        style={{ left: `${pct(rawValue)}%` }}
        title={`Raw: ${rawValue.toFixed(3)}`}
      />
    </div>
  );
}
