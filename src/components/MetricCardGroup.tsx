import type { MetricCardGroup as Group } from '../services/metricCards';
import { scoreTone, toneTextClass } from '../services/format';
import MetricCard from './MetricCard';

/** One pillar header with a single crisp score badge + compact 2-column card grid. */
export default function MetricCardGroup({ group, className = '' }: { group: Group; className?: string }) {
  return (
    <section className={`card space-y-3 p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#F8FAFC]">{group.title}</h2>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
            group.pillarScore !== null
              ? `bg-white/10 ${toneTextClass(scoreTone(group.pillarScore))}`
              : 'bg-white/5 text-[#8B9BB4]'
          }`}
        >
          {group.pillarScore !== null ? Math.round(group.pillarScore) : '—'}
        </span>
      </div>
      {group.cards.length === 0 ? (
        <p className="text-xs text-[#8B9BB4]">No measurements available for this pillar.</p>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {group.cards.map((card) => (
            <MetricCard key={card.id} card={card} />
          ))}
        </div>
      )}
    </section>
  );
}
