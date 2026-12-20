import React, { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, Upload, X } from 'lucide-react';
import { BusinessKind, LegalDocType, LegalDocument } from '../types';
import { ACCEPTED_TYPES, docTypesFor, formatBytes, prepareDocument } from '../utils/verification';

interface DocumentUploadProps {
  value: LegalDocument | null;
  onChange: (doc: LegalDocument | null) => void;
  /** Id prefix so two instances never clash */
  idPrefix?: string;
  /** Limits the document choices to those valid for this kind of business */
  kind?: BusinessKind;
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20';

/** One legal document: pick the type, choose a PDF/JPG/PNG. */
export const DocumentUpload: React.FC<DocumentUploadProps> = ({ value, onChange, idPrefix = 'doc', kind = 'factory' }) => {
  const options = docTypesFor(kind);
  const [docType, setDocType] = useState<LegalDocType>(value?.docType || 'gst');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file: File | undefined, type: LegalDocType) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await prepareDocument(file, type));
    } catch (e) {
      onChange(null);
      setError(e instanceof Error ? e.message : 'Could not use this file.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  // If the business kind changes and the chosen document no longer applies, fall back to GST.
  useEffect(() => {
    if (!options.some((d) => d.id === docType)) {
      setDocType('gst');
      if (value) onChange({ ...value, docType: 'gst' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const selected = options.find((d) => d.id === docType);

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={`${idPrefix}-type`} className="block text-xs font-medium text-slate-300 mb-1.5">
          Legal document
        </label>
        <select
          id={`${idPrefix}-type`}
          value={docType}
          onChange={(e) => {
            setDocType(e.target.value as LegalDocType);
            if (value) onChange({ ...value, docType: e.target.value as LegalDocType });
          }}
          className={inputCls}
        >
          {options.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-slate-500 mt-1">{selected?.hint}. One document is enough.</p>
      </div>

      {value ? (
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-500/[0.07] border border-emerald-500/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-100 truncate">{value.docName}</p>
              <p className="text-[11px] text-slate-400">{formatBytes(value.docSize)} · ready to submit</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Remove document"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <label
          htmlFor={`${idPrefix}-file`}
          className="flex flex-col items-center justify-center gap-1.5 px-4 py-6 rounded-xl border border-dashed border-slate-600/70 bg-[#05080f]/60 hover:border-cyan-400/60 hover:bg-cyan-400/[0.04] transition-colors cursor-pointer text-center"
        >
          {busy ? (
            <Loader2 className="w-5 h-5 text-cyan-300 animate-spin" />
          ) : (
            <Upload className="w-5 h-5 text-cyan-300" />
          )}
          <span className="text-sm font-medium text-slate-100">
            {busy ? 'Reading file...' : 'Choose a file to upload'}
          </span>
          <span className="text-[11px] text-slate-500">PDF, JPG or PNG · up to 1.5 MB</span>
        </label>
      )}
      <input
        id={`${idPrefix}-file`}
        ref={fileRef}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        className="sr-only"
        onChange={(e) => void handleFile(e.target.files?.[0], docType)}
      />

      {error && (
        <p role="alert" className="text-xs text-amber-300">
          {error}
        </p>
      )}
    </div>
  );
};
