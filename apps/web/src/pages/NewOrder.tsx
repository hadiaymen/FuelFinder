import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banknote, CreditCard, LocateFixed, MapPin } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { startUpiPayment as runUpiPayment } from '../lib/payment';
import type { Order, PublicConfig, QuoteResponse } from '../lib/types';
import { formatLitres, formatPaise, newIdempotencyKey } from '../lib/format';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input, Label, Select, Textarea } from '../components/ui/input';
import { Alert, LoadingState } from '../components/ui/feedback';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { StatusBadge } from '../components/StatusBadge';

type Step = 'form' | 'quote' | 'created' | 'paying' | 'done';

export function NewOrder() {
  const { verificationStatus } = useAuth();
  const navigate = useNavigate();
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);

  const [quantityId, setQuantityId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [customName, setCustomName] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [instructions, setInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CASH'>('UPI');
  const [locating, setLocating] = useState(false);

  const [step, setStep] = useState<Step>('form');
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [payNote, setPayNote] = useState<string | null>(null);
  const [payConfigured, setPayConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const cfg = await api.publicConfig();
        setConfig(cfg);
        if (cfg.quantities.length > 0) setQuantityId(cfg.quantities[0].id);
        if (cfg.locations.length > 0) setLocationId(cfg.locations[0].id);
      } catch (err) {
        setConfigError(
          err instanceof ApiError ? err.message : 'Could not load ordering options.',
        );
      } finally {
        setLoadingConfig(false);
      }
    })();
  }, []);

  const selectedLocation = useMemo(
    () => config?.locations.find((l) => l.id === locationId) ?? null,
    [config, locationId],
  );

  const coords = useMemo(() => {
    if (locationId === '__custom__') {
      const la = Number(lat);
      const ln = Number(lng);
      return Number.isFinite(la) && Number.isFinite(ln) ? { latitude: la, longitude: ln } : null;
    }
    if (selectedLocation) {
      return { latitude: selectedLocation.latitude, longitude: selectedLocation.longitude };
    }
    return null;
  }, [locationId, lat, lng, selectedLocation]);

  const deliveryName = useMemo(() => {
    if (locationId === '__custom__') return customName.trim();
    return selectedLocation?.name ?? '';
  }, [locationId, customName, selectedLocation]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationId('__custom__');
        setLat(String(pos.coords.latitude.toFixed(6)));
        setLng(String(pos.coords.longitude.toFixed(6)));
        setLocating(false);
      },
      () => {
        setError('Could not read your location. Enter latitude and longitude manually.');
        setLocating(false);
      },
      { timeout: 10000 },
    );
  };

  const getQuote = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!coords) {
      setError('Choose a delivery location or enter valid coordinates.');
      return;
    }
    if (!deliveryName) {
      setError('Enter a delivery location name for a custom point.');
      return;
    }
    setBusy(true);
    try {
      const q = await api.quote({
        quantityOptionId: quantityId,
        deliveryLocationId: locationId === '__custom__' ? undefined : locationId,
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      setQuote(q);
      setStep('quote');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not calculate the price.');
    } finally {
      setBusy(false);
    }
  };

  const createOrder = async () => {
    if (!coords || !quote) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.createOrder({
        quantityOptionId: quantityId,
        deliveryLocationId: locationId === '__custom__' ? undefined : locationId,
        deliveryLocationName: deliveryName,
        deliveryInstructions: instructions.trim() || undefined,
        latitude: coords.latitude,
        longitude: coords.longitude,
        paymentMethod,
        idempotencyKey: newIdempotencyKey(),
      });
      setOrder(res.order);
      // The PIN is returned only in the create-order response. Show it once.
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

  const startUpiPayment = async () => {
    if (!order) return;
    setBusy(true);
    setPayNote(null);
    setError(null);
    setStep('paying');
    try {
      const outcome = await runUpiPayment(order, (fresh) => setOrder(fresh));
      if (outcome.kind === 'not-configured') {
        setPayConfigured(false);
        setPayNote(
          'Online UPI checkout is not configured on the CampusFuel server yet (no Razorpay key). Your order is saved as payment-pending. You can pay by cash on delivery instead — contact an administrator to change the payment method — or wait until online payments are enabled.',
        );
        setStep('created');
      } else if (outcome.kind === 'script-failed') {
        setPayNote('Could not load the Razorpay checkout. Check your connection and try again.');
        setStep('created');
      } else if (outcome.kind === 'dismissed') {
        setPayNote('Checkout was closed before payment. You can retry payment from the order page.');
        setStep('created');
      } else if (outcome.kind === 'confirmed') {
        setOrder(outcome.order);
        setPayNote(null);
        setStep('done');
      } else if (outcome.kind === 'failed') {
        setPayNote('The payment was not confirmed by the gateway. You can retry payment from the order page.');
        setStep('created');
      } else {
        setPayNote(
          'Payment is still processing — the gateway has not confirmed it yet. Check the order page in a minute; do not pay twice.',
        );
        setStep('created');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start the payment.');
      setStep('created');
    } finally {
      setBusy(false);
    }
  };

  if (verificationStatus !== 'APPROVED') {
    return (
      <Alert variant="warning" title="Your account is not approved yet">
        Only approved students can place orders. An administrator needs to verify your
        account first — check <Link className="underline" to="/orders">My orders</Link>{' '}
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

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold">New petrol order</h1>
        <p className="text-brand-mocha">
          Price is calculated exactly before you confirm. Delivery inside the CUSAT SOE
          service area only.
        </p>
      </div>

      {error && (
        <Alert variant="error" title="Something went wrong">
          {error}
        </Alert>
      )}

      {step === 'form' && (
        <form onSubmit={getQuote} className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Quantity</CardTitle>
              <CardDescription>
                {config.priceConfig
                  ? `Current price ${formatPaise(config.priceConfig.pricePerLitrePaise)} per litre.`
                  : 'No active pricing.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {config.quantities.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setQuantityId(q.id)}
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    quantityId === q.id
                      ? 'border-brand-espresso bg-brand-espresso text-brand-cream'
                      : 'border-brand-warm/60 bg-white hover:border-brand-mocha'
                  }`}
                >
                  <p className="font-semibold">{q.label}</p>
                  <p className={`text-sm ${quantityId === q.id ? 'text-brand-cream/80' : 'text-brand-mocha'}`}>
                    {formatLitres(q.quantityMl)}
                    {config.priceConfig
                      ? ` · ${formatPaise(Math.round((config.priceConfig.pricePerLitrePaise * q.quantityMl) / 1000))}`
                      : ''}
                  </p>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Delivery location</CardTitle>
              <CardDescription>
                {config.serviceArea
                  ? `Inside ${config.serviceArea.name} (radius ${config.serviceArea.radiusMeters} m).`
                  : ''}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="location">Campus delivery point</Label>
                <Select
                  id="location"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                >
                  {config.locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                  <option value="__custom__">Custom point (enter coordinates)</option>
                </Select>
              </div>
              {locationId === '__custom__' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="customName">Location name *</Label>
                    <Input
                      id="customName"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="e.g. Near Main Gate, SOE"
                      required
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="lat">Latitude *</Label>
                      <Input
                        id="lat"
                        inputMode="decimal"
                        value={lat}
                        onChange={(e) => setLat(e.target.value)}
                        placeholder="10.0438"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lng">Longitude *</Label>
                      <Input
                        id="lng"
                        inputMode="decimal"
                        value={lng}
                        onChange={(e) => setLng(e.target.value)}
                        placeholder="76.3287"
                        required
                      />
                    </div>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={useMyLocation} disabled={locating}>
                    <LocateFixed className="size-4" />
                    {locating ? 'Reading location…' : 'Use my current location'}
                  </Button>
                </>
              )}
              <div className="space-y-2">
                <Label htmlFor="instructions">Delivery instructions (optional)</Label>
                <Textarea
                  id="instructions"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="e.g. Parked near the library entrance, blue scooter"
                  maxLength={300}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payment method</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('UPI')}
                className={`flex items-center gap-3 rounded-lg border p-4 text-left ${
                  paymentMethod === 'UPI'
                    ? 'border-brand-espresso bg-brand-espresso text-brand-cream'
                    : 'border-brand-warm/60 bg-white hover:border-brand-mocha'
                }`}
              >
                <CreditCard className="size-5" />
                <span>
                  <span className="block font-semibold">UPI (online)</span>
                  <span className={`block text-xs ${paymentMethod === 'UPI' ? 'text-brand-cream/80' : 'text-brand-mocha'}`}>
                    Pay now through the payment gateway
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('CASH')}
                className={`flex items-center gap-3 rounded-lg border p-4 text-left ${
                  paymentMethod === 'CASH'
                    ? 'border-brand-espresso bg-brand-espresso text-brand-cream'
                    : 'border-brand-warm/60 bg-white hover:border-brand-mocha'
                }`}
              >
                <Banknote className="size-5" />
                <span>
                  <span className="block font-semibold">Cash on delivery</span>
                  <span className={`block text-xs ${paymentMethod === 'CASH' ? 'text-brand-cream/80' : 'text-brand-mocha'}`}>
                    Pay the delivery person in cash
                  </span>
                </span>
              </button>
            </CardContent>
          </Card>

          <Button type="submit" size="lg" className="w-full" disabled={busy || !quantityId}>
            {busy ? 'Calculating…' : 'Calculate price & continue'}
          </Button>
        </form>
      )}

      {step === 'quote' && quote && (
        <Card>
          <CardHeader>
            <CardTitle>Order summary</CardTitle>
            <CardDescription>
              {deliveryName} · {formatLitres(quote.quantityOption.quantityMl)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-brand-mocha">Petrol ({formatLitres(quote.quantityOption.quantityMl)})</dt>
                <dd className="font-medium">{formatPaise(quote.breakdown.petrolSubtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-brand-mocha">Delivery charge</dt>
                <dd className="font-medium">{formatPaise(quote.breakdown.deliveryChargePaise)}</dd>
              </div>
              {quote.breakdown.feesPaise > 0 && (
                <div className="flex justify-between">
                  <dt className="text-brand-mocha">Platform fee</dt>
                  <dd className="font-medium">{formatPaise(quote.breakdown.feesPaise)}</dd>
                </div>
              )}
              {quote.breakdown.discountPaise > 0 && (
                <div className="flex justify-between">
                  <dt className="text-brand-mocha">Discount</dt>
                  <dd className="font-medium">−{formatPaise(quote.breakdown.discountPaise)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-brand-warm/40 pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatPaise(quote.breakdown.totalAmountPaise)}</dd>
              </div>
            </dl>
            <p className="text-xs text-brand-mocha">
              Distance from campus centre: {Math.round(quote.distanceMeters)} m ·{' '}
              {paymentMethod === 'UPI' ? 'UPI payment' : 'Cash on delivery'}
              {quote.isSimulated ? ' · Demo mode' : ''}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('form')} disabled={busy}>
                Back
              </Button>
              <Button className="flex-1" onClick={() => void createOrder()} disabled={busy}>
                {busy ? 'Placing order…' : `Place order — ${formatPaise(quote.breakdown.totalAmountPaise)}`}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {(step === 'created' || step === 'paying' || step === 'done') && order && (
        <Card>
          <CardHeader>
            <CardTitle>
              {step === 'done' ? 'Order confirmed' : `Order ${order.orderCode} placed`}
            </CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-2">
              <StatusBadge status={order.status} />
              <StatusBadge status={order.paymentStatus} />
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-brand-mocha">Total</dt>
                <dd className="font-semibold">{formatPaise(order.totalAmountPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-brand-mocha">Delivery point</dt>
                <dd className="font-medium">{order.deliveryLocationName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-brand-mocha">Payment method</dt>
                <dd className="font-medium">{order.paymentMethod === 'CASH' ? 'Cash on delivery' : 'UPI'}</dd>
              </div>
            </dl>

            {pin && (
              <Alert variant="info" title="Your delivery PIN — shown once only">
                <p className="font-mono text-2xl font-bold tracking-[0.3em] text-brand-espresso">
                  {pin}
                </p>
                <p>
                  Share this PIN with the delivery person when they arrive. It will not be
                  shown again on this site.
                </p>
              </Alert>
            )}

            {payNote && (
              <Alert variant={payConfigured === false ? 'warning' : 'info'}>{payNote}</Alert>
            )}

            <div className="flex flex-wrap gap-2">
              {order.paymentMethod === 'UPI' &&
                order.paymentStatus === 'PAYMENT_PENDING' &&
                step !== 'paying' && (
                  <Button onClick={() => void startUpiPayment()} disabled={busy}>
                    {busy ? 'Starting payment…' : 'Pay by UPI now'}
                  </Button>
                )}
              {step === 'paying' && (
                <Button disabled>
                  <CreditCard className="size-4" /> Payment window open…
                </Button>
              )}
              <Button variant="outline" asChild>
                <Link to={`/orders/${order.id}`}>View order</Link>
              </Button>
              <Button variant="ghost" onClick={() => navigate('/orders')}>
                All my orders
              </Button>
            </div>
          </CardContent>
        </Card>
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
          <p className="text-center font-mono text-4xl font-bold tracking-[0.4em] text-brand-espresso">
            {pin ?? '····'}
          </p>
          <DialogFooter>
            <Button onClick={() => setPinOpen(false)}>I have saved it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {step !== 'form' && (
        <p className="flex items-center gap-2 text-sm text-brand-mocha">
          <MapPin className="size-4" />
          Track this order from My orders — status refreshes automatically.
        </p>
      )}
    </div>
  );
}
