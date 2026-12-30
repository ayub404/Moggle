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
    <div
      className="fixed inset-x-0 bottom-0 z-30 px-0 pb-[env(safe-area-inset-bottom)] sm:bottom-3 sm:px-3"
    >
      <nav className="moggle-glass-bar mx-auto flex w-full max-w-[460px] items-center justify-around rounded-none px-2 py-1.5 shadow-card sm:rounded-2xl">
        {TABS.map((t) => {
          const isActive = active === t.id || (active === 'rating' && t.id === 'capture') || (active === 'breakdown' && t.id === 'home');
          return (
            <button
              key={t.id}
              onClick={() => go(t.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-1.5 text-[11px] font-semibold ${isActive ? 'bg-[#7C3AED]/20 text-[#A78BFA]' : 'text-[#8B9BB4]'}`}
            >
              <span className="text-lg leading-none">{t.icon}</span>
              <span>{t.label}</span>
              <span className={`h-1 w-1 rounded-full ${isActive ? 'bg-[#A78BFA] shadow-[0_0_6px_rgba(167,139,250,0.9)]' : 'bg-transparent'}`} aria-hidden="true" />
            </button>
          );
        })}
      </nav>
    </div>
  );
}
