import type { Recommendation } from '../engine/recommendations';

/** Explainable next steps grounded in this scan's real measurements. */
export default function RecommendationsCard({ items }: { items: Recommendation[] }) {
  if (items.length === 0) return null;
  return (
    <section className="card moggle-enter space-y-2.5 rounded-2xl p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-[#F8FAFC]">Recommendations</h2>
        <span className="text-[10px] font-semibold uppercase tracking-widest text-[#8B9BB4]">
          Based on this scan
        </span>
      </div>
      {items.map((item) => (
        <div key={item.id} className="moggle-card-nested rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#F8FAFC]">{item.title}</p>
            <span className="shrink-0 rounded-full bg-purpleTint px-2 py-0.5 text-[10px] font-bold text-[#A78BFA]">
              {item.category}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">{item.detail}</p>
        </div>
      ))}
    </section>
  );
}
