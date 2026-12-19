import React, { useState } from 'react';
import { Camera, Upload, ArrowRightLeft, AlertTriangle } from 'lucide-react';
import { Factory, SparePartRequest } from '../types';
import { PartImage } from './PartImage';
import { readFileAsDataUrl } from '../utils/imageQuality';
import { ASSETS } from '../store/initialState';

interface IncomingTabProps {
  currentFactory: Factory;
  factories: Factory[];
  requests: SparePartRequest[];
  onSwitchFactory: (factoryId: string) => void;
  onRespondToRequest: (
    reqId: string,
    payload: {
      model: string;
      dimensions: string;
      partName: string;
      photoLabel: string;
      photoUrl: string;
    },
  ) => void;
  onNotify: (msg: string, tone?: 'info' | 'warning' | 'success') => void;
}

export const IncomingTab: React.FC<IncomingTabProps> = ({
  currentFactory,
  factories,
  requests,
  onSwitchFactory,
  onRespondToRequest,
  onNotify,
}) => {
  const [activeReqId, setActiveReqId] = useState<string | null>(null);
  const [offeredModel, setOfferedModel] = useState('');
  const [offeredDims, setOfferedDims] = useState('');
  const [photoLabel, setPhotoLabel] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string>(ASSETS.bearingSealed);

  const incoming = requests.filter((r) => r.requesterId !== currentFactory.id);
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
    onRespondToRequest(req.id, {
      model: offeredModel.trim() || `${req.model}-2RS`,
      dimensions: offeredDims.trim() || req.dimensions,
      partName:
        offeredModel.trim() === req.model ? req.partName : `Sealed ${req.partName}`,
      photoLabel: photoLabel.trim() || 'Available_Store_Part.jpg',
      photoUrl,
    });
    setActiveReqId(null);
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">Incoming Broadcasts</h1>
        <p className="text-[13px] text-slate-400 mt-1">
          Upload photographs of your available part for AI side-by-side comparison before
          confirming.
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

            return (
              <article key={req.id} className="glass-panel rounded-2xl p-5 sm:p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-700/50 shrink-0 bg-[#070b13]">
                      <PartImage src={req.photoUrl} alt={req.partName} fallbackLabel={req.model} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-semibold text-slate-50">
                        {req.partName}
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

                  {!isOpen && (
                    <button
                      type="button"
                      onClick={() => openResponder(req)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Camera className="w-4 h-4 shrink-0" />
                      <span>Upload Available Part Photo &amp; Confirm</span>
                    </button>
                  )}
                </div>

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
                          Confirm Availability &amp; Compare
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
