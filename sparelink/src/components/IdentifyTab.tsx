import React, { useRef, useState } from 'react';
import { Camera, AlertTriangle, CheckCircle2, Trash2, Upload } from 'lucide-react';
import { AiDraft, Factory, PartPhoto } from '../types';
import { PartImage } from './PartImage';
import { analyzeImageFile, readFileAsDataUrl } from '../utils/imageQuality';

interface IdentifyTabProps {
  currentFactory: Factory;
  photos: PartPhoto[];
  aiDraft: AiDraft;
  onAddPhoto: (photo: PartPhoto) => void;
  onAddSamplePhoto: (quality: 'good' | 'blurry') => void;
  onRemovePhoto: (photoId: string) => void;
  onUpdateDraft: (draft: AiDraft) => void;
  onBroadcast: (draft: AiDraft) => void;
  onNotify: (msg: string, tone?: 'info' | 'warning' | 'success') => void;
}

export const IdentifyTab: React.FC<IdentifyTabProps> = ({
  currentFactory,
  photos,
  aiDraft,
  onAddPhoto,
  onAddSamplePhoto,
  onRemovePhoto,
  onUpdateDraft,
  onBroadcast,
  onNotify,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const hasWarning = photos.some((p) => p.quality === 'warning');

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAnalyzing(true);
    try {
      for (const file of Array.from(fileList)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await readFileAsDataUrl(file);
        const analysis = await analyzeImageFile(dataUrl);
        onAddPhoto({
          id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: file.name,
          imageUrl: dataUrl,
          quality: analysis.quality,
          reason: analysis.reason,
          brightness: analysis.brightness,
          sharpness: analysis.sharpness,
        });
        if (analysis.quality === 'warning') {
          onNotify(`Photo quality warning on ${file.name}: ${analysis.reason}`, 'warning');
        } else {
          onNotify(`Photo checked: ${file.name} passed focus & lighting inspection`, 'success');
        }
      }
    } catch {
      onNotify('Could not read the selected image file.', 'warning');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFactory.verified) {
      onNotify('Only verified factories can broadcast requests.', 'warning');
      return;
    }
    if (!aiDraft.dimensions.trim()) {
      onNotify('Please enter component dimensions before broadcasting.', 'warning');
      return;
    }
    onBroadcast(aiDraft);
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">AI Spare-Part Identification</h1>
        <p className="text-[13px] text-slate-400 mt-1">
          Upload spare-part photographs, check photo quality, edit extracted details, and confirm
          dimensions.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        {/* Step 1: Multi-Photo Upload & Quality Inspection */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-semibold text-slate-50">1. Upload Spare-Part Photos</h2>
            <span className="text-xs text-slate-400 tabular-nums">
              {photos.length} attached · Multi-Photo
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void processFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-7 text-center cursor-pointer transition-colors mb-4 ${
              isDragging
                ? 'border-cyan-400 bg-cyan-400/10'
                : 'border-cyan-400/35 bg-[#0b111e]/70 hover:border-cyan-400/75 hover:bg-cyan-400/[0.05]'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                void processFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="w-10 h-10 rounded-xl bg-cyan-400/10 border border-cyan-400/30 flex items-center justify-center text-cyan-300 mx-auto mb-3">
              {analyzing ? (
                <Upload className="w-5 h-5 animate-pulse" />
              ) : (
                <Camera className="w-5 h-5" />
              )}
            </div>
            <p className="text-sm font-semibold text-slate-100">
              {analyzing ? 'Inspecting image sharpness & exposure...' : 'Drag & drop spare-part photos here'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Or click to browse · Supports multiple angles &amp; stamped nameplates
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-4">
            <button
              type="button"
              onClick={() => onAddSamplePhoto('good')}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              + Test Sharp Photo
            </button>
            <button
              type="button"
              onClick={() => onAddSamplePhoto('blurry')}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              + Test Blurry / Dark Photo
            </button>
          </div>

          {hasWarning && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 mb-4 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-amber-300">Photo Quality Warning</p>
                <p className="text-xs text-amber-100/90 mt-0.5 leading-relaxed">
                  One or more photos are blurry, dark, or unclear. Replace the flagged photo for
                  reliable side-by-side matching.
                </p>
              </div>
            </div>
          )}

          {photos.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6 border border-slate-800/70 rounded-xl bg-[#070b13]/60">
              No photos attached yet. Upload a clear bearing photograph or use a sample photo above.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {photos.map((photo) => {
                const isWarn = photo.quality === 'warning';
                return (
                  <div
                    key={photo.id}
                    className={`rounded-xl overflow-hidden border bg-[#070b13] ${
                      isWarn ? 'border-amber-500/50' : 'border-cyan-400/35'
                    }`}
                  >
                    <div className="relative h-[160px] overflow-hidden">
                      <PartImage
                        src={photo.imageUrl}
                        alt={photo.label}
                        className={`w-full h-full object-cover ${isWarn ? 'brightness-75 blur-[1px]' : ''}`}
                        fallbackLabel={photo.label}
                      />
                      <div
                        aria-hidden="true"
                        className={`absolute left-0 right-0 top-0 h-[2px] animate-laser-scan ${
                          isWarn
                            ? 'bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_10px_#f59e0b]'
                            : 'bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_10px_#22d3ee]'
                        }`}
                      />
                      <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#05070c]/95 to-transparent" />
                      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                            isWarn ? 'text-amber-300' : 'text-emerald-300'
                          }`}
                        >
                          {isWarn ? (
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                          )}
                          {isWarn ? 'Low Quality' : 'Clear'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemovePhoto(photo.id)}
                          aria-label={`Remove ${photo.label}`}
                          className="p-1.5 rounded-md bg-[#05070c]/80 text-slate-300 hover:text-white border border-slate-700/60 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="p-3">
                      <p className="font-mono text-[11px] text-slate-100 truncate">{photo.label}</p>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">{photo.reason}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Step 2: Verify AI Details & Dimensions */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-2">
            <h2 className="text-base font-semibold text-slate-50">
              2. Verify AI Details &amp; Dimensions
            </h2>
            <span className="text-xs font-medium text-amber-400 whitespace-nowrap shrink-0">
              Simulated AI Demo
            </span>
          </div>
          <p className="text-xs text-slate-400 mb-5 leading-relaxed">
            Review simulated identification results, edit any incorrect fields, and confirm exact
            dimensions before broadcasting to nearby plants.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="ed-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                Part Name
              </label>
              <input
                id="ed-name"
                type="text"
                value={aiDraft.partName}
                onChange={(e) => onUpdateDraft({ ...aiDraft, partName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ed-brand" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Brand
                </label>
                <input
                  id="ed-brand"
                  type="text"
                  value={aiDraft.brand}
                  onChange={(e) => onUpdateDraft({ ...aiDraft, brand: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
                />
              </div>
              <div>
                <label htmlFor="ed-model" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Model / Part Code
                </label>
                <input
                  id="ed-model"
                  type="text"
                  value={aiDraft.model}
                  onChange={(e) => onUpdateDraft({ ...aiDraft, model: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 font-mono text-sm text-slate-100 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ed-dim" className="block text-xs font-semibold text-cyan-300 mb-1.5">
                Required Dimensions (Inner × Outer × Width)
              </label>
              <input
                id="ed-dim"
                type="text"
                value={aiDraft.dimensions}
                onChange={(e) => onUpdateDraft({ ...aiDraft, dimensions: e.target.value })}
                placeholder="e.g. 25 x 52 x 15 mm"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-cyan-400/35 font-mono text-sm text-slate-100 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="ed-notes" className="block text-xs font-medium text-slate-300 mb-1.5">
                Application / Fitment Notes (optional)
              </label>
              <textarea
                id="ed-notes"
                rows={2}
                value={aiDraft.notes || ''}
                onChange={(e) => onUpdateDraft({ ...aiDraft, notes: e.target.value })}
                placeholder="Specify seal preference, clearance constraints, or urgency."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 resize-none"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-500/[0.08] border border-emerald-500/25 text-xs text-slate-300 leading-relaxed">
              Confirming will broadcast this request privately to all verified factories on the
              SpareLink network.
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer shadow-[0_8px_24px_rgba(34,211,238,0.26)]"
            >
              Confirm &amp; Broadcast Request
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
