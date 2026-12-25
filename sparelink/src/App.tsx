import { useEffect, useState, useCallback, useRef } from 'react';
import {
  AiDraft,
  AppNotification,
  AppState,
  CallLog,
  CompareAnalysis,
  BusinessKind,
  Factory,
  FactoryRating,
  GatePass,
  IdentificationResult,
  OcrResult,
  PartPhoto,
  WorkspaceTab,
  LegalDocument,
  PaymentTerms,
} from './types';
import { formatRupees } from './utils/urgency';
import { ASSETS, loadState, saveState } from './store/initialState';
import { LandingView } from './components/LandingView';
import { AuthView } from './components/AuthView';
import { WorkspaceView } from './components/WorkspaceView';
import { ContactModal } from './components/ContactModal';
import { CallingAgentModal } from './components/CallingAgentModal';
import { Toast } from './components/Toast';
import { GatePassModal } from './components/GatePassModal';
import { GatePassVerify } from './components/GatePassVerify';
import { RateFactoryModal } from './components/RateFactoryModal';
import { ScanVerifyModal } from './components/ScanVerifyModal';
import { AuthorityView } from './components/AuthorityView';
import { sendEmailAlert } from './utils/notifyEmail';
import { useCloudSync } from './cloud/useCloudSync';
import { removeFactoryFromCloud, saveDocumentToCloud, saveFactoryEmail } from './cloud/cloudApi';
import { CloudStatusPill } from './components/CloudStatusPill';
import { KIND_META } from './utils/business';

interface ActiveCallConfig {
  targetFactory: Factory;
  partName: string;
  requestedModel: string;
  requestedDims: string;
  offeredModel: string;
  offeredDims: string;
  notes?: string;
  reqId?: string;
  respId?: string;
}

function facName(state: AppState, id: string): string {
  return state.factories.find((f) => f.id === id)?.name || 'The factory';
}


/** Removes one transaction for one factory: the buyer deletes it for everyone, anyone else just hides it. */
function removeTransaction(prev: AppState, reqId: string, me: string): AppState {
  const req = prev.requests.find((r) => r.id === reqId);
  if (!req) return prev;

  if (req.requesterId !== me) {
    // Supplier side: hide for me only. A deal still in progress cannot be hidden.
    const inProgress = prev.gatePasses.some((g) => g.reqId === reqId && !g.collectedAt);
    if (inProgress) return prev;
    return {
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === reqId ? { ...r, hiddenFor: [...(r.hiddenFor || []), me] } : r,
      ),
    };
  }

  const passes = prev.gatePasses.filter((g) => g.reqId === reqId);
  const cancelled = passes.filter((g) => !g.collectedAt);
  const comparisons = Object.fromEntries(
    Object.entries(prev.comparisons).filter(([k]) => !k.startsWith(`${reqId}::`)),
  );
  return {
    ...prev,
    requests: prev.requests.filter((r) => r.id !== reqId),
    gatePasses: prev.gatePasses.filter((g) => g.reqId !== reqId),
    comparisons,
    selectedCompareRequestId: prev.selectedCompareRequestId === reqId ? null : prev.selectedCompareRequestId,
    selectedCompareResponseId: prev.selectedCompareRequestId === reqId ? null : prev.selectedCompareResponseId,
    notifications: [
      ...cancelled.map((g) => ({
        id: `n-${Date.now()}-c-${g.id}`,
        title: `Deal cancelled: ${g.partModel}`,
        body: `${facName(prev, me)} deleted this transaction, so the gate pass ${g.id} is no longer valid.`,
        unread: true,
        tab: 'overview' as WorkspaceTab,
        timeLabel: 'Just now',
        factoryId: g.supplierFactoryId,
      })),
      ...prev.notifications,
    ],
  };
}

/** Everything that belongs to a factory is removed when it unregisters. */
function removeFactory(prev: AppState, id: string): AppState {
  const fac = prev.factories.find((f) => f.id === id);
  if (!fac) return prev;
  const removedReqIds = new Set(prev.requests.filter((r) => r.requesterId === id).map((r) => r.id));
  const touched = prev.gatePasses.filter(
    (g) => g.buyerFactoryId === id || g.supplierFactoryId === id || removedReqIds.has(g.reqId),
  );
  const notices = touched
    .filter((g) => !g.collectedAt)
    .map((g) => ({
      id: `n-${Date.now()}-u-${g.id}`,
      title: `Deal cancelled: ${g.partModel}`,
      body: `${fac.name} left the SpareLink network, so gate pass ${g.id} is no longer valid.`,
      unread: true,
      tab: 'overview' as WorkspaceTab,
      timeLabel: 'Just now',
      factoryId: g.buyerFactoryId === id ? g.supplierFactoryId : g.buyerFactoryId,
    }))
    .filter((n) => n.factoryId !== id);
  const remaining = prev.factories.filter((f) => f.id !== id);
  return {
    ...prev,
    factories: remaining,
    currentFactoryId: remaining[0]?.id ?? '',
    view: 'auth',
    authMode: remaining.length > 0 ? 'login' : 'register',
    wsTab: 'overview',
    requests: prev.requests
      .filter((r) => !removedReqIds.has(r.id))
      .map((r) => ({
        ...r,
        responses: r.responses.filter((x) => x.factoryId !== id),
        notifiedFactoryIds: r.notifiedFactoryIds?.filter((x) => x !== id),
        hiddenFor: r.hiddenFor?.filter((x) => x !== id),
      })),
    gatePasses: prev.gatePasses.filter((g) => !touched.includes(g)),
    callLogs: prev.callLogs.filter((c) => c.callerFactoryId !== id && c.targetFactoryId !== id),
    ratings: prev.ratings.filter((r) => r.factoryId !== id),
    comparisons: Object.fromEntries(
      Object.entries(prev.comparisons).filter(([k]) => !removedReqIds.has(k.split('::')[0])),
    ),
    selectedCompareRequestId: null,
    selectedCompareResponseId: null,
    notifications: [...notices, ...prev.notifications.filter((n) => n.factoryId !== id)],
  };
}

function MainApp() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [toast, setToast] = useState<{
    message: string;
    tone: 'info' | 'warning' | 'success';
  } | null>(null);
  const [contactTarget, setContactTarget] = useState<{
    reqId: string;
    respId: string;
  } | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCallConfig | null>(null);
  const [gatePassView, setGatePassView] = useState<{
    mode: 'issue' | 'view';
    reqId: string;
    respId: string;
    passId?: string;
  } | null>(null);
  const [ratingPassId, setRatingPassId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const cloud = useCloudSync(state, setState);
  const [gateTimedOut, setGateTimedOut] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setGateTimedOut(true), 6000);
    return () => window.clearTimeout(t);
  }, []);


  const showToast = useCallback(
    (message: string, tone: 'info' | 'warning' | 'success' = 'info') => {
      setToast({ message, tone });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3600);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const currentFactory =
    state.factories.find((f) => f.id === state.currentFactoryId) || state.factories[0];

  const handleGoWorkspace = (tab: WorkspaceTab) => {
    setState((prev) => ({ ...prev, view: 'workspace', wsTab: tab }));
  };

  const handleSelectFactory = (factoryId: string) => {
    setState((prev) => ({
      ...prev,
      currentFactoryId: factoryId,
      view: 'workspace',
      wsTab: 'overview',
    }));
  };

  const handleRegisterFactory = (data: {
    kind: BusinessKind;
    name: string;
    area: string;
    city: string;
    regId: string;
    email: string;
    document: LegalDocument;
  }) => {
    const cityName = data.city.trim() || 'Nagpur';
    const newFactory: Factory = {
      id: `fac-${Date.now()}`,
      name: data.name,
      area: data.area,
      city: cityName,
      regId: data.regId,
      email: data.email,
      kind: data.kind,
      verified: false,
      mapQuery: `${data.area}, ${cityName}, Maharashtra, India`,
      maskedDesk: 'SpareLink Relay · Pending',
      agentVoice: 'Puck',
      specialty: KIND_META[data.kind].specialty,
      verification: { status: 'pending', ...data.document, submittedAt: Date.now() },
    };
    void saveFactoryEmail(newFactory.id, data.email);
    void saveDocumentToCloud(newFactory.id, data.document.docDataUrl ?? '').then((ok) => {
      if (!ok) showToast('Could not store the document online. Please re-submit it from the Verification tab.', 'warning');
    });
    setState((prev) => ({
      ...prev,
      factories: [...prev.factories, newFactory],
      currentFactoryId: newFactory.id,
      view: 'workspace',
      wsTab: 'verification',
    }));
    showToast('Document submitted. The SpareLink authority will review it.', 'success');
  };

  const handleAddPhoto = (photo: PartPhoto) => {
    setState((prev) => ({ ...prev, photos: [...prev.photos, photo] }));
  };

  const handleAddSamplePhoto = (quality: 'good' | 'blurry') => {
    if (quality === 'blurry') {
      const sample: PartPhoto = {
        id: `p-${Date.now()}`,
        label: 'LowLight_Blurry_Part.jpg',
        imageUrl: ASSETS.bearingBlurry,
        quality: 'warning',
        reason:
          'Motion blur & low exposure detected around stamped model code. Upload a clearer, well-lit photo.',
      };
      setState((prev) => ({ ...prev, photos: [...prev.photos, sample] }));
      showToast('Photo quality warning: Blurry or dark image detected', 'warning');
    } else {
      setState((prev) => {
        const nextNum = prev.photos.length + 1;
        const sample: PartPhoto = {
          id: `p-${Date.now()}`,
          label: `Sharp_Nameplate_${nextNum}.jpg`,
          imageUrl: nextNum % 2 === 0 ? ASSETS.bearingCore : ASSETS.bearingHousing,
          quality: 'good',
          reason: 'High clarity · Stamped marking legible',
        };
        return { ...prev, photos: [...prev.photos, sample] };
      });
      showToast('Sample photo added. Press "Identify with AI" to read it.', 'success');
    }
  };

  const handleRemovePhoto = (photoId: string) => {
    setState((prev) => ({
      ...prev,
      photos: prev.photos.filter((p) => p.id !== photoId),
    }));
  };

  const handleUpdateDraft = (draft: AiDraft) => {
    setState((prev) => ({ ...prev, aiDraft: draft }));
  };

  const handleBroadcast = (draft: AiDraft) => {
    const firstGoodPhoto = state.photos.find((p) => p.quality === 'good') || state.photos[0];
    const reqId = `req-${Date.now()}`;
    const recipients = state.factories.filter((f) => f.verified && f.id !== currentFactory.id);
    const broadcastCount = recipients.length;
    const stamp = Date.now();
    const urgency = draft.urgency ?? 'planned';
    const downtimeCost =
      urgency === 'line_stopped' && (draft.downtimeCostPerHour ?? 0) > 0 ? Math.round(draft.downtimeCostPerHour as number) : undefined;
    const tag = urgency === 'line_stopped' ? 'LINE STOPPED: ' : urgency === 'today' ? 'URGENT: ' : '';
    recipients.forEach((f) =>
      sendEmailAlert('new_request', f, {
        part: draft.partName.trim(),
        model: draft.model.trim(),
        dims: draft.dimensions.trim(),
        area: currentFactory.area,
        urgency,
      }),
    );

    setState((prev) => ({
      ...prev,
      aiDraft: { ...draft, confirmed: true, urgency: 'planned', downtimeCostPerHour: undefined },
      requests: [
        {
          id: reqId,
          requesterId: currentFactory.id,
          partName: draft.partName.trim() || 'Deep Groove Ball Bearing',
          brand: draft.brand.trim() || 'SKF',
          model: draft.model.trim() || 'SKF 6205',
          dimensions: draft.dimensions.trim(),
          notes: draft.notes?.trim(),
          photoLabel: firstGoodPhoto?.label || 'Uploaded_Part.jpg',
          photoUrl: firstGoodPhoto?.imageUrl || ASSETS.bearingCore,
          status: 'Broadcasted to Verified Factories',
          broadcastCount,
          notifiedFactoryIds: recipients.map((f) => f.id),
          createdAt: 'Just now',
          createdAtMs: stamp,
          urgency,
          downtimeCostPerHour: downtimeCost,
          responses: [],
        },
        ...prev.requests,
      ],
      notifications: [
        // every other verified factory is told about the request
        ...recipients.map((f) => ({
          id: `n-${stamp}-${f.id}`,
          title: `${tag}New request: ${draft.model.trim() || 'SKF 6205'}`,
          body: `${currentFactory.area} needs ${draft.partName.trim() || 'a spare part'}${
            urgency === 'line_stopped' ? ' and its production line is stopped' : urgency === 'today' ? ' today' : ''
          }. Open Incoming Broadcasts to respond.`,
          unread: true,
          tab: 'incoming' as WorkspaceTab,
          timeLabel: 'Just now',
          factoryId: f.id,
        })),
        {
          id: `n-${stamp}-self`,
          title: `Request sent: ${draft.model.trim() || 'SKF 6205'}`,
          body: `${broadcastCount} verified factories have been notified. You will be alerted when one offers the part.`,
          unread: false,
          tab: 'overview' as WorkspaceTab,
          timeLabel: 'Just now',
          factoryId: currentFactory.id,
        },
        ...prev.notifications,
      ],
      wsTab: 'overview',
    }));
    showToast(`Request sent. ${broadcastCount} factories notified.`, 'success');
  };

  const handleRespondToRequest = (
    reqId: string,
    payload: {
      model: string;
      dimensions: string;
      partName: string;
      photoLabel: string;
      photoUrl: string;
      price: number;
      askTerms: PaymentTerms;
      askAdvancePct: number;
    },
  ) => {
    const respId = `resp-${Date.now()}`;
    const target = state.requests.find((r) => r.id === reqId);
    if (!target || target.responses.some((x) => x.factoryId === currentFactory.id)) {
      showToast('You have already responded to this request.', 'info');
      return;
    }
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === reqId
          ? {
              ...r,
              status: 'Response Received',
              responses: [
                {
                  id: respId,
                  factoryId: currentFactory.id,
                  partName: payload.partName,
                  brand: r.brand,
                  model: payload.model,
                  dimensions: payload.dimensions,
                  photoLabel: payload.photoLabel,
                  photoUrl: payload.photoUrl,
                  availableConfirmed: true,
                  contactStatus: 'Not Requested',
                  submittedAt: 'Just now',
                  price: payload.price,
                  askTerms: payload.askTerms,
                  askAdvancePct: payload.askAdvancePct,
                },
                ...r.responses,
              ],
            }
          : r,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          title: `Offer received: ${payload.model}`,
          body: `${currentFactory.name} (${currentFactory.area}) has the part. Review it and confirm the deal.`,
          unread: true,
          tab: 'compare',
          timeLabel: 'Just now',
          factoryId: target.requesterId,
        },
        ...prev.notifications,
      ],
      selectedCompareRequestId: reqId,
      selectedCompareResponseId: respId,
    }));
    sendEmailAlert('offer_received', state.factories.find((f) => f.id === target.requesterId), {
      part: target.partName,
      model: payload.model,
      supplier: `${currentFactory.name} (${currentFactory.area})`,
    });
    showToast('Offer sent. The buyer has been notified.', 'success');
  };

  const handleConfirmContact = (reqId: string, respId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === reqId
          ? {
              ...r,
              responses: r.responses.map((resp) =>
                resp.id === respId
                  ? {
                      ...resp,
                      contactStatus: 'SpareLink Team Notified',
                      contactNote: note,
                    }
                  : resp,
              ),
            }
          : r,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          title: 'SpareLink Mediation Requested',
          body: 'Operations team notified to contact the responding Nagpur factory privately.',
          unread: true,
          tab: 'compare',
          timeLabel: 'Just now',
          factoryId: prev.currentFactoryId,
        },
        ...prev.notifications,
      ],
    }));
    setContactTarget(null);
    showToast('SpareLink team notified. They will contact the factory owner privately.', 'success');
  };

  const handleCallAgentForResponse = (reqId: string, respId: string) => {
    const req = state.requests.find((r) => r.id === reqId);
    const resp = req?.responses.find((x) => x.id === respId);
    const targetFac = resp ? state.factories.find((f) => f.id === resp.factoryId) : null;
    if (!req || !resp || !targetFac) return;

    setContactTarget(null);
    setActiveCall({
      targetFactory: targetFac,
      partName: req.partName,
      requestedModel: req.model,
      requestedDims: req.dimensions,
      offeredModel: resp.model,
      offeredDims: resp.dimensions,
      notes: req.notes,
      reqId,
      respId,
    });
  };

  const handleCallFactory = (factory: Factory) => {
    const activeReq = state.requests[0];
    setActiveCall({
      targetFactory: factory,
      partName: activeReq?.partName || state.aiDraft.partName,
      requestedModel: activeReq?.model || state.aiDraft.model,
      requestedDims: activeReq?.dimensions || state.aiDraft.dimensions,
      offeredModel: activeReq?.model ? `${activeReq.model}-2RS` : state.aiDraft.model,
      offeredDims: activeReq?.dimensions || state.aiDraft.dimensions,
      notes: activeReq?.notes || state.aiDraft.notes,
    });
  };

  const handleSaveCallLog = (log: CallLog) => {
    setState((prev) => ({
      ...prev,
      callLogs: [log, ...prev.callLogs],
      requests:
        activeCall?.reqId && activeCall?.respId
          ? prev.requests.map((r) =>
              r.id === activeCall.reqId
                ? {
                    ...r,
                    responses: r.responses.map((resp) =>
                      resp.id === activeCall.respId
                        ? { ...resp, contactStatus: 'SpareLink Team Notified' }
                        : resp,
                    ),
                  }
                : r,
            )
          : prev.requests,
      notifications: [
        {
          id: `n-${Date.now()}`,
          title: 'AI Factory Call Logged',
          body: `Call summary saved for ${
            prev.factories.find((f) => f.id === log.targetFactoryId)?.name || 'factory'
          }.`,
          unread: true,
          tab: 'calls',
          timeLabel: 'Just now',
          factoryId: prev.currentFactoryId,
        },
        ...prev.notifications,
      ],
    }));
    showToast('AI call completed and saved to call logs', 'success');
  };

  const handleDeleteTransaction = (reqId: string) => {
    setState((prev) => removeTransaction(prev, reqId, prev.currentFactoryId));
    showToast('Transaction deleted', 'success');
  };

  const handleClearCompleted = (reqIds: string[]) => {
    setState((prev) => reqIds.reduce((acc, id) => removeTransaction(acc, id, prev.currentFactoryId), prev));
    showToast(`${reqIds.length} completed transaction${reqIds.length === 1 ? '' : 's'} cleared`, 'success');
  };

  const handleUnregisterFactory = () => {
    void removeFactoryFromCloud(state.currentFactoryId);
    setState((prev) => removeFactory(prev, prev.currentFactoryId));
    showToast('Factory unregistered. Its data was deleted.', 'success');
  };

  // Factory (re)submits its legal document for the authority to review.
  const handleSaveEmail = (email: string) => {
    void saveFactoryEmail(state.currentFactoryId, email);
    setState((prev) => ({
      ...prev,
      factories: prev.factories.map((f) => (f.id === prev.currentFactoryId ? { ...f, email } : f)),
    }));
    showToast('Alert email saved.', 'success');
  };

  // The buyer's price is above the emergency limit: ask the company's own authority to decide.
  const handleRequestApproval = (reqId: string, respId: string) => {
    const req = state.requests.find((r) => r.id === reqId);
    const resp = req?.responses.find((x) => x.id === respId);
    if (!req || !resp) return;
    const supplier = state.factories.find((f) => f.id === resp.factoryId);
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === reqId
          ? { ...r, approval: { respId, price: resp.price ?? 0, status: 'pending' as const, requestedAt: Date.now() } }
          : r,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          title: 'Purchase waiting for approval',
          body: `${resp.model} costs ${formatRupees(resp.price ?? 0)}, above your emergency limit. The authority must decide how to pay.`,
          unread: true,
          tab: 'approvals' as const,
          timeLabel: 'Just now',
          factoryId: req.requesterId,
        },
        ...prev.notifications,
      ],
    }));
    sendEmailAlert('approval_needed', state.factories.find((f) => f.id === req.requesterId), {
      part: req.partName,
      model: resp.model,
      supplier: supplier ? `${supplier.name} (${supplier.area})` : undefined,
      price: formatRupees(resp.price ?? 0),
      urgency: req.urgency ?? 'planned',
    });
    showToast('Sent to your authority. Open the Approvals tab to decide.', 'success');
  };

  const handleDecideApproval = (
    reqId: string,
    decision: { status: 'approved' | 'rejected'; terms?: PaymentTerms; advancePct?: number; decidedBy: string; note: string },
  ) => {
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === reqId && r.approval
          ? { ...r, approval: { ...r.approval, ...decision, decidedAt: Date.now() } }
          : r,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          title: decision.status === 'approved' ? 'Purchase approved' : 'Purchase rejected',
          body:
            decision.status === 'approved'
              ? `${decision.decidedBy} approved it. Open Gate Passes or Compare to complete the deal.`
              : `${decision.decidedBy} did not approve it${decision.note ? `: ${decision.note}` : '.'}`,
          unread: true,
          tab: 'approvals' as const,
          timeLabel: 'Just now',
          factoryId: prev.requests.find((r) => r.id === reqId)?.requesterId,
        },
        ...prev.notifications,
      ],
    }));
    showToast(decision.status === 'approved' ? 'Approved. The buyer can now complete the deal.' : 'Purchase rejected.', decision.status === 'approved' ? 'success' : 'info');
  };

  const handleSaveLimit = (limit: number) => {
    setState((prev) => ({
      ...prev,
      factories: prev.factories.map((f) => (f.id === prev.currentFactoryId ? { ...f, emergencyLimit: limit || undefined } : f)),
    }));
    showToast(limit ? 'Emergency limit saved.' : 'Emergency limit removed.', 'success');
  };

  const handleSubmitDocument = (doc: LegalDocument) => {
    void saveDocumentToCloud(state.currentFactoryId, doc.docDataUrl ?? '').then((ok) => {
      if (!ok) showToast('Could not store the document online. Please try again.', 'warning');
    });
    setState((prev) => ({
      ...prev,
      factories: prev.factories.map((f) =>
        f.id === prev.currentFactoryId
          ? { ...f, verification: { status: 'pending', ...doc, submittedAt: Date.now() } }
          : f,
      ),
    }));
    showToast('Document submitted. The SpareLink authority will review it.', 'success');
  };

  // Called by the authority portal after the server accepted a logged-in decision.
  const handleAuthorityDecision = (
    factoryId: string,
    decision: 'approved' | 'rejected',
    note: string,
    stamp: { ref: string; at: number },
  ) => {
    sendEmailAlert('verification', state.factories.find((f) => f.id === factoryId), { decision, note });
    setState((prev) => ({
      ...prev,
      factories: prev.factories.map((f) =>
        f.id === factoryId
          ? {
              ...f,
              verified: decision === 'approved',
              maskedDesk:
                decision === 'approved' ? `SpareLink Relay · ${f.area.split(' ')[0]}` : f.maskedDesk,
              verification: {
                ...(f.verification || { status: 'pending' }),
                status: decision,
                reviewedAt: stamp.at,
                reviewNote: note || undefined,
                reviewRef: stamp.ref,
              },
            }
          : f,
      ),
      notifications: [
        {
          id: `n-${stamp.at}-v`,
          title: decision === 'approved' ? 'Factory verified' : 'Document rejected',
          body:
            decision === 'approved'
              ? 'The SpareLink authority approved your document. You can now send and answer requests.'
              : `The authority could not approve your document: ${note}`,
          unread: true,
          tab: 'verification' as WorkspaceTab,
          timeLabel: 'Just now',
          factoryId,
        },
        ...prev.notifications,
      ],
    }));
  };

  const handleSetIdentification = (result: IdentificationResult | null) => {
    setState((prev) => ({ ...prev, identification: result }));
  };

  const handleSetOcr = (photoId: string, result: OcrResult) => {
    setState((prev) => ({ ...prev, ocrResults: { ...prev.ocrResults, [photoId]: result } }));
  };

  const handleSaveComparison = (key: string, analysis: CompareAnalysis) => {
    setState((prev) => ({ ...prev, comparisons: { ...prev.comparisons, [key]: analysis } }));
  };

  const handleGatePassIssued = (pass: GatePass) => {
    sendEmailAlert('deal_confirmed', state.factories.find((f) => f.id === pass.supplierFactoryId), {
      part: pass.partName,
      model: pass.partModel,
      buyer: state.factories.find((f) => f.id === pass.buyerFactoryId)?.name,
      pickup: pass.pickupPerson,
      vehicle: pass.vehicle,
    });
    setState((prev) => ({
      ...prev,
      gatePasses: [pass, ...prev.gatePasses],
      notifications: [
        {
          id: `n-${Date.now()}-s`,
          title: `Deal confirmed: ${pass.partModel}`,
          body: `${facName(prev, pass.buyerFactoryId)} will collect ${pass.partModel} × ${pass.quantity} (${pass.pickupPerson}). Scan their QR before handing it over.`,
          unread: true,
          tab: 'gatepass',
          timeLabel: 'Just now',
          factoryId: pass.supplierFactoryId,
        },
        {
          id: `n-${Date.now()}-b`,
          title: `Deal confirmed: QR ${pass.id} ready`,
          body: `Show this QR at ${facName(prev, pass.supplierFactoryId)} to collect ${pass.partModel}.`,
          unread: false,
          tab: 'gatepass',
          timeLabel: 'Just now',
          factoryId: pass.buyerFactoryId,
        },
        ...prev.notifications,
      ],
    }));
  };

  const handleCollectGatePass = (passId: string) => {
    const done = state.gatePasses.find((g) => g.id === passId);
    if (done && !done.collectedAt) {
      sendEmailAlert('handed_over', state.factories.find((f) => f.id === done.buyerFactoryId), {
        part: done.partName,
        model: done.partModel,
        supplier: state.factories.find((f) => f.id === done.supplierFactoryId)?.name,
      });
    }
    setState((prev) => {
      const pass = prev.gatePasses.find((g) => g.id === passId);
      if (!pass || pass.collectedAt) return prev;
      return {
        ...prev,
        gatePasses: prev.gatePasses.map((g) =>
          g.id === passId ? { ...g, collectedAt: Date.now() } : g,
        ),
        notifications: [
          {
            id: `n-${Date.now()}-h`,
            title: `Part handed over: ${pass.partModel}`,
            body: `${facName(prev, pass.supplierFactoryId)} verified your QR and released the part. Please rate the supplier.`,
            unread: true,
            tab: 'gatepass' as WorkspaceTab,
            timeLabel: 'Just now',
            factoryId: pass.buyerFactoryId,
          },
          ...prev.notifications,
        ],
      };
    });
  };

  const handleSubmitRating = (
    data: Pick<FactoryRating, 'stars' | 'accuracy' | 'onTime' | 'comment'>,
  ) => {
    const pass = state.gatePasses.find((g) => g.id === ratingPassId);
    if (!pass) {
      setRatingPassId(null);
      return;
    }
    const rating: FactoryRating = {
      id: `rt-${Date.now()}`,
      factoryId: pass.supplierFactoryId,
      byFactoryId: pass.buyerFactoryId,
      passId: pass.id,
      createdAt: Date.now(),
      ...data,
    };
    setState((prev) => ({
      ...prev,
      ratings: [rating, ...prev.ratings],
      gatePasses: prev.gatePasses.map((g) => (g.id === pass.id ? { ...g, rated: true } : g)),
    }));
    setRatingPassId(null);
    showToast('Thanks. Your rating updates the supplier reliability score.', 'success');
  };

  const handleClickNotification = (notif: AppNotification) => {
    setState((prev) => ({
      ...prev,
      wsTab: notif.tab,
      notifications: prev.notifications.map((n) =>
        n.id === notif.id ? { ...n, unread: false } : n,
      ),
    }));
  };

  const contactReq = contactTarget
    ? state.requests.find((r) => r.id === contactTarget.reqId) || null
    : null;
  const contactResp =
    contactReq && contactTarget
      ? contactReq.responses.find((x) => x.id === contactTarget.respId) || null
      : null;
  const contactFac = contactResp
    ? state.factories.find((f) => f.id === contactResp.factoryId) || null
    : null;

  const gpReq = gatePassView
    ? state.requests.find((r) => r.id === gatePassView.reqId) || null
    : null;
  const gpResp =
    gpReq && gatePassView ? gpReq.responses.find((x) => x.id === gatePassView.respId) || null : null;
  const gpSupplier = gpResp ? state.factories.find((f) => f.id === gpResp.factoryId) || null : null;
  const gpBuyer = gpReq ? state.factories.find((f) => f.id === gpReq.requesterId) || null : null;
  const gpPass =
    gatePassView?.passId ? state.gatePasses.find((g) => g.id === gatePassView.passId) || null : null;

  const ratingPass = ratingPassId ? state.gatePasses.find((g) => g.id === ratingPassId) || null : null;
  const ratingSupplier = ratingPass
    ? state.factories.find((f) => f.id === ratingPass.supplierFactoryId) || null
    : null;

  if (!cloud.ready && !gateTimedOut) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-300">
        <div className="flex items-center gap-3">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-600 border-t-emerald-400" />
          Connecting to the SpareLink network…
        </div>
      </div>
    );
  }

  return (
    <>
      <CloudStatusPill status={cloud.status} />
      <div className="ambient-backdrop" aria-hidden="true" />
      <div className="grid-backdrop" aria-hidden="true" />

      <div className="relative z-10 min-h-screen">
        {state.view === 'landing' && (
          <LandingView
            factories={state.factories}
            ratings={state.ratings}
            onGoAuth={() => setState((prev) => ({ ...prev, view: 'auth' }))}
            onGoAuthority={() => setState((prev) => ({ ...prev, view: 'authority' }))}
            onGoWorkspace={handleGoWorkspace}
          />
        )}

        {state.view === 'auth' && (
          <AuthView
            authMode={state.authMode}
            factories={state.factories}
            onSetAuthMode={(mode) => setState((prev) => ({ ...prev, authMode: mode }))}
            onSelectFactory={handleSelectFactory}
            onRegisterFactory={handleRegisterFactory}
            onBackLanding={() => setState((prev) => ({ ...prev, view: 'landing' }))}
            onGoAuthority={() => setState((prev) => ({ ...prev, view: 'authority' }))}
          />
        )}

        {state.view === 'authority' && (
          <AuthorityView
            factories={state.factories}
            requests={state.requests}
            gatePasses={state.gatePasses}
            onDecision={handleAuthorityDecision}
            onExit={() => setState((prev) => ({ ...prev, view: 'landing' }))}
          />
        )}

        {state.view === 'workspace' && currentFactory && (
          <WorkspaceView
            wsTab={state.wsTab}
            sidebarCollapsed={state.sidebarCollapsed}
            currentFactory={currentFactory}
            factories={state.factories}
            photos={state.photos}
            aiDraft={state.aiDraft}
            requests={state.requests}
            notifications={state.notifications}
            callLogs={state.callLogs}
            selectedCompareRequestId={state.selectedCompareRequestId}
            selectedCompareResponseId={state.selectedCompareResponseId}
            identification={state.identification}
            ocrResults={state.ocrResults}
            comparisons={state.comparisons}
            gatePasses={state.gatePasses}
            ratings={state.ratings}
            onSetIdentification={handleSetIdentification}
            onSetOcr={handleSetOcr}
            onSaveComparison={handleSaveComparison}
            onIssueGatePass={(reqId, respId) =>
              setGatePassView({ mode: 'issue', reqId, respId })
            }
            onViewGatePass={(pass) =>
              setGatePassView({
                mode: 'view',
                reqId: pass.reqId,
                respId: pass.respId,
                passId: pass.id,
              })
            }
            onRateGatePass={setRatingPassId}
            onOpenScanner={() => setScannerOpen(true)}
            onGoLanding={() => setState((prev) => ({ ...prev, view: 'landing' }))}
            onNavigateTab={(tab) => setState((prev) => ({ ...prev, wsTab: tab }))}
            onToggleSidebar={() =>
              setState((prev) => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }))
            }
            onSwitchFactory={(factoryId) =>
              setState((prev) => ({ ...prev, currentFactoryId: factoryId }))
            }
            onMarkAllRead={() =>
              setState((prev) => ({
                ...prev,
                notifications: prev.notifications.map((n) =>
                  !n.factoryId || n.factoryId === prev.currentFactoryId ? { ...n, unread: false } : n,
                ),
              }))
            }
            onClickNotification={handleClickNotification}
            onAddPhoto={handleAddPhoto}
            onAddSamplePhoto={handleAddSamplePhoto}
            onRemovePhoto={handleRemovePhoto}
            onUpdateDraft={handleUpdateDraft}
            onBroadcast={handleBroadcast}
            onRespondToRequest={handleRespondToRequest}
            onSelectComparePair={(reqId, respId) =>
              setState((prev) => ({
                ...prev,
                selectedCompareRequestId: reqId,
                selectedCompareResponseId: respId,
              }))
            }
            onOpenContact={(reqId, respId) => setContactTarget({ reqId, respId })}
            onCallAgentForResponse={handleCallAgentForResponse}
            onCallFactory={handleCallFactory}
            onSubmitDocument={handleSubmitDocument}
            onDeleteTransaction={handleDeleteTransaction}
            onClearCompleted={handleClearCompleted}
            onUnregisterFactory={handleUnregisterFactory}
            onSaveEmail={handleSaveEmail}
            onSaveLimit={handleSaveLimit}
            onDecideApproval={handleDecideApproval}
            onGoApprovals={() => setState((prev) => ({ ...prev, wsTab: 'approvals' }))}
            onNotify={showToast}
          />
        )}
      </div>

      <ContactModal
        isOpen={Boolean(contactTarget)}
        request={contactReq}
        response={contactResp}
        targetFactory={contactFac}
        onClose={() => setContactTarget(null)}
        onConfirm={handleConfirmContact}
        onCallAgent={handleCallAgentForResponse}
      />

      {currentFactory && (
      <CallingAgentModal
        isOpen={Boolean(activeCall)}
        callerFactory={currentFactory}
        targetFactory={activeCall?.targetFactory || null}
        partName={activeCall?.partName || state.aiDraft.partName}
        requestedModel={activeCall?.requestedModel || state.aiDraft.model}
        requestedDims={activeCall?.requestedDims || state.aiDraft.dimensions}
        offeredModel={activeCall?.offeredModel || state.aiDraft.model}
        offeredDims={activeCall?.offeredDims || state.aiDraft.dimensions}
        notes={activeCall?.notes}
        onClose={() => setActiveCall(null)}
        onSaveCallLog={handleSaveCallLog}
      />
      )}

      <GatePassModal
        isOpen={Boolean(gatePassView)}
        mode={gatePassView?.mode || 'issue'}
        request={gpReq}
        response={gpResp}
        supplier={gpSupplier}
        buyer={gpBuyer}
        pass={gpPass}
        onClose={() => setGatePassView(null)}
        onIssued={handleGatePassIssued}
        onRequestApproval={handleRequestApproval}
        onOpenApprovals={() => {
          setGatePassView(null);
          setState((prev) => ({ ...prev, wsTab: 'approvals' }));
        }}
      />

      {currentFactory && (
      <ScanVerifyModal
        isOpen={scannerOpen}
        currentFactory={currentFactory}
        factories={state.factories}
        gatePasses={state.gatePasses}
        onHandover={handleCollectGatePass}
        onClose={() => setScannerOpen(false)}
      />
      )}

      <RateFactoryModal
        isOpen={Boolean(ratingPass)}
        supplier={ratingSupplier}
        partModel={ratingPass?.partModel || ''}
        onClose={() => setRatingPassId(null)}
        onSubmit={handleSubmitRating}
      />

      <Toast
        message={toast?.message || null}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />
    </>
  );
}

export default function App() {
  // A guard scanning a gate-pass QR lands on /?gp=TOKEN: show the public verification page
  const gpToken =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('gp') : null;
  if (gpToken) {
    return (
      <>
        <div className="ambient-backdrop" aria-hidden="true" />
        <div className="grid-backdrop" aria-hidden="true" />
        <GatePassVerify token={gpToken} />
      </>
    );
  }
  return <MainApp />;
}
