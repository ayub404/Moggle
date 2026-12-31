import { useState, type ReactNode } from 'react';
import {
  GOAL_OPTIONS,
  SKIN_TYPES,
  STYLING_PRESETS,
  clearProfile,
  getProfile,
  saveProfile,
  type GoalId,
  type SkinType,
  type StylingPreset,
  type UserProfile,
} from '../services/profile';
import { backend } from '../services/backend';
import { dateKey, getDayRecord } from '../services/routine';
import { clearLocalAuth } from '../services/auth';
import { APP_VERSION, checkUpdateStatus, type VersionInfo } from '../services/version';
import { clearPreferences, getMirrorTta, loadPreferences, setMirrorTta } from '../services/preferences';

const PRIVACY_URL = 'https://github.com/ayub404/Moggle/blob/main/docs/privacy.html';
const TERMS_URL = 'https://github.com/ayub404/Moggle/blob/main/docs/terms.html';

type SheetKey = 'edit' | 'plan' | 'goals' | 'skin' | 'styling' | 'delete' | null;

function initialsOf(name: string): string {
  const parts = name.trim().split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'M';
}

function Icon({ d, className = 'h-[18px] w-[18px]' }: { d: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  style: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 17a5 5 0 100-10 5 5 0 000 10zM12 13a1 1 0 100-2 1 1 0 000 2z',
  droplet: 'M12 3s6 6.2 6 10.5a6 6 0 11-12 0C6 9.2 12 3 12 3z',
  shield: 'M12 3l7 3v5c0 4.4-3 8-7 10-4-2-7-5.6-7-10V6l7-3z',
  scan: 'M4 8V5a1 1 0 011-1h3M20 8V5a1 1 0 00-1-1h-3M4 16v3a1 1 0 001 1h3M20 16v3a1 1 0 01-1 1h-3M4 12h16',
  download: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14',
  trash: 'M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M10 11v6M14 11v6',
  refresh: 'M20 11a8 8 0 10-2.3 5.7M20 5v6h-6',
  lock: 'M7 11V8a5 5 0 0110 0v3M6 11h12a1 1 0 011 1v8a1 1 0 01-1 1H6a1 1 0 01-1-1v-8a1 1 0 011-1z',
  doc: 'M7 3h7l4 4v14H7a1 1 0 01-1-1V4a1 1 0 011-1zM14 3v4h4',
  logout: 'M15 4h3a1 1 0 011 1v14a1 1 0 01-1 1h-3M10 8l-4 4 4 4M6 12h10',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01',
  chevron: 'M9 6l6 6-6 6',
};

export default function ProfileScreen({ onLogout, updateInfo, onUpdateFound, onProfileChanged }: {
  onLogout: () => void;
  updateInfo: VersionInfo | null;
  onUpdateFound: (info: VersionInfo | null) => void;
  onProfileChanged?: (profile: UserProfile) => void;
}) {
  const [profile, setProfile] = useState<UserProfile>(() => getProfile());
  const [saved, setSaved] = useState(false);
  const [sheet, setSheet] = useState<SheetKey>(null);
  const [checking, setChecking] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [updateIsNew, setUpdateIsNew] = useState(false);
  const [mirrorTta, setMirrorTtaState] = useState<boolean>(() => getMirrorTta());

  const patch = (p: Partial<UserProfile>) => {
    const next = saveProfile(p);
    setProfile(next);
    onProfileChanged?.(next);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  };

  const toggleMirrorTta = () => {
    const next = !mirrorTta;
    setMirrorTta(next);
    setMirrorTtaState(next);
  };

  const checkUpdates = async () => {
    setChecking(true);
    setUpdateMessage(null);
    setUpdateIsNew(false);
    const result = await checkUpdateStatus(APP_VERSION);
    setChecking(false);
    if (result.status === 'update') {
      onUpdateFound(result.info);
      setUpdateIsNew(true);
      setUpdateMessage(`Update available — v${result.info.version}`);
    } else if (result.status === 'latest') {
      onUpdateFound(null);
      setUpdateMessage(`You're on the latest version (v${result.version}).`);
    } else if (result.status === 'no-releases') {
      onUpdateFound(null);
      setUpdateMessage('No releases published yet.');
    } else if (result.status === 'rate-limited') {
      setUpdateMessage('GitHub is limiting requests right now. Please try again later.');
    } else {
      setUpdateMessage('Could not check right now. Check your connection and try again.');
    }
  };

  const exportData = async () => {
    setUpdateMessage(null);
    try {
      const [scans, plan, today] = await Promise.all([
        backend.scans.list(),
        backend.routine.getPlan(),
        getDayRecord(dateKey()),
      ]);
      const payload = {
        exportedAt: new Date().toISOString(),
        profile: getProfile(),
        preferences: loadPreferences(),
        scans,
        routinePlan: plan,
        today,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'moggle-my-data.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setUpdateMessage('Could not export your data right now. Please try again.');
    }
  };

  const deleteAll = async () => {
    try {
      await backend.deleteAllLocalData();
    } catch {
      // Local databases unavailable; still clear persisted keys below.
    }
    clearProfile();
    clearPreferences();
    await clearLocalAuth();
    setSheet(null);
    onLogout();
  };

  const meta = [
    profile.age !== null ? `Age ${profile.age}` : null,
    profile.skinType,
    profile.stylingPreset,
  ].filter(Boolean).join(' · ');
  const goalLabels = GOAL_OPTIONS.filter((g) => profile.goals.includes(g.id)).map((g) => g.label).join(', ');

  return (
    <div className="space-y-5 pt-2 pb-28">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Profile</h1>
        {saved && <span className="pill bg-emerald/15 text-emerald">Saved</span>}
      </div>

      {/* Profile header card */}
      <section className="card p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#7C3AED] to-[#38BDF8] text-xl font-extrabold text-white shadow-[0_8px_24px_-8px_rgba(124,58,237,0.8)]">
            {initialsOf(profile.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-extrabold text-[#F8FAFC]">{profile.name.trim() || 'Add your name'}</p>
            <p className="mt-0.5 truncate text-xs text-[#8B9BB4]">{meta}</p>
          </div>
          <button
            type="button"
            onClick={() => setSheet('edit')}
            className="moggle-btn-secondary shrink-0 px-3.5 py-2 text-xs font-semibold"
          >
            Edit Profile
          </button>
        </div>
      </section>

      {/* Membership / Plan card */}
      <section className="moggle-hero relative overflow-hidden rounded-2xl p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#C4B5FD]">Moggle Free — Local Beta</p>
            <p className="mt-1 text-sm font-bold">All on-device features unlocked</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/65">
              No subscription or payment is connected. Everything runs locally on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSheet('plan')}
            className="moggle-btn-secondary shrink-0 px-3 py-1.5 text-[11px] font-semibold"
          >
            What&apos;s included
          </button>
        </div>
      </section>

      {/* Personalization */}
      <SettingsGroup title="Personalization">
        <SettingsRow
          icon={<Icon d={ICONS.style} />}
          label="Styling Preference"
          value={profile.stylingPreset}
          onClick={() => setSheet('styling')}
        />
        <SettingsRow
          icon={<Icon d={ICONS.target} />}
          label="Focus Goals"
          value={profile.goals.length > 0 ? goalLabels : 'Not set'}
          onClick={() => setSheet('goals')}
        />
        <SettingsRow
          icon={<Icon d={ICONS.droplet} />}
          label="Skin Type"
          value={profile.skinType ?? 'Not set'}
          onClick={() => setSheet('skin')}
        />
      </SettingsGroup>

      {/* Scan & Privacy */}
      <SettingsGroup title="Scan & Privacy">
        <div className="flex items-center gap-3 px-4 py-3.5">
          <span className="text-[#A78BFA]"><Icon d={ICONS.shield} /></span>
          <span className="flex-1 text-sm font-semibold text-[#F8FAFC]">On-Device Processing</span>
          <span className="rounded-full bg-emerald/15 px-2.5 py-1 text-[10px] font-bold text-emerald">100% Local</span>
        </div>
        <div className="flex items-center gap-3 px-4 py-3.5">
          <span className="text-[#A78BFA]"><Icon d={ICONS.scan} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-[#F8FAFC]">Mirror Check (TTA)</span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-[#8B9BB4]">
              Extra mirror pass for steadier scores. Never mirrors your camera or photo.
            </span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={mirrorTta}
            aria-label="Mirror Check (TTA)"
            onClick={toggleMirrorTta}
            className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${mirrorTta ? 'border-[#A78BFA]/50 bg-[#7C3AED]' : 'border-white/15 bg-white/10'}`}
          >
            <span
              className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-[left] ${mirrorTta ? 'left-[22px]' : 'left-0.5'}`}
            />
          </button>
        </div>
        <SettingsRow
          icon={<Icon d={ICONS.download} />}
          label="Export My Data"
          value="JSON"
          onClick={() => void exportData()}
        />
        <SettingsRow
          icon={<Icon d={ICONS.trash} />}
          label="Delete All Local Data"
          tone="danger"
          onClick={() => setSheet('delete')}
        />
      </SettingsGroup>

      {/* App & Updates */}
      <SettingsGroup title="App & Updates">
        <div className="flex items-center gap-3 px-4 py-3.5">
          <span className="text-[#A78BFA]"><Icon d={ICONS.info} /></span>
          <span className="flex-1 text-sm font-semibold text-[#F8FAFC]">Version</span>
          <span className="text-xs font-semibold tabular-nums text-[#8B9BB4]">
            v{APP_VERSION}{updateInfo ? ` → v${updateInfo.version}` : ''}
          </span>
        </div>
        <SettingsRow
          icon={<Icon d={ICONS.refresh} />}
          label={checking ? 'Checking for updates…' : 'Check for updates'}
          value={updateInfo && !updateMessage ? `v${updateInfo.version} available` : undefined}
          onClick={() => { if (!checking) void checkUpdates(); }}
          disabled={checking}
        />
        <LinkRow icon={<Icon d={ICONS.lock} />} label="Privacy Policy" href={PRIVACY_URL} />
        <LinkRow icon={<Icon d={ICONS.doc} />} label="Terms of Use" href={TERMS_URL} />
      </SettingsGroup>
      {updateMessage && (
        <div className={`rounded-xl border px-3.5 py-2.5 text-xs ${updateIsNew ? 'border-[#A78BFA]/30 bg-purpleTint text-[#E9D5FF]' : 'border-white/10 bg-white/5 text-[#8B9BB4]'}`}>
          {updateMessage}
          {updateIsNew && updateInfo && (
            <a
              href={updateInfo.downloadUrl}
              target="_blank"
              rel="noreferrer"
              className="ml-2 font-bold text-[#A78BFA] underline"
            >
              View release
            </a>
          )}
        </div>
      )}

      {/* Account */}
      <SettingsGroup title="Account">
        <SettingsRow
          icon={<Icon d={ICONS.logout} />}
          label="Log Out"
          tone="accent"
          onClick={onLogout}
        />
      </SettingsGroup>

      <section className="rounded-2xl border border-[#A78BFA]/25 bg-[#7C3AED]/10 p-5">
        <h2 className="text-sm font-bold text-[#C4B5FD]">On-Device Privacy</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]/85">
          Every scan is processed locally with MediaPipe WebAssembly. Your photos, profile, habits, and history stay on this device in IndexedDB/localStorage and are never uploaded.
        </p>
      </section>

      {sheet === 'edit' && (
        <EditProfileSheet
          profile={profile}
          onClose={() => setSheet(null)}
          onSave={(p) => { patch(p); setSheet(null); }}
        />
      )}
      {sheet === 'styling' && (
        <Sheet title="Styling Preference" onClose={() => setSheet(null)}>
          <div className="space-y-2">
            {STYLING_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => { patch({ stylingPreset: p as StylingPreset }); setSheet(null); }}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold ${profile.stylingPreset === p ? 'border-[#7C3AED] bg-[#7C3AED]/25 text-white' : 'border-white/10 bg-white/[0.03] text-[#CBD5E1]'}`}
              >
                {p}
                {profile.stylingPreset === p && <span className="text-[#A78BFA]">✓</span>}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[#8B9BB4]">
            Used only for grooming and framing suggestions in your report.
          </p>
        </Sheet>
      )}
      {sheet === 'goals' && (
        <Sheet title="Focus Goals" onClose={() => setSheet(null)}>
          <div className="space-y-2">
            {GOAL_OPTIONS.map((g) => {
              const selected = profile.goals.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => patch({
                    goals: selected
                      ? profile.goals.filter((x) => x !== g.id)
                      : [...profile.goals, g.id as GoalId],
                  })}
                  className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold ${selected ? 'border-[#7C3AED] bg-[#7C3AED]/25 text-white' : 'border-white/10 bg-white/[0.03] text-[#CBD5E1]'}`}
                >
                  {g.label}
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${selected ? 'border-[#A78BFA] bg-[#7C3AED] text-white' : 'border-white/20 text-transparent'}`}>
                    ✓
                  </span>
                </button>
              );
            })}
          </div>
          <button type="button" onClick={() => setSheet(null)} className="moggle-btn-primary mt-4 w-full px-4 py-3 text-sm">
            Done
          </button>
        </Sheet>
      )}
      {sheet === 'skin' && (
        <Sheet title="Skin Type" onClose={() => setSheet(null)}>
          <div className="flex flex-wrap gap-2">
            {SKIN_TYPES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => { patch({ skinType: profile.skinType === s ? null : (s as SkinType) }); setSheet(null); }}
                className={`rounded-full border px-4 py-2 text-xs font-semibold ${profile.skinType === s ? 'border-[#7C3AED] bg-[#7C3AED] text-white' : 'border-white/10 bg-white/[0.03] text-[#CBD5E1]'}`}
              >
                {s}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[#8B9BB4]">
            Used only for gentle skincare wording. Tap the selected type again to clear it.
          </p>
        </Sheet>
      )}
      {sheet === 'plan' && <PlanSheet onClose={() => setSheet(null)} />}
      {sheet === 'delete' && (
        <Sheet title="Delete all local data?" onClose={() => setSheet(null)}>
          <p className="text-sm leading-relaxed text-[#CBD5E1]">
            This removes all scans, photos, routine check-ins, profile details, preferences, and your local login account from this device. It cannot be undone.
          </p>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => setSheet(null)} className="moggle-btn-secondary flex-1 px-4 py-3 text-sm font-semibold">Cancel</button>
            <button
              type="button"
              onClick={() => void deleteAll()}
              className="flex-1 rounded-xl bg-rose px-4 py-3 text-sm font-bold text-white"
            >
              Delete Everything
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-widest text-[#8B9BB4]">{title}</h2>
      <div className="moggle-card divide-y divide-white/10 overflow-hidden rounded-2xl">
        {children}
      </div>
    </section>
  );
}

function SettingsRow({
  icon,
  label,
  value,
  onClick,
  tone,
  disabled,
}: {
  icon: ReactNode;
  label: string;
  value?: string;
  onClick: () => void;
  tone?: 'danger' | 'accent';
  disabled?: boolean;
}) {
  const textTone = tone === 'danger' ? 'text-rose' : tone === 'accent' ? 'text-[#A78BFA]' : 'text-[#F8FAFC]';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left disabled:opacity-60"
    >
      <span className={tone === 'danger' ? 'text-rose' : 'text-[#A78BFA]'}>{icon}</span>
      <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${textTone}`}>{label}</span>
      {value && <span className="max-w-[45%] truncate text-right text-xs font-semibold text-[#8B9BB4]">{value}</span>}
      {!tone && (
        <span className="shrink-0 text-[#64748B]" aria-hidden="true">
          <Icon d={ICONS.chevron} className="h-4 w-4" />
        </span>
      )}
    </button>
  );
}

function LinkRow({ icon, label, href }: { icon: ReactNode; label: string; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
    >
      <span className="text-[#A78BFA]">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#F8FAFC]">{label}</span>
      <span className="shrink-0 text-[#64748B]" aria-hidden="true">
        <Icon d={ICONS.chevron} className="h-4 w-4" />
      </span>
    </a>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-[#070B14]/75 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="moggle-enter relative z-10 max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-white/10 bg-[#10172A] p-5 shadow-2xl sm:rounded-3xl"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 1.25rem)' }}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#F8FAFC]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#CBD5E1]"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PlanSheet({ onClose }: { onClose: () => void }) {
  const free = [
    'Unlimited on-device scans with MediaPipe Face Landmarker',
    'Calibrated V2 score with plain-English explanations',
    'Progress trends, before/after comparison and scan history',
    'Personal 4-week routine and habit streak',
    'Export your local data as JSON',
  ];
  const upcoming = [
    'Optional encrypted backup across devices',
    'Longer-term trend insights and reminders',
    'Advanced styling and grooming planners',
  ];
  return (
    <Sheet title="Moggle Free" onClose={onClose}>
      <p className="text-xs font-semibold uppercase tracking-widest text-[#C4B5FD]">Included now</p>
      <ul className="mt-2 space-y-2">
        {free.map((f) => (
          <li key={f} className="flex items-start gap-2 text-xs leading-relaxed text-[#CBD5E1]">
            <span className="mt-0.5 text-emerald">✓</span>
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-[#8B9BB4]">Planned for later — not available yet</p>
      <ul className="mt-2 space-y-2">
        {upcoming.map((f) => (
          <li key={f} className="flex items-start gap-2 text-xs leading-relaxed text-[#8B9BB4]">
            <span className="mt-0.5 shrink-0 rounded-full border border-white/15 px-1.5 text-[9px] font-bold uppercase tracking-wide text-[#8B9BB4]">Planned</span>
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] leading-relaxed text-[#8B9BB4]">
        No payments or subscriptions are connected. Items marked “Planned” are not built yet — nothing is charged and no data leaves your device.
      </p>
      <button type="button" onClick={onClose} className="moggle-btn-secondary mt-4 w-full px-4 py-3 text-sm font-semibold">Close</button>
    </Sheet>
  );
}

function EditProfileSheet({
  profile,
  onSave,
  onClose,
}: {
  profile: UserProfile;
  onSave: (patch: Partial<UserProfile>) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(profile.age !== null ? String(profile.age) : '');
  const [hUnit, setHUnit] = useState<'cm' | 'ftin'>('cm');
  const [heightCm, setHeightCm] = useState(profile.heightCm !== null ? String(Math.round(profile.heightCm)) : '');
  const initialFt = profile.heightCm !== null ? Math.floor(profile.heightCm / 30.48) : null;
  const [heightFt, setHeightFt] = useState(initialFt !== null ? String(initialFt) : '');
  const [heightIn, setHeightIn] = useState(
    profile.heightCm !== null && initialFt !== null
      ? String(Math.max(0, Math.round((profile.heightCm - initialFt * 30.48) / 2.54)))
      : '',
  );
  const [wUnit, setWUnit] = useState<'kg' | 'lb'>('kg');
  const [weight, setWeight] = useState(profile.weightKg !== null ? String(Math.round(profile.weightKg * 10) / 10) : '');
  const [skinType, setSkinType] = useState<SkinType | null>(profile.skinType);
  const [error, setError] = useState<string | null>(null);

  const switchHeightUnit = (next: 'cm' | 'ftin') => {
    if (next === hUnit) return;
    if (next === 'ftin') {
      if (heightCm.trim() !== '') {
        const cm = Number(heightCm);
        if (Number.isFinite(cm)) {
          const totalIn = cm / 2.54;
          const ft = Math.floor(totalIn / 12);
          setHeightFt(String(ft));
          setHeightIn(String(Math.round(totalIn - ft * 12)));
        }
      }
    } else if (heightFt.trim() !== '' || heightIn.trim() !== '') {
      const cm = (Number(heightFt) || 0) * 30.48 + (Number(heightIn) || 0) * 2.54;
      setHeightCm(String(Math.round(cm)));
    }
    setHUnit(next);
  };

  const switchWeightUnit = (next: 'kg' | 'lb') => {
    if (next === wUnit) return;
    if (weight.trim() !== '') {
      const n = Number(weight);
      if (Number.isFinite(n)) {
        const kg = wUnit === 'kg' ? n : n * 0.45359237;
        const out = next === 'kg' ? kg : kg / 0.45359237;
        setWeight(String(Math.round(out * 10) / 10));
      }
    }
    setWUnit(next);
  };

  const submit = () => {
    setError(null);
    const trimmed = name.trim();
    if (trimmed.length < 1) {
      setError('Please enter a name or nickname.');
      return;
    }
    let ageVal: number | null = null;
    if (age.trim() !== '') {
      const n = Number(age);
      if (!Number.isInteger(n) || n < 13 || n > 99) {
        setError('Please enter an age between 13 and 99.');
        return;
      }
      ageVal = n;
    }
    let cmVal: number | null = null;
    if (hUnit === 'cm') {
      if (heightCm.trim() !== '') cmVal = Number(heightCm);
    } else if (heightFt.trim() !== '' || heightIn.trim() !== '') {
      cmVal = (Number(heightFt) || 0) * 30.48 + (Number(heightIn) || 0) * 2.54;
    }
    if (cmVal !== null && (!Number.isFinite(cmVal) || cmVal < 100 || cmVal > 250)) {
      setError('Enter a height between 100–250 cm (3\'3"–8\'2").');
      return;
    }
    let kgVal: number | null = null;
    if (weight.trim() !== '') {
      const n = Number(weight);
      kgVal = wUnit === 'kg' ? n : n * 0.45359237;
    }
    if (kgVal !== null && (!Number.isFinite(kgVal) || kgVal < 25 || kgVal > 300)) {
      setError('Enter a weight between 25–300 kg (55–660 lb).');
      return;
    }
    onSave({
      name: trimmed,
      age: ageVal,
      heightCm: cmVal,
      weightKg: kgVal,
      skinType,
    });
  };

  return (
    <Sheet title="Edit Profile" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]" htmlFor="edit-name">Name or nickname</label>
          <input id="edit-name" className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]" htmlFor="edit-age">Age</label>
          <input id="edit-age" type="number" min={13} max={99} inputMode="numeric" className="input-field" value={age} onChange={(e) => setAge(e.target.value)} placeholder="Optional" />
          {age.trim() !== '' && Number(age) < 18 && (
            <p className="mt-1.5 text-[11px] text-amber">Age-appropriate wellness language is active.</p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-[#CBD5E1]">Height</label>
              <div className="inline-flex rounded-lg border border-white/10 bg-white/5 p-0.5">
                {(['cm', 'ftin'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => switchHeightUnit(u)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${hUnit === u ? 'bg-[#7C3AED] text-white' : 'text-[#8B9BB4]'}`}
                  >
                    {u === 'cm' ? 'cm' : 'ft'}
                  </button>
                ))}
              </div>
            </div>
            {hUnit === 'cm' ? (
              <input type="number" inputMode="decimal" className="input-field" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} placeholder="175" />
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <input type="number" inputMode="numeric" className="input-field" value={heightFt} onChange={(e) => setHeightFt(e.target.value)} placeholder="ft" aria-label="Height feet" />
                <input type="number" inputMode="numeric" className="input-field" value={heightIn} onChange={(e) => setHeightIn(e.target.value)} placeholder="in" aria-label="Height inches" />
              </div>
            )}
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-[#CBD5E1]">Weight</label>
              <div className="inline-flex rounded-lg border border-white/10 bg-white/5 p-0.5">
                {(['kg', 'lb'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => switchWeightUnit(u)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${wUnit === u ? 'bg-[#7C3AED] text-white' : 'text-[#8B9BB4]'}`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <input type="number" inputMode="decimal" className="input-field" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Optional" />
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#CBD5E1]">Skin Type</p>
          <div className="flex flex-wrap gap-2">
            {SKIN_TYPES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSkinType(skinType === s ? null : s)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${skinType === s ? 'border-[#7C3AED] bg-[#7C3AED] text-white' : 'border-white/10 bg-white/[0.03] text-[#CBD5E1]'}`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        {error && <div role="alert" className="rounded-xl border border-rose/40 bg-rose/10 p-3 text-xs text-rose">{error}</div>}
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="moggle-btn-secondary flex-1 px-4 py-3 text-sm font-semibold">Cancel</button>
          <button type="button" onClick={submit} className="moggle-btn-primary flex-1 px-4 py-3 text-sm">Save Changes</button>
        </div>
      </div>
    </Sheet>
  );
}
