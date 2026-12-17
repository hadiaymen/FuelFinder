import { useEffect, useRef, useState } from 'react';
import type { DeliveryLocation, ServiceArea } from '../lib/types';
import { loadLeaflet } from '../lib/leaflet';
import type { LeafletMap, LeafletMarker } from '../lib/leaflet';
import { MaterialSymbol } from './MaterialSymbol';
import { cn } from './ui/utils';

/** Haversine distance in metres. */
export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export interface MapSelection {
  kind: 'location' | 'custom';
  locationId?: string;
  name: string;
  latitude: number;
  longitude: number;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function CampusMap({
  locations,
  serviceArea,
  selection,
  onSelect,
  height = 260,
  flush = false,
  showLocationList = true,
}: {
  locations: DeliveryLocation[];
  serviceArea: ServiceArea | null;
  selection: MapSelection | null;
  onSelect: (sel: MapSelection) => void;
  height?: number;
  /** Full-bleed map (no rounded corners / border) for the location step. */
  flush?: boolean;
  /** Hide the approved-locations list below the map (the caller renders it). */
  showLocationList?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<{ marker: LeafletMarker; loc: DeliveryLocation }[]>([]);
  const customMarkerRef = useRef<LeafletMarker | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;

  const center: [number, number] =
    serviceArea != null
      ? [serviceArea.centerLat, serviceArea.centerLng]
      : locations.length > 0
        ? [locations[0].latitude, locations[0].longitude]
        : [10.0438, 76.3287]; // CUSAT SOE fallback only until the config loads

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const L = await loadLeaflet();
        if (cancelled || !containerRef.current) return;
        const map = L.map(containerRef.current, {
          zoomControl: true,
          attributionControl: true,
        });
        map.setView(center, 16);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map);
        if (serviceArea) {
          L.circle([serviceArea.centerLat, serviceArea.centerLng], {
            radius: serviceArea.radiusMeters,
            color: '#12AEEB',
            weight: 2,
            fillColor: '#12AEEB',
            fillOpacity: 0.06,
          }).addTo(map);
        }
        const pinIcon = (active: boolean, label: string) =>
          L.divIcon({
            className: '',
            html: active
              ? `<div style="display:flex;flex-direction:column;align-items:center;gap:4px"><span style="padding:4px 10px;border-radius:6px;background:#303030;color:#FFFFFF;box-shadow:0 6px 16px rgba(48,48,48,0.2);font-family:Inter,sans-serif;font-size:11px;font-weight:500;letter-spacing:0.2px;white-space:nowrap">${escapeHtml(label)}</span><span style="width:28px;height:28px;border-radius:9999px;background:#12AEEB;border:2px solid #FFFFFF;box-shadow:0 4px 12px rgba(18,174,235,0.4);display:flex;align-items:center;justify-content:center"><span style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF"></span></span></div>`
              : `<div style="display:flex;flex-direction:column;align-items:center;gap:4px"><span style="padding:4px 10px;border-radius:6px;background:#FFFFFF;color:#222222;box-shadow:0 4px 12px rgba(0,0,0,0.08);font-family:Inter,sans-serif;font-size:11px;font-weight:500;letter-spacing:0.2px;white-space:nowrap">${escapeHtml(label)}</span><span style="width:24px;height:24px;border-radius:9999px;background:#303030;border:2px solid #FFFFFF;display:flex;align-items:center;justify-content:center"><span style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF"></span></span></div>`,
            iconSize: [160, 60],
            iconAnchor: [80, 40],
          });
        locations.forEach((loc) => {
          const active =
            selectionRef.current?.kind === 'location' && selectionRef.current.locationId === loc.id;
          const marker = L.marker([loc.latitude, loc.longitude], {
            icon: pinIcon(active, loc.name),
          });
          marker.bindPopup(`<b>${escapeHtml(loc.name)}</b>${loc.description ? `<br/>${escapeHtml(loc.description)}` : ''}`);
          marker.on('click', () => {
            onSelect({
              kind: 'location',
              locationId: loc.id,
              name: loc.name,
              latitude: loc.latitude,
              longitude: loc.longitude,
            });
          });
          marker.addTo(map);
          markersRef.current.push({ marker, loc });
        });
        map.on('click', (e) => {
          const { lat, lng } = e.latlng;
          onSelect({
            kind: 'custom',
            name: 'Pinned point',
            latitude: Number(lat.toFixed(6)),
            longitude: Number(lng.toFixed(6)),
          });
        });
        mapRef.current = map;
        setTimeout(() => map.invalidateSize(), 100);
      } catch (err) {
        if (!cancelled) {
          setMapError(
            err instanceof Error ? err.message : 'The campus map could not be loaded.',
          );
        }
      }
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current = [];
      customMarkerRef.current = null;
    };
    // Initialise once; markers are static per config load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep marker styles in sync with the selection (selected = charcoal chip + cyan dot).
  useEffect(() => {
    const L = window.L;
    if (!L) return;
    markersRef.current.forEach(({ marker, loc }) => {
      const active = selection?.kind === 'location' && selection.locationId === loc.id;
      // setIcon is not on the shared LeafletMarker type (leaflet.ts is owned
      // by the foundation); the runtime marker always has it.
      (marker as unknown as { setIcon: (icon: unknown) => void }).setIcon(
        L.divIcon({
          className: '',
          html: active
            ? `<div style="display:flex;flex-direction:column;align-items:center;gap:4px"><span style="padding:4px 10px;border-radius:6px;background:#303030;color:#FFFFFF;box-shadow:0 6px 16px rgba(48,48,48,0.2);font-family:Inter,sans-serif;font-size:11px;font-weight:500;letter-spacing:0.2px;white-space:nowrap">${escapeHtml(loc.name)}</span><span style="width:28px;height:28px;border-radius:9999px;background:#12AEEB;border:2px solid #FFFFFF;box-shadow:0 4px 12px rgba(18,174,235,0.4);display:flex;align-items:center;justify-content:center"><span style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF"></span></span></div>`
            : `<div style="display:flex;flex-direction:column;align-items:center;gap:4px"><span style="padding:4px 10px;border-radius:6px;background:#FFFFFF;color:#222222;box-shadow:0 4px 12px rgba(0,0,0,0.08);font-family:Inter,sans-serif;font-size:11px;font-weight:500;letter-spacing:0.2px;white-space:nowrap">${escapeHtml(loc.name)}</span><span style="width:24px;height:24px;border-radius:9999px;background:#303030;border:2px solid #FFFFFF;display:flex;align-items:center;justify-content:center"><span style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF"></span></span></div>`,
          iconSize: [160, 60],
          iconAnchor: [80, 40],
        }),
      );
    });
  }, [selection]);

  // Keep the custom-point marker in sync with the selection.
  useEffect(() => {
    const L = window.L;
    const map = mapRef.current;
    if (!L || !map) return;
    customMarkerRef.current?.remove();
    customMarkerRef.current = null;
    if (selection?.kind === 'custom') {
      const marker = L.marker([selection.latitude, selection.longitude], {
        icon: L.divIcon({
          className: '',
          html: `<div style="width:28px;height:28px;border-radius:9999px;background:#12AEEB;border:2px solid #fff;box-shadow:0 4px 12px rgba(18,174,235,0.4);display:flex;align-items:center;justify-content:center;color:#fff;font-size:15px">●</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
      });
      marker.bindPopup(`<b>${escapeHtml(selection.name)}</b><br/>${selection.latitude.toFixed(5)}, ${selection.longitude.toFixed(5)}`);
      marker.addTo(map);
      customMarkerRef.current = marker;
    }
  }, [selection]);

  const outsideArea =
    selection != null &&
    serviceArea != null &&
    distanceMeters(
      serviceArea.centerLat,
      serviceArea.centerLng,
      selection.latitude,
      selection.longitude,
    ) > serviceArea.radiusMeters;

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoNote('Geolocation is not supported by this browser.');
      return;
    }
    setLocating(true);
    setGeoNote(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        mapRef.current?.setView([lat, lng], 17);
        onSelect({ kind: 'custom', name: 'My current location', latitude: lat, longitude: lng });
        if (serviceArea) {
          const d = distanceMeters(serviceArea.centerLat, serviceArea.centerLng, lat, lng);
          setGeoNote(
            d > serviceArea.radiusMeters
              ? 'Your current location is outside the served campus area — pick a campus delivery point instead.'
              : 'Your current location is inside the served campus area.',
          );
        }
        setLocating(false);
      },
      () => {
        setGeoNote('Could not read your location. Pick a campus delivery point on the map.');
        setLocating(false);
      },
      { timeout: 10000 },
    );
  };

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        className={cn(
          'relative w-full overflow-hidden bg-light-surface-subtle',
          flush ? 'rounded-none' : 'rounded-lg',
        )}
        style={{ height }}
        role="application"
        aria-label="Campus map — approved delivery points"
      >
        {mapError && (
          <div className="absolute inset-0 z-[500] flex flex-col items-center justify-center gap-2 bg-light-surface-subtle p-6 text-center">
            <MaterialSymbol name="location_on" size={24} className="text-muted-text" />
            <p className="font-body text-body-md text-muted-text">
              The live map could not be loaded ({mapError}). Choose a delivery point from
              the list below instead.
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={useMyLocation}
          disabled={locating}
          className="absolute bottom-4 right-4 z-[500] flex min-h-10 items-center gap-2 rounded bg-light-surface px-3.5 py-2 font-label text-label-md text-main-text shadow-[0_6px_18px_rgba(0,0,0,0.1)] transition-transform duration-state-change active:scale-95 disabled:opacity-50"
        >
          <MaterialSymbol name="my_location" size={18} className="text-cyan-blue" />
          {locating ? 'Reading location…' : 'Current Location'}
        </button>
      </div>

      {showLocationList && selection && (
        <span className="font-label text-label-md text-muted-text">
          {selection.name} · {selection.latitude.toFixed(5)}, {selection.longitude.toFixed(5)}
        </span>
      )}

      {geoNote && <p className="font-body text-body-md text-muted-text">{geoNote}</p>}
      {outsideArea && (
        <p
          role="alert"
          className="rounded-lg border border-light-outline bg-light-surface-subtle px-3 py-2 font-body text-body-md text-main-text"
        >
          This point is outside the served campus area ({serviceArea?.name ?? 'CUSAT SOE'}).
          Delivery is only available inside the campus boundary — pick an approved
          delivery point.
        </p>
      )}

      {showLocationList && (
        <div className="grid gap-2 sm:grid-cols-2" role="listbox" aria-label="Approved campus delivery points">
          {locations.map((loc) => {
            const active = selection?.kind === 'location' && selection.locationId === loc.id;
            return (
              <button
                key={loc.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() =>
                  onSelect({
                    kind: 'location',
                    locationId: loc.id,
                    name: loc.name,
                    latitude: loc.latitude,
                    longitude: loc.longitude,
                  })
                }
                className={cn(
                  'flex items-start gap-2 rounded-lg p-3 text-left transition-colors duration-state-change',
                  active
                    ? 'bg-charcoal text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.16)]'
                    : 'bg-light-grey text-main-text',
                )}
              >
                <MaterialSymbol
                  name="location_on"
                  size={16}
                  className={cn('mt-0.5 shrink-0', active ? 'text-cyan-blue' : 'text-muted-text')}
                />
                <span>
                  <span className="block font-label text-label-lg">{loc.name}</span>
                  {loc.description && (
                    <span className={cn('block font-body text-body-sm', active ? 'text-light-grey' : 'text-muted-text')}>
                      {loc.description}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
