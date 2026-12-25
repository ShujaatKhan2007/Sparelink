import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ShieldCheck,
  Bell,
  AlertTriangle,
  Lock,
  Star,
  Menu,
  X,
  Clock,
  ArrowLeft,
  MapPin,
  PhoneCall,
  QrCode,
  Wallet,
} from 'lucide-react';
import { ApprovalsTab } from './ApprovalsTab';
import {
  AiDraft,
  AppNotification,
  CallLog,
  CompareAnalysis,
  Factory,
  FactoryRating,
  GatePass,
  IdentificationResult,
  OcrResult,
  PartPhoto,
  SparePartRequest,
  WorkspaceTab,
  LegalDocument,
  PaymentTerms,
} from '../types';
import { BrandMark } from './BrandMark';
import { OverviewTab } from './OverviewTab';
import { IdentifyTab } from './IdentifyTab';
import { IncomingTab } from './IncomingTab';
import { CompareTab } from './CompareTab';
import { VerificationTab } from './VerificationTab';
import { RatingsTab } from './RatingsTab';
import { NagpurMapTab } from './NagpurMapTab';
import { CallsTab } from './CallsTab';
import { GatePassTab } from './GatePassTab';
import { NextStepBanner } from './NextStepBanner';
import { NextStep, nextSteps } from '../utils/deal';

interface WorkspaceViewProps {
  wsTab: WorkspaceTab;
  sidebarCollapsed: boolean;
  currentFactory: Factory;
  factories: Factory[];
  photos: PartPhoto[];
  aiDraft: AiDraft;
  requests: SparePartRequest[];
  notifications: AppNotification[];
  callLogs: CallLog[];
  selectedCompareRequestId: string | null;
  selectedCompareResponseId: string | null;
  identification: IdentificationResult | null;
  ocrResults: Record<string, OcrResult>;
  comparisons: Record<string, CompareAnalysis>;
  gatePasses: GatePass[];
  ratings: FactoryRating[];
  onSetIdentification: (result: IdentificationResult | null) => void;
  onSetOcr: (photoId: string, result: OcrResult) => void;
  onSaveComparison: (key: string, analysis: CompareAnalysis) => void;
  onIssueGatePass: (reqId: string, respId: string) => void;
  onViewGatePass: (pass: GatePass) => void;
  onRateGatePass: (passId: string) => void;
  onOpenScanner: () => void;
  onGoLanding: () => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onToggleSidebar: () => void;
  onSwitchFactory: (factoryId: string) => void;
  onMarkAllRead: () => void;
  onClickNotification: (notif: AppNotification) => void;
  onAddPhoto: (photo: PartPhoto) => void;
  onAddSamplePhoto: (quality: 'good' | 'blurry') => void;
  onRemovePhoto: (photoId: string) => void;
  onUpdateDraft: (draft: AiDraft) => void;
  onBroadcast: (draft: AiDraft) => void;
  onRespondToRequest: (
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
  ) => void;
  onSelectComparePair: (reqId: string, respId: string) => void;
  onOpenContact: (reqId: string, respId: string) => void;
  onCallAgentForResponse: (reqId: string, respId: string) => void;
  onCallFactory: (factory: Factory) => void;
  onSubmitDocument: (doc: LegalDocument) => void;
  onDeleteTransaction: (reqId: string) => void;
  onClearCompleted: (reqIds: string[]) => void;
  onUnregisterFactory: () => void;
  onSaveEmail: (email: string) => void;
  onSaveLimit: (limit: number) => void;
  onDecideApproval: (
    reqId: string,
    decision: { status: 'approved' | 'rejected'; terms?: PaymentTerms; advancePct?: number; decidedBy: string; note: string },
  ) => void;
  onGoApprovals: () => void;
  onNotify: (msg: string, tone?: 'info' | 'warning' | 'success') => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  wsTab,
  sidebarCollapsed,
  currentFactory,
  factories,
  photos,
  aiDraft,
  requests: allRequests,
  notifications,
  callLogs,
  selectedCompareRequestId,
  selectedCompareResponseId,
  identification,
  ocrResults,
  comparisons,
  gatePasses: allGatePasses,
  ratings,
  onSetIdentification,
  onSetOcr,
  onSaveComparison,
  onIssueGatePass,
  onViewGatePass,
  onRateGatePass,
  onOpenScanner,
  onGoLanding,
  onNavigateTab,
  onToggleSidebar,
  onSwitchFactory,
  onMarkAllRead,
  onClickNotification,
  onAddPhoto,
  onAddSamplePhoto,
  onRemovePhoto,
  onUpdateDraft,
  onBroadcast,
  onRespondToRequest,
  onSelectComparePair,
  onOpenContact,
  onCallAgentForResponse,
  onCallFactory,
  onSubmitDocument,
  onDeleteTransaction,
  onClearCompleted,
  onUnregisterFactory,
  onSaveEmail,
  onSaveLimit,
  onDecideApproval,
  onNotify,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  // Transactions this factory removed from its history are hidden everywhere.
  const requests = allRequests.filter((r) => !r.hiddenFor?.includes(currentFactory.id));
  const gatePasses = allGatePasses.filter((g) => requests.some((r) => r.id === g.reqId));

  // Each factory only sees its own notifications (legacy ones without an owner show to all)
  const myNotifications = notifications.filter(
    (n) => !n.factoryId || n.factoryId === currentFactory.id,
  );
  const unreadCount = myNotifications.filter((n) => n.unread).length;
  const mySteps = nextSteps(currentFactory, factories, requests, gatePasses);
  const incomingCount = mySteps.filter((s) => s.kind === 'respond').length;
  const pendingApprovalCount = requests.filter(
    (r) => r.requesterId === currentFactory.id && r.approval?.status === 'pending',
  ).length;
  const activePassCount = gatePasses.filter(
    (g) =>
      !g.collectedAt &&
      g.expiresAt > Date.now() &&
      (g.buyerFactoryId === currentFactory.id || g.supplierFactoryId === currentFactory.id),
  ).length;

  const handleNextStep = (step: NextStep) => {
    const pass = step.passId ? gatePasses.find((g) => g.id === step.passId) : undefined;
    switch (step.kind) {
      case 'respond':
        onNavigateTab('incoming');
        break;
      case 'review_offer':
        if (step.respId) onSelectComparePair(step.reqId, step.respId);
        onNavigateTab('compare');
        break;
      case 'show_qr':
        if (pass) onViewGatePass(pass);
        break;
      case 'scan':
        onOpenScanner();
        break;
      case 'rate':
        if (step.passId) onRateGatePass(step.passId);
        break;
    }
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
    isCta?: boolean;
    count?: number;
  }> = [
    {
      id: 'identify',
      label: 'Find Spare Part',
      icon: <Camera className="w-4 h-4 shrink-0" />,
      isCta: true,
    },
    {
      id: 'overview',
      label: 'Overview & Requests',
      icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'map',
      label: 'Nagpur Factory Map',
      icon: <MapPin className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'calls',
      label: 'AI Calling Agent',
      icon: <PhoneCall className="w-4 h-4 shrink-0" />,
      count: callLogs.length > 0 ? callLogs.length : undefined,
    },
    {
      id: 'incoming',
      label: 'Incoming Broadcasts',
      icon: <Bell className="w-4 h-4 shrink-0" />,
      count: incomingCount > 0 ? incomingCount : undefined,
    },
    {
      id: 'compare',
      label: 'AI Side-by-Side Match',
      icon: <AlertTriangle className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'gatepass',
      label: 'Gate Passes',
      icon: <QrCode className="w-4 h-4 shrink-0" />,
      count: activePassCount > 0 ? activePassCount : undefined,
    },
    {
      id: 'ratings',
      label: 'Ratings',
      icon: <Star className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'verification',
      label: 'Verification',
      icon: <Lock className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'approvals',
      label: 'Purchase Approvals',
      icon: <Wallet className="w-4 h-4 shrink-0" />,
      count: pendingApprovalCount > 0 ? pendingApprovalCount : undefined,
    },
  ];

  const handleSelectNav = (tab: WorkspaceTab) => {
    onNavigateTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-slate-700/35 bg-[#080b13]/92 backdrop-blur-md transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[74px]' : 'w-[252px]'
        }`}
      >
        <div className="h-[66px] px-4 flex items-center justify-between border-b border-slate-700/35">
          {!sidebarCollapsed && <BrandMark onClick={onGoLanding} />}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2 rounded-lg text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/50 transition-colors cursor-pointer mx-auto md:mx-0"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="p-3 flex-1 flex flex-col gap-1.5">
          {navItems.map((item) => {
            const active = wsTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center ${
                  sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                } py-2.5 rounded-xl text-[13px] transition-colors cursor-pointer border whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-cyan-400/15 to-blue-500/[0.07] border-cyan-400/35 text-cyan-300 font-semibold'
                    : item.isCta
                      ? 'bg-cyan-400/[0.08] border-cyan-400/25 text-cyan-300 font-medium hover:bg-cyan-400/[0.14] mb-1.5'
                      : 'border-transparent text-slate-300 hover:bg-white/[0.05] hover:text-white font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {item.icon}
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!sidebarCollapsed && item.count !== undefined && (
                  <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/70">
          <button
            type="button"
            onClick={onGoLanding}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center' : 'gap-2 px-3'
            } py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap`}
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Back to Landing</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-[#03050a]/80 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-[264px] h-full bg-[#080b13] border-r border-slate-700/40 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[66px] px-4 flex items-center justify-between border-b border-slate-700/35">
              <BrandMark onClick={onGoLanding} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-slate-300 hover:text-white bg-white/[0.04] border border-slate-700/50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="p-3 flex-1 flex flex-col gap-1.5">
              {navItems.map((item) => {
                const active = wsTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] border cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-cyan-400/15 border-cyan-400/35 text-cyan-300 font-semibold'
                        : item.isCta
                          ? 'bg-cyan-400/[0.08] border-cyan-400/25 text-cyan-300 font-medium mb-1.5'
                          : 'border-transparent text-slate-300 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-[66px] px-4 sm:px-6 border-b border-slate-700/35 bg-[#080b13]/82 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white bg-white/[0.04] border border-slate-700/50 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                currentFactory.verified ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {currentFactory.verified ? (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Clock className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{currentFactory.verified ? 'Verified' : 'Verification Pending'}</span>
            </span>

            <select
              aria-label="Switch active factory"
              value={currentFactory.id}
              onChange={(e) => onSwitchFactory(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#05080f]/85 border border-slate-700/60 text-xs sm:text-[13px] text-slate-100 focus:outline-none focus:border-cyan-400 max-w-[230px] sm:max-w-[320px] truncate cursor-pointer"
            >
              {factories.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.verified ? 'Verified' : 'Pending'})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-100 bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/60 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
              >
                <Bell className="w-3.5 h-3.5 shrink-0 text-slate-300" />
                {unreadCount > 0 && (
                  <span className="font-mono text-cyan-300 font-semibold">{unreadCount}</span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[310px] rounded-xl bg-[#0f1523] border border-cyan-400/30 shadow-[0_20px_44px_rgba(0,0,0,0.65)] overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-100">Notifications</span>
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="divide-y divide-slate-800/70 max-h-72 overflow-y-auto">
                    {myNotifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-400 text-center">No notifications</p>
                    ) : (
                      myNotifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            onClickNotification(n);
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-white/[0.04] transition-colors cursor-pointer ${
                            n.unread ? 'bg-cyan-400/[0.04]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-0.5">
                            <span
                              className={`text-xs font-semibold ${
                                n.unread ? 'text-white' : 'text-slate-300'
                              }`}
                            >
                              {n.title}
                            </span>
                            <span className="text-[10px] text-slate-500 shrink-0 tabular-nums">
                              {n.timeLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 leading-snug">{n.body}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onGoLanding}
              className="hidden sm:inline-flex px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Landing
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1160px] mx-auto px-5 sm:px-7 py-7 pb-12">
          {(wsTab === 'overview' ||
            wsTab === 'incoming' ||
            wsTab === 'compare' ||
            wsTab === 'gatepass') && <NextStepBanner steps={mySteps} onAct={handleNextStep} />}

          {wsTab === 'overview' && (
            <OverviewTab
              currentFactory={currentFactory}
              factories={factories}
              requests={requests}
              gatePasses={gatePasses}
              onNavigateTab={onNavigateTab}
              onCompare={(reqId, respId) => {
                onSelectComparePair(reqId, respId);
                onNavigateTab('compare');
              }}
              onConfirmDeal={onIssueGatePass}
              onViewPass={onViewGatePass}
              onOpenScanner={onOpenScanner}
              onRatePass={onRateGatePass}
              onSwitchFactory={onSwitchFactory}
              onCallAgent={onCallAgentForResponse}
              onDeleteTransaction={onDeleteTransaction}
              onClearCompleted={onClearCompleted}
            />
          )}

          {wsTab === 'map' && (
            <NagpurMapTab
              factories={factories}
              ratings={ratings}
              currentFactory={currentFactory}
              onCallFactory={onCallFactory}
            />
          )}

          {wsTab === 'calls' && (
            <CallsTab
              currentFactory={currentFactory}
              factories={factories}
              callLogs={callLogs}
              onCallFactory={onCallFactory}
            />
          )}

          {wsTab === 'identify' && (
            <IdentifyTab
              currentFactory={currentFactory}
              photos={photos}
              aiDraft={aiDraft}
              identification={identification}
              ocrResults={ocrResults}
              onSetIdentification={onSetIdentification}
              onSetOcr={onSetOcr}
              onAddPhoto={onAddPhoto}
              onAddSamplePhoto={onAddSamplePhoto}
              onRemovePhoto={onRemovePhoto}
              onUpdateDraft={onUpdateDraft}
              onBroadcast={onBroadcast}
              onNotify={onNotify}
            />
          )}

          {wsTab === 'incoming' && (
            <IncomingTab
              currentFactory={currentFactory}
              factories={factories}
              requests={requests}
              gatePasses={gatePasses}
              onSwitchFactory={onSwitchFactory}
              onOpenScanner={onOpenScanner}
              onRespondToRequest={onRespondToRequest}
              onNotify={onNotify}
            />
          )}

          {wsTab === 'compare' && (
            <CompareTab
              currentFactoryId={currentFactory.id}
              onOpenScanner={onOpenScanner}
              requests={requests}
              factories={factories}
              selectedRequestId={selectedCompareRequestId}
              selectedResponseId={selectedCompareResponseId}
              comparisons={comparisons}
              ratings={ratings}
              gatePasses={gatePasses}
              onSaveAnalysis={onSaveComparison}
              onIssueGatePass={onIssueGatePass}
              onViewGatePass={onViewGatePass}
              onNotify={onNotify}
              onSelectPair={onSelectComparePair}
              onOpenContact={onOpenContact}
              onCallAgent={onCallAgentForResponse}
              onNavigateTab={onNavigateTab}
            />
          )}

          {wsTab === 'gatepass' && (
            <GatePassTab
              currentFactory={currentFactory}
              factories={factories}
              requests={requests}
              gatePasses={gatePasses}
              onViewPass={onViewGatePass}
              onOpenScanner={onOpenScanner}
              onRatePass={onRateGatePass}
              onNavigateTab={onNavigateTab}
            />
          )}

          {wsTab === 'ratings' && (
            <RatingsTab currentFactory={currentFactory} factories={factories} ratings={ratings} />
          )}

          {wsTab === 'approvals' && (
            <ApprovalsTab
              currentFactory={currentFactory}
              factories={factories}
              requests={allRequests}
              gatePasses={allGatePasses}
              onSaveLimit={onSaveLimit}
              onDecide={onDecideApproval}
              onCompleteDeal={onIssueGatePass}
            />
          )}

          {wsTab === 'verification' && (
            <VerificationTab
              currentFactory={currentFactory}
              factories={factories}
              ratings={ratings}
              requests={allRequests}
              gatePasses={allGatePasses}
              callLogs={callLogs}
              onSubmitDocument={onSubmitDocument}
              onUnregister={onUnregisterFactory}
              onSaveEmail={onSaveEmail}
            />
          )}
        </main>
      </div>
    </div>
  );
};
