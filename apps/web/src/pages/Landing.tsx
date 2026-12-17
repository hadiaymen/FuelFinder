import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import type { PublicConfig } from '../lib/types';
import { formatLitres, formatPaise } from '../lib/format';
import { useAuth } from '../lib/auth';
import { Home } from './Home';
import { PetroLogoTile } from '../components/PetroMark';
import { MaterialSymbol } from '../components/MaterialSymbol';
import { Button } from '../components/ui/button';
import { Alert, LoadingState } from '../components/ui/feedback';
import { Badge } from '../components/ui/badge';

const howItWorks = [
  {
    step: 'Step 1',
    icon: 'verified',
    title: 'Register & get verified',
    body: 'Create a student account with your mobile number. An administrator verifies it — then you can order.',
  },
  {
    step: 'Step 2',
    icon: 'local_gas_station',
    title: 'Pick quantity & location',
    body: 'Choose a petrol quantity and a campus delivery point. The price is calculated exactly before you confirm.',
  },
  {
    step: 'Step 3',
    icon: 'payments',
    title: 'Pay & collect',
    body: 'Pay by UPI or cash on delivery. You get a 4-digit delivery PIN at order time — share it with the delivery person to complete the order.',
  },
];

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

  // Logged-in students land straight on the PETRO home screen (Stitch 03).
  if (user && isStudent) return <Home />;

  return (
    <div className="space-y-section">
      {/* Hero — charcoal card, Stitch 01 language */}
      <section className="rounded-lg bg-charcoal px-gutter-xl py-gutter-xl text-on-charcoal shadow-[0_12px_28px_rgba(48,48,48,0.16)]">
        <div className="flex items-center gap-gutter-sm">
          <PetroLogoTile size={32} />
          <span className="font-label text-label-md uppercase tracking-widest text-on-charcoal">
            Petro
          </span>
        </div>
        <Badge variant="secondary" className="mt-4 border-white/20 bg-white/10 text-white">
          CUSAT · School of Engineering
        </Badge>
        <h1 className="mt-4 font-headline text-headline-lg text-on-charcoal">
          Fuel when you need it.
        </h1>
        <p className="mt-2 font-body text-body-md text-light-grey">
          Order petrol by the litre, pick a campus delivery point, and pay by UPI or
          cash on delivery. Built for CUSAT SOE students.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          {user ? (
            isAdmin ? (
              <Button
                className="w-full bg-light-surface text-charcoal shadow-none hover:bg-light-grey"
                asChild
              >
                <Link to="/admin">
                  Open admin dashboard <MaterialSymbol name="arrow_forward" size={18} />
                </Link>
              </Button>
            ) : isStudent ? (
              <Button
                className="w-full bg-light-surface text-charcoal shadow-none hover:bg-light-grey"
                asChild
              >
                <Link to="/order/new">
                  Order petrol <MaterialSymbol name="arrow_forward" size={18} />
                </Link>
              </Button>
            ) : (
              <Button
                className="w-full bg-light-surface text-charcoal shadow-none hover:bg-light-grey"
                asChild
              >
                <Link to="/profile">View my profile</Link>
              </Button>
            )
          ) : (
            <>
              <Button
                className="w-full bg-light-surface text-charcoal shadow-none hover:bg-light-grey"
                asChild
              >
                <Link to="/register">
                  Register to order <MaterialSymbol name="arrow_forward" size={18} />
                </Link>
              </Button>
              <Button
                variant="outline"
                className="w-full border-white/40 bg-transparent text-white hover:bg-white/10"
                asChild
              >
                <Link to="/login">Log in</Link>
              </Button>
            </>
          )}
        </div>
        <p className="mt-4 font-body text-body-sm text-light-grey/70">
          New student accounts are verified by an administrator before ordering.
        </p>
      </section>

      {/* Live status + pricing */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-main-text">Live service status</h2>
          <Button variant="ghost" size="sm" onClick={() => void load()} disabled={loading}>
            <MaterialSymbol name="refresh" size={16} />
            Refresh
          </Button>
        </div>

        {loading ? (
          <LoadingState label="Loading live pricing…" />
        ) : error || !config ? (
          <Alert variant="error" title="Live service information is unavailable right now">
            <p>
              The PETRO server answered with an error (
              {error ?? 'no data'}). Pricing, quantities and delivery locations cannot be
              shown until the server is healthy again. Your orders are not affected — this
              page simply cannot fetch fresh data.
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
              Try again
            </Button>
          </Alert>
        ) : (
          <div className="grid gap-gutter-md sm:grid-cols-2">
            <div className="rounded-lg bg-light-grey p-gutter-lg">
              <p className="font-label text-label-sm uppercase tracking-wide text-muted-text">
                Service status
              </p>
              <p className="mt-1 font-title text-title-lg text-main-text">
                {serviceAvailable === null
                  ? 'Unknown'
                  : serviceAvailable
                    ? 'Available'
                    : 'Paused'}
              </p>
              <p className="mt-1 font-body text-body-sm text-muted-text">
                {serviceAvailable === false
                  ? 'Ordering is paused by the administrator.'
                  : `Operating hours: ${config.settings?.operatingHours ?? '—'}`}
                {config.settings?.isLiveOperationsEnabled === false && (
                  <span className="block">Demo mode — simulated payments.</span>
                )}
              </p>
            </div>

            <div className="rounded-lg bg-light-grey p-gutter-lg">
              <p className="font-label text-label-sm uppercase tracking-wide text-muted-text">
                Price per litre
              </p>
              <p className="mt-1 font-title text-title-lg text-main-text">
                {pricePerLitre != null ? formatPaise(pricePerLitre) : 'Not set'}
              </p>
              <p className="mt-1 font-body text-body-sm text-muted-text">
                {config.priceConfig
                  ? `Platform fee ${formatPaise(config.priceConfig.platformFeePaise)}${
                      config.priceConfig.promoDiscountPaise
                        ? ` · Discount ${formatPaise(config.priceConfig.promoDiscountPaise)}`
                        : ''
                    }`
                  : 'No active price configuration.'}
              </p>
            </div>

            <div className="rounded-lg bg-light-grey p-gutter-lg">
              <p className="font-label text-label-sm uppercase tracking-wide text-muted-text">
                Delivery charge
              </p>
              <p className="mt-1 font-title text-title-lg text-main-text">
                {config.deliveryCharge
                  ? formatPaise(config.deliveryCharge.chargePaise)
                  : 'Not set'}
              </p>
              <p className="mt-1 font-body text-body-sm text-muted-text">
                {config.deliveryCharge?.freeAbovePaise
                  ? `Free above ${formatPaise(config.deliveryCharge.freeAbovePaise)}`
                  : 'Standard CUSAT SOE delivery.'}
              </p>
            </div>

            <div className="rounded-lg bg-light-grey p-gutter-lg">
              <p className="font-label text-label-sm uppercase tracking-wide text-muted-text">
                Service area
              </p>
              <p className="mt-1 font-title text-title-lg text-main-text">
                {config.serviceArea?.name ?? 'Not set'}
              </p>
              <p className="mt-1 font-body text-body-sm text-muted-text">
                {config.serviceArea
                  ? `Delivery radius ${config.serviceArea.radiusMeters} m around the campus centre.`
                  : 'No active service area configured.'}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Quantities */}
      {config && config.quantities.length > 0 && (
        <section>
          <h2 className="mb-4 font-headline text-headline-md text-main-text">Petrol quantities</h2>
          <div className="grid gap-gutter-md sm:grid-cols-2">
            {config.quantities.map((q) => (
              <div
                key={q.id}
                className="flex items-center justify-between rounded-lg bg-light-grey p-gutter-lg"
              >
                <div>
                  <p className="font-title text-title-sm text-main-text">{q.label}</p>
                  <p className="font-body text-body-sm text-muted-text">
                    {formatLitres(q.quantityMl)}
                  </p>
                </div>
                <p className="font-title text-title-md text-main-text">
                  {pricePerLitre != null
                    ? formatPaise(Math.round((pricePerLitre * q.quantityMl) / 1000))
                    : '—'}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-2 font-body text-body-sm text-muted-text">
            Petrol price shown before delivery charge and fees. The exact total is
            calculated when you place an order.
          </p>
        </section>
      )}

      {/* Locations */}
      {config && config.locations.length > 0 && (
        <section>
          <h2 className="mb-4 font-headline text-headline-md text-main-text">
            Campus delivery points
          </h2>
          <div className="grid gap-gutter-md sm:grid-cols-2">
            {config.locations.map((loc) => (
              <div
                key={loc.id}
                className="flex items-start gap-3 rounded-lg bg-light-grey p-gutter-lg"
              >
                <MaterialSymbol
                  name="location_on"
                  size={20}
                  className="mt-0.5 shrink-0 text-muted-text"
                />
                <div>
                  <p className="font-title text-title-sm text-main-text">{loc.name}</p>
                  {loc.description && (
                    <p className="font-body text-body-sm text-muted-text">{loc.description}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* How it works */}
      <section>
        <h2 className="mb-4 font-headline text-headline-md text-main-text">How it works</h2>
        <div className="grid gap-gutter-md">
          {howItWorks.map((step) => (
            <div key={step.title} className="rounded-lg bg-light-grey p-gutter-lg">
              <div className="flex items-center gap-gutter-md">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-light-surface text-charcoal">
                  <MaterialSymbol name={step.icon} size={20} />
                </span>
                <div>
                  <p className="font-label text-label-sm uppercase tracking-wide text-muted-text">
                    {step.step}
                  </p>
                  <p className="font-title text-title-md text-main-text">{step.title}</p>
                </div>
              </div>
              <p className="mt-3 font-body text-body-sm text-muted-text">{step.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 flex items-center gap-2 font-body text-body-sm text-muted-text">
          <MaterialSymbol name="schedule" size={16} />
          Also available as an installable app — see the download page in the mobile app
          release or ask an administrator for the link.
        </p>
      </section>
    </div>
  );
}
