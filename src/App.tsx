import { useEffect, useState } from 'react';
import AuthScreen from './screens/AuthScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import HomeScreen from './screens/HomeScreen';
import CaptureScreen from './screens/CaptureScreen';
import ResultsView from './screens/ResultsView';
import BreakdownScreen from './screens/BreakdownScreen';
import RoutineScreen from './screens/RoutineScreen';
import ProgressScreen from './screens/ProgressScreen';
import ProfileScreen from './screens/ProfileScreen';
import BottomNav from './components/BottomNav';
import { getCurrentUser, logout, type AuthUser } from './services/auth';
import { getProfile, type UserProfile } from './services/profile';
import { backend } from './services/backend';
import { computeStreak, dateKey, getDayRecord, getPlan, setHabitDone, type DayRecord, type RoutinePlan } from './services/routine';
import { APP_VERSION, checkForUpdate, type VersionInfo } from './services/version';
import type { ScanResult } from './scan';

export type Screen = 'home' | 'capture' | 'rating' | 'breakdown' | 'routine' | 'progress' | 'profile';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(() => getCurrentUser());
  const [profile, setProfile] = useState<UserProfile>(() => getProfile());
  const [screen, setScreen] = useState<Screen>('home');
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [latestScan, setLatestScan] = useState<ScanResult | null>(null);
  const [streak, setStreak] = useState(0);
  const [plan, setPlan] = useState<RoutinePlan | null>(null);
  const [today, setToday] = useState<DayRecord>({ date: dateKey(), done: {} });
  const [updateInfo, setUpdateInfo] = useState<VersionInfo | null>(null);

  const refreshLocal = async () => {
    try {
      const [scans, s, p, d] = await Promise.all([
        backend.scans.list(),
        computeStreak(),
        getPlan(),
        getDayRecord(dateKey()),
      ]);
      const ordered = [...scans].sort((a, b) => a.createdAt - b.createdAt);
      setLatestScan(ordered.length > 0 ? ordered[ordered.length - 1] : null);
      setStreak(s);
      setPlan(p);
      setToday(d);
      setProfile(getProfile());
    } catch {
      // Local storage unavailable; keep empty state.
    }
  };

  useEffect(() => {
    refreshLocal();
    checkForUpdate(APP_VERSION).then(setUpdateInfo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = (next: Screen) => {
    setScreen(next);
    if (next === 'home' || next === 'routine' || next === 'progress') {
      void refreshLocal();
    }
  };

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(u) => {
          setUser(u);
          setProfile(getProfile());
          setScan(null);
          setScreen('home');
          void refreshLocal();
        }}
      />
    );
  }

  if (!profile.onboardingComplete) {
    return (
      <OnboardingScreen
        onComplete={() => {
          setProfile(getProfile());
          setScreen('home');
          void refreshLocal();
        }}
      />
    );
  }

  const handleLogout = async () => {
    await logout();
    setScan(null);
    setLatestScan(null);
    setStreak(0);
    setPlan(null);
    setToday({ date: dateKey(), done: {} });
    setProfile(getProfile());
    setScreen('home');
    setUser(null);
  };

  const toggleHabit = async (id: string) => {
    try {
      const next = await setHabitDone(dateKey(), id, !today.done[id]);
      setToday(next);
      setStreak(await computeStreak());
    } catch {
      // Keep the last persisted state if local storage is unavailable.
    }
  };

  return (
    <div className="moggle-atmosphere flex min-h-dvh flex-col">
      <header
        className="moggle-glass-bar px-4 py-3"
        style={{ paddingTop: 'max(env(safe-area-inset-top), 0.75rem)' }}
      >
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
          <span className="text-lg font-extrabold tracking-tight text-[#F8FAFC]">Moggle</span>
          <span
            className="max-w-[130px] truncate rounded-full border border-[#A78BFA]/35 bg-[#7C3AED]/20 px-3 py-1 text-xs font-semibold text-[#EDE9FE]"
            title={user.isGuest ? 'Guest session' : user.email ?? ''}
          >
            {(() => {
              const label = profile.name.trim() || (user.isGuest ? 'G' : user.displayName);
              return label.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'M';
            })()}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-2">
        {screen === 'home' && (
          <HomeScreen
            go={navigate}
            profile={profile}
            updateInfo={updateInfo}
            latestScan={latestScan}
            streak={streak}
            plan={plan}
            todayDone={today.done}
            onToggleHabit={toggleHabit}
          />
        )}
        {screen === 'capture' && (
          <CaptureScreen
            onCapture={(r) => {
              setScan(r);
              setScreen('rating');
              void refreshLocal();
            }}
            onClose={() => navigate('home')}
          />
        )}
        {screen === 'rating' && scan && (
          <ResultsView
            scan={scan}
            profile={profile}
            onBack={() => navigate('home')}
            onReset={() => setScreen('capture')}
            onBreakdown={() => setScreen('breakdown')}
          />
        )}
        {screen === 'breakdown' && scan && (
          <BreakdownScreen scan={scan} profile={profile} onBack={() => setScreen('rating')} />
        )}
        {screen === 'routine' && (
          <RoutineScreen
            profile={profile}
            onChanged={() => void refreshLocal()}
            onStartScan={() => navigate('capture')}
          />
        )}
        {screen === 'progress' && (
          <ProgressScreen
            onOpenScan={(r) => {
              setScan(r);
              setScreen('rating');
            }}
            onScansChanged={refreshLocal}
            onStartScan={() => navigate('capture')}
          />
        )}
        {screen === 'profile' && (
          <ProfileScreen
            onLogout={handleLogout}
            updateInfo={updateInfo}
            onUpdateFound={setUpdateInfo}
            onProfileChanged={setProfile}
          />
        )}
      </main>

      <BottomNav active={screen} go={navigate} />
    </div>
  );
}
