import { clearAllLocalData } from '../services/storage';

export default function SettingsPanel() {
  return (
    <div className="space-y-4 rounded-2xl border border-white/10 bg-panel p-4">
      <h2 className="font-semibold">Settings</h2>
      <p className="text-xs text-slate-500">
        Informational &amp; self-improvement estimate based on photo geometry — not medical, dermatological, or objective human-worth evaluation.
      </p>
      <button
        onClick={async () => {
          await clearAllLocalData();
          alert('All local data deleted.');
        }}
        className="w-full rounded-xl border border-red-500/50 bg-red-500/10 py-2 text-sm text-red-300"
      >
        Delete All Local Data
      </button>
    </div>
  );
}
