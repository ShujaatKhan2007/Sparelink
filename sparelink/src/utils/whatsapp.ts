import { Factory, SparePartRequest } from '../types';
import { urgencyOf } from './urgency';

/** Opens WhatsApp with the text ready to send. No API key: the person picks the contact and taps send. */
export const whatsappLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** Message a buyer can forward to dealers or repair shops they know. Never includes the downtime cost. */
export function requestShareText(req: SparePartRequest, buyer: Factory): string {
  const u = urgencyOf(req);
  const prefix = u === 'line_stopped' ? 'LINE STOPPED. ' : u === 'today' ? 'URGENT, needed today. ' : '';
  const dims = req.dimensions ? ` (${req.dimensions})` : '';
  const where = typeof window !== 'undefined' ? window.location.origin : '';
  return `${prefix}Need ${req.partName} ${req.model}${dims} near ${buyer.area}, Nagpur. If you have it or can help, please reply. Posted on SpareLink AI${where ? `: ${where}` : '.'}`;
}
