import type { Screen } from '../App';

const TABS: Array<{ id: Screen; label: string; icon: string }> = [
  { id: 'home', label: 'Home', icon: '⌂' },
  { id: 'capture', label: 'Scan', icon: '◎' },
  { id: 'progress', label: 'Progress', icon: '↗' },
  { id: 'routine', label: 'Routine', icon: '✓' },
  { id: 'profile', label: 'Profile', icon: '◉' },
];

export default function BottomNav({ active, go }: { active: Screen; go: (s: Screen) => void }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.35rem)' }}
    >
      <div className="mx-auto flex max-w-xl items-center justify-around px-2 pt-1.5">
        {TABS.map((t) => {
          const isActive = active === t.id || (active === 'rating' && t.id === 'capture') || (active === 'breakdown' && t.id === 'home');
          return (
            <button
              key={t.id}
              onClick={() => go(t.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${isActive ? 'text-purpleBright' : 'text-slateDark/55'}`}
            >
              <span className={`text-lg leading-none ${isActive ? 'scale-110' : ''}`}>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
