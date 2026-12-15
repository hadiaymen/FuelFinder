import { api } from './api';
import type { Order } from './types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export type PaymentOutcome =
  | { kind: 'not-configured' }
  | { kind: 'script-failed' }
  | { kind: 'dismissed' }
  | { kind: 'confirmed'; order: Order }
  | { kind: 'failed' }
  | { kind: 'still-processing'; order: Order };

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

async function pollForConfirmation(
  orderId: string,
  onUpdate?: (order: Order) => void,
): Promise<PaymentOutcome> {
  for (let i = 0; i < 15; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const { order } = await api.getOrder(orderId);
      onUpdate?.(order);
      if (order.paymentStatus === 'PAYMENT_CONFIRMED') return { kind: 'confirmed', order };
      if (order.paymentStatus === 'PAYMENT_FAILED') return { kind: 'failed' };
    } catch {
      break;
    }
  }
  try {
    const { order } = await api.getOrder(orderId);
    onUpdate?.(order);
    return { kind: 'still-processing', order };
  } catch {
    return { kind: 'still-processing', order: null as unknown as Order };
  }
}

/**
 * Real Razorpay UPI payment flow for an existing order.
 *
 * - Calls POST /api/payments/initiate.
 * - If the backend has no real Razorpay key (it falls back to
 *   'rzp_test_demo_key'), returns 'not-configured' — the caller must show an
 *   honest message instead of opening a fake checkout.
 * - Otherwise opens the real Razorpay checkout; the result is confirmed only
 *   when the order's paymentStatus flips via the server-side webhook.
 */
export async function startUpiPayment(
  order: Order,
  onUpdate?: (order: Order) => void,
): Promise<PaymentOutcome> {
  const init = await api.initiatePayment(order.id);
  const keyId = (init.razorpayTestKeyId || '').trim();
  if (!keyId || keyId === 'rzp_test_demo_key' || !keyId.startsWith('rzp_test_')) {
    return { kind: 'not-configured' };
  }

  const ok = await loadRazorpayScript();
  if (!ok || !window.Razorpay) return { kind: 'script-failed' };

  return new Promise((resolve) => {
    const rzp = new window.Razorpay!({
      key: keyId,
      amount: init.amountPaise,
      currency: init.currency || 'INR',
      name: 'CampusFuel',
      description: `Petrol order ${order.orderCode}`,
      order_id: init.providerOrderId,
      theme: { color: '#291C0E' },
      handler: () => {
        // Payment submitted in checkout; confirmation arrives via webhook.
        void pollForConfirmation(order.id, onUpdate).then(resolve);
      },
      modal: {
        ondismiss: () => resolve({ kind: 'dismissed' }),
      },
    });
    rzp.open();
  });
}
