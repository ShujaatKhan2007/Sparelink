import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  /** Plain explanation of what will happen. */
  children: React.ReactNode;
  confirmLabel: string;
  /** When set, the user must type this text exactly before the button works. */
  requireText?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Confirmation for destructive actions (delete, unregister). */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  children,
  confirmLabel,
  requireText,
  onConfirm,
  onCancel,
}) => {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (isOpen) setTyped('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;
  const ready = !requireText || typed.trim() === requireText;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-5 bg-[#03050a]/85 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <div className="glass-panel w-full max-w-md rounded-2xl p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-red-500/12 border border-red-500/40 text-red-300 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4.5 h-4.5" />
            </span>
            <h2 id="confirm-title" className="text-lg font-semibold text-slate-50 pt-1">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-sm text-slate-300 leading-relaxed mt-3 space-y-2">{children}</div>

        {requireText && (
          <div className="mt-4">
            <label htmlFor="confirm-type" className="block text-xs font-medium text-slate-300 mb-1.5">
              Type <span className="font-mono text-slate-100">{requireText}</span> to confirm
            </label>
            <input
              id="confirm-type"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-400/20"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 mt-5">
          <button
            type="button"
            onClick={onCancel}
            className="py-2.5 rounded-xl text-sm font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/60 cursor-pointer"
          >
            Keep it
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={onConfirm}
            className="py-2.5 rounded-xl text-sm font-semibold text-white bg-red-500 hover:bg-red-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
