import React, { useState } from 'react';
import { Zap } from 'lucide-react';
import { Factory } from '../types';
import { formatRupees } from '../utils/urgency';

interface Props {
  factory: Factory;
  onSave: (limit: number) => void;
}

/** Lets a business pre-approve emergency spending so a stopped line never waits for paperwork. */
export const EmergencyLimitCard: React.FC<Props> = ({ factory, onSave }) => {
  const [value, setValue] = useState(factory.emergencyLimit ? String(factory.emergencyLimit) : '');
  const [saved, setSaved] = useState(false);
  const current = factory.emergencyLimit ?? 0;
  const dirty = (Number(value) || 0) !== current;

  return (
    <section className="glass-panel rounded-2xl p-6 max-w-2xl mt-6" aria-labelledby="emerg-title">
      <h2 id="emerg-title" className="text-base font-semibold text-slate-50 flex items-center gap-2">
        <Zap className="w-4 h-4 text-amber-300" /> Emergency purchase limit
      </h2>
      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
        Normal purchase approval can take days. Set an amount your store team may spend at once when the line is stopped.
        Inside this limit they can pay the dealer immediately, and finance reviews it afterwards. Above it, a senior
        approver must confirm before the deal.
      </p>
      <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
        <label htmlFor="emerg-limit" className="sr-only">
          Emergency limit in rupees
        </label>
        <div className="relative flex-1">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">₹</span>
          <input
            id="emerg-limit"
            type="number"
            min={0}
            max={10000000}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setSaved(false);
            }}
            placeholder="e.g. 50000"
            className="w-full pl-8 pr-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 tabular-nums"
          />
        </div>
        <button
          type="button"
          disabled={!dirty}
          onClick={() => {
            onSave(Math.max(0, Math.min(10_000_000, Math.round(Number(value) || 0))));
            setSaved(true);
          }}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 disabled:opacity-40 cursor-pointer"
        >
          Save limit
        </button>
      </div>
      <p className="text-[11.5px] text-slate-500 mt-2">
        {saved ? 'Saved. ' : ''}
        {current > 0 ? `Current limit: ${formatRupees(current)} per emergency.` : 'No limit set. Every purchase needs a named senior approver.'}
      </p>
    </section>
  );
};
