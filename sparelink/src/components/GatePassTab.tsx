import React, { useState } from 'react';
import { CheckCircle2, FileText, QrCode, ScanLine, Star } from 'lucide-react';
import { ContractModal } from './ContractModal';
import { Factory, GatePass, SparePartRequest, WorkspaceTab } from '../types';
import { STATUS_STYLES, formatDateTime, passStatus, timeLeftLabel } from '../utils/gatepass';
import { DealTracker } from './DealTracker';

interface GatePassTabProps {
  currentFactory: Factory;
  factories: Factory[];
  requests: SparePartRequest[];
  gatePasses: GatePass[];
  onViewPass: (pass: GatePass) => void;
  onOpenScanner: () => void;
  onRatePass: (passId: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

export const GatePassTab: React.FC<GatePassTabProps> = ({
  currentFactory,
  factories,
  gatePasses,
  onViewPass,
  onOpenScanner,
  onRatePass,
  onNavigateTab,
}) => {
  const [contractPassId, setContractPassId] = useState<string | null>(null);
  const facName = (id: string) => factories.find((f) => f.id === id)?.name || 'Factory';

  // Only the deals this factory is part of, newest first.
  const mine = gatePasses
    .filter((g) => g.buyerFactoryId === currentFactory.id || g.supplierFactoryId === currentFactory.id)
    .sort((a, b) => b.issuedAt - a.issuedAt);
  const waitingAtGate = mine.filter(
    (g) => g.supplierFactoryId === currentFactory.id && !g.collectedAt && g.expiresAt > Date.now(),
  ).length;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">Gate Passes</h1>
        <p className="text-[13px] text-slate-400 mt-1 max-w-2xl">
          Every confirmed deal has one signed QR. The borrowing factory shows it, and the supplier
          scans it before handing over the part.
        </p>
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
        <section className="space-y-3">
          {mine.length === 0 ? (
            <div className="glass-panel rounded-2xl p-8">
              <div className="w-10 h-10 rounded-xl bg-cyan-400/10 border border-cyan-400/30 flex items-center justify-center text-cyan-300 mb-3">
                <QrCode className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-slate-200 mb-1">No confirmed deals yet</p>
              <p className="text-xs text-slate-400 mb-5 max-w-md leading-relaxed">
                When you accept a factory&apos;s offer with <strong>Confirm deal</strong>, your QR
                appears here.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('overview')}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-cyan-400 hover:bg-cyan-300 cursor-pointer"
              >
                Go to my requests
              </button>
            </div>
          ) : (
            mine.map((pass) => {
              const status = passStatus(pass);
              const style = STATUS_STYLES[status];
              const iAmBuyer = pass.buyerFactoryId === currentFactory.id;
              return (
                <article key={pass.id} className="glass-panel rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-semibold text-cyan-300">{pass.id}</span>
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${style.cls}`}>
                          {style.label}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {iAmBuyer ? 'You are borrowing' : 'You are supplying'}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-100 mt-1.5">
                        <span className="font-mono">{pass.partModel}</span> × {pass.quantity}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {iAmBuyer
                          ? `Collect at ${facName(pass.supplierFactoryId)}`
                          : `For ${facName(pass.buyerFactoryId)}`}{' '}
                        · by {pass.pickupPerson}
                        {pass.vehicle ? ` · ${pass.vehicle}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        Confirmed {formatDateTime(pass.issuedAt)} ·{' '}
                        {status === 'collected' && pass.collectedAt
                          ? `Handed over ${formatDateTime(pass.collectedAt)}`
                          : status === 'expired'
                            ? 'Expired'
                            : timeLeftLabel(pass.expiresAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      {pass.contract && (
                        <button
                          type="button"
                          onClick={() => setContractPassId(pass.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/35 cursor-pointer whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Contract
                        </button>
                      )}
                      {iAmBuyer && status !== 'expired' && (
                        <button
                          type="button"
                          onClick={() => onViewPass(pass)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer whitespace-nowrap"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          {status === 'collected' ? 'View receipt' : 'Show my QR'}
                        </button>
                      )}
                      {!iAmBuyer && status === 'active' && (
                        <button
                          type="button"
                          onClick={onOpenScanner}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer whitespace-nowrap"
                        >
                          <ScanLine className="w-3.5 h-3.5" />
                          Scan &amp; verify
                        </button>
                      )}
                      {iAmBuyer && status === 'collected' && !pass.rated && (
                        <button
                          type="button"
                          onClick={() => onRatePass(pass.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-amber-200 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 cursor-pointer whitespace-nowrap"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Rate supplier
                        </button>
                      )}
                      {status === 'collected' && (iAmBuyer ? pass.rated : true) && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 px-1">
                          <CheckCircle2 className="w-4 h-4" /> Completed
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-5">
                    <DealTracker stage={pass.collectedAt ? 4 : 3} compact />
                  </div>
                </article>
              );
            })
          )}
        </section>

        <aside className="glass-panel rounded-2xl p-5">
          <div className="w-10 h-10 rounded-xl bg-cyan-400/10 border border-cyan-400/30 flex items-center justify-center text-cyan-300 mb-3">
            <ScanLine className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-50">Supplier check</h2>
          <p className="text-xs text-slate-400 mt-1 mb-4 leading-relaxed">
            When a borrower arrives, scan their QR. It confirms the pass is genuine, not expired and
            meant for your factory, before you release the part.
          </p>
          <button
            type="button"
            onClick={onOpenScanner}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer"
          >
            <ScanLine className="w-4 h-4" />
            Scan &amp; verify a pickup
          </button>
          <p className="text-[11.5px] text-slate-500 mt-3">
            {waitingAtGate > 0
              ? `${waitingAtGate} pickup${waitingAtGate > 1 ? 's' : ''} waiting at your gate.`
              : 'No pickups waiting at your gate.'}
          </p>
        </aside>
      </div>
      {contractPassId && gatePasses.find((g) => g.id === contractPassId) && (
        <ContractModal
          pass={gatePasses.find((g) => g.id === contractPassId) as GatePass}
          onClose={() => setContractPassId(null)}
        />
      )}
    </div>
  );
};
