import React from 'react';
import { Star, ThumbsUp, Clock } from 'lucide-react';
import { Factory, FactoryRating, StockAccuracy } from '../types';
import { ReliabilityBadge } from './ReliabilityBadge';
import { computeReputation } from '../utils/reputation';
import { formatDateTime } from '../utils/gatepass';

interface RatingsTabProps {
  currentFactory: Factory;
  factories: Factory[];
  ratings: FactoryRating[];
}

const ACCURACY_LABEL: Record<StockAccuracy, string> = {
  as_described: 'Stock as described',
  minor_difference: 'Minor difference',
  not_as_described: 'Not as described',
};

const Stars: React.FC<{ n: number }> = ({ n }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${n} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Star key={i} className={`w-3.5 h-3.5 ${i <= n ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}`} />
    ))}
  </span>
);

export const RatingsTab: React.FC<RatingsTabProps> = ({ currentFactory, factories, ratings }) => {
  const rep = computeReputation(ratings, currentFactory.id);
  const nameOf = (id: string) => factories.find((f) => f.id === id)?.name || 'Former factory';

  const received = ratings
    .filter((r) => r.factoryId === currentFactory.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  const given = ratings
    .filter((r) => r.byFactoryId === currentFactory.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  const leaderboard = factories
    .filter((f) => f.verified)
    .map((f) => ({ factory: f, rep: computeReputation(ratings, f.id) }))
    .sort((a, b) => (b.rep.score ?? -1) - (a.rep.score ?? -1));

  const RatingRow = ({ r, who }: { r: FactoryRating; who: string }) => (
    <li className="py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <Stars n={r.stars} />
        <span className="text-[11px] text-slate-500">
          {who} · {formatDateTime(r.createdAt)}
        </span>
      </div>
      {r.comment && <p className="text-[13px] text-slate-200 mt-1.5">{r.comment}</p>}
      <div className="flex flex-wrap gap-2 mt-2">
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-300 px-2 py-0.5 rounded-md bg-white/[0.04] border border-slate-700/50">
          <ThumbsUp className="w-3 h-3" /> {ACCURACY_LABEL[r.accuracy]}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-300 px-2 py-0.5 rounded-md bg-white/[0.04] border border-slate-700/50">
          <Clock className="w-3 h-3" /> {r.onTime ? 'Ready on time' : 'Not ready on time'}
        </span>
      </div>
    </li>
  );

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">Ratings</h1>
        <p className="text-[13px] text-slate-400 mt-1 max-w-2xl">
          After each pickup the borrowing factory rates the supplier. Your score helps other plants decide
          whether to trust your offers.
        </p>
      </div>

      <section className="glass-panel rounded-2xl p-6 max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">Your reliability</h2>
            <p className="text-xs text-slate-400 mt-0.5">{currentFactory.name}</p>
          </div>
          <ReliabilityBadge reputation={rep} showCount />
        </div>

        {rep.count === 0 ? (
          <p className="text-sm text-slate-400">
            No ratings yet. Complete a few pickups as a supplier to build a score that other plants can see.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Average rating', value: `${rep.avgStars.toFixed(1)} / 5` },
              { label: 'Stock as described', value: `${rep.accuracyPct}%` },
              { label: 'Ready on time', value: `${rep.onTimePct}%` },
            ].map((m) => (
              <div key={m.label} className="p-3 rounded-xl bg-[#080d18] border border-slate-700/50">
                <p className="text-[11px] text-slate-400">{m.label}</p>
                <p className="text-lg font-semibold text-slate-50 tabular-nums mt-0.5">{m.value}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid lg:grid-cols-2 gap-6 max-w-5xl mt-6 items-start">
        <section className="glass-panel rounded-2xl p-6">
          <h2 className="text-base font-semibold text-slate-50">Ratings you received ({received.length})</h2>
          {received.length === 0 ? (
            <p className="text-sm text-slate-400 mt-3">Nothing yet.</p>
          ) : (
            <ul className="divide-y divide-slate-800/80 mt-2">
              {received.map((r) => (
                <RatingRow key={r.id} r={r} who={nameOf(r.byFactoryId)} />
              ))}
            </ul>
          )}
        </section>

        <section className="glass-panel rounded-2xl p-6">
          <h2 className="text-base font-semibold text-slate-50">Ratings you gave ({given.length})</h2>
          {given.length === 0 ? (
            <p className="text-sm text-slate-400 mt-3">
              When you collect a part, rate the supplier from Gate Passes.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800/80 mt-2">
              {given.map((r) => (
                <RatingRow key={r.id} r={r} who={`for ${nameOf(r.factoryId)}`} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="glass-panel rounded-2xl p-6 max-w-3xl mt-6">
        <h2 className="text-base font-semibold text-slate-50 mb-3">Network leaderboard</h2>
        <ul className="space-y-1.5">
          {leaderboard.map(({ factory, rep: r }, i) => (
            <li
              key={factory.id}
              className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-[13px] ${
                factory.id === currentFactory.id
                  ? 'bg-cyan-400/[0.07] border-cyan-400/35'
                  : 'bg-white/[0.02] border-slate-800/80'
              }`}
            >
              <span className="min-w-0 truncate text-slate-100">
                <span className="text-slate-500 tabular-nums mr-2">{i + 1}.</span>
                {factory.name}
                {factory.id === currentFactory.id && <span className="text-cyan-300 text-[11px] ml-2">You</span>}
              </span>
              <ReliabilityBadge reputation={r} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
