import React, { useEffect, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { ArrowRight, Copy, Download, Loader2, ShieldCheck, X } from 'lucide-react';
import { ContractPayload, DealContract, Factory, GatePass, PartResponse, PaymentMode, PaymentTerms, SparePartRequest } from '../types';
import { ContractModal } from './ContractModal';
import { FileText } from 'lucide-react';
import { TERMS_LABEL } from '../utils/contract';
import { WAIT_BASELINE_HOURS, formatRupees, urgencyOf } from '../utils/urgency';
import { postJson } from '../utils/api';
import { formatDateTime, gatePassUrl } from '../utils/gatepass';
import { SuccessMark } from './SuccessMark';
import { DealTracker } from './DealTracker';

interface GatePassModalProps {
  isOpen: boolean;
  /** issue = confirm a new deal; view = show the QR of an existing deal */
  mode: 'issue' | 'view';
  request: SparePartRequest | null;
  response: PartResponse | null;
  supplier: Factory | null;
  buyer: Factory | null;
  pass: GatePass | null;
  onClose: () => void;
  onIssued: (pass: GatePass) => void;
  /** Price is above the emergency limit: ask the authority to decide. */
  onRequestApproval: (reqId: string, respId: string) => void;
  onOpenApprovals: () => void;
}

interface SignResponse {
  token: string;
  payload: { id: string; iat: number; exp: number };
}

type Step = 'form' | 'processing' | 'success' | 'qr';

const MIN_PROCESSING_MS = 1300;
const AUTO_QR_MS = 2400;

export const GatePassModal: React.FC<GatePassModalProps> = ({
  isOpen,
  mode,
  request,
  response,
  supplier,
  buyer,
  pass,
  onClose,
  onIssued,
  onRequestApproval,
  onOpenApprovals,
}) => {
  const [step, setStep] = useState<Step>('form');
  const [pickupPerson, setPickupPerson] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<GatePass | null>(null);
  const [copied, setCopied] = useState(false);
  const [price, setPrice] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('upi');
  const [payRef, setPayRef] = useState('');
  const [approvedBy, setApprovedBy] = useState('');
  const [showContract, setShowContract] = useState(false);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep(mode === 'view' ? 'qr' : 'form');
      setPickupPerson('');
      setVehicle('');
      setQuantity(1);
      setError(null);
      setIssued(null);
      setCopied(false);
      setPrice('');
      setPayMode('upi');
      setPayRef('');
      setApprovedBy('');
      setShowContract(false);
    }
  }, [isOpen, mode]);

  // After the tick has played, move on to the QR on its own.
  useEffect(() => {
    if (step !== 'success') return;
    const t = window.setTimeout(() => setStep('qr'), AUTO_QR_MS);
    return () => window.clearTimeout(t);
  }, [step]);

  // Escape closes (but not while the deal is being signed)
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && step !== 'processing') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, step, onClose]);

  if (!isOpen || !supplier || !buyer) return null;

  const shown = mode === 'view' ? pass : issued;
  const part = shown?.partModel || response?.model || '';
  const qty = shown?.quantity ?? quantity;

  // Price and payment wish come from the supplier's offer (the buyer cannot change them).
  const offerPrice = response?.price;
  const priceNum = offerPrice !== undefined ? offerPrice : Math.max(0, Math.round(Number(price) || 0));
  const limit = buyer.emergencyLimit ?? 0;
  const lineStopped = request ? urgencyOf(request) === 'line_stopped' : false;
  const withinLimit = lineStopped && priceNum > 0 && priceNum <= limit;
  const needsApproval = priceNum > 0 && !withinLimit;
  const approval = request?.approval && request.approval.respId === response?.id ? request.approval : null;
  const approvalState: 'none' | 'pending' | 'approved' | 'rejected' = !needsApproval ? 'none' : (approval?.status ?? 'none');
  const askTerms: PaymentTerms = response?.askTerms ?? 'on_collection';
  const askPct = response?.askAdvancePct ?? 20;
  // Final plan: what the authority approved, otherwise what the supplier asked for.
  const planTerms: PaymentTerms = approvalState === 'approved' ? (approval?.terms ?? askTerms) : askTerms;
  const planPct = approvalState === 'approved' ? (approval?.advancePct ?? askPct) : askPct;
  const paidNow = planTerms === 'pay_now' ? priceNum : planTerms === 'advance' ? Math.round((priceNum * planPct) / 100) : 0;
  const needsRef = paidNow > 0 && payMode !== 'cash';
  const approverName = approvalState === 'approved' ? (approval?.decidedBy ?? '') : approvedBy.trim();
  const canConfirm = priceNum === 0 || !needsApproval || approvalState === 'approved';
  const costPerHour = request?.downtimeCostPerHour ?? 0;
  const breakEvenMin = costPerHour > 0 && priceNum > 0 ? Math.max(1, Math.round((priceNum / costPerHour) * 60)) : 0;
  const planText = (t: PaymentTerms, pct: number) =>
    t === 'advance' ? `${pct}% advance now (${formatRupees((priceNum * pct) / 100)}), rest on collection` : TERMS_LABEL[t];

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request || !response) return;
    if (!pickupPerson.trim()) {
      setError('Enter the name of the person who will collect the part.');
      return;
    }
    if (offerPrice === undefined && price.trim() === '') {
      setError('The supplier has not set a price. Enter the agreed price in rupees (0 if there is no charge).');
      return;
    }
    if (!canConfirm) {
      setError('This purchase needs your authority’s approval first.');
      return;
    }
    if (priceNum > 0 && !approverName) {
      setError('Enter your name as the person approving this emergency purchase.');
      return;
    }
    if (needsRef && !payRef.trim()) {
      setError('Enter the payment reference (UPI or bank transaction ID) so the supplier can see the payment.');
      return;
    }
    setError(null);
    setStep('processing');
    const started = Date.now();
    try {
      const data = await postJson<SignResponse>('/api/gatepass/sign', {
        partModel: response.model,
        partName: response.partName,
        quantity,
        supplierName: supplier.name,
        supplierArea: `${supplier.area}, ${supplier.city}`,
        buyerName: buyer.name,
        pickupPerson: pickupPerson.trim(),
        vehicle: vehicle.trim(),
        validHours: 24,
      });
      const newPass: GatePass = {
        id: data.payload.id,
        token: data.token,
        reqId: request.id,
        respId: response.id,
        supplierFactoryId: supplier.id,
        buyerFactoryId: buyer.id,
        partModel: response.model,
        partName: response.partName,
        quantity,
        pickupPerson: pickupPerson.trim(),
        vehicle: vehicle.trim().toUpperCase(),
        issuedAt: data.payload.iat,
        expiresAt: data.payload.exp,
      };
      const signed = await postJson<{ payload: ContractPayload; sig: string }>('/api/contract/sign', {
        passId: newPass.id,
        supplier: supplier.name,
        buyer: buyer.name,
        part: response.model,
        qty: quantity,
        price: priceNum,
        terms: priceNum > 0 ? planTerms : 'on_collection',
        advancePct: planTerms === 'advance' ? planPct : 0,
        paid: priceNum > 0 ? paidNow : 0,
        mode: payMode,
        ref: payRef.trim(),
        approvedBy: priceNum > 0 ? approverName : '',
        basis: priceNum === 0 ? 'not_needed' : needsApproval ? 'manual' : 'emergency_limit',
      });
      newPass.contract = { payload: signed.payload, sig: signed.sig } as DealContract;
      const wait = Math.max(0, MIN_PROCESSING_MS - (Date.now() - started));
      await new Promise((r) => window.setTimeout(r, wait));
      setIssued(newPass);
      onIssued(newPass);
      setStep('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not confirm the deal.');
      setStep('form');
    }
  };

  const downloadPng = () => {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas || !shown) return;
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `${shown.id}-gate-pass.png`;
    link.click();
  };

  const copyLink = async () => {
    if (!shown) return;
    try {
      await navigator.clipboard.writeText(gatePassUrl(shown.token));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy automatically. Download the QR instead.');
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20';

  const handedOver = Boolean(shown?.collectedAt);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#03050a]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gp-title"
    >
      <div className="glass-panel w-full max-w-md rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
        {step !== 'processing' && step !== 'success' && (
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 id="gp-title" className="text-lg font-semibold text-slate-50">
                {step === 'form' ? 'Confirm deal' : 'Your collection QR'}
              </h2>
              <p className="text-xs text-slate-400">
                {supplier.name} · {supplier.area}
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
        )}

        {/* 1. Confirm */}
        {step === 'form' && (
          <form onSubmit={handleConfirm} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#080d18] border border-slate-700/50">
              <p className="text-[11px] text-slate-400 mb-0.5">You are borrowing</p>
              <p className="font-mono text-slate-100 text-[15px]">{response?.model}</p>
              <p className="text-xs text-slate-400">
                {response?.partName} · {response?.dimensions}
              </p>
              <p className="text-xs text-slate-300 mt-2">
                from <span className="font-semibold text-slate-100">{supplier.name}</span>
              </p>
            </div>

            <div>
              <label htmlFor="gp-person" className="block text-xs font-medium text-slate-300 mb-1.5">
                Who will collect it?
              </label>
              <input
                id="gp-person"
                type="text"
                maxLength={80}
                value={pickupPerson}
                onChange={(e) => setPickupPerson(e.target.value)}
                placeholder="e.g. Rahul Deshmukh"
                className={inputCls}
                autoFocus
              />
            </div>

            <div className="grid grid-cols-[1fr_110px] gap-3">
              <div>
                <label htmlFor="gp-vehicle" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Vehicle no. (optional)
                </label>
                <input
                  id="gp-vehicle"
                  type="text"
                  maxLength={30}
                  value={vehicle}
                  onChange={(e) => setVehicle(e.target.value)}
                  placeholder="MH 31 AB 1234"
                  className={`${inputCls} font-mono uppercase`}
                />
              </div>
              <div>
                <label htmlFor="gp-qty" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Quantity
                </label>
                <input
                  id="gp-qty"
                  type="number"
                  min={1}
                  max={99}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.min(99, Math.max(1, Number(e.target.value) || 1)))}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#080d18] border border-slate-700/50 space-y-3">
              <p className="text-xs font-semibold text-slate-200">Price &amp; payment</p>

              {offerPrice !== undefined ? (
                <div className="grid grid-cols-2 gap-3 text-[13px]">
                  <div>
                    <p className="text-[11px] text-slate-400 mb-0.5">Price set by supplier</p>
                    <p className="font-semibold text-slate-50 tabular-nums">{offerPrice > 0 ? formatRupees(offerPrice) : 'No charge'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400 mb-0.5">Supplier wants</p>
                    <p className="font-medium text-slate-100">{planText(askTerms, askPct)}</p>
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="gp-price" className="block text-[11px] text-slate-400 mb-1">The supplier did not set a price. Agreed price (₹)</label>
                  <input id="gp-price" type="number" min={0} max={100000000} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0 if free" className={`${inputCls} tabular-nums`} />
                </div>
              )}

              {priceNum > 0 && (
                <>
                  {/* Which path applies */}
                  {!needsApproval && (
                    <div className="rounded-lg px-3 py-2.5 text-[11.5px] leading-relaxed border bg-emerald-500/10 border-emerald-500/35 text-emerald-100">
                      <strong>Buy directly.</strong> {formatRupees(priceNum)} is within your emergency limit of {formatRupees(limit)} and the line is stopped.
                      Pay now, finance reviews afterwards.
                    </div>
                  )}
                  {needsApproval && approvalState === 'none' && (
                    <div className="rounded-lg px-3 py-2.5 text-[11.5px] leading-relaxed border bg-amber-500/10 border-amber-500/35 text-amber-100">
                      <strong>Needs your authority.</strong>{' '}
                      {limit > 0 && lineStopped
                        ? `${formatRupees(priceNum)} is above your emergency limit of ${formatRupees(limit)}.`
                        : lineStopped
                          ? 'No emergency limit is set.'
                          : 'The emergency limit only applies to LINE STOPPED requests.'}{' '}
                      Send it to them. They can approve full payment now (extra money), an advance only, or payment at the end.
                    </div>
                  )}
                  {approvalState === 'pending' && (
                    <div className="rounded-lg px-3 py-2.5 text-[11.5px] leading-relaxed border bg-cyan-500/10 border-cyan-500/35 text-cyan-100">
                      <strong>Waiting for your authority.</strong> They have been notified. Once they decide, come back here to finish the deal.
                    </div>
                  )}
                  {approvalState === 'rejected' && (
                    <div className="rounded-lg px-3 py-2.5 text-[11.5px] leading-relaxed border bg-red-500/10 border-red-500/35 text-red-100">
                      <strong>Not approved</strong> by {approval?.decidedBy}.{approval?.note ? ` Reason: ${approval.note}` : ''} You can send it again or choose another supplier.
                    </div>
                  )}
                  {approvalState === 'approved' && (
                    <div className="rounded-lg px-3 py-2.5 text-[11.5px] leading-relaxed border bg-emerald-500/10 border-emerald-500/35 text-emerald-100">
                      <strong>Approved by {approval?.decidedBy}.</strong> Plan: {planText(planTerms, planPct)}.
                      {approval?.note ? ` Note: ${approval.note}` : ''}
                      {planTerms !== askTerms && <span className="block mt-1 text-amber-200">The supplier asked for something different. Agree this plan with them before paying.</span>}
                    </div>
                  )}

                  {(!needsApproval || approvalState === 'approved') && (
                    <>
                      {paidNow > 0 && (
                        <div className="grid grid-cols-[120px_1fr] gap-3">
                          <div>
                            <label htmlFor="gp-mode" className="block text-[11px] text-slate-400 mb-1">Paid by</label>
                            <select id="gp-mode" value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentMode)} className={inputCls}>
                              <option value="upi">UPI</option>
                              <option value="bank">Bank transfer</option>
                              <option value="cash">Cash</option>
                            </select>
                          </div>
                          <div>
                            <label htmlFor="gp-ref" className="block text-[11px] text-slate-400 mb-1">
                              Pay {formatRupees(paidNow)} now. Reference {payMode === 'cash' ? '(optional)' : ''}
                            </label>
                            <input id="gp-ref" type="text" maxLength={60} value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="UTR / transaction ID" className={`${inputCls} font-mono`} />
                          </div>
                        </div>
                      )}
                      {!needsApproval && (
                        <div>
                          <label htmlFor="gp-appr" className="block text-[11px] text-slate-400 mb-1">Approved by (your name)</label>
                          <input id="gp-appr" type="text" maxLength={80} value={approvedBy} onChange={(e) => setApprovedBy(e.target.value)} placeholder="e.g. S. Joshi, Store Manager" className={inputCls} />
                        </div>
                      )}
                    </>
                  )}

                  {costPerHour > 0 && (
                    <p className="text-[11.5px] text-slate-300 leading-relaxed">
                      Line stopped at <strong>{formatRupees(costPerHour)}/hour</strong>. This part costs {formatRupees(priceNum)}, so it pays for itself
                      in about <strong>{breakEvenMin < 90 ? `${breakEvenMin} min` : `${(breakEvenMin / 60).toFixed(1)} h`}</strong>. Waiting {WAIT_BASELINE_HOURS} hours for
                      approval would cost about <strong>{formatRupees(costPerHour * WAIT_BASELINE_HOURS)}</strong>.
                    </p>
                  )}
                </>
              )}
            </div>

            <p className="text-[11.5px] text-slate-400 leading-relaxed flex items-start gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                After you confirm, you get a signed deal contract and a signed QR (valid 24 hours). The supplier scans the QR at their
                gate before handing over the part.
              </span>
            </p>

            {error && (
              <p role="alert" className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/35 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            {canConfirm ? (
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-[#03140c] bg-gradient-to-br from-emerald-300 to-emerald-500 hover:brightness-110 cursor-pointer"
              >
                Confirm deal
              </button>
            ) : approvalState === 'pending' ? (
              <button
                type="button"
                onClick={onOpenApprovals}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer"
              >
                Open Approvals tab
              </button>
            ) : (
              <button
                type="button"
                onClick={() => request && response && onRequestApproval(request.id, response.id)}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-[#1a1203] bg-gradient-to-br from-amber-300 to-amber-500 hover:brightness-110 cursor-pointer"
              >
                {approvalState === 'rejected' ? 'Send for approval again' : 'Send to authority for approval'}
              </button>
            )}
          </form>
        )}

        {/* 2. Processing */}
        {step === 'processing' && (
          <div className="py-14 flex flex-col items-center text-center">
            <Loader2 className="w-12 h-12 text-cyan-300 animate-spin" />
            <p className="text-base font-semibold text-slate-100 mt-5">Confirming deal...</p>
            <p className="text-xs text-slate-400 mt-1">Securing your pass with the supplier</p>
          </div>
        )}

        {/* 3. Animated tick */}
        {step === 'success' && shown && (
          <div className="py-8 flex flex-col items-center text-center">
            <SuccessMark />
            <h2 id="gp-title" className="text-xl font-semibold text-slate-50 mt-3 sl-fade-up" style={{ animationDelay: '0.7s' }}>
              Deal confirmed
            </h2>
            <p className="text-sm text-slate-300 mt-1 sl-fade-up" style={{ animationDelay: '0.85s' }}>
              <span className="font-mono">{part}</span> × {qty}
            </p>
            <p className="text-xs text-slate-400 mt-1 sl-fade-up" style={{ animationDelay: '1s' }}>
              {supplier.name} has been notified
            </p>
            <button
              type="button"
              onClick={() => setStep('qr')}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer sl-fade-up"
              style={{ animationDelay: '1.2s' }}
            >
              Show my QR
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 4. QR for the borrowing company */}
        {step === 'qr' && shown && (
          <div>
            <div className="mb-4">
              <DealTracker stage={handedOver ? 4 : 3} compact />
            </div>

            {handedOver ? (
              <div className="flex flex-col items-center py-4">
                <SuccessMark size={92} />
                <p className="text-base font-semibold text-slate-50 mt-2">Part handed over</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {formatDateTime(shown.collectedAt!)} · {shown.id}
                </p>
              </div>
            ) : (
              <>
                <div className="flex justify-center">
                  <div ref={canvasWrapRef} className="p-3 rounded-2xl bg-white">
                    <QRCodeCanvas
                      value={gatePassUrl(shown.token)}
                      size={208}
                      level="M"
                      marginSize={1}
                      bgColor="#ffffff"
                      fgColor="#0b1220"
                    />
                  </div>
                </div>
                <p className="text-center font-mono text-sm font-semibold text-cyan-300 mt-3">{shown.id}</p>
                <p className="text-center text-[12.5px] text-slate-200 mt-1.5 leading-relaxed">
                  Show this QR at <strong>{supplier.name}</strong>, where it is scanned and verified before the part is handed over.
                </p>
              </>
            )}

            <dl className="divide-y divide-slate-800/80 text-[13px] mt-3">
              {[
                ['Part', `${shown.partModel} × ${shown.quantity}`],
                ['Collected by', shown.pickupPerson],
                ...(shown.vehicle ? [['Vehicle', shown.vehicle]] : []),
                ...(handedOver ? [] : [['Valid until', formatDateTime(shown.expiresAt)]]),
              ].map(([k, v]) => (
                <div key={k} className="py-2 flex items-start justify-between gap-4">
                  <dt className="text-slate-400 shrink-0">{k}</dt>
                  <dd className="text-slate-100 text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>

            {error && (
              <p role="alert" className="text-xs text-amber-300 mt-2">
                {error}
              </p>
            )}

            {shown.contract && (
              <button
                type="button"
                onClick={() => setShowContract(true)}
                className="w-full mt-3 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/35 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                View deal contract
              </button>
            )}

            {!handedOver && (
              <div className="grid grid-cols-2 gap-2.5 mt-4">
                <button
                  type="button"
                  onClick={downloadPng}
                  className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Save QR
                </button>
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/35 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  {copied ? 'Copied' : 'Copy link'}
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-full mt-2.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/60 cursor-pointer"
            >
              Done
            </button>
          </div>
        )}
      </div>
      {showContract && shown?.contract && <ContractModal pass={shown} onClose={() => setShowContract(false)} />}
    </div>
  );
};
