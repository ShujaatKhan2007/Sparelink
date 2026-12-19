import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { PhoneCall, ShieldCheck, Clock, MapPin, AlertCircle } from 'lucide-react';
import { Factory } from '../types';

interface ResolvedLocation {
  lat: number;
  lng: number;
  formattedAddress?: string;
}

interface NagpurFactoryMapProps {
  factories: Factory[];
  currentFactoryId?: string;
  selectedFactoryId?: string | null;
  onSelectFactory?: (factoryId: string | null) => void;
  onCallFactory?: (factory: Factory) => void;
  heightClass?: string;
}

// Neutral default viewport centered on Nagpur, Maharashtra, India
const NAGPUR_DEFAULT_CENTER = { lat: 21.1458, lng: 79.0882 };

interface FactoryMarkerProps {
  factory: Factory;
  position: ResolvedLocation;
  isSelected: boolean;
  isCurrent: boolean;
  onSelect: () => void;
  onCloseInfo: () => void;
  onCallFactory?: (factory: Factory) => void;
}

const FactoryMarkerItem: React.FC<FactoryMarkerProps> = ({
  factory,
  position,
  isSelected,
  isCurrent,
  onSelect,
  onCloseInfo,
  onCallFactory,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const pinColors = isCurrent
    ? { background: '#22d3ee', borderColor: '#0e7490', glyphColor: '#031018' }
    : factory.verified
      ? { background: '#10b981', borderColor: '#047857', glyphColor: '#03140c' }
      : { background: '#f59e0b', borderColor: '#b45309', glyphColor: '#160e02' };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: position.lat, lng: position.lng }}
        title={`${factory.name} — ${factory.area}, ${factory.city}`}
        onClick={onSelect}
        zIndex={isSelected ? 40 : isCurrent ? 30 : 10}
      >
        <Pin
          background={pinColors.background}
          borderColor={pinColors.borderColor}
          glyphColor={pinColors.glyphColor}
          scale={isSelected ? 1.25 : 1.05}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onCloseInfo} maxWidth={280}>
          <div className="p-1 text-slate-900 font-sans">
            <div className="flex items-start justify-between gap-2 mb-1">
              <p className="font-semibold text-[13px] leading-snug text-slate-900">
                {factory.name}
              </p>
            </div>
            <p className="text-[11px] text-slate-600 mb-1.5">
              {position.formattedAddress || `${factory.area}, ${factory.city}`}
            </p>
            <div className="text-[11px] font-mono text-slate-700 mb-2 tabular-nums">
              {factory.regId} ·{' '}
              <span
                className={
                  factory.verified
                    ? 'text-emerald-700 font-semibold'
                    : 'text-amber-700 font-semibold'
                }
              >
                {factory.verified ? 'Verified' : 'Pending'}
              </span>
              {isCurrent && <span className="text-cyan-700 font-semibold"> · Your Plant</span>}
            </div>
            <p className="text-[11px] text-slate-600 mb-2.5">{factory.specialty}</p>
            {onCallFactory && !isCurrent && (
              <button
                type="button"
                onClick={() => onCallFactory(factory)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Call Factory Agent</span>
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface MapInnerProps {
  factories: Factory[];
  currentFactoryId?: string;
  selectedFactoryId: string | null;
  onSelectFactory: (factoryId: string | null) => void;
  onCallFactory?: (factory: Factory) => void;
}

const NagpurMapInner: React.FC<MapInnerProps> = ({
  factories,
  currentFactoryId,
  selectedFactoryId,
  onSelectFactory,
  onCallFactory,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  // Use plain Record instead of native Map to avoid shadowing the imported Map component
  const [locations, setLocations] = useState<Record<string, ResolvedLocation>>({});
  const [resolving, setResolving] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const resolvedKeysRef = useRef<Record<string, boolean>>({});
  const inFlightRef = useRef<Record<string, boolean>>({});
  const fittedKeyRef = useRef<string>('');

  const queriesKey = factories.map((f) => `${f.id}:${f.mapQuery}`).join('|');

  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;

    const pending = factories.filter(
      (f) => !resolvedKeysRef.current[f.id] && !inFlightRef.current[f.id],
    );
    if (pending.length === 0) return;

    setResolving(true);
    setLookupError(null);

    Promise.all(
      pending.map(async (factory) => {
        inFlightRef.current[factory.id] = true;
        try {
          const { places } = await placesLib.Place.searchByText({
            textQuery: factory.mapQuery,
            fields: ['displayName', 'formattedAddress', 'location'],
            maxResultCount: 1,
            region: 'IN',
            language: 'en',
          });
          const match = places?.[0];
          if (match?.location) {
            return {
              id: factory.id,
              loc: {
                lat: match.location.lat(),
                lng: match.location.lng(),
                formattedAddress: match.formattedAddress || `${factory.area}, ${factory.city}`,
              },
            };
          }
          return null;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (
            msg.includes('RESOURCE_EXHAUSTED') ||
            msg.includes('OVER_QUERY_LIMIT') ||
            msg.includes('429')
          ) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          if (!cancelled) {
            setLookupError(
              'Some Nagpur factory locations could not be resolved right now. Please check your connection or API quota.',
            );
          }
          return null;
        } finally {
          resolvedKeysRef.current[factory.id] = true;
          inFlightRef.current[factory.id] = false;
        }
      }),
    )
      .then((results) => {
        if (cancelled) return;
        const updates: Record<string, ResolvedLocation> = {};
        let foundAny = false;
        for (const r of results) {
          if (r) {
            updates[r.id] = r.loc;
            foundAny = true;
          }
        }
        if (foundAny) {
          setLocations((prev) => ({ ...prev, ...updates }));
        }
      })
      .finally(() => {
        if (!cancelled) setResolving(false);
      });

    return () => {
      cancelled = true;
    };
    // Depend only on primitive queriesKey and placesLib
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placesLib, queriesKey]);

  // Fit bounds once resolved locations arrive for this set of factories
  useEffect(() => {
    if (!map) return;
    const resolvedEntries = Object.entries(locations);
    if (resolvedEntries.length === 0) return;

    const sig = resolvedEntries.map(([id]) => id).sort().join(',');
    if (fittedKeyRef.current === sig) return;
    fittedKeyRef.current = sig;

    const bounds = new google.maps.LatLngBounds();
    for (const [, pos] of resolvedEntries) {
      bounds.extend({ lat: pos.lat, lng: pos.lng });
    }
    if (resolvedEntries.length === 1) {
      map.setCenter(resolvedEntries[0][1]);
      map.setZoom(13);
    } else {
      map.fitBounds(bounds, { top: 56, right: 48, bottom: 48, left: 48 });
    }
  }, [map, locations]);

  // Smoothly pan when user selects a factory from the list
  useEffect(() => {
    if (!map || !selectedFactoryId) return;
    const loc = locations[selectedFactoryId];
    if (loc) {
      map.panTo({ lat: loc.lat, lng: loc.lng });
      if ((map.getZoom() ?? 11) < 12) {
        map.setZoom(12);
      }
    }
  }, [map, selectedFactoryId, locations]);

  const handleCloseInfo = useCallback(() => {
    onSelectFactory(null);
  }, [onSelectFactory]);

  return (
    <>
      <Map
        defaultCenter={NAGPUR_DEFAULT_CENTER}
        defaultZoom={11}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {factories.map((factory) => {
          const loc = locations[factory.id];
          if (!loc) return null;
          return (
            <FactoryMarkerItem
              key={factory.id}
              factory={factory}
              position={loc}
              isSelected={selectedFactoryId === factory.id}
              isCurrent={currentFactoryId === factory.id}
              onSelect={() => onSelectFactory(factory.id)}
              onCloseInfo={handleCloseInfo}
              onCallFactory={onCallFactory}
            />
          );
        })}
      </Map>

      {(resolving || lookupError) && (
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto max-w-md px-3 py-2 rounded-lg bg-[#0b0f19]/92 border border-slate-700/70 backdrop-blur-md text-xs text-slate-200 flex items-center gap-2 pointer-events-none z-10">
          {lookupError ? (
            <>
              <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{lookupError}</span>
            </>
          ) : (
            <>
              <MapPin className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span>Locating registered Nagpur MIDC factories...</span>
            </>
          )}
        </div>
      )}
    </>
  );
};

export const NagpurFactoryMap: React.FC<NagpurFactoryMapProps> = ({
  factories,
  currentFactoryId,
  selectedFactoryId: controlledSelected,
  onSelectFactory,
  onCallFactory,
  heightClass = 'h-[460px]',
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [internalSelected, setInternalSelected] = useState<string | null>(null);

  const selectedId =
    controlledSelected !== undefined ? controlledSelected : internalSelected;
  const handleSelect = onSelectFactory || setInternalSelected;

  if (!apiKey) {
    return (
      <div
        className={`relative ${heightClass} w-full rounded-2xl border border-slate-700/60 bg-[#080d18] flex flex-col items-center justify-center p-6 text-center`}
      >
        <MapPin className="w-8 h-8 text-cyan-400/70 mb-3" />
        <p className="text-sm font-semibold text-slate-100 mb-1">
          Google Maps API key not configured
        </p>
        <p className="text-xs text-slate-400 max-w-sm">
          Add <span className="font-mono text-slate-200">VITE_GOOGLE_MAPS_API_KEY</span> in
          Settings &gt; Secrets to load the live Nagpur factory map.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div
        className={`relative ${heightClass} w-full rounded-2xl overflow-hidden border border-slate-700/50 bg-[#070b13] shadow-[0_18px_42px_rgba(0,0,0,0.45)]`}
      >
        <APIProvider apiKey={apiKey} language="en" region="IN" libraries={['places', 'marker']}>
          <NagpurMapInner
            factories={factories}
            currentFactoryId={currentFactoryId}
            selectedFactoryId={selectedId}
            onSelectFactory={handleSelect}
            onCallFactory={onCallFactory}
          />
        </APIProvider>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400 px-1">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
            Your Active Plant
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Verified Nagpur Factory
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            Verification Pending
          </span>
        </div>
        <span className="tabular-nums">
          Nagpur MIDC Network · {factories.length} registered plants
        </span>
      </div>
    </div>
  );
};
