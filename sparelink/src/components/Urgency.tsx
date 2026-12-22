import React from 'react';
import { CheckCircle2, Timer } from 'lucide-react';
import { GatePass, SparePartRequest } from '../types';
import {
  formatDuration,
  formatRupees,
  lossAvoided,
  lossSoFar,
  requestClock,
  urgencyOf,
  URGENCY_META,
  WAIT_BASELINE_HOURS,
} from '../utils/urgency';
import { useNow } from '../utils/useNow';

/** Red "LINE STOPPED" / amber "NEEDED TODAY" pill. Planned requests show nothing. */
export const UrgencyBadge: React.FC<{ request: Pick<SparePartRequest, 'urgency'>; className?: string }> = ({
  request,
  className = '',
}) => {
  const u = urgencyOf(request);
  if (u === 'planned') return null;
  const stopped = u === 'line_stopped';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10.5px] font-bold tracking-wide whitespace-nowrap ${
        stopped
          ? 'text-red-200 bg-red-500/15 border-red-500/50'
          : 'text-amber-200 bg-amber-500/12 border-amber-500/45'
      } ${className}`}
    >
      {stopped && <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" aria-hidden="true" />}
      {URGENCY_META[u].short}
    </span>
  );
};

interface DowntimeClockProps {
  request: SparePartRequest;
  gatePasses: GatePass[];
  /** Buyers also see the money figures; suppliers see the time and the impact of helping. */
  role: 'buyer' | 'supplier';
}

/** Live "Stopped for 2 h 15 min" timer that freezes when the part is handed over. */
export const DowntimeClock: React.FC<DowntimeClockProps> = ({ request, gatePasses, role }) => {
  const now = useNow();
  const u = urgencyOf(request);
  if (u === 'planned') return null;
  const clock = requestClock(request, gatePasses, now);
  if (!clock) return null;

  const stopped = u === 'line_stopped';
  const hasCost = stopped && (request.downtimeCostPerHour ?? 0) > 0;
  const time = formatDuration(clock.elapsedMs);

  if (clock.done) {
    return (
      <div className="mt-3 p-3 rounded-xl bg-emerald-500/[0.08] border border-emerald-500/30 text-xs text-slate-200 leading-relaxed">
        <p className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {role === 'buyer'
            ? `Part found in ${time}`
            : `Helped restart ${stopped ? 'a stopped line' : 'an urgent request'} in ${time}`}
        </p>
        {role === 'buyer' && hasCost && (
          <p className="mt-1 text-slate-300">
            Downtime cost: <strong>{formatRupees(lossSoFar(request, clock.elapsedMs))}</strong> · Estimated loss
            avoided: <strong className="text-emerald-300">{formatRupees(lossAvoided(request, clock.elapsedMs))}</strong>
            <span className="text-slate-500"> (compared with a {WAIT_BASELINE_HOURS / 24}-day wait)</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className={`mt-3 p-3 rounded-xl border text-xs leading-relaxed ${
        stopped ? 'bg-red-500/[0.07] border-red-500/35' : 'bg-amber-500/[0.07] border-amber-500/35'
      }`}
      role="timer"
      aria-live="off"
    >
      <p className={`inline-flex items-center gap-1.5 font-semibold ${stopped ? 'text-red-200' : 'text-amber-200'}`}>
        <Timer className="w-4 h-4 shrink-0" />
        {stopped ? `Stopped for ${time}` : `Waiting for ${time}`}
        {role === 'buyer' && hasCost && (
          <span className="text-red-300">· {formatRupees(lossSoFar(request, clock.elapsedMs))} lost so far</span>
        )}
      </p>
      {role === 'supplier' && stopped && (
        <p className="mt-1 text-slate-400">A factory is waiting on this part. A quick reply restarts their line sooner.</p>
      )}
    </div>
  );
};
