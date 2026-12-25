import React from 'react';
import { Clock, IndianRupee, PackageCheck, Siren } from 'lucide-react';
import { GatePass, SparePartRequest } from '../types';
import { formatDuration, formatRupees, hoursSaved, lossAvoided, urgencyOf, WAIT_BASELINE_HOURS } from '../utils/urgency';

interface Props {
  requests: SparePartRequest[];
  gatePasses: GatePass[];
}

/** Network-wide downtime numbers for the authority: how fast parts are found and what that saved. */
export const ImpactStats: React.FC<Props> = ({ requests, gatePasses }) => {
  const timed = requests.filter((r) => r.createdAtMs);
  const done = timed
    .map((r) => {
      const pass = gatePasses
        .filter((g) => g.reqId === r.id && g.collectedAt)
        .sort((a, b) => (a.collectedAt as number) - (b.collectedAt as number))[0];
      return pass ? { req: r, elapsed: (pass.collectedAt as number) - (r.createdAtMs as number) } : null;
    })
    .filter((x): x is { req: SparePartRequest; elapsed: number } => Boolean(x));

  const avgMs = done.length ? done.reduce((a, d) => a + d.elapsed, 0) / done.length : null;
  const urgentDone = done.filter((d) => urgencyOf(d.req) === 'line_stopped');
  const hours = urgentDone.reduce((a, d) => a + hoursSaved(d.elapsed), 0);
  const money = urgentDone.reduce((a, d) => a + lossAvoided(d.req, d.elapsed), 0);
  const stoppedOpen = timed.filter(
    (r) => urgencyOf(r) === 'line_stopped' && !done.some((d) => d.req.id === r.id),
  ).length;

  const tiles = [
    {
      icon: PackageCheck,
      label: 'Parts handed over',
      value: `${done.length} of ${requests.length}`,
      sub: 'requests completed with a verified QR scan',
    },
    {
      icon: Clock,
      label: 'Average time to part in hand',
      value: avgMs === null ? '–' : formatDuration(avgMs),
      sub: 'from request sent to handover',
    },
    {
      icon: Siren,
      label: 'Downtime hours saved',
      value: urgentDone.length ? `${Math.round(hours)} h` : '–',
      sub: `line-stopped requests vs a ${WAIT_BASELINE_HOURS / 24}-day wait · ${stoppedOpen} still open`,
    },
    {
      icon: IndianRupee,
      label: 'Estimated loss avoided',
      value: money > 0 ? formatRupees(money) : '–',
      sub: 'only where the buyer entered a downtime cost',
    },
  ];

  return (
    <section aria-label="Network impact" className="mt-6">
      <h2 className="text-sm font-semibold text-slate-100 mb-2.5">Network impact</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map((t) => (
          <div key={t.label} className="glass-panel rounded-xl p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <t.icon className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              {t.label}
            </div>
            <div className="mt-1.5 font-mono text-xl font-bold text-slate-50 tabular-nums">{t.value}</div>
            <p className="text-[10.5px] leading-snug text-slate-500 mt-1">{t.sub}</p>
          </div>
        ))}
      </div>
      <p className="text-[10.5px] text-slate-500 mt-2">
        Loss avoided is an estimate: downtime cost per hour × (48 h baseline wait − actual time). Figures come from
        requests made in this browser.
      </p>
    </section>
  );
};
