import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, RefreshCw } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { Order } from '../lib/types';
import { useAuth } from '../lib/auth';
import { OrderCard } from '../components/OrderCard';
import { Button } from '../components/ui/button';
import { Alert, EmptyState, LoadingState } from '../components/ui/feedback';

const POLL_MS = 30000; // live tracking is not implemented server-side (Socket.IO
// is a stub), so the list refreshes on an interval instead.

export function MyOrders() {
  const { user, verificationStatus, refresh } = useAuth();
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

  const pending = verificationStatus === 'PENDING';
  const rejected = verificationStatus === 'REJECTED';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-bold">My orders</h1>
          <p className="text-brand-mocha">
            {user ? `Welcome back, ${user.fullName}.` : ''} Status refreshes automatically
            every 30 seconds.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="size-4" /> Refresh
          </Button>
          <Button size="sm" asChild disabled={pending || rejected}>
            <Link to="/order/new">
              <PlusCircle className="size-4" /> New order
            </Link>
          </Button>
        </div>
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

      {loading ? (
        <LoadingState label="Loading your orders…" />
      ) : error ? (
        <Alert variant="error" title="Could not load your orders">
          {error}
        </Alert>
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description={
            pending
              ? 'Once an administrator approves your account you can place your first petrol order here.'
              : 'Your petrol orders will show up here. Place your first order to get started.'
          }
          action={
            !pending &&
            !rejected && (
              <Button asChild>
                <Link to="/order/new">Place your first order</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
        </div>
      )}
    </div>
  );
}
