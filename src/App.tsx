import { useState } from 'react';
import AuthScreen from './screens/AuthScreen';
import HomeScreen from './screens/HomeScreen';
import CaptureScreen from './screens/CaptureScreen';
import ResultsView from './screens/ResultsView';
import BreakdownScreen from './screens/BreakdownScreen';
import RoutineScreen from './screens/RoutineScreen';
import { getCurrentUser, logout, type AuthUser } from './services/auth';
import type { ScanResult } from './scan';

export type Screen = 'home' | 'capture' | 'rating' | 'breakdown' | 'routine';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(() => getCurrentUser());
  const [screen, setScreen] = useState<Screen>('home');
  const [scan, setScan] = useState<ScanResult | null>(null);

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(u) => {
          setUser(u);
          setScan(null);
          setScreen('home');
        }}
      />
    );
  }

  const handleLogout = async () => {
    await logout();
    setScan(null);
    setScreen('home');
    setUser(null);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header
        className="border-b border-white/5 px-4 py-3"
        style={{ paddingTop: 'max(env(safe-area-inset-top), 0.75rem)' }}
      >
        <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-2">
          <span className="text-lg font-bold">FaceMetric</span>
          <nav className="flex items-center gap-1 text-sm">
            <button className="rounded px-2 py-1 text-slate-400" onClick={() => setScreen('home')}>Home</button>
            <button className="rounded px-2 py-1 text-slate-400" onClick={() => setScreen('routine')}>Routine</button>
          </nav>
          <div className="flex items-center gap-2">
            <span
              className="max-w-[96px] truncate rounded-full border border-white/10 bg-panel px-3 py-1 text-xs text-slate-300 sm:max-w-[150px]"
              title={user.isGuest ? 'Guest session' : user.email}
            >
              {user.isGuest ? 'Guest' : user.email}
            </span>
            <button
              onClick={handleLogout}
              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-400 hover:text-slate-200"
            >
              Log Out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 p-4">
        {screen === 'home' && <HomeScreen go={setScreen} />}
        {screen === 'capture' && (
          <CaptureScreen
            onCapture={(r) => {
              setScan(r);
              setScreen('rating');
            }}
          />
        )}
        {screen === 'rating' && scan && (
          <ResultsView
            scan={scan}
            onReset={() => setScreen('capture')}
            onBreakdown={() => setScreen('breakdown')}
          />
        )}
        {screen === 'breakdown' && scan && <BreakdownScreen metrics={scan.metrics} />}
        {screen === 'routine' && <RoutineScreen />}
      </main>
    </div>
  );
}
