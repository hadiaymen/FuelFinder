import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Banknote, ExternalLink, MapPin } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { Order, OrderStatus } from '../../lib/types';
import { formatDateTime, formatLitres, formatPaise, statusLabel } from '../../lib/format';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input, Label, Select, Textarea } from '../../components/ui/input';
import { Alert, LoadingState } from '../../components/ui/feedback';
import { StatusBadge } from '../../components/StatusBadge';

// Transitions the admin UI offers, by current status. The backend currently
// accepts the six statuses in the enum from any state; the P0 work adds a
// strict state machine, so only sensible transitions are offered and any
// 400 the server returns is shown honestly.
const ALLOWED: Record<string, OrderStatus[]> = {
  PAYMENT_PENDING: ['ADMIN_REVIEWING', 'REJECTED', 'CANCELLED'],
  PAYMENT_CONFIRMED: ['ADMIN_REVIEWING', 'ACCEPTED', 'REJECTED', 'CANCELLED'],
  ORDER_PLACED: ['ADMIN_REVIEWING', 'ACCEPTED', 'REJECTED', 'CANCELLED'],
  ADMIN_REVIEWING: ['ACCEPTED', 'DELIVERY_IN_PROGRESS', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['DELIVERY_IN_PROGRESS', 'REJECTED', 'CANCELLED'],
  DELIVERY_IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
};

export function AdminOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionOk, setActionOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [targetStatus, setTargetStatus] = useState<OrderStatus | ''>('');
  const [pin, setPin] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const { order: o } = await api.getOrder(id);
      setOrder(o);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load the order.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const options = useMemo(
    () => (order ? ALLOWED[order.status] ?? [] : []),
    [order],
  );

  const updateStatus = async () => {
    if (!id || !targetStatus) return;
    if (targetStatus === 'COMPLETED' && pin.trim().length !== 4) {
      setActionError('Enter the 4-digit delivery PIN from the student to complete the order.');
      return;
    }
    setBusy(true);
    setActionError(null);
    setActionOk(null);
    try {
      const { order: updated } = await api.adminUpdateOrderStatus(id, {
        status: targetStatus,
        deliveryPin: targetStatus === 'COMPLETED' ? pin.trim() : undefined,
        note: note.trim() || undefined,
      });
      setOrder(updated);
      setActionOk(`Order updated to ${statusLabel(updated.status)}.`);
      setTargetStatus('');
      setPin('');
      setNote('');
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Could not update the order status.',
      );
    } finally {
      setBusy(false);
    }
  };

  const collectCash = async () => {
    if (!id) return;
    if (!window.confirm('Confirm cash has been collected from the student?')) return;
    setBusy(true);
    setActionError(null);
    setActionOk(null);
    try {
      const { order: updated, receiptNumber } = await api.adminCollectCash(id);
      setOrder(updated);
      setActionOk(`Cash collected. Receipt ${receiptNumber}.`);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not confirm cash collection.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading order…" />;
  if (error || !order) {
    return (
      <Alert variant="error" title="Could not load this order">
        {error ?? 'Order not found.'}
      </Alert>
    );
  }

  const item = order.items?.[0];
  const needsCash =
    order.paymentMethod === 'CASH' && order.cashCollectionStatus !== 'CASH_COLLECTED';

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="w-fit">
        <Link to="/admin/orders">
          <ArrowLeft className="size-4" /> All orders
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-3xl font-bold">{order.orderCode}</h2>
          <p className="text-brand-mocha">
            {order.student?.user
              ? `${order.student.user.fullName} · ${order.student.user.phone}`
              : 'Student details unavailable'}{' '}
            · Placed {formatDateTime(order.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={order.status} />
          <StatusBadge status={order.paymentStatus} />
        </div>
      </div>

      {actionError && (
        <Alert variant="error" title="Action failed">
          {actionError}
        </Alert>
      )}
      {actionOk && <Alert variant="info">{actionOk}</Alert>}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Order</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-brand-mocha">Petrol</span>
              <span className="font-medium">
                {item ? `${item.labelSnapshot} (${formatLitres(item.quantityMlSnapshot)})` : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-brand-mocha">Total</span>
              <span className="font-semibold">{formatPaise(order.totalAmountPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-brand-mocha">Payment</span>
              <span className="font-medium">
                {order.paymentMethod === 'CASH' ? 'Cash on delivery' : 'UPI'} ·{' '}
                {statusLabel(order.paymentStatus)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-brand-mocha">Cash collection</span>
              <span className="font-medium">{order.cashCollectionStatus.replace(/_/g, ' ')}</span>
            </div>
            {order.receiptNumber && (
              <div className="flex justify-between">
                <span className="text-brand-mocha">Receipt</span>
                <span className="font-medium">{order.receiptNumber}</span>
              </div>
            )}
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
            <p className="text-brand-mocha">
              Coordinates: {order.latitude.toFixed(5)}, {order.longitude.toFixed(5)}
            </p>
            {order.isSimulated && <p className="text-brand-mocha">Demo order.</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Change status</CardTitle>
          <CardDescription>
            Only the transitions the workflow allows are offered. Completing an order
            requires the student&apos;s 4-digit delivery PIN; cash orders also need cash
            collection confirmed first.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {options.length === 0 ? (
            <p className="text-sm text-brand-mocha">
              This order is in a terminal state ({statusLabel(order.status)}) — no further
              transitions.
            </p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="targetStatus">New status</Label>
                  <Select
                    id="targetStatus"
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value as OrderStatus)}
                  >
                    <option value="">Select a status…</option>
                    {options.map((s) => (
                      <option key={s} value={s}>
                        {statusLabel(s)}
                      </option>
                    ))}
                  </Select>
                </div>
                {targetStatus === 'COMPLETED' && (
                  <div className="space-y-2">
                    <Label htmlFor="pin">Student delivery PIN *</Label>
                    <Input
                      id="pin"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="4-digit PIN"
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    />
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="note">Note (optional)</Label>
                <Textarea
                  id="note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Reason or note for the student"
                  maxLength={250}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void updateStatus()} disabled={busy || !targetStatus}>
                  {busy ? 'Updating…' : 'Update status'}
                </Button>
                {needsCash && (
                  <Button variant="outline" onClick={() => void collectCash()} disabled={busy}>
                    <Banknote className="size-4" /> Confirm cash collected
                  </Button>
                )}
              </div>
              {needsCash && (
                <p className="text-sm text-brand-mocha">
                  This is a cash order and cash has not been collected yet — collect it
                  before completing the delivery.
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Status history</CardTitle>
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
    </div>
  );
}
