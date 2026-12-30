import type { Screen } from '../App';

const TABS: Array<{ id: Screen; label: string; path: string }> = [
  { id: 'home', label: 'Home', path: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10' },
  { id: 'capture', label: 'Scan', path: 'M4 8V5a1 1 0 011-1h3M20 8V5a1 1 0 00-1-1h-3M4 16v3a1 1 0 001 1h3M20 16v3a1 1 0 01-1 1h-3M4 12h16' },
  { id: 'progress', label: 'Progress', path: 'M4 19V5M4 19h16M7 15l4-4 3 3 5-6' },
  { id: 'routine', label: 'Routine', path: 'M9 11l3 3 6-6M20 12a8 8 0 11-4.5-7.2' },
  { id: 'profile', label: 'Profile', path: 'M12 12a4 4 0 100-8 4 4 0 000 8zM5 20a7 7 0 0114 0' },
];

export default function BottomNav({ active, go }: { active: Screen; go: (s: Screen) => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 px-0 pb-[env(safe-area-inset-bottom)] sm:bottom-3 sm:px-3">
      <nav className="moggle-glass-bar mx-auto flex w-full max-w-[460px] items-center justify-around rounded-none px-1.5 py-1.5 shadow-card sm:rounded-2xl">
        {TABS.map((t) => {
          const isActive =
            active === t.id ||
            (active === 'rating' && t.id === 'capture') ||
            (active === 'breakdown' && t.id === 'capture');
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => go(t.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                isActive ? 'bg-[#7C3AED]/20 text-[#C4B5FD]' : 'text-[#8B9BB4] hover:text-[#CBD5E1]'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-[18px] w-[18px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={t.path} />
              </svg>
              <span>{t.label}</span>
              <span
                className={`h-1 w-1 rounded-full ${isActive ? 'bg-[#A78BFA] shadow-[0_0_6px_rgba(167,139,250,0.9)]' : 'bg-transparent'}`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </nav>
    </div>
  );
}
