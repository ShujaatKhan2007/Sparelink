import React, { useState } from 'react';
import { ShieldCheck, Clock, CheckCircle2, Star, FileText, XCircle } from 'lucide-react';
import { Factory, FactoryRating, LegalDocument } from '../types';
import { ReliabilityBadge } from './ReliabilityBadge';
import { DocumentUpload } from './DocumentUpload';
import { computeReputation } from '../utils/reputation';
import { docTypeLabel, formatBytes, verificationStatus } from '../utils/verification';
import { formatDateTime } from '../utils/gatepass';

interface VerificationTabProps {
  currentFactory: Factory;
  factories: Factory[];
  ratings: FactoryRating[];
  onSubmitDocument: (doc: LegalDocument) => void;
}

export const VerificationTab: React.FC<VerificationTabProps> = ({
  currentFactory,
  factories,
  ratings,
  onSubmitDocument,
}) => {
  const [draftDoc, setDraftDoc] = useState<LegalDocument | null>(null);
  const status = verificationStatus(currentFactory);
  const v = currentFactory.verification;

  const rep = computeReputation(ratings, currentFactory.id);
  const myRatings = ratings
    .filter((r) => r.factoryId === currentFactory.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 4);
  const leaderboard = factories
    .filter((f) => f.verified)
    .map((f) => ({ factory: f, rep: computeReputation(ratings, f.id) }))
    .sort((a, b) => (b.rep.score ?? -1) - (a.rep.score ?? -1));
  const nameOf = (id: string) => factories.find((f) => f.id === id)?.name || 'Factory';

  const submitted = status === 'pending' || status === 'approved' || status === 'rejected';
  const steps = [
    {
      label: 'Legal document submitted',
      detail: v?.docName
        ? `${docTypeLabel(v.docType)} · ${v.docName}${v.docSize ? ` (${formatBytes(v.docSize)})` : ''}`
        : status === 'approved'
          ? 'On file with the authority'
          : 'Upload one legal document below',
      state: submitted ? 'done' : 'todo',
    },
    {
      label: 'Authority review',
      detail:
        status === 'approved'
          ? `Checked by the SpareLink authority${v?.reviewedAt ? ` on ${formatDateTime(v.reviewedAt)}` : ''}`
          : status === 'rejected'
            ? 'The authority could not approve this document'
            : status === 'pending'
              ? 'The authority is checking your document by hand'
              : 'Starts after you submit',
      state: status === 'approved' ? 'done' : status === 'rejected' ? 'failed' : status === 'pending' ? 'active' : 'todo',
    },
    {
      label: 'Verified factory',
      detail: 'Send requests, answer requests and receive private routing',
      state: status === 'approved' ? 'done' : 'todo',
    },
  ] as const;

  const badge =
    status === 'approved'
      ? { text: 'Verified Factory', cls: 'text-emerald-400', icon: <ShieldCheck className="w-4 h-4 shrink-0" /> }
      : status === 'rejected'
        ? { text: 'Document Rejected', cls: 'text-red-400', icon: <XCircle className="w-4 h-4 shrink-0" /> }
        : status === 'pending'
          ? { text: 'Under Authority Review', cls: 'text-amber-400', icon: <Clock className="w-4 h-4 shrink-0" /> }
          : { text: 'Document Needed', cls: 'text-amber-400', icon: <FileText className="w-4 h-4 shrink-0" /> };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">Factory Verification</h1>
        <p className="text-[13px] text-slate-400 mt-1">
          Only verified factories can broadcast spare-part requests or confirm availability.
        </p>
      </div>

      <section className="glass-panel rounded-2xl p-6 max-w-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-800/80">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">{currentFactory.name}</h2>
            <p className="text-xs text-slate-400 mt-1 tabular-nums">
              {currentFactory.area}, {currentFactory.city} · Reg ID:{' '}
              <span className="font-mono text-slate-200">{currentFactory.regId}</span>
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${badge.cls}`}>
            {badge.icon}
            <span>{badge.text}</span>
          </span>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed mb-5">
          {status === 'approved'
            ? 'The SpareLink authority verified your document. You can broadcast spare-part requests and respond to incoming notifications across the network.'
            : status === 'pending'
              ? 'Your document is with the SpareLink authority. You cannot broadcast or respond to requests until they approve it. You will get a notification with their decision.'
              : status === 'rejected'
                ? 'The authority could not approve your document. Read the reason below and submit a corrected one.'
                : 'Upload one legal document. The SpareLink authority will check it by hand before you can trade.'}
        </p>

        {status === 'rejected' && v?.reviewNote && (
          <div role="alert" className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/35">
            <p className="text-xs font-semibold text-red-300 mb-1">Reason from the authority</p>
            <p className="text-sm text-red-100 leading-relaxed">{v.reviewNote}</p>
            {v.reviewRef && <p className="text-[11px] text-red-200/70 mt-1.5 font-mono">Ref {v.reviewRef}</p>}
          </div>
        )}

        <ol className="divide-y divide-slate-800/80 mb-2">
          {steps.map((item, i) => (
            <li key={item.label} className="py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-100">
                  <span className="text-slate-500 tabular-nums mr-2">{i + 1}.</span>
                  {item.label}
                </p>
                <p className="text-xs text-slate-400 mt-0.5 ml-5 break-words">{item.detail}</p>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                  item.state === 'done'
                    ? 'text-emerald-400'
                    : item.state === 'failed'
                      ? 'text-red-400'
                      : 'text-amber-400'
                }`}
              >
                {item.state === 'done' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Done</span>
                  </>
                ) : item.state === 'failed' ? (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Rejected</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>{item.state === 'active' ? 'In review' : 'Waiting'}</span>
                  </>
                )}
              </span>
            </li>
          ))}
        </ol>

        {(status === 'not_submitted' || status === 'rejected') && (
          <form
            className="mt-5 pt-5 border-t border-slate-800/80 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (draftDoc) {
                onSubmitDocument(draftDoc);
                setDraftDoc(null);
              }
            }}
          >
            <DocumentUpload value={draftDoc} onChange={setDraftDoc} idPrefix="verify-doc" />
            <button
              type="submit"
              disabled={!draftDoc}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap"
            >
              {status === 'rejected' ? 'Resubmit for review' : 'Submit for authority review'}
            </button>
          </form>
        )}
      </section>

      {/* Reliability & reputation */}
      <section className="glass-panel rounded-2xl p-6 max-w-2xl mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">Supplier Reliability</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Built from ratings that other plants give after each pickup.
            </p>
          </div>
          <ReliabilityBadge reputation={rep} showCount />
        </div>

        {rep.count === 0 ? (
          <p className="text-sm text-slate-400">
            No ratings yet. Complete a few pickups to build a reliability score that other plants can see.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3 mb-5">
              {[
                { label: 'Average rating', value: `${rep.avgStars.toFixed(1)} / 5` },
                { label: 'Stock as described', value: `${rep.accuracyPct}%` },
                { label: 'Ready on time', value: `${rep.onTimePct}%` },
              ].map((m) => (
                <div key={m.label} className="p-3 rounded-xl bg-[#080d18] border border-slate-700/50">
                  <p className="text-[11px] text-slate-400">{m.label}</p>
                  <p className="text-lg font-semibold text-slate-50 tabular-nums mt-0.5">{m.value}</p>
                </div>
              ))}
            </div>

            <ul className="divide-y divide-slate-800/80 mb-5">
              {myRatings.map((r) => (
                <li key={r.id} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-0.5" aria-label={`${r.stars} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${n <= r.stars ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}`}
                        />
                      ))}
                    </span>
                    <span className="text-[11px] text-slate-500">{nameOf(r.byFactoryId)}</span>
                  </div>
                  {r.comment && <p className="text-[13px] text-slate-200 mt-1.5">{r.comment}</p>}
                </li>
              ))}
            </ul>
          </>
        )}

        <p className="text-xs font-semibold text-slate-300 mb-2">Network leaderboard</p>
        <ul className="space-y-1.5">
          {leaderboard.map(({ factory, rep: r }, i) => (
            <li
              key={factory.id}
              className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-[13px] ${
                factory.id === currentFactory.id
                  ? 'bg-cyan-400/[0.07] border-cyan-400/35'
                  : 'bg-white/[0.02] border-slate-800/80'
              }`}
            >
              <span className="min-w-0 truncate text-slate-100">
                <span className="text-slate-500 tabular-nums mr-2">{i + 1}.</span>
                {factory.name}
              </span>
              <ReliabilityBadge reputation={r} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
