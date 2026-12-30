import { useState, type FormEvent } from 'react';
import {
  GOAL_OPTIONS,
  SKIN_TYPES,
  STYLING_PRESETS,
  saveProfile,
  type GoalId,
  type SkinType,
  type StylingPreset,
} from '../services/profile';

const STEPS = ['Basics', 'Body Metrics', 'Goals & Preferences'];

export default function OnboardingScreen({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ftin'>('cm');
  const [heightCm, setHeightCm] = useState('');
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lb'>('kg');
  const [weight, setWeight] = useState('');
  const [goals, setGoals] = useState<GoalId[]>([]);
  const [skinType, setSkinType] = useState<SkinType | null>(null);
  const [preset, setPreset] = useState<StylingPreset>('Neutral');
  const [error, setError] = useState<string | null>(null);

  const ageNum = age.trim() === '' ? null : Number(age);
  const isMinor = ageNum !== null && ageNum > 0 && ageNum < 18;

  const computedHeightCm = (): number | null => {
    if (heightUnit === 'cm') {
      if (heightCm.trim() === '') return null;
      return Number(heightCm);
    }
    if (heightFt.trim() === '' && heightIn.trim() === '') return null;
    return Number(heightFt || 0) * 30.48 + Number(heightIn || 0) * 2.54;
  };

  const computedWeightKg = (): number | null => {
    if (weight.trim() === '') return null;
    return weightUnit === 'kg' ? Number(weight) : Number(weight) * 0.45359237;
  };

  const toggleGoal = (id: GoalId) => {
    setGoals((g) => (g.includes(id) ? g.filter((x) => x !== id) : [...g, id]));
  };

  const next = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (step === 0) {
      if (name.trim().length < 1) { setError('Please enter a name or nickname.'); return; }
      if (ageNum === null || !Number.isInteger(ageNum) || ageNum < 13 || ageNum > 99) {
        setError('Please enter an age between 13 and 99.');
        return;
      }
      setStep(1);
      return;
    }
    if (step === 1) {
      const h = computedHeightCm();
      const w = computedWeightKg();
      if (h !== null && (!Number.isFinite(h) || h < 100 || h > 250)) { setError('Enter a height between 100–250 cm (3\'3"–8\'2").'); return; }
      if (w !== null && (!Number.isFinite(w) || w < 25 || w > 300)) { setError('Enter a weight between 25–300 kg (55–660 lb).'); return; }
      setStep(2);
      return;
    }
    saveProfile({
      name: name.trim(),
      age: ageNum,
      heightCm: computedHeightCm(),
      weightKg: computedWeightKg(),
      goals,
      skinType,
      stylingPreset: preset,
      onboardingComplete: true,
    });
    onComplete();
  };

  return (
    <div
      className="flex min-h-dvh flex-col moggle-atmosphere px-6"
      style={{ paddingTop: 'max(env(safe-area-inset-top), 1.5rem)', paddingBottom: 'max(env(safe-area-inset-bottom), 1.5rem)' }}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <div className="mb-6">
          <div className="mb-3 flex items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-[#A78BFA]">
            <span>Step {step + 1} of {STEPS.length}</span>
            <span className="text-[#8B9BB4]">{STEPS[step]}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#38BDF8] transition-[width] duration-300"
              style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            />
          </div>
        </div>

        <form key={step} onSubmit={next} className="moggle-enter flex flex-1 flex-col space-y-5">
          {step === 0 && (
            <>
              <div>
                <h1 className="text-3xl font-extrabold text-[#F8FAFC]">Welcome to Moggle</h1>
                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]/75">A few basics so your report uses the right tone and context. Editable anytime in Profile.</p>
              </div>
              <div className="card space-y-4 p-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]" htmlFor="ob-name">Name or nickname</label>
                  <input id="ob-name" className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]" htmlFor="ob-age">Age</label>
                  <input id="ob-age" type="number" min={13} max={99} inputMode="numeric" className="input-field" value={age} onChange={(e) => setAge(e.target.value)} placeholder="e.g. 24" />
                  {isMinor && (
                    <p className="mt-2 rounded-xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 p-3 text-xs leading-relaxed text-[#FDE68A]">
                      Because you are under 18, all tips and explanations use gentle, age-appropriate wellness language only — no harsh ratings or weight/diet guidance.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <h1 className="text-3xl font-extrabold text-[#F8FAFC]">Body metrics</h1>
                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]/75">Optional context for neutral posture, hydration, and sleep guidance. Never used for weight targets.</p>
              </div>
              <div className="card space-y-4 p-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#CBD5E1]">Height</label>
                    <UnitToggle value={heightUnit} onChange={setHeightUnit} options={['cm', 'ftin']} labels={{ cm: 'cm', ftin: 'ft / in' }} />
                  </div>
                  {heightUnit === 'cm' ? (
                    <input className="input-field" type="number" inputMode="decimal" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} placeholder="e.g. 175" />
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <input className="input-field" type="number" inputMode="numeric" value={heightFt} onChange={(e) => setHeightFt(e.target.value)} placeholder="Feet" />
                      <input className="input-field" type="number" inputMode="numeric" value={heightIn} onChange={(e) => setHeightIn(e.target.value)} placeholder="Inches" />
                    </div>
                  )}
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#CBD5E1]">Weight</label>
                    <UnitToggle value={weightUnit} onChange={setWeightUnit} options={['kg', 'lb']} labels={{ kg: 'kg', lb: 'lb' }} />
                  </div>
                  <input className="input-field" type="number" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Optional" />
                </div>
              </div>
              <p className="rounded-xl border border-[#A78BFA]/20 bg-purpleTint/60 p-3 text-xs leading-relaxed text-[#C4B5FD]">You can leave these blank — they are used only for general wellness context, never for appearance scoring.</p>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <h1 className="text-3xl font-extrabold text-[#F8FAFC]">Goals &amp; preferences</h1>
                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]/75">Choose what you want guidance on. Pick as many as you like.</p>
              </div>
              <div className="card space-y-5 p-4">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#CBD5E1]">Focus areas</p>
                  <div className="flex flex-wrap gap-2">
                    {GOAL_OPTIONS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleGoal(g.id)}
                        className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${goals.includes(g.id) ? 'border-[#A78BFA]/60 bg-[#7C3AED]/30 text-[#EDE9FE]' : 'border-white/10 bg-white/[0.03] text-[#CBD5E1]'}`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#CBD5E1]">Skin type</p>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_TYPES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSkinType(skinType === s ? null : s)}
                        className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${skinType === s ? 'border-[#A78BFA]/60 bg-[#7C3AED]/30 text-[#EDE9FE]' : 'border-white/10 bg-white/[0.03] text-[#CBD5E1]'}`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#CBD5E1]">Styling preset (grooming framing only)</p>
                  <div className="grid grid-cols-3 gap-2">
                    {STYLING_PRESETS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPreset(p)}
                        className={`rounded-xl border py-2.5 text-xs font-semibold transition-colors ${preset === p ? 'border-[#A78BFA]/60 bg-[#7C3AED]/30 text-[#EDE9FE]' : 'border-white/10 bg-white/[0.03] text-[#CBD5E1]'}`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {error && <div role="alert" className="rounded-xl border border-rose/40 bg-rose/10 p-3 text-sm text-rose">{error}</div>}

          <div className="mt-auto flex gap-3 pt-4">
            {step > 0 && (
              <button type="button" onClick={() => { setError(null); setStep((s) => s - 1); }} className="moggle-btn-secondary flex-1 px-5 py-3.5 text-sm font-semibold">
                Back
              </button>
            )}
            <button type="submit" className="moggle-btn-primary flex-1 px-6 py-3.5 text-sm">
              {step === STEPS.length - 1 ? 'Finish Setup' : 'Continue'}
            </button>
          </div>
          <p className="text-center text-xs text-[#8B9BB4]">Photos are analyzed 100% on-device and never uploaded.</p>
        </form>
      </div>
    </div>
  );
}

function UnitToggle<T extends string>({ value, onChange, options, labels }: {
  value: T;
  onChange: (v: T) => void;
  options: T[];
  labels: Record<T, string>;
}) {
  return (
    <div className="inline-flex rounded-lg border border-white/10 bg-white/5 p-0.5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${value === o ? 'bg-[#7C3AED] text-white' : 'text-[#8B9BB4]'}`}
        >
          {labels[o]}
        </button>
      ))}
    </div>
  );
}
