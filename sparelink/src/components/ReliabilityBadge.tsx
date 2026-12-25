import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { Reputation, TIER_STYLES } from '../utils/reputation';

interface ReliabilityBadgeProps {
  reputation: Reputation;
  /** show "(12 ratings)" next to the badge */
  showCount?: boolean;
}

export const ReliabilityBadge: React.FC<ReliabilityBadgeProps> = ({ reputation, showCount }) => {
  const style = TIER_STYLES[reputation.tier];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${style.text} ${style.bg} ${style.border}`}
        title={
          reputation.score === null
            ? 'No ratings yet'
            : `Reliability ${reputation.score}/100 from ${reputation.count} rating${reputation.count === 1 ? '' : 's'}`
        }
      >
        <ShieldCheck className="w-3 h-3 shrink-0" />
        {reputation.score === null ? 'New supplier' : `${reputation.score} · ${reputation.tier}`}
      </span>
      {showCount && reputation.count > 0 && (
        <span className="text-[11px] text-slate-500 tabular-nums">
          ({reputation.count} rating{reputation.count === 1 ? '' : 's'})
        </span>
      )}
    </span>
  );
};
