import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, requireRoles } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/audit.service';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRoles('PRIMARY_ADMIN', 'COLLABORATOR_ADMIN'));

adminRouter.get('/students', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const students = await prisma.studentProfile.findMany({
      where: status ? { verificationStatus: status } : undefined,
      include: {
        user: {
          select: { id: true, email: true, phone: true, fullName: true, isActive: true, createdAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ students });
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
