import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../../lib/api';
import type { AdminPayment } from '../../lib/types';
import { formatDateTime, formatPaise, statusLabel } from '../../lib/format';
import { Card, CardContent } from '../../components/ui/card';
import { Alert, EmptyState, LoadingState } from '../../components/ui/feedback';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminPayments() {
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.adminPayments();
      setPayments(list);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load payments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading payments…" />;
  if (error) {
    return (
      <Alert variant="error" title="Could not load payments">
        {error}
      </Alert>
    );
  }
  if (payments.length === 0) {
    return <EmptyState title="No payments yet" description="Payment records will appear here." />;
  }

  return (
    <div className="space-y-3">
      {payments.map((p) => (
        <Card key={p.id}>
          <CardContent className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={p.order ? `/admin/orders/${p.order.id}` : '#'}
                  className="font-semibold underline"
                >
                  {p.order?.orderCode ?? 'Unknown order'}
                </Link>
                <StatusBadge status={p.status} />
                <span className="text-xs text-brand-mocha">{p.provider}</span>
              </div>
              <p className="mt-1 text-sm text-brand-mocha">
                {p.order?.student?.user
                  ? `${p.order.student.user.fullName} · ${p.order.student.user.phone}`
                  : 'Student unknown'}{' '}
                · {formatDateTime(p.createdAt)}
                {p.providerPaymentId ? ` · Ref ${p.providerPaymentId}` : ''}
                {p.verifiedViaWebhook ? ' · Webhook verified' : ''}
              </p>
              {p.transactions && p.transactions.length > 0 && (
                <p className="text-xs text-brand-mocha">
                  {p.transactions.length} transaction event
                  {p.transactions.length === 1 ? '' : 's'} · latest:{' '}
                  {p.transactions[0].eventType}
                </p>
              )}
            </div>
            <p className="font-serif text-xl font-bold">{formatPaise(p.amountPaise)}</p>
          </CardContent>
        </Card>
      ))}
      <p className="text-sm text-brand-mocha">
        Payment statuses: {statusLabel('PAYMENT_CONFIRMED')} means money was confirmed
        (webhook or cash collection); simulated payments in demo mode are marked by
        their provider.
      </p>
    </div>
  );
}
