import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';

export const publicRouter = Router();

publicRouter.get('/config', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [settings, priceConfig, deliveryCharge, quantities, serviceArea, locations] = await Promise.all([
      prisma.applicationSetting.findUnique({ where: { id: 'singleton' } }),
      prisma.priceConfiguration.findFirst({ where: { isActive: true }, orderBy: { effectiveFrom: 'desc' } }),
      prisma.deliveryCharge.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'desc' } }),
      prisma.petrolQuantityOption.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
      prisma.serviceArea.findFirst({ where: { isActive: true } }),
      prisma.deliveryLocation.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
    ]);

    res.json({
      settings,
      priceConfig,
      deliveryCharge,
      quantities,
      serviceArea,
      locations,
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/release', (_req: Request, res: Response) => {
  res.json({
    appName: 'CAMPUS FUEL',
    version: '1.0.0',
    versionCode: 1,
    platform: 'android',
    minAndroidVersion: '8.0 (API 26)',
    downloadUrl: process.env.APK_DOWNLOAD_URL || null,
    status: process.env.APK_DOWNLOAD_URL ? 'AVAILABLE' : 'PENDING_BUILD',
  });
});
