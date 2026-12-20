import React from 'react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  tone?: 'info' | 'warning' | 'success';
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, tone = 'info', onDismiss }) => {
  if (!message) return null;

  const isWarn = tone === 'warning';
  const isSuccess = tone === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 max-w-sm flex items-center gap-3 px-4 py-3 rounded-xl border shadow-[0_14px_32px_rgba(0,0,0,0.55)] backdrop-blur-md transition-all duration-200 ${
        isWarn
          ? 'bg-[#17120a]/95 border-amber-500/40 text-amber-100'
          : isSuccess
            ? 'bg-[#071713]/95 border-emerald-500/40 text-emerald-100'
            : 'bg-[#0f172a]/95 border-cyan-400/35 text-slate-100'
      }`}
    >
      {isWarn ? (
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
      ) : (
        <CheckCircle2
          className={`w-4 h-4 shrink-0 ${isSuccess ? 'text-emerald-400' : 'text-cyan-400'}`}
        />
      )}
      <span className="text-[13px] leading-snug">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-slate-400 hover:text-slate-100 p-0.5 rounded cursor-pointer shrink-0 transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
