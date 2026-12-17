import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import type { Order, PublicConfig, QuantityOption } from '../lib/types';
import { formatLitres, formatPaise, statusLabel } from '../lib/format';
import { useAuth } from '../lib/auth';
import { Alert, LoadingState } from '../components/ui/feedback';
import { MaterialSymbol } from '../components/MaterialSymbol';
import { cn } from '../components/ui/utils';

const TERMINAL_STATUSES = ['COMPLETED', 'REJECTED', 'CANCELLED', 'PAYMENT_FAILED'];

/** Project quantity names/icons, keyed by quantityMl (fallback: backend label). */
function quantityMeta(q: QuantityOption): { name: string; icon: string } {
  switch (q.quantityMl) {
    case 500:
      return { name: 'Quick Order', icon: 'bolt' };
    case 1000:
      return { name: 'Standard Order', icon: 'local_gas_station' };
    case 1500:
      return { name: 'Extended Order', icon: 'water_drop' };
    case 2000:
      return { name: 'Maximum Order', icon: 'ev_station' };
    default:
      return { name: q.label, icon: 'local_gas_station' };
  }
}

/**
 * Student home — Stitch 01 (Home Dashboard), rebuilt as React.
 * Everything shown is live data from the backend: price per litre, delivery
 * charge, quantities, locations and the student's own orders. The Stitch
 * example numbers (₹106/L, "15–20 mins", PTR-2048) are never used — the
 * backend has no ETA field, so the Delivery cell shows the real delivery fee.
 */
export function Home() {
  const { user, verificationStatus } = useAuth();
  const navigate = useNavigate();
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [selectedId, setSelectedId] = useState('');
  const [tab, setTab] = useState<'order' | 'my-orders'>('order');

  useEffect(() => {
    (async () => {
      try {
        const cfg = await api.publicConfig();
        setConfig(cfg);
        const preferred =
          cfg.quantities.find((q) => q.quantityMl === 1000) ?? cfg.quantities[0];
        if (preferred) setSelectedId(preferred.id);
      } catch (err) {
        setConfigError(
          err instanceof ApiError ? err.message : 'Could not load live service information.',
        );
      } finally {
        setLoading(false);
      }
    })();
    (async () => {
      try {
        const list = await api.myOrders();
        setOrders(
          [...list].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
        );
      } catch {
        /* The orders panel is a nicety; the rest of the page works without it. */
      } finally {
        setOrdersLoading(false);
      }
    })();
  }, []);

  const pricePerLitre = config?.priceConfig?.pricePerLitrePaise ?? null;
  const deliveryFee = config?.deliveryCharge?.chargePaise ?? 0;
  const serviceAvailable = config?.settings?.serviceAvailable ?? false;
  const operatingHours = config?.settings?.operatingHours ?? '';
  const firstName = user?.fullName.split(' ')[0] ?? 'there';

  const activeOrder = useMemo(
    () => orders.find((o) => !TERMINAL_STATUSES.includes(o.status)) ?? null,
    [orders],
  );
  const recentCompleted = useMemo(
    () => orders.find((o) => o.status === 'COMPLETED') ?? null,
    [orders],
  );
  const campusZone =
    config?.serviceArea?.name ?? config?.locations[0]?.name ?? 'CUSAT Main Campus';
  const todayLine = `${new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })} • Campus Hours ${operatingHours}`;

  const goOrder = (q: QuantityOption) => {
    setSelectedId(q.id);
    navigate('/order/new', { state: { quantityMl: q.quantityMl } });
  };

  if (loading) return <LoadingState label="Loading PETRO…" />;

  if (configError || !config) {
    return (
      <Alert variant="error" title="Live service information is unavailable">
        {configError ?? 'Could not load pricing, quantities or locations from the server.'}{' '}
        Please try again later.
      </Alert>
    );
  }

  return (
    <main className="flex flex-col gap-gutter-xl">
      {/* Header: logo + greeting + notifications */}
      <header className="flex items-start justify-between">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-charcoal text-on-charcoal">
              <MaterialSymbol name="local_gas_station" size={13} filled className="text-cyan-blue" />
            </span>
            <span className="font-label text-label-md uppercase tracking-widest text-main-text">
              PETRO
            </span>
          </div>
          <h1 className="font-headline text-headline-md text-main-text">
            Hello, {firstName}
          </h1>
        </div>
        <Link
          to="/orders"
          aria-label="Notifications"
          className="relative flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-subtle text-main-text shadow-[0_4px_12px_rgba(0,0,0,0.05)] transition-transform duration-state-change ease-state-change active:scale-95"
        >
          <MaterialSymbol name="notifications" size={20} />
          {activeOrder && (
            <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-cyan-blue" />
          )}
        </Link>
      </header>

      {verificationStatus && verificationStatus !== 'APPROVED' && (
        <Alert variant="warning" title="Your account is not approved yet">
          Only approved students can place orders. An administrator needs to verify
          your account first — check{' '}
          <Link className="underline" to="/orders">
            My orders
          </Link>{' '}
          for your current status.
        </Alert>
      )}

      {!serviceAvailable && (
        <Alert variant="warning" title="Petrol service is paused">
          Ordering is currently paused by the administrator. You can browse prices and
          locations, but orders are disabled until service resumes.
        </Alert>
      )}

      {/* Dark charcoal information card */}
      <article
        aria-label="Campus fuel status"
        className="flex w-full flex-col gap-gutter-lg rounded-lg bg-charcoal p-gutter-xl text-on-charcoal shadow-[0_12px_28px_rgba(48,48,48,0.16)]"
      >
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-display text-display-lg-mobile tabular-nums text-on-charcoal">
              {pricePerLitre != null ? `${formatPaise(pricePerLitre)}/L` : 'Price not set'}
            </span>
            <span className="font-title text-title-sm text-on-charcoal">
              {serviceAvailable ? 'Petrol Service Available' : 'Petrol Service Paused'}
            </span>
            <span className="font-body text-body-sm text-light-grey">{todayLine}</span>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-light-surface/10">
            <MaterialSymbol name="local_gas_station" size={26} filled className="text-cyan-blue" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-gutter-sm border-t border-light-surface/10 pt-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-grey">Order Status</span>
            <span className="font-title text-title-sm text-on-charcoal">
              {activeOrder ? statusLabel(activeOrder.status) : 'No active order'}
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-grey">Delivery</span>
            <span className="font-title text-title-sm tabular-nums text-on-charcoal">
              {formatPaise(deliveryFee)}
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-grey">Campus Zone</span>
            <span className="font-title text-title-sm text-on-charcoal">{campusZone}</span>
          </div>
        </div>
      </article>

      {/* Segmented tabs: Order | My Orders */}
      <div className="w-full">
        <div role="tablist" aria-label="Dashboard view" className="grid grid-cols-2 gap-gutter-md">
          {(
            [
              { id: 'order', label: 'Order' },
              { id: 'my-orders', label: 'My Orders' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={active}
                aria-controls={`panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={cn(
                  'flex min-h-[40px] items-center justify-center rounded px-4 py-2 transition-colors duration-state-change ease-state-change',
                  active
                    ? 'bg-charcoal text-on-charcoal shadow-[0_6px_16px_rgba(48,48,48,0.16)]'
                    : 'bg-light-surface text-main-text shadow-[0_6px_18px_rgba(0,0,0,0.06)]',
                )}
              >
                <span className="font-label text-label-lg">{t.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'order' && (
          <div role="tabpanel" id="panel-order" aria-labelledby="tab-order" className="mt-5">
            <div className="grid grid-cols-2 items-stretch gap-gutter-lg">
              {config.quantities.map((q) => {
                const meta = quantityMeta(q);
                const active = q.id === selectedId;
                const price =
                  pricePerLitre != null
                    ? Math.round((pricePerLitre * q.quantityMl) / 1000)
                    : null;
                return (
                  <button
                    key={q.id}
                    type="button"
                    disabled={!serviceAvailable}
                    onClick={() => goOrder(q)}
                    className={cn(
                      'flex h-full flex-col justify-between gap-gutter-xl rounded-lg p-gutter-lg text-left transition-transform duration-state-change ease-state-change active:scale-[0.98] disabled:opacity-50',
                      active
                        ? 'bg-charcoal text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.16)]'
                        : 'bg-light-grey text-on-light-grey',
                    )}
                  >
                    <div className="flex items-start justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-light-surface text-charcoal">
                        <MaterialSymbol name={meta.icon} size={20} />
                      </span>
                      <span
                        className={cn(
                          'flex h-10 w-6 justify-center rounded-full p-1',
                          active ? 'items-start bg-cyan-blue' : 'items-end bg-charcoal',
                        )}
                      >
                        <span className="h-4 w-4 rounded-full bg-light-surface" />
                      </span>
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <h2
                        className={cn(
                          'font-title text-title-md',
                          active ? 'text-on-charcoal' : 'text-main-text',
                        )}
                      >
                        {meta.name}
                      </h2>
                      <p
                        className={cn(
                          'font-body text-body-sm tabular-nums',
                          active ? 'text-light-grey' : 'text-muted-text',
                        )}
                      >
                        {formatLitres(q.quantityMl)} • {price != null ? formatPaise(price) : '—'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'my-orders' && (
          <div
            role="tabpanel"
            id="panel-my-orders"
            aria-labelledby="tab-my-orders"
            className="mt-5"
          >
            {ordersLoading ? (
              <LoadingState label="Loading your orders…" />
            ) : !activeOrder && !recentCompleted ? (
              <p className="rounded-lg bg-light-grey p-gutter-lg text-center font-body text-body-md text-muted-text">
                No orders yet — your campus fuel orders will appear here.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {activeOrder && (
                  <Link
                    to={`/orders/${activeOrder.id}`}
                    className="flex items-center justify-between rounded-lg bg-charcoal p-gutter-lg text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.16)]"
                  >
                    <div className="flex items-center gap-gutter-md">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-light-surface text-charcoal">
                        <MaterialSymbol name="two_wheeler" size={20} className="text-cyan-blue" />
                      </span>
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-title text-title-md tabular-nums text-on-charcoal">
                          Order #{activeOrder.orderCode}
                        </span>
                        <span className="font-body text-body-sm tabular-nums text-light-grey">
                          {formatLitres(
                            activeOrder.items[0]?.quantityMlSnapshot ?? 0,
                          )}{' '}
                          • {activeOrder.deliveryLocationName} •{' '}
                          {statusLabel(activeOrder.status)}
                        </span>
                      </div>
                    </div>
                    <MaterialSymbol name="chevron_right" size={20} className="text-cyan-blue" />
                  </Link>
                )}
                {recentCompleted && (
                  <Link
                    to={`/orders/${recentCompleted.id}`}
                    className="flex items-center justify-between rounded-lg bg-light-grey p-gutter-lg text-on-light-grey"
                  >
                    <div className="flex items-center gap-gutter-md">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-light-surface text-charcoal">
                        <MaterialSymbol name="receipt_long" size={20} />
                      </span>
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-title text-title-md tabular-nums text-main-text">
                          Order #{recentCompleted.orderCode}
                        </span>
                        <span className="font-body text-body-sm tabular-nums text-muted-text">
                          {formatLitres(
                            recentCompleted.items[0]?.quantityMlSnapshot ?? 0,
                          )}{' '}
                          • {formatPaise(recentCompleted.totalAmountPaise)} • Completed
                        </span>
                      </div>
                    </div>
                    <MaterialSymbol name="chevron_right" size={20} className="text-muted-text" />
                  </Link>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
