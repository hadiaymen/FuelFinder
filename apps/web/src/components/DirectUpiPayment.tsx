import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError } from '../lib/api';
import { initiateUpiPayment, submitUpiReference, upiQrDataUrl } from '../lib/payment';
import type { Order, UpiPaymentDetails } from '../lib/types';
import { formatPaise } from '../lib/format';
import { MaterialSymbol } from './MaterialSymbol';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Input, Label } from './ui/input';
import { Alert } from './ui/feedback';

/**
 * Direct UPI payment screen — no gateway, no Razorpay.
 *
 * Shows the amount, the merchant's UPI ID, a QR code generated locally
 * from the UPI intent URL, and a "Pay via UPI app" link that opens the
 * customer's own UPI app. After paying, the customer submits the UPI
 * transaction reference (UTR) from their app. Submitting a reference does
 * NOT mark the order paid — the admin confirms it only after checking
 * their own GPay/bank.
 */
export function DirectUpiPayment({
  order,
  onOrderChange,
}: {
  order: Order;
  onOrderChange: (order: Order) => void;
}) {
  const [upi, setUpi] = useState<UpiPaymentDetails | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notConfigured, setNotConfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [utr, setUtr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNote, setSubmittedNote] = useState<string | null>(null);

  // Intentionally keyed on order.id only: the parent polls the order, and
  // re-initiating on every refresh would spam INITIATED transactions.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const outcome = await initiateUpiPayment(order);
        if (cancelled) return;
        if (outcome.kind === 'not-configured') {
          setNotConfigured(true);
        } else {
          setUpi(outcome.upi);
          setQr(await upiQrDataUrl(outcome.upi.qrPayload));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Could not load payment details.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ref = utr.trim();
    if (!ref) return;
    setSubmitting(true);
    setError(null);
    try {
      const { order: updated } = await submitUpiReference(order.id, ref);
      onOrderChange(updated);
      setSubmittedNote(
        'Payment reference submitted. The admin will confirm it after checking the payment — you will see the confirmation on this page.',
      );
      setUtr('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit the reference.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p className="font-body text-body-sm text-muted-text">Loading UPI payment details…</p>;
  }

  if (notConfigured) {
    return (
      <Alert variant="warning" title="Direct UPI is not configured yet">
        The server has no merchant UPI ID set up, so online UPI payment is unavailable
        right now. Your order is saved as payment-pending — pay by cash on delivery
        instead (contact an administrator to change the payment method).
      </Alert>
    );
  }

  if (error || !upi) {
    return (
      <Alert variant="error" title="Could not load payment details">
        {error ?? 'The UPI payment details could not be loaded. Please try again.'}
      </Alert>
    );
  }

  const submittedUtr = order.payment?.providerPaymentId ?? null;
  const confirmed = order.paymentStatus === 'PAYMENT_CONFIRMED';

  return (
    <Card className="border-0 bg-light-grey shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MaterialSymbol
            name={confirmed ? 'check_circle' : 'qr_code_2'}
            size={20}
            className="shrink-0 text-charcoal"
          />
          Pay by UPI — {formatPaise(upi.amountPaise)}
        </CardTitle>
        <CardDescription>
          Pay {upi.name} directly at <span className="font-mono font-semibold">{upi.vpa}</span>.
          The money goes straight to the merchant&apos;s UPI — no payment gateway is involved.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {confirmed ? (
          <Alert variant="info" title="Payment confirmed">
            Your UPI payment has been confirmed by the admin
            {submittedUtr ? ` (reference ${submittedUtr})` : ''}. Thank you!
          </Alert>
        ) : (
          <>
            <div className="flex flex-col items-center gap-3">
              {qr ? (
                <img
                  src={qr}
                  alt={`UPI QR code to pay ${formatPaise(upi.amountPaise)} for order ${upi.transactionNote}`}
                  className="h-64 w-64 rounded-lg border border-light-outline bg-white p-2"
                />
              ) : (
                <p className="font-body text-body-sm text-muted-text">Generating QR code…</p>
              )}
              <p className="text-center font-body text-body-sm text-muted-text">
                Scan with GPay, PhonePe, Paytm or any UPI app.
              </p>
              <Button asChild className="w-full">
                <a href={upi.intentUrl}>
                  <MaterialSymbol name="payments" size={18} /> Pay via UPI app
                </a>
              </Button>
              <p className="text-center font-body text-body-sm text-muted-text">
                Transaction note: <span className="font-mono">{upi.transactionNote}</span> — it is
                already included in the payment, so the admin can match it to your order.
              </p>
            </div>

            {submittedNote && <Alert variant="info">{submittedNote}</Alert>}

            {submittedUtr && !submittedNote && (
              <Alert variant="info" title="Reference submitted — waiting for confirmation">
                UPI reference <span className="font-mono">{submittedUtr}</span> was submitted.
                The admin will confirm it after checking the payment. You can update the
                reference below if you entered it wrong.
              </Alert>
            )}

            <form onSubmit={(e) => void submit(e)} className="space-y-3 border-t border-light-outline pt-4">
              <div className="space-y-2">
                <Label htmlFor="utr">I&apos;ve paid — UPI transaction ID / UTR *</Label>
                <Input
                  id="utr"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  placeholder="e.g. 123456789012"
                  maxLength={64}
                  required
                />
                <p className="font-body text-body-sm text-muted-text">
                  Find it in your GPay / PhonePe / Paytm app after paying — usually shown as
                  &ldquo;UPI transaction ID&rdquo; or &ldquo;UTR&rdquo;. Submitting it does not mark
                  the order paid; the admin confirms it after checking the payment.
                </p>
              </div>
              {error && (
                <Alert variant="error" title="Could not submit the reference">
                  {error}
                </Alert>
              )}
              <Button type="submit" className="w-full" disabled={submitting || !utr.trim()}>
                {submitting ? 'Submitting…' : 'Submit payment reference'}
              </Button>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
