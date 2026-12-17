import { Link } from 'react-router-dom';
import type { Order } from '../lib/types';
import { formatLitres, formatPaise } from '../lib/format';
import { MaterialSymbol } from './MaterialSymbol';
import { cn } from './ui/utils';

export type OrderCategory = 'active' | 'completed' | 'cancelled';

const ACTIVE_STATUSES = [
  'ORDER_PLACED',
  'PAYMENT_PENDING',
  'PAYMENT_CONFIRMED',
  'ADMIN_REVIEWING',
  'ACCEPTED',
  'DELIVERY_IN_PROGRESS',
];
const DONE_STATUSES = ['COMPLETED'];
const CANCELLED_STATUSES = ['REJECTED', 'CANCELLED', 'PAYMENT_FAILED'];

/** Which history filter an order belongs to — same classification as MyOrders. */
export function classifyOrder(order: Order): OrderCategory {
  if (DONE_STATUSES.includes(order.status)) return 'completed';
  if (CANCELLED_STATUSES.includes(order.status)) return 'cancelled';
  if (ACTIVE_STATUSES.includes(order.status)) return 'active';
  return 'active';
}

/** Project format: "Dec 15, 2026 • 09:12 AM". */
function formatHistoryDateTime(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return `${date} • ${time}`;
}

/**
 * Order history item — Stitch 07, rebuilt as React.
 * Active orders are dark charcoal cards, completed ones light-grey,
 * cancelled ones light-surface-subtle.
 */
export function OrderCard({ order, linkPrefix = '/orders' }: { order: Order; linkPrefix?: string }) {
  const category = classifyOrder(order);
  const item = order.items?.[0];
  const qty = item ? formatLitres(item.quantityMlSnapshot) : '—';
  const payment = order.paymentMethod === 'CASH' ? 'Cash' : 'UPI';

  return (
    <Link
      to={`${linkPrefix}/${order.id}`}
      className={cn(
        'flex flex-col gap-gutter-md rounded-lg p-gutter-lg',
        category === 'active' &&
          'bg-charcoal text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.16)]',
        category === 'completed' && 'bg-light-grey text-on-light-grey',
        category === 'cancelled' && 'bg-light-surface-subtle text-main-text',
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex min-w-0 items-center gap-gutter-md">
          <span
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
              category === 'active' && 'bg-light-surface/15 text-cyan-blue',
              category === 'completed' && 'bg-light-surface text-charcoal',
              category === 'cancelled' && 'bg-light-grey text-muted-text',
            )}
          >
            <MaterialSymbol
              name={
                category === 'active'
                  ? 'two_wheeler'
                  : category === 'completed'
                    ? 'local_gas_station'
                    : 'close'
              }
              size={20}
            />
          </span>
          <div className="min-w-0">
            <h2
              className={cn(
                'font-title text-title-md tabular-nums',
                category === 'active' ? 'text-on-charcoal' : 'text-main-text',
              )}
            >
              #{order.orderCode}
            </h2>
            <p
              className={cn(
                'font-body text-body-sm tabular-nums',
                category === 'active' ? 'text-light-grey' : 'text-muted-text',
              )}
            >
              {formatHistoryDateTime(order.createdAt)}
            </p>
          </div>
        </div>
        <span
          className={cn(
            'shrink-0 rounded px-2.5 py-1 font-label text-label-sm',
            category === 'active' && 'bg-cyan-blue text-charcoal',
            category === 'completed' && 'bg-light-surface text-main-text',
            category === 'cancelled' && 'bg-light-grey text-muted-text',
          )}
        >
          {category === 'active' ? 'Active' : category === 'completed' ? 'Completed' : 'Cancelled'}
        </span>
      </div>
      <div
        className={cn(
          'grid grid-cols-3 gap-gutter-sm border-t pt-gutter-sm',
          category === 'active' && 'border-light-surface/10',
          category === 'completed' && 'border-light-outline',
          category === 'cancelled' && 'border-light-grey',
        )}
      >
        <div>
          <p
            className={cn(
              'font-label text-label-sm',
              category === 'active' ? 'text-light-grey' : 'text-muted-text',
            )}
          >
            Quantity
          </p>
          <p
            className={cn(
              'font-title text-title-sm tabular-nums',
              category === 'active' ? 'text-on-charcoal' : 'text-main-text',
            )}
          >
            {qty}
          </p>
        </div>
        <div>
          <p
            className={cn(
              'font-label text-label-sm',
              category === 'active' ? 'text-light-grey' : 'text-muted-text',
            )}
          >
            Amount
          </p>
          <p
            className={cn(
              'font-title text-title-sm tabular-nums',
              category === 'active' ? 'text-on-charcoal' : 'text-main-text',
            )}
          >
            {formatPaise(order.totalAmountPaise)}
          </p>
        </div>
        <div>
          <p
            className={cn(
              'font-label text-label-sm',
              category === 'active' ? 'text-light-grey' : 'text-muted-text',
            )}
          >
            Payment
          </p>
          <p
            className={cn(
              'font-title text-title-sm',
              category === 'active' ? 'text-on-charcoal' : 'text-main-text',
            )}
          >
            {payment}
          </p>
        </div>
      </div>
    </Link>
  );
}
