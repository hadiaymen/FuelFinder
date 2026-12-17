// Leaflet loader — shared by CampusMap (location selection) and the
// Order Tracking map card. Leaflet is NOT bundled: the ~145 KB library
// would break the per-chunk size limit the Vercel upload flow imposes, so
// it loads from jsDelivr (same CDN already used for React) and the UI
// degrades honestly to a location list if the CDN is unreachable.

const LEAFLET_VERSION = '1.9.4';
const LEAFLET_CSS = `https://cdn.jsdelivr.net/npm/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`;
const LEAFLET_JS = `https://cdn.jsdelivr.net/npm/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`;

// Minimal typing for the Leaflet global loaded from the CDN at runtime.
export type LeafletGlobal = {
  map: (el: HTMLElement, opts: Record<string, unknown>) => LeafletMap;
  tileLayer: (url: string, opts: Record<string, unknown>) => { addTo: (m: LeafletMap) => void };
  marker: (latlng: [number, number], opts?: Record<string, unknown>) => LeafletMarker;
  circle: (latlng: [number, number], opts: Record<string, unknown>) => { addTo: (m: LeafletMap) => void };
  polyline: (latlngs: [number, number][], opts: Record<string, unknown>) => { addTo: (m: LeafletMap) => void };
  divIcon: (opts: Record<string, unknown>) => unknown;
  latLng: (lat: number, lng: number) => { lat: number; lng: number };
  latLngBounds: (latlngs: [number, number][]) => unknown;
};
export type LeafletMap = {
  setView: (c: [number, number], z: number) => void;
  on: (ev: string, fn: (e: { latlng: { lat: number; lng: number } }) => void) => void;
  remove: () => void;
  invalidateSize: () => void;
  fitBounds: (b: unknown) => void;
};
export type LeafletMarker = {
  addTo: (m: LeafletMap) => LeafletMarker;
  bindPopup: (html: string) => LeafletMarker;
  openPopup: () => void;
  on: (ev: string, fn: () => void) => void;
  setLatLng: (ll: [number, number]) => void;
  remove: () => void;
};

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

export function loadLeaflet(): Promise<LeafletGlobal> {
  if (window.L) return Promise.resolve(window.L);
  return new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = LEAFLET_CSS;
      document.head.appendChild(link);
    }
    const existing = document.querySelector(`script[src="${LEAFLET_JS}"]`);
    if (existing) {
      const check = () => (window.L ? resolve(window.L) : setTimeout(check, 100));
      check();
      return;
    }
    const script = document.createElement('script');
    script.src = LEAFLET_JS;
    script.onload = () => (window.L ? resolve(window.L) : reject(new Error('Leaflet failed to load')));
    script.onerror = () => reject(new Error('Leaflet failed to load'));
    document.head.appendChild(script);
  });
}
