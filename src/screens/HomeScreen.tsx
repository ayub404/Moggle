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
        <p className="text-xs font-bold uppercase tracking-wider text-purple">100% On-Device</p>
        <h1 className="mt-1 text-3xl font-extrabold text-navy">Hey, {displayName(profile)}</h1>
        <p className="mt-1 text-sm text-slateDark/65">
          {minor
            ? 'A calm, private space to understand your natural proportions.'
            : 'Clear geometry, honest explanations, and gentle daily consistency.'}
        </p>
      </div>

      {/* Hero CTA */}
      <button onClick={() => go('capture')} className="hero-gradient relative w-full overflow-hidden rounded-2xl p-6 text-left text-white shadow-hero">
        <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-purpleGlow/30 blur-2xl" />
        <p className="text-xs font-semibold uppercase tracking-wider text-purpleTint">Start your scan</p>
        <p className="mt-2 text-2xl font-extrabold">Scan Face</p>
        <p className="mt-1 text-xs text-purpleTint/85">Photos never leave your phone</p>
        <span className="mt-5 inline-flex rounded-full bg-white/15 px-4 py-2 text-xs font-bold">Open camera →</span>
      </button>

      {/* Latest score + streak */}
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => go('progress')} className="card p-4 text-left">
          <p className="text-xs font-semibold text-slateDark/60">Latest Score</p>
          <p className="mt-1 text-3xl font-extrabold text-purple">
            {latestScan?.metrics.overall !== null && latestScan?.metrics.overall !== undefined ? latestScan.metrics.overall.toFixed(1) : '—'}
          </p>
          <p className="text-[11px] text-slateDark/55">
            {latestScan ? `${latestScan.confidence}% confidence` : 'No scan yet'}
          </p>
        </button>
        <button onClick={() => go('routine')} className="card p-4 text-left">
          <p className="text-xs font-semibold text-slateDark/60">Daily Streak</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald">{streak}</p>
          <p className="text-[11px] text-slateDark/55">day{streak === 1 ? '' : 's'} in a row</p>
        </button>
      </div>

      {/* Today's top habits */}
      <section className="card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-navy">Today’s top habits</h2>
          <button onClick={() => go('routine')} className="text-xs font-bold text-purple">See all</button>
        </div>
        {unchecked.length === 0 ? (
          <p className="mt-3 text-sm text-emerald">You’re all caught up for today.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {unchecked.map((h) => (
              <li key={h.id}>
                <label className="flex items-start gap-3 rounded-xl bg-soft p-3 text-xs text-slateDark">
                  <input type="checkbox" checked={!!todayDone[h.id]} onChange={() => onToggleHabit(h.id)} className="mt-0.5 accent-purpleBright" />
                  <span>{h.label}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="rounded-xl bg-purpleTint/60 p-3 text-center text-[11px] text-indigoDeep">
        Informational &amp; self-improvement estimate based on photo geometry — not medical, dermatological, or objective human-worth evaluation.
      </p>
    </div>
  );
}
