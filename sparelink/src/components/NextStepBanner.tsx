import React from 'react';
import { ArrowRight, Bell, CheckCircle2, QrCode, ScanLine, Star } from 'lucide-react';
import { NextStep } from '../utils/deal';

interface NextStepBannerProps {
  steps: NextStep[];
  onAct: (step: NextStep) => void;
}

const ICON = {
  respond: Bell,
  review_offer: CheckCircle2,
  show_qr: QrCode,
  scan: ScanLine,
  rate: Star,
  wait: Bell,
} as const;

/** One clear "what should I do now" card per open transaction for the active factory. */
export const NextStepBanner: React.FC<NextStepBannerProps> = ({ steps, onAct }) => {
  if (steps.length === 0) return null;
  return (
    <section aria-label="Your next step" className="mb-6 space-y-2.5">
      {steps.slice(0, 2).map((s) => {
        const Icon = ICON[s.kind];
        return (
          <div
            key={`${s.kind}-${s.reqId}`}
            className="sl-fade-up flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-cyan-400/[0.12] to-blue-500/[0.05] border border-cyan-400/40"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shrink-0">
                <Icon className="w-4.5 h-4.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-cyan-300/90">
                  Your next step
                </p>
                <p className="text-sm font-semibold text-slate-50 mt-0.5">{s.title}</p>
                <p className="text-[12.5px] text-slate-300 mt-0.5 leading-snug">{s.body}</p>
              </div>
            </div>
            {s.action && (
              <button
                type="button"
                onClick={() => onAct(s)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
              >
                {s.action}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
};
