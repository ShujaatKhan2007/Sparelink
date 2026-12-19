import React from 'react';
import { AlertTriangle, CheckCircle2, Lock, PhoneCall } from 'lucide-react';
import { Factory, SparePartRequest, WorkspaceTab } from '../types';
import { PartImage } from './PartImage';

interface CompareTabProps {
  requests: SparePartRequest[];
  factories: Factory[];
  selectedRequestId: string | null;
  selectedResponseId: string | null;
  onSelectPair: (reqId: string, respId: string) => void;
  onOpenContact: (reqId: string, respId: string) => void;
  onCallAgent: (reqId: string, respId: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

export const CompareTab: React.FC<CompareTabProps> = ({
  requests,
  factories,
  selectedRequestId,
  selectedResponseId,
  onSelectPair,
  onOpenContact,
  onCallAgent,
  onNavigateTab,
}) => {
  const requestsWithResponses = requests.filter((r) => r.responses.length > 0);
  const req =
    requestsWithResponses.find((r) => r.id === selectedRequestId) ||
    requestsWithResponses[0] ||
    requests[0];
  const resp =
    req?.responses.find((x) => x.id === selectedResponseId) || req?.responses[0] || null;
  const rf = resp ? factories.find((f) => f.id === resp.factoryId) || factories[0] : null;

  if (!req || !resp || !rf) {
    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-slate-50">AI Side-by-Side Part Matching</h1>
          <p className="text-[13px] text-slate-400 mt-1">
            Comparing requested spare part against responding factory&apos;s uploaded photograph and
            specs.
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-8">
          <p className="text-sm font-medium text-slate-200 mb-1">No factory response uploaded yet</p>
          <p className="text-xs text-slate-400 mb-5">
            Upload an available spare-part photo from Incoming Broadcasts to compare specifications
            side by side.
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('incoming')}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-cyan-400 hover:bg-cyan-300 cursor-pointer"
          >
            Go to Incoming Broadcasts
          </button>
        </div>
      </div>
    );
  }

  const brandExact = resp.brand.trim().toLowerCase() === req.brand.trim().toLowerCase();
  const modelExact = resp.model.trim().toLowerCase() === req.model.trim().toLowerCase();
  const dimExact =
    resp.dimensions.replace(/\s+/g, '').toLowerCase() ===
    req.dimensions.replace(/\s+/g, '').toLowerCase();
  const fullMatch = brandExact && modelExact && dimExact;

  const allPairs = requestsWithResponses.flatMap((r) =>
    r.responses.map((res) => ({
      reqId: r.id,
      respId: res.id,
      label: `${r.model} vs ${res.model} · ${(factories.find((f) => f.id === res.factoryId)?.area) || 'Factory'}`,
    })),
  );

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-50">AI Side-by-Side Part Matching</h1>
          <p className="text-[13px] text-slate-400 mt-1">
            Comparing requested spare part against responding factory&apos;s uploaded photograph and
            specs.
          </p>
        </div>

        {allPairs.length > 1 && (
          <select
            aria-label="Select comparison pair"
            value={`${req.id}::${resp.id}`}
            onChange={(e) => {
              const [rId, rsId] = e.target.value.split('::');
              onSelectPair(rId, rsId);
            }}
            className="px-3.5 py-2 rounded-xl bg-[#090e19] border border-slate-700/60 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
          >
            {allPairs.map((pair) => (
              <option key={`${pair.reqId}::${pair.respId}`} value={`${pair.reqId}::${pair.respId}`}>
                {pair.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Match Result Alert Banner */}
      <div
        className={`rounded-2xl p-4 sm:p-5 mb-6 border flex items-start gap-3 ${
          fullMatch
            ? 'bg-emerald-500/10 border-emerald-500/40'
            : 'bg-amber-500/10 border-amber-500/45'
        }`}
      >
        {fullMatch ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        )}
        <div>
          <p
            className={`text-sm font-semibold ${
              fullMatch ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {fullMatch
              ? 'Verified Exact Model & Dimensions'
              : 'Model Variant Difference Detected — Technical Check Advised'}
          </p>
          <p className="text-[13px] text-slate-200 mt-1 leading-relaxed">
            {fullMatch ? (
              'All compared specifications (brand, model code, and dimensions) match cleanly.'
            ) : (
              <>
                Requested <strong className="font-mono text-white">{req.model}</strong> vs.
                Available <strong className="font-mono text-white">{resp.model}</strong>
                {resp.model.includes('2RS') ? ' (2RS rubber seal variant)' : ''}.{' '}
                {dimExact
                  ? `Dimensions match (${req.dimensions}); verify housing seal clearance.`
                  : `Dimension difference detected: ${req.dimensions} vs ${resp.dimensions}.`}
              </>
            )}
          </p>
        </div>
      </div>

      {/* Side-by-Side Comparison Grid */}
      <div className="grid md:grid-cols-2 gap-5 mb-6 items-stretch">
        {/* Requested Part Card */}
        <article className="glass-panel rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-cyan-300">Requested Part</span>
            <span className="font-mono text-[11px] text-slate-400 truncate">
              {req.photoLabel}
            </span>
          </div>

          <div className="relative h-[220px] rounded-xl overflow-hidden border border-cyan-400/40 bg-[#070b13] mb-4">
            <PartImage
              src={req.photoUrl}
              alt={`${req.model} requested part`}
              fallbackLabel={req.model}
            />
            <div
              aria-hidden="true"
              className="absolute left-0 right-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#22d3ee] animate-laser-scan"
            />
            <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#05070c]/90 to-transparent" />
            <span className="absolute bottom-2.5 left-3 font-mono text-xs font-semibold text-cyan-300">
              {req.model}
            </span>
          </div>

          <dl className="divide-y divide-slate-800/80 text-[13px] flex-1">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Part Name</dt>
              <dd className="font-medium text-slate-100 text-right">{req.partName}</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Brand</dt>
              <dd
                className={`font-medium text-right ${
                  brandExact ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {req.brand} ({brandExact ? 'Match' : 'Check'})
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Model</dt>
              <dd
                className={`font-mono font-medium text-right ${
                  modelExact ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {req.model}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Dimensions</dt>
              <dd
                className={`font-mono font-medium text-right tabular-nums ${
                  dimExact ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {req.dimensions} ({dimExact ? 'Match' : 'Mismatch'})
              </dd>
            </div>
          </dl>
        </article>

        {/* Available Part Card */}
        <article className="glass-panel rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-emerald-400 truncate">
              Available Part · {rf.name}
            </span>
            <span className="font-mono text-[11px] text-slate-400 truncate shrink-0">
              {resp.photoLabel}
            </span>
          </div>

          <div className="relative h-[220px] rounded-xl overflow-hidden border border-emerald-500/40 bg-[#070b13] mb-4">
            <PartImage
              src={resp.photoUrl}
              alt={`${resp.model} available part from ${rf.name}`}
              fallbackLabel={resp.model}
            />
            <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#05070c]/90 to-transparent" />
            <span className="absolute bottom-2.5 left-3 font-mono text-xs font-semibold text-emerald-300">
              {resp.model}
            </span>
          </div>

          <dl className="divide-y divide-slate-800/80 text-[13px] flex-1">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Part Name</dt>
              <dd className="font-medium text-slate-100 text-right">{resp.partName}</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Brand</dt>
              <dd
                className={`font-medium text-right ${
                  brandExact ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {resp.brand} ({brandExact ? 'Match' : 'Difference'})
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Model</dt>
              <dd
                className={`font-mono font-medium text-right ${
                  modelExact ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {resp.model} ({modelExact ? 'Match' : 'Difference'})
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Dimensions</dt>
              <dd
                className={`font-mono font-medium text-right tabular-nums ${
                  dimExact ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {resp.dimensions} ({dimExact ? 'Match' : 'Difference'})
              </dd>
            </div>
          </dl>
        </article>
      </div>

      {/* Mediation Footer Bar */}
      <div className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-100">
            {rf.name} · {rf.area}, {rf.city}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            Phone numbers stay private. Contact is mediated directly by the SpareLink operations
            team.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onCallAgent(req.id, resp.id)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/35 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <PhoneCall className="w-4 h-4 shrink-0" />
            <span>Call Factory Agent</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenContact(req.id, resp.id)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_22px_rgba(34,211,238,0.25)]"
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              {resp.contactStatus === 'SpareLink Team Notified'
                ? 'View Mediation Status'
                : 'Contact SpareLink Team'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
