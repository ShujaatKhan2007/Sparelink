import { useEffect, useState, useCallback, useRef } from 'react';
import {
  AiDraft,
  AppNotification,
  AppState,
  CallLog,
  CompareAnalysis,
  Factory,
  FactoryRating,
  GatePass,
  IdentificationResult,
  OcrResult,
  PartPhoto,
  WorkspaceTab,
} from './types';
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

function MainApp() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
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
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  // Listen for Tier-1/Tier-2 Google Maps Platform quota exhaustion events
  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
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
    name: string;
    area: string;
    city: string;
    regId: string;
  }) => {
    const cityName = data.city.trim() || 'Nagpur';
    const newFactory: Factory = {
      id: `fac-${Date.now()}`,
      name: data.name,
      area: data.area,
      city: cityName,
      regId: data.regId,
      verified: false,
      mapQuery: `${data.area}, ${cityName}, Maharashtra, India`,
      maskedDesk: 'SpareLink Relay · Pending',
      agentVoice: 'Puck',
      specialty: 'General Industrial Components',
    };
    setState((prev) => ({
      ...prev,
      factories: [...prev.factories, newFactory],
      currentFactoryId: newFactory.id,
      view: 'workspace',
      wsTab: 'verification',
    }));
    showToast('Factory registered in Nagpur network — Verification Pending', 'warning');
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
    const broadcastCount = state.factories.filter(
      (f) => f.verified && f.id !== currentFactory.id,
    ).length;

    setState((prev) => ({
      ...prev,
      aiDraft: { ...draft, confirmed: true },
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
          createdAt: 'Just now',
          responses: [],
        },
        ...prev.requests,
      ],
      notifications: [
        {
          id: `n-${Date.now()}`,
          title: `Broadcasted ${draft.model}`,
          body: `Sent to ${broadcastCount} verified Nagpur factories. Awaiting part photos.`,
          unread: true,
          tab: 'overview',
          timeLabel: 'Just now',
        },
        ...prev.notifications,
      ],
      wsTab: 'overview',
    }));
    showToast('Request confirmed & broadcasted to verified Nagpur factories', 'success');
  };

  const handleRespondToRequest = (
    reqId: string,
    payload: {
      model: string;
      dimensions: string;
      partName: string;
      photoLabel: string;
      photoUrl: string;
    },
  ) => {
    const respId = `resp-${Date.now()}`;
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
                },
                ...r.responses,
              ],
            }
          : r,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          title: 'Available Part Uploaded',
          body: `${currentFactory.name} responded with ${payload.model}.`,
          unread: true,
          tab: 'compare',
          timeLabel: 'Just now',
        },
        ...prev.notifications,
      ],
      selectedCompareRequestId: reqId,
      selectedCompareResponseId: respId,
      wsTab: 'compare',
    }));
    showToast('Available part photo uploaded & availability confirmed', 'success');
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
        },
        ...prev.notifications,
      ],
    }));
    showToast('AI call completed and saved to call logs', 'success');
  };

  const handleApproveVerification = () => {
    setState((prev) => ({
      ...prev,
      factories: prev.factories.map((f) =>
        f.id === prev.currentFactoryId
          ? {
              ...f,
              verified: true,
              maskedDesk: `SpareLink Relay · ${f.area.split(' ')[0]}`,
            }
          : f,
      ),
    }));
    showToast('Factory verification approved!', 'success');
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
    setState((prev) => ({
      ...prev,
      gatePasses: [pass, ...prev.gatePasses],
      notifications: [
        {
          id: `n-${Date.now()}`,
          title: `Gate pass ${pass.id} issued`,
          body: `${pass.partModel} × ${pass.quantity} for ${pass.pickupPerson}.`,
          unread: true,
          tab: 'gatepass',
          timeLabel: 'Just now',
        },
        ...prev.notifications,
      ],
    }));
    showToast(`Gate pass ${pass.id} created`, 'success');
  };

  const handleCollectGatePass = (passId: string) => {
    setState((prev) => ({
      ...prev,
      gatePasses: prev.gatePasses.map((g) =>
        g.id === passId ? { ...g, collectedAt: Date.now() } : g,
      ),
    }));
    showToast('Pickup recorded. How did the supplier do?', 'success');
    setRatingPassId(passId);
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

  return (
    <>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="ambient-backdrop" aria-hidden="true" />
      <div className="grid-backdrop" aria-hidden="true" />

      <div className="relative z-10 min-h-screen">
        {state.view === 'landing' && (
          <LandingView
            factories={state.factories}
            onGoAuth={() => setState((prev) => ({ ...prev, view: 'auth' }))}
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
          />
        )}

        {state.view === 'workspace' && (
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
            onCollectGatePass={handleCollectGatePass}
            onRateGatePass={setRatingPassId}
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
                notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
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
            onApproveVerification={handleApproveVerification}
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
      />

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
