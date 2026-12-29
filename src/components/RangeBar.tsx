/** Mini range bar showing where a raw metric sits relative to mu and sigma. */
export default function RangeBar({
  raw,
  min,
  max,
  sigma,
}: {
  raw: number;
  min: number;
  max: number;
  sigma: number;
}) {
  const mu = (min + max) / 2;
  const span = Math.max(sigma * 3, (max - min) / 2, 1e-6);
  const lo = mu - span;
  const hi = mu + span;
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
  const bandStart = pct(min);
  const bandWidth = Math.max(2, pct(max) - bandStart);
  const marker = pct(raw);
  return (
    <div className="relative mt-2 h-2.5 w-full rounded-full bg-soft">
      <div
        className="absolute inset-y-0 rounded-full bg-purpleGlow/35"
        style={{ left: `${bandStart}%`, width: `${bandWidth}%` }}
      />
      <div className="absolute inset-y-0 left-1/2 w-px bg-purple" />
      <div
        className="absolute -top-1 h-4.5 w-4.5 -translate-x-1/2 rounded-full border-2 border-white bg-purpleBright shadow"
        style={{ left: `${marker}%`, height: '18px', width: '18px' }}
        title={`Raw: ${raw.toFixed(3)}`}
      />
    </div>
  );
}
