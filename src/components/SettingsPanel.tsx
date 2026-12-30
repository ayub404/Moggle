import { clearAllLocalData } from '../services/storage';

export default function SettingsPanel() {
  return (
    <div className="card space-y-4 p-5">
      <h2 className="text-base font-bold text-[#F8FAFC]">Settings</h2>
      <p className="text-xs text-[#8B9BB4]">
        Informational &amp; self-improvement estimate based on photo geometry — not medical, dermatological, or objective human-worth evaluation.
      </p>
      <button
        onClick={async () => { await clearAllLocalData(); alert('All local scan data deleted.'); }}
        className="w-full rounded-xl border border-rose/50 bg-rose/10 py-2.5 text-sm font-semibold text-rose"
      >
        Delete All Local Data
      </button>
    </div>
  );
}
