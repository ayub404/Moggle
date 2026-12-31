/**
 * Pure view-model builder for the compact Umax-style metric cards.
 * Groups structural + skin metrics by pillar with short, non-repetitive copy.
 */
import type { ScanResult } from '../scan';
import type { MetricResult as V2MetricResult } from '../engine/scoreFace';
import type { MetricId } from '../engine/types';
import { buildDeepBreakdown, type BreakdownEntry } from './report';
import {
  formatMetricValue,
  humanMetricMeaning,
  metricSpecificTip,
  shortMetricTakeaway,
  V2_KEY_BY_LEGACY_ID,
} from './format';

export interface MetricRangeInfo {
  rawValue: number;
  mu: number;
  sigmaNeg: number;
  sigmaPos: number;
  metricKey?: string;
  unit?: string;
  lowerIsBetter?: boolean;
}

export interface MetricCardData {
  id: string;
  label: string;
  score: number | null;
  rawFormatted: string;
  takeaway: string;
  meaning: string;
  tip: string | null;
  range?: MetricRangeInfo;
  technical?: { formula: string; source: string; quality: string };
}

export interface MetricCardGroup {
  key: string;
  title: string;
  pillarScore: number | null;
  cards: MetricCardData[];
}

function structuralCard(entry: BreakdownEntry, v2?: V2MetricResult): MetricCardData {
  const canonical = V2_KEY_BY_LEGACY_ID[entry.id] ?? entry.id;
  return {
    id: entry.id,
    label: entry.label,
    score: entry.score,
    rawFormatted: formatMetricValue(entry.raw, canonical, v2?.unit),
    takeaway: shortMetricTakeaway(canonical, entry.score),
    meaning: humanMetricMeaning(canonical),
    tip: metricSpecificTip(canonical, entry.score),
    range: v2
      ? {
          rawValue: v2.rawValue,
          mu: v2.mu,
          sigmaNeg: v2.sigmaNeg,
          sigmaPos: v2.sigmaPos,
          metricKey: v2.key,
          unit: v2.unit,
          lowerIsBetter: v2.lowerIsBetter,
        }
      : undefined,
    technical: {
      formula: entry.formula,
      source: entry.source,
      quality:
        entry.confidence === 'high' ? 'Reliable' : entry.confidence === 'low' ? 'Limited' : 'Not available',
    },
  };
}

function skinCards(scan: ScanResult): MetricCardData[] {
  const skinMetrics = scan.report?.pillars.skin.metrics ?? [];
  if (skinMetrics.length > 0) {
    return skinMetrics.map((m) => ({
      id: m.key,
      label: m.label,
      score: Number.isFinite(m.score) ? m.score : null,
      rawFormatted: formatMetricValue(m.rawValue, m.key, m.unit),
      takeaway: shortMetricTakeaway(m.key, m.score),
      meaning: humanMetricMeaning(m.key),
      tip: metricSpecificTip(m.key, m.score),
      range: {
        rawValue: m.rawValue,
        mu: m.mu,
        sigmaNeg: m.sigmaNeg,
        sigmaPos: m.sigmaPos,
        metricKey: m.key,
        unit: m.unit,
        lowerIsBetter: m.lowerIsBetter,
      },
      technical: {
        formula: m.formula,
        source: 'On-device skin lab (lighting-sensitive)',
        quality: 'Lighting-sensitive estimate',
      },
    }));
  }
  if (!scan.skin) return [];
  const rows: Array<{ key: string; label: string; value: string; score: number }> = [
    { key: 'evenness', label: 'Tone evenness', value: `${scan.skin.evennessScore.toFixed(0)}%`, score: scan.skin.evennessScore },
    { key: 'shine', label: 'Surface shine', value: `${(scan.skin.specularFraction * 100).toFixed(0)}%`, score: 100 - Math.min(100, scan.skin.specularFraction * 100) },
  ];
  return rows.map((r) => ({
    id: r.key,
    label: r.label,
    score: r.score,
    rawFormatted: r.value,
    takeaway: shortMetricTakeaway(r.key, r.score),
    meaning: humanMetricMeaning(r.key),
    tip: metricSpecificTip(r.key, r.score),
    technical: {
      formula: 'On-device luminance and chroma statistics',
      source: 'Fallback skin estimate',
      quality: 'Lighting-sensitive estimate',
    },
  }));
}

/** Build the five compact pillar groups shown on Results and Breakdown. */
export function buildMetricCardGroups(scan: ScanResult): MetricCardGroup[] {
  const v2Metrics = scan.report
    ? Object.values(scan.report.pillars).flatMap((p) => p.metrics)
    : [];
  const findV2 = (id: MetricId) =>
    v2Metrics.find((m) => m.key === (V2_KEY_BY_LEGACY_ID[id] ?? id));

  const groups: MetricCardGroup[] = buildDeepBreakdown(scan).map((p) => ({
    key: p.key,
    title: p.title,
    pillarScore: p.pillarScore,
    cards: p.entries.map((e) => structuralCard(e, findV2(e.id))),
  }));

  const skin = skinCards(scan);
  if (skin.length > 0) {
    const skinScore = scan.report && scan.report.pillars.skin.metrics.length > 0
      ? scan.report.pillars.skin.score
      : null;
    groups.push({ key: 'skin', title: 'Skin', pillarScore: skinScore, cards: skin });
  }
  return groups;
}
