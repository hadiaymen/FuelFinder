import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { MaterialSymbol } from '../../components/MaterialSymbol';
import { api, ApiError } from '../../lib/api';
import type { DeliveryLocation, ServiceArea } from '../../lib/types';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input, Label } from '../../components/ui/input';
import { Alert, LoadingState } from '../../components/ui/feedback';

export function AdminLocations() {
  const [serviceArea, setServiceArea] = useState<ServiceArea | null>(null);
  const [locations, setLocations] = useState<DeliveryLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [centerLat, setCenterLat] = useState('');
  const [centerLng, setCenterLng] = useState('');
  const [radius, setRadius] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.adminLocations();
      setServiceArea(data.serviceArea);
      setLocations(data.locations);
      if (data.serviceArea) {
        setName(data.serviceArea.name);
        setCenterLat(String(data.serviceArea.centerLat));
        setCenterLng(String(data.serviceArea.centerLng));
        setRadius(String(data.serviceArea.radiusMeters));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load locations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!serviceArea) return;
    setError(null);
    setMessage(null);
    const lat = Number(centerLat);
    const lng = Number(centerLng);
    const r = Number(radius);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setError('Enter a valid centre latitude (-90 to 90).');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setError('Enter a valid centre longitude (-180 to 180).');
      return;
    }
    if (!Number.isFinite(r) || r < 100 || r > 10000) {
      setError('Radius must be between 100 and 10,000 metres.');
      return;
    }
    setBusy(true);
    try {
      const { serviceArea: updated } = await api.adminUpdateServiceArea(serviceArea.id, {
        name: name.trim() || undefined,
        centerLat: lat,
        centerLng: lng,
        radiusMeters: Math.round(r),
      });
      setServiceArea(updated);
      setMessage('Service area updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the service area.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading locations…" />;

  return (
    <div className="space-y-6">
      {error && (
        <Alert variant="error" title="Locations error">
          {error}
        </Alert>
      )}
      {message && <Alert variant="info">{message}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Service area</CardTitle>
          <CardDescription>
            Orders are only accepted inside this geofence. The backend validates every
            order against it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {serviceArea ? (
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="areaName">Area name</Label>
                <Input id="areaName" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="radius">Radius (metres, 100–10,000)</Label>
                <Input
                  id="radius"
                  inputMode="numeric"
                  value={radius}
                  onChange={(e) => setRadius(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="centerLat">Centre latitude</Label>
                <Input
                  id="centerLat"
                  inputMode="decimal"
                  value={centerLat}
                  onChange={(e) => setCenterLat(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="centerLng">Centre longitude</Label>
                <Input
                  id="centerLng"
                  inputMode="decimal"
                  value={centerLng}
                  onChange={(e) => setCenterLng(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={busy}>
                  {busy ? 'Saving…' : 'Save service area'}
                </Button>
              </div>
            </form>
          ) : (
            <p className="font-body text-body-sm text-muted-text">No active service area configured.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Campus delivery points</CardTitle>
          <CardDescription>
            Students pick one of these when ordering. Adding or removing locations is
            not exposed by the admin API yet — manage them in the database or the
            mobile admin flow.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {locations.length === 0 && (
            <p className="font-body text-body-sm text-muted-text">No delivery locations configured.</p>
          )}
          {locations.map((loc) => (
            <div
              key={loc.id}
              className="flex items-start gap-3 rounded-lg border border-light-outline px-4 py-3"
            >
              <MaterialSymbol
                name="location_on"
                size={20}
                className="mt-0.5 shrink-0 text-muted-text"
              />
              <div>
                <p className="font-medium">{loc.name}</p>
                {loc.description && (
                  <p className="font-body text-body-sm text-muted-text">{loc.description}</p>
                )}
                <p className="font-body text-body-sm text-muted-text">
                  {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)} ·{' '}
                  {loc.isActive === false ? 'Inactive' : 'Active'}
                </p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
