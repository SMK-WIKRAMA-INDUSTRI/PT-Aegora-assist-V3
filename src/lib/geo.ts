/**
 * Geospatial and currency formatting helpers for Level 7 search & map display.
 */

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes the great-circle Haversine distance in kilometers between two coordinates,
 * rounded to one decimal place (e.g. 2.4).
 */
export function calculateDistanceKm(
  lat1: number | null | undefined,
  lng1: number | null | undefined,
  lat2: number | null | undefined,
  lng2: number | null | undefined
): number | null {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return null;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(1));
}

export function formatDistanceLabel(
  distanceKm: number | null,
  destinationName: string,
  locale: 'id' | 'en' = 'en'
): string {
  if (distanceKm === null) {
    return locale === 'en' ? destinationName : destinationName;
  }
  const formattedKm = distanceKm.toFixed(1);
  return locale === 'en'
    ? `${formattedKm} km from ${destinationName} center`
    : `${formattedKm} km dari pusat ${destinationName}`;
}

export function formatIDR(amount: number): string {
  return `IDR ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function formatCompactIDR(amount: number): string {
  if (amount >= 1_000_000) {
    const jt = amount / 1_000_000;
    return `IDR ${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(2).replace(/0$/, '')} Jt`;
  }
  if (amount >= 1_000) {
    return `IDR ${Math.round(amount / 1_000)}K`;
  }
  return formatIDR(amount);
}
