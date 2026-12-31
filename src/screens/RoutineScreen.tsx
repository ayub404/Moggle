import { useEffect, useState } from 'react';
import {
  computeStreak,
  dateKey,
  getDayRecord,
  getLast7Days,
  getPlan,
  setHabitDone,
  type DayRecord,
  type RoutinePlan,
} from '../services/routine';
import { isMinor, type UserProfile } from '../services/profile';

const GROUPS = ['Morning', 'Evening', 'Grooming & Hair Framing', 'Weekly Check-In'] as const;

export default function RoutineScreen({
  profile,
  onChanged,
  onStartScan,
}: {
  profile: UserProfile;
  onChanged?: () => void;
  onStartScan?: () => void;
}) {
  const [plan, setPlan] = useState<RoutinePlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState<DayRecord>({ date: dateKey(), done: {} });
  const [week, setWeek] = useState<DayRecord[]>([]);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getPlan(), getDayRecord(dateKey()), getLast7Days(), computeStreak()])
      .then(([p, t, w, s]) => {
        if (!active) return;
        setPlan(p);
        setToday(t);
        setWeek(w);
        setStreak(s);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggle = async (id: string) => {
    try {
      const next = await setHabitDone(dateKey(), id, !today.done[id]);
      setToday(next);
      setWeek(await getLast7Days());
      setStreak(await computeStreak());
      onChanged?.();
    } catch {
      // Keep the last persisted state if local storage is unavailable.
    }
  };

  const totalToday = plan?.items.length ?? 0;
  const completedToday = plan
    ? plan.items.filter((i) => !!today.done[i.id]).length
    : 0;

  return (
    <div className="space-y-5 pt-2 pb-28">
      <div>
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Routine</h1>
        <p className="mt-1 text-xs text-[#8B9BB4]">
          {isMinor(profile) ? 'Gentle, age-appropriate habits only.' : 'Small daily habits that support your natural features.'}
        </p>
      </div>

      <div className="moggle-hero moggle-enter flex items-center justify-between gap-3 rounded-2xl p-5 text-white shadow-hero">
        <div>
          <p className="text-xs font-semibold text-[#C4B5FD]">Current streak</p>
          <p className="text-4xl font-extrabold tabular-nums">
            {streak} <span className="text-base font-medium">{streak === 1 ? 'day' : 'days'}</span>
          </p>
          {totalToday > 0 && (
            <p className="mt-1 text-[11px] text-white/65 tabular-nums">
              {completedToday} of {totalToday} checked today
            </p>
          )}
        </div>
        <span className="shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-[#EDE9FE]">
          Consistency over intensity
        </span>
      </div>

      {/* 7-day completion calendar */}
      <section className="card p-5">
        <h2 className="mb-3 text-base font-bold text-[#F8FAFC]">7-day completion</h2>
        <div className="grid grid-cols-7 gap-2">
          {week.map((d) => {
            const count = Object.values(d.done).filter(Boolean).length;
            const isToday = d.date === dateKey();
            return (
              <div
                key={d.date}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2 ${
                  isToday ? 'border-[#A78BFA]/50 bg-[#7C3AED]/20' : 'border-white/[0.08] bg-[#162038]'
                }`}
              >
                <span className={`text-[10px] font-semibold ${isToday ? 'text-[#C4B5FD]' : 'text-[#8B9BB4]'}`}>
                  {new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}
                </span>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                    count > 0 ? 'bg-[#7C3AED] text-white' : 'bg-white/5 text-[#8B9BB4]'
                  }`}
                >
                  {count > 0 ? '✓' : '·'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {loading ? (
        <div className="card p-6 text-sm text-[#8B9BB4]">Loading your routine…</div>
      ) : plan && plan.items.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-[#F8FAFC]">Your 4-week action plan</h2>
          {GROUPS.map((group) => {
            const items = plan.items.filter((i) => i.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="card p-5">
                <h3 className="mb-3 text-sm font-bold text-[#A78BFA]">{group}</h3>
                <ul className="space-y-2">
                  {items.map((item) => {
                    const done = !!today.done[item.id];
                    return (
                      <li key={item.id}>
                        <label
                          className={`moggle-card-nested flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition-colors ${
                            done
                              ? 'border-[#7C3AED]/60 bg-[#7C3AED]/20 text-[#8B9BB4]'
                              : 'border-white/[0.08] text-[#CBD5E1]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={done}
                            onChange={() => void toggle(item.id)}
                            className="mt-0.5 h-4 w-4 accent-[#7C3AED]"
                          />
                          <span className={`leading-relaxed ${done ? 'line-through' : ''}`}>{item.label}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>
      ) : (
        <div className="card p-6">
          <p className="text-sm font-semibold text-[#F8FAFC]">No routine yet</p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#8B9BB4]">
            Take a scan to generate your personal 4-week routine based on your results and goals.
          </p>
          {onStartScan && (
            <button
              type="button"
              onClick={onStartScan}
              className="moggle-btn-primary mt-4 px-5 py-2.5 text-xs"
            >
              Take a scan
            </button>
          )}
        </div>
      )}
    </div>
  );
}
