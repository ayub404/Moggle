import { useState } from 'react';
import type { MetricCardData } from '../services/metricCards';
import { scoreTone, toneBarClass, toneTextClass } from '../services/format';
import RangeBar from './RangeBar';

const TONE_BADGE_BG = {
  strong: 'bg-[#34D399]/15',
  balanced: 'bg-[#A78BFA]/15',
  below: 'bg-[#FBBF24]/15',
  low: 'bg-[#FB7185]/15',
  neutral: 'bg-white/10',
} as const;

const STATUS_LABEL = {
  strong: 'Strong',
  balanced: 'Balanced',
  below: 'Below Avg',
  low: 'Low',
  neutral: null,
} as const;

/** Compact, scannable metric card; full explanation only after a tap. */
export default function MetricCard({ card }: { card: MetricCardData }) {
  const [open, setOpen] = useState(false);
  const tone = scoreTone(card.score);
  const status = STATUS_LABEL[tone];

  return (
    <div className="moggle-card-nested overflow-hidden rounded-2xl p-3.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="block w-full text-left"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[13px] font-semibold text-[#F8FAFC]">{card.label}</span>
          <span className="flex shrink-0 items-center gap-1.5">
            {status && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${TONE_BADGE_BG[tone]} ${toneTextClass(tone)}`}
              >
                {status}
              </span>
            )}
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${TONE_BADGE_BG[tone]} ${toneTextClass(tone)}`}
            >
              {card.score !== null ? Math.round(card.score) : '—'}
            </span>
          </span>
        </div>

        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`moggle-bar-fill h-full rounded-full ${toneBarClass(tone)}`}
            style={{ width: `${card.score !== null ? Math.max(0, Math.min(100, card.score)) : 0}%` }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[11px] text-[#8B9BB4]">{card.takeaway}</span>
          <span className="flex shrink-0 items-center gap-1.5">
            <span className="text-[11px] font-semibold tabular-nums text-[#CBD5E1]">{card.rawFormatted}</span>
            <span className="text-sm leading-none text-[#A78BFA]" aria-hidden="true">
              {open ? '⌄' : '›'}
            </span>
          </span>
        </div>
      </button>

      {open && (
        <div className="mt-3 space-y-3 border-t border-white/10 pt-3 text-xs leading-relaxed text-[#CBD5E1]">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#8B9BB4]">What it means</p>
            <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{card.meaning}</p>
          </div>

          {card.range && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#8B9BB4]">
                Your value vs typical range
              </p>
              <RangeBar {...card.range} />
            </div>
          )}

          {card.tip && (
            <p className="rounded-xl border border-[#A78BFA]/20 bg-purpleTint px-3 py-2 text-[11px] leading-relaxed text-[#C4B5FD]">
              {card.tip}
            </p>
          )}

          {card.technical && (
            <details className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <summary className="cursor-pointer text-[11px] font-semibold text-[#A78BFA]">Technical details</summary>
              <div className="mt-2 space-y-1.5 text-[11px] text-[#8B9BB4]">
                <p><strong className="text-[#CBD5E1]">Formula:</strong> {card.technical.formula}</p>
                <p><strong className="text-[#CBD5E1]">Source:</strong> {card.technical.source}</p>
                <p><strong className="text-[#CBD5E1]">Reading quality:</strong> {card.technical.quality}</p>
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
