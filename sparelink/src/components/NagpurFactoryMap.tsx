import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ShieldCheck, Clock, MapPin } from 'lucide-react';
import { Factory, FactoryRating } from '../types';
import { computeReputation, Reputation } from '../utils/reputation';
import { verificationStatus } from '../utils/verification';
import { KIND_META, kindOf } from '../utils/business';
import { estimateTravel, formatKm, formatMinutes } from '../utils/distance';
import { geocode, jitter, LatLng, NAGPUR_CENTER } from '../utils/geocode';

interface NagpurFactoryMapProps {
  factories: Factory[];
  ratings?: FactoryRating[];
  currentFactoryId?: string;
  selectedFactoryId?: string | null;
  onSelectFactory?: (factoryId: string | null) => void;
  onCallFactory?: (factory: Factory) => void;
  heightClass?: string;
}

const NO_RATINGS: FactoryRating[] = [];
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function pinColor(f: Factory, isCurrent: boolean) {
  if (isCurrent) return { bg: '#22d3ee', border: '#0e7490' };
  return f.verified ? { bg: '#10b981', border: '#047857' } : { bg: '#f59e0b', border: '#b45309' };
}

function makeIcon(f: Factory, isCurrent: boolean, selected: boolean) {
  const c = pinColor(f, isCurrent);
  const size = selected ? 30 : 24;
  return L.divIcon({
    className: 'sl-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))">
      <path d="M12 1C7.6 1 4 4.5 4 8.8 4 14.6 12 23 12 23s8-8.4 8-14.2C20 4.5 16.4 1 12 1z" fill="${c.bg}" stroke="${c.border}" stroke-width="1.6"/>
      <circle cx="12" cy="9" r="3" fill="#031018" opacity=".85"/></svg>`,
  });
}

const STATUS_BADGE = {
  approved: { label: '✓ Verified by Authority', color: '#047857', bg: '#d1fae5' },
  pending: { label: 'Under Authority Review', color: '#b45309', bg: '#fef3c7' },
  rejected: { label: 'Verification rejected', color: '#b91c1c', bg: '#fee2e2' },
  not_submitted: { label: 'Not verified yet', color: '#475569', bg: '#e2e8f0' },
} as const;

function ratingHtml(rep: Reputation) {
  if (rep.count === 0) {
    return '<p style="font-size:11px;color:#64748b;margin:0 0 6px">☆☆☆☆☆ <span>No ratings yet</span></p>';
  }
  const full = Math.round(rep.avgStars);
  const stars = '★'.repeat(full) + '☆'.repeat(5 - full);
  return `<p style="font-size:12px;margin:0 0 6px;color:#0f172a">
      <span style="color:#f59e0b;letter-spacing:1px">${stars}</span>
      <b>${rep.avgStars.toFixed(1)}</b>
      <span style="color:#64748b">(${rep.count} rating${rep.count === 1 ? '' : 's'})</span>
    </p>
    <p style="font-size:11px;color:#334155;margin:0 0 6px">Reliability <b>${rep.score}/100</b> · ${esc(rep.tier)}<br/>
      On-time ${rep.onTimePct}% · Stock accuracy ${rep.accuracyPct}%</p>`;
}

function popupEl(f: Factory, isCurrent: boolean, rep: Reputation, travel: string | null, onCall?: (f: Factory) => void) {
  const el = document.createElement('div');
  const badge = STATUS_BADGE[verificationStatus(f)];
  const kindMeta = KIND_META[kindOf(f)];
  el.style.cssText = 'font-family:inherit;color:#0f172a;min-width:210px';
  el.innerHTML = `
    <p style="font-weight:600;font-size:13px;line-height:1.3;margin:0 0 4px">${esc(f.name)}</p>
    <p style="font-size:11px;color:#475569;margin:0 0 6px">${esc(f.area)}, ${esc(f.city)}</p>
    <p style="font-size:11px;font-family:ui-monospace,monospace;color:#334155;margin:0 0 6px">
      ${esc(f.regId)}${isCurrent ? '<b style="color:#0e7490"> · Your Plant</b>' : ''}
    </p>
    <p style="margin:0 0 6px"><span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;background:${kindMeta.popup.bg};color:${kindMeta.popup.color};margin-right:4px">${kindMeta.label}</span><span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;background:${badge.bg};color:${badge.color}">${badge.label}</span></p>
    ${travel ? `<p style="font-size:11px;color:#0e7490;margin:0 0 6px"><b>${esc(travel)}</b> from your plant</p>` : ''}
    ${ratingHtml(rep)}
    <p style="font-size:11px;color:#475569;margin:0 0 8px">${esc(f.specialty)}</p>`;
  if (onCall && !isCurrent) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Call Factory Agent';
    btn.style.cssText =
      'width:100%;padding:6px 12px;border-radius:6px;border:0;background:#0f172a;color:#fff;font-size:12px;font-weight:600;cursor:pointer';
    btn.addEventListener('click', () => onCall(f));
    el.appendChild(btn);
  }
  return el;
}

export const NagpurFactoryMap: React.FC<NagpurFactoryMapProps> = ({
  factories,
  ratings = NO_RATINGS,
  currentFactoryId,
  selectedFactoryId: controlledSelected,
  onSelectFactory,
  onCallFactory,
  heightClass = 'h-[460px]',
}) => {
  const selectedIdRef = useRef<string | null>(null);
  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const selectedId = controlledSelected !== undefined ? controlledSelected : internalSelected;
  selectedIdRef.current = selectedId;
  const handleSelect = onSelectFactory || setInternalSelected;

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const fittedRef = useRef('');
  const clearingRef = useRef(false);

  const [locations, setLocations] = useState<Record<string, LatLng>>({});
  const [resolving, setResolving] = useState(false);

  // Keep latest callbacks without re-creating markers on every render.
  const cbRef = useRef({ handleSelect, onCallFactory });
  cbRef.current = { handleSelect, onCallFactory };

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true,
      dragging: true, // drag to move the map in any direction
      doubleClickZoom: false, // a stray double-click should not zoom in
      scrollWheelZoom: false, // enabled only after the map is clicked (see below), so page scrolling never zooms
      touchZoom: true,
    }).setView(
      [NAGPUR_CENTER.lat, NAGPUR_CENTER.lng],
      11,
    );
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      className: 'sl-osm-tiles',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    // Wheel-zoom only while the pointer is on a map the user has clicked into.
    map.on('click focus', () => map.scrollWheelZoom.enable());
    map.on('mouseout blur', () => map.scrollWheelZoom.disable());
    // Container may size after first paint (grid layouts).
    const t = window.setTimeout(() => map.invalidateSize(), 100);
    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersRef.current = {};
    };
  }, []);

  // Resolve factory coordinates (known areas are instant; others use OSM Nominatim).
  const queriesKey = factories.map((f) => `${f.id}:${f.mapQuery}`).join('|');
  useEffect(() => {
    let cancelled = false;
    const pending = factories.filter((f) => !locations[f.id]);
    if (pending.length === 0) return;
    setResolving(true);
    (async () => {
      for (const f of pending) {
        const pos = (await geocode(f.mapQuery)) ?? NAGPUR_CENTER;
        if (cancelled) return;
        setLocations((prev) => ({ ...prev, [f.id]: jitter(f.id, pos) }));
      }
      if (!cancelled) setResolving(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queriesKey]);

  // Draw markers.
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    clearingRef.current = true; // clearing fires 'popupclose'; that must not deselect
    layer.clearLayers();
    clearingRef.current = false;
    markersRef.current = {};
    const home = currentFactoryId ? locations[currentFactoryId] : undefined;
    const travelText = (id: string): string | null => {
      const to = locations[id];
      if (!home || !to || id === currentFactoryId) return null;
      const t = estimateTravel(home, to);
      return `${formatKm(t.km)} · about ${formatMinutes(t.minutes)} by road`;
    };
    for (const f of factories) {
      const pos = locations[f.id];
      if (!pos) continue;
      const isCurrent = currentFactoryId === f.id;
      const marker = L.marker([pos.lat, pos.lng], {
        icon: makeIcon(f, isCurrent, selectedIdRef.current === f.id),
        title: `${f.name} — ${f.area}, ${f.city}`,
        zIndexOffset: selectedIdRef.current === f.id ? 1000 : isCurrent ? 500 : 0,
      });
      marker.bindPopup(() => popupEl(f, isCurrent, computeReputation(ratings, f.id), travelText(f.id), (fac) => cbRef.current.onCallFactory?.(fac)), {
        maxWidth: 280,
      });
      marker.on('click', () => cbRef.current.handleSelect(f.id));
      marker.on('popupclose', () => {
        if (!clearingRef.current && selectedIdRef.current === f.id) cbRef.current.handleSelect(null);
      });
      marker.addTo(layer);
      markersRef.current[f.id] = marker;
    }
  }, [factories, ratings, locations, currentFactoryId]);

  // Highlight the selected pin without rebuilding markers (rebuilding would close the open popup).
  useEffect(() => {
    for (const f of factories) {
      const m = markersRef.current[f.id];
      if (!m) continue;
      const isCurrent = currentFactoryId === f.id;
      m.setIcon(makeIcon(f, isCurrent, selectedId === f.id));
      m.setZIndexOffset(selectedId === f.id ? 1000 : isCurrent ? 500 : 0);
    }
  }, [selectedId, factories, locations, currentFactoryId]);

  // Fit bounds when the resolved set changes.
  useEffect(() => {
    const map = mapRef.current;
    const entries = factories.filter((f) => locations[f.id]);
    if (!map || entries.length === 0) return;
    const sig = entries.map((f) => f.id).sort().join(',');
    if (fittedRef.current === sig) return;
    fittedRef.current = sig;
    const pts = entries.map((f) => [locations[f.id].lat, locations[f.id].lng] as [number, number]);
    if (pts.length === 1) map.setView(pts[0], 13);
    else map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 13 });
  }, [factories, locations]);

  // Pan to and open the selected factory.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!selectedId) {
      map.closePopup();
      return;
    }
    const m = markersRef.current[selectedId];
    if (!m) return;
    // Keep the user's zoom level and position; only open the popup (Leaflet nudges the map
    // just enough to show it) and recentre if the pin is outside the visible area.
    if (!map.getBounds().contains(m.getLatLng())) map.panTo(m.getLatLng());
    if (!m.isPopupOpen()) m.openPopup();
    // Re-run only when the selection changes or its marker first appears, not on every data refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, Boolean(selectedId && locations[selectedId])]);

  return (
    <div className="space-y-2.5">
      <div
        className={`relative ${heightClass} w-full rounded-2xl overflow-hidden border border-slate-700/50 bg-[#070b13] shadow-[0_18px_42px_rgba(0,0,0,0.45)]`}
      >
        <div ref={containerRef} className="absolute inset-0 z-0" />
        {resolving && (
          <div className="absolute bottom-8 left-3 max-w-md px-3 py-2 rounded-lg bg-[#0b0f19]/92 border border-slate-700/70 backdrop-blur-md text-xs text-slate-200 flex items-center gap-2 pointer-events-none z-[1000]">
            <MapPin className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span>Locating registered Nagpur MIDC factories...</span>
          </div>
        )}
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
