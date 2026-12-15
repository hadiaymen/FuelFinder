import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../../lib/api';
import type { AdminOverview } from '../../lib/types';
import { formatPaise } from '../../lib/format';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Alert, LoadingState } from '../../components/ui/feedback';

export function AdminDashboard() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const o = await api.adminOverview();
      setData(o);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load the overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading dashboard…" />;
  if (error || !data) {
    return (
      <Alert variant="error" title="Could not load the dashboard">
        {error ?? 'No data returned.'}
      </Alert>
    );
  }

  const cards: Array<{ label: string; value: string; hint: string; to: string }> = [
    {
      label: 'Incoming orders',
      value: String(data.incomingOrders),
      hint: 'Placed, awaiting payment or review',
      to: '/admin/orders?bucket=incoming',
    },
    {
      label: 'Active orders',
      value: String(data.activeOrders),
      hint: 'Accepted or out for delivery',
      to: '/admin/orders?bucket=active',
    },
    {
      label: 'Completed',
      value: String(data.completedOrders),
      hint: `${data.todayOrders} orders today`,
      to: '/admin/orders?bucket=completed',
    },
    {
      label: 'Cancelled / failed',
      value: String(data.cancelledOrders),
      hint: 'Rejected, cancelled or failed',
      to: '/admin/orders?bucket=cancelled',
    },
    {
      label: 'Revenue (paid)',
      value: formatPaise(data.totalRevenuePaise),
      hint: `${data.totalOrders} orders total`,
      to: '/admin/payments',
    },
    {
      label: 'Petrol requested',
      value: `${data.totalLitresRequested.toFixed(1)} L`,
      hint: 'Across all orders',
      to: '/admin/orders',
    },
    {
      label: 'Students',
      value: String(data.studentsCount),
      hint: `${data.pendingStudentsCount} awaiting verification`,
      to: '/admin/students?status=PENDING',
    },
    {
      label: 'Service',
      value: data.settings?.serviceAvailable ? 'Available' : 'Paused',
      hint: data.settings?.isLiveOperationsEnabled ? 'Live operations' : 'Demo mode',
      to: '/admin/settings',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} to={c.to}>
            <Card className="transition-shadow hover:shadow-lg">
              <CardHeader>
                <CardDescription>{c.label}</CardDescription>
                <CardTitle className="font-serif text-3xl">{c.value}</CardTitle>
              </CardHeader>
              <CardContent className="-mt-3 text-sm text-brand-mocha">{c.hint}</CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void load()}>
          Refresh
        </Button>
        <Button variant="outline" asChild>
          <Link to="/admin/students?status=PENDING">
            Review pending students ({data.pendingStudentsCount})
          </Link>
        </Button>
      </div>
    </div>
  );
}
