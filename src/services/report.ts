import { METRICS, METRIC_PILLAR, PILLARS } from '../engine/config';
import type { FaceMetrics, MetricId, PillarId, Unit } from '../engine/types';
import type { ScanResult } from '../scan';
import type { RoutineItem, RoutinePlan } from './routine';
import { isMinor, type UserProfile } from './profile';

export interface ScoredMetric {
  id: MetricId;
  label: string;
  raw: number;
  unit: Unit;
  score: number;
  mu: number | null;
  sigma: number | null;
  z: number | null;
  deviation: number;
  idealRange: [number, number] | null;
  formula: string;
  explanation: string;
  source: string;
  pillar: PillarId;
}

export interface BreakdownEntry extends ScoredMetric {
  /** 2-3 sentence plain-language explanation grounded in the measurement. */
  deepExplanation: string;
  /** Practical grooming / hair / lighting context tailored to profile. */
  context: string;
}

export interface SummaryPoint {
  id: MetricId;
  label: string;
  raw: number;
  score: number;
  narrative: string;
  kind: 'fixed' | 'improvable';
}

export interface DeepPillar {
  key: 'eyes' | 'jawline' | 'cheeks' | 'harmony';
  title: string;
  pillarScore: number | null;
  entries: BreakdownEntry[];
}

const DISPLAY_PILLARS: Array<{ key: DeepPillar['key']; title: string; pillars: PillarId[] }> = [
  { key: 'eyes', title: 'Eyes', pillars: ['eyes'] },
  { key: 'jawline', title: 'Jawline & Lower Third', pillars: ['jawline'] },
  { key: 'cheeks', title: 'Cheekbones & Midface', pillars: ['cheeks'] },
  { key: 'harmony', title: 'Harmony & Symmetry', pillars: ['symmetry'] },
];

const FIXED_METRICS = new Set<MetricId>([
  'fwr', 'ipdWidthRatio', 'lowerThirdRatio', 'bigonialBizygomatic',
  'canthalTilt', 'intercanthalRatio', 'chinPhiltrumRatio',
  'midfaceCompactness', 'noseToIntercanthal',
]);

export function labelOf(id: MetricId): string {
  return id.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
}

export function getScoredMetrics(metrics: FaceMetrics): ScoredMetric[] {
  const out: ScoredMetric[] = [];
  for (const id of Object.keys(METRICS) as MetricId[]) {
    const r = metrics.results[id];
    if (r.raw === null || r.score === null) continue;
    const cfg = METRICS[id];
    const mu = cfg.idealMin !== null && cfg.idealMax !== null ? (cfg.idealMin + cfg.idealMax) / 2 : null;
    const z = mu !== null && cfg.sigma !== null ? (r.raw - mu) / cfg.sigma : null;
    const deviation = r.idealRange
      ? r.raw < r.idealRange[0] ? r.idealRange[0] - r.raw : r.raw > r.idealRange[1] ? r.raw - r.idealRange[1] : 0
      : 0;
    out.push({
      id,
      label: labelOf(id),
      raw: r.raw,
      unit: cfg.unit,
      score: r.score,
      mu,
      sigma: cfg.sigma,
      z,
      deviation,
      idealRange: r.idealRange,
      formula: cfg.formula,
      explanation: cfg.explanation,
      source: cfg.source,
      pillar: METRIC_PILLAR[id],
    });
  }
  return out;
}

function tone(minor: boolean, neutral: string, gentle: string): string {
  return minor ? gentle : neutral;
}

function contextFor(id: MetricId, profile: UserProfile): string {
  const minor = isMinor(profile);
  const preset = profile.stylingPreset;
  const presetTip =
    preset === 'Masculine'
      ? 'For a masculine framing preset, keep side hair slightly shorter above the ears so the jaw and cheek line stay visible.'
      : preset === 'Feminine'
        ? 'For a feminine framing preset, softer layers around the cheekbones and brows can complement this proportion.'
        : 'A balanced, untucked style that keeps the face outline visible works well for a neutral framing preset.';

  if (id === 'fwr' || id === 'lowerThirdRatio' || id === 'bigonialBizygomatic' || id === 'chinPhiltrumRatio') {
    return `${presetTip} ${tone(minor, 'Hair framing and posture are the realistic presentation levers here; bone proportions themselves are fixed.', 'These are natural structural proportions — focus on comfortable posture and framing rather than trying to change your face.')}`;
  }
  if (id === 'ear' || id === 'canthalTilt') {
    return `Eye openness varies with expression, sleep, and lighting. ${tone(minor, 'Rest, hydration, and a well-lit, relaxed capture give the steadiest reading.', 'A good night of sleep and a relaxed, well-lit photo are the best ways to support a clear reading.')}`;
  }
  if (id === 'eyebrowTilt' || id === 'ipdWidthRatio') {
    return `${presetTip} ${tone(minor, 'Grooming shapes how the brow line reads without changing the underlying bone structure.', 'Gentle brow grooming is optional and should feel comfortable — your natural shape is fine.')}`;
  }
  if (profile.skinType) {
    return `With your ${profile.skinType.toLowerCase()} skin type noted, prefer gentle, non-irritating skincare and even lighting when comparing scans.`;
  }
  return 'Even, diffuse front lighting and a steady camera distance make repeat scans easier to compare honestly.';
}

function deepExplanationFor(m: ScoredMetric, minor: boolean): string {
  const bandText = m.idealRange
    ? `The measured value is ${m.raw.toFixed(3)} (${m.unit}), with a reference band of ${m.idealRange[0]}–${m.idealRange[1]} and σ ${m.sigma}.`
    : `The measured value is ${m.raw.toFixed(3)} (${m.unit}); this metric is descriptive only and has no normative target.`;
  const position = m.score === null
    ? 'It is reported for context rather than scored.'
    : m.deviation === 0
      ? `It sits within the reference band and scores ${m.score.toFixed(0)}/100.`
      : `It sits ${m.deviation.toFixed(3)} outside the band, giving a Gaussian score of ${m.score.toFixed(0)}/100.`;
  return `${m.explanation} ${bandText} ${position} ${tone(minor, 'Treat this as one neutral data point, not a verdict.', 'This is simply one neutral measurement for self-understanding.')}`;
}

export function buildDeepBreakdown(scan: ScanResult, profile: UserProfile): DeepPillar[] {
  const scored = getScoredMetrics(scan.metrics);
  return DISPLAY_PILLARS.map((def) => {
    const entries: BreakdownEntry[] = scored
      .filter((m) => def.pillars.includes(m.pillar))
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
      .map((m) => ({
        ...m,
        deepExplanation: deepExplanationFor(m, isMinor(profile)),
        context: contextFor(m.id, profile),
      }));
    const avg = entries.length > 0
      ? entries.reduce((s, e) => s + (e.score ?? 0), 0) / entries.length
      : null;
    return { key: def.key, title: def.title, pillarScore: avg, entries };
  });
}

export function buildExecutiveSummary(scan: ScanResult, profile: UserProfile): {
  strengths: SummaryPoint[];
  focus: SummaryPoint[];
  narrative: string;
} {
  const scored = getScoredMetrics(scan.metrics).sort((a, b) => b.score - a.score);
  const minor = isMinor(profile);
  const toPoint = (m: ScoredMetric): SummaryPoint => ({
    id: m.id,
    label: m.label,
    raw: m.raw,
    score: m.score,
    kind: FIXED_METRICS.has(m.id) ? 'fixed' : 'improvable',
    narrative: `${m.label} measured ${m.raw.toFixed(3)}${m.unit === 'deg' ? '°' : ''} (score ${m.score.toFixed(0)}/100). ${m.explanation}`,
  });
  const strengths = scored.slice(0, 2).map(toPoint);
  const focus = [...scored].reverse().slice(0, 2).map(toPoint);
  const overall = scan.metrics.overall;
  const narrative = overall === null
    ? 'No complete measurement was available for this photo.'
    : `Overall geometry score is ${overall.toFixed(1)}/100 with ${scan.confidence}% scan confidence. ` +
      (strengths.length > 0 ? `Your strongest measured proportions here are ${strengths.map((s) => s.label.toLowerCase()).join(' and ')}. ` : '') +
      (focus.length > 0 ? `The largest deviations are in ${focus.map((f) => f.label.toLowerCase()).join(' and ')}. ` : '') +
      tone(
        minor,
        'Structural ratios are fixed; presentation factors like lighting, grooming, posture, sleep, and skin care are the areas you can gently work on.',
        'Your face is already you — structural ratios are natural, and small daily habits like sleep, hydration, and comfortable grooming are the only things worth focusing on.',
      );
  return { strengths, focus, narrative };
}

/** Deterministic profile-aware 4-week routine grouped by time of day. */
export function buildProfileAwarePlan(scan: ScanResult, profile: UserProfile): RoutinePlan {
  const minor = isMinor(profile);
  const scored = getScoredMetrics(scan.metrics).sort((a, b) => a.score - b.score);
  const lowestPillar = ([...Object.keys(PILLARS) as PillarId[]]
    .filter((p) => p !== 'presentation')
    .sort((a, b) => (scan.metrics.pillars[a] ?? 100) - (scan.metrics.pillars[b] ?? 100)))[0] ?? 'eyes';

  const skinCare =
    profile.skinType === 'Oily'
      ? 'Gentle cleanse and lightweight, non-comedogenic moisturiser'
      : profile.skinType === 'Dry'
        ? 'Gentle cleanse and a fragrance-free moisturiser'
        : profile.skinType === 'Sensitive'
          ? 'Minimal, fragrance-free routine with SPF'
          : 'Gentle cleanse, moisturise, and daily SPF';

  const items: RoutineItem[] = [
    { id: 'am-light', label: 'Take a front photo in even, diffuse light with a level head', group: 'Morning' },
    { id: 'am-skin', label: minor ? `Simple, gentle skin care: ${skinCare.toLowerCase()}` : skinCare, group: 'Morning' },
    { id: 'am-posture', label: '2 minutes of relaxed upright posture and shoulder release', group: 'Morning' },
    { id: 'pm-cleanse', label: 'Evening gentle cleanse and hydration', group: 'Evening' },
    { id: 'pm-sleep', label: profile.goals.includes('eyesSleep') || minor
      ? 'Aim for a consistent, restful bedtime to support the under-eye area'
      : 'Keep a consistent sleep schedule to reduce under-eye fatigue', group: 'Evening' },
    { id: 'groom-frame', label: `${PILLARS[lowestPillar].label} focus: ${scored[0] ? `${scored[0].label} is your lowest measured sub-metric; ${scored[0].explanation}` : 'keep framing neat and visible'}`, group: 'Grooming & Hair Framing' },
    { id: 'groom-preset', label: contextFor(scored[0]?.id ?? 'fwr', profile), group: 'Grooming & Hair Framing' },
    { id: 'weekly-scan', label: 'Weekly rescan under similar lighting and distance to compare raw ratios', group: 'Weekly Check-In' },
    { id: 'weekly-review', label: 'Review your progress trend and adjust only presentation habits', group: 'Weekly Check-In' },
  ];

  if (profile.heightCm !== null && profile.weightKg !== null && !minor) {
    items.push({
      id: 'weekly-movement',
      label: 'Keep general movement and hydration consistent for overall wellbeing (no weight-loss targets)',
      group: 'Weekly Check-In',
    });
  }

  return { items, createdAt: Date.now(), sourceScanId: scan.id };
}
