/**
 * Order serialization (P0-8). The delivery PIN is stored as a bcrypt hash
 * and must never leave the server in an API response — not even the hash.
 * The only place the plaintext PIN is ever returned is the create-order
 * response, once, at creation time (see order.routes.ts).
 */

type OrderLike = {
  deliveryPin?: string;
  [key: string]: unknown;
};

export function sanitizeOrder<T extends OrderLike>(order: T): Omit<T, 'deliveryPin'> {
  const { deliveryPin: _deliveryPin, ...rest } = order;
  return rest;
}

export function sanitizeOrders<T extends OrderLike>(orders: T[]): Array<Omit<T, 'deliveryPin'>> {
  return orders.map((order) => sanitizeOrder(order));
}
