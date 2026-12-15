import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../../lib/api';
import type { Order } from '../../lib/types';
import { OrderCard } from '../../components/OrderCard';
import { Button } from '../../components/ui/button';
import { Alert, EmptyState, LoadingState } from '../../components/ui/feedback';
import { cn } from '../../components/ui/utils';

const BUCKETS = [
  { id: '', label: 'All orders' },
  { id: 'incoming', label: 'Incoming' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled / failed' },
] as const;

const PAGE_SIZE = 25;

export function AdminOrders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const bucket = searchParams.get('bucket') ?? '';
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { orders: list } = await api.adminOrders(bucket || undefined);
      setOrders(list);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, [bucket]);

  useEffect(() => {
    setPage(1);
    void load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(orders.length / PAGE_SIZE));
  const pageOrders = useMemo(
    () => orders.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [orders, page],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl border border-brand-warm/40 bg-white p-1">
          {BUCKETS.map((b) => (
            <button
              key={b.id}
              onClick={() => setSearchParams(b.id ? { bucket: b.id } : {}, { replace: true })}
              className={cn(
                'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                bucket === b.id
                  ? 'bg-brand-espresso text-brand-cream'
                  : 'text-brand-espresso/80 hover:bg-brand-cream/70',
              )}
            >
              {b.label}
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          Refresh
        </Button>
      </div>

      {loading ? (
        <LoadingState label="Loading orders…" />
      ) : error ? (
        <Alert variant="error" title="Could not load orders">
          {error}
        </Alert>
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders in this view"
          description="Orders matching this filter will appear here."
        />
      ) : (
        <>
          <p className="text-sm text-brand-mocha">
            Showing {pageOrders.length} of {orders.length} orders
            {orders.length > PAGE_SIZE ? ` (page ${page} of ${totalPages})` : ''}.
          </p>
          <div className="space-y-3">
            {pageOrders.map((o) => (
              <OrderCard key={o.id} order={o} linkPrefix="/admin/orders" />
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-sm text-brand-mocha">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
