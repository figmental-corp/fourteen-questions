const EARTH_RADIUS_MILES = 3958.8;

export type Point = { lat: number; lng: number };

/** Great-circle distance in miles between two points (haversine). */
export function distanceMiles(a: Point, b: Point): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * D-24: two people see each other only when EACH is within the OTHER's travel radius,
 * i.e. the distance is within the smaller of the two radii.
 */
export function withinMutualRadius(
  a: Point & { radiusMiles: number },
  b: Point & { radiusMiles: number },
): boolean {
  return distanceMiles(a, b) <= Math.min(a.radiusMiles, b.radiusMiles);
}

/** Midpoint used to center first-meetup venue suggestions (fine at metro scale). */
export function midpoint(a: Point, b: Point): Point {
  return { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
}
