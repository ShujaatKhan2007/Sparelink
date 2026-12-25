import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, Loader2, QrCode, X } from 'lucide-react';
import { Factory, GatePass } from '../types';
import { postJson } from '../utils/api';
import { formatDateTime, gatePassUrl } from '../utils/gatepass';
import { SuccessMark } from './SuccessMark';
import { DealTracker } from './DealTracker';
import { BASIS_LABEL, balanceDue } from '../utils/contract';
import { formatRupees } from '../utils/urgency';

interface ScanVerifyModalProps {
  isOpen: boolean;
  currentFactory: Factory;
  factories: Factory[];
  gatePasses: GatePass[];
  /** Records the handover (supplier released the part). */
  onHandover: (passId: string) => void;
  onClose: () => void;
}

interface VerifyPayload {
  id: string;
  m: string;
  pn: string;
  q: number;
  sf: string;
  sa: string;
  bf: string;
  pp: string;
  vh: string;
  iat: number;
  exp: number;
}

interface VerifyResponse {
  valid: boolean;
  reason?: 'invalid' | 'expired';
  message?: string;
  payload?: VerifyPayload;
}

type View =
  | { kind: 'scan' }
  | { kind: 'checking' }
  | { kind: 'error'; message: string }
  | { kind: 'verified'; payload: VerifyPayload; passId: string | null }
  | { kind: 'done'; payload: VerifyPayload };

export const ScanVerifyModal: React.FC<ScanVerifyModalProps> = ({
  isOpen,
  currentFactory,
  factories,
  gatePasses,
  onHandover,
  onClose,
}) => {
  const [view, setView] = useState<View>({ kind: 'scan' });
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busyRef = useRef(false);

  const pending = gatePasses.filter(
    (g) => g.supplierFactoryId === currentFactory.id && !g.collectedAt && g.expiresAt > Date.now(),
  );

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  const verifyToken = useCallback(
    async (raw: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      stopCamera();
      setView({ kind: 'checking' });
      const started = Date.now();
      try {
        const res = await postJson<VerifyResponse>('/api/gatepass/verify', { token: raw.trim() });
        await new Promise((r) => window.setTimeout(r, Math.max(0, 900 - (Date.now() - started))));
        const p = res.payload;
        if (!res.valid || !p) {
          setView({
            kind: 'error',
            message:
              res.reason === 'expired'
                ? 'This pass has expired. Ask the buyer to confirm the deal again.'
                : res.message || 'This pass is not genuine. Do not release the part.',
          });
          return;
        }
        if (p.sf !== currentFactory.name) {
          setView({
            kind: 'error',
            message: `This pass is for ${p.sf}, not ${currentFactory.name}. Do not release the part.`,
          });
          return;
        }
        const local = gatePasses.find((g) => g.id === p.id) || null;
        if (local?.collectedAt) {
          setView({
            kind: 'error',
            message: `This pass was already used on ${formatDateTime(local.collectedAt)}. The part was handed over.`,
          });
          return;
        }
        setView({ kind: 'verified', payload: p, passId: local ? local.id : null });
      } catch (err) {
        setView({ kind: 'error', message: err instanceof Error ? err.message : 'Could not verify the pass.' });
      } finally {
        busyRef.current = false;
      }
    },
    [currentFactory.name, gatePasses, stopCamera],
  );

  // Reset every time the modal opens; always release the camera on close.
  useEffect(() => {
    if (isOpen) {
      setView({ kind: 'scan' });
      setCameraError(null);
      setManual('');
      busyRef.current = false;
    } else {
      stopCamera();
    }
    return stopCamera;
  }, [isOpen, stopCamera]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera is not available in this browser. Use the demo scan instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
    } catch {
      setCameraError('Camera permission was blocked. Allow the camera, or use the demo scan.');
    }
  };

  // Attach the stream and decode QR codes frame by frame.
  useEffect(() => {
    if (!cameraOn || !videoRef.current || !streamRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    void video.play().catch(() => undefined);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const timer = window.setInterval(() => {
      if (!ctx || video.readyState < 2 || !video.videoWidth) return;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
      if (code?.data) void verifyToken(code.data);
    }, 220);
    return () => window.clearInterval(timer);
  }, [cameraOn, verifyToken]);

  if (!isOpen) return null;

  const demoScan = () => {
    const pass = pending[0];
    if (pass) void verifyToken(gatePassUrl(pass.token));
  };

  const buyerName = (id: string) => factories.find((f) => f.id === id)?.name || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#03050a]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-title"
    >
      <div className="glass-panel w-full max-w-md rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 id="scan-title" className="text-lg font-semibold text-slate-50">
              {view.kind === 'done' ? 'Handover complete' : 'Scan & verify pickup'}
            </h2>
            <p className="text-xs text-slate-400">{currentFactory.name}</p>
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

        {/* Scan */}
        {view.kind === 'scan' && (
          <div>
            <div className="relative h-[230px] rounded-2xl overflow-hidden bg-[#05080f] border border-slate-700/60 flex items-center justify-center">
              {cameraOn ? (
                <video ref={videoRef} muted playsInline className="absolute inset-0 w-full h-full object-cover" />
              ) : (
                <div className="text-center px-6">
                  <QrCode className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                  <p className="text-xs text-slate-400">Ask the collector to show their QR, then point the camera at it.</p>
                </div>
              )}
              {/* viewfinder corners */}
              {[
                'top-4 left-4 border-t-4 border-l-4 rounded-tl-xl',
                'top-4 right-4 border-t-4 border-r-4 rounded-tr-xl',
                'bottom-4 left-4 border-b-4 border-l-4 rounded-bl-xl',
                'bottom-4 right-4 border-b-4 border-r-4 rounded-br-xl',
              ].map((c) => (
                <span key={c} aria-hidden="true" className={`absolute w-9 h-9 border-cyan-300 ${c}`} />
              ))}
              {cameraOn && (
                <div
                  aria-hidden="true"
                  className="absolute left-6 right-6 top-6 h-[2px] bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_12px_#22d3ee] animate-laser-scan"
                />
              )}
            </div>

            {cameraError && (
              <p role="alert" className="text-xs text-amber-300 mt-2.5">
                {cameraError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <button
                type="button"
                onClick={() => (cameraOn ? stopCamera() : void startCamera())}
                className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                {cameraOn ? 'Stop camera' : 'Scan with camera'}
              </button>
              <button
                type="button"
                onClick={demoScan}
                disabled={pending.length === 0}
                className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/35 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                Demo scan
              </button>
            </div>

            <p className="text-[11.5px] text-slate-400 mt-2.5 leading-relaxed">
              {pending.length > 0
                ? `Demo scan picks up the QR of ${buyerName(pending[0].buyerFactoryId)} (${pending[0].partModel}), so you can try this on one screen.`
                : 'No pickups are waiting at this factory. Switch to the supplier factory that confirmed a deal.'}
            </p>

            <details className="mt-3 text-xs text-slate-400">
              <summary className="cursor-pointer hover:text-slate-200 select-none">Enter code manually</summary>
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (manual.trim()) void verifyToken(manual);
                }}
              >
                <input
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                  placeholder="Paste pass link or code"
                  aria-label="Gate pass link or code"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#05080f]/85 border border-slate-700/60 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={!manual.trim()}
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 cursor-pointer"
                >
                  Verify
                </button>
              </form>
            </details>
          </div>
        )}

        {/* Checking */}
        {view.kind === 'checking' && (
          <div className="py-14 flex flex-col items-center text-center">
            <Loader2 className="w-12 h-12 text-cyan-300 animate-spin" />
            <p className="text-base font-semibold text-slate-100 mt-5">Verifying QR...</p>
            <p className="text-xs text-slate-400 mt-1">Checking the signature and expiry</p>
          </div>
        )}

        {/* Error */}
        {view.kind === 'error' && (
          <div className="py-4 flex flex-col items-center text-center">
            <SuccessMark tone="error" size={96} />
            <p className="text-lg font-semibold text-slate-50 mt-2">Do not release the part</p>
            <p className="text-sm text-slate-300 mt-1.5 max-w-xs leading-relaxed">{view.message}</p>
            <button
              type="button"
              onClick={() => setView({ kind: 'scan' })}
              className="mt-5 px-5 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-cyan-400 hover:bg-cyan-300 cursor-pointer"
            >
              Scan again
            </button>
          </div>
        )}

        {/* Verified */}
        {view.kind === 'verified' && (
          <div>
            <div className="flex flex-col items-center text-center">
              <SuccessMark size={92} />
              <p className="text-lg font-semibold text-emerald-300 mt-1">QR verified</p>
              <p className="text-xs text-slate-400 mt-0.5">Signature is genuine and the pass has not expired</p>
            </div>

            <dl className="divide-y divide-slate-800/80 text-[13px] mt-4">
              {[
                ['Pass', view.payload.id],
                ['Part', `${view.payload.m} × ${view.payload.q}`],
                ['Collector', view.payload.pp],
                ...(view.payload.vh ? [['Vehicle', view.payload.vh]] : []),
                ['Borrowing company', view.payload.bf],
              ].map(([k, v]) => (
                <div key={k} className="py-2 flex items-start justify-between gap-4">
                  <dt className="text-slate-400 shrink-0">{k}</dt>
                  <dd className="text-slate-100 text-right font-medium break-words min-w-0">{v}</dd>
                </div>
              ))}
            </dl>

            {(() => {
              const c = gatePasses.find((g) => g.id === view.passId)?.contract?.payload;
              if (!c) return null;
              return (
                <div className="mt-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-[12px] text-emerald-100 leading-relaxed">
                  <p className="font-semibold">
                    {c.price === 0 ? 'No payment involved' : c.paid >= c.price ? `Paid in full ${formatRupees(c.paid)}` : c.paid > 0 ? `${formatRupees(c.paid)} paid, collect ${formatRupees(balanceDue(c))} on handover` : `Collect ${formatRupees(c.price)} on handover`}
                  </p>
                  {c.ref && <p className="font-mono text-[11px] mt-0.5">Ref {c.ref}</p>}
                  <p className="text-[11px] text-emerald-200/80 mt-0.5">
                    Purchase approved by {c.approvedBy || 'n/a'} · {BASIS_LABEL[c.basis]} · Contract {c.no}
                  </p>
                </div>
              );
            })()}

            <p className="text-[11.5px] text-amber-200/90 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 mt-3 leading-relaxed">
              Check that the person and vehicle at your gate match the details above, then hand over the part.
            </p>

            {view.passId ? (
              <button
                type="button"
                onClick={() => {
                  onHandover(view.passId!);
                  setView({ kind: 'done', payload: view.payload });
                }}
                className="w-full mt-4 py-3 rounded-xl text-sm font-semibold text-[#03140c] bg-gradient-to-br from-emerald-300 to-emerald-500 hover:brightness-110 cursor-pointer"
              >
                Confirm part handed over
              </button>
            ) : (
              <p className="text-[11.5px] text-slate-400 mt-3">
                This pass was issued on another device, so handover can only be recorded there.
              </p>
            )}
          </div>
        )}

        {/* Done */}
        {view.kind === 'done' && (
          <div className="py-3 flex flex-col items-center text-center">
            <SuccessMark size={104} />
            <p className="text-xl font-semibold text-slate-50 mt-2 sl-fade-up" style={{ animationDelay: '0.7s' }}>
              Part handed over
            </p>
            <p className="text-sm text-slate-300 mt-1 sl-fade-up" style={{ animationDelay: '0.85s' }}>
              <span className="font-mono">{view.payload.m}</span> × {view.payload.q} to {view.payload.bf}
            </p>
            <p className="text-xs text-slate-400 mt-1 sl-fade-up" style={{ animationDelay: '1s' }}>
              {view.payload.bf} has been notified and can now rate you.
            </p>
            <div className="w-full mt-5 sl-fade-up" style={{ animationDelay: '1.1s' }}>
              <DealTracker stage={4} compact />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 w-full py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-cyan-400 hover:bg-cyan-300 cursor-pointer sl-fade-up"
              style={{ animationDelay: '1.2s' }}
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
