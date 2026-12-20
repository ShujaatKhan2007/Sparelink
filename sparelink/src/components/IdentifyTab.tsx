import React, { useRef, useState } from 'react';
import { URGENCY_META, URGENCY_ORDER } from '../utils/urgency';
import {
  Camera,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Upload,
  Sparkles,
  ScanText,
  Loader2,
} from 'lucide-react';
import { AiDraft, Factory, IdentificationResult, OcrResult, PartPhoto } from '../types';
import { PartImage } from './PartImage';
import { analyzeImageFile, readFileAsDataUrl } from '../utils/imageQuality';
import { prepareImageForAI } from '../utils/aiImage';
import { postJson } from '../utils/api';

interface IdentifyTabProps {
  currentFactory: Factory;
  photos: PartPhoto[];
  aiDraft: AiDraft;
  identification: IdentificationResult | null;
  ocrResults: Record<string, OcrResult>;
  onSetIdentification: (result: IdentificationResult | null) => void;
  onSetOcr: (photoId: string, result: OcrResult) => void;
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
  identification,
  ocrResults,
  onSetIdentification,
  onSetOcr,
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
  const [identifying, setIdentifying] = useState(false);
  const [scanningId, setScanningId] = useState<string | null>(null);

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

  const runIdentify = async () => {
    if (photos.length === 0) {
      onNotify('Add at least one photo first.', 'warning');
      return;
    }
    setIdentifying(true);
    try {
      // Best photos first, at most 3 to keep the request small
      const ranked = [...photos].sort((a, b) => Number(a.quality === 'warning') - Number(b.quality === 'warning'));
      const images = await Promise.all(
        ranked.slice(0, 3).map((p) => prepareImageForAI(p.imageUrl, p.label)),
      );
      const { result } = await postJson<{ result: IdentificationResult }>('/api/identify', {
        images,
        hint: aiDraft.notes || '',
      });
      onSetIdentification(result);
      onUpdateDraft({
        ...aiDraft,
        partName: result.partName || aiDraft.partName,
        brand: result.brand || aiDraft.brand,
        model: result.model || aiDraft.model,
        dimensions: result.dimensions || aiDraft.dimensions,
        confirmed: false,
      });
      if (!result.model) {
        onNotify('No readable model code found. Add a clearer photo of the stamped marking.', 'warning');
      } else if (result.confidence < 60) {
        onNotify(`Low confidence (${result.confidence}%). Please verify the details below.`, 'warning');
      } else {
        onNotify(`Identified ${result.brand ? `${result.brand} ` : ''}${result.model} (${result.confidence}% confidence)`, 'success');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'AI identification failed.', 'warning');
    } finally {
      setIdentifying(false);
    }
  };

  const runOcr = async (photo: PartPhoto) => {
    setScanningId(photo.id);
    try {
      const image = await prepareImageForAI(photo.imageUrl, photo.label, 1600, 0.88);
      const { result } = await postJson<{ result: OcrResult }>('/api/ocr', { images: [image] });
      onSetOcr(photo.id, result);
      if (result.lines.length === 0) {
        onNotify('No text found on this photo.', 'warning');
      } else {
        onNotify(`Read ${result.lines.length} line${result.lines.length === 1 ? '' : 's'} from ${photo.label}`, 'success');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Nameplate scan failed.', 'warning');
    } finally {
      setScanningId(null);
    }
  };

  const applyCandidate = (brand: string, model: string) => {
    onUpdateDraft({
      ...aiDraft,
      brand: brand || aiDraft.brand,
      model,
      confirmed: false,
    });
    onNotify(`Using ${model} as the model code. Check the dimensions below.`, 'info');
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
              + Sample sharp photo
            </button>
            <button
              type="button"
              onClick={() => onAddSamplePhoto('blurry')}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              + Sample blurry photo
            </button>
          </div>

          <button
            type="button"
            onClick={() => void runIdentify()}
            disabled={identifying || photos.length === 0}
            className="w-full mb-4 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {identifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {identifying ? 'AI is reading your photos...' : 'Identify with AI'}
          </button>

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

                      <button
                        type="button"
                        onClick={() => void runOcr(photo)}
                        disabled={scanningId !== null}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-cyan-200 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/30 cursor-pointer disabled:opacity-50"
                      >
                        {scanningId === photo.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ScanText className="w-3 h-3" />
                        )}
                        {scanningId === photo.id ? 'Reading...' : ocrResults[photo.id] ? 'Scan again' : 'Scan nameplate text'}
                      </button>

                      {ocrResults[photo.id] && (
                        <div className="mt-2.5 p-2.5 rounded-lg bg-[#05080f] border border-slate-700/50">
                          {ocrResults[photo.id].lines.length > 0 ? (
                            <p className="font-mono text-[11px] text-slate-200 leading-relaxed break-words whitespace-pre-line">
                              {ocrResults[photo.id].lines.join('\n')}
                            </p>
                          ) : (
                            <p className="text-[11px] text-slate-400">No text detected.</p>
                          )}
                          {!ocrResults[photo.id].legible && ocrResults[photo.id].notes && (
                            <p className="text-[11px] text-amber-300 mt-1.5">{ocrResults[photo.id].notes}</p>
                          )}
                          {ocrResults[photo.id].partNumbers.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {ocrResults[photo.id].partNumbers.map((pn) => (
                                <button
                                  key={pn}
                                  type="button"
                                  onClick={() => applyCandidate(ocrResults[photo.id].brandsDetected[0] || '', pn)}
                                  title="Use as model code"
                                  className="px-2 py-1 rounded-md font-mono text-[11px] text-emerald-200 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/35 cursor-pointer"
                                >
                                  Use {pn}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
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
            <span
              className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                identification
                  ? identification.confidence >= 75
                    ? 'text-emerald-400'
                    : identification.confidence >= 50
                      ? 'text-amber-400'
                      : 'text-red-400'
                  : 'text-slate-400'
              }`}
            >
              {identification ? `AI confidence ${identification.confidence}%` : 'Not identified yet'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mb-5 leading-relaxed">
            Review the AI identification, correct anything that looks wrong, and confirm exact
            dimensions before broadcasting to nearby plants.
          </p>

          {identification && (
            <div className="mb-5 p-3.5 rounded-xl bg-[#080d18] border border-slate-700/50 space-y-3">
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className="text-slate-400">
                    {identification.category} · from {identification.photoCount} photo
                    {identification.photoCount === 1 ? '' : 's'}
                  </span>
                  <span className="font-semibold tabular-nums text-slate-200">
                    {identification.confidence}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      identification.confidence >= 75
                        ? 'bg-emerald-400'
                        : identification.confidence >= 50
                          ? 'bg-amber-400'
                          : 'bg-red-400'
                    }`}
                    style={{ width: `${identification.confidence}%` }}
                  />
                </div>
              </div>

              {identification.markingsRead.length > 0 && (
                <div>
                  <p className="text-[11px] text-slate-400 mb-1.5">Markings read</p>
                  <div className="flex flex-wrap gap-1.5">
                    {identification.markingsRead.map((m) => (
                      <span
                        key={m}
                        className="px-2 py-0.5 rounded-md font-mono text-[11px] text-cyan-200 bg-cyan-400/10 border border-cyan-400/30"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {identification.evidence.length > 0 && (
                <ul className="list-disc pl-4 space-y-1 text-[12px] text-slate-300">
                  {identification.evidence.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}

              {identification.dimensions && (
                <p className="text-[11px] text-slate-400">
                  Dimensions source:{' '}
                  <span className="text-slate-200">
                    {identification.dimensionsBasis === 'catalog'
                      ? 'standard catalogue for this code'
                      : 'estimated from the photo. Measure to confirm'}
                  </span>
                </p>
              )}

              {identification.warnings.length > 0 && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/35">
                  <p className="text-[11px] font-semibold text-amber-300 mb-1">Verify before ordering</p>
                  <ul className="list-disc pl-4 space-y-0.5 text-[12px] text-amber-100/90">
                    {identification.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {identification.alternatives.length > 0 && (
                <div>
                  <p className="text-[11px] text-slate-400 mb-1.5">Other possibilities</p>
                  <div className="space-y-1.5">
                    {identification.alternatives.map((alt) => (
                      <button
                        key={`${alt.brand}-${alt.model}`}
                        type="button"
                        onClick={() => applyCandidate(alt.brand, alt.model)}
                        className="w-full text-left px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-slate-700/50 cursor-pointer"
                      >
                        <span className="font-mono text-[12px] text-slate-100">
                          {alt.brand ? `${alt.brand} ` : ''}
                          {alt.model}
                        </span>
                        <span className="block text-[11px] text-slate-400">{alt.reason}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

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

            <fieldset>
              <legend className="block text-xs font-medium text-slate-300 mb-1.5">How urgent is this?</legend>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Urgency">
                {URGENCY_ORDER.map((u) => {
                  const active = (aiDraft.urgency ?? 'planned') === u;
                  const red = u === 'line_stopped';
                  return (
                    <button
                      key={u}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onUpdateDraft({ ...aiDraft, urgency: u })}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? red
                            ? 'bg-red-500/12 border-red-500/60 ring-2 ring-red-500/20'
                            : 'bg-cyan-400/[0.09] border-cyan-400/60 ring-2 ring-cyan-400/20'
                          : 'bg-[#05080f]/85 border-slate-700/60 hover:border-slate-500'
                      }`}
                    >
                      <span className={`block text-[13px] font-semibold ${active && red ? 'text-red-200' : 'text-slate-100'}`}>
                        {URGENCY_META[u].label}
                      </span>
                      <span className="block text-[10.5px] leading-snug text-slate-400 mt-0.5">{URGENCY_META[u].hint}</span>
                    </button>
                  );
                })}
              </div>
              {(aiDraft.urgency ?? 'planned') === 'line_stopped' && (
                <div className="mt-3">
                  <label htmlFor="ed-cost" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Downtime cost per hour in ₹ (optional)
                  </label>
                  <input
                    id="ed-cost"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1000}
                    value={aiDraft.downtimeCostPerHour ?? ''}
                    onChange={(e) =>
                      onUpdateDraft({
                        ...aiDraft,
                        downtimeCostPerHour: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)),
                      })
                    }
                    placeholder="e.g. 40000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 tabular-nums"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Shown only to you, as a live loss counter and the loss avoided once the part arrives.
                  </p>
                </div>
              )}
            </fieldset>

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
