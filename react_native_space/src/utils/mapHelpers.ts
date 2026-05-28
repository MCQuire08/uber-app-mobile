import type { LatLng } from '../types/trip.types';

export function interpolateCoordinates(
  from: LatLng,
  to: LatLng,
  fraction: number,
): LatLng {
  const lat = from.latitude + (to.latitude - from.latitude) * fraction;
  const lng = from.longitude + (to.longitude - from.longitude) * fraction;
  return { latitude: lat, longitude: lng };
}

export function calculateDistance(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const calc =
    sinDLat * sinDLat +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(calc), Math.sqrt(1 - calc));
  return R * c;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function formatCoordinate(lat: number, lng: number): string {
  return `${lat?.toFixed?.(4) ?? '0'}, ${lng?.toFixed?.(4) ?? '0'}`;
}

export function getRegionForCoordinates(points: LatLng[]) {
  const safePoints = points?.filter((p) => p?.latitude != null && p?.longitude != null) ?? [];
  if (safePoints.length === 0) {
    return { latitude: 9.9281, longitude: -84.0907, latitudeDelta: 0.05, longitudeDelta: 0.05 };
  }

  let minLat = safePoints[0]!.latitude;
  let maxLat = safePoints[0]!.latitude;
  let minLng = safePoints[0]!.longitude;
  let maxLng = safePoints[0]!.longitude;

  for (const p of safePoints) {
    minLat = Math.min(minLat, p.latitude);
    maxLat = Math.max(maxLat, p.latitude);
    minLng = Math.min(minLng, p.longitude);
    maxLng = Math.max(maxLng, p.longitude);
  }

  const midLat = (minLat + maxLat) / 2;
  const midLng = (minLng + maxLng) / 2;
  const deltaLat = Math.max((maxLat - minLat) * 1.5, 0.01);
  const deltaLng = Math.max((maxLng - minLng) * 1.5, 0.01);

  return {
    latitude: midLat,
    longitude: midLng,
    latitudeDelta: deltaLat,
    longitudeDelta: deltaLng,
  };
}
