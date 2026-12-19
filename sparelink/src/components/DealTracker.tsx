import React from 'react';
import { Check } from 'lucide-react';
import { DEAL_STEPS, DealStage } from '../utils/deal';

interface DealTrackerProps {
  stage: DealStage;
  /** Smaller version for list rows */
  compact?: boolean;
}

/** Four-step progress line: Request sent → Offer received → Deal confirmed → Part handed over. */
export const DealTracker: React.FC<DealTrackerProps> = ({ stage, compact = false }) => {
  return (
    <ol
      aria-label="Transaction progress"
      className="flex items-start w-full"
    >
      {DEAL_STEPS.map((step, i) => {
        const done = stage > i;
        const active = stage === i;
        const last = i === DEAL_STEPS.length - 1;
        return (
          <li
            key={step.id}
            aria-current={active ? 'step' : undefined}
            className="relative flex-1 flex flex-col items-center text-center"
          >
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute top-[13px] left-1/2 w-full h-[2px] ${
                  stage > i ? 'bg-emerald-400/80' : 'bg-slate-700/70'
                }`}
              />
            )}
            <span
              className={`relative z-10 flex items-center justify-center rounded-full border-2 transition-colors ${
                compact ? 'w-6 h-6' : 'w-7 h-7'
              } ${
                done
                  ? 'bg-emerald-400 border-emerald-400 text-[#03140c]'
                  : active
                    ? 'bg-[#0b1220] border-cyan-300 text-cyan-300 sl-step-active'
                    : 'bg-[#0b1220] border-slate-700 text-slate-500'
              }`}
            >
              {done ? (
                <Check className="w-3.5 h-3.5" strokeWidth={3} />
              ) : (
                <span className="text-[11px] font-semibold tabular-nums">{i + 1}</span>
              )}
            </span>
            <span
              className={`mt-1.5 leading-tight px-1 ${compact ? 'text-[10.5px]' : 'text-[11.5px]'} ${
                done ? 'text-emerald-300' : active ? 'text-cyan-200 font-semibold' : 'text-slate-500'
              }`}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
};
