import { ContractPayload, PaymentMode, PaymentTerms } from '../types';
import { formatRupees } from './urgency';

export const TERMS_LABEL: Record<PaymentTerms, string> = {
  pay_now: 'Full payment now',
  advance: 'Advance now, balance on collection',
  on_collection: 'Pay on collection',
};
export const MODE_LABEL: Record<PaymentMode, string> = { upi: 'UPI', bank: 'Bank transfer', cash: 'Cash' };
export const BASIS_LABEL: Record<ContractPayload['basis'], string> = {
  emergency_limit: 'Emergency spending limit (finance reviews afterwards)',
  manual: 'Approved by a senior person',
  not_needed: 'No payment involved',
};

export const balanceDue = (p: ContractPayload) => Math.max(0, p.price - p.paid);

/** Plain-language terms both parties agree to. */
export const contractTerms = (p: ContractPayload): string[] => [
  `${p.supplier} (Supplier) agrees to hand over ${p.part} × ${p.qty} to ${p.buyer} (Buyer) against a valid SpareLink gate-pass QR.`,
  p.price > 0
    ? `Agreed price: ${formatRupees(p.price)}. ${p.paid > 0 ? `${formatRupees(p.paid)} is paid now${p.ref ? ` (${MODE_LABEL[p.mode]} ref ${p.ref})` : ''}. ` : ''}${
        balanceDue(p) > 0 ? `Balance ${formatRupees(balanceDue(p))} is payable on collection.` : 'Nothing further is payable.'
      }`
    : 'No payment is involved in this exchange.',
  'The Supplier scans the Buyer’s QR and checks the part before handover. The Buyer checks model and dimensions before use.',
  'If the part is not as described, both parties settle it directly and may record this in their SpareLink ratings.',
  'This record is signed by SpareLink. Any change to its details makes the signature check fail.',
];

const esc = (v: string | number) =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** A printable page (use the browser's "Save as PDF"). */
export function contractHtml(p: ContractPayload, sig: string, handedOverAt?: number): string {
  const when = (t: number) => new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const rows: Array<[string, string]> = [
    ['Contract no.', p.no],
    ['Gate pass', p.passId],
    ['Signed on', when(p.iat)],
    ['Supplier', p.supplier],
    ['Buyer', p.buyer],
    ['Part', `${p.part} × ${p.qty}`],
    ['Agreed price', p.price > 0 ? formatRupees(p.price) : 'No charge'],
    ['Payment terms', TERMS_LABEL[p.terms]],
    ['Paid now', formatRupees(p.paid)],
    ['Balance on collection', formatRupees(balanceDue(p))],
    ['Payment mode', MODE_LABEL[p.mode]],
    ['Payment reference', p.ref || 'None'],
    ['Purchase approved by', p.approvedBy || 'Not needed'],
    ['Approval basis', BASIS_LABEL[p.basis]],
    ['Handover', handedOverAt ? `Confirmed ${when(handedOverAt)}` : 'Pending (supplier scans the QR)'],
  ];
  return `<!doctype html><html><head><meta charset="utf-8"><title>Deal contract ${esc(p.no)}</title>
<style>body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;max-width:720px;margin:32px auto;padding:0 20px}
h1{font-size:22px;margin:0}small{color:#64748b}table{width:100%;border-collapse:collapse;margin:18px 0}
td{padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:14px;vertical-align:top}td:first-child{color:#64748b;width:38%}
ol{font-size:13px;line-height:1.6;padding-left:18px}.sig{font-family:monospace;font-size:11px;word-break:break-all;background:#f1f5f9;padding:10px;border-radius:6px}
.box{display:flex;gap:24px;margin-top:28px}.box div{flex:1;border-top:1px solid #0f172a;padding-top:6px;font-size:12px}</style></head><body>
<h1>SpareLink deal contract</h1><small>Spare-part exchange record between two verified businesses</small>
<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td><strong>${esc(v)}</strong></td></tr>`).join('')}</table>
<h3 style="font-size:14px">Terms</h3><ol>${contractTerms(p).map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
<h3 style="font-size:14px">SpareLink signature</h3><div class="sig">${esc(sig)}</div>
<div class="box"><div>Buyer: ${esc(p.buyer)}</div><div>Supplier: ${esc(p.supplier)}</div></div>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`;
}
