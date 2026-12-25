import { GatePass, SparePartRequest, Urgency } from '../types';

export const URGENCY_META: Record<Urgency, { label: string; short: string; hint: string }> = {
  line_stopped: { label: 'Line stopped', short: 'LINE STOPPED', hint: 'Production is down right now' },
  today: { label: 'Needed today', short: 'NEEDED TODAY', hint: 'Must arrive before the end of the shift/day' },
  planned: { label: 'Planned', short: 'PLANNED', hint: 'Routine replacement, no stoppage' },
};

export const URGENCY_ORDER: Urgency[] = ['line_stopped', 'today', 'planned'];

/** Without SpareLink, a missing part typically means days of phoning around. 2 days is the assumed baseline. */
export const WAIT_BASELINE_HOURS = 48;

export const urgencyOf = (r: Pick<SparePartRequest, 'urgency'>): Urgency => r.urgency ?? 'planned';

/** Higher = more urgent (used for sorting). */
export const urgencyRank = (r: Pick<SparePartRequest, 'urgency'>) => 2 - URGENCY_ORDER.indexOf(urgencyOf(r));

export interface RequestClock {
  elapsedMs: number;
  /** True once the part was collected (the clock has stopped) */
  done: boolean;
}

/** Time from the request being sent to the part being handed over (or to now, if still open). */
export function requestClock(
  req: SparePartRequest,
  gatePasses: GatePass[],
  now: number,
): RequestClock | null {
  if (!req.createdAtMs) return null;
  const collected = gatePasses
    .filter((g) => g.reqId === req.id && g.collectedAt)
    .sort((a, b) => (a.collectedAt as number) - (b.collectedAt as number))[0];
  const end = collected?.collectedAt ?? now;
  return { elapsedMs: Math.max(0, end - req.createdAtMs), done: Boolean(collected) };
}

const hours = (ms: number) => ms / 3_600_000;

export const lossSoFar = (req: SparePartRequest, elapsedMs: number) =>
  (req.downtimeCostPerHour ?? 0) * hours(elapsedMs);

/** Estimated loss avoided compared with waiting the baseline 2 days. Never negative. */
export const lossAvoided = (req: SparePartRequest, elapsedMs: number) =>
  (req.downtimeCostPerHour ?? 0) * Math.max(0, WAIT_BASELINE_HOURS - hours(elapsedMs));

export const hoursSaved = (elapsedMs: number) => Math.max(0, WAIT_BASELINE_HOURS - hours(elapsedMs));

export function formatDuration(ms: number): string {
  const totalMin = Math.floor(ms / 60_000);
  if (totalMin < 1) return 'under 1 min';
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h >= 48) return `${Math.floor(h / 24)} d ${h % 24} h`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function formatRupees(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}
