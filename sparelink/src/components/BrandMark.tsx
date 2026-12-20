import React from 'react';

interface BrandMarkProps {
  onClick?: () => void;
  compact?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ onClick, compact = false }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 rounded-lg"
    >
      <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400/20 to-violet-500/25 border border-cyan-400/45 flex items-center justify-center font-display font-bold text-xs tracking-tight text-cyan-300 shrink-0">
        SL
      </span>
      {!compact && (
        <span className="font-display font-semibold text-[16px] tracking-tight text-slate-50 whitespace-nowrap shrink-0">
          SpareLink AI
        </span>
      )}
    </button>
  );
};
