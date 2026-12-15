import { AppError } from '../middleware/errorHandler';

/**
 * Order state machine (P0-7).
 *
 * Single source of truth for which order-status transitions are legal.
 * COMPLETED, REJECTED and CANCELLED are terminal: no status may leave them.
 * The student cancel endpoint keeps its own stricter allowlist
 * (ORDER_PLACED, PAYMENT_PENDING, ADMIN_REVIEWING), which is a subset of
 * the CANCELLED transitions below.
 *
 * Payment outcomes (PAYMENT_CONFIRMED / PAYMENT_FAILED) are applied by the
 * payment endpoints, not by the admin status endpoint: see
 * assertPaymentTransition.
 */

export const ORDER_STATUSES = [
  'ORDER_PLACED',
  'PAYMENT_PENDING',
  'PAYMENT_CONFIRMED',
  'PAYMENT_FAILED',
  'ADMIN_REVIEWING',
  'ACCEPTED',
  'DELIVERY_IN_PROGRESS',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const TERMINAL_STATUSES: readonly OrderStatus[] = ['COMPLETED', 'REJECTED', 'CANCELLED'];

/** Admin-driven status transitions. */
export const ALLOWED_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  // Cash orders start at ORDER_PLACED. collect-cash confirms payment, and
  // COMPLETED still requires a valid student PIN (checked in the status
  // endpoint), so allowing COMPLETED here does not skip any safety gate —
  // it is the cash handover path. UPI orders start at PAYMENT_PENDING and
  // must still go through ACCEPTED / DELIVERY_IN_PROGRESS.
  ORDER_PLACED: ['ADMIN_REVIEWING', 'ACCEPTED', 'COMPLETED', 'REJECTED', 'CANCELLED'],
  PAYMENT_PENDING: ['ADMIN_REVIEWING', 'REJECTED', 'CANCELLED'],
  PAYMENT_CONFIRMED: ['ADMIN_REVIEWING', 'ACCEPTED', 'REJECTED', 'CANCELLED'],
  PAYMENT_FAILED: [],
  ADMIN_REVIEWING: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['DELIVERY_IN_PROGRESS', 'CANCELLED'],
  DELIVERY_IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function canTransition(from: string, to: string): boolean {
  const allowed = (ALLOWED_TRANSITIONS as Readonly<Record<string, readonly string[]>>)[from];
  return Array.isArray(allowed) && allowed.includes(to);
}

export function assertTransition(from: string, to: string): void {
  if (from === to) {
    throw new AppError(`Order is already ${from}`, 400);
  }
  if (!canTransition(from, to)) {
    throw new AppError(`Cannot move order from ${from} to ${to}`, 400);
  }
}

/**
 * Payment-driven transitions (simulate-upi, Razorpay webhook).
 * A payment outcome may only be applied while the order is awaiting
 * payment. Retries from PAYMENT_FAILED back to PAYMENT_CONFIRMED are
 * allowed; a CANCELLED / COMPLETED / REJECTED order can never be
 * resurrected by a payment event.
 */
export const PAYMENT_AWAITING_STATUSES: readonly OrderStatus[] = ['PAYMENT_PENDING', 'PAYMENT_FAILED'];

export function assertPaymentTransition(orderStatus: string, nextPaymentStatus: string): void {
  if (!(PAYMENT_AWAITING_STATUSES as readonly string[]).includes(orderStatus)) {
    throw new AppError(
      `Cannot apply payment outcome ${nextPaymentStatus} to an order in status ${orderStatus}`,
      400,
    );
  }
}
