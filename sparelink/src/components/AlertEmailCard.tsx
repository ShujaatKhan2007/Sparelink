import React, { useState } from 'react';
import { Mail } from 'lucide-react';
import { Factory } from '../types';
import { isEmail, sendEmailAlert } from '../utils/notifyEmail';

interface Props {
  factory: Factory;
  onSave: (email: string) => void;
}

/** Where this business receives email alerts, with a one-click test message. */
export const AlertEmailCard: React.FC<Props> = ({ factory, onSave }) => {
  const [value, setValue] = useState(factory.email ?? '');
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const dirty = value.trim().toLowerCase() !== (factory.email ?? '');

  const save = () => {
    if (!isEmail(value)) {
      setStatus({ tone: 'error', text: 'Enter a valid email address.' });
      return;
    }
    onSave(value.trim().toLowerCase());
    setStatus({ tone: 'ok', text: 'Saved. Alerts will go to this address.' });
  };

  const test = async () => {
    if (!isEmail(value)) {
      setStatus({ tone: 'error', text: 'Enter a valid email address first.' });
      return;
    }
    setSending(true);
    setStatus(null);
    const r = await sendEmailAlert('test', value.trim().toLowerCase());
    setSending(false);
    setStatus(r.ok ? { tone: 'ok', text: 'Test email sent. Check your inbox (and spam).' } : { tone: 'error', text: r.error || 'Could not send.' });
  };

  return (
    <section className="glass-panel rounded-2xl p-6 max-w-2xl mt-6" aria-labelledby="alert-email-title">
      <h2 id="alert-email-title" className="text-base font-semibold text-slate-50 flex items-center gap-2">
        <Mail className="w-4 h-4 text-cyan-300" /> Email alerts
      </h2>
      <p className="text-xs text-slate-400 mt-1">
        We email you when someone needs a part you may have, when you receive an offer, when a deal is confirmed and
        when a part is handed over. Your address is never shown to other businesses.
      </p>
      <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
        <label htmlFor="alert-email" className="sr-only">
          Alert email
        </label>
        <input
          id="alert-email"
          type="email"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="stores@yourcompany.com"
          className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
        />
        <button
          type="button"
          onClick={save}
          disabled={!dirty}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          Save
        </button>
        <button
          type="button"
          onClick={test}
          disabled={sending}
          className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-200 border border-slate-600/70 hover:bg-white/5 disabled:opacity-50 cursor-pointer"
        >
          {sending ? 'Sending…' : 'Send test email'}
        </button>
      </div>
      {status && (
        <p role="status" className={`text-xs mt-2.5 ${status.tone === 'ok' ? 'text-emerald-300' : 'text-red-300'}`}>
          {status.text}
        </p>
      )}
      {!factory.email && !status && <p className="text-xs text-amber-300/90 mt-2.5">No email saved yet, so you will not receive alerts.</p>}
    </section>
  );
};
