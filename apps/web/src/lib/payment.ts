import QRCode from 'qrcode';
import { api, ApiError } from './api';
import type { Order, UpiPaymentDetails } from './types';

export type UpiInitiateOutcome =
  | { kind: 'details'; upi: UpiPaymentDetails }
  | { kind: 'not-configured' };

/**
 * Direct UPI payment initiation — no gateway, no Razorpay.
 *
 * Calls POST /api/payments/initiate and returns the merchant's UPI details
 * (VPA, amount, intent URL / QR payload). The customer pays the merchant
 * directly from any UPI app; confirmation is manual — the admin checks
 * their own GPay/bank and confirms the order. Returns 'not-configured'
 * when the server has no merchant UPI ID, so the caller can show an
 * honest message instead of a payment screen.
 */
export async function initiateUpiPayment(order: Order): Promise<UpiInitiateOutcome> {
  try {
    const init = await api.initiatePayment(order.id);
    if (!init.upi?.vpa || !init.upi?.intentUrl) return { kind: 'not-configured' };
    return { kind: 'details', upi: init.upi };
  } catch (err) {
    if (err instanceof ApiError && err.status === 503) return { kind: 'not-configured' };
    throw err;
  }
}

/** Render the UPI intent URL as a QR code PNG data URL, generated locally. */
export async function upiQrDataUrl(qrPayload: string): Promise<string> {
  return QRCode.toDataURL(qrPayload, { width: 264, margin: 1, errorCorrectionLevel: 'M' });
}

/** Submit the UPI transaction reference (UTR) the customer got after paying. */
export async function submitUpiReference(orderId: string, upiTransactionId: string) {
  return api.submitUpiReference(orderId, upiTransactionId);
}
