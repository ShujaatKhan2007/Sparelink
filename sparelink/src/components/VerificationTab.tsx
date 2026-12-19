import React from 'react';
import { ShieldCheck, Clock, CheckCircle2, Star } from 'lucide-react';
import { Factory, FactoryRating } from '../types';
import { ReliabilityBadge } from './ReliabilityBadge';
import { computeReputation } from '../utils/reputation';

interface VerificationTabProps {
  currentFactory: Factory;
  factories: Factory[];
  ratings: FactoryRating[];
  onApproveVerification: () => void;
}

export const VerificationTab: React.FC<VerificationTabProps> = ({
  currentFactory,
  factories,
  ratings,
  onApproveVerification,
}) => {
  const rep = computeReputation(ratings, currentFactory.id);
  const myRatings = ratings
    .filter((r) => r.factoryId === currentFactory.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 4);
  const leaderboard = factories
    .filter((f) => f.verified)
    .map((f) => ({ factory: f, rep: computeReputation(ratings, f.id) }))
    .sort((a, b) => (b.rep.score ?? -1) - (a.rep.score ?? -1));
  const nameOf = (id: string) => factories.find((f) => f.id === id)?.name || 'Factory';

  const checks = [
    {
      label: 'Factory Registration / GST Identifier',
      detail: currentFactory.regId,
      done: currentFactory.verified,
    },
    {
      label: 'Industrial Area Location Confirmed',
      detail: `${currentFactory.area}, ${currentFactory.city}`,
      done: true,
    },
    {
      label: 'Private Operations Desk Routing',
      detail: 'SpareLink mediation enabled (phone numbers hidden)',
      done: currentFactory.verified,
    },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">Factory Verification</h1>
        <p className="text-[13px] text-slate-400 mt-1">
          Only verified factories can broadcast spare-part requests or confirm availability.
        </p>
      </div>

      <section className="glass-panel rounded-2xl p-6 max-w-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-800/80">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">{currentFactory.name}</h2>
            <p className="text-xs text-slate-400 mt-1 tabular-nums">
              {currentFactory.area}, {currentFactory.city} · Reg ID:{' '}
              <span className="font-mono text-slate-200">{currentFactory.regId}</span>
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              currentFactory.verified ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {currentFactory.verified ? (
              <ShieldCheck className="w-4 h-4 shrink-0" />
            ) : (
              <Clock className="w-4 h-4 shrink-0" />
            )}
            <span>{currentFactory.verified ? 'Verified Factory' : 'Verification Pending'}</span>
          </span>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed mb-6">
          {currentFactory.verified
            ? 'Your factory credentials have been verified. You can broadcast spare-part requests and respond to incoming notifications across the network.'
            : 'Your factory registration is currently under review. You cannot broadcast or respond to spare-part requests until verification is completed.'}
        </p>

        <ul className="divide-y divide-slate-800/80 mb-6">
          {checks.map((item) => (
            <li key={item.label} className="py-3 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-100">{item.label}</p>
                <p className="text-xs text-slate-400 font-mono mt-0.5 tabular-nums">
                  {item.detail}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                  item.done ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {item.done ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Verified</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Pending</span>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>

        {!currentFactory.verified && (
          <button
            type="button"
            onClick={onApproveVerification}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#03140c] bg-emerald-400 hover:bg-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            Simulate Verification Approval
          </button>
        )}
      </section>

      {/* Reliability & reputation */}
      <section className="glass-panel rounded-2xl p-6 max-w-2xl mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">Supplier Reliability</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Built from ratings that other plants give after each pickup.
            </p>
          </div>
          <ReliabilityBadge reputation={rep} showCount />
        </div>

        {rep.count === 0 ? (
          <p className="text-sm text-slate-400">
            No ratings yet. Complete a few pickups to build a reliability score that other plants can see.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3 mb-5">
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

            <ul className="divide-y divide-slate-800/80 mb-5">
              {myRatings.map((r) => (
                <li key={r.id} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-0.5" aria-label={`${r.stars} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${n <= r.stars ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}`}
                        />
                      ))}
                    </span>
                    <span className="text-[11px] text-slate-500">{nameOf(r.byFactoryId)}</span>
                  </div>
                  {r.comment && <p className="text-[13px] text-slate-200 mt-1.5">{r.comment}</p>}
                </li>
              ))}
            </ul>
          </>
        )}

        <p className="text-xs font-semibold text-slate-300 mb-2">Network leaderboard</p>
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
              </span>
              <ReliabilityBadge reputation={r} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
