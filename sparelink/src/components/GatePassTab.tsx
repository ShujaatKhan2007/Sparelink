import React, { useState } from 'react';
import { CheckCircle2, Loader2, QrCode, ShieldAlert, Star } from 'lucide-react';
import { Factory, GatePass, SparePartRequest, WorkspaceTab } from '../types';
import { postJson } from '../utils/api';
import {
  STATUS_STYLES,
  formatDateTime,
  passStatus,
  timeLeftLabel,
} from '../utils/gatepass';

interface GatePassTabProps {
  currentFactory: Factory;
  factories: Factory[];
  requests: SparePartRequest[];
  gatePasses: GatePass[];
  onViewPass: (pass: GatePass) => void;
  onCollectPass: (passId: string) => void;
  onRatePass: (passId: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

interface VerifyResult {
  valid: boolean;
  reason?: string;
  message?: string;
  payload?: { id: string; m: string; q: number; sf: string; pp: string; exp: number };
}

export const GatePassTab: React.FC<GatePassTabProps> = ({
  currentFactory,
  factories,
  gatePasses,
  onViewPass,
  onCollectPass,
  onRatePass,
  onNavigateTab,
}) => {
  const [tokenInput, setTokenInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<VerifyResult | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  const facName = (id: string) => factories.find((f) => f.id === id)?.name || 'Factory';
  const sorted = [...gatePasses].sort((a, b) => b.issuedAt - a.issuedAt);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setChecking(true);
    setCheckError(null);
    setCheckResult(null);
    try {
      setCheckResult(await postJson<VerifyResult>('/api/gatepass/verify', { token: tokenInput.trim() }));
    } catch (err) {
      setCheckError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">Gate Passes</h1>
        <p className="text-[13px] text-slate-400 mt-1">
          Signed QR passes for safe pickups. Issue one from a matched part in AI Side-by-Side Match.
        </p>
      </div>

      <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
        <section className="space-y-3">
          {sorted.length === 0 ? (
            <div className="glass-panel rounded-2xl p-8">
              <div className="w-10 h-10 rounded-xl bg-cyan-400/10 border border-cyan-400/30 flex items-center justify-center text-cyan-300 mb-3">
                <QrCode className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-slate-200 mb-1">No gate passes issued yet</p>
              <p className="text-xs text-slate-400 mb-5 max-w-md leading-relaxed">
                Once a factory confirms a part, open the match and choose Issue Gate Pass. The
                collector shows the QR at the supplier gate.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('compare')}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-cyan-400 hover:bg-cyan-300 cursor-pointer"
              >
                Go to Side-by-Side Match
              </button>
            </div>
          ) : (
            sorted.map((pass) => {
              const status = passStatus(pass);
              const style = STATUS_STYLES[status];
              return (
                <article key={pass.id} className="glass-panel rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-sm font-semibold text-cyan-300">{pass.id}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${style.cls}`}
                        >
                          {style.label}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-100 mt-1.5">
                        <span className="font-mono">{pass.partModel}</span> × {pass.quantity}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Collect at {facName(pass.supplierFactoryId)} · by {pass.pickupPerson}
                        {pass.vehicle ? ` · ${pass.vehicle}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        Issued {formatDateTime(pass.issuedAt)} ·{' '}
                        {status === 'collected' && pass.collectedAt
                          ? `Collected ${formatDateTime(pass.collectedAt)}`
                          : status === 'expired'
                            ? 'Expired'
                            : timeLeftLabel(pass.expiresAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onViewPass(pass)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/35 cursor-pointer whitespace-nowrap"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        Show QR
                      </button>
                      {status === 'active' && pass.buyerFactoryId === currentFactory.id && (
                        <button
                          type="button"
                          onClick={() => onCollectPass(pass.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#03140c] bg-emerald-400 hover:bg-emerald-300 cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark collected
                        </button>
                      )}
                      {status === 'collected' && !pass.rated && (
                        <button
                          type="button"
                          onClick={() => onRatePass(pass.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-amber-200 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 cursor-pointer whitespace-nowrap"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Rate supplier
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        <aside className="glass-panel rounded-2xl p-5">
          <h2 className="text-base font-semibold text-slate-50">Verify a pass</h2>
          <p className="text-xs text-slate-400 mt-1 mb-3 leading-relaxed">
            Security staff can simply scan the QR with a phone camera. To check manually, paste the
            link or code here.
          </p>
          <form onSubmit={handleVerify} className="space-y-2.5">
            <textarea
              rows={3}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste pass link or code"
              aria-label="Gate pass link or code"
              className="w-full px-3 py-2 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 resize-none break-all"
            />
            <button
              type="submit"
              disabled={checking || !tokenInput.trim()}
              className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 cursor-pointer"
            >
              {checking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Check signature
            </button>
          </form>

          {checkError && <p className="text-xs text-amber-300 mt-3">{checkError}</p>}

          {checkResult && (
            <div
              className={`mt-3 p-3 rounded-xl border text-xs ${
                checkResult.valid
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                  : 'bg-red-500/10 border-red-500/40 text-red-200'
              }`}
            >
              <p className="font-semibold flex items-center gap-1.5">
                {checkResult.valid ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <ShieldAlert className="w-4 h-4" />
                )}
                {checkResult.valid ? 'Genuine and active' : checkResult.message || 'Not valid'}
              </p>
              {checkResult.payload && (
                <p className="mt-1.5 text-slate-200 leading-relaxed">
                  {checkResult.payload.id} · {checkResult.payload.m} × {checkResult.payload.q} ·{' '}
                  {checkResult.payload.pp}
                  <br />
                  Valid until {formatDateTime(checkResult.payload.exp)}
                </p>
              )}
            </div>
          )}

        </aside>
      </div>
    </div>
  );
};
