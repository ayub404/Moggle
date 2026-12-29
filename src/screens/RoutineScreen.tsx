import { useEffect, useState } from 'react';
import { computeStreak, dateKey, getDayRecord, getLast7Days, getPlan, setHabitDone, type DayRecord, type RoutinePlan } from '../services/routine';
import { isMinor, type UserProfile } from '../services/profile';

const GROUPS = ['Morning', 'Evening', 'Grooming & Hair Framing', 'Weekly Check-In'] as const;

export default function RoutineScreen({ profile }: { profile: UserProfile }) {
  const [plan, setPlan] = useState<RoutinePlan | null>(null);
  const [today, setToday] = useState<DayRecord>({ date: dateKey(), done: {} });
  const [week, setWeek] = useState<DayRecord[]>([]);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    Promise.all([getPlan(), getDayRecord(dateKey()), getLast7Days(), computeStreak()])
      .then(([p, t, w, s]) => { setPlan(p); setToday(t); setWeek(w); setStreak(s); })
      .catch(() => {});
  }, []);

  const toggle = async (id: string) => {
    const next = await setHabitDone(dateKey(), id, !today.done[id]);
    setToday(next);
    setWeek(await getLast7Days());
    setStreak(await computeStreak());
  };

  return (
    <div className="space-y-5 pt-2 pb-28">
      <h1 className="text-2xl font-extrabold text-navy">Routine</h1>

      <div className="hero-gradient flex items-center justify-between rounded-2xl p-5 text-white shadow-hero">
        <div>
          <p className="text-xs font-semibold text-purpleTint">Current streak</p>
          <p className="text-4xl font-extrabold">{streak} <span className="text-base font-medium">days</span></p>
        </div>
        <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">Consistency over intensity</span>
      </div>

      {/* 7-day completion calendar */}
      <section className="card p-5">
        <h2 className="mb-3 text-base font-bold text-navy">7-day completion</h2>
        <div className="grid grid-cols-7 gap-2">
          {week.map((d) => {
            const count = Object.values(d.done).filter(Boolean).length;
            return (
              <div key={d.date} className="flex flex-col items-center gap-1 rounded-xl bg-soft p-2">
                <span className="text-[10px] font-semibold text-slateDark/60">{new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${count > 0 ? 'bg-purpleBright text-white' : 'bg-line text-slateDark/40'}`}>
                  {count > 0 ? '✓' : '·'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {plan ? (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-navy">
            Your 4-week profile-aware plan{isMinor(profile) ? ' (gentle wellness edition)' : ''}
          </h2>
          {GROUPS.map((group) => {
            const items = plan.items.filter((i) => i.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="card p-5">
                <h3 className="mb-3 text-sm font-bold text-purple">{group}</h3>
                <ul className="space-y-2">
                  {items.map((item) => (
                    <li key={item.id}>
                      <label className="flex items-start gap-3 rounded-xl bg-soft p-3 text-xs text-slateDark">
                        <input type="checkbox" checked={!!today.done[item.id]} onChange={() => toggle(item.id)} className="mt-0.5 accent-purpleBright" />
                        <span>{item.label}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      ) : (
        <div className="card p-6 text-sm text-slateDark/70">Take a scan to generate your personal 4-week routine.</div>
      )}
    </div>
  );
}
