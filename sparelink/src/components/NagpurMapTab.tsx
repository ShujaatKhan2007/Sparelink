import React, { useState } from 'react';
import { PhoneCall, ShieldCheck, Clock, MapPin } from 'lucide-react';
import { Factory, FactoryRating } from '../types';
import { NagpurFactoryMap } from './NagpurFactoryMap';
import { KindBadge } from './KindBadge';
import { TravelEstimate } from './TravelEstimate';

interface NagpurMapTabProps {
  factories: Factory[];
  ratings: FactoryRating[];
  currentFactory: Factory;
  onCallFactory: (factory: Factory) => void;
}

export const NagpurMapTab: React.FC<NagpurMapTabProps> = ({
  factories,
  ratings,
  currentFactory,
  onCallFactory,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    factories.find((f) => f.id !== currentFactory.id)?.id || factories[0]?.id || null,
  );
  const [filterMode, setFilterMode] = useState<'all' | 'verified'>('all');

  const visibleFactories =
    filterMode === 'verified' ? factories.filter((f) => f.verified) : factories;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-50">Nagpur Factory Map</h1>
          <p className="text-[13px] text-slate-400 mt-1">
            Live locations of registered factories, dealers and repair shops across Hingna, Butibori, Kalmeshwar,
            and MIHAN industrial corridors in Nagpur.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#090e19] border border-slate-800/80 self-start">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filterMode === 'all' ? 'bg-white/10 text-slate-50' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({factories.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('verified')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filterMode === 'verified'
                ? 'bg-white/10 text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Verified ({factories.filter((f) => f.verified).length})
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
        <NagpurFactoryMap
          factories={visibleFactories}
          ratings={ratings}
          currentFactoryId={currentFactory.id}
          selectedFactoryId={selectedId}
          onSelectFactory={setSelectedId}
          onCallFactory={onCallFactory}
          heightClass="h-[520px]"
        />

        <aside className="glass-panel rounded-2xl p-4 flex flex-col max-h-[560px]">
          <div className="pb-3 mb-3 border-b border-slate-800/80 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">Registered Businesses</h2>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {visibleFactories.length} shown
            </span>
          </div>

          <div className="space-y-2.5 overflow-y-auto pr-1">
            {visibleFactories.map((factory) => {
              const isSelected = selectedId === factory.id;
              const isSelf = factory.id === currentFactory.id;

              return (
                <div
                  key={factory.id}
                  onClick={() => setSelectedId(factory.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(factory.id);
                    }
                  }}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-400/[0.08] border-cyan-400/45'
                      : 'bg-[#080d18]/80 border-slate-800/90 hover:border-slate-600/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold text-slate-100 leading-snug">
                      {factory.name}
                    </span>
                    <KindBadge factory={factory} className="shrink-0 mt-0.5" />
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                    <MapPin className="w-3 h-3 text-cyan-400/80 shrink-0" />
                    <span className="truncate">
                      {factory.area}, {factory.city}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-2.5 tabular-nums">
                    <span className="font-mono">{factory.regId}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        factory.verified ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {factory.verified ? (
                        <ShieldCheck className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {factory.verified ? 'Verified' : 'Pending'}
                    </span>
                  </div>

                  {!isSelf && (
                    <div className="mb-2.5">
                      <TravelEstimate from={currentFactory} to={factory} />
                    </div>
                  )}

                  {isSelf ? (
                    <span className="text-[11px] font-medium text-cyan-300">
                      Active Workspace Plant
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCallFactory(factory);
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                      <span>Call via AI Agent</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
