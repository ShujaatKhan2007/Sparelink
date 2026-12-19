import { FactoryRating, StockAccuracy } from '../types';

export type ReliabilityTier = 'Trusted' | 'Reliable' | 'Fair' | 'Needs attention' | 'New';

export interface Reputation {
  /** 0-100, or null when the factory has no ratings yet */
  score: number | null;
  tier: ReliabilityTier;
  count: number;
  avgStars: number;
  accuracyPct: number;
  onTimePct: number;
}

const ACCURACY_VALUE: Record<StockAccuracy, number> = {
  as_described: 1,
  minor_difference: 0.6,
  not_as_described: 0,
};

// Bayesian smoothing: a factory starts from a neutral prior so one 5-star review
// cannot produce a perfect score, and one bad review cannot destroy a good record.
const PRIOR_WEIGHT = 3;
const PRIOR_STARS = 3.5;
const PRIOR_RATE = 0.7;

export function computeReputation(ratings: FactoryRating[], factoryId: string): Reputation {
  const mine = ratings.filter((r) => r.factoryId === factoryId);
  const n = mine.length;
  if (n === 0) {
    return { score: null, tier: 'New', count: 0, avgStars: 0, accuracyPct: 0, onTimePct: 0 };
  }

  const sumStars = mine.reduce((a, r) => a + r.stars, 0);
  const sumAcc = mine.reduce((a, r) => a + ACCURACY_VALUE[r.accuracy], 0);
  const sumOnTime = mine.filter((r) => r.onTime).length;

  const stars = (PRIOR_STARS * PRIOR_WEIGHT + sumStars) / (PRIOR_WEIGHT + n);
  const acc = (PRIOR_RATE * PRIOR_WEIGHT + sumAcc) / (PRIOR_WEIGHT + n);
  const onTime = (PRIOR_RATE * PRIOR_WEIGHT + sumOnTime) / (PRIOR_WEIGHT + n);

  const score = Math.round(100 * (0.4 * (stars / 5) + 0.35 * acc + 0.25 * onTime));
  const tier: ReliabilityTier =
    score >= 85 ? 'Trusted' : score >= 70 ? 'Reliable' : score >= 55 ? 'Fair' : 'Needs attention';

  return {
    score,
    tier,
    count: n,
    avgStars: sumStars / n,
    accuracyPct: Math.round((sumAcc / n) * 100),
    onTimePct: Math.round((sumOnTime / n) * 100),
  };
}

export const TIER_STYLES: Record<ReliabilityTier, { text: string; bg: string; border: string }> = {
  Trusted: { text: 'text-emerald-300', bg: 'bg-emerald-500/10', border: 'border-emerald-500/40' },
  Reliable: { text: 'text-cyan-300', bg: 'bg-cyan-400/10', border: 'border-cyan-400/40' },
  Fair: { text: 'text-amber-300', bg: 'bg-amber-500/10', border: 'border-amber-500/40' },
  'Needs attention': { text: 'text-red-300', bg: 'bg-red-500/10', border: 'border-red-500/40' },
  New: { text: 'text-slate-300', bg: 'bg-white/[0.04]', border: 'border-slate-600/60' },
};
