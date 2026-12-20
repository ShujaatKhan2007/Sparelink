import { GatePass } from '../types';

export type PassStatus = 'active' | 'collected' | 'expired';

export function passStatus(pass: GatePass, now = Date.now()): PassStatus {
  if (pass.collectedAt) return 'collected';
  return now > pass.expiresAt ? 'expired' : 'active';
}

export function gatePassUrl(token: string): string {
  return `${window.location.origin}/?gp=${token}`;
}

export function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString([], {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function timeLeftLabel(expiresAt: number, now = Date.now()): string {
  const diff = expiresAt - now;
  if (diff <= 0) return 'Expired';
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins} min left`;
  const hrs = Math.floor(mins / 60);
  return hrs < 48 ? `${hrs}h ${mins % 60}m left` : `${Math.floor(hrs / 24)} days left`;
}

export const STATUS_STYLES: Record<PassStatus, { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/40' },
  collected: { label: 'Collected', cls: 'text-cyan-300 bg-cyan-400/10 border-cyan-400/40' },
  expired: { label: 'Expired', cls: 'text-slate-300 bg-white/[0.04] border-slate-600/60' },
};
