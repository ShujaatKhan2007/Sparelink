import React, { useState } from 'react';
import { AlertEmailCard } from './AlertEmailCard';
import { EmergencyLimitCard } from './EmergencyLimitCard';
import { ShieldCheck, Clock, CheckCircle2, FileText, XCircle, Trash2 } from 'lucide-react';
import { Factory, FactoryRating, GatePass, LegalDocument, SparePartRequest, CallLog } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { DocumentUpload } from './DocumentUpload';
import { docTypeLabel, formatBytes, verificationStatus } from '../utils/verification';
import { formatDateTime } from '../utils/gatepass';

interface VerificationTabProps {
  currentFactory: Factory;
  factories: Factory[];
  ratings: FactoryRating[];
  requests: SparePartRequest[];
  gatePasses: GatePass[];
  callLogs: CallLog[];
  onSubmitDocument: (doc: LegalDocument) => void;
  onUnregister: () => void;
  onSaveEmail: (email: string) => void;
  onSaveLimit: (limit: number) => void;
}

export const VerificationTab: React.FC<VerificationTabProps> = ({
  currentFactory,
  ratings,
  requests,
  gatePasses,
  callLogs,
  onSubmitDocument,
  onUnregister,
  onSaveEmail,
  onSaveLimit,
}) => {
  const [draftDoc, setDraftDoc] = useState<LegalDocument | null>(null);
  const [unregisterOpen, setUnregisterOpen] = useState(false);
  const me = currentFactory.id;
  const myPasses = gatePasses.filter((g) => g.buyerFactoryId === me || g.supplierFactoryId === me);
  const impact = {
    requests: requests.filter((r) => r.requesterId === me).length,
    offers: requests.filter((r) => r.responses.some((x) => x.factoryId === me)).length,
    passes: myPasses.length,
    activeDeals: myPasses.filter((g) => !g.collectedAt).length,
    ratings: ratings.filter((r) => r.factoryId === me).length,
    calls: callLogs.filter((c) => c.callerFactoryId === me || c.targetFactoryId === me).length,
  };
  const status = verificationStatus(currentFactory);
  const v = currentFactory.verification;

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

      <AlertEmailCard factory={currentFactory} onSave={onSaveEmail} />
      <EmergencyLimitCard factory={currentFactory} onSave={onSaveLimit} />

      {/* Unregister */}
      <section className="glass-panel rounded-2xl p-6 max-w-2xl mt-6 border-red-500/25">
        <h2 className="text-base font-semibold text-slate-50">Unregister this factory</h2>
        <p className="text-sm text-slate-400 mt-1 leading-relaxed">
          Leave the SpareLink network. {currentFactory.name} disappears from the map and from other factories&apos;
          lists, and its requests, offers, gate passes, call logs and ratings are deleted. This cannot be undone.
        </p>
        <button
          type="button"
          onClick={() => setUnregisterOpen(true)}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-red-200 bg-red-500/10 hover:bg-red-500/20 border border-red-500/40 cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="w-4 h-4" />
          Unregister factory
        </button>
      </section>

      <ConfirmDialog
        isOpen={unregisterOpen}
        title={`Unregister ${currentFactory.name}?`}
        confirmLabel="Unregister factory"
        requireText={currentFactory.name}
        onCancel={() => setUnregisterOpen(false)}
        onConfirm={() => {
          setUnregisterOpen(false);
          onUnregister();
        }}
      >
        <p>This will permanently delete:</p>
        <ul className="list-disc pl-5 space-y-0.5 text-slate-200">
          <li>
            {impact.requests} request{impact.requests === 1 ? '' : 's'} you sent and {impact.offers} offer
            {impact.offers === 1 ? '' : 's'} you made
          </li>
          <li>
            {impact.passes} gate pass{impact.passes === 1 ? '' : 'es'}
            {impact.activeDeals > 0 && (
              <span className="text-amber-300">
                {' '}
                ({impact.activeDeals} deal{impact.activeDeals === 1 ? '' : 's'} in progress will be cancelled and
                the other factory told)
              </span>
            )}
          </li>
          <li>
            {impact.ratings} rating{impact.ratings === 1 ? '' : 's'} you received and {impact.calls} call log
            {impact.calls === 1 ? '' : 's'}
          </li>
        </ul>
      </ConfirmDialog>
    </div>
  );
};
