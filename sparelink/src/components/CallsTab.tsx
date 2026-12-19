import React, { useState } from 'react';
import { PhoneCall, Clock, CheckCircle2, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { CallLog, Factory } from '../types';

interface CallsTabProps {
  currentFactory: Factory;
  factories: Factory[];
  callLogs: CallLog[];
  onCallFactory: (factory: Factory) => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CallsTab: React.FC<CallsTabProps> = ({
  currentFactory,
  factories,
  callLogs,
  onCallFactory,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(callLogs[0]?.id || null);

  const callableFactories = factories.filter((f) => f.id !== currentFactory.id);
  const getFactory = (id: string) => factories.find((f) => f.id === id);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">AI Calling Agent</h1>
        <p className="text-[13px] text-slate-400 mt-1">
          Reach any registered Nagpur factory through a voice-enabled AI representative acting on
          that factory&apos;s behalf—keeping phone numbers private.
        </p>
      </div>

      {/* Quick Dial Directory */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6 mb-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-semibold text-slate-50">Call a Nagpur Factory Desk</h2>
          <span className="text-xs text-slate-400 tabular-nums">
            Voice + live transcript · {callableFactories.length} desks available
          </span>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {callableFactories.map((factory) => (
            <div
              key={factory.id}
              className="p-4 rounded-xl bg-[#080d18]/85 border border-slate-800/90 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-semibold text-sm text-slate-100 leading-snug">
                    {factory.name}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-1.5">
                  {factory.area}, {factory.city}
                </p>
                <p className="text-[11px] text-slate-500 mb-2">{factory.specialty}</p>
                <div className="text-[11px] inline-flex items-center gap-1.5 font-medium">
                  {factory.verified ? (
                    <span className="text-emerald-400 inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Verified Desk
                    </span>
                  ) : (
                    <span className="text-amber-400 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Pending Verification
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onCallFactory(factory)}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
              >
                <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                <span>Start AI Call</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Call Transcripts & Summaries */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-semibold text-slate-50">Recent Call Logs &amp; Summaries</h2>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {callLogs.length} recorded
          </span>
        </div>

        {callLogs.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center border border-slate-800/70 rounded-xl bg-[#070b13]/60">
            No calls completed yet. Select any Nagpur factory above to start a voice call with its
            AI representative.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {callLogs.map((log) => {
              const target = getFactory(log.targetFactoryId);
              const isExpanded = expandedId === log.id;
              return (
                <article key={log.id} className="py-4 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : log.id)}
                    className="w-full text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100">
                          {target?.name || 'Registered Factory'}
                        </span>
                        <span className="font-mono text-xs text-cyan-300">{log.partModel}</span>
                        {log.summary && (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {log.summary.availabilityStatus}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                        {target ? `${target.area}, ${target.city}` : 'Nagpur'} ·{' '}
                        {formatDuration(log.durationSec)} · Ended {log.endedAt} ·{' '}
                        {log.messages.length} exchanges
                      </p>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-4 space-y-3 pl-1">
                      {log.summary && (
                        <div className="p-3.5 rounded-xl bg-[#080d18] border border-slate-700/50 text-xs space-y-2">
                          <div className="flex flex-wrap gap-x-5 gap-y-1">
                            <span>
                              <span className="text-slate-400">Model: </span>
                              <span className="font-mono text-slate-100">
                                {log.summary.confirmedModel}
                              </span>
                            </span>
                            <span>
                              <span className="text-slate-400">Pickup: </span>
                              <span className="text-slate-100">{log.summary.estimatedPickup}</span>
                            </span>
                          </div>
                          <p className="text-cyan-300">
                            Next step: {log.summary.recommendedAction}
                          </p>
                        </div>
                      )}

                      <div className="space-y-2 max-h-56 overflow-y-auto pr-2">
                        {log.messages.map((m) => (
                          <div key={m.id} className="text-xs leading-relaxed">
                            <span
                              className={`font-semibold ${
                                m.role === 'agent' ? 'text-cyan-300' : 'text-slate-200'
                              }`}
                            >
                              {m.role === 'agent' ? 'Factory Agent' : 'Caller'} ({m.timestamp}):
                            </span>{' '}
                            <span className="text-slate-300">{m.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
