import React, { useState } from 'react';
import { BadgeCheck, FileText, Loader2, Printer, ShieldAlert, X } from 'lucide-react';
import { GatePass } from '../types';
import { postJson } from '../utils/api';
import { BASIS_LABEL, MODE_LABEL, TERMS_LABEL, balanceDue, contractHtml, contractTerms } from '../utils/contract';
import { formatRupees } from '../utils/urgency';
import { formatDateTime } from '../utils/gatepass';

interface Props {
  pass: GatePass;
  onClose: () => void;
}

/** The signed agreement between buyer and supplier. Either side can print it and check the signature. */
export const ContractModal: React.FC<Props> = ({ pass, onClose }) => {
  const c = pass.contract;
  const [check, setCheck] = useState<'idle' | 'busy' | 'ok' | 'bad' | 'error'>('idle');
  if (!c) return null;
  const p = c.payload;

  const verify = async () => {
    setCheck('busy');
    try {
      const r = await postJson<{ valid: boolean }>('/api/contract/verify', { payload: p, sig: c.sig });
      setCheck(r.valid ? 'ok' : 'bad');
    } catch {
      setCheck('error');
    }
  };

  const print = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(contractHtml(p, c.sig, pass.collectedAt));
    w.document.close();
  };

  const rows: Array<[string, string]> = [
    ['Supplier', p.supplier],
    ['Buyer', p.buyer],
    ['Part', `${p.part} × ${p.qty}`],
    ['Agreed price', p.price > 0 ? formatRupees(p.price) : 'No charge'],
    ['Payment terms', TERMS_LABEL[p.terms]],
    ['Paid now', `${formatRupees(p.paid)}${p.ref ? ` · ${MODE_LABEL[p.mode]} ${p.ref}` : ''}`],
    ['Balance on collection', formatRupees(balanceDue(p))],
    ['Approved by', p.approvedBy || 'Not needed'],
    ['Approval basis', BASIS_LABEL[p.basis]],
    ['Handover', pass.collectedAt ? `Confirmed ${formatDateTime(pass.collectedAt)}` : 'Pending, the supplier scans the QR'],
  ];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-5 bg-[#03050a]/80 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="contract-title">
      <div className="glass-panel w-full max-w-lg rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 id="contract-title" className="text-lg font-semibold text-slate-50 flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyan-300" /> Deal contract
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              {p.no} · {formatDateTime(p.iat)}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <dl className="divide-y divide-slate-800/80 text-[13px]">
          {rows.map(([k, v]) => (
            <div key={k} className="py-2 flex items-start justify-between gap-4">
              <dt className="text-slate-400 shrink-0">{k}</dt>
              <dd className="text-slate-100 text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>

        <ol className="mt-4 list-decimal pl-5 space-y-1.5 text-[12px] text-slate-300 leading-relaxed">
          {contractTerms(p).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>

        <div className="mt-4 p-3 rounded-xl bg-[#080d18] border border-slate-700/50">
          <p className="text-[11px] text-slate-400">SpareLink signature</p>
          <p className="font-mono text-[10.5px] text-slate-300 break-all mt-0.5">{c.sig}</p>
          {check === 'ok' && (
            <p className="text-xs text-emerald-300 mt-2 flex items-center gap-1.5">
              <BadgeCheck className="w-4 h-4" /> Genuine. These details have not been changed.
            </p>
          )}
          {check === 'bad' && (
            <p className="text-xs text-red-300 mt-2 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" /> Signature check failed. The details were altered.
            </p>
          )}
          {check === 'error' && <p className="text-xs text-amber-300 mt-2">Could not reach the server to check.</p>}
        </div>

        <div className="grid grid-cols-2 gap-2.5 mt-4">
          <button type="button" onClick={() => void verify()} disabled={check === 'busy'} className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/35 cursor-pointer disabled:opacity-60">
            {check === 'busy' ? <Loader2 className="w-4 h-4 animate-spin" /> : <BadgeCheck className="w-4 h-4" />}
            Verify signature
          </button>
          <button type="button" onClick={print} className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer">
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </button>
        </div>
      </div>
    </div>
  );
};
