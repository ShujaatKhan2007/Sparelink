import type { CloudStatus } from '../cloud/useCloudSync';

const META: Record<Exclude<CloudStatus, 'connecting'>, { dot: string; text: string; title: string }> = {
  online: { dot: 'bg-emerald-400', text: 'Live · shared data', title: 'Every business sees the same requests, offers and ratings in real time.' },
  offline: { dot: 'bg-amber-400', text: 'Reconnecting…', title: 'The shared database cannot be reached. Your changes are kept and will sync when it is back.' },
  local: { dot: 'bg-slate-400', text: 'Local only', title: 'No shared database is connected: data stays in this browser.' },
};

export function CloudStatusPill({ status }: { status: CloudStatus }) {
  if (status === 'connecting') return null;
  const m = META[status];
  return (
    <div
      title={m.title}
      className="fixed bottom-3 left-3 z-40 flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/80 px-3 py-1.5 text-[11px] font-medium text-slate-200 backdrop-blur"
    >
      <span className={`h-2 w-2 rounded-full ${m.dot} ${status === 'online' ? 'animate-pulse' : ''}`} />
      {m.text}
    </div>
  );
}
