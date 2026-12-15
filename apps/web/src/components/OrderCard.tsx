import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import type { Order } from '../lib/types';
import { formatDateTime, formatPaise } from '../lib/format';
import { StatusBadge } from './StatusBadge';
import { Card, CardContent } from './ui/card';

export function OrderCard({ order, linkPrefix = '/orders' }: { order: Order; linkPrefix?: string }) {
  const qty = order.items?.[0];
  return (
    <Link to={`${linkPrefix}/${order.id}`} className="block">
      <Card className="transition-shadow hover:shadow-lg">
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-serif text-lg font-bold">{order.orderCode}</span>
              <StatusBadge status={order.status} />
              <StatusBadge status={order.paymentStatus} />
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-brand-mocha">
              <MapPin className="size-4 shrink-0" />
              <span className="truncate">{order.deliveryLocationName}</span>
            </p>
            <p className="mt-0.5 text-xs text-brand-mocha">
              {qty ? `${qty.labelSnapshot} · ` : ''}
              {formatDateTime(order.createdAt)}
              {order.paymentMethod === 'CASH' ? ' · Cash on delivery' : ' · UPI'}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="font-serif text-xl font-bold">{formatPaise(order.totalAmountPaise)}</p>
            {order.receiptNumber && (
              <p className="text-xs text-brand-mocha">Receipt {order.receiptNumber}</p>
            )}
            {order.payment?.providerPaymentId && (
              <p className="text-xs text-brand-mocha">
                UTR {order.payment.providerPaymentId}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
