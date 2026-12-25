import React, { useState } from 'react';
import { DowntimeClock, UrgencyBadge } from './Urgency';
import { formatRupees, urgencyOf, urgencyRank } from '../utils/urgency';
import { Camera, Upload, ArrowRightLeft, AlertTriangle, CheckCircle2, ScanLine } from 'lucide-react';
import { Factory, GatePass, PaymentTerms, SparePartRequest } from '../types';
import { TERMS_LABEL } from '../utils/contract';
import { DealTracker } from './DealTracker';
import { dealFor } from '../utils/deal';
import { PartImage } from './PartImage';
import { readFileAsDataUrl } from '../utils/imageQuality';
import { ASSETS } from '../store/initialState';

interface IncomingTabProps {
  currentFactory: Factory;
  factories: Factory[];
  requests: SparePartRequest[];
  gatePasses: GatePass[];
  onSwitchFactory: (factoryId: string) => void;
  onOpenScanner: () => void;
  onRespondToRequest: (
    reqId: string,
    payload: {
      model: string;
      dimensions: string;
      partName: string;
      photoLabel: string;
      photoUrl: string;
      price: number;
      askTerms: PaymentTerms;
      askAdvancePct: number;
    },
  ) => void;
  onNotify: (msg: string, tone?: 'info' | 'warning' | 'success') => void;
}

export const IncomingTab: React.FC<IncomingTabProps> = ({
  currentFactory,
  factories,
  requests,
  gatePasses,
  onSwitchFactory,
  onOpenScanner,
  onRespondToRequest,
  onNotify,
}) => {
  const [activeReqId, setActiveReqId] = useState<string | null>(null);
  const [offeredModel, setOfferedModel] = useState('');
  const [offeredDims, setOfferedDims] = useState('');
  const [photoLabel, setPhotoLabel] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string>(ASSETS.bearingSealed);
  const [price, setPrice] = useState('');
  const [askTerms, setAskTerms] = useState<PaymentTerms>('pay_now');
  const [askPct, setAskPct] = useState(20);

  // Most urgent first (line stopped, then needed today), otherwise keep the existing order.
  const incoming = requests
    .filter((r) => r.requesterId !== currentFactory.id)
    .sort((a, b) => urgencyRank(b) - urgencyRank(a));
  const getFactory = (id: string) => factories.find((f) => f.id === id) || factories[0];
  const alternateVerified = factories.find((f) => f.verified && f.id !== currentFactory.id);

  const openResponder = (req: SparePartRequest) => {
    if (!currentFactory.verified) {
      onNotify('Factory verification required to respond to broadcasts.', 'warning');
      return;
    }
    setActiveReqId(req.id);
    setOfferedModel(req.model.endsWith('-2RS') ? req.model : `${req.model}-2RS`);
    setOfferedDims(req.dimensions);
    setPhotoLabel(`${currentFactory.area.split(' ')[0]}_Available_Part.jpg`);
    setPhotoUrl(ASSETS.bearingSealed);
    setPrice('');
    setAskTerms('pay_now');
    setAskPct(20);
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const url = await readFileAsDataUrl(file);
      setPhotoUrl(url);
      setPhotoLabel(file.name);
      onNotify(`Attached ${file.name} for side-by-side comparison.`, 'success');
    } catch {
      onNotify('Could not read the selected image.', 'warning');
    }
  };

  const confirmResponse = (req: SparePartRequest) => {
    if (price.trim() === '' || Number(price) < 0) {
      onNotify('Enter your price in rupees (0 if there is no charge).', 'warning');
      return;
    }
    onRespondToRequest(req.id, {
      model: offeredModel.trim() || `${req.model}-2RS`,
      dimensions: offeredDims.trim() || req.dimensions,
      partName:
        offeredModel.trim() === req.model ? req.partName : `Sealed ${req.partName}`,
      photoLabel: photoLabel.trim() || 'Available_Store_Part.jpg',
      photoUrl,
      price: Math.max(0, Math.round(Number(price) || 0)),
      askTerms: Number(price) > 0 ? askTerms : 'on_collection',
      askAdvancePct: askPct,
    });
    setActiveReqId(null);
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">Incoming Broadcasts</h1>
        <p className="text-[13px] text-slate-400 mt-1">
          Factories that need a part appear here. Upload a photo of yours to make an offer.
        </p>
      </div>

      {!currentFactory.verified && (
        <div className="mb-5 p-4 rounded-xl bg-amber-500/10 border border-amber-500/35 flex items-center gap-3 text-sm text-amber-100">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Verification pending for {currentFactory.name}. You must be verified to upload
            available part responses.
          </span>
        </div>
      )}

      {incoming.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8">
          <p className="text-sm text-slate-200 font-medium mb-1">
            No incoming broadcasts for {currentFactory.name}
          </p>
          <p className="text-xs text-slate-400 mb-5 leading-relaxed max-w-lg">
            Requests created by your own plant appear in Overview &amp; Requests. Switch to another
            verified factory to inspect and respond to incoming broadcasts.
          </p>
          {alternateVerified && (
            <button
              type="button"
              onClick={() => onSwitchFactory(alternateVerified.id)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Switch to {alternateVerified.name}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {incoming.map((req) => {
            const requester = getFactory(req.requesterId);
            const isOpen = activeReqId === req.id;
            const deal = dealFor(req, gatePasses);
            const myResp = req.responses.find((x) => x.factoryId === currentFactory.id) || null;
            const myPass = deal.pass && deal.pass.supplierFactoryId === currentFactory.id ? deal.pass : null;
            const takenByOther = Boolean(deal.pass) && !myPass;
            const isNew = !myResp && !deal.pass;

            return (
              <article
                key={req.id}
                className={`glass-panel rounded-2xl p-5 sm:p-6 ${
                  urgencyOf(req) === 'line_stopped' && !deal.pass?.collectedAt ? 'ring-1 ring-red-500/45' : ''
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-700/50 shrink-0 bg-[#070b13]">
                      <PartImage src={req.photoUrl} alt={req.partName} fallbackLabel={req.model} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-semibold text-slate-50 flex flex-wrap items-center gap-2">
                        {req.partName}
                        <UrgencyBadge request={req} />
                        {isNew && (
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold text-cyan-200 bg-cyan-400/15 border border-cyan-400/40">
                            New request
                          </span>
                        )}
                      </h2>
                      <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                        <span className="font-mono text-cyan-300 font-medium">{req.model}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300">{req.dimensions}</span>
                        <span aria-hidden="true">·</span>
                        <span>{req.createdAt}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        From {requester.area} · Private identity protected until mediation
                      </p>
                    </div>
                  </div>

                  {!isOpen && isNew && (
                    <button
                      type="button"
                      onClick={() => openResponder(req)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Camera className="w-4 h-4 shrink-0" />
                      <span>Offer my part</span>
                    </button>
                  )}
                </div>

                <DowntimeClock request={req} gatePasses={gatePasses} role="supplier" />

                <div className="mt-5">
                  <DealTracker stage={deal.stage} compact />
                </div>

                {myPass && !myPass.collectedAt && (
                  <div className="mt-4 p-3.5 rounded-xl bg-emerald-500/[0.08] border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-emerald-100 leading-relaxed">
                      <strong className="text-emerald-300">Deal confirmed.</strong>{' '}
                      {getFactory(myPass.buyerFactoryId).name} will collect {myPass.partModel} ×{' '}
                      {myPass.quantity}. Scan their QR before handing it over.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenScanner}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <ScanLine className="w-4 h-4" /> Scan &amp; verify
                    </button>
                  </div>
                )}
                {myPass?.collectedAt && (
                  <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" /> Part handed over. The buyer can now rate you.
                  </p>
                )}
                {myResp && !deal.pass && (
                  <p className="mt-4 text-xs text-slate-300">
                    You offered <span className="font-mono text-slate-100">{myResp.model}</span>{myResp.price !== undefined ? ` for ${myResp.price > 0 ? formatRupees(myResp.price) : 'no charge'}` : ''}. Waiting for the
                    buyer to confirm the deal. You will be notified.
                  </p>
                )}
                {takenByOther && !myResp && (
                  <p className="mt-4 text-xs text-slate-500">This part was arranged with another supplier.</p>
                )}

                {isOpen && (
                  <div className="mt-5 pt-5 border-t border-slate-800/80 grid sm:grid-cols-[180px_1fr] gap-5 items-start">
                    <div className="space-y-2">
                      <div className="h-[130px] rounded-xl overflow-hidden border border-emerald-500/40 bg-[#070b13]">
                        <PartImage
                          src={photoUrl}
                          alt="Available spare part preview"
                          fallbackLabel={photoLabel}
                        />
                      </div>
                      <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/60 cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Replace Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) => {
                            void handleFileChange(e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>

                    <div className="space-y-3.5">
                      <div className="grid sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-medium text-slate-300 mb-1">
                            Offered Model Code
                          </label>
                          <input
                            type="text"
                            value={offeredModel}
                            onChange={(e) => setOfferedModel(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-[#05080f]/85 border border-slate-700/60 font-mono text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-300 mb-1">
                            Offered Dimensions
                          </label>
                          <input
                            type="text"
                            value={offeredDims}
                            onChange={(e) => setOfferedDims(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-[#05080f]/85 border border-slate-700/60 font-mono text-sm text-slate-100 focus:outline-none focus:border-cyan-400 tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-[150px_1fr] gap-3.5 p-3 rounded-xl bg-[#080d18] border border-slate-700/50">
                        <div>
                          <label htmlFor="offer-price" className="block text-xs font-medium text-slate-300 mb-1">Your price (₹)</label>
                          <input
                            id="offer-price"
                            type="number"
                            min={0}
                            value={price}
                            onChange={(e) => setPrice(e.target.value)}
                            placeholder="0 if free"
                            className="w-full px-3 py-2 rounded-lg bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 focus:outline-none focus:border-cyan-400 tabular-nums"
                          />
                        </div>
                        <div>
                          <label htmlFor="offer-terms" className="block text-xs font-medium text-slate-300 mb-1">How do you want to be paid?</label>
                          <div className="flex gap-2">
                            <select
                              id="offer-terms"
                              value={askTerms}
                              onChange={(e) => setAskTerms(e.target.value as PaymentTerms)}
                              className="flex-1 px-3 py-2 rounded-lg bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                            >
                              {(Object.keys(TERMS_LABEL) as PaymentTerms[]).map((t) => (
                                <option key={t} value={t}>{TERMS_LABEL[t]}</option>
                              ))}
                            </select>
                            {askTerms === 'advance' && (
                              <select
                                aria-label="Advance percentage"
                                value={askPct}
                                onChange={(e) => setAskPct(Number(e.target.value))}
                                className="w-24 px-2 py-2 rounded-lg bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                              >
                                {[10, 20, 30, 50].map((n) => (
                                  <option key={n} value={n}>{n}%</option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                        <p className="sm:col-span-2 text-[11px] text-slate-500">The buyer sees this price when they confirm the deal. They cannot change it.</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-slate-400">Quick fill:</span>
                        <button
                          type="button"
                          onClick={() => setOfferedModel(req.model)}
                          className="text-emerald-400 hover:underline cursor-pointer"
                        >
                          Exact model ({req.model})
                        </button>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={() => setOfferedModel(`${req.model}-2RS`)}
                          className="text-amber-400 hover:underline cursor-pointer"
                        >
                          Sealed variant ({req.model}-2RS)
                        </button>
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => confirmResponse(req)}
                          className="px-4 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-gradient-to-br from-emerald-300 to-emerald-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                        >
                          Send offer to buyer
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveReqId(null)}
                          className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/60 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
