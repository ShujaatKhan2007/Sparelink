import React, { useMemo, useState } from 'react';
import { requestShareText, whatsappLink } from '../utils/whatsapp';
import { DowntimeClock, UrgencyBadge } from './Urgency';
import { KindBadge } from './KindBadge';
import { TravelEstimate } from './TravelEstimate';
import {
  AlertTriangle,
  ArrowRightLeft,
  BellRing,
  Camera,
  CheckCircle2,
  PhoneCall,
  QrCode,
  ScanLine,
  Search,
  Star,
  Trash2,
  MessageCircle,
} from 'lucide-react';
import { Factory, GatePass, SparePartRequest, WorkspaceTab } from '../types';
import { PartImage } from './PartImage';
import { DealTracker } from './DealTracker';
import { ConfirmDialog } from './ConfirmDialog';
import { dealFor } from '../utils/deal';

interface OverviewTabProps {
  currentFactory: Factory;
  factories: Factory[];
  requests: SparePartRequest[];
  gatePasses: GatePass[];
  onNavigateTab: (tab: WorkspaceTab) => void;
  onCompare: (reqId: string, respId: string) => void;
  onConfirmDeal: (reqId: string, respId: string) => void;
  onViewPass: (pass: GatePass) => void;
  onOpenScanner: () => void;
  onRatePass: (passId: string) => void;
  onSwitchFactory: (factoryId: string) => void;
  onCallAgent: (reqId: string, respId: string) => void;
  onDeleteTransaction: (reqId: string) => void;
  onClearCompleted: (reqIds: string[]) => void;
}

type FilterMode = 'all' | 'responded' | 'awaiting';

const STAGE_BADGE = [
  { label: 'Waiting for offers', cls: 'text-cyan-300 bg-cyan-400/10 border-cyan-400/35' },
  { label: 'Waiting for offers', cls: 'text-cyan-300 bg-cyan-400/10 border-cyan-400/35' },
  { label: 'Offer received', cls: 'text-amber-200 bg-amber-500/10 border-amber-500/35' },
  { label: 'Deal confirmed', cls: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/40' },
  { label: 'Completed', cls: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/40' },
] as const;

const btnPrimary =
  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0';
const btnGreen =
  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#03140c] bg-gradient-to-br from-emerald-300 to-emerald-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0';
const btnGhost =
  'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-100 bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/60 transition-colors cursor-pointer whitespace-nowrap shrink-0';

export const OverviewTab: React.FC<OverviewTabProps> = ({
  currentFactory,
  factories,
  requests,
  gatePasses,
  onNavigateTab,
  onCompare,
  onConfirmDeal,
  onViewPass,
  onOpenScanner,
  onRatePass,
  onSwitchFactory,
  onCallAgent,
  onDeleteTransaction,
  onClearCompleted,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);

  const getFactory = (id: string) => factories.find((f) => f.id === id) || factories[0];

  // Only show transactions this factory is part of.
  const mine = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.requesterId === currentFactory.id ||
          r.responses.some((x) => x.factoryId === currentFactory.id),
      ),
    [requests, currentFactory.id],
  );

  const filteredRequests = useMemo(() => {
    return mine.filter((req) => {
      if (filter === 'responded' && req.responses.length === 0) return false;
      if (filter === 'awaiting' && req.responses.length > 0) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay = `${req.partName} ${req.brand} ${req.model} ${req.dimensions}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [mine, filter, query]);

  const completedIds = mine.filter((r) => dealFor(r, gatePasses).stage === 4).map((r) => r.id);
  const deleting = deleteId ? mine.find((r) => r.id === deleteId) || null : null;
  const deletingIsBuyer = deleting?.requesterId === currentFactory.id;
  const deletingActive = deleting ? Boolean(dealFor(deleting, gatePasses).pass && !dealFor(deleting, gatePasses).pass?.collectedAt) : false;

  const respondedCount = mine.filter((r) => r.responses.length > 0).length;
  const awaitingCount = mine.filter((r) => r.responses.length === 0).length;

  const filterBtn = (id: FilterMode, label: string, count: number) => (
    <button
      type="button"
      onClick={() => setFilter(id)}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
        filter === id ? 'bg-white/10 text-slate-50' : 'text-slate-400 hover:text-slate-200'
      }`}
    >
      {label} ({count})
    </button>
  );

  return (
    <div>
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

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#090e19] border border-slate-800/80 self-start">
          {filterBtn('all', 'All', mine.length)}
          {filterBtn('responded', 'Offers in', respondedCount)}
          {filterBtn('awaiting', 'Waiting', awaitingCount)}
        </div>

        {completedIds.length > 0 && (
          <button
            type="button"
            onClick={() => setClearOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-red-200 bg-white/[0.04] hover:bg-red-500/10 border border-slate-700/60 hover:border-red-500/40 cursor-pointer whitespace-nowrap self-start md:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear completed ({completedIds.length})
          </button>
        )}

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

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        title={deletingIsBuyer ? 'Delete this transaction?' : 'Remove from your history?'}
        confirmLabel={deletingIsBuyer ? 'Delete transaction' : 'Remove'}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) onDeleteTransaction(deleteId);
          setDeleteId(null);
        }}
      >
        {deleting && (
          <>
            <p>
              <span className="font-mono text-slate-100">{deleting.model}</span> · {deleting.partName}
            </p>
            {deletingIsBuyer ? (
              <p>
                The request, every offer and any gate pass are deleted for everyone involved. This cannot be
                undone.
              </p>
            ) : (
              <p>It disappears from your list only. The buyer keeps their own copy.</p>
            )}
            {deletingIsBuyer && deletingActive && (
              <p className="text-amber-300">
                A deal is still in progress. Deleting cancels it, the QR stops working and the supplier is told.
              </p>
            )}
          </>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={clearOpen}
        title="Clear completed transactions?"
        confirmLabel={`Clear ${completedIds.length}`}
        onCancel={() => setClearOpen(false)}
        onConfirm={() => {
          onClearCompleted(completedIds);
          setClearOpen(false);
        }}
      >
        <p>
          {completedIds.length} finished transaction{completedIds.length === 1 ? '' : 's'} (parts already handed
          over) will be removed from your history. Ratings are kept.
        </p>
        <p className="text-slate-400">Requests you sent are deleted for everyone. Ones you supplied are hidden for you only.</p>
      </ConfirmDialog>

      {filteredRequests.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <p className="text-sm text-slate-300 font-medium mb-1">No transactions yet</p>
          <p className="text-xs text-slate-500 mb-5">
            Photograph the part you need and SpareLink notifies every verified factory.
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
            const isBuyer = req.requesterId === currentFactory.id;
            const deal = dealFor(req, gatePasses);
            const badge = STAGE_BADGE[deal.stage];
            const notified = (req.notifiedFactoryIds || [])
              .map((id) => factories.find((f) => f.id === id))
              .filter((f): f is Factory => Boolean(f));
            const visibleResponses = isBuyer
              ? req.responses
              : req.responses.filter((x) => x.factoryId === currentFactory.id);

            return (
              <article key={req.id} className="glass-panel rounded-2xl p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-700/50 shrink-0 bg-[#070b13]">
                      <PartImage src={req.photoUrl} alt={req.partName} fallbackLabel={req.model} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-semibold text-slate-50 leading-snug flex flex-wrap items-center gap-2">
                        {req.partName}
                        <UrgencyBadge request={req} />
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400 tabular-nums">
                        <span className="font-mono text-cyan-300 font-medium">{req.model}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300">{req.dimensions}</span>
                        <span aria-hidden="true">·</span>
                        <span>{req.createdAt}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          {isBuyer
                            ? 'Your request'
                            : `Requested by ${getFactory(req.requesterId).area}`}
                        </span>
                        {isBuyer && !deal.pass?.collectedAt && (
                          <a
                            href={whatsappLink(requestShareText(req, currentFactory))}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-emerald-300 hover:text-emerald-200"
                            title="Open WhatsApp with this request ready to send to a dealer or repair shop you know"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> Share on WhatsApp
                          </a>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start shrink-0">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    {(() => {
                      const blocked = !isBuyer && Boolean(deal.pass) && !deal.pass?.collectedAt;
                      return (
                        <button
                          type="button"
                          disabled={blocked}
                          onClick={() => setDeleteId(req.id)}
                          aria-label={`Delete transaction ${req.model}`}
                          title={
                            blocked
                              ? 'Finish the handover before removing this from your history'
                              : 'Delete this transaction'
                          }
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10 disabled:opacity-30 disabled:hover:text-slate-500 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      );
                    })()}
                  </div>
                </div>

                <DowntimeClock request={req} gatePasses={gatePasses} role={isBuyer ? 'buyer' : 'supplier'} />

                <div className="mt-5 mb-1">
                  <DealTracker stage={deal.stage} />
                </div>

                {/* Who was notified, while waiting */}
                {isBuyer && req.responses.length === 0 && (
                  <div className="mt-4 p-3.5 rounded-xl bg-[#080d18] border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-xs text-slate-300">
                      <BellRing className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                      <span>
                        Notified{' '}
                        <strong className="text-slate-100">
                          {notified.length > 0
                            ? notified.map((f) => f.name).join(', ')
                            : `${req.broadcastCount} verified factories`}
                        </strong>
                        . You will be alerted when one offers the part.
                      </span>
                    </div>
                    {notified[0] && (
                      <button
                        type="button"
                        onClick={() => onSwitchFactory(notified[0].id)}
                        className={btnGhost}
                        title="Prototype helper: act as the supplier to see what they see"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        View as {notified[0].area.split(' ')[0]}
                      </button>
                    )}
                  </div>
                )}

                {!isBuyer && req.responses.length > 0 && !deal.pass && (
                  <p className="mt-4 text-xs text-slate-400">
                    You have offered this part. The buyer has been notified.
                  </p>
                )}

                {/* Offers */}
                {visibleResponses.length > 0 && (
                  <div className="divide-y divide-slate-800/70 mt-3">
                    {visibleResponses.map((resp) => {
                      const rf = getFactory(resp.factoryId);
                      const respPass = gatePasses.find((g) => g.reqId === req.id && g.respId === resp.id);
                      const otherChosen = Boolean(deal.pass) && !respPass;

                      return (
                        <div
                          key={resp.id}
                          className="pt-4 pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                              <span className="font-semibold text-slate-100">{rf.name}</span>
                              <KindBadge factory={rf} />
                              <span className="text-xs text-slate-400">({rf.area})</span>
                            </div>
                            {isBuyer && (
                              <p className="mt-1">
                                <TravelEstimate from={currentFactory} to={rf} />
                              </p>
                            )}
                            <p className="text-xs text-slate-400 mt-1 tabular-nums">
                              Offers <span className="font-mono text-slate-200">{resp.model}</span> (
                              {resp.dimensions}) · {resp.submittedAt}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {isBuyer ? (
                              respPass ? (
                                respPass.collectedAt ? (
                                  respPass.rated ? (
                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                                      <CheckCircle2 className="w-4 h-4" /> Completed
                                    </span>
                                  ) : (
                                    <button type="button" className={btnPrimary} onClick={() => onRatePass(respPass.id)}>
                                      <Star className="w-3.5 h-3.5" /> Rate supplier
                                    </button>
                                  )
                                ) : (
                                  <button type="button" className={btnPrimary} onClick={() => onViewPass(respPass)}>
                                    <QrCode className="w-3.5 h-3.5" /> Show my QR
                                  </button>
                                )
                              ) : otherChosen ? (
                                <span className="text-xs text-slate-500">Another offer was chosen</span>
                              ) : (
                                <>
                                  <button type="button" className={btnGhost} onClick={() => onCompare(req.id, resp.id)}>
                                    AI Compare
                                  </button>
                                  <button type="button" className={btnGhost} onClick={() => onCallAgent(req.id, resp.id)}>
                                    <PhoneCall className="w-3.5 h-3.5" /> Call
                                  </button>
                                  <button type="button" className={btnGreen} onClick={() => onConfirmDeal(req.id, resp.id)}>
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Confirm deal
                                  </button>
                                </>
                              )
                            ) : respPass ? (
                              respPass.collectedAt ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                                  <CheckCircle2 className="w-4 h-4" /> Handed over
                                </span>
                              ) : (
                                <button type="button" className={btnPrimary} onClick={onOpenScanner}>
                                  <ScanLine className="w-3.5 h-3.5" /> Scan buyer&apos;s QR
                                </button>
                              )
                            ) : (
                              <span className="text-xs text-slate-400">Waiting for the buyer to confirm</span>
                            )}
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
