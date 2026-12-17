import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import type { Order } from '../lib/types';
import { useAuth } from '../lib/auth';
import { OrderCard, classifyOrder } from '../components/OrderCard';
import { MaterialSymbol } from '../components/MaterialSymbol';
import { Alert, EmptyState, LoadingState } from '../components/ui/feedback';
import { cn } from '../components/ui/utils';

const POLL_MS = 30000; // live tracking is not implemented server-side (Socket.IO
// is a stub), so the list refreshes on an interval instead.

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function filterOrders(orders: Order[], tab: TabId): Order[] {
  switch (tab) {
    case 'active':
      return orders.filter((o) => classifyOrder(o) === 'active');
    case 'completed':
      return orders.filter((o) => classifyOrder(o) === 'completed');
    case 'cancelled':
      return orders.filter((o) => classifyOrder(o) === 'cancelled');
    default:
      return orders;
  }
}

/**
 * Order history — Stitch 07, rebuilt as React.
 * Four filters (All / Active / Completed / Cancelled). The old fifth
 * "History" tab is gone: this page IS the history screen, so
 * ?tab=history maps to All.
 */
export function MyOrders() {
  const { user, verificationStatus, refresh } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') ?? 'all';
  // tab=history (the old fifth tab) maps to All — this page is the history.
  const activeTab: TabId =
    rawTab === 'history' ? 'all' : TABS.some((t) => t.id === rawTab) ? (rawTab as TabId) : 'all';
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const list = await api.myOrders();
      setOrders(list);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(true), POLL_MS);
    return () => window.clearInterval(id);
  }, [load]);

  const shown = useMemo(() => filterOrders(orders, activeTab), [orders, activeTab]);
  const pending = verificationStatus === 'PENDING';
  const rejected = verificationStatus === 'REJECTED';

  return (
    <div className="flex flex-col gap-gutter-xl">
      <header className="flex items-center justify-between">
        <h1 className="font-headline text-headline-md text-main-text">Order History</h1>
        <span className="font-label text-label-md tabular-nums text-muted-text">
          {orders.length} {orders.length === 1 ? 'Order' : 'Orders'}
        </span>
      </header>

      <div className="flex gap-gutter-sm">
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-md bg-light-grey px-6 py-3.5 font-label text-label-lg text-main-text transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-50"
        >
          <MaterialSymbol name="refresh" size={18} />
          Refresh
        </button>
        <Link
          to="/order/new"
          aria-disabled={pending || rejected}
          onClick={(e) => {
            if (pending || rejected) e.preventDefault();
          }}
          className={cn(
            'inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-md bg-charcoal px-6 py-3.5 font-label text-label-lg text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.18)] transition-colors duration-state-change',
            (pending || rejected) && 'pointer-events-none opacity-50',
          )}
        >
          <MaterialSymbol name="add" size={18} />
          New order
        </Link>
      </div>

      {pending && (
        <Alert variant="warning" title="Your account is awaiting verification">
          An administrator needs to approve your student account before you can place
          orders. You can already see this page; ordering unlocks once you are
          approved.{' '}
          <button className="underline" onClick={() => void refresh()}>
            Check again
          </button>
        </Alert>
      )}
      {rejected && (
        <Alert variant="error" title="Your account verification was rejected">
          {user?.studentProfile && 'rejectionReason' in user.studentProfile
            ? String((user.studentProfile as { rejectionReason?: string }).rejectionReason ?? '')
            : ''}
          Please contact an administrator if you think this is a mistake.
        </Alert>
      )}

      <div
        className="grid grid-cols-4 gap-gutter-sm"
        role="tablist"
        aria-label="Filter orders"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            onClick={() =>
              setSearchParams(t.id === 'all' ? {} : { tab: t.id }, { replace: true })
            }
            className={cn(
              'flex min-h-[36px] items-center justify-center rounded font-label text-label-md transition-colors duration-state-change',
              activeTab === t.id
                ? 'bg-charcoal text-on-charcoal shadow-[0_6px_16px_rgba(48,48,48,0.16)]'
                : 'bg-light-surface text-main-text shadow-[0_6px_18px_rgba(0,0,0,0.06)]',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading your orders…" />
      ) : error ? (
        <Alert variant="error" title="Could not load your orders">
          {error}
        </Alert>
      ) : shown.length === 0 ? (
        <EmptyState
          title={
            orders.length === 0
              ? 'No orders yet'
              : `No ${activeTab === 'all' ? '' : activeTab} orders`
          }
          description={
            orders.length === 0
              ? pending
                ? 'Once an administrator approves your account you can place your first petrol order here.'
                : 'Your petrol orders will show up here. Place your first order to get started.'
              : 'Orders matching this filter will appear here.'
          }
          action={
            orders.length === 0 &&
            !pending &&
            !rejected && (
              <Link
                to="/order/new"
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-md bg-charcoal px-6 py-3.5 font-label text-label-lg text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.18)]"
              >
                Place your first order
              </Link>
            )
          }
        />
      ) : (
        <section className="flex flex-col gap-gutter-md" aria-label="Order transactions">
          {shown.map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
        </section>
      )}
    </div>
  );
}
