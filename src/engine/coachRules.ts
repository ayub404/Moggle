import { METRICS, METRIC_PILLAR, PILLARS } from './config';
import type { FaceMetrics, MetricId, PillarId } from './types';

export interface CoachTask {
  week: number;
  title: string;
  detail: string;
}

export interface DailyHabit {
  id: string;
  label: string;
  done: boolean;
}

export interface CoachPlan {
  tasks: CoachTask[];
  habits: DailyHabit[];
  rationale: string;
}

const PILLAR_TIPS: Record<PillarId, string> = {
  eyes: 'Consider tidy eyebrow grooming and even brow framing to create a cleaner eye area; keep eyes open and relaxed when capturing.',
  jawline: 'Hair framing, facial grooming, and posture can change how the lower third reads in photos; a straight-on capture avoids distortion.',
  cheeks: 'Use soft, frontal lighting to show midface structure consistently; avoid wide-angle lenses that exaggerate width.',
  symmetry: 'Small natural asymmetry is normal. Retake facing straight ahead with level eyes to verify whether the deviation persists.',
  presentation: 'Improve even, diffuse front lighting and sharp focus — these are the most directly improvable presentation factors.',
};

function pillarScore(metrics: FaceMetrics, pillar: PillarId): number | null {
  if (pillar === 'presentation') return metrics.pillars.presentation;
  const ids = (Object.keys(METRICS) as MetricId[]).filter(
    (id) => METRIC_PILLAR[id] === pillar && METRICS[id].sigma !== null,
  );
  const scores = ids
    .map((id) => metrics.results[id]?.score)
    .filter((s): s is number => s !== null && s !== undefined);
  return scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
}

export function buildCoachPlan(metrics: FaceMetrics): CoachPlan {
  const pillars = Object.keys(PILLARS) as PillarId[];
  const scored = pillars
    .map((p) => ({ p, s: pillarScore(metrics, p) }))
    .sort((a, b) => (a.s === null ? 1 : 0) - (b.s === null ? 1 : 0) || (a.s ?? 0) - (b.s ?? 0));

  const tasks: CoachTask[] = scored.slice(0, 4).map((entry, idx) => {
    const p = entry.p;
    const worstId = (Object.keys(METRICS) as MetricId[])
      .find((id) => METRIC_PILLAR[id] === p && (metrics.results[id]?.score ?? 100) < 70);
    const detail = worstId
      ? `${PILLAR_TIPS[p]} ${worstId.replace(/([A-Z])/g, ' $1').toLowerCase()} measured ${metrics.results[worstId].raw} (target ${metrics.results[worstId].idealRange?.join('–')}). ${METRICS[worstId].explanation}`
      : PILLAR_TIPS[p];
    return { week: idx + 1, title: `${PILLARS[p].label}: targeted practice`, detail };
  });

  return {
    tasks,
    habits: [
      { id: 'scan', label: 'Take a front photo with even lighting', done: false },
      { id: 'review', label: 'Review the rating card breakdown', done: false },
      { id: 'routine', label: 'Follow the 4-week action plan', done: false },
      { id: 'privacy', label: 'Confirm no photo leaves the device', done: false },
    ],
    rationale: 'Deterministic rule-based plan: the four pillars with the lowest measured scores receive the most targeted weekly tasks.',
  };
}

/** Build 3-5 concrete, neutral recommendations from the lowest-scoring pillars. */
export function buildTips(metrics: FaceMetrics): string[] {
  const pillarIds = Object.keys(PILLARS) as PillarId[];
  const sorted = [...pillarIds].sort((a, b) => (metrics.pillars[a] ?? 100) - (metrics.pillars[b] ?? 100));
  const tips: string[] = [];

  for (const p of sorted) {
    if (tips.length >= 4) break;
    const worst = (Object.keys(METRICS) as MetricId[])
      .filter((id) => METRIC_PILLAR[id] === p && METRICS[id].sigma !== null)
      .map((id) => metrics.results[id])
      .filter((r) => r.score !== null)
      .sort((a, b) => (a.score ?? 100) - (b.score ?? 100))[0];
    const detail = worst && worst.score !== null && worst.score < 80
      ? ` ${worst.id.replace(/([A-Z])/g, ' $1').toLowerCase()} scored ${worst.score.toFixed(0)}/100 (target ${worst.idealRange?.join('–')}).`
      : '';
    tips.push(PILLAR_TIPS[p] + detail);
  }

  const quality = metrics.quality;
  if (quality && quality.scanConfidence < 80) {
    tips.push(`Scan confidence is ${quality.scanConfidence}% — improve even lighting (${(quality.sSym * 100).toFixed(0)}%) and focus (${(quality.sFocus * 100).toFixed(0)}%) before comparing scans over time.`);
  }
  return tips.slice(0, 5);
}
