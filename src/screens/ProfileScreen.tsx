import { useState } from 'react';
import {
  GOAL_OPTIONS,
  SKIN_TYPES,
  STYLING_PRESETS,
  getProfile,
  saveProfile,
  type GoalId,
  type SkinType,
  type StylingPreset,
  type UserProfile,
} from '../services/profile';
import { backend } from '../services/backend';
import { checkForUpdate, type VersionInfo } from '../services/version';

const APP_VERSION = '1.1.0';

export default function ProfileScreen({ onLogout, updateInfo, onUpdateFound }: {
  onLogout: () => void;
  updateInfo: VersionInfo | null;
  onUpdateFound: (info: VersionInfo | null) => void;
}) {
  const [profile, setProfile] = useState<UserProfile>(() => getProfile());
  const [saved, setSaved] = useState(false);
  const [checking, setChecking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [hUnit, setHUnit] = useState<'cm' | 'ftin'>('cm');
  const [wUnit, setWUnit] = useState<'kg' | 'lb'>('kg');

  const patch = (p: Partial<UserProfile>) => {
    setProfile(saveProfile(p));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const checkUpdates = async () => {
    setChecking(true);
    const info = await checkForUpdate(APP_VERSION);
    onUpdateFound(info);
    setChecking(false);
  };

  const exportData = async () => {
    const scans = await backend.scans.list();
    const plan = await backend.routine.getPlan();
    const payload = { exportedAt: new Date().toISOString(), profile: getProfile(), scans, routinePlan: plan };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'moggle-my-data.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteAll = async () => {
    await backend.deleteAllLocalData();
    localStorage.removeItem('facemetric.profile');
    setConfirmDelete(false);
    onLogout();
  };

  return (
    <div className="space-y-5 pt-2 pb-28">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Profile &amp; Settings</h1>
        {saved && <span className="pill bg-emerald/15 text-emerald">Saved</span>}
      </div>

      <section className="card space-y-4 p-5">
        <h2 className="text-base font-bold text-[#F8FAFC]">About you</h2>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slateDark">Name or nickname</label>
          <input className="input-field" value={profile.name} onChange={(e) => patch({ name: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slateDark">Age</label>
          <input className="input-field" type="number" min={13} max={99} value={profile.age ?? ''} onChange={(e) => {
            const n = e.target.value === '' ? null : Number(e.target.value);
            patch({ age: n !== null && n >= 13 && n <= 99 ? n : profile.age });
          }} />
          {profile.age !== null && profile.age < 18 && (
            <p className="mt-1 text-xs text-amber">Age-appropriate wellness language is active.</p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slateDark">Height ({hUnit === 'cm' ? 'cm' : 'ft'})</label>
            <input
              className="input-field"
              type="number"
              value={hUnit === 'cm' ? (profile.heightCm?.toFixed(0) ?? '') : (profile.heightCm ? Math.floor(profile.heightCm / 30.48) : '')}
              onChange={(e) => {
                const n = Number(e.target.value);
                patch({ heightCm: hUnit === 'cm' ? (e.target.value ? n : null) : (e.target.value ? n * 30.48 + ((profile.heightCm ?? 0) % 30.48) : null) });
              }}
            />
            <button type="button" onClick={() => setHUnit(hUnit === 'cm' ? 'ftin' : 'cm')} className="mt-1 text-xs font-semibold text-[#A78BFA]">Switch to {hUnit === 'cm' ? 'ft' : 'cm'}</button>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slateDark">Weight ({wUnit})</label>
            <input
              className="input-field"
              type="number"
              value={wUnit === 'kg' ? (profile.weightKg?.toFixed(1) ?? '') : (profile.weightKg ? (profile.weightKg / 0.45359237).toFixed(1) : '')}
              onChange={(e) => {
                const n = Number(e.target.value);
                patch({ weightKg: e.target.value ? (wUnit === 'kg' ? n : n * 0.45359237) : null });
              }}
            />
            <button type="button" onClick={() => setWUnit(wUnit === 'kg' ? 'lb' : 'kg')} className="mt-1 text-xs font-semibold text-[#A78BFA]">Switch to {wUnit === 'kg' ? 'lb' : 'kg'}</button>
          </div>
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="text-base font-bold text-[#F8FAFC]">Preferences</h2>
        <div>
          <p className="mb-2 text-xs font-semibold text-slateDark">Goals</p>
          <div className="flex flex-wrap gap-2">
            {GOAL_OPTIONS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => patch({ goals: profile.goals.includes(g.id) ? profile.goals.filter((x) => x !== g.id) : [...profile.goals, g.id as GoalId] })}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${profile.goals.includes(g.id) ? 'border-purple bg-purple text-white' : 'border-line bg-[#162038] text-slateDark'}`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold text-slateDark">Skin type</p>
          <div className="flex flex-wrap gap-2">
            {SKIN_TYPES.map((s) => (
              <button key={s} type="button" onClick={() => patch({ skinType: profile.skinType === s ? null : s as SkinType })}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${profile.skinType === s ? 'border-purple bg-purple text-white' : 'border-line bg-[#162038] text-slateDark'}`}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold text-slateDark">Styling preset</p>
          <div className="grid grid-cols-3 gap-2">
            {STYLING_PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => patch({ stylingPreset: p as StylingPreset })}
                className={`rounded-xl border py-2 text-xs font-semibold ${profile.stylingPreset === p ? 'border-purple bg-purple text-white' : 'border-line bg-[#162038] text-slateDark'}`}>
                {p}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card divide-y divide-line p-5">
        <div className="flex items-center justify-between pb-3">
          <div>
            <p className="text-sm font-bold text-[#F8FAFC]">App version</p>
            <p className="text-xs text-slateDark/60">{APP_VERSION} {updateInfo ? `• v${updateInfo.version} available` : '• up to date'}</p>
          </div>
          <button type="button" onClick={checkUpdates} disabled={checking} className="btn-outline py-2 text-xs">
            {checking ? 'Checking…' : 'Check for Updates'}
          </button>
        </div>
        <button type="button" onClick={exportData} className="w-full py-3 text-left text-sm font-semibold text-[#F8FAFC]">
          Export My Data (JSON)
        </button>
        {!confirmDelete ? (
          <button type="button" onClick={() => setConfirmDelete(true)} className="w-full py-3 text-left text-sm font-semibold text-rose">
            Delete All Local Data
          </button>
        ) : (
          <div className="py-3">
            <p className="mb-2 text-xs text-rose">Delete all scans, routines, and profile data from this device? This cannot be undone.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmDelete(false)} className="btn-outline flex-1 py-2 text-xs">Cancel</button>
              <button type="button" onClick={deleteAll} className="flex-1 rounded-xl bg-rose py-2 text-xs font-bold text-white">Confirm Delete</button>
            </div>
          </div>
        )}
        <button type="button" onClick={onLogout} className="w-full py-3 text-left text-sm font-semibold text-[#A78BFA]">Log Out</button>
      </section>

      <section className="rounded-2xl border border-purpleGlow/25 bg-purpleTint/70 p-5">
        <h2 className="text-sm font-bold text-[#C4B5FD]">On-Device Privacy</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slateDark/80">
          Every scan is processed locally with MediaPipe WebAssembly. Your photos, profile, habits, and history stay on this device in IndexedDB/localStorage and are never uploaded.
        </p>
      </section>
    </div>
  );
}
