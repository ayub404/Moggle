import { METRICS, METRIC_PILLAR, PILLARS } from '../engine/config';
import type { FaceMetrics, MetricId, PillarId, Unit } from '../engine/types';
import type { ScanResult } from '../scan';
import type { RoutineItem, RoutinePlan } from './routine';
import { isMinor, type UserProfile } from './profile';
import { describeMetric, humanMetricLabel, V2_KEY_BY_LEGACY_ID } from './format';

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
  /** 1-2 plain-language sentences grounded in the measurement. */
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
  { key: 'jawline', title: 'Jawline', pillars: ['jawline'] },
  { key: 'cheeks', title: 'Cheekbones', pillars: ['cheeks'] },
  { key: 'harmony', title: 'Symmetry', pillars: ['symmetry'] },
];

const FIXED_METRICS = new Set<MetricId>([
  'fwr', 'ipdWidthRatio', 'lowerThirdRatio', 'bigonialBizygomatic',
  'canthalTilt', 'intercanthalRatio', 'chinPhiltrumRatio',
  'midfaceCompactness', 'noseToIntercanthal',
]);

export function labelOf(id: MetricId): string {
  return humanMetricLabel(id);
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
      label: humanMetricLabel(id),
      raw: r.raw,
      unit: cfg.unit,
      score: r.score,
      mu,
      sigma: cfg.sigma,
      z,
      deviation,
      idealRange: r.idealRange,
      formula: cfg.formula,
      explanation: r.explanation,
      source: r.source,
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
    return `${presetTip} ${tone(minor, 'Hair framing and posture are the realistic presentation levers here; bone proportions themselves are fixed.', 'These natural proportions are part of you — focus on comfortable posture and framing rather than trying to change your face.')}`;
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

function deepExplanationFor(m: ScoredMetric): string {
  return describeMetric(V2_KEY_BY_LEGACY_ID[m.id] ?? m.id, m.score);
}

export function buildDeepBreakdown(scan: ScanResult, profile: UserProfile): DeepPillar[] {
  const scored = getScoredMetrics(scan.metrics);
  return DISPLAY_PILLARS.map((def) => {
    const entries: BreakdownEntry[] = scored
      .filter((m) => def.pillars.includes(m.pillar))
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
      .map((m) => ({
        ...m,
        deepExplanation: deepExplanationFor(m),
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
  const scored = getScoredMetrics(scan.metrics);
  const minor = isMinor(profile);
  const toPoint = (m: ScoredMetric): SummaryPoint => ({
    id: m.id,
    label: m.label,
    raw: m.raw,
    score: m.score,
    kind: FIXED_METRICS.has(m.id) ? 'fixed' : 'improvable',
    narrative: describeMetric(V2_KEY_BY_LEGACY_ID[m.id] ?? m.id, m.score),
  });
  // Only genuine top-tier measurements belong under strengths.
  const strengths = scored
    .filter((m) => m.score >= 70)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map(toPoint);
  const strengthIds = new Set(strengths.map((s) => s.id));
  const focus = scored
    .filter((m) => !strengthIds.has(m.id))
    .sort((a, b) => a.score - b.score)
    .slice(0, 2)
    .map(toPoint);
  const overall = scan.metrics.overall;

  if (overall === null) {
    return { strengths, focus, narrative: 'No complete measurement was available for this photo.' };
  }

  const strengthText = strengths.length > 0
    ? `${strengths.map((s) => s.label).join(' and ')} ${strengths.length > 1 ? 'stand' : 'stands'} out as your strongest ${strengths.length > 1 ? 'areas' : 'area'}.`
    : 'No single measurement landed in the top tier this time — your results are balanced overall.';
  const focusText = focus.length > 0
    ? `The most room for visible improvement is in ${focus.map((f) => f.label.toLowerCase()).join(' and ')}.`
    : '';
  const closing = tone(
    minor,
    'Natural structure stays fixed; lighting, grooming, posture, sleep, and skin care are the practical levers you can work on.',
    'Your natural proportions are already yours — gentle daily habits like sleep, hydration, and comfortable grooming are the best things to focus on.',
  );
  const narrative = [strengthText, focusText, closing].filter(Boolean).join(' ');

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
    {
      id: 'groom-frame',
      label: scored[0]
        ? `${PILLARS[lowestPillar].label} focus: ${scored[0].label} has the most room to improve — keep framing and grooming simple so your stronger features stay visible`
        : `${PILLARS[lowestPillar].label} focus: keep framing neat and visible`,
      group: 'Grooming & Hair Framing',
    },
    { id: 'groom-preset', label: contextFor(scored[0]?.id ?? 'fwr', profile), group: 'Grooming & Hair Framing' },
    { id: 'weekly-scan', label: 'Weekly rescan under similar lighting and distance to compare your progress honestly', group: 'Weekly Check-In' },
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
