import React, { useEffect, useState } from 'react';
import { Clock, Route } from 'lucide-react';
import { Factory } from '../types';
import { estimateTravel, factoryPosition, formatKm, formatMinutes, TravelEstimate as Estimate } from '../utils/distance';

/** "6.2 km · about 20 min by road" between two plants. */
export const TravelEstimate: React.FC<{ from: Factory; to: Factory }> = ({ from, to }) => {
  const [est, setEst] = useState<Estimate | null>(null);

  useEffect(() => {
    let cancelled = false;
    setEst(null);
    (async () => {
      const [a, b] = [await factoryPosition(from), await factoryPosition(to)];
      if (!cancelled) setEst(estimateTravel(a, b));
    })();
    return () => {
      cancelled = true;
    };
  }, [from.id, from.mapQuery, to.id, to.mapQuery]);

  if (!est) {
    return <span className="text-[11px] text-slate-500">Working out distance…</span>;
  }
  return (
    <span
      className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300"
      title="Approximate road distance and travel time from your plant"
    >
      <span className="inline-flex items-center gap-1">
        <Route className="w-3 h-3 text-cyan-300 shrink-0" />
        <span className="font-semibold tabular-nums">{formatKm(est.km)}</span> from your plant
      </span>
      <span className="inline-flex items-center gap-1">
        <Clock className="w-3 h-3 text-cyan-300 shrink-0" />
        about <span className="font-semibold tabular-nums">{formatMinutes(est.minutes)}</span> by road
      </span>
    </span>
  );
};
