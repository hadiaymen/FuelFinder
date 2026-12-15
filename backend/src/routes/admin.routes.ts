import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { authenticate, requireRoles } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/audit.service';
import { notifyAdminsOfNewOrder } from '../services/telegram.service';
import { sendOrderPushNotification } from '../services/push.service';
import { assertPaymentTransition, assertTransition } from '../lib/orderStateMachine';
import { sanitizeOrder, sanitizeOrders } from '../lib/orderSerializer';
import { parsePagination, cursorWhere, toPage } from '../lib/pagination';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRoles('PRIMARY_ADMIN', 'COLLABORATOR_ADMIN'));

const MAX_PIN_ATTEMPTS = 5;

/**
 * Verify the delivery PIN against the stored bcrypt hash (P0-8).
 * Orders created before this fix store the PIN in plaintext; accept such
 * a PIN once and upgrade the stored value to a hash.
 */
async function verifyDeliveryPin(
  submittedPin: string,
  order: { id: string; deliveryPin: string },
): Promise<boolean> {
  try {
    if (await bcrypt.compare(submittedPin, order.deliveryPin)) return true;
  } catch {
    // Stored value is not a bcrypt hash (legacy plaintext PIN) — fall through.
  }
  if (/^\d{4}$/.test(order.deliveryPin) && submittedPin === order.deliveryPin) {
    await prisma.order.update({
      where: { id: order.id },
      data: { deliveryPin: await bcrypt.hash(submittedPin, 10) },
    });
    return true;
  }
  return false;
}

adminRouter.get('/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    // P0-10 (D7/D8/F1): count/aggregate in the database instead of loading
    // every order and order item into memory and summing in JavaScript.
    // Response shape is unchanged.
    const [
      totalOrders,
      incomingOrders,
      activeOrders,
      completedOrders,
      cancelledOrders,
      todayOrders,
      revenue,
      ml,
      studentsCount,
      pendingStudentsCount,
      settings,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({
        where: { status: { in: ['ORDER_PLACED', 'PAYMENT_PENDING', 'PAYMENT_CONFIRMED', 'ADMIN_REVIEWING'] } },
      }),
      prisma.order.count({ where: { status: { in: ['ACCEPTED', 'DELIVERY_IN_PROGRESS'] } } }),
      prisma.order.count({ where: { status: 'COMPLETED' } }),
      prisma.order.count({ where: { status: { in: ['CANCELLED', 'REJECTED', 'PAYMENT_FAILED'] } } }),
      prisma.order.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.order.aggregate({
        _sum: { totalAmountPaise: true },
        where: { paymentStatus: 'PAYMENT_CONFIRMED' },
      }),
      prisma.orderItem.aggregate({ _sum: { quantityMlSnapshot: true } }),
      prisma.studentProfile.count(),
      prisma.studentProfile.count({ where: { verificationStatus: 'PENDING' } }),
      prisma.applicationSetting.findUnique({ where: { id: 'singleton' } }),
    ]);

    res.json({
      totalOrders,
      incomingOrders,
      activeOrders,
      completedOrders,
      cancelledOrders,
      todayOrders,
      totalRevenuePaise: revenue._sum.totalAmountPaise ?? 0,
      totalLitresRequested: (ml._sum.quantityMlSnapshot ?? 0) / 1000,
      studentsCount,
      pendingStudentsCount,
      settings,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/orders', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bucket = typeof req.query.bucket === 'string' ? req.query.bucket : undefined;
    let statusFilter: string[] | undefined;
    if (bucket === 'incoming') {
      statusFilter = ['ORDER_PLACED', 'PAYMENT_PENDING', 'PAYMENT_CONFIRMED', 'ADMIN_REVIEWING'];
    } else if (bucket === 'active') {
      statusFilter = ['ACCEPTED', 'DELIVERY_IN_PROGRESS'];
    } else if (bucket === 'completed') {
      statusFilter = ['COMPLETED'];
    } else if (bucket === 'cancelled') {
      statusFilter = ['CANCELLED', 'REJECTED', 'PAYMENT_FAILED'];
    }

    // P0-10: paginate (default 25, max 100) instead of returning every order.
    const { limit, cursor } = parsePagination(req);
    const rows = await prisma.order.findMany({
      where: {
        ...(statusFilter ? { status: { in: statusFilter } } : {}),
        ...(cursorWhere(cursor) ?? {}),
      },
      include: {
        items: true,
        payment: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
        student: {
          include: {
            user: { select: { id: true, fullName: true, phone: true, email: true } },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const { items, page } = toPage(rows, limit);

    res.json({ orders: sanitizeOrders(items), page });
  } catch (err) {
    next(err);
  }
});

const statusUpdateSchema = z.object({
  status: z.enum([
    'ADMIN_REVIEWING',
    'ACCEPTED',
    'DELIVERY_IN_PROGRESS',
    'COMPLETED',
    'REJECTED',
    'CANCELLED',
  ]),
  deliveryPin: z.string().length(4).optional(),
  note: z.string().max(250).optional(),
});

adminRouter.patch('/orders/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = statusUpdateSchema.parse(req.body);
    const admin = await prisma.administrator.findUnique({ where: { userId: req.user!.id } });
    if (!admin) throw new AppError('Administrator profile not found', 403);

    const orderId = String(req.params.id);
    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { student: true },
    });
    if (!existing) throw new AppError('Order not found', 404);

    // P0-7: enforce the order state machine — terminal states cannot be
    // left, and impossible jumps (e.g. PAYMENT_PENDING straight to
    // COMPLETED) are rejected with 400.
    assertTransition(existing.status, parsed.status);

    if (parsed.status === 'COMPLETED') {
      // COMPLETED requires payment confirmed (cash orders: cash collected,
      // which also sets paymentStatus to PAYMENT_CONFIRMED).
      if (existing.paymentStatus !== 'PAYMENT_CONFIRMED') {
        throw new AppError('Payment must be confirmed before completing delivery', 400);
      }
      if (existing.pinFailedAttempts >= MAX_PIN_ATTEMPTS) {
        throw new AppError(
          'Too many failed PIN attempts for this order. Confirm the PIN with the student before completing delivery.',
          429,
        );
      }
      // P0-8: PIN is verified against its bcrypt hash, never read back.
      if (!parsed.deliveryPin || !(await verifyDeliveryPin(parsed.deliveryPin, existing))) {
        await prisma.order.update({
          where: { id: existing.id },
          data: { pinFailedAttempts: { increment: 1 } },
        });
        throw new AppError('Valid 4-digit student delivery PIN is required to complete delivery', 400);
      }
    }

    const updated = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status: parsed.status,
        ...(parsed.status === 'COMPLETED'
          ? { pinVerifiedAt: new Date(), pinVerifiedByAdminId: admin.id, pinFailedAttempts: 0 }
          : {}),
        statusHistory: {
          create: {
            fromStatus: existing.status,
            toStatus: parsed.status,
            changedByUserId: req.user!.id,
            note: parsed.note || `Updated to ${parsed.status} by ${req.user!.fullName}`,
          },
        },
      },
      include: { items: true, payment: true, statusHistory: { orderBy: { createdAt: 'asc' } } },
    });

    await recordAuditLog({
      actorUserId: req.user!.id,
      action: `ORDER_STATUS_${parsed.status}`,
      entityType: 'Order',
      entityId: existing.id,
      metadata: { from: existing.status, to: parsed.status, pinVerified: parsed.status === 'COMPLETED' },
      ipAddress: req.ip,
    });

    sendOrderPushNotification({
      userId: existing.student.userId,
      orderId: updated.id,
      orderCode: updated.orderCode,
      status: updated.status,
      deliveryLocationName: updated.deliveryLocationName,
    }).catch(() => {});

    res.json({ order: sanitizeOrder(updated) });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/orders/:id/collect-cash', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = await prisma.administrator.findUnique({ where: { userId: req.user!.id } });
    if (!admin) throw new AppError('Administrator profile not found', 403);

    const orderId = String(req.params.id);
    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { student: true },
    });
    if (!existing) throw new AppError('Order not found', 404);
    if (existing.paymentMethod !== 'CASH') {
      throw new AppError('Only cash orders can use cash collection confirmation', 400);
    }

    const receiptNumber = `REC-${existing.orderCode.replace('#', '')}-${Date.now().toString().slice(-4)}`;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.payment.upsert({
        where: { orderId: existing.id },
        create: {
          orderId: existing.id,
          provider: 'CASH',
          method: 'CASH',
          amountPaise: existing.totalAmountPaise,
          status: 'PAYMENT_CONFIRMED',
          paidAt: new Date(),
        },
        update: {
          status: 'PAYMENT_CONFIRMED',
          paidAt: new Date(),
        },
      });

      return tx.order.update({
        where: { id: existing.id },
        data: {
          cashCollectionStatus: 'CASH_COLLECTED',
          cashCollectedByAdminId: admin.id,
          cashCollectedAt: new Date(),
          paymentStatus: 'PAYMENT_CONFIRMED',
          receiptNumber,
          statusHistory: {
            create: {
              fromStatus: existing.status,
              toStatus: existing.status,
              changedByUserId: req.user!.id,
              note: `Cash collected by ${req.user!.fullName}. Receipt: ${receiptNumber}`,
            },
          },
        },
        include: { items: true, payment: true, statusHistory: { orderBy: { createdAt: 'asc' } } },
      });
    });

    await recordAuditLog({
      actorUserId: req.user!.id,
      action: 'CASH_COLLECTED',
      entityType: 'Order',
      entityId: existing.id,
      metadata: { receiptNumber, amountPaise: existing.totalAmountPaise },
      ipAddress: req.ip,
    });

    res.json({ order: sanitizeOrder(updated), receiptNumber });
  } catch (err) {
    next(err);
  }
});

const confirmUpiSchema = z.object({
  upiTransactionId: z.string().trim().min(1).max(64).optional(),
});

// Admin confirms a direct-UPI payment for a UPI order. Direct UPI has no
// server callback, so this is a MANUAL confirmation: the admin must check
// their own GPay/bank and only then confirm that the money arrived. The
// student's submitted UTR (providerPaymentId) is used when the admin does
// not pass one explicitly. P0-7: only an order awaiting payment can be
// confirmed — terminal orders (COMPLETED / REJECTED / CANCELLED) can never
// be resurrected by a payment confirmation.
adminRouter.post('/orders/:id/confirm-upi-payment', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = confirmUpiSchema.parse(req.body);
    const admin = await prisma.administrator.findUnique({ where: { userId: req.user!.id } });
    if (!admin) throw new AppError('Administrator profile not found', 403);

    const orderId = String(req.params.id);
    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { student: true, payment: true },
    });
    if (!existing) throw new AppError('Order not found', 404);
    if (existing.paymentMethod !== 'UPI') {
      throw new AppError('Only UPI orders can be confirmed as UPI payments', 400);
    }
    if (existing.paymentStatus === 'PAYMENT_CONFIRMED') {
      throw new AppError('Payment is already confirmed for this order', 400);
    }
    assertPaymentTransition(existing.status, 'PAYMENT_CONFIRMED');

    const upiTransactionId = parsed.upiTransactionId || existing.payment?.providerPaymentId || null;

    const updated = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.upsert({
        where: { orderId: existing.id },
        create: {
          orderId: existing.id,
          provider: 'DIRECT_UPI',
          method: 'UPI',
          amountPaise: existing.totalAmountPaise,
          status: 'PAYMENT_CONFIRMED',
          providerOrderId: existing.orderCode,
          providerPaymentId: upiTransactionId,
          paidAt: new Date(),
        },
        update: {
          status: 'PAYMENT_CONFIRMED',
          providerPaymentId: upiTransactionId,
          paidAt: new Date(),
        },
      });

      await tx.paymentTransaction.create({
        data: {
          paymentId: payment.id,
          eventType: 'UPI_PAYMENT_CONFIRMED',
          externalRef: upiTransactionId,
          amountPaise: existing.totalAmountPaise,
          status: 'PAYMENT_CONFIRMED',
        },
      });

      return tx.order.update({
        where: { id: existing.id },
        data: {
          paymentStatus: 'PAYMENT_CONFIRMED',
          status: 'PAYMENT_CONFIRMED',
          statusHistory: {
            create: {
              fromStatus: existing.status,
              toStatus: 'PAYMENT_CONFIRMED',
              changedByUserId: req.user!.id,
              note: `UPI payment confirmed by ${req.user!.fullName}${
                upiTransactionId ? ` (UTR ${upiTransactionId})` : ' (no UTR recorded)'
              }`,
            },
          },
        },
        include: { items: true, payment: true, statusHistory: { orderBy: { createdAt: 'asc' } } },
      });
    });

    await recordAuditLog({
      actorUserId: req.user!.id,
      action: 'UPI_PAYMENT_CONFIRMED',
      entityType: 'Order',
      entityId: existing.id,
      metadata: { upiTransactionId, amountPaise: existing.totalAmountPaise },
      ipAddress: req.ip,
    });

    sendOrderPushNotification({
      userId: existing.student.userId,
      orderId: updated.id,
      orderCode: updated.orderCode,
      status: updated.status,
      deliveryLocationName: updated.deliveryLocationName,
    }).catch(() => {});

    res.json({ order: sanitizeOrder(updated) });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/students', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    // P0-10: paginate (default 25, max 100).
    const { limit, cursor } = parsePagination(req);
    const rows = await prisma.studentProfile.findMany({
      where: {
        ...(status ? { verificationStatus: status } : {}),
        ...(cursorWhere(cursor) ?? {}),
      },
      include: {
        user: {
          select: { id: true, email: true, phone: true, fullName: true, isActive: true, createdAt: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const { items, page } = toPage(rows, limit);
    res.json({ students: items, page });
  } catch (err) {
    next(err);
  }
});

const verifySchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  rejectionReason: z.string().max(250).optional(),
});

adminRouter.patch('/students/:id/verify', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = verifySchema.parse(req.body);
    const admin = await prisma.administrator.findUnique({ where: { userId: req.user!.id } });
    if (!admin) throw new AppError('Administrator profile not found', 403);

    const profileId = String(req.params.id);
    const existing = await prisma.studentProfile.findUnique({ where: { id: profileId } });
    if (!existing) throw new AppError('Student profile not found', 404);

    const updated = await prisma.studentProfile.update({
      where: { id: profileId },
      data: {
        verificationStatus: parsed.status,
        verifiedByAdminId: admin.id,
        verifiedAt: new Date(),
        rejectionReason: parsed.status === 'REJECTED' ? parsed.rejectionReason || 'Rejected by admin' : null,
      },
    });

    await recordAuditLog({
      actorUserId: req.user!.id,
      action: `STUDENT_${parsed.status}`,
      entityType: 'StudentProfile',
      entityId: updated.id,
      metadata: { rejectionReason: updated.rejectionReason },
      ipAddress: req.ip,
    });

    res.json({ student: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/pricing', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [priceConfig, deliveryCharge, quantities] = await Promise.all([
      prisma.priceConfiguration.findFirst({ where: { isActive: true }, orderBy: { effectiveFrom: 'desc' } }),
      prisma.deliveryCharge.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'desc' } }),
      prisma.petrolQuantityOption.findMany({ orderBy: { sortOrder: 'asc' } }),
    ]);
    res.json({ priceConfig, deliveryCharge, quantities });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/pricing', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      pricePerLitrePaise: z.number().int().positive(),
      deliveryChargePaise: z.number().int().min(0),
      platformFeePaise: z.number().int().min(0).default(0),
      promoDiscountPaise: z.number().int().min(0).default(0),
    });
    const parsed = schema.parse(req.body);
    const admin = await prisma.administrator.findUnique({ where: { userId: req.user!.id } });

    // P0-9 (D6): deactivate + create must be atomic. A crash or a
    // concurrent second PUT between the two writes used to leave zero (or
    // two) active price configs, which breaks every quote and order.
    const { priceConfig, deliveryCharge } = await prisma.$transaction(async (tx) => {
      await tx.priceConfiguration.updateMany({ where: { isActive: true }, data: { isActive: false } });
      const pc = await tx.priceConfiguration.create({
        data: {
          pricePerLitrePaise: parsed.pricePerLitrePaise,
          platformFeePaise: parsed.platformFeePaise,
          promoDiscountPaise: parsed.promoDiscountPaise,
          isActive: true,
          createdByAdminId: admin?.id,
        },
      });

      await tx.deliveryCharge.updateMany({ where: { isActive: true }, data: { isActive: false } });
      const dc = await tx.deliveryCharge.create({
        data: {
          label: 'CUSAT SOE Standard Delivery',
          chargePaise: parsed.deliveryChargePaise,
          isActive: true,
        },
      });
      return { priceConfig: pc, deliveryCharge: dc };
    });

    await recordAuditLog({
      actorUserId: req.user!.id,
      action: 'PRICING_UPDATED',
      entityType: 'PriceConfiguration',
      entityId: priceConfig.id,
      metadata: parsed,
      ipAddress: req.ip,
    });

    res.json({ priceConfig, deliveryCharge });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/quantities/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
    const updated = await prisma.petrolQuantityOption.update({
      where: { id: String(req.params.id) },
      data: { isActive },
    });
    res.json({ quantity: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/locations', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [serviceArea, locations] = await Promise.all([
      prisma.serviceArea.findFirst({ where: { isActive: true } }),
      prisma.deliveryLocation.findMany({ orderBy: { sortOrder: 'asc' } }),
    ]);
    res.json({ serviceArea, locations });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/service-area/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      name: z.string().min(2).optional(),
      centerLat: z.number().min(-90).max(90).optional(),
      centerLng: z.number().min(-180).max(180).optional(),
      radiusMeters: z.number().int().min(100).max(10000).optional(),
    });
    const parsed = schema.parse(req.body);
    const updated = await prisma.serviceArea.update({
      where: { id: String(req.params.id) },
      data: parsed,
    });
    await recordAuditLog({
      actorUserId: req.user!.id,
      action: 'SERVICE_AREA_UPDATED',
      entityType: 'ServiceArea',
      entityId: updated.id,
      metadata: parsed,
      ipAddress: req.ip,
    });
    res.json({ serviceArea: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/payments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    // P0-10: paginate (default 25, max 100).
    const { limit, cursor } = parsePagination(req);
    const rows = await prisma.payment.findMany({
      where: { ...(cursorWhere(cursor) ?? {}) },
      include: {
        order: {
          select: {
            id: true,
            orderCode: true,
            paymentMethod: true,
            cashCollectionStatus: true,
            receiptNumber: true,
            student: { include: { user: { select: { fullName: true, phone: true } } } },
          },
        },
        transactions: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const { items, page } = toPage(rows, limit);
    res.json({ payments: items, page });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/telegram/logs', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const logs = await prisma.telegramNotificationLog.findMany({
      include: { order: { select: { orderCode: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/telegram/retry/:orderId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await notifyAdminsOfNewOrder(String(req.params.orderId));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/settings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      serviceAvailable: z.boolean().optional(),
      isLiveOperationsEnabled: z.boolean().optional(),
      complianceVerified: z.boolean().optional(),
      complianceNotes: z.string().max(400).optional(),
      telegramEnabled: z.boolean().optional(),
    });
    const parsed = schema.parse(req.body);

    if (parsed.isLiveOperationsEnabled === true && req.user!.role !== 'PRIMARY_ADMIN') {
      throw new AppError('Only the Primary Administrator can toggle live fuel operations', 403);
    }

    const admin = await prisma.administrator.findUnique({ where: { userId: req.user!.id } });
    const updated = await prisma.applicationSetting.update({
      where: { id: 'singleton' },
      data: {
        ...parsed,
        updatedByAdminId: admin?.id,
      },
    });

    await recordAuditLog({
      actorUserId: req.user!.id,
      action: 'SETTINGS_UPDATED',
      entityType: 'ApplicationSetting',
      entityId: 'singleton',
      metadata: parsed,
      ipAddress: req.ip,
    });

    res.json({ settings: updated });
  } catch (err) {
    next(err);
  }
});
