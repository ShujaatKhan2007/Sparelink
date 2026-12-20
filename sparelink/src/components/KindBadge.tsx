import React from 'react';
import { Factory } from '../types';
import { KIND_META, kindOf } from '../utils/business';

/** Small pill showing whether a business is a Factory, Dealer or Repair shop. */
export const KindBadge: React.FC<{ factory: Pick<Factory, 'kind'>; className?: string }> = ({
  factory,
  className = '',
}) => {
  const meta = KIND_META[kindOf(factory)];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ${meta.pill} ${className}`}
    >
      {meta.label}
    </span>
  );
};
