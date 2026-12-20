import React from 'react';
import markUrl from '../assets/brand/sparelink-mark.png';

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
      <img
        src={markUrl}
        alt="SpareLink AI logo"
        className="h-9 w-auto shrink-0 select-none"
        draggable={false}
      />
      {!compact && (
        <span className="font-display font-semibold text-[16px] tracking-tight text-slate-50 whitespace-nowrap shrink-0">
          SpareLink AI
        </span>
      )}
    </button>
  );
};
