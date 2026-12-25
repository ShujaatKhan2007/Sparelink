import React, { useState } from 'react';
import { ArrowRight, BadgeCheck, CheckCircle2, Clock, Wallet, XCircle } from 'lucide-react';
import { Factory, GatePass, PaymentTerms, SparePartRequest } from '../types';
import { EmergencyLimitCard } from './EmergencyLimitCard';
import { TERMS_LABEL } from '../utils/contract';
import { WAIT_BASELINE_HOURS, formatRupees, urgencyOf } from '../utils/urgency';
import { formatDateTime } from '../utils/gatepass';

interface Decision {
  status: 'approved' | 'rejected';
  terms?: PaymentTerms;
  advancePct?: number;
  decidedBy: string;
  note: string;
}

interface Props {
  currentFactory: Factory;
  factories: Factory[];
  requests: SparePartRequest[];
  gatePasses: GatePass[];
  onSaveLimit: (limit: number) => void;
  onDecide: (reqId: string, decision: Decision) => void;
  onCompleteDeal: (reqId: string, respId: string) => void;
}

type Plan = 'pay_now' | 'advance' | 'on_collection' | 'reject';

const PLAN_INFO: Array<{ id: Plan; title: string; hint: string }> = [
  { id: 'pay_now', title: 'Pay the full amount now', hint: 'Extra money beyond the emergency limit. Best when the line is stopped.' },
  { id: 'advance', title: 'Pay only an advance now', hint: 'Holds the part. The rest is paid when it is collected.' },
  { id: 'on_collection', title: 'Pay at the end', hint: 'No money moves until the part is collected.' },
  { id: 'reject', title: 'Do not approve', hint: 'The buyer will be told and can choose another supplier.' },
];

const Step: React.FC<{ n: number; title: string; body: string; tone?: 'green' | 'amber' | 'cyan' }> = ({ n, title, body, tone = 'cyan' }) => {
  const cls = tone === 'green' ? 'border-emerald-500/40 bg-emerald-500/[0.07]' : tone === 'amber' ? 'border-amber-500/40 bg-amber-500/[0.07]' : 'border-cyan-400/30 bg-cyan-400/[0.06]';
  return (
    <div className={`rounded-xl border p-3 ${cls}`}>
      <p className="text-[11px] font-mono text-slate-400">STEP {n}</p>
      <p className="text-[13px] font-semibold text-slate-100 mt-0.5">{title}</p>
      <p className="text-[11.5px] text-slate-300 mt-1 leading-relaxed">{body}</p>
    </div>
  );
};

export const ApprovalsTab: React.FC<Props> = ({ currentFactory, factories, requests, gatePasses, onSaveLimit, onDecide, onCompleteDeal }) => {
  const name = (id: string) => factories.find((f) => f.id === id)?.name || 'Supplier';
  const mine = requests.filter((r) => r.requesterId === currentFactory.id && r.approval);
  const pending = mine.filter((r) => r.approval!.status === 'pending');
  const decided = mine.filter((r) => r.approval!.status !== 'pending').sort((a, b) => (b.approval!.decidedAt ?? 0) - (a.approval!.decidedAt ?? 0));
  const limit = currentFactory.emergencyLimit ?? 0;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50 flex items-center gap-2">
          <Wallet className="w-6 h-6 text-cyan-300" /> Purchase Approvals
        </h1>
        <p className="text-[13px] text-slate-400 mt-1 max-w-2xl">
          A dealer often wants payment now, but normal approval takes days. This is the fast lane: small emergency
          purchases are bought directly, bigger ones go to your authority, who decides how to pay.
        </p>
      </div>

      {/* The flow */}
      <section className="glass-panel rounded-2xl p-5 mb-6" aria-label="How purchase approval works">
        <h2 className="text-sm font-semibold text-slate-100 mb-3">How it works</h2>
        <div className="grid md:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
          <Step n={1} title="Supplier sets the price" body="When a supplier offers a part, they enter the price and how they want to be paid. You see it automatically when you confirm the deal." />
          <ArrowRight className="hidden md:block w-5 h-5 text-slate-500 self-center" />
          <div className="space-y-3">
            <Step
              n={2}
              tone="green"
              title={`Price within your limit ${limit > 0 ? `(up to ${formatRupees(limit)})` : '(set it below)'} and line stopped`}
              body="Buy directly. Pay, enter the payment reference, confirm. Finance reviews afterwards."
            />
            <Step
              n={2}
              tone="amber"
              title="Price above the limit"
              body="Send it to your authority. They decide: pay the full amount now (extra money), pay only an advance, or pay at the end, or reject."
            />
          </div>
        </div>
        <div className="mt-3 rounded-xl border border-cyan-400/30 bg-cyan-400/[0.06] p-3 text-[12px] text-slate-200 leading-relaxed">
          <strong>Step 3.</strong> Once paid or approved, the deal is confirmed. Both sides get a signed contract with the price, payment, approver and
          time, and you get the gate-pass QR to collect the part.
        </div>
      </section>

      <EmergencyLimitCard factory={currentFactory} onSave={onSaveLimit} />

      {/* Waiting for the authority */}
      <section className="mt-8 max-w-3xl">
        <h2 className="text-base font-semibold text-slate-50 flex items-center gap-2 mb-3">
          <Clock className="w-4 h-4 text-amber-300" /> Waiting for your decision
          {pending.length > 0 && <span className="font-mono text-xs text-amber-300">{pending.length}</span>}
        </h2>
        {pending.length === 0 ? (
          <p className="text-sm text-slate-400 glass-panel rounded-2xl p-5">
            Nothing is waiting. When a purchase is above your emergency limit, it appears here for the authority to decide.
          </p>
        ) : (
          <div className="space-y-4">
            {pending.map((r) => (
              <PendingCard key={r.id} req={r} supplierName={name(r.responses.find((x) => x.id === r.approval!.respId)?.factoryId ?? '')} limit={limit} onDecide={onDecide} />
            ))}
          </div>
        )}
      </section>

      {/* History */}
      {decided.length > 0 && (
        <section className="mt-8 max-w-3xl">
          <h2 className="text-base font-semibold text-slate-50 mb-3">Decisions</h2>
          <div className="space-y-3">
            {decided.map((r) => {
              const a = r.approval!;
              const resp = r.responses.find((x) => x.id === a.respId);
              const done = gatePasses.some((g) => g.reqId === r.id);
              return (
                <article key={r.id} className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-100">
                      <span className="font-mono">{resp?.model ?? r.model}</span> · {formatRupees(a.price)}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {a.status === 'approved' ? (
                        <>
                          <span className="text-emerald-300 font-medium">Approved</span> by {a.decidedBy} · {a.terms === 'advance' ? `${a.advancePct}% advance now, rest on collection` : a.terms ? TERMS_LABEL[a.terms] : ''}
                        </>
                      ) : (
                        <>
                          <span className="text-red-300 font-medium">Rejected</span> by {a.decidedBy}
                          {a.note ? `: ${a.note}` : ''}
                        </>
                      )}
                      {a.decidedAt ? ` · ${formatDateTime(a.decidedAt)}` : ''}
                    </p>
                  </div>
                  {a.status === 'approved' && !done && resp && (
                    <button
                      type="button"
                      onClick={() => onCompleteDeal(r.id, resp.id)}
                      className="px-4 py-2 rounded-lg text-xs font-semibold text-[#03140c] bg-gradient-to-br from-emerald-300 to-emerald-500 hover:brightness-110 cursor-pointer whitespace-nowrap"
                    >
                      Complete the deal
                    </button>
                  )}
                  {a.status === 'approved' && done && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" /> Deal completed
                    </span>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20';

const PendingCard: React.FC<{
  req: SparePartRequest;
  supplierName: string;
  limit: number;
  onDecide: (reqId: string, d: Decision) => void;
}> = ({ req, supplierName, limit, onDecide }) => {
  const a = req.approval!;
  const resp = req.responses.find((x) => x.id === a.respId);
  const [plan, setPlan] = useState<Plan>(resp?.askTerms ?? 'pay_now');
  const [pct, setPct] = useState(resp?.askAdvancePct ?? 20);
  const [who, setWho] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const cost = req.downtimeCostPerHour ?? 0;
  const stopped = urgencyOf(req) === 'line_stopped';

  const submit = () => {
    if (!who.trim()) {
      setError('Enter your name and role so the decision is on record.');
      return;
    }
    if (plan === 'reject' && note.trim().length < 3) {
      setError('Add a short reason so the buyer knows why.');
      return;
    }
    onDecide(req.id, {
      status: plan === 'reject' ? 'rejected' : 'approved',
      terms: plan === 'reject' ? undefined : plan,
      advancePct: plan === 'advance' ? pct : undefined,
      decidedBy: who.trim(),
      note: note.trim(),
    });
  };

  return (
    <article className="glass-panel rounded-2xl p-5 border-amber-500/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-50">
            <span className="font-mono">{resp?.model ?? req.model}</span> from {supplierName}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            Asked {formatDateTime(a.requestedAt)} · supplier wants {resp?.askTerms ? (resp.askTerms === 'advance' ? `${resp.askAdvancePct ?? 20}% advance` : TERMS_LABEL[resp.askTerms].toLowerCase()) : 'payment on collection'}
          </p>
        </div>
        <p className="text-xl font-semibold text-slate-50 tabular-nums">{formatRupees(a.price)}</p>
      </div>

      <div className="mt-3 text-[12px] leading-relaxed rounded-lg bg-[#080d18] border border-slate-700/50 px-3 py-2.5 text-slate-300">
        {limit > 0 ? `Your emergency limit is ${formatRupees(limit)}, so this needs your decision.` : 'No emergency limit is set, so this needs your decision.'}{' '}
        {stopped && cost > 0 && (
          <>
            The line is stopped at <strong>{formatRupees(cost)}/hour</strong>. It pays for itself in about{' '}
            <strong>{Math.max(1, Math.round((a.price / cost) * 60))} min</strong>; waiting {WAIT_BASELINE_HOURS} hours costs about{' '}
            <strong>{formatRupees(cost * WAIT_BASELINE_HOURS)}</strong>.
          </>
        )}
      </div>

      <fieldset className="mt-4 space-y-2">
        <legend className="text-xs font-medium text-slate-300 mb-1">How should this be paid?</legend>
        {PLAN_INFO.map((p) => (
          <label
            key={p.id}
            className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
              plan === p.id ? (p.id === 'reject' ? 'border-red-500/50 bg-red-500/[0.07]' : 'border-cyan-400/50 bg-cyan-400/[0.07]') : 'border-slate-700/60 hover:bg-white/[0.03]'
            }`}
          >
            <input type="radio" name={`plan-${req.id}`} checked={plan === p.id} onChange={() => setPlan(p.id)} className="mt-1" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-slate-100">
                {p.title}
                {p.id === 'pay_now' && ` (${formatRupees(a.price)})`}
                {p.id === 'advance' && ` (${formatRupees((a.price * pct) / 100)})`}
              </span>
              <span className="block text-[11.5px] text-slate-400">{p.hint}</span>
              {p.id === 'advance' && plan === 'advance' && (
                <select aria-label="Advance percentage" value={pct} onChange={(e) => setPct(Number(e.target.value))} className="mt-2 px-2 py-1.5 rounded-lg bg-[#05080f]/85 border border-slate-700/60 text-xs text-slate-100">
                  {[10, 20, 30, 50].map((n) => (
                    <option key={n} value={n}>{n}% advance</option>
                  ))}
                </select>
              )}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="grid sm:grid-cols-2 gap-3 mt-4">
        <div>
          <label htmlFor={`who-${req.id}`} className="block text-[11px] text-slate-400 mb-1">Your name and role</label>
          <input id={`who-${req.id}`} type="text" maxLength={80} value={who} onChange={(e) => setWho(e.target.value)} placeholder="e.g. A. Kulkarni, Plant Head" className={inputCls} />
        </div>
        <div>
          <label htmlFor={`note-${req.id}`} className="block text-[11px] text-slate-400 mb-1">Note (optional)</label>
          <input id={`note-${req.id}`} type="text" maxLength={160} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason or instruction" className={inputCls} />
        </div>
      </div>
      {error && <p role="alert" className="text-xs text-amber-300 mt-2">{error}</p>}
      <button
        type="button"
        onClick={submit}
        className={`mt-4 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer hover:brightness-110 ${
          plan === 'reject' ? 'text-white bg-red-500' : 'text-[#03140c] bg-gradient-to-br from-emerald-300 to-emerald-500'
        }`}
      >
        {plan === 'reject' ? <XCircle className="w-4 h-4" /> : <BadgeCheck className="w-4 h-4" />}
        {plan === 'reject' ? 'Reject purchase' : 'Approve this plan'}
      </button>
    </article>
  );
};
