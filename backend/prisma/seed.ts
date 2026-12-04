import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('[Seed] Seeding CAMPUS FUEL database (Simulated/Demo Mode)...');

  const adminPass = await bcrypt.hash('Admin@1234', 10);
  const studentPass = await bcrypt.hash('Student@1234', 10);

  // 1. Primary Administrator
  const primaryUser = await prisma.user.upsert({
    where: { email: 'primary.admin@campusfuel.demo' },
    update: {},
    create: {
      email: 'primary.admin@campusfuel.demo',
      phone: '+919000000001',
      passwordHash: adminPass,
      fullName: 'Primary Campus Admin',
      role: 'PRIMARY_ADMIN',
      administrator: {
        create: {
          adminTier: 'PRIMARY',
          canToggleLiveOperations: true,
          canManagePricing: true,
          canManageAdmins: true,
        },
      },
    },
    include: { administrator: true },
  });

  // 2. Collaborator Administrator
  await prisma.user.upsert({
    where: { email: 'collab.admin@campusfuel.demo' },
    update: {},
    create: {
      email: 'collab.admin@campusfuel.demo',
      phone: '+919000000002',
      passwordHash: adminPass,
      fullName: 'Collaborator Admin',
      role: 'COLLABORATOR_ADMIN',
      administrator: {
        create: {
          adminTier: 'COLLABORATOR',
          canToggleLiveOperations: false,
          canManagePricing: true,
          canManageAdmins: false,
        },
      },
    },
  });

  // 3. Verified Demo Student
  await prisma.user.upsert({
    where: { email: 'rahul.k@college.edu' },
    update: {},
    create: {
      email: 'rahul.k@college.edu',
      phone: '+919876543210',
      passwordHash: studentPass,
      fullName: 'Rahul K',
      role: 'STUDENT',
      studentProfile: {
        create: {
          collegeEmail: 'rahul.k@college.edu',
          collegeEmailVerified: true,
          studentIdNumber: 'CF2026-001',
          department: 'Computer Science',
          yearOfStudy: '3rd Year',
          vehicleNumber: 'KL07CD1024',
          verificationStatus: 'APPROVED',
          verifiedByAdminId: primaryUser.administrator?.id,
          verifiedAt: new Date(),
        },
      },
    },
  });

  // 4. Application Settings (Demo Mode ON, Live Fuel Ops OFF)
  await prisma.applicationSetting.upsert({
    where: { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton',
      serviceAvailable: true,
      isLiveOperationsEnabled: false,
      complianceVerified: false,
      complianceNotes: 'Simulated/Demo mode active. Live dispensing disabled pending regulatory approvals.',
      operatingHours: '08:00 AM - 08:00 PM',
      telegramEnabled: true,
      updatedByAdminId: primaryUser.administrator?.id,
    },
  });

  // 5. Campus Service Area & Predefined Locations
  let serviceArea = await prisma.serviceArea.findFirst({ where: { name: 'Main College Campus' } });
  if (!serviceArea) {
    serviceArea = await prisma.serviceArea.create({
      data: {
        name: 'Main College Campus',
        centerLat: 10.0261,
        centerLng: 76.3125,
        radiusMeters: 1200,
        restrictedZonesJson: JSON.stringify([
          { name: 'Chemistry Lab Hazard Zone', lat: 10.0272, lng: 76.3138, radiusMeters: 45 },
        ]),
        isActive: true,
      },
    });
  }

  const presetLocations = [
    { name: 'Main Gate', description: 'Main campus entrance security post', latitude: 10.0245, longitude: 76.3112, sortOrder: 1 },
    { name: 'College Ground', description: 'Open sports ground parking edge', latitude: 10.0265, longitude: 76.3121, sortOrder: 2 },
    { name: 'Library', description: 'Central Library cycle & bike stand', latitude: 10.0258, longitude: 76.3130, sortOrder: 3 },
    { name: 'Academic Block', description: 'Main Academic Block A entrance', latitude: 10.0268, longitude: 76.3129, sortOrder: 4 },
    { name: 'Hostel', description: 'Men & Women Hostel parking bay', latitude: 10.0279, longitude: 76.3116, sortOrder: 5 },
    { name: 'Canteen', description: 'Student Canteen two-wheeler zone', latitude: 10.0253, longitude: 76.3119, sortOrder: 6 },
    { name: 'Parking Area', description: 'Student Two-Wheeler Parking Lot', latitude: 10.0249, longitude: 76.3126, sortOrder: 7 },
  ];

  const existingLocs = await prisma.deliveryLocation.count({ where: { serviceAreaId: serviceArea.id } });
  if (existingLocs === 0) {
    await prisma.deliveryLocation.createMany({
      data: presetLocations.map((loc) => ({ ...loc, serviceAreaId: serviceArea.id })),
    });
  }

  // 6. Predefined Petrol Quantity Options
  const quantities = [
    { label: '1 Litre', quantityMl: 1000, sortOrder: 1 },
    { label: '1.5 Litres', quantityMl: 1500, sortOrder: 2 },
    { label: '2 Litres', quantityMl: 2000, sortOrder: 3 },
    { label: '3 Litres', quantityMl: 3000, sortOrder: 4 },
  ];
  for (const q of quantities) {
    await prisma.petrolQuantityOption.upsert({
      where: { quantityMl: q.quantityMl },
      update: {},
      create: q,
    });
  }

  // 7. Illustrative Development Pricing (₹100/L = 10000 paise/L, ₹10 delivery = 1000 paise)
  const activePrice = await prisma.priceConfiguration.findFirst({ where: { isActive: true } });
  if (!activePrice) {
    await prisma.priceConfiguration.create({
      data: {
        pricePerLitrePaise: 10000,
        platformFeePaise: 0,
        minOrderPaise: 5000,
        promoDiscountPaise: 0,
        isActive: true,
        createdByAdminId: primaryUser.administrator?.id,
      },
    });
  }

  const activeDelivery = await prisma.deliveryCharge.findFirst({ where: { isActive: true } });
  if (!activeDelivery) {
    await prisma.deliveryCharge.create({
      data: {
        label: 'Standard Campus Delivery',
        chargePaise: 1000,
        isActive: true,
      },
    });
  }

  console.log('[Seed] Done.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
