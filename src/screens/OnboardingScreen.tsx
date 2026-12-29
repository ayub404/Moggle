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
      if (h !== null && (h < 100 || h > 250)) { setError('Enter a height between 100–250 cm (3\'3"–8\'2").'); return; }
      if (w !== null && (w < 25 || w > 300)) { setError('Enter a weight between 25–300 kg (55–660 lb).'); return; }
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
      className="flex min-h-dvh flex-col bg-soft px-6"
      style={{ paddingTop: 'max(env(safe-area-inset-top), 1.5rem)', paddingBottom: 'max(env(safe-area-inset-bottom), 1.5rem)' }}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <div className="mb-6">
          <div className="mb-3 flex items-center justify-between text-xs font-semibold text-purple">
            <span>STEP {step + 1} OF {STEPS.length}</span>
            <span>{STEPS[step]}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-purpleTint">
            <div className="h-full rounded-full bg-purpleBright transition-all duration-300" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
          </div>
        </div>

        <form key={step} onSubmit={next} className="slide-in flex flex-1 flex-col space-y-5">
          {step === 0 && (
            <>
              <div>
                <h1 className="text-3xl font-extrabold text-navy">Welcome to Moggle</h1>
                <p className="mt-2 text-sm text-slateDark/70">A few basics so your report uses the right tone and context. Editable anytime in Profile.</p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slateDark" htmlFor="ob-name">Name or nickname</label>
                <input id="ob-name" className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slateDark" htmlFor="ob-age">Age</label>
                <input id="ob-age" type="number" min={13} max={99} inputMode="numeric" className="input-field" value={age} onChange={(e) => setAge(e.target.value)} placeholder="e.g. 24" />
                {isMinor && (
                  <p className="mt-2 rounded-xl border border-amber/30 bg-amber/10 p-3 text-xs text-navy">
                    Because you are under 18, all tips and explanations use gentle, age-appropriate wellness language only — no harsh ratings or weight/diet guidance.
                  </p>
                )}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <h1 className="text-3xl font-extrabold text-navy">Body metrics</h1>
                <p className="mt-2 text-sm text-slateDark/70">Optional context for neutral posture, hydration, and sleep guidance. Never used for weight targets.</p>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slateDark">Height</label>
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
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slateDark">Weight</label>
                  <UnitToggle value={weightUnit} onChange={setWeightUnit} options={['kg', 'lb']} labels={{ kg: 'kg', lb: 'lb' }} />
                </div>
                <input className="input-field" type="number" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Optional" />
              </div>
              <p className="rounded-xl bg-purpleTint/60 p-3 text-xs text-purple">You can leave these blank — they are used only for general wellness context, never for appearance scoring.</p>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <h1 className="text-3xl font-extrabold text-navy">Goals &amp; preferences</h1>
                <p className="mt-2 text-sm text-slateDark/70">Choose what you want guidance on. Pick as many as you like.</p>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold text-slateDark">Focus areas</p>
                <div className="flex flex-wrap gap-2">
                  {GOAL_OPTIONS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGoal(g.id)}
                      className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition ${goals.includes(g.id) ? 'border-purpleBright bg-purple text-white' : 'border-line bg-surface text-slateDark'}`}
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
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSkinType(skinType === s ? null : s)}
                      className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition ${skinType === s ? 'border-purpleBright bg-purple text-white' : 'border-line bg-surface text-slateDark'}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold text-slateDark">Styling preset (grooming framing only)</p>
                <div className="grid grid-cols-3 gap-2">
                  {STYLING_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPreset(p)}
                      className={`rounded-xl border py-2.5 text-xs font-semibold transition ${preset === p ? 'border-purpleBright bg-purple text-white' : 'border-line bg-surface text-slateDark'}`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {error && <div role="alert" className="rounded-xl border border-rose/40 bg-rose/10 p-3 text-sm text-rose">{error}</div>}

          <div className="mt-auto flex gap-3 pt-4">
            {step > 0 && (
              <button type="button" onClick={() => { setError(null); setStep((s) => s - 1); }} className="btn-outline flex-1">
                Back
              </button>
            )}
            <button type="submit" className="btn-primary flex-1">
              {step === STEPS.length - 1 ? 'Finish Setup' : 'Continue'}
            </button>
          </div>
          <p className="text-center text-xs text-slateDark/50">Photos are analyzed 100% on-device and never uploaded.</p>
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
    <div className="inline-flex rounded-lg border border-line bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`rounded-md px-2.5 py-1 text-xs font-semibold ${value === o ? 'bg-purple text-white' : 'text-slateDark'}`}
        >
          {labels[o]}
        </button>
      ))}
    </div>
  );
}
