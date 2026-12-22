import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  PhoneCall,
  QrCode,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import {
  CompareAnalysis,
  CompareVerdict,
  Factory,
  FactoryRating,
  GatePass,
  SparePartRequest,
  WorkspaceTab,
} from '../types';
import { PartImage } from './PartImage';
import { ReliabilityBadge } from './ReliabilityBadge';
import { prepareImageForAI, InlineImage } from '../utils/aiImage';
import { postJson } from '../utils/api';
import { computeReputation } from '../utils/reputation';
import { DealTracker } from './DealTracker';
import { dealFor } from '../utils/deal';

const VERDICT_UI: Record<
  CompareVerdict,
  { label: string; text: string; bg: string; border: string; bar: string }
> = {
  exact_match: {
    label: 'Exact match',
    text: 'text-emerald-300',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/40',
    bar: 'bg-emerald-400',
  },
  compatible_variant: {
    label: 'Compatible variant',
    text: 'text-cyan-300',
    bg: 'bg-cyan-400/10',
    border: 'border-cyan-400/40',
    bar: 'bg-cyan-400',
  },
  risky: {
    label: 'Risky substitute',
    text: 'text-amber-300',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/45',
    bar: 'bg-amber-400',
  },
  mismatch: {
    label: 'Will not fit',
    text: 'text-red-300',
    bg: 'bg-red-500/10',
    border: 'border-red-500/40',
    bar: 'bg-red-400',
  },
};

const IMPACT_CLS = {
  none: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/35',
  minor: 'text-amber-300 bg-amber-500/10 border-amber-500/35',
  critical: 'text-red-300 bg-red-500/10 border-red-500/40',
} as const;

interface CompareTabProps {
  currentFactoryId: string;
  onOpenScanner: () => void;
  requests: SparePartRequest[];
  factories: Factory[];
  selectedRequestId: string | null;
  selectedResponseId: string | null;
  comparisons: Record<string, CompareAnalysis>;
  ratings: FactoryRating[];
  gatePasses: GatePass[];
  onSaveAnalysis: (key: string, analysis: CompareAnalysis) => void;
  onIssueGatePass: (reqId: string, respId: string) => void;
  onViewGatePass: (pass: GatePass) => void;
  onNotify: (msg: string, tone?: 'info' | 'warning' | 'success') => void;
  onSelectPair: (reqId: string, respId: string) => void;
  onOpenContact: (reqId: string, respId: string) => void;
  onCallAgent: (reqId: string, respId: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

export const CompareTab: React.FC<CompareTabProps> = ({
  currentFactoryId,
  onOpenScanner,
  requests,
  factories,
  selectedRequestId,
  selectedResponseId,
  comparisons,
  ratings,
  gatePasses,
  onSaveAnalysis,
  onIssueGatePass,
  onViewGatePass,
  onNotify,
  onSelectPair,
  onOpenContact,
  onCallAgent,
  onNavigateTab,
}) => {
  const [analyzing, setAnalyzing] = useState(false);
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

  const pairKey = `${req.id}::${resp.id}`;
  const analysis = comparisons[pairKey] || null;
  const supplierRep = computeReputation(ratings, rf.id);
  const existingPass = gatePasses.find((g) => g.reqId === req.id && g.respId === resp.id) || null;
  const deal = dealFor(req, gatePasses);
  const isBuyer = req.requesterId === currentFactoryId;
  const isSupplier = resp.factoryId === currentFactoryId;
  const otherChosen = Boolean(deal.pass) && !existingPass;

  const runAnalysis = async () => {
    setAnalyzing(true);
    try {
      // Photos are optional: if either fails to load, fall back to a specs-only comparison
      let images: InlineImage[] | undefined;
      try {
        images = await Promise.all([
          prepareImageForAI(req.photoUrl, req.photoLabel || 'requested'),
          prepareImageForAI(resp.photoUrl, resp.photoLabel || 'offered'),
        ]);
      } catch {
        images = undefined;
      }
      const { result } = await postJson<{ result: CompareAnalysis }>('/api/compare', {
        requested: {
          partName: req.partName,
          brand: req.brand,
          model: req.model,
          dimensions: req.dimensions,
          notes: req.notes || '',
        },
        offered: {
          partName: resp.partName,
          brand: resp.brand,
          model: resp.model,
          dimensions: resp.dimensions,
          notes: resp.contactNote || '',
        },
        images,
      });
      onSaveAnalysis(pairKey, result);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'AI comparison failed.', 'warning');
    } finally {
      setAnalyzing(false);
    }
  };

  const verdictUi = analysis ? VERDICT_UI[analysis.verdict] : null;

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

      <div className="glass-panel rounded-2xl px-4 py-4 sm:px-6 mb-6">
        <DealTracker stage={existingPass ? deal.stage : Math.min(deal.stage, 2) as 1 | 2} />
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

      {/* AI Compatibility Analysis */}
      <section className="glass-panel rounded-2xl p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-50 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-300" />
              AI Compatibility Analysis
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Compares specs
              {analysis ? (analysis.usedPhotos ? ' and both photos' : ' (photos could not be used)') : ' and both photos'}
              , decodes variant suffixes, and flags fitment risks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runAnalysis()}
            disabled={analyzing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {analyzing ? 'Analyzing...' : analysis ? 'Re-run analysis' : 'Analyze with AI'}
          </button>
        </div>

        {analysis && verdictUi && (
          <div className="mt-4 space-y-4">
            <div className={`p-4 rounded-xl border ${verdictUi.bg} ${verdictUi.border}`}>
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className={`text-sm font-semibold ${verdictUi.text}`}>{verdictUi.label}</span>
                <span className={`text-sm font-semibold tabular-nums ${verdictUi.text}`}>
                  {analysis.compatibilityScore}/100
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800/80 overflow-hidden mb-3">
                <div
                  className={`h-full rounded-full ${verdictUi.bar}`}
                  style={{ width: `${analysis.compatibilityScore}%` }}
                />
              </div>
              <p className="text-[13px] text-slate-100 leading-relaxed">{analysis.summary}</p>
            </div>

            {analysis.differences.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-[12.5px] min-w-[520px]">
                  <thead>
                    <tr className="text-left text-slate-400 border-b border-slate-800/80">
                      <th className="py-2 pr-3 font-medium">Attribute</th>
                      <th className="py-2 pr-3 font-medium">Requested</th>
                      <th className="py-2 pr-3 font-medium">Offered</th>
                      <th className="py-2 font-medium">Impact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {analysis.differences.map((d) => (
                      <tr key={d.attribute} className="align-top">
                        <td className="py-2.5 pr-3 text-slate-100 font-medium">{d.attribute}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-200">{d.requested || '-'}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-200">{d.offered || '-'}</td>
                        <td className="py-2.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold ${IMPACT_CLS[d.impact]}`}
                          >
                            {d.impact}
                          </span>
                          {d.note && <p className="text-[11px] text-slate-400 mt-1 max-w-[260px]">{d.note}</p>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-[#080d18] border border-slate-700/50">
                <p className="text-[11px] font-semibold text-slate-400 mb-1">Recommendation</p>
                <p className="text-[13px] text-cyan-200 leading-relaxed">{analysis.recommendation}</p>
              </div>
              {analysis.preInstallChecks.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#080d18] border border-slate-700/50">
                  <p className="text-[11px] font-semibold text-slate-400 mb-1">Check before fitting</p>
                  <ul className="list-disc pl-4 space-y-1 text-[12.5px] text-slate-200">
                    {analysis.preInstallChecks.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              AI guidance only. Always confirm critical dimensions with a measurement before fitting.
            </p>
          </div>
        )}
      </section>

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
          <div className="mb-3">
            <ReliabilityBadge reputation={supplierRep} showCount />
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
          {isBuyer && !existingPass && !otherChosen && (
            <>
              <button
                type="button"
                onClick={() => onCallAgent(req.id, resp.id)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/35 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <PhoneCall className="w-4 h-4 shrink-0" />
                <span>Call factory agent</span>
              </button>
              <button
                type="button"
                onClick={() => onIssueGatePass(req.id, resp.id)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-[#03140c] bg-gradient-to-br from-emerald-300 to-emerald-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_22px_rgba(16,185,129,0.25)]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Confirm deal</span>
              </button>
            </>
          )}
          {isBuyer && existingPass && (
            <button
              type="button"
              onClick={() => onViewGatePass(existingPass)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>{existingPass.collectedAt ? 'View receipt' : 'Show my QR'}</span>
            </button>
          )}
          {isBuyer && otherChosen && (
            <span className="text-xs text-slate-500">Another offer was chosen for this request.</span>
          )}
          {!isBuyer && isSupplier && existingPass && !existingPass.collectedAt && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ScanLine className="w-4 h-4 shrink-0" />
              <span>Scan buyer&apos;s QR</span>
            </button>
          )}
          {!isBuyer && isSupplier && !existingPass && (
            <span className="text-xs text-slate-400">Waiting for the buyer to confirm the deal.</span>
          )}
          {!isBuyer && !isSupplier && (
            <span className="text-xs text-slate-500">Viewing only. Switch to the buyer or supplier to act.</span>
          )}
          <button
            type="button"
            onClick={() => onOpenContact(req.id, resp.id)}
            className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-medium text-slate-400 hover:text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {resp.contactStatus === 'SpareLink Team Notified' ? 'Mediation status' : 'Ask SpareLink team'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
