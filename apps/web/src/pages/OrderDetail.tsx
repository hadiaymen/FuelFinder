import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { DirectUpiPayment } from '../components/DirectUpiPayment';
import { OrderProgress } from '../components/OrderProgress';
import { MaterialSymbol } from '../components/MaterialSymbol';
import type { Order, ServiceArea } from '../lib/types';
import { formatDateTime, formatLitres, formatPaise } from '../lib/format';
import { Alert, LoadingState } from '../components/ui/feedback';
import { loadLeaflet } from '../lib/leaflet';
import type { LeafletMap } from '../lib/leaflet';

const POLL_MS = 30000;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Read-only delivery-route map: dashed cyan route from the service-area
 * centre to the delivery location, with the project's cyan-dot + charcoal
 * label-chip destination marker. There is NO rider pin — the backend has
 * no live rider position, so none is drawn. If Leaflet fails to load, the
 * card falls back to the location name and an honest note.
 */
function TrackingMap({
  order,
  serviceArea,
}: {
  order: Order;
  serviceArea: ServiceArea | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const dest: [number, number] = [order.latitude, order.longitude];
  const origin: [number, number] | null = serviceArea
    ? [serviceArea.centerLat, serviceArea.centerLng]
    : null;

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;
    (async () => {
      try {
        const L = await loadLeaflet();
        if (cancelled || !containerRef.current) return;
        map = L.map(containerRef.current, {
          zoomControl: false,
          attributionControl: true,
          dragging: false,
          scrollWheelZoom: false,
          doubleClickZoom: false,
          touchZoom: false,
          keyboard: false,
        });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map);
        if (origin) {
          L.polyline([origin, dest], {
            color: '#12AEEB',
            weight: 3.5,
            dashArray: '6 4',
          }).addTo(map);
          map.fitBounds(L.latLngBounds([origin, dest]));
        } else {
          map.setView(dest, 16);
        }
        const marker = L.marker(dest, {
          icon: L.divIcon({
            className: '',
            html: `<div style="position:relative;width:220px;height:28px"><span style="position:absolute;left:0;top:2px;width:24px;height:24px;border-radius:9999px;background:#12AEEB;border:2px solid #fff;box-shadow:0 4px 12px rgba(18,174,235,0.4);display:flex;align-items:center;justify-content:center"><span style="width:8px;height:8px;border-radius:9999px;background:#fff"></span></span><span style="position:absolute;left:32px;top:5px;padding:2px 8px;border-radius:6px;background:#303030;color:#fff;font:500 11px/14px Inter,sans-serif;white-space:nowrap">${escapeHtml(order.deliveryLocationName)}</span></div>`,
            iconSize: [220, 28],
            iconAnchor: [14, 14],
          }),
        });
        marker.addTo(map);
        setTimeout(() => map?.invalidateSize(), 100);
      } catch (err) {
        if (!cancelled) {
          setMapError(
            err instanceof Error ? err.message : 'The map could not be loaded.',
          );
        }
      }
    })();
    return () => {
      cancelled = true;
      map?.remove();
      map = null;
    };
    // Initialise once; the route is static per order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section
      className="relative h-[168px] w-full overflow-hidden rounded-lg bg-light-surface-subtle shadow-[0_6px_18px_rgba(0,0,0,0.06)]"
      aria-label="Delivery route map"
    >
      <div ref={containerRef} className="h-full w-full" />
      {mapError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
          <MaterialSymbol name="location_on" size={24} className="text-muted-text" />
          <p className="font-body text-body-sm text-muted-text">
            {order.deliveryLocationName} — the map could not be loaded ({mapError})
          </p>
        </div>
      )}
    </section>
  );
}

/**
 * Order tracking — Stitch 06, rebuilt as React.
 * Metadata and the 5-step progress come from the REAL backend status
 * (polled every 30 s; the server has no live push). No fake rider, no
 * invented ETA: the backend has neither, so neither is shown.
 */
export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [order, setOrder] = useState<Order | null>(null);
  const [serviceArea, setServiceArea] = useState<ServiceArea | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!id) return;
      if (!silent) setLoading(true);
      try {
        const { order: o } = await api.getOrder(id);
        setOrder(o);
        setError(null);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Could not load the order.');
      } finally {
        setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    void load();
    const t = window.setInterval(() => void load(true), POLL_MS);
    return () => window.clearInterval(t);
  }, [load]);

  // Service-area centre for the route polyline (loaded once; the map
  // degrades to the delivery point alone if the config is unavailable).
  useEffect(() => {
    let cancelled = false;
    void api
      .publicConfig()
      .then((cfg) => {
        if (!cancelled) setServiceArea(cfg.serviceArea);
      })
      .catch(() => {
        /* config unavailable — the map still shows the delivery point */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cancel = async () => {
    if (!id || !order) return;
    if (!window.confirm(`Cancel order ${order.orderCode}? This cannot be undone.`)) return;
    setBusy(true);
    setActionError(null);
    try {
      const { order: updated } = await api.cancelOrder(id);
      setOrder(updated);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not cancel the order.');
    } finally {
      setBusy(false);
    }
  };

  const canCancel =
    order && ['ORDER_PLACED', 'PAYMENT_PENDING', 'ADMIN_REVIEWING'].includes(order.status);

  if (loading) return <LoadingState label="Loading order…" />;
  if (error || !order) {
    return (
      <Alert variant="error" title="Could not load this order">
        {error ?? 'Order not found.'}
      </Alert>
    );
  }

  const item = order.items?.[0];
  const qty = item ? formatLitres(item.quantityMlSnapshot) : null;

  // Delivery info: the real location name and the real delivery fee. The
  // project shows "15–20 mins • Gate 1" — the backend has no ETA and no
  // gate number, so those are not shown.
  const deliveryFee =
    order.deliveryChargePaise > 0
      ? `Delivery ${formatPaise(order.deliveryChargePaise)}`
      : 'Free delivery';
  const paymentText =
    order.paymentMethod === 'CASH'
      ? 'Cash on delivery'
      : order.paymentStatus === 'PAYMENT_CONFIRMED'
        ? 'Paid • UPI'
        : order.paymentStatus === 'PAYMENT_FAILED'
          ? 'Failed • UPI'
          : 'Pending • UPI';

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header — Stitch 06 */}
      <header className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Back to home"
          onClick={() => navigate('/')}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-subtle text-main-text shadow-[0_4px_12px_rgba(0,0,0,0.05)] transition-colors duration-state-change hover:bg-light-grey"
        >
          <MaterialSymbol name="chevron_left" size={20} />
        </button>
        <h1 className="font-title text-title-lg text-main-text">Order Tracking</h1>
        <span className="h-10 w-10" aria-hidden="true" />
      </header>

      <TrackingMap order={order} serviceArea={serviceArea} />

      {/* Dark charcoal order metadata card — Stitch 06 */}
      <article className="flex flex-col gap-gutter-md rounded-lg bg-charcoal p-gutter-lg text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.16)]">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="min-w-0">
            <p className="font-label text-label-sm text-light-grey">Order ID</p>
            <h2 className="truncate font-title text-title-lg tabular-nums text-on-charcoal">
              #{order.orderCode}
            </h2>
          </div>
          <span className="shrink-0 rounded bg-cyan-blue px-3 py-1 font-label text-label-sm tabular-nums text-charcoal">
            {qty ? `${qty} • ` : ''}
            {formatPaise(order.totalAmountPaise)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-gutter-md border-t border-light-surface/10 pt-gutter-sm">
          <div className="min-w-0">
            <p className="font-label text-label-sm text-light-grey">Delivery Info</p>
            <p className="truncate font-title text-title-sm tabular-nums text-on-charcoal">
              {order.deliveryLocationName}
            </p>
            <p className="font-body text-body-sm text-light-grey">{deliveryFee}</p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-grey">Payment Status</p>
            <p className="font-title text-title-sm text-on-charcoal">{paymentText}</p>
          </div>
        </div>
      </article>

      {/* Vertical 5-step order progress — Stitch 06 */}
      <section
        className="rounded-lg bg-light-grey p-gutter-xl"
        aria-label="Order progress"
      >
        <h3 className="mb-4 font-title text-title-sm text-main-text">Live Status</h3>
        <OrderProgress
          status={order.status}
          statusHistory={order.statusHistory}
          locationName={order.deliveryLocationName}
        />
      </section>

      {actionError && (
        <Alert variant="error" title="Action failed">
          {actionError}
        </Alert>
      )}

      {order.paymentMethod === 'UPI' &&
        order.paymentStatus === 'PAYMENT_PENDING' &&
        order.status === 'PAYMENT_PENDING' && (
          <DirectUpiPayment order={order} onOrderChange={setOrder} />
        )}
      {order.paymentMethod === 'UPI' && order.paymentStatus === 'PAYMENT_CONFIRMED' && (
        <Alert variant="info" title="Payment confirmed">
          Your UPI payment has been confirmed by the admin
          {order.payment?.providerPaymentId
            ? ` (reference ${order.payment.providerPaymentId})`
            : ''}
          . Thank you!
        </Alert>
      )}

      {/* Details the project has no slot for, kept so real order data is not lost */}
      {(order.deliveryInstructions || order.receiptNumber || order.googleMapsUrl) && (
        <section
          aria-label="Order details"
          className="flex flex-col gap-gutter-sm rounded-lg bg-light-surface-subtle p-gutter-lg"
        >
          <p className="font-body text-body-sm text-muted-text">
            Placed {formatDateTime(order.createdAt)}
            {` · Price per litre ${formatPaise(order.pricePerLitrePaiseSnapshot)}`}
          </p>
          {order.deliveryInstructions && (
            <p className="font-body text-body-sm text-main-text">
              {order.deliveryInstructions}
            </p>
          )}
          {order.receiptNumber && (
            <p className="font-body text-body-sm text-muted-text">
              Receipt {order.receiptNumber}
            </p>
          )}
          {order.googleMapsUrl && (
            <a
              href={order.googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-label text-label-md text-main-text underline"
            >
              Open in Google Maps
              <MaterialSymbol name="open_in_new" size={14} />
            </a>
          )}
        </section>
      )}

      <div className="flex flex-col gap-gutter-sm">
        {canCancel && (
          <button
            type="button"
            onClick={() => void cancel()}
            disabled={busy}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-md bg-light-grey px-6 py-3.5 font-label text-label-lg text-main-text transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-50"
          >
            <MaterialSymbol name="close" size={18} />
            {busy ? 'Cancelling…' : 'Cancel order'}
          </button>
        )}
        <div className="flex gap-gutter-sm">
          <button
            type="button"
            aria-label="Refresh order status"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-md bg-light-grey px-6 py-3.5 font-label text-label-lg text-main-text transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-50"
          >
            <MaterialSymbol name="refresh" size={18} />
            Refresh
          </button>
          <Link
            to="/orders"
            className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-md bg-light-grey px-6 py-3.5 font-label text-label-lg text-main-text transition-colors duration-state-change hover:bg-light-surface-container"
          >
            <MaterialSymbol name="receipt_long" size={18} />
            All my orders
          </Link>
        </div>
      </div>
    </div>
  );
}
