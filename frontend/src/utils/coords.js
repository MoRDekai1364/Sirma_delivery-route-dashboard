export const BULGARIA_BOUNDS = { lonMin: 22.3, lonMax: 28.6, latMin: 41.2, latMax: 44.2 };

export const BULGARIA_MAP_BOUNDS = [
  [BULGARIA_BOUNDS.latMin, BULGARIA_BOUNDS.lonMin],
  [BULGARIA_BOUNDS.latMax, BULGARIA_BOUNDS.lonMax],
];

export function toLatLng(x, y) {
  const lon = BULGARIA_BOUNDS.lonMin + (x / 100) * (BULGARIA_BOUNDS.lonMax - BULGARIA_BOUNDS.lonMin);
  const lat = BULGARIA_BOUNDS.latMin + (y / 100) * (BULGARIA_BOUNDS.latMax - BULGARIA_BOUNDS.latMin);
  return [lat, lon];
}

export function fromLatLng(lat, lon) {
  const x = ((lon - BULGARIA_BOUNDS.lonMin) / (BULGARIA_BOUNDS.lonMax - BULGARIA_BOUNDS.lonMin)) * 100;
  const y = ((lat - BULGARIA_BOUNDS.latMin) / (BULGARIA_BOUNDS.latMax - BULGARIA_BOUNDS.latMin)) * 100;
  return { x, y };
}
