import { Badge } from './ui/badge';
import { statusLabel } from '../lib/format';

export function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'COMPLETED':
    case 'PAYMENT_CONFIRMED':
    case 'ACCEPTED':
      return <Badge variant="default">{statusLabel(status)}</Badge>;
    case 'PAYMENT_FAILED':
    case 'REJECTED':
    case 'CANCELLED':
      return <Badge variant="destructive">{statusLabel(status)}</Badge>;
    case 'PAYMENT_PENDING':
    case 'ADMIN_REVIEWING':
      return <Badge variant="warning">{statusLabel(status)}</Badge>;
    case 'DELIVERY_IN_PROGRESS':
      return <Badge variant="secondary">{statusLabel(status)}</Badge>;
    default:
      return <Badge variant="muted">{statusLabel(status)}</Badge>;
  }
}

export function PaymentBadge({ status }: { status: string }) {
  return <StatusBadge status={status} />;
}
