import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { recordAuditLog } from './audit.service';

export interface RegisterStudentInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  collegeEmail: string;
  studentIdNumber: string;
  department?: string;
  yearOfStudy?: string;
  vehicleNumber?: string;
}

function signToken(userId: string, role: string): string {
  return jwt.sign({ userId, role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function registerStudent(input: RegisterStudentInput, ipAddress?: string) {
  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: input.email.toLowerCase() }, { phone: input.phone }],
    },
  });
  if (existing) {
    throw new AppError('An account with this email or phone already exists', 409);
  }

  const existingProfile = await prisma.studentProfile.findFirst({
    where: {
      OR: [
        { collegeEmail: input.collegeEmail.toLowerCase() },
        { studentIdNumber: input.studentIdNumber.toUpperCase() },
      ],
    },
  });
  if (existingProfile) {
    throw new AppError('College email or Student ID is already registered', 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const user = await prisma.user.create({
    data: {
      email: input.email.toLowerCase(),
      phone: input.phone,
      passwordHash,
      fullName: input.fullName.trim(),
      role: 'STUDENT',
      studentProfile: {
        create: {
          collegeEmail: input.collegeEmail.toLowerCase(),
          collegeEmailVerified: false,
          studentIdNumber: input.studentIdNumber.toUpperCase().trim(),
          department: input.department?.trim(),
          yearOfStudy: input.yearOfStudy?.trim(),
          vehicleNumber: input.vehicleNumber?.toUpperCase().trim(),
          verificationStatus: 'PENDING',
        },
      },
    },
    include: { studentProfile: true },
  });

  await recordAuditLog({
    actorUserId: user.id,
    action: 'STUDENT_REGISTERED',
    entityType: 'StudentProfile',
    entityId: user.studentProfile!.id,
    ipAddress,
  });

  const token = signToken(user.id, user.role);
  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      role: user.role,
      studentProfile: user.studentProfile,
    },
  };
}

export async function loginUser(identifier: string, password: string, ipAddress?: string) {
  const normalized = identifier.trim().toLowerCase();
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalized }, { phone: identifier.trim() }],
    },
    include: {
      studentProfile: true,
      administrator: true,
      deliveryOperator: true,
    },
  });

  if (!user || !user.isActive) {
    throw new AppError('Invalid credentials or inactive account', 401);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid credentials', 401);
  }

  await recordAuditLog({
    actorUserId: user.id,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user.id,
    ipAddress,
  });

  const token = signToken(user.id, user.role);
  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      role: user.role,
      studentProfile: user.studentProfile,
      administrator: user.administrator,
      deliveryOperator: user.deliveryOperator,
    },
  };
}
