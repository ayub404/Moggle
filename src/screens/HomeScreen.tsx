import type { Screen } from '../App';
import SettingsPanel from '../components/SettingsPanel';

export default function HomeScreen({ go }: { go: (s: Screen) => void }) {
  return (
    <div className="space-y-6 pt-8">
      <h1 className="text-3xl font-extrabold">Your face, measured locally.</h1>
      <p className="text-sm text-slate-400">
        Informational &amp; self-improvement estimate based on photo geometry — not medical,
        dermatological, or objective human-worth evaluation.
      </p>
      <button
        onClick={() => go('capture')}
        className="w-full rounded-xl bg-cyan-400 px-6 py-4 text-lg font-bold text-ink"
      >
        Scan Face
      </button>
      <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
        <span>100% On-Device</span> • <span>Free</span> • <span>Photos Never Leave Your Phone</span>
      </div>
      <SettingsPanel />
      <div className="flex gap-4">
        <button className="flex-1 rounded-xl border border-white/10 p-4 text-sm" onClick={() => go('routine')}>Progress</button>
        <button className="flex-1 rounded-xl border border-white/10 p-4 text-sm" onClick={() => go('routine')}>Routine</button>
      </div>
    </div>
  );
}
