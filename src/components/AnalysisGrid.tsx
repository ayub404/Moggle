import { buildFeatureLabels } from '../engine/featureLabels';

/** Six descriptive tiles derived strictly from on-device geometry metrics. */
export default function AnalysisGrid({ rawMetrics }: { rawMetrics: Record<string, number> | null | undefined }) {
  const tiles = buildFeatureLabels(rawMetrics);
  return (
    <section className="card moggle-enter moggle-delay-1 space-y-3 p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-[#F8FAFC]">Your Analysis</h2>
        <span className="text-[10px] font-semibold uppercase tracking-widest text-[#A78BFA]">Descriptive</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {tiles.map((tile) => (
          <div key={tile.key} className="moggle-card-nested rounded-2xl p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#8B9BB4]">{tile.label}</p>
            <p className="mt-1.5 text-sm font-bold text-[#F8FAFC] tabular-nums">{tile.classification}</p>
            {tile.note && (
              <p className="mt-1 text-[11px] tabular-nums text-[#8B9BB4]">{tile.note}</p>
            )}
          </div>
        ))}
      </div>
      <p className="text-[11px] leading-relaxed text-[#8B9BB4]">
        Descriptive estimates from this photo&apos;s geometry.
      </p>
    </section>
  );
}
