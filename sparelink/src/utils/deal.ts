import { Factory, GatePass, PartResponse, SparePartRequest } from '../types';

/** The four visible steps of a spare-part transaction. */
export const DEAL_STEPS = [
  { id: 'requested', label: 'Request sent' },
  { id: 'offered', label: 'Offer received' },
  { id: 'confirmed', label: 'Deal confirmed' },
  { id: 'handed_over', label: 'Part handed over' },
] as const;

/** Number of finished steps: 1 = request sent, 2 = offer received, 3 = deal confirmed, 4 = handed over. */
export type DealStage = 0 | 1 | 2 | 3 | 4;

export interface DealView {
  /** The response the deal is about (the confirmed one if there is one). */
  response: PartResponse | null;
  pass: GatePass | null;
  stage: DealStage;
}

export function dealFor(req: SparePartRequest, passes: GatePass[]): DealView {
  const pass = passes.find((g) => g.reqId === req.id) || null;
  const response =
    (pass && req.responses.find((r) => r.id === pass.respId)) || req.responses[0] || null;
  let stage: DealStage = 1;
  if (response) stage = 2;
  if (pass) stage = 3;
  if (pass?.collectedAt) stage = 4;
  return { response, pass, stage };
}

export type NextStepKind = 'respond' | 'review_offer' | 'show_qr' | 'scan' | 'rate' | 'wait';

export interface NextStep {
  kind: NextStepKind;
  reqId: string;
  respId?: string;
  passId?: string;
  title: string;
  body: string;
  action?: string;
}

/**
 * What the current factory should do next, one item per transaction.
 * This drives the "Your next step" banner so the flow is never ambiguous.
 */
export function nextSteps(
  me: Factory,
  factories: Factory[],
  requests: SparePartRequest[],
  passes: GatePass[],
): NextStep[] {
  const name = (id: string) => factories.find((f) => f.id === id)?.name || 'a factory';
  const area = (id: string) => factories.find((f) => f.id === id)?.area || '';
  const out: NextStep[] = [];

  for (const req of requests) {
    const mine = req.requesterId === me.id;
    const myResp = req.responses.find((r) => r.factoryId === me.id) || null;
    const pass = passes.find((g) => g.reqId === req.id) || null;

    if (mine) {
      if (pass?.collectedAt) {
        if (!pass.rated) {
          out.push({
            kind: 'rate',
            reqId: req.id,
            passId: pass.id,
            title: `${pass.partModel} received`,
            body: `${name(pass.supplierFactoryId)} handed over the part. Rate the supplier.`,
            action: 'Rate supplier',
          });
        }
      } else if (pass) {
        out.push({
          kind: 'show_qr',
          reqId: req.id,
          passId: pass.id,
          title: 'Deal confirmed. Collect your part',
          body: `Show your QR at ${name(pass.supplierFactoryId)}. They scan it before handing over ${pass.partModel}.`,
          action: 'Show QR',
        });
      } else if (req.responses.length > 0) {
        const r = req.responses[0];
        out.push({
          kind: 'review_offer',
          reqId: req.id,
          respId: r.id,
          title: `Offer received for ${req.model}`,
          body:
            req.approval?.status === 'pending'
              ? `${name(r.factoryId)} wants ${r.price ? `₹${Math.round(r.price).toLocaleString('en-IN')}` : 'payment'}. Waiting for your authority to approve (Purchase Approvals tab).`
              : req.approval?.status === 'approved'
                ? 'Your authority approved the purchase. Complete the deal to get your QR.'
                : `${name(r.factoryId)} (${area(r.factoryId)}) has ${r.model}${r.price !== undefined ? ` for ${r.price > 0 ? `₹${Math.round(r.price).toLocaleString('en-IN')}` : 'no charge'}` : ''}. Compare it and confirm the deal.`,
          action: req.approval?.status === 'approved' ? 'Complete deal' : 'Review offer',
        });
      }
    } else if (pass && pass.supplierFactoryId === me.id && !pass.collectedAt) {
      out.push({
        kind: 'scan',
        reqId: req.id,
        passId: pass.id,
        title: `${name(pass.buyerFactoryId)} is coming to collect`,
        body: `Scan their QR before giving ${pass.partModel} × ${pass.quantity}.`,
        action: 'Scan & verify',
      });
    } else if (!myResp && me.verified && !pass) {
      out.push({
        kind: 'respond',
        reqId: req.id,
        title: `New request: ${req.model}`,
        body: `${area(req.requesterId)} needs ${req.partName} (${req.dimensions}). Upload your part to respond.`,
        action: 'Respond',
      });
    }
  }
  return out;
}
