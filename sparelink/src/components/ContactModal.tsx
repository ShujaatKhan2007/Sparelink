import React, { useState, useEffect } from 'react';
import { Lock, X, ShieldCheck, PhoneCall } from 'lucide-react';
import { Factory, PartResponse, SparePartRequest } from '../types';

interface ContactModalProps {
  isOpen: boolean;
  request: SparePartRequest | null;
  response: PartResponse | null;
  targetFactory: Factory | null;
  onClose: () => void;
  onConfirm: (reqId: string, respId: string, note: string) => void;
  onCallAgent: (reqId: string, respId: string) => void;
}

export const ContactModal: React.FC<ContactModalProps> = ({
  isOpen,
  request,
  response,
  targetFactory,
  onClose,
  onConfirm,
  onCallAgent,
}) => {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (isOpen) {
      setNote(response?.contactNote || '');
    }
  }, [isOpen, response?.contactNote]);

  if (!isOpen || !request || !response || !targetFactory) return null;

  const alreadyNotified = response.contactStatus === 'SpareLink Team Notified';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#03050a]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-medium text-cyan-400 mb-1">Privacy Protected</p>
            <h2 id="contact-modal-title" className="text-xl font-semibold text-slate-50">
              Contact SpareLink Team
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent hover:border-slate-700/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-cyan-400/[0.07] border border-cyan-400/25 mb-5">
          <div className="flex items-center gap-2 text-cyan-300 font-semibold text-sm mb-1.5">
            <Lock className="w-4 h-4 shrink-0" />
            <span>Private Factory-to-Factory Mediation</span>
          </div>
          <p className="text-[13px] text-slate-300 leading-relaxed">
            Phone numbers and personal contact details are never exposed. The SpareLink operations
            team will privately contact{' '}
            <strong className="text-white font-semibold">{targetFactory.name}</strong> (
            {targetFactory.area}) on your behalf.
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-[13px] mb-5 pb-5 border-b border-slate-700/45">
          <div>
            <dt className="text-slate-400 text-xs mb-0.5">Requested Part</dt>
            <dd className="font-mono text-slate-100 tabular-nums">{request.model}</dd>
          </div>
          <div>
            <dt className="text-slate-400 text-xs mb-0.5">Offered Variant</dt>
            <dd className="font-mono text-slate-100 tabular-nums">{response.model}</dd>
          </div>
          <div>
            <dt className="text-slate-400 text-xs mb-0.5">Responding Factory</dt>
            <dd className="text-slate-100 font-medium">{targetFactory.name}</dd>
          </div>
          <div>
            <dt className="text-slate-400 text-xs mb-0.5">Mediation Status</dt>
            <dd
              className={`font-medium inline-flex items-center gap-1.5 ${
                alreadyNotified ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {alreadyNotified && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
              <span>{response.contactStatus}</span>
            </dd>
          </div>
        </dl>

        <div className="mb-6">
          <label htmlFor="mediation-note" className="block text-xs font-medium text-slate-300 mb-1.5">
            Technical or urgency note for SpareLink team (optional)
          </label>
          <textarea
            id="mediation-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Confirm seal clearance and pickup window before 5 PM."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 resize-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onCallAgent(request.id, response.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/35 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <PhoneCall className="w-3.5 h-3.5 shrink-0" />
            <span>Call via AI Agent</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onConfirm(request.id, response.id, note.trim())}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_22px_rgba(34,211,238,0.28)]"
            >
              {alreadyNotified ? 'Update Team Request' : 'Request Team Contact'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
