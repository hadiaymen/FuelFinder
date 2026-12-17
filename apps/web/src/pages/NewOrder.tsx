import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { DirectUpiPayment } from '../components/DirectUpiPayment';
import { QuantityRing } from '../components/QuantityRing';
import { CampusMap, distanceMeters } from '../components/CampusMap';
import type { MapSelection } from '../components/CampusMap';
import type { Order, PublicConfig, QuantityOption, QuoteResponse } from '../lib/types';
import { formatLitres, formatPaise, newIdempotencyKey } from '../lib/format';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui/button';
import { Alert, LoadingState } from '../components/ui/feedback';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { MaterialSymbol } from '../components/MaterialSymbol';
import { cn } from '../components/ui/utils';

type Step = 'configure' | 'location' | 'checkout' | 'created';

/** Project quantity names/icons, keyed by quantityMl (fallback: backend label). */
function quantityMeta(q: QuantityOption): { name: string; short: string; icon: string } {
  switch (q.quantityMl) {
    case 500:
      return { name: 'Quick Order', short: 'Quick', icon: 'bolt' };
    case 1000:
      return { name: 'Standard Order', short: 'Standard', icon: 'local_gas_station' };
    case 1500:
      return { name: 'Extended Order', short: 'Extended', icon: 'water_drop' };
    case 2000:
      return { name: 'Maximum Order', short: 'Maximum', icon: 'ev_station' };
    default:
      return { name: q.label, short: q.label.split(' ')[0] ?? q.label, icon: 'local_gas_station' };
  }
}

const CHARCOAL_CTA =
  'flex w-full min-h-[52px] items-center justify-center rounded-md bg-charcoal px-6 py-3.5 text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.18)] transition-transform duration-state-change active:scale-[0.98] disabled:opacity-50';

/**
 * Order flow — Stitch 02/03/04/05 (Order Petrol / Location Selection /
 * Checkout / Order Success), rebuilt as React.
 *
 * configure: quantity chips + radial + mode cards + delivery summary.
 * location: real Leaflet campus map + bottom sheet (search, approved points,
 * delivery instructions). checkout: exact quote from the backend + payment
 * method. created: order ID, delivery PIN (shown once), UPI payment if
 * applicable.
 *
 * The Stitch screens show a "15–20 mins" delivery estimate; the backend has
 * no ETA field, so the real delivery fee is shown in its place instead.
 * Duplicate submits are prevented: the Confirm button disables while the
 * request is in flight, and one idempotency key is generated per checkout
 * and reused on retry, so a retry cannot create a second order.
 */
export function NewOrder() {
  const { verificationStatus } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const incoming = (location.state ?? {}) as {
    quantityId?: string;
    quantityMl?: number;
    locationId?: string;
  };

  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);

  const [quantityId, setQuantityId] = useState('');
  const [mapSelection, setMapSelection] = useState<MapSelection | null>(null);
  const [customName, setCustomName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CASH'>('UPI');
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [step, setStep] = useState<Step>('configure');
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const cfg = await api.publicConfig();
        setConfig(cfg);
        const byMl =
          incoming.quantityMl != null
            ? cfg.quantities.find((q) => q.quantityMl === incoming.quantityMl)
            : undefined;
        const byId =
          incoming.quantityId != null
            ? cfg.quantities.find((q) => q.id === incoming.quantityId)
            : undefined;
        const preferred =
          byMl ??
          byId ??
          cfg.quantities.find((q) => q.quantityMl === 1500) ??
          cfg.quantities[0];
        if (preferred) setQuantityId(preferred.id);
        if (incoming.locationId) {
          const loc = cfg.locations.find((l) => l.id === incoming.locationId);
          if (loc) {
            setMapSelection({
              kind: 'location',
              locationId: loc.id,
              name: loc.name,
              latitude: loc.latitude,
              longitude: loc.longitude,
            });
          }
        } else if (cfg.locations.length > 0) {
          const first = cfg.locations[0];
          setMapSelection({
            kind: 'location',
            locationId: first.id,
            name: first.name,
            latitude: first.latitude,
            longitude: first.longitude,
          });
        }
      } catch (err) {
        setConfigError(
          err instanceof ApiError ? err.message : 'Could not load ordering options.',
        );
      } finally {
        setLoadingConfig(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedQty = useMemo(
    () => config?.quantities.find((q) => q.id === quantityId) ?? null,
    [config, quantityId],
  );
  const pricePerLitre = config?.priceConfig?.pricePerLitrePaise ?? null;
  const ringPrice =
    pricePerLitre != null && selectedQty
      ? Math.round((pricePerLitre * selectedQty.quantityMl) / 1000)
      : 0;
  const deliveryFee = config?.deliveryCharge?.chargePaise ?? 0;

  const selectedLocation = useMemo(
    () =>
      mapSelection?.kind === 'location'
        ? config?.locations.find((l) => l.id === mapSelection.locationId) ?? null
        : null,
    [config, mapSelection],
  );

  const deliveryName = useMemo(() => {
    if (!mapSelection) return '';
    if (mapSelection.kind === 'custom') return customName.trim();
    return mapSelection.name;
  }, [mapSelection, customName]);

  const locationDescription =
    selectedLocation?.description ?? 'CUSAT Main Campus';

  const outsideArea =
    mapSelection?.kind === 'custom' &&
    config?.serviceArea != null &&
    distanceMeters(
      config.serviceArea.centerLat,
      config.serviceArea.centerLng,
      mapSelection.latitude,
      mapSelection.longitude,
    ) > config.serviceArea.radiusMeters;

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return config?.locations ?? [];
    return (config?.locations ?? []).filter((l) =>
      `${l.name} ${l.description ?? ''}`.toLowerCase().includes(q),
    );
  }, [config, searchQuery]);

  const getQuote = async (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);
    if (!selectedQty) {
      setError('Choose a petrol quantity.');
      return;
    }
    if (!mapSelection) {
      setError('Choose a delivery location on the map.');
      return;
    }
    if (mapSelection.kind === 'custom' && !deliveryName) {
      setError('Enter a name for your custom delivery point.');
      return;
    }
    if (outsideArea) {
      setError('That point is outside the served campus area — pick an approved delivery point.');
      return;
    }
    setBusy(true);
    try {
      const q = await api.quote({
        quantityOptionId: selectedQty.id,
        deliveryLocationId:
          mapSelection.kind === 'location' ? mapSelection.locationId : undefined,
        latitude: mapSelection.latitude,
        longitude: mapSelection.longitude,
      });
      setQuote(q);
      setIdempotencyKey(newIdempotencyKey());
      setStep('checkout');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not calculate the price.');
    } finally {
      setBusy(false);
    }
  };

  const createOrder = async () => {
    if (!mapSelection || !quote || !selectedQty || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.createOrder({
        quantityOptionId: selectedQty.id,
        deliveryLocationId:
          mapSelection.kind === 'location' ? mapSelection.locationId : undefined,
        deliveryLocationName: deliveryName,
        deliveryInstructions: instructions.trim() || undefined,
        latitude: mapSelection.latitude,
        longitude: mapSelection.longitude,
        paymentMethod,
        idempotencyKey,
      });
      setOrder(res.order);
      if (res.order.deliveryPin) {
        setPin(res.order.deliveryPin);
        setPinOpen(true);
      }
      setStep('created');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not place the order.');
    } finally {
      setBusy(false);
    }
  };

  const paymentStatusText = (o: Order): string => {
    if (o.paymentMethod === 'CASH') return 'Cash on delivery';
    if (o.paymentStatus === 'PAYMENT_CONFIRMED') return 'Paid • UPI';
    if (o.paymentStatus === 'PAYMENT_FAILED') return 'Failed • UPI';
    return 'Pending • UPI';
  };

  if (verificationStatus !== 'APPROVED') {
    return (
      <Alert variant="warning" title="Your account is not approved yet">
        Only approved students can place orders. An administrator needs to verify
        your account first — check{' '}
        <Link className="underline" to="/orders">
          My orders
        </Link>{' '}
        for your current status.
      </Alert>
    );
  }

  if (loadingConfig) return <LoadingState label="Loading ordering options…" />;

  if (configError || !config) {
    return (
      <Alert variant="error" title="Ordering is unavailable right now">
        {configError ?? 'Could not load quantities, pricing or locations from the server.'}{' '}
        Please try again later.
      </Alert>
    );
  }

  if (!config.settings?.serviceAvailable) {
    return (
      <Alert variant="warning" title="Petrol service is paused">
        Ordering is currently paused by the administrator. Please check back later.
      </Alert>
    );
  }

  const iconButton =
    'flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-subtle text-main-text shadow-[0_4px_12px_rgba(0,0,0,0.05)] transition-transform duration-state-change active:scale-95';

  return (
    <div className="flex flex-1 flex-col justify-between">
      {/* ---------- CONFIGURE (Stitch 02) ---------- */}
      {step === 'configure' && (
        <form onSubmit={(e) => void getQuote(e)} className="flex flex-1 flex-col justify-between">
          <div className="flex flex-col gap-gutter-xl">
            <header className="relative flex items-center justify-between">
              <button
                type="button"
                aria-label="Back to home"
                onClick={() => navigate('/')}
                className={iconButton}
              >
                <MaterialSymbol name="chevron_left" size={20} />
              </button>
              <h1 className="font-headline text-title-lg text-main-text">Order Petrol</h1>
              <button
                type="button"
                aria-label="Order options"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
                className={iconButton}
              >
                <MaterialSymbol name="more_vert" size={20} />
              </button>
              {menuOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => setMenuOpen(false)}
                    className="fixed inset-0 z-10 cursor-default"
                  />
                  <div
                    role="menu"
                    className="absolute right-0 top-12 z-20 w-48 rounded-lg bg-light-surface py-1 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
                  >
                    <Link
                      role="menuitem"
                      to="/orders"
                      onClick={() => setMenuOpen(false)}
                      className="block px-4 py-2.5 font-body text-body-md text-main-text hover:bg-light-surface-subtle"
                    >
                      My orders
                    </Link>
                    <Link
                      role="menuitem"
                      to="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="block px-4 py-2.5 font-body text-body-md text-main-text hover:bg-light-surface-subtle"
                    >
                      Campus support
                    </Link>
                  </div>
                </>
              )}
            </header>

            {error && (
              <Alert variant="error" title="Something went wrong">
                {error}
              </Alert>
            )}

            {/* Quantity chips */}
            <div
              className="grid grid-cols-4 gap-gutter-sm"
              role="radiogroup"
              aria-label="Petrol quantity"
            >
              {config.quantities.map((q) => {
                const active = q.id === quantityId;
                return (
                  <button
                    key={q.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setQuantityId(q.id)}
                    className={cn(
                      'flex min-h-10 items-center justify-center rounded font-label text-label-md tabular-nums transition-colors duration-state-change',
                      active
                        ? 'bg-charcoal text-on-charcoal shadow-[0_6px_16px_rgba(48,48,48,0.16)]'
                        : 'bg-light-surface text-main-text shadow-[0_6px_18px_rgba(0,0,0,0.06)]',
                    )}
                  >
                    {formatLitres(q.quantityMl)}
                  </button>
                );
              })}
            </div>

            <div className="text-center">
              <h2 className="font-title text-title-md text-main-text">Order Configuration</h2>
            </div>

            {/* Radial quantity controller */}
            <section
              className="flex flex-col items-center justify-center py-2"
              aria-label="Selected Petrol Quantity"
            >
              <QuantityRing
                quantityMl={selectedQty?.quantityMl ?? 0}
                pricePaise={ringPrice}
              />
            </section>

            {/* Mode cards */}
            <section
              className="grid grid-cols-4 gap-gutter-sm"
              aria-label="Quantity presets"
            >
              {config.quantities.map((q) => {
                const meta = quantityMeta(q);
                const active = q.id === quantityId;
                return (
                  <button
                    key={q.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setQuantityId(q.id)}
                    className={cn(
                      'flex flex-col items-center gap-gutter-xs rounded-md p-2.5 transition-colors duration-state-change',
                      active
                        ? 'bg-charcoal text-on-charcoal shadow-[0_8px_18px_rgba(48,48,48,0.16)]'
                        : 'bg-light-grey text-main-text',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-full',
                        active
                          ? 'bg-light-surface/15 text-on-charcoal'
                          : 'bg-light-surface text-charcoal',
                      )}
                    >
                      <MaterialSymbol name={meta.icon} size={18} />
                    </span>
                    <span className="font-label text-label-sm">{meta.short}</span>
                  </button>
                );
              })}
            </section>

            {/* Delivery summary */}
            <article className="flex w-full flex-col gap-gutter-md rounded-lg bg-light-grey p-gutter-lg text-on-light-grey">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-title text-title-sm text-main-text">Delivery Summary</h3>
                  <p className="font-body text-body-sm text-muted-text">
                    {mapSelection?.name ?? 'No location selected'} • {locationDescription}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('location')}
                  className="rounded bg-light-surface px-3 py-1.5 font-label text-label-md text-main-text shadow-[0_2px_8px_rgba(0,0,0,0.05)]"
                >
                  Change
                </button>
              </div>
              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-charcoal text-on-charcoal">
                    <MaterialSymbol name="check_circle" size={16} />
                  </span>
                  <div>
                    <p className="font-title text-title-sm text-main-text">Available</p>
                    <p className="font-label text-label-sm text-muted-text">Zone Active</p>
                  </div>
                </div>
                <div className="flex items-center gap-gutter-sm">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-charcoal text-on-charcoal">
                    <MaterialSymbol name="schedule" size={16} />
                  </span>
                  <div>
                    <p className="font-title text-title-sm tabular-nums text-main-text">
                      {formatPaise(deliveryFee)}
                    </p>
                    <p className="font-label text-label-sm text-muted-text">Delivery fee</p>
                  </div>
                </div>
              </div>
            </article>
          </div>

          <div className="pt-4">
            <button
              type="submit"
              disabled={busy || !selectedQty || !mapSelection}
              className={CHARCOAL_CTA}
            >
              <span className="font-label text-label-lg">
                {busy ? 'Calculating…' : 'Continue to Checkout'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* ---------- LOCATION (Stitch 03) ---------- */}
      {step === 'location' && (
        <div className="flex flex-1 flex-col">
          <header className="flex items-center justify-between pb-4">
            <button
              type="button"
              aria-label="Back to order"
              onClick={() => setStep('configure')}
              className={iconButton}
            >
              <MaterialSymbol name="chevron_left" size={20} />
            </button>
            <h1 className="font-headline text-title-lg text-main-text">Select Location</h1>
            <span className="h-10 w-10" aria-hidden="true" />
          </header>

          <div className="-mx-page-margin relative min-h-[340px] flex-1 overflow-hidden bg-light-surface-subtle">
            <CampusMap
              locations={config.locations}
              serviceArea={config.serviceArea}
              selection={mapSelection}
              onSelect={(sel) => {
                setMapSelection(sel);
                if (sel.kind === 'custom') setCustomName(sel.name);
              }}
              height={340}
              flush
              showLocationList={false}
            />
          </div>

          <section className="-mx-page-margin -mb-8 flex flex-col gap-gutter-md rounded-t-xl bg-light-surface px-page-margin pb-7 pt-5 shadow-[0_-8px_24px_rgba(0,0,0,0.06)]">
            <div className="mx-auto h-1 w-10 rounded-full bg-light-grey" />

            {/* Selected location summary */}
            <div className="flex items-center gap-gutter-md rounded-lg bg-light-grey p-gutter-lg">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-charcoal text-on-charcoal">
                <MaterialSymbol name="location_on" size={20} className="text-cyan-blue" />
              </span>
              <div className="flex min-w-0 flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-muted-text">
                  Selected Campus Location
                </span>
                <h2 className="truncate font-title text-title-md text-main-text">
                  {mapSelection?.name ?? 'No location selected'}
                </h2>
                <p className="font-body text-body-sm text-muted-text">
                  {mapSelection?.kind === 'custom'
                    ? `Custom campus point • Delivery ${formatPaise(deliveryFee)}`
                    : `${locationDescription} • Delivery ${formatPaise(deliveryFee)}`}
                </p>
              </div>
            </div>

            {mapSelection?.kind === 'custom' && (
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="customName"
                  className="font-label text-label-sm text-muted-text"
                >
                  Location name
                </label>
                <input
                  id="customName"
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Near Main Gate, SOE"
                  className="min-h-[44px] w-full rounded border-0 bg-light-surface-subtle px-4 py-2.5 font-body text-body-md text-main-text placeholder:text-muted-text focus:ring-2 focus:ring-cyan-blue"
                />
              </div>
            )}

            {/* Search */}
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="search-location"
                className="font-label text-label-sm text-muted-text"
              >
                Search campus spot
              </label>
              <div className="relative flex items-center">
                <MaterialSymbol
                  name="search"
                  size={18}
                  className="absolute left-3.5 text-muted-text"
                />
                <input
                  id="search-location"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search hostel, department, or gate"
                  className="min-h-[44px] w-full rounded border-0 bg-light-surface-subtle py-2.5 pl-10 pr-4 font-body text-body-md text-main-text placeholder:text-muted-text focus:ring-2 focus:ring-cyan-blue"
                />
              </div>
            </div>

            {/* Approved locations list — the accessible equivalent of tapping map markers */}
            <div
              className="flex flex-col gap-gutter-sm"
              role="listbox"
              aria-label="Approved campus delivery points"
            >
              {filteredLocations.map((loc) => {
                const active =
                  mapSelection?.kind === 'location' && mapSelection.locationId === loc.id;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() =>
                      setMapSelection({
                        kind: 'location',
                        locationId: loc.id,
                        name: loc.name,
                        latitude: loc.latitude,
                        longitude: loc.longitude,
                      })
                    }
                    className={cn(
                      'flex items-center justify-between gap-2 rounded bg-light-surface-subtle p-3 text-left',
                      active && 'ring-2 ring-cyan-blue',
                    )}
                  >
                    <span>
                      <span className="block font-title text-title-sm text-main-text">
                        {loc.name}
                      </span>
                      {loc.description && (
                        <span className="block font-body text-body-sm text-muted-text">
                          {loc.description}
                        </span>
                      )}
                    </span>
                    {active && (
                      <MaterialSymbol name="check" size={20} className="shrink-0 text-cyan-blue" />
                    )}
                  </button>
                );
              })}
              {filteredLocations.length === 0 && (
                <p className="font-body text-body-md text-muted-text">
                  No campus spot matches “{searchQuery}”.
                </p>
              )}
            </div>

            {/* Delivery instructions */}
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="delivery-notes"
                className="font-label text-label-sm text-muted-text"
              >
                Delivery instructions
              </label>
              <input
                id="delivery-notes"
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Add instructions for delivery (optional)"
                maxLength={300}
                className="min-h-[44px] w-full rounded border-0 bg-light-surface-subtle px-4 py-2.5 font-body text-body-md text-main-text placeholder:text-muted-text focus:ring-2 focus:ring-cyan-blue"
              />
            </div>

            <button
              type="button"
              onClick={() => setStep('configure')}
              disabled={!mapSelection}
              className={cn(CHARCOAL_CTA, 'mt-1')}
            >
              <span className="font-label text-label-lg">Confirm Location</span>
            </button>
          </section>
        </div>
      )}

      {/* ---------- CHECKOUT (Stitch 04) ---------- */}
      {step === 'checkout' && quote && selectedQty && (
        <div className="flex flex-1 flex-col justify-between">
          <div className="flex flex-col gap-gutter-xl">
            <header className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Back to order configuration"
                onClick={() => setStep('configure')}
                className={iconButton}
              >
                <MaterialSymbol name="chevron_left" size={20} />
              </button>
              <h1 className="font-headline text-title-lg text-main-text">Checkout</h1>
              <span className="h-10 w-10" aria-hidden="true" />
            </header>

            {error && (
              <Alert variant="error" title="Something went wrong">
                {error}
              </Alert>
            )}

            {/* Destination strip */}
            <div className="flex items-center justify-between rounded-lg bg-light-grey p-gutter-lg">
              <div className="flex items-center gap-gutter-md">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-charcoal text-on-charcoal">
                  <MaterialSymbol name="location_on" size={20} className="text-cyan-blue" />
                </span>
                <div>
                  <p className="font-label text-label-sm text-muted-text">Delivering to</p>
                  <p className="font-title text-title-sm text-main-text">{deliveryName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep('location')}
                className="rounded bg-light-surface px-3 py-1.5 font-label text-label-md text-main-text shadow-[0_2px_8px_rgba(0,0,0,0.05)]"
              >
                Edit
              </button>
            </div>

            {/* Order summary */}
            <section
              aria-label="Order summary"
              className="flex flex-col gap-gutter-md rounded-lg bg-light-surface p-gutter-xl shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
            >
              <h2 className="font-title text-title-md text-main-text">Order Summary</h2>
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-md text-muted-text">Petrol Quantity</span>
                  <span className="font-title text-title-sm tabular-nums text-main-text">
                    {formatLitres(quote.quantityOption.quantityMl)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-md text-muted-text">Petrol Price</span>
                  <span className="font-title text-title-sm tabular-nums text-main-text">
                    {formatPaise(quote.breakdown.petrolSubtotalPaise)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-md text-muted-text">
                    Campus Delivery Fee
                  </span>
                  <span className="font-title text-title-sm tabular-nums text-main-text">
                    {formatPaise(quote.breakdown.deliveryChargePaise)}
                  </span>
                </div>
                {quote.breakdown.feesPaise > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-md text-muted-text">Platform fee</span>
                    <span className="font-title text-title-sm tabular-nums text-main-text">
                      {formatPaise(quote.breakdown.feesPaise)}
                    </span>
                  </div>
                )}
                {quote.breakdown.discountPaise > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-md text-muted-text">
                      CUSAT Student Discount
                    </span>
                    <span className="font-title text-title-sm tabular-nums text-main-text">
                      −{formatPaise(quote.breakdown.discountPaise)}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between border-t border-light-grey pt-gutter-md">
                <span className="font-title text-title-md text-main-text">Final Total</span>
                <span className="font-headline text-headline-md tabular-nums text-main-text">
                  {formatPaise(quote.breakdown.totalAmountPaise)}
                </span>
              </div>
            </section>

            {/* Payment method */}
            <section className="flex flex-col gap-gutter-md" aria-label="Payment method">
              <h2 className="font-title text-title-md text-main-text">Payment Method</h2>
              <div className="flex flex-col gap-gutter-md" role="radiogroup" aria-label="Select payment method">
                {(
                  [
                    {
                      id: 'UPI' as const,
                      title: 'UPI Payment',
                      sub: 'GPay, PhonePe, or BHIM UPI',
                      icon: 'qr_code_2',
                    },
                    {
                      id: 'CASH' as const,
                      title: 'Cash Payment',
                      sub: 'Pay on campus delivery',
                      icon: 'payments',
                    },
                  ]
                ).map((m) => {
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPaymentMethod(m.id)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-lg p-gutter-lg text-left transition-all duration-state-change',
                        active
                          ? 'bg-charcoal text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.16)] ring-2 ring-cyan-blue'
                          : 'bg-light-grey text-on-light-grey',
                      )}
                    >
                      <div className="flex items-center gap-gutter-md">
                        <span
                          className={cn(
                            'flex h-10 w-10 items-center justify-center rounded-full',
                            active
                              ? 'bg-light-surface/15 text-on-charcoal'
                              : 'bg-light-surface text-charcoal',
                          )}
                        >
                          <MaterialSymbol
                            name={m.icon}
                            size={20}
                            className={active ? 'text-cyan-blue' : undefined}
                          />
                        </span>
                        <div>
                          <p
                            className={cn(
                              'font-title text-title-md',
                              active ? 'text-on-charcoal' : 'text-main-text',
                            )}
                          >
                            {m.title}
                          </p>
                          <p
                            className={cn(
                              'font-body text-body-sm',
                              active ? 'text-light-grey' : 'text-muted-text',
                            )}
                          >
                            {m.sub}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded-full border-2',
                          active ? 'border-cyan-blue' : 'border-muted-text',
                        )}
                      >
                        <span
                          className={cn(
                            'h-2.5 w-2.5 rounded-full',
                            active ? 'bg-cyan-blue' : 'bg-transparent',
                          )}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <div className="pt-6">
            <button
              type="button"
              onClick={() => void createOrder()}
              disabled={busy}
              className={CHARCOAL_CTA}
            >
              <span className="font-label text-label-lg">
                {busy ? 'Placing order…' : 'Confirm Order'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ---------- CREATED (Stitch 05) ---------- */}
      {step === 'created' && order && (
        <div className="flex flex-1 flex-col justify-between">
          <div className="flex flex-col items-center gap-gutter-xl pt-6">
            <div className="mt-4 flex h-20 w-20 items-center justify-center rounded-full bg-light-surface-subtle shadow-[0_10px_28px_rgba(0,0,0,0.06)]">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cyan-blue/15 text-cyan-blue">
                <MaterialSymbol name="check_circle" size={32} filled />
              </span>
            </div>

            <div className="flex flex-col gap-gutter-xs text-center">
              <h1 className="font-headline text-headline-lg text-main-text">Order Confirmed</h1>
              <p className="font-body text-body-md text-muted-text">
                Your campus fuel request has been received.
              </p>
            </div>

            {/* Order ID banner */}
            <div className="flex w-full items-center justify-between rounded-lg bg-charcoal p-gutter-lg text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.16)]">
              <div>
                <p className="font-label text-label-sm text-light-grey">Order ID</p>
                <p className="font-headline text-headline-md tabular-nums text-on-charcoal">
                  #{order.orderCode}
                </p>
              </div>
              <span className="rounded bg-cyan-blue px-3 py-1.5 font-label text-label-sm text-charcoal">
                Confirmed
              </span>
            </div>

            {/* Details */}
            <section
              aria-label="Confirmed order details"
              className="flex w-full flex-col gap-gutter-md rounded-lg bg-light-grey p-gutter-xl"
            >
              <div className="flex items-center justify-between">
                <span className="font-body text-body-md text-muted-text">Petrol Quantity</span>
                <span className="font-title text-title-sm tabular-nums text-main-text">
                  {formatLitres(order.items[0]?.quantityMlSnapshot ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-body-md text-muted-text">Delivery Location</span>
                <span className="font-title text-title-sm text-main-text">
                  {order.deliveryLocationName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-body-md text-muted-text">Payment Status</span>
                <span className="font-title text-title-sm text-main-text">
                  {paymentStatusText(order)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-light-outline pt-gutter-md">
                <span className="font-title text-title-md text-main-text">Total Amount</span>
                <span className="font-headline text-headline-md tabular-nums text-main-text">
                  {formatPaise(order.totalAmountPaise)}
                </span>
              </div>
            </section>

            {pin && (
              <div className="w-full rounded-lg bg-light-surface p-gutter-lg shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
                <p className="font-title text-title-sm text-main-text">Your delivery PIN</p>
                <p className="mt-1 text-center font-mono text-4xl font-bold tracking-[0.3em] text-main-text">
                  {pin}
                </p>
                <p className="mt-1 text-center font-body text-body-sm text-muted-text">
                  Shown once — share it only at handover.
                </p>
              </div>
            )}

            {order.paymentMethod === 'UPI' && order.paymentStatus === 'PAYMENT_PENDING' && (
              <div className="w-full">
                <DirectUpiPayment order={order} onOrderChange={setOrder} />
              </div>
            )}
            {order.paymentMethod === 'UPI' && order.paymentStatus === 'PAYMENT_CONFIRMED' && (
              <Alert variant="info">Your UPI payment has been confirmed. Thank you!</Alert>
            )}
          </div>

          <div className="flex flex-col gap-gutter-md pt-6">
            <Link to={`/orders/${order.id}`} className={CHARCOAL_CTA}>
              <span className="font-label text-label-lg">Track My Order</span>
            </Link>
            <Link
              to="/"
              className="flex min-h-[44px] w-full items-center justify-center rounded-md bg-light-surface px-6 py-2.5"
            >
              <span className="font-label text-label-lg text-main-text">Back to Home</span>
            </Link>
          </div>
        </div>
      )}

      {/* Delivery PIN dialog — shown once at creation */}
      <Dialog open={pinOpen} onOpenChange={setPinOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your delivery PIN</DialogTitle>
            <DialogDescription>
              This PIN is shown once only. The delivery person will ask for it to complete
              your order — keep it safe.
            </DialogDescription>
          </DialogHeader>
          <p className="text-center font-mono text-4xl font-bold tracking-[0.4em] text-light-on-surface">
            {pin ?? '····'}
          </p>
          <DialogFooter>
            <Button onClick={() => setPinOpen(false)}>I have saved it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
