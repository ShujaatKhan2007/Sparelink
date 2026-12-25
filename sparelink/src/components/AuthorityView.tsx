import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Landmark,
  Loader2,
  LogOut,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { Factory, GatePass, SparePartRequest } from '../types';
import { ImpactStats } from './ImpactStats';
import { BrandMark } from './BrandMark';
import { docTypeLabel, formatBytes } from '../utils/verification';
import { formatDateTime } from '../utils/gatepass';

interface AuthorityViewProps {
  factories: Factory[];
  requests: SparePartRequest[];
  gatePasses: GatePass[];
  onDecision: (
    factoryId: string,
    decision: 'approved' | 'rejected',
    note: string,
    stamp: { ref: string; at: number },
  ) => void;
  onExit: () => void;
}

const TOKEN_KEY = 'sparelink_authority_token';

function readToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}
function writeToken(t: string) {
  try {
    if (t) sessionStorage.setItem(TOKEN_KEY, t);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* session storage blocked: the login simply lasts until reload */
  }
}

async function api<T>(url: string, body: unknown, token?: string): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, status: 0, data: { error: 'Network error. Check your connection.' } as T & { error?: string } };
  }
  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON answer */
  }
  return { ok: res.ok, status: res.status, data: data as T & { error?: string } };
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20';

type Filter = 'pending' | 'approved' | 'rejected' | 'all';

export const AuthorityView: React.FC<AuthorityViewProps> = ({ factories, requests, gatePasses, onDecision, onExit }) => {
  const [token, setToken] = useState<string>(readToken);
  const [checking, setChecking] = useState<boolean>(Boolean(readToken()));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [filter, setFilter] = useState<Filter>('pending');
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const logout = useCallback(() => {
    writeToken('');
    setToken('');
    setReviewId(null);
  }, []);

  // Restore a session after reload, but only if the server still accepts the token.
  useEffect(() => {
    if (!token) {
      setChecking(false);
      return;
    }
    let cancelled = false;
    void api<{ valid: boolean }>('/api/authority/session', {}, token).then((r) => {
      if (cancelled) return;
      if (!r.ok || !r.data.valid) logout();
      setChecking(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    const r = await api<{ token: string }>('/api/authority/login', { username, password });
    setLoggingIn(false);
    if (!r.ok || !r.data.token) {
      setLoginError(r.data.error || 'Could not log in.');
      return;
    }
    writeToken(r.data.token);
    setToken(r.data.token);
    setPassword('');
  };

  // Factories that have a document on file, newest submission first.
  const queue = useMemo(
    () =>
      factories
        .filter((f) => f.verification && f.verification.status !== 'not_submitted' && (f.verification.docDataUrl || f.verification.docName))
        .sort((a, b) => (b.verification?.submittedAt || 0) - (a.verification?.submittedAt || 0)),
    [factories],
  );
  const count = (s: 'pending' | 'approved' | 'rejected') => queue.filter((f) => f.verification?.status === s).length;
  const shown = filter === 'all' ? queue : queue.filter((f) => f.verification?.status === filter);
  const reviewing = reviewId ? factories.find((f) => f.id === reviewId) || null : null;

  const Header = (
    <header className="h-[70px] px-6 lg:px-10 flex items-center justify-between gap-6 border-b border-slate-700/35 bg-[#05070c]/80 backdrop-blur-md">
      <div className="flex items-center gap-3 min-w-0">
        <BrandMark onClick={onExit} />
        <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold text-violet-200 bg-violet-400/10 border border-violet-400/35">
          <Landmark className="w-3.5 h-3.5" /> Authority
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        {token && (
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/60 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" /> Log out
          </button>
        )}
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/60 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Landing
        </button>
      </div>
    </header>
  );

  if (checking) {
    return (
      <div className="min-h-screen flex flex-col">
        {Header}
        <main className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-cyan-300 animate-spin" />
        </main>
      </div>
    );
  }

  /* ---------------- Login ---------------- */
  if (!token) {
    return (
      <div className="min-h-screen flex flex-col">
        {Header}
        <main className="flex-1 flex items-center justify-center px-5 py-12">
          <form onSubmit={handleLogin} className="glass-panel w-full max-w-[420px] rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-violet-400/10 border border-violet-400/35 text-violet-200 flex items-center justify-center">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-slate-50">Authority login</h1>
              <p className="text-sm text-slate-400 mt-1">
                For the SpareLink verification authority. Factories cannot approve themselves.
              </p>
            </div>
            <div>
              <label htmlFor="auth-user" className="block text-xs font-medium text-slate-300 mb-1.5">
                Username
              </label>
              <input
                id="auth-user"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                required
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="auth-pass" className="block text-xs font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <input
                id="auth-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className={inputCls}
              />
            </div>
            {loginError && (
              <p role="alert" className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/35 rounded-lg px-3 py-2">
                {loginError}
              </p>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 disabled:opacity-60 cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {loggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
              Log in
            </button>
          </form>
        </main>
      </div>
    );
  }

  /* ---------------- Dashboard ---------------- */
  const tab = (id: Filter, label: string, n: number) => (
    <button
      key={id}
      type="button"
      onClick={() => setFilter(id)}
      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
        filter === id ? 'bg-white/10 text-slate-50' : 'text-slate-400 hover:text-slate-200'
      }`}
    >
      {label} ({n})
    </button>
  );

  const statusPill = (f: Factory) => {
    const st = f.verification?.status;
    if (st === 'approved')
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5" /> Approved
        </span>
      );
    if (st === 'rejected')
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-300">
          <XCircle className="w-3.5 h-3.5" /> Rejected
        </span>
      );
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
        <Clock className="w-3.5 h-3.5" /> Needs review
      </span>
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      {Header}
      <main className="flex-1 w-full max-w-[980px] mx-auto px-5 sm:px-7 py-8">
        <h1 className="text-2xl font-semibold text-slate-50">Factory verification queue</h1>
        <p className="text-[13px] text-slate-400 mt-1 max-w-2xl">
          Open each submission, check the legal document by hand, then approve or reject. Approved factories can
          trade straight away.
        </p>

        {flash && (
          <p role="status" className="mt-4 text-sm text-emerald-200 bg-emerald-500/10 border border-emerald-500/35 rounded-xl px-4 py-2.5">
            {flash}
          </p>
        )}

        <ImpactStats requests={requests} gatePasses={gatePasses} />

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#090e19] border border-slate-800/80 mt-6 mb-5 flex-wrap">
          {tab('pending', 'Needs review', count('pending'))}
          {tab('approved', 'Approved', count('approved'))}
          {tab('rejected', 'Rejected', count('rejected'))}
          {tab('all', 'All', queue.length)}
        </div>

        {shown.length === 0 ? (
          <div className="glass-panel rounded-2xl p-10 text-center">
            <ShieldCheck className="w-8 h-8 text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-200">
              {filter === 'pending' ? 'Nothing waiting for review' : 'No factories in this list'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              New registrations with a legal document show up here.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {shown.map((f) => (
              <li key={f.id} className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h2 className="text-base font-semibold text-slate-50 break-words">{f.name}</h2>
                    {statusPill(f)}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 tabular-nums">
                    {f.area}, {f.city} · Reg ID <span className="font-mono text-slate-200">{f.regId}</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 min-w-0">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {docTypeLabel(f.verification?.docType)} · {f.verification?.docName}
                    </span>
                    {f.verification?.submittedAt && (
                      <span className="shrink-0">· {formatDateTime(f.verification.submittedAt)}</span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFlash(null);
                    setReviewId(f.id);
                  }}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {f.verification?.status === 'pending' ? 'Review document' : 'View document'}
                </button>
              </li>
            ))}
          </ul>
        )}

        <p className="text-[11.5px] text-slate-500 mt-6 leading-relaxed">
          Prototype note: documents are stored in this browser, so the queue shows registrations made in this
          browser. A production deployment would keep them on the server.
        </p>
      </main>

      {reviewing && (
        <ReviewModal
          factory={reviewing}
          token={token}
          onClose={() => setReviewId(null)}
          onSessionExpired={logout}
          onDecided={(decision, note, stamp) => {
            onDecision(reviewing.id, decision, note, stamp);
            setFlash(
              decision === 'approved'
                ? `${reviewing.name} is now a verified factory (ref ${stamp.ref}).`
                : `${reviewing.name} was rejected. The factory has been told why (ref ${stamp.ref}).`,
            );
            setFilter(decision);
            setReviewId(null);
          }}
        />
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */

interface ReviewModalProps {
  factory: Factory;
  token: string;
  onClose: () => void;
  onSessionExpired: () => void;
  onDecided: (decision: 'approved' | 'rejected', note: string, stamp: { ref: string; at: number }) => void;
}

const ReviewModal: React.FC<ReviewModalProps> = ({ factory, token, onClose, onSessionExpired, onDecided }) => {
  const v = factory.verification!;
  const pending = v.status === 'pending';
  const [checks, setChecks] = useState([false, false, false]);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'approved' | 'rejected' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  const isPdf = v.docMime === 'application/pdf';

  // A blob URL opens PDFs reliably (data: URLs are blocked in some browsers).
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    const show = (dataUrl: string) =>
      fetch(dataUrl)
        .then((r) => r.blob())
        .then((b) => {
          if (cancelled) return;
          url = URL.createObjectURL(b);
          setBlobUrl(url);
        })
        .catch(() => undefined);
    if (v.docDataUrl) {
      void show(v.docDataUrl);
    } else if (v.docName) {
      // Shared-database mode: the document is not in the public data, only the logged-in authority can fetch it.
      void api<{ docDataUrl?: string }>('/api/authority/document', { factoryId: factory.id }, token).then((r) => {
        if (r.ok && r.data.docDataUrl) void show(r.data.docDataUrl);
      });
    }
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [v.docDataUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, busy]);

  const decide = async (decision: 'approved' | 'rejected') => {
    setError(null);
    setBusy(decision);
    const r = await api<{ ref: string; at: number }>(
      '/api/authority/decision',
      { factoryId: factory.id, decision, note: note.trim() },
      token,
    );
    setBusy(null);
    if (r.status === 401) {
      onSessionExpired();
      return;
    }
    if (!r.ok) {
      setError(r.data.error || 'Could not record the decision.');
      return;
    }
    onDecided(decision, note.trim(), { ref: r.data.ref, at: r.data.at });
  };

  const labels = [
    'The document is genuine and clearly readable',
    `The registration ID matches: ${factory.regId}`,
    `The factory name and area match: ${factory.name}, ${factory.area}`,
  ];
  const allChecked = checks.every(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#03050a]/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-title"
    >
      <div className="glass-panel w-full max-w-5xl rounded-2xl max-h-[94vh] overflow-hidden flex flex-col">
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-slate-800/80">
          <div className="min-w-0">
            <h2 id="review-title" className="text-lg font-semibold text-slate-50 break-words">
              {factory.name}
            </h2>
            <p className="text-xs text-slate-400">
              {docTypeLabel(v.docType)} · {v.docName} {v.docSize ? `(${formatBytes(v.docSize)})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-0 overflow-y-auto">
          {/* Document */}
          <div className="p-5 bg-[#05080f]/70 min-h-[320px] lg:min-h-[520px] flex flex-col">
            {blobUrl ? (
              isPdf ? (
                <object data={blobUrl} type="application/pdf" className="w-full flex-1 min-h-[460px] rounded-lg bg-white" aria-label="Submitted document">
                  <p className="text-sm text-slate-700 p-4">
                    This browser cannot show the PDF here.{' '}
                    <a href={blobUrl} target="_blank" rel="noreferrer" className="text-cyan-700 underline font-medium">
                      Open it in a new tab
                    </a>
                    .
                  </p>
                </object>
              ) : (
                <img
                  src={blobUrl}
                  alt={`${docTypeLabel(v.docType)} submitted by ${factory.name}`}
                  className="w-full h-auto max-h-[70vh] object-contain rounded-lg bg-white"
                />
              )
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-cyan-300 animate-spin" />
              </div>
            )}
            {blobUrl && (
              <a
                href={blobUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200 self-start"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open in a new tab
              </a>
            )}
          </div>

          {/* Decision */}
          <div className="p-6 space-y-4">
            <dl className="text-[13px] divide-y divide-slate-800/80">
              {[
                ['Factory', factory.name],
                ['Industrial area', `${factory.area}, ${factory.city}`],
                ['Registration ID entered', factory.regId],
                ['Submitted', v.submittedAt ? formatDateTime(v.submittedAt) : '-'],
              ].map(([k, val]) => (
                <div key={k} className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-400 shrink-0">{k}</dt>
                  <dd className="text-slate-100 text-right font-medium break-words min-w-0">{val}</dd>
                </div>
              ))}
            </dl>

            {pending ? (
              <>
                <fieldset>
                  <legend className="text-xs font-semibold text-slate-300 mb-2">Check these by hand</legend>
                  <div className="space-y-2">
                    {labels.map((l, i) => (
                      <label key={l} className="flex items-start gap-2.5 text-[13px] text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checks[i]}
                          onChange={(e) => setChecks((c) => c.map((x, j) => (j === i ? e.target.checked : x)))}
                          className="mt-0.5 w-4 h-4 accent-emerald-400"
                        />
                        <span>{l}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                {rejecting && (
                  <div>
                    <label htmlFor="reject-note" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Reason for the factory (required)
                    </label>
                    <textarea
                      id="reject-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      maxLength={500}
                      rows={3}
                      placeholder="e.g. The GST number on the certificate does not match the ID you entered."
                      className={`${inputCls} resize-none`}
                      autoFocus
                    />
                  </div>
                )}

                {error && (
                  <p role="alert" className="text-xs text-amber-300">
                    {error}
                  </p>
                )}

                <div className="flex flex-col gap-2.5 pt-1">
                  {!rejecting ? (
                    <>
                      <button
                        type="button"
                        disabled={!allChecked || busy !== null}
                        onClick={() => void decide('approved')}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-[#03140c] bg-gradient-to-br from-emerald-300 to-emerald-500 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {busy === 'approved' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                        Approve factory
                      </button>
                      {!allChecked && <p className="text-[11px] text-slate-500 -mt-1">Tick all three checks to approve.</p>}
                      <button
                        type="button"
                        onClick={() => setRejecting(true)}
                        className="w-full py-2.5 rounded-xl text-sm font-medium text-red-200 bg-red-500/10 hover:bg-red-500/20 border border-red-500/40 cursor-pointer"
                      >
                        Reject document
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={note.trim().length < 5 || busy !== null}
                        onClick={() => void decide('rejected')}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white bg-red-500 hover:bg-red-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {busy === 'rejected' ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                        Confirm rejection
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejecting(false)}
                        className="w-full py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/60 cursor-pointer"
                      >
                        Back
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div
                className={`p-3.5 rounded-xl border text-sm ${
                  v.status === 'approved'
                    ? 'bg-emerald-500/[0.08] border-emerald-500/35 text-emerald-100'
                    : 'bg-red-500/10 border-red-500/35 text-red-100'
                }`}
              >
                <p className="font-semibold">
                  {v.status === 'approved' ? 'Approved' : 'Rejected'}
                  {v.reviewedAt ? ` on ${formatDateTime(v.reviewedAt)}` : ''}
                </p>
                {v.reviewNote && <p className="mt-1 text-[13px] opacity-90">{v.reviewNote}</p>}
                {v.reviewRef && <p className="mt-1.5 text-[11px] font-mono opacity-70">Ref {v.reviewRef}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
