import type { Screen } from '../App';
import type { ScanResult } from '../scan';
import { displayName, isMinor, type UserProfile } from '../services/profile';
import type { RoutinePlan } from '../services/routine';
import type { VersionInfo } from '../services/version';
import UpdateBanner from '../components/UpdateBanner';

export default function HomeScreen({ go, profile, updateInfo, latestScan, streak, plan, todayDone, onToggleHabit }: {
  go: (s: Screen) => void;
  profile: UserProfile;
  updateInfo: VersionInfo | null;
  latestScan: ScanResult | null;
  streak: number;
  plan: RoutinePlan | null;
  todayDone: Record<string, boolean>;
  onToggleHabit: (id: string) => void;
}) {
  const minor = isMinor(profile);
  const planItems = plan?.items ?? [];
  const unchecked = planItems.filter((i) => !todayDone[i.id]).slice(0, 3);
  const allDone = planItems.length > 0 && planItems.every((i) => todayDone[i.id]);
  const overall = latestScan?.metrics.overall ?? null;

  return (
    <div className="space-y-5 pt-2 pb-28">
      <UpdateBanner info={updateInfo} />

      <div className="moggle-enter">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-[#C4B5FD]">100% On-Device</p>
        <h1 className="mt-1 text-3xl font-extrabold text-[#F8FAFC]">Hey, {displayName(profile)}</h1>
        <p className="mt-1 text-sm leading-relaxed text-[#CBD5E1]/70">
          {minor
            ? 'A calm, private space to understand your natural proportions.'
            : 'Clear geometry, honest explanations, and gentle daily consistency.'}
        </p>
      </div>

      {/* Hero CTA */}
      <button
        type="button"
        onClick={() => go('capture')}
        className="moggle-hero moggle-enter moggle-delay-1 relative w-full overflow-hidden rounded-2xl p-6 text-left text-[#F8FAFC] shadow-hero"
      >
        <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#A78BFA]/25 blur-2xl" />
        <p className="text-[11px] font-semibold uppercase tracking-widest text-[#C4B5FD]">Start your scan</p>
        <p className="mt-2 text-2xl font-extrabold">Scan Face</p>
        <p className="mt-1 text-xs text-[#CBD5E1]">Photos never leave your phone</p>
        <span className="moggle-btn-primary mt-5 inline-flex px-4 py-2 text-xs">Open camera →</span>
      </button>

      {/* Latest score + streak */}
      <div className="moggle-enter moggle-delay-2 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => go('progress')} className="card p-4 text-left tabular-nums">
          <p className="text-xs font-semibold text-[#8B9BB4]">Latest Score</p>
          <p className="moggle-score-gradient mt-1 text-3xl font-extrabold">
            {overall !== null ? overall.toFixed(1) : '—'}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(0, Math.min(100, overall ?? 0))}%`,
                background: 'linear-gradient(90deg, #7C3AED 0%, #38BDF8 100%)',
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#8B9BB4]">
            {latestScan ? `${latestScan.confidence}% confidence` : 'No scan yet'}
          </p>
        </button>
        <button type="button" onClick={() => go('routine')} className="card p-4 text-left tabular-nums">
          <p className="text-xs font-semibold text-[#8B9BB4]">Daily Streak</p>
          <p className="mt-1 text-3xl font-extrabold text-[#34D399]">{streak}</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[#34D399]" style={{ width: `${Math.min(100, streak * 10)}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] text-[#8B9BB4]">
            day{streak === 1 ? '' : 's'} in a row
          </p>
        </button>
      </div>

      {/* Today's top habits */}
      <section className="card moggle-enter moggle-delay-3 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#F8FAFC]">Today’s top habits</h2>
          {plan && (
            <button type="button" onClick={() => go('routine')} className="text-xs font-bold text-[#A78BFA]">
              See all
            </button>
          )}
        </div>

        {!plan || planItems.length === 0 ? (
          <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              Take your first scan to build a personal 4-week routine and start tracking daily habits.
            </p>
            <button
              type="button"
              onClick={() => go('capture')}
              className="moggle-btn-secondary mt-3 px-4 py-2 text-xs font-semibold"
            >
              Take a scan
            </button>
          </div>
        ) : allDone ? (
          <div className="mt-3 rounded-xl border border-[#34D399]/20 bg-[#34D399]/10 p-4">
            <p className="text-sm font-semibold text-[#34D399]">You’re all caught up for today.</p>
            <button
              type="button"
              onClick={() => go('routine')}
              className="mt-2 text-xs font-bold text-[#A78BFA]"
            >
              Review your routine →
            </button>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {unchecked.map((h) => (
              <li key={h.id}>
                <label className="moggle-card-nested flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs text-[#CBD5E1]">
                  <input
                    type="checkbox"
                    checked={!!todayDone[h.id]}
                    onChange={() => onToggleHabit(h.id)}
                    className="mt-0.5 h-4 w-4 accent-[#7C3AED]"
                  />
                  <span className="leading-relaxed">{h.label}</span>
                </label>
              </li>
            ))}
            {planItems.length > unchecked.length && (
              <li>
                <button
                  type="button"
                  onClick={() => go('routine')}
                  className="w-full rounded-xl border border-dashed border-white/10 px-3 py-2 text-center text-[11px] font-semibold text-[#8B9BB4]"
                >
                  View all {planItems.length} habits
                </button>
              </li>
            )}
          </ul>
        )}
      </section>

      <p className="rounded-xl border border-white/[0.06] bg-[#0D1426] p-3 text-center text-[11px] leading-relaxed text-[#8B9BB4]">
        Informational &amp; self-improvement estimate based on photo geometry — not medical, dermatological, or objective human-worth evaluation.
      </p>
    </div>
  );
}
