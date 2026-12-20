import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Loader2, ShieldAlert } from 'lucide-react';
import { postJson } from '../utils/api';
import { formatDateTime } from '../utils/gatepass';
import { loadState } from '../store/initialState';

interface VerifyResponse {
  valid: boolean;
  reason?: 'invalid' | 'expired';
  message?: string;
  payload?: {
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
  };
}

/** Public page opened when a guard scans a gate-pass QR (/?gp=TOKEN). No login needed. */
export const GatePassVerify: React.FC<{ token: string }> = ({ token }) => {
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    postJson<VerifyResponse>('/api/gatepass/verify', { token })
      .then((r) => !cancelled && setResult(r))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : 'Verification failed.'));
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Only meaningful if this device is the issuer's: marked collected in the Gate Passes tab
  const collected = result?.payload
    ? loadState().gatePasses.find((p) => p.id === result.payload!.id)?.collectedAt
    : undefined;

  const p = result?.payload;
  const ok = result?.valid && !collected;

  return (
    <div className="relative z-10 min-h-screen flex items-center justify-center p-5">
      <div className="glass-panel w-full max-w-md rounded-2xl p-6">
        <p className="text-xs font-semibold text-cyan-300 mb-4">SpareLink AI · Gate Pass Check</p>

        {!result && !error && (
          <div className="flex items-center gap-2.5 text-slate-300 py-8 justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
            <span className="text-sm">Verifying signature...</span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-3 text-amber-300">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <div>
              <p className="text-lg font-semibold">Could not verify</p>
              <p className="text-sm text-amber-100/90 mt-1">{error}</p>
            </div>
          </div>
        )}

        {result && (
          <>
            <div
              className={`flex items-start gap-3 ${
                ok ? 'text-emerald-300' : result.reason === 'expired' ? 'text-amber-300' : 'text-red-300'
              }`}
            >
              {ok ? (
                <CheckCircle2 className="w-7 h-7 shrink-0" />
              ) : result.reason === 'expired' ? (
                <Clock className="w-7 h-7 shrink-0" />
              ) : (
                <ShieldAlert className="w-7 h-7 shrink-0" />
              )}
              <div>
                <p className="text-xl font-semibold">
                  {ok
                    ? 'Valid gate pass'
                    : collected
                      ? 'Already collected'
                      : result.reason === 'expired'
                        ? 'Pass expired'
                        : 'Invalid pass'}
                </p>
                <p className="text-sm text-slate-300 mt-1">
                  {collected
                    ? `This pass was marked collected on ${formatDateTime(collected)}.`
                    : result.message || 'Signature verified. Details below.'}
                </p>
              </div>
            </div>

            {p && (
              <dl className="divide-y divide-slate-800/80 text-[13px] mt-5">
                {[
                  ['Pass ID', p.id],
                  ['Part', `${p.m} × ${p.q}`],
                  ['Collect at', `${p.sf}${p.sa ? `, ${p.sa}` : ''}`],
                  ['Collected by', p.pp],
                  ...(p.vh ? [['Vehicle', p.vh]] : []),
                  ['On behalf of', p.bf],
                  ['Issued', formatDateTime(p.iat)],
                  ['Valid until', formatDateTime(p.exp)],
                ].map(([k, v]) => (
                  <div key={k} className="py-2 flex items-start justify-between gap-4">
                    <dt className="text-slate-400 shrink-0">{k}</dt>
                    <dd className="text-slate-100 text-right font-medium break-words min-w-0">{v}</dd>
                  </div>
                ))}
              </dl>
            )}

            {ok && (
              <p className="text-[11px] text-slate-400 mt-4 leading-relaxed">
                Compare the person and vehicle with the details above before releasing the part.
              </p>
            )}
          </>
        )}

        <a
          href="/"
          className="block text-center text-xs text-slate-400 hover:text-slate-200 mt-6 underline underline-offset-2"
        >
          Open SpareLink AI
        </a>
      </div>
    </div>
  );
};
