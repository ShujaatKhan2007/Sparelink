import React, { useMemo, useState } from 'react';
import { Camera, Lock, Search, AlertTriangle, CheckCircle2, Clock, PhoneCall } from 'lucide-react';
import { Factory, SparePartRequest, WorkspaceTab } from '../types';
import { PartImage } from './PartImage';

interface OverviewTabProps {
  currentFactory: Factory;
  factories: Factory[];
  requests: SparePartRequest[];
  onNavigateTab: (tab: WorkspaceTab) => void;
  onCompare: (reqId: string, respId: string) => void;
  onOpenContact: (reqId: string, respId: string) => void;
  onCallAgent: (reqId: string, respId: string) => void;
}

type FilterMode = 'all' | 'responded' | 'awaiting';

export const OverviewTab: React.FC<OverviewTabProps> = ({
  currentFactory,
  factories,
  requests,
  onNavigateTab,
  onCompare,
  onOpenContact,
  onCallAgent,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');

  const getFactory = (id: string) => factories.find((f) => f.id === id) || factories[0];

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (filter === 'responded' && req.responses.length === 0) return false;
      if (filter === 'awaiting' && req.responses.length > 0) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay = `${req.partName} ${req.brand} ${req.model} ${req.dimensions}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [requests, filter, query]);

  const respondedCount = requests.filter((r) => r.responses.length > 0).length;
  const awaitingCount = requests.filter((r) => r.responses.length === 0).length;

  return (
    <div>
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-50">Welcome, {currentFactory.name}</h1>
          <p className="text-[13px] text-slate-400 mt-1 tabular-nums">
            {currentFactory.area}, {currentFactory.city} · Approved SpareLink AI Workflow
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('identify')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_22px_rgba(34,211,238,0.24)]"
        >
          <Camera className="w-4 h-4 shrink-0" />
          <span>Find Spare Part</span>
        </button>
      </div>

      {/* Pending Verification Banner */}
      {!currentFactory.verified && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-100">
              <strong className="font-semibold text-amber-300">Verification Pending</strong> — Only
              verified factories can broadcast or respond to spare-part requests.
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('verification')}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-[#160e02] bg-amber-400 hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            View Verification Status
          </button>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#090e19] border border-slate-800/80 self-start">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              filter === 'all'
                ? 'bg-white/10 text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({requests.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('responded')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              filter === 'responded'
                ? 'bg-white/10 text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Responded ({respondedCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('awaiting')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              filter === 'awaiting'
                ? 'bg-white/10 text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Awaiting ({awaitingCount})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by part name or code..."
            aria-label="Filter requests"
            className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#090e19] border border-slate-800/90 text-[13px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/15"
          />
        </div>
      </div>

      {/* Requests List */}
      {filteredRequests.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <p className="text-sm text-slate-300 font-medium mb-1">
            No spare-part requests match your filter
          </p>
          <p className="text-xs text-slate-500 mb-5">
            Clear your search or upload a spare-part photograph to start a new factory broadcast.
          </p>
          <div className="flex items-center justify-center gap-3">
            {(query || filter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.09] border border-slate-700/60 cursor-pointer"
              >
                Reset filters
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('identify')}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-cyan-400 hover:bg-cyan-300 cursor-pointer"
            >
              Find Spare Part
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((req) => {
            const hasResponses = req.responses.length > 0;
            return (
              <article key={req.id} className="glass-panel rounded-2xl p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-800/80">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-700/50 shrink-0 bg-[#070b13]">
                      <PartImage
                        src={req.photoUrl}
                        alt={req.partName}
                        fallbackLabel={req.model}
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-semibold text-slate-50 leading-snug">
                        {req.partName}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400 tabular-nums">
                        <span className="font-mono text-cyan-300 font-medium">{req.model}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300">{req.dimensions}</span>
                        <span aria-hidden="true">·</span>
                        <span>{req.brand}</span>
                        <span aria-hidden="true">·</span>
                        <span>{req.createdAt}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5">
                        Broadcasted to {req.broadcastCount} verified factories · Privacy protection
                        active (no phone numbers exposed)
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                      hasResponses ? 'text-emerald-400' : 'text-cyan-300'
                    }`}
                  >
                    {hasResponses ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{req.status}</span>
                  </span>
                </div>

                {/* Responses */}
                {req.responses.length === 0 ? (
                  <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
                    <span>Awaiting verified factory photographs and availability confirmation.</span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('incoming')}
                      className="text-cyan-300 hover:text-cyan-200 font-medium cursor-pointer self-start sm:self-auto whitespace-nowrap"
                    >
                      Open Incoming Broadcasts →
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/70 mt-1">
                    {req.responses.map((resp) => {
                      const rf = getFactory(resp.factoryId);
                      return (
                        <div
                          key={resp.id}
                          className="pt-4 first:pt-4 pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                              <span className="font-semibold text-slate-100">{rf.name}</span>
                              <span className="text-xs text-slate-400">
                                ({rf.area}, {rf.city})
                              </span>
                              <span aria-hidden="true" className="text-slate-600">
                                ·
                              </span>
                              <span className="text-xs font-medium text-emerald-400">
                                Availability Confirmed
                              </span>
                            </div>
                            <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                              <span>
                                Uploaded:{' '}
                                <span className="font-mono text-slate-200">{resp.model}</span> (
                                {resp.dimensions})
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{resp.submittedAt}</span>
                              {resp.contactStatus === 'SpareLink Team Notified' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-cyan-300 font-medium">
                                    SpareLink Team Notified
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onCompare(req.id, resp.id)}
                              className="px-3 py-2 rounded-lg text-xs font-medium text-slate-100 bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              AI Compare
                            </button>
                            <button
                              type="button"
                              onClick={() => onCallAgent(req.id, resp.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/35 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                              <span>Call Agent</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenContact(req.id, resp.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>Contact Team</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
