import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './routes/auth.routes';
import { publicRouter } from './routes/public.routes';
import { adminRouter } from './routes/admin.routes';
import { orderRouter } from './routes/order.routes';
import { paymentRouter } from './routes/payment.routes';
import { notificationRouter } from './routes/notification.routes';

export function createApp() {
  const app = express();

  // P0-5: behind Render's load balancer req.ip is the proxy's IP unless
  // trust proxy is set. Without it, the rate limiter below shares one
  // 300-request bucket across ALL users, and audit logs record the proxy
  // IP instead of the client IP.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', limiter);

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'campusfuel-backend', mode: env.nodeEnv });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/public', publicRouter);
  app.use('/api/orders', orderRouter);
  app.use('/api/payments', paymentRouter);
  app.use('/api/notifications', notificationRouter);
  app.use('/api/admin', adminRouter);

  app.use(errorHandler);
  return app;
}
