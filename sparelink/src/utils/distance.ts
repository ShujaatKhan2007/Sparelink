import { Factory } from '../types';
import { geocode, jitter, LatLng, NAGPUR_CENTER } from './geocode';

/** Same coordinates the map uses, so distances always agree with the pins. */
export async function factoryPosition(f: Factory): Promise<LatLng> {
  const pos = (await geocode(f.mapQuery)) ?? NAGPUR_CENTER;
  return jitter(f.id, pos);
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface TravelEstimate {
  /** Estimated road distance */
  km: number;
  minutes: number;
}

// Straight-line distance understates road distance; 1.35 is a common urban/industrial factor.
const ROAD_FACTOR = 1.35;
const AVG_SPEED_KMH = 30; // trucks and pickups on MIDC / highway mix

export function estimateTravel(a: LatLng, b: LatLng): TravelEstimate {
  const km = Math.max(0.5, haversineKm(a, b) * ROAD_FACTOR);
  const minutes = Math.max(5, Math.round(((km / AVG_SPEED_KMH) * 60) / 5) * 5);
  return { km, minutes };
}

export function formatKm(km: number): string {
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
