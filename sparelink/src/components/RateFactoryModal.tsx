import React, { useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import { Factory, FactoryRating, StockAccuracy } from '../types';

interface RateFactoryModalProps {
  isOpen: boolean;
  supplier: Factory | null;
  partModel: string;
  onClose: () => void;
  onSubmit: (data: Pick<FactoryRating, 'stars' | 'accuracy' | 'onTime' | 'comment'>) => void;
}

const ACCURACY_OPTIONS: Array<{ id: StockAccuracy; label: string; hint: string }> = [
  { id: 'as_described', label: 'As described', hint: 'Matched the photo and specs' },
  { id: 'minor_difference', label: 'Minor difference', hint: 'Small variance, disclosed or fixable' },
  { id: 'not_as_described', label: 'Not as described', hint: 'Wrong part or condition' },
];

export const RateFactoryModal: React.FC<RateFactoryModalProps> = ({
  isOpen,
  supplier,
  partModel,
  onClose,
  onSubmit,
}) => {
  const [stars, setStars] = useState(5);
  const [accuracy, setAccuracy] = useState<StockAccuracy>('as_described');
  const [onTime, setOnTime] = useState(true);
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (isOpen) {
      setStars(5);
      setAccuracy('as_described');
      setOnTime(true);
      setComment('');
    }
  }, [isOpen]);

  if (!isOpen || !supplier) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#03050a]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rate-title"
    >
      <div className="glass-panel w-full max-w-md rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-1">
          <div>
            <h2 id="rate-title" className="text-lg font-semibold text-slate-50">
              Rate this pickup
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {supplier.name} · <span className="font-mono text-slate-300">{partModel}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5">
          <p className="text-xs font-medium text-slate-300 mb-2">Overall experience</p>
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={stars === n}
                aria-label={`${n} star${n === 1 ? '' : 's'}`}
                onClick={() => setStars(n)}
                className="p-1 cursor-pointer"
              >
                <Star
                  className={`w-7 h-7 transition-colors ${
                    n <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <p className="text-xs font-medium text-slate-300 mb-2">Was the part as promised?</p>
          <div className="grid gap-2">
            {ACCURACY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAccuracy(opt.id)}
                className={`text-left px-3.5 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                  accuracy === opt.id
                    ? 'border-cyan-400/60 bg-cyan-400/10'
                    : 'border-slate-700/60 bg-white/[0.03] hover:border-slate-500/70'
                }`}
              >
                <span className="block text-[13px] font-medium text-slate-100">{opt.label}</span>
                <span className="block text-[11px] text-slate-400">{opt.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <p className="text-xs font-medium text-slate-300 mb-2">Was it ready at the promised time?</p>
          <div className="flex gap-2">
            {[
              { v: true, label: 'Yes, on time' },
              { v: false, label: 'No, delayed' },
            ].map((o) => (
              <button
                key={String(o.v)}
                type="button"
                onClick={() => setOnTime(o.v)}
                className={`flex-1 px-3 py-2 rounded-xl border text-[13px] font-medium cursor-pointer transition-colors ${
                  onTime === o.v
                    ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-200'
                    : 'border-slate-700/60 bg-white/[0.03] text-slate-300 hover:border-slate-500/70'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <label htmlFor="rate-comment" className="block text-xs font-medium text-slate-300 mt-5 mb-1.5">
          Comment (optional)
        </label>
        <textarea
          id="rate-comment"
          rows={2}
          maxLength={200}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Anything other plants should know?"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 resize-none"
        />

        <div className="flex justify-end gap-2.5 mt-5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/60 cursor-pointer"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => onSubmit({ stars, accuracy, onTime, comment: comment.trim() })}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer"
          >
            Submit rating
          </button>
        </div>
      </div>
    </div>
  );
};
