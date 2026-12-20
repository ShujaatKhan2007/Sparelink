import { BusinessKind, Factory } from '../types';

export interface KindMeta {
  label: string;
  /** Short line shown on the register card */
  blurb: string;
  specialty: string;
  /** Tailwind classes for the pill in the app */
  pill: string;
  /** Colours for the map popup (plain HTML) */
  popup: { color: string; bg: string };
}

export const KIND_META: Record<BusinessKind, KindMeta> = {
  factory: {
    label: 'Factory',
    blurb: 'A plant that needs spare parts or has idle stock',
    specialty: 'General Industrial Components',
    pill: 'text-cyan-300 bg-cyan-400/10 border-cyan-400/35',
    popup: { color: '#0e7490', bg: '#cffafe' },
  },
  dealer: {
    label: 'Dealer',
    blurb: 'A dealer or supplier that sells parts from stock',
    specialty: 'Industrial Spare Parts Supply',
    pill: 'text-violet-300 bg-violet-500/10 border-violet-400/35',
    popup: { color: '#6d28d9', bg: '#ede9fe' },
  },
  repair_shop: {
    label: 'Repair shop',
    blurb: 'A workshop that repairs, rebuilds or holds used parts',
    specialty: 'Repair, Rebuild & Refurbished Parts',
    pill: 'text-amber-200 bg-amber-500/10 border-amber-400/35',
    popup: { color: '#b45309', bg: '#fef3c7' },
  },
};

export const KIND_ORDER: BusinessKind[] = ['factory', 'dealer', 'repair_shop'];

export const kindOf = (f: Pick<Factory, 'kind'>): BusinessKind => f.kind ?? 'factory';
