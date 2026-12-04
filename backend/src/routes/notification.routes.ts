import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { getPublicVapidKey } from '../services/push.service';

export const notificationRouter = Router();

notificationRouter.get('/vapid-public-key', (_req: Request, res: Response) => {
  res.json({ publicKey: getPublicVapidKey() });
});

const subscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(10),
    auth: z.string().min(6),
  }),
  deviceInfo: z.string().max(250).optional(),
});

notificationRouter.post('/subscribe', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = subscribeSchema.parse(req.body);
    const subscription = await prisma.pushSubscription.upsert({
      where: { endpoint: parsed.endpoint },
      create: {
        userId: req.user!.id,
        endpoint: parsed.endpoint,
        p256dh: parsed.keys.p256dh,
        auth: parsed.keys.auth,
        deviceInfo: parsed.deviceInfo || req.headers['user-agent']?.slice(0, 200),
        isActive: true,
      },
      update: {
        userId: req.user!.id,
        p256dh: parsed.keys.p256dh,
        auth: parsed.keys.auth,
        deviceInfo: parsed.deviceInfo || req.headers['user-agent']?.slice(0, 200),
        isActive: true,
      },
    });
    res.status(201).json({ subscription: { id: subscription.id, isActive: subscription.isActive } });
  } catch (err) {
    next(err);
  }
});

notificationRouter.post('/unsubscribe', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : undefined;
    await prisma.pushSubscription.updateMany({
      where: {
        userId: req.user!.id,
        ...(endpoint ? { endpoint } : {}),
      },
      data: { isActive: false },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

notificationRouter.get('/status', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const activeCount = await prisma.pushSubscription.count({
      where: { userId: req.user!.id, isActive: true },
    });
    res.json({ enabled: activeCount > 0, activeSubscriptions: activeCount });
  } catch (err) {
    next(err);
  }
});
