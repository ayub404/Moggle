import { useState } from 'react';
import { analyzeColor, type ColorAnalysisInput } from '../engine/colorAnalysis';

/** Compact on-device undertone + palette guide from existing CIELAB skin samples. */
export default function ColorAnalysisCard({ input }: { input: ColorAnalysisInput }) {
  const [showToneDown, setShowToneDown] = useState(false);
  const result = analyzeColor(input);
  const pill = result.status === 'ready' ? result.undertone : 'Needs Even Light';

  return (
    <section className="card moggle-enter rounded-2xl p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#F8FAFC]">Color Profile</h2>
        <span className="rounded-full bg-purpleTint px-3 py-1 text-[11px] font-bold text-[#A78BFA]">
          {pill}
        </span>
      </div>

      {result.status === 'unavailable' ? (
        <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-xs leading-relaxed text-[#CBD5E1]">
          {result.reason}
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#8B9BB4]">Best Colors</p>
              <p className="text-[10px] tabular-nums text-[#8B9BB4]">{result.depthBand} depth</p>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {result.bestColors.map((s) => (
                <div key={s.name} className="flex flex-col items-center gap-1.5">
                  <span
                    className="h-9 w-9 rounded-full border border-white/20 shadow-sm"
                    style={{ backgroundColor: s.hex }}
                    aria-label={s.name}
                    title={`${s.name} ${s.hex}`}
                  />
                  <span className="w-full truncate text-center text-[10px] font-semibold text-[#CBD5E1]">
                    {s.name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#A78BFA]/25 bg-[#7C3AED]/15 px-3 py-1 text-[11px] font-semibold tabular-nums text-[#C4B5FD]">
              Metals: {result.metal}
            </span>
            <button
              type="button"
              onClick={() => setShowToneDown((v) => !v)}
              aria-expanded={showToneDown}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold text-[#8B9BB4]"
            >
              {showToneDown ? 'Hide less flattering' : 'Less flattering'}
            </button>
          </div>

          {showToneDown && (
            <div className="flex flex-wrap gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              {result.toneDownColors.map((s) => (
                <div key={s.name} className="flex items-center gap-2">
                  <span
                    className="h-6 w-6 rounded-full border border-white/20"
                    style={{ backgroundColor: s.hex }}
                    aria-label={s.name}
                    title={`${s.name} ${s.hex}`}
                  />
                  <span className="text-[11px] font-semibold text-[#8B9BB4]">{s.name}</span>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs leading-relaxed text-[#CBD5E1]/85">{result.reason}</p>
        </div>
      )}

      <p className="mt-3 border-t border-white/10 pt-2.5 text-[11px] leading-relaxed text-[#8B9BB4]">
        Lighting-sensitive estimate from this photo — natural daylight gives the most accurate result.
      </p>
    </section>
  );
}
