import React from 'react';
import { ShieldCheck, Clock, CheckCircle2 } from 'lucide-react';
import { Factory } from '../types';

interface VerificationTabProps {
  currentFactory: Factory;
  onApproveVerification: () => void;
}

export const VerificationTab: React.FC<VerificationTabProps> = ({
  currentFactory,
  onApproveVerification,
}) => {
  const checks = [
    {
      label: 'Factory Registration / GST Identifier',
      detail: currentFactory.regId,
      done: currentFactory.verified,
    },
    {
      label: 'Industrial Area Location Confirmed',
      detail: `${currentFactory.area}, ${currentFactory.city}`,
      done: true,
    },
    {
      label: 'Private Operations Desk Routing',
      detail: 'SpareLink mediation enabled (phone numbers hidden)',
      done: currentFactory.verified,
    },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">Factory Verification</h1>
        <p className="text-[13px] text-slate-400 mt-1">
          Only verified factories can broadcast spare-part requests or confirm availability.
        </p>
      </div>

      <section className="glass-panel rounded-2xl p-6 max-w-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-800/80">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">{currentFactory.name}</h2>
            <p className="text-xs text-slate-400 mt-1 tabular-nums">
              {currentFactory.area}, {currentFactory.city} · Reg ID:{' '}
              <span className="font-mono text-slate-200">{currentFactory.regId}</span>
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              currentFactory.verified ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {currentFactory.verified ? (
              <ShieldCheck className="w-4 h-4 shrink-0" />
            ) : (
              <Clock className="w-4 h-4 shrink-0" />
            )}
            <span>{currentFactory.verified ? 'Verified Factory' : 'Verification Pending'}</span>
          </span>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed mb-6">
          {currentFactory.verified
            ? 'Your factory credentials have been verified. You can broadcast spare-part requests and respond to incoming notifications across the network.'
            : 'Your factory registration is currently under review. You cannot broadcast or respond to spare-part requests until verification is completed.'}
        </p>

        <ul className="divide-y divide-slate-800/80 mb-6">
          {checks.map((item) => (
            <li key={item.label} className="py-3 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-100">{item.label}</p>
                <p className="text-xs text-slate-400 font-mono mt-0.5 tabular-nums">
                  {item.detail}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                  item.done ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {item.done ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Verified</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Pending</span>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>

        {!currentFactory.verified && (
          <button
            type="button"
            onClick={onApproveVerification}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#03140c] bg-emerald-400 hover:bg-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            Simulate Verification Approval
          </button>
        )}
      </section>
    </div>
  );
};
