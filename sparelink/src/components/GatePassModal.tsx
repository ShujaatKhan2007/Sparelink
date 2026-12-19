import React, { useEffect, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Copy, Download, Loader2, QrCode, ShieldCheck, X } from 'lucide-react';
import { Factory, GatePass, PartResponse, SparePartRequest } from '../types';
import { postJson } from '../utils/api';
import { formatDateTime, gatePassUrl } from '../utils/gatepass';

interface GatePassModalProps {
  isOpen: boolean;
  /** issue = show the form first; view = show an existing pass */
  mode: 'issue' | 'view';
  request: SparePartRequest | null;
  response: PartResponse | null;
  supplier: Factory | null;
  buyer: Factory | null;
  pass: GatePass | null;
  onClose: () => void;
  onIssued: (pass: GatePass) => void;
}

interface SignResponse {
  token: string;
  payload: { id: string; iat: number; exp: number };
}

const VALIDITY_OPTIONS = [
  { hours: 4, label: '4 hours' },
  { hours: 12, label: '12 hours' },
  { hours: 24, label: '24 hours' },
  { hours: 48, label: '48 hours' },
];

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
}) => {
  const [pickupPerson, setPickupPerson] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [validHours, setValidHours] = useState(24);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<GatePass | null>(null);
  const [copied, setCopied] = useState(false);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPickupPerson('');
      setVehicle('');
      setQuantity(1);
      setValidHours(24);
      setError(null);
      setIssued(null);
      setCopied(false);
    }
  }, [isOpen]);

  if (!isOpen || !supplier || !buyer) return null;

  const shown = mode === 'view' ? pass : issued;

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request || !response) return;
    if (!pickupPerson.trim()) {
      setError('Enter the name of the person collecting the part.');
      return;
    }
    setBusy(true);
    setError(null);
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
        validHours,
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
      setIssued(newPass);
      onIssued(newPass);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not issue gate pass.');
    } finally {
      setBusy(false);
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#03050a]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gp-title"
    >
      <div className="glass-panel w-full max-w-md rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-cyan-400/10 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
              <QrCode className="w-4.5 h-4.5" />
            </span>
            <div>
              <h2 id="gp-title" className="text-lg font-semibold text-slate-50">
                {shown ? 'Gate Pass' : 'Issue Gate Pass'}
              </h2>
              <p className="text-xs text-slate-400">
                {supplier.name} · {supplier.area}
              </p>
            </div>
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

        {!shown ? (
          <form onSubmit={handleIssue} className="space-y-4">
            <div className="p-3 rounded-xl bg-[#080d18] border border-slate-700/50 text-[13px]">
              <p className="text-slate-400 text-xs mb-0.5">Part to collect</p>
              <p className="font-mono text-slate-100">{response?.model}</p>
              <p className="text-xs text-slate-400">{response?.partName}</p>
            </div>

            <div>
              <label htmlFor="gp-person" className="block text-xs font-medium text-slate-300 mb-1.5">
                Person collecting the part
              </label>
              <input
                id="gp-person"
                type="text"
                maxLength={80}
                value={pickupPerson}
                onChange={(e) => setPickupPerson(e.target.value)}
                placeholder="e.g. Rahul Deshmukh"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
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

            <div>
              <label htmlFor="gp-valid" className="block text-xs font-medium text-slate-300 mb-1.5">
                Valid for
              </label>
              <select
                id="gp-valid"
                value={validHours}
                onChange={(e) => setValidHours(Number(e.target.value))}
                className={inputCls}
              >
                {VALIDITY_OPTIONS.map((o) => (
                  <option key={o.hours} value={o.hours}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed flex items-start gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                The pass is cryptographically signed. No phone numbers are stored in the QR code.
              </span>
            </p>

            {error && (
              <p role="alert" className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/35 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 disabled:opacity-60 cursor-pointer"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {busy ? 'Signing pass...' : 'Generate QR Gate Pass'}
            </button>
          </form>
        ) : (
          <div>
            <div className="flex justify-center">
              <div ref={canvasWrapRef} className="p-3 rounded-2xl bg-white">
                <QRCodeCanvas
                  value={gatePassUrl(shown.token)}
                  size={216}
                  level="M"
                  marginSize={1}
                  bgColor="#ffffff"
                  fgColor="#0b1220"
                />
              </div>
            </div>
            <p className="text-center font-mono text-sm font-semibold text-cyan-300 mt-3">{shown.id}</p>

            <dl className="divide-y divide-slate-800/80 text-[13px] mt-3">
              {[
                ['Part', `${shown.partModel} × ${shown.quantity}`],
                ['Collect at', `${supplier.name}, ${supplier.area}`],
                ['Collected by', shown.pickupPerson],
                ...(shown.vehicle ? [['Vehicle', shown.vehicle]] : []),
                ['Valid until', formatDateTime(shown.expiresAt)],
              ].map(([k, v]) => (
                <div key={k} className="py-2 flex items-start justify-between gap-4">
                  <dt className="text-slate-400 shrink-0">{k}</dt>
                  <dd className="text-slate-100 text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>

            <p className="text-[11px] text-slate-400 mt-3 leading-relaxed">
              Show this QR at the supplier gate. The security desk scans it with any phone camera to
              confirm the pass is genuine and not expired.
            </p>

            {error && (
              <p role="alert" className="text-xs text-amber-300 mt-2">
                {error}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <button
                type="button"
                onClick={downloadPng}
                className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download QR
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
          </div>
        )}
      </div>
    </div>
  );
};
