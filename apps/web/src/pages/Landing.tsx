import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Fuel,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { PublicConfig } from '../lib/types';
import { formatLitres, formatPaise } from '../lib/format';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Alert, LoadingState } from '../components/ui/feedback';
import { Badge } from '../components/ui/badge';

export function Landing() {
  const { user, isStudent, isAdmin } = useAuth();
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const cfg = await api.publicConfig();
      setConfig(cfg);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load live service information.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const pricePerLitre = config?.priceConfig?.pricePerLitrePaise;
  const serviceAvailable = config?.settings?.serviceAvailable ?? null;

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="rounded-2xl bg-brand-espresso px-6 py-12 text-brand-cream sm:px-12">
        <div className="max-w-2xl">
          <Badge variant="secondary" className="mb-4 bg-brand-taupe/30 text-brand-cream">
            CUSAT · School of Engineering
          </Badge>
          <h1 className="font-serif text-4xl font-bold leading-tight sm:text-5xl">
            Petrol, delivered to your spot on campus.
          </h1>
          <p className="mt-4 text-lg text-brand-cream/80">
            Order petrol by the litre, pick a campus delivery point, and pay by UPI or
            cash on delivery. Built for CUSAT SOE students.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {user ? (
              isAdmin ? (
                <Button size="lg" variant="secondary" asChild>
                  <Link to="/admin">
                    Open admin dashboard <ArrowRight />
                  </Link>
                </Button>
              ) : isStudent ? (
                <Button size="lg" variant="secondary" asChild>
                  <Link to="/order/new">
                    Order petrol <ArrowRight />
                  </Link>
                </Button>
              ) : (
                <Button size="lg" variant="secondary" asChild>
                  <Link to="/profile">View my profile</Link>
                </Button>
              )
            ) : (
              <>
                <Button size="lg" variant="secondary" asChild>
                  <Link to="/register">
                    Register to order <ArrowRight />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="border-brand-cream/40 bg-transparent text-brand-cream hover:bg-brand-cream/10"
                  asChild
                >
                  <Link to="/login">Log in</Link>
                </Button>
              </>
            )}
          </div>
          <p className="mt-4 text-sm text-brand-cream/60">
            New student accounts are verified by an administrator before ordering.
          </p>
        </div>
      </section>

      {/* Live status + pricing */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold">Live service status</h2>
          <Button variant="ghost" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="size-4" />
            Refresh
          </Button>
        </div>

        {loading ? (
          <LoadingState label="Loading live pricing…" />
        ) : error || !config ? (
          <Alert variant="error" title="Live service information is unavailable right now">
            <p>
              The CampusFuel server answered with an error (
              {error ?? 'no data'}). Pricing, quantities and delivery locations cannot be
              shown until the server is healthy again. Your orders are not affected — this
              page simply cannot fetch fresh data.
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
              Try again
            </Button>
          </Alert>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader>
                <CardDescription>Service status</CardDescription>
                <CardTitle>
                  {serviceAvailable === null
                    ? 'Unknown'
                    : serviceAvailable
                      ? 'Available'
                      : 'Paused'}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-brand-mocha">
                {serviceAvailable === false
                  ? 'Ordering is paused by the administrator.'
                  : `Operating hours: ${config.settings?.operatingHours ?? '—'}`}
                {config.settings?.isLiveOperationsEnabled === false && (
                  <p className="mt-1">Demo mode — simulated payments.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Price per litre</CardDescription>
                <CardTitle>
                  {pricePerLitre != null ? formatPaise(pricePerLitre) : 'Not set'}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-brand-mocha">
                {config.priceConfig
                  ? `Platform fee ${formatPaise(config.priceConfig.platformFeePaise)}${
                      config.priceConfig.promoDiscountPaise
                        ? ` · Discount ${formatPaise(config.priceConfig.promoDiscountPaise)}`
                        : ''
                    }`
                  : 'No active price configuration.'}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Delivery charge</CardDescription>
                <CardTitle>
                  {config.deliveryCharge
                    ? formatPaise(config.deliveryCharge.chargePaise)
                    : 'Not set'}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-brand-mocha">
                {config.deliveryCharge?.freeAbovePaise
                  ? `Free above ${formatPaise(config.deliveryCharge.freeAbovePaise)}`
                  : 'Standard CUSAT SOE delivery.'}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Service area</CardDescription>
                <CardTitle>{config.serviceArea?.name ?? 'Not set'}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-brand-mocha">
                {config.serviceArea
                  ? `Delivery radius ${config.serviceArea.radiusMeters} m around the campus centre.`
                  : 'No active service area configured.'}
              </CardContent>
            </Card>
          </div>
        )}
      </section>

      {/* Quantities */}
      {config && config.quantities.length > 0 && (
        <section>
          <h2 className="mb-4 font-serif text-2xl font-bold">Petrol quantities</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {config.quantities.map((q) => (
              <Card key={q.id}>
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="font-semibold">{q.label}</p>
                    <p className="text-sm text-brand-mocha">{formatLitres(q.quantityMl)}</p>
                  </div>
                  <p className="font-serif text-lg font-bold">
                    {pricePerLitre != null
                      ? formatPaise(Math.round((pricePerLitre * q.quantityMl) / 1000))
                      : '—'}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="mt-2 text-xs text-brand-mocha">
            Petrol price shown before delivery charge and fees. The exact total is
            calculated when you place an order.
          </p>
        </section>
      )}

      {/* Locations */}
      {config && config.locations.length > 0 && (
        <section>
          <h2 className="mb-4 font-serif text-2xl font-bold">Campus delivery points</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {config.locations.map((loc) => (
              <Card key={loc.id}>
                <CardContent className="flex items-start gap-3 p-5">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-brand-mocha" />
                  <div>
                    <p className="font-semibold">{loc.name}</p>
                    {loc.description && (
                      <p className="text-sm text-brand-mocha">{loc.description}</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* How it works */}
      <section>
        <h2 className="mb-4 font-serif text-2xl font-bold">How it works</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <ShieldCheck className="size-6 text-brand-mocha" />
              <CardTitle className="text-base">1 · Register &amp; get verified</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-brand-mocha">
              Create a student account with your mobile number. An administrator verifies
              it — then you can order.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Fuel className="size-6 text-brand-mocha" />
              <CardTitle className="text-base">2 · Pick quantity &amp; location</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-brand-mocha">
              Choose a petrol quantity and a campus delivery point. The price is
              calculated exactly before you confirm.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Wallet className="size-6 text-brand-mocha" />
              <CardTitle className="text-base">3 · Pay &amp; collect</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-brand-mocha">
              Pay by UPI or cash on delivery. You get a 4-digit delivery PIN at order
              time — share it with the delivery person to complete the order.
            </CardContent>
          </Card>
        </div>
        <p className="mt-4 flex items-center gap-2 text-sm text-brand-mocha">
          <Clock className="size-4" />
          Also available as an installable app — see the download page in the mobile app
          release or ask an administrator for the link.
        </p>
      </section>
    </div>
  );
}
