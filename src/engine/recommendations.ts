/**
 * Pure, explainable recommendations built strictly from real scan results.
 * No scores invented, no promises to change fixed bone proportions.
 */
import type { FullScoreReport } from './scoreFace';
import type { DescriptiveTile } from './featureLabels';
import type { UserProfile } from '../services/profile';

export type RecommendationCategory =
  | 'Skincare'
  | 'Hair & Framing'
  | 'Grooming'
  | 'Lighting & Habits';

export interface Recommendation {
  id: string;
  category: RecommendationCategory;
  title: string;
  detail: string;
}

interface Candidate extends Recommendation {
  priority: number;
}

const SKIN_LABELS: Record<string, string> = {
  texture: 'Surface texture',
  blemishes: 'Visible spot contrast',
  unevenness: 'Cheek tone variation',
  underEye: 'Under-eye shadow',
};

function skincareCandidate(report: FullScoreReport): Candidate | null {
  const metrics = report.pillars.skin.metrics.filter((m) =>
    ['texture', 'blemishes', 'unevenness', 'underEye'].includes(m.key),
  );
  if (metrics.length === 0) return null;
  const lowest = metrics.reduce((a, b) => (b.score < a.score ? b : a));
  const map: Record<string, { title: string; detail: string }> = {
    underEye: {
      title: 'Brighten under-eye area',
      detail: `${SKIN_LABELS.underEye} was the lowest skin factor here; steady sleep and soft front light can make it look more rested.`,
    },
    unevenness: {
      title: 'Even out skin tone',
      detail: `${SKIN_LABELS.unevenness} was the lowest skin factor here; gentle, consistent care can soften how it reads over time.`,
    },
    blemishes: {
      title: 'Keep skin care gentle',
      detail: `${SKIN_LABELS.blemishes} was the lowest skin factor here; a simple, non-irritating routine may help it appear calmer.`,
    },
    texture: {
      title: 'Soften surface texture',
      detail: `${SKIN_LABELS.texture} was the lowest skin factor here; hydration and diffuse light can make it look smoother in photos.`,
    },
  };
  const copy = map[lowest.key] ?? map.unevenness;
  return {
    id: 'skincare',
    category: 'Skincare',
    title: copy.title,
    detail: copy.detail,
    priority: lowest.score,
  };
}

function framingCandidate(report: FullScoreReport): Candidate | null {
  const keys = ['eyes', 'jawline', 'cheekbones', 'symmetry'] as const;
  const scored = keys
    .map((key) => ({ key, score: report.pillars[key].score }))
    .filter((x): x is { key: typeof keys[number]; score: number } => Number.isFinite(x.score));
  if (scored.length === 0) return null;
  const lowest = scored.reduce((a, b) => (b.score < a.score ? b : a));
  const map: Record<typeof keys[number], { title: string; detail: string }> = {
    jawline: {
      title: 'Soften jaw framing',
      detail: 'Your jawline pillar scored lowest here; the bone proportion is fixed, but hair framing changes how it reads.',
    },
    cheekbones: {
      title: 'Frame your cheekbones',
      detail: 'Cheekbone proportion scored lowest here; side layers or a softer part can highlight what is already there.',
    },
    eyes: {
      title: 'Frame the eye area',
      detail: 'The eye-area pillar scored lowest here; grooming and well-lit photos shape how open it appears.',
    },
    symmetry: {
      title: 'Keep framing balanced',
      detail: 'Small left-right differences are normal; a level head and balanced parting make them less noticeable.',
    },
  };
  return { id: 'framing', category: 'Hair & Framing', ...map[lowest.key], priority: lowest.score };
}

function groomingCandidate(profile: Pick<UserProfile, 'stylingPreset'>, labels: DescriptiveTile[]): Candidate {
  const spacing = labels.find((t) => t.key === 'eyeSpacing')?.classification;
  const thirds = labels.find((t) => t.key === 'facialThirds')?.classification;
  if (spacing === 'Close-Set' || spacing === 'Wide-Set') {
    return {
      id: 'grooming',
      category: 'Grooming',
      title: 'Groom brows neatly',
      detail: 'A tidy brow shape draws balanced attention to your eye spacing without changing your natural proportions.',
      priority: 62,
    };
  }
  if (thirds === 'Longer Lower Third' || thirds === 'Shorter Lower Third') {
    return {
      id: 'grooming',
      category: 'Grooming',
      title: 'Tidy lower-face lines',
      detail: 'Clean beard or neckline edges can make your facial thirds read more settled in photos.',
      priority: 63,
    };
  }
  if (profile.stylingPreset === 'Masculine') {
    return {
      id: 'grooming',
      category: 'Grooming',
      title: 'Trim side lines neatly',
      detail: 'Short, tidy sides above the ears keep your natural jaw and cheek outline visible.',
      priority: 64,
    };
  }
  if (profile.stylingPreset === 'Feminine') {
    return {
      id: 'grooming',
      category: 'Grooming',
      title: 'Try soft face-framing layers',
      detail: 'Soft layers around the cheekbones and brows complement your natural proportions.',
      priority: 64,
    };
  }
  return {
    id: 'grooming',
    category: 'Grooming',
    title: 'Keep grooming simple',
    detail: 'A neat, untucked presentation suits your neutral styling preference and keeps your features unobstructed.',
    priority: 64,
  };
}

function lightingCandidate(report: FullScoreReport): Candidate {
  const lighting = report.quality.lightingScore;
  const sideDelta = report.skinRaw?.sideLightDelta;
  const uneven = (Number.isFinite(lighting) && lighting < 0.8) ||
    (typeof sideDelta === 'number' && sideDelta > 0.12) ||
    report.lowConfidence;
  return uneven
    ? {
        id: 'lighting',
        category: 'Lighting & Habits',
        title: 'Use even front daylight',
        detail: 'Uneven or side lighting made this reading less steady; diffuse front light gives more comparable scans.',
        priority: uneven ? 10 : 70,
      }
    : {
        id: 'lighting',
        category: 'Lighting & Habits',
        title: 'Keep scan conditions steady',
        detail: 'Your lighting was fairly even; repeating the same light and distance makes future changes easier to trust.',
        priority: 70,
      };
}

/** 3-4 specific, non-repetitive next steps grounded in this scan only. */
export function buildRecommendations(input: {
  report: FullScoreReport | null | undefined;
  labels: DescriptiveTile[];
  profile: Pick<UserProfile, 'stylingPreset' | 'skinType' | 'goals'>;
}): Recommendation[] {
  const { report, labels, profile } = input;
  if (!report) return [];
  const candidates: Candidate[] = [lightingCandidate(report)];
  const skin = skincareCandidate(report);
  if (skin) candidates.push(skin);
  const framing = framingCandidate(report);
  if (framing) candidates.push(framing);
  candidates.push(groomingCandidate(profile, labels));

  const seen = new Set<string>();
  const unique = candidates
    .filter((c) => (seen.has(c.title) ? false : (seen.add(c.title), true)))
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 4);

  return unique.map(({ id, category, title, detail }) => ({ id, category, title, detail }));
}
