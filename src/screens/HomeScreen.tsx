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
  const unchecked = (plan?.items ?? []).filter((i) => !todayDone[i.id]).slice(0, 3);

  return (
    <div className="space-y-5 pt-2 pb-28">
      <UpdateBanner info={updateInfo} />

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-[#C4B5FD]">100% On-Device</p>
        <h1 className="mt-1 text-3xl font-extrabold text-[#F8FAFC]">Hey, {displayName(profile)}</h1>
        <p className="mt-1 text-sm text-slateDark/65">
          {minor
            ? 'A calm, private space to understand your natural proportions.'
            : 'Clear geometry, honest explanations, and gentle daily consistency.'}
        </p>
      </div>

      {/* Hero CTA */}
      <button onClick={() => go('capture')} className="moggle-hero relative w-full overflow-hidden rounded-2xl p-6 text-left text-[#F8FAFC] shadow-hero">
        <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#A78BFA]/25 blur-2xl" />
        <p className="text-[11px] font-semibold uppercase tracking-widest text-[#C4B5FD]">Start your scan</p>
        <p className="mt-2 text-2xl font-extrabold">Scan Face</p>
        <p className="mt-1 text-xs text-[#CBD5E1]">Photos never leave your phone</p>
        <span className="moggle-btn-primary mt-5 inline-flex px-4 py-2 text-xs">Open camera →</span>
      </button>

      {/* Latest score + streak */}
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => go('progress')} className="card p-4 text-left tabular-nums">
          <p className="text-xs font-semibold text-[#8B9BB4]">Latest Score</p>
          <p className="moggle-score-gradient mt-1 text-3xl font-extrabold">
            {latestScan?.metrics.overall !== null && latestScan?.metrics.overall !== undefined ? latestScan.metrics.overall.toFixed(1) : '—'}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full" style={{ width: `${latestScan?.metrics.overall ?? 0}%`, background: 'linear-gradient(90deg, #7C3AED 0%, #38BDF8 100%)' }} />
          </div>
          <p className="mt-1.5 text-[11px] text-[#8B9BB4]">
            {latestScan ? `${latestScan.confidence}% confidence` : 'No scan yet'}
          </p>
        </button>
        <button onClick={() => go('routine')} className="card p-4 text-left tabular-nums">
          <p className="text-xs font-semibold text-[#8B9BB4]">Daily Streak</p>
          <p className="mt-1 text-3xl font-extrabold text-[#34D399]">{streak}</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[#34D399]" style={{ width: `${Math.min(100, streak * 10)}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] text-[#8B9BB4]">day{streak === 1 ? '' : 's'} in a row</p>
        </button>
      </div>

      {/* Today's top habits */}
      <section className="card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#F8FAFC]">Today’s top habits</h2>
          <button onClick={() => go('routine')} className="text-xs font-bold text-[#A78BFA]">See all</button>
        </div>
        {unchecked.length === 0 ? (
          <p className="mt-3 text-sm text-emerald">You’re all caught up for today.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {unchecked.map((h) => (
              <li key={h.id}>
                <label className={`moggle-card-nested flex items-start gap-3 rounded-xl border p-3 text-xs ${todayDone[h.id] ? 'border-[#7C3AED] bg-[#7C3AED]/20 text-[#64748B]' : 'border-[#475569] text-[#CBD5E1]'}`}>
                  <input type="checkbox" checked={!!todayDone[h.id]} onChange={() => onToggleHabit(h.id)} className="mt-0.5 accent-[#7C3AED]" />
                  <span className={todayDone[h.id] ? 'line-through' : undefined}>{h.label}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="rounded-xl border border-[rgba(148,163,184,0.08)] bg-[#0D1426] p-3 text-center text-[11px] text-[#8B9BB4]">
        Informational &amp; self-improvement estimate based on photo geometry — not medical, dermatological, or objective human-worth evaluation.
      </p>
    </div>
  );
}
