import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, MapPin, RefreshCw } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { startUpiPayment } from '../lib/payment';
import type { Order } from '../lib/types';
import { formatDateTime, formatLitres, formatPaise, statusLabel } from '../lib/format';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Alert, LoadingState } from '../components/ui/feedback';
import { StatusBadge } from '../components/StatusBadge';

const POLL_MS = 30000;

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [payNote, setPayNote] = useState<string | null>(null);
  const [payBusy, setPayBusy] = useState(false);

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

  const pay = async () => {
    if (!order) return;
    setPayBusy(true);
    setPayNote(null);
    setActionError(null);
    try {
      const outcome = await startUpiPayment(order, (fresh) => setOrder(fresh));
      if (outcome.kind === 'not-configured') {
        setPayNote(
          'Online UPI checkout is not configured on the CampusFuel server yet (no Razorpay key). Your order stays payment-pending. Pay by cash on delivery instead — contact an administrator to change the payment method — or wait until online payments are enabled.',
        );
      } else if (outcome.kind === 'script-failed') {
        setPayNote('Could not load the Razorpay checkout. Check your connection and try again.');
      } else if (outcome.kind === 'dismissed') {
        setPayNote('Checkout was closed before payment. You can retry payment here.');
      } else if (outcome.kind === 'confirmed') {
        setOrder(outcome.order);
        setPayNote('Payment confirmed. Thank you!');
      } else if (outcome.kind === 'failed') {
        setPayNote('The payment was not confirmed by the gateway. You can retry payment here.');
      } else {
        setPayNote(
          'Payment is still processing — the gateway has not confirmed it yet. Check back in a minute; do not pay twice.',
        );
      }
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not start the payment.');
    } finally {
      setPayBusy(false);
    }
  };
  const canCancel =
    order && ['ORDER_PLACED', 'PAYMENT_PENDING', 'ADMIN_REVIEWING'].includes(order.status);
  const canPay =
    order &&
    order.paymentMethod === 'UPI' &&
    order.paymentStatus === 'PAYMENT_PENDING' &&
    order.status === 'PAYMENT_PENDING';

  if (loading) return <LoadingState label="Loading order…" />;
  if (error || !order) {
    return (
      <Alert variant="error" title="Could not load this order">
        {error ?? 'Order not found.'}
      </Alert>
    );
  }

  const item = order.items?.[0];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild className="w-fit">
        <Link to="/orders">
          <ArrowLeft className="size-4" /> My orders
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-bold">{order.orderCode}</h1>
          <p className="text-brand-mocha">
            Placed {formatDateTime(order.createdAt)} · {order.paymentMethod === 'CASH' ? 'Cash on delivery' : 'UPI'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={order.status} />
          <StatusBadge status={order.paymentStatus} />
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="size-4" /> Refresh
          </Button>
        </div>
      </div>

      {actionError && (
        <Alert variant="error" title="Action failed">
          {actionError}
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Order details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-brand-mocha">Petrol</span>
              <span className="font-medium">
                {item ? `${item.labelSnapshot} (${formatLitres(item.quantityMlSnapshot)})` : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-brand-mocha">Price per litre</span>
              <span className="font-medium">{formatPaise(order.pricePerLitrePaiseSnapshot)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-brand-mocha">Delivery charge</span>
              <span className="font-medium">{formatPaise(order.deliveryChargePaise)}</span>
            </div>
            {order.feesPaise > 0 && (
              <div className="flex justify-between">
                <span className="text-brand-mocha">Fees</span>
                <span className="font-medium">{formatPaise(order.feesPaise)}</span>
              </div>
            )}
            {order.discountPaise > 0 && (
              <div className="flex justify-between">
                <span className="text-brand-mocha">Discount</span>
                <span className="font-medium">−{formatPaise(order.discountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-brand-warm/40 pt-2 text-base font-semibold">
              <span>Total</span>
              <span>{formatPaise(order.totalAmountPaise)}</span>
            </div>
            {order.receiptNumber && (
              <div className="flex justify-between">
                <span className="text-brand-mocha">Receipt</span>
                <span className="font-medium">{order.receiptNumber}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Delivery</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-brand-mocha" />
              <span>
                {order.deliveryLocationName}
                {order.deliveryInstructions && (
                  <span className="block text-brand-mocha">{order.deliveryInstructions}</span>
                )}
              </span>
            </p>
            {order.googleMapsUrl && (
              <a
                href={order.googleMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-brand-mocha underline"
              >
                Open in Google Maps <ExternalLink className="size-3.5" />
              </a>
            )}
            <p className="text-brand-mocha">
              Coordinates: {order.latitude.toFixed(5)}, {order.longitude.toFixed(5)}
            </p>
            {order.isSimulated && (
              <p className="text-brand-mocha">Demo order — simulated payment flow.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Status timeline</CardTitle>
          <CardDescription>
            Updates automatically every 30 seconds. Live push updates are not available
            on the server yet, so this page polls instead.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {order.statusHistory.length === 0 ? (
            <p className="text-sm text-brand-mocha">No status history yet.</p>
          ) : (
            <ol className="space-y-3">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="flex items-start gap-3">
                  <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-brand-mocha" />
                  <div>
                    <p className="text-sm font-medium">
                      {h.fromStatus ? `${statusLabel(h.fromStatus)} → ` : ''}
                      {statusLabel(h.toStatus)}
                    </p>
                    {h.note && <p className="text-sm text-brand-mocha">{h.note}</p>}
                    <p className="text-xs text-brand-mocha">{formatDateTime(h.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      {payNote && (
        <Alert variant="info" title="Payment">
          {payNote}
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        {canPay && (
          <Button onClick={() => void pay()} disabled={payBusy}>
            {payBusy ? 'Starting payment…' : 'Pay by UPI'}
          </Button>
        )}
        {canCancel && (
          <Button variant="destructive" onClick={() => void cancel()} disabled={busy}>
            {busy ? 'Cancelling…' : 'Cancel order'}
          </Button>
        )}
      </div>
    </div>
  );
}
