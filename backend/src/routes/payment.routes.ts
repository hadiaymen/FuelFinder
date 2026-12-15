import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { authenticate, requireApprovedStudent } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/audit.service';
import { sendOrderPushNotification } from '../services/push.service';
import { assertPaymentTransition, TERMINAL_STATUSES } from '../lib/orderStateMachine';
import { sanitizeOrder } from '../lib/orderSerializer';

export const paymentRouter = Router();

const initiateSchema = z.object({
  orderId: z.string().min(1),
});

/**
 * Build a UPI intent URL (upi://pay?...) for a direct payment to the
 * merchant's own UPI ID. The same URL is the QR payload — the frontend
 * renders it as a QR code, so the customer can scan it from any UPI app.
 * Amount is paise -> rupees with exactly 2 decimals, as UPI expects.
 */
function buildUpiIntentUrl(vpa: string, name: string, amountPaise: number, transactionNote: string): string {
  const amountRupees = (amountPaise / 100).toFixed(2);
  return (
    'upi://pay?' +
    `pa=${encodeURIComponent(vpa)}` +
    `&pn=${encodeURIComponent(name)}` +
    `&am=${amountRupees}` +
    '&cu=INR' +
    `&tn=${encodeURIComponent(transactionNote)}`
  );
}

// Direct UPI payment initiation — no gateway, no Razorpay.
//
// The customer pays the merchant's own UPI ID (MERCHANT_UPI_ID) directly
// from GPay / PhonePe / Paytm. Direct UPI has no server callback, so
// nothing here marks an order paid: the customer submits their UPI
// transaction reference (see /:orderId/upi-reference) and the ADMIN
// confirms the payment only after checking their own GPay/bank (see
// POST /api/admin/orders/:id/confirm-upi-payment).
paymentRouter.post('/initiate', authenticate, requireApprovedStudent, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orderId } = initiateSchema.parse(req.body);
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { student: true, payment: true },
    });
    if (!order) throw new AppError('Order not found', 404);
    if (order.student.userId !== req.user!.id) throw new AppError('Access denied', 403);
    if (order.paymentMethod !== 'UPI') {
      throw new AppError('Cash orders do not require online UPI initiation', 400);
    }
    if ((TERMINAL_STATUSES as readonly string[]).includes(order.status)) {
      throw new AppError(`Cannot initiate payment for an order in status ${order.status}`, 400);
    }
    if (order.paymentStatus === 'PAYMENT_CONFIRMED') {
      throw new AppError('Payment is already confirmed for this order', 400);
    }

    const merchantVpa = env.merchantUpiId.trim();
    if (!merchantVpa) {
      throw new AppError(
        'Direct UPI payments are not configured on the server yet (no merchant UPI ID). Please pay by cash on delivery or contact an administrator.',
        503,
      );
    }
    const merchantName = env.merchantUpiName.trim() || 'CampusFuel';
    const intentUrl = buildUpiIntentUrl(merchantVpa, merchantName, order.totalAmountPaise, order.orderCode);

    const payment = await prisma.payment.upsert({
      where: { orderId: order.id },
      create: {
        orderId: order.id,
        provider: 'DIRECT_UPI',
        method: 'UPI',
        amountPaise: order.totalAmountPaise,
        status: 'PAYMENT_PENDING',
        providerOrderId: order.orderCode,
      },
      update: {
        provider: 'DIRECT_UPI',
        providerOrderId: order.orderCode,
        amountPaise: order.totalAmountPaise,
        status: 'PAYMENT_PENDING',
      },
    });

    await prisma.paymentTransaction.create({
      data: {
        paymentId: payment.id,
        eventType: 'INITIATED',
        externalRef: order.orderCode,
        amountPaise: order.totalAmountPaise,
        status: 'PAYMENT_PENDING',
      },
    });

    res.json({
      payment,
      upi: {
        vpa: merchantVpa,
        name: merchantName,
        amountPaise: order.totalAmountPaise,
        currency: 'INR',
        transactionNote: order.orderCode,
        intentUrl,
        qrPayload: intentUrl,
      },
      providerOrderId: order.orderCode,
      amountPaise: order.totalAmountPaise,
      currency: 'INR',
    });
  } catch (err) {
    next(err);
  }
});

const upiReferenceSchema = z.object({
  upiTransactionId: z.string().trim().min(1).max(64),
});

// Customer submits the UPI transaction reference (UTR) they received from
// their UPI app after paying the merchant directly. This only RECORDS the
// reference — the order stays PAYMENT_PENDING. It is never treated as proof
// of payment: only the admin, after checking their own GPay/bank, may
// confirm the payment (POST /api/admin/orders/:id/confirm-upi-payment).
paymentRouter.post('/:orderId/upi-reference', authenticate, requireApprovedStudent, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { upiTransactionId } = upiReferenceSchema.parse(req.body);
    const orderId = String(req.params.orderId);
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { student: true, payment: true },
    });
    if (!order) throw new AppError('Order not found', 404);
    if (order.student.userId !== req.user!.id) throw new AppError('Access denied', 403);
    if (order.paymentMethod !== 'UPI') {
      throw new AppError('Only UPI orders can have a UPI transaction reference', 400);
    }
    if ((TERMINAL_STATUSES as readonly string[]).includes(order.status)) {
      throw new AppError(`Cannot submit a payment reference for an order in status ${order.status}`, 400);
    }
    if (order.paymentStatus === 'PAYMENT_CONFIRMED') {
      throw new AppError('Payment is already confirmed for this order', 400);
    }

    const payment = await prisma.payment.upsert({
      where: { orderId: order.id },
      create: {
        orderId: order.id,
        provider: 'DIRECT_UPI',
        method: 'UPI',
        amountPaise: order.totalAmountPaise,
        status: 'PAYMENT_PENDING',
        providerOrderId: order.orderCode,
        providerPaymentId: upiTransactionId,
      },
      update: {
        providerPaymentId: upiTransactionId,
      },
    });

    await prisma.paymentTransaction.create({
      data: {
        paymentId: payment.id,
        eventType: 'UPI_REFERENCE_SUBMITTED',
        externalRef: upiTransactionId,
        amountPaise: order.totalAmountPaise,
        status: 'PAYMENT_PENDING',
      },
    });

    const updated = await prisma.order.findUnique({
      where: { id: order.id },
      include: { items: true, payment: true, statusHistory: { orderBy: { createdAt: 'asc' } } },
    });
    if (!updated) throw new AppError('Order not found', 404);
    res.json({ order: sanitizeOrder(updated), payment });
  } catch (err) {
    next(err);
  }
});

// Simulated UPI completion ONLY when in demo/simulated mode (never for CASH!)
paymentRouter.post('/simulate-upi', authenticate, requireApprovedStudent, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      orderId: z.string().min(1),
      outcome: z.enum(['SUCCESS', 'FAILED']).default('SUCCESS'),
    });
    const { orderId, outcome } = schema.parse(req.body);

    const settings = await prisma.applicationSetting.findUnique({ where: { id: 'singleton' } });
    if (settings?.isLiveOperationsEnabled) {
      throw new AppError('Simulated payment endpoint is disabled in live operations mode', 403);
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { student: true, payment: true },
    });
    if (!order) throw new AppError('Order not found', 404);
    if (order.student.userId !== req.user!.id) throw new AppError('Access denied', 403);
    if (order.paymentMethod !== 'UPI') {
      throw new AppError('Cash orders cannot be marked paid via UPI simulation', 400);
    }

    // P0-7: a simulated payment may only be applied while the order is
    // awaiting payment. A cancelled/completed order can never be
    // resurrected as PAYMENT_CONFIRMED by this endpoint.
    const nextPaymentStatus = outcome === 'SUCCESS' ? 'PAYMENT_CONFIRMED' : 'PAYMENT_FAILED';
    assertPaymentTransition(order.status, nextPaymentStatus);

    const txRef = `sim_upi_${Date.now()}`;
    const nextOrderStatus = outcome === 'SUCCESS' ? 'PAYMENT_CONFIRMED' : 'PAYMENT_FAILED';

    const updated = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.upsert({
        where: { orderId: order.id },
        create: {
          orderId: order.id,
          provider: 'SIMULATED_UPI',
          method: 'UPI',
          amountPaise: order.totalAmountPaise,
          status: nextPaymentStatus,
          providerPaymentId: txRef,
          paidAt: outcome === 'SUCCESS' ? new Date() : null,
        },
        update: {
          status: nextPaymentStatus,
          providerPaymentId: txRef,
          paidAt: outcome === 'SUCCESS' ? new Date() : null,
        },
      });

      await tx.paymentTransaction.create({
        data: {
          paymentId: payment.id,
          eventType: `SIMULATED_${outcome}`,
          externalRef: txRef,
          amountPaise: order.totalAmountPaise,
          status: nextPaymentStatus,
        },
      });

      return tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: nextPaymentStatus,
          status: nextOrderStatus,
          statusHistory: {
            create: {
              fromStatus: order.status,
              toStatus: nextOrderStatus,
              changedByUserId: req.user!.id,
              note: `Simulated UPI payment ${outcome} (${txRef})`,
            },
          },
        },
        include: { items: true, payment: true, statusHistory: { orderBy: { createdAt: 'asc' } } },
      });
    });

    await recordAuditLog({
      actorUserId: req.user!.id,
      action: `UPI_SIMULATED_${outcome}`,
      entityType: 'Order',
      entityId: order.id,
      metadata: { txRef },
      ipAddress: req.ip,
    });

    sendOrderPushNotification({
      userId: req.user!.id,
      orderId: updated.id,
      orderCode: updated.orderCode,
      status: updated.status,
      deliveryLocationName: updated.deliveryLocationName,
    }).catch((err) => {
      console.warn('[PushNotifyError]', err);
    });

    // P0-8: never return the delivery PIN (now a bcrypt hash) in a response.
    res.json({ order: sanitizeOrder(updated) });
  } catch (err) {
    next(err);
  }
});

// Razorpay server-side webhook verification
paymentRouter.post('/webhook/razorpay', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    if (!env.razorpayWebhookSecret || typeof signature !== 'string') {
      throw new AppError('Webhook secret or signature missing', 401);
    }

    const expected = crypto
      .createHmac('sha256', env.razorpayWebhookSecret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    if (expected !== signature) {
      throw new AppError('Invalid Razorpay webhook signature', 401);
    }

    const event = req.body?.event as string | undefined;
    const entity = req.body?.payload?.payment?.entity;
    const providerOrderId = entity?.order_id as string | undefined;
    const providerPaymentId = entity?.id as string | undefined;

    if (!providerOrderId) {
      res.json({ ok: true, ignored: true });
      return;
    }

    const payment = await prisma.payment.findFirst({
      where: { providerOrderId },
      include: { order: { include: { student: true } } },
    });
    if (!payment) {
      res.json({ ok: true, notFound: true });
      return;
    }

    const isCaptured = event === 'payment.captured' || event === 'order.paid';
    const nextStatus = isCaptured ? 'PAYMENT_CONFIRMED' : 'PAYMENT_FAILED';

    // P0-7: a webhook may only move an order that is awaiting payment.
    // Already-confirmed payments are acknowledged without duplicating the
    // transaction/status history (webhook retries); terminal orders are
    // acknowledged without any state change so a payment event can never
    // resurrect a cancelled or completed order. (Full webhook hardening —
    // raw-body signature verification, idempotency, amount checks — is P1.)
    if (payment.order.paymentStatus === 'PAYMENT_CONFIRMED' && isCaptured) {
      res.json({ ok: true, duplicate: true });
      return;
    }
    if (!['PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(payment.order.status)) {
      res.json({ ok: true, ignored: true });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: nextStatus,
          providerPaymentId,
          verifiedViaWebhook: true,
          paidAt: isCaptured ? new Date() : null,
        },
      });
      await tx.paymentTransaction.create({
        data: {
          paymentId: payment.id,
          eventType: event || 'WEBHOOK',
          externalRef: providerPaymentId,
          amountPaise: payment.amountPaise,
          status: nextStatus,
          rawPayloadJson: JSON.stringify(req.body),
        },
      });
      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: nextStatus,
          status: nextStatus,
          statusHistory: {
            create: {
              fromStatus: payment.order.status,
              toStatus: nextStatus,
              note: `Razorpay webhook ${event || 'WEBHOOK'} (${providerPaymentId || 'n/a'})`,
            },
          },
        },
      });
    });

    sendOrderPushNotification({
      userId: payment.order.student.userId,
      orderId: payment.order.id,
      orderCode: payment.order.orderCode,
      status: nextStatus,
      deliveryLocationName: payment.order.deliveryLocationName,
    }).catch((err) => {
      console.warn('[PushNotifyError]', err);
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
