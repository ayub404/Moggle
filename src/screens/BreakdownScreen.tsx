import type { ScanResult } from '../scan';
import type { UserProfile } from '../services/profile';
import { buildMetricCardGroups } from '../services/metricCards';
import { framingAdvice } from '../services/report';
import MetricCardGroup from '../components/MetricCardGroup';

export default function BreakdownScreen({ scan, profile, onBack }: {
  scan: ScanResult;
  profile: UserProfile;
  onBack?: () => void;
}) {
  const groups = buildMetricCardGroups(scan);
  const total = groups.reduce((n, g) => n + g.cards.length, 0);
  const measured = groups.reduce(
    (n, g) => n + g.cards.filter((c) => c.rawFormatted !== '—').length,
    0,
  );
  const pct = total > 0 ? Math.round((measured / total) * 100) : 0;

  return (
    <div className="space-y-4 pt-2 pb-28">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to report"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#CBD5E1] active:opacity-70"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
          )}
          <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Breakdown</h1>
        </div>
        <span className="pill bg-purpleTint tabular-nums text-[#A78BFA]">{pct}% measured</span>
      </div>
      <p className="text-xs leading-relaxed text-[#8B9BB4]">
        Tap any card for what it means, your value, and one honest takeaway.
      </p>

      {groups.map((group, idx) => (
        <MetricCardGroup
          key={group.key}
          group={group}
          className={`moggle-enter ${idx === 0 ? 'moggle-delay-1' : 'moggle-delay-2'}`}
        />
      ))}

      <section className="card p-5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#A78BFA]">Framing &amp; presentation</p>
        <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">{framingAdvice(profile)}</p>
      </section>
    </div>
  );
}
