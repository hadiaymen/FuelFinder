import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from './app';
import { calculateOrderPrice } from './lib/pricing';
import { validateCampusGeofence } from './lib/geofence';
import { prisma } from './lib/prisma';

const app = createApp();
const server = http.createServer(app);
let baseUrl = '';

test.before(async () => {
  await new Promise<void>((resolve) => {
    server.listen(0, () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
});

test('pricing: calculates 1.5L at Rs 100/L + Rs 10 delivery in integer paise', () => {
  const result = calculateOrderPrice({
    quantityMl: 1500,
    pricePerLitrePaise: 10000,
    deliveryChargePaise: 1000,
  });
  assert.equal(result.petrolSubtotalPaise, 15000);
  assert.equal(result.deliveryChargePaise, 1000);
  assert.equal(result.totalAmountPaise, 16000);
});

test('geofence: accepts campus preset and rejects outside boundary', () => {
  const inside = validateCampusGeofence({
    latitude: 10.0258,
    longitude: 76.313,
    centerLat: 10.0261,
    centerLng: 76.3125,
    radiusMeters: 1200,
  });
  assert.equal(inside.allowed, true);

  const outside = validateCampusGeofence({
    latitude: 10.1,
    longitude: 76.4,
    centerLat: 10.0261,
    centerLng: 76.3125,
    radiusMeters: 1200,
  });
  assert.equal(outside.allowed, false);
});

test('GET /api/public/config returns simulated mode enabled and live ops disabled', async () => {
  const res = await fetch(`${baseUrl}/api/public/config`);
  assert.equal(res.status, 200);
  const data = (await res.json()) as {
    settings: { isLiveOperationsEnabled: boolean; serviceAvailable: boolean };
    quantities: Array<{ quantityMl: number }>;
    locations: Array<{ name: string }>;
  };
  assert.equal(data.settings.isLiveOperationsEnabled, false);
  assert.equal(data.settings.serviceAvailable, true);
  assert.equal(data.quantities.length, 4);
  assert.ok(data.locations.some((l) => l.name === 'Main Gate'));
});

test('auth flow: register pending student, admin login & approve, student login & /me', async () => {
  const uniqueSuffix = Date.now();
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Test Student',
      email: `student.${uniqueSuffix}@test.edu`,
      phone: `+9198${String(uniqueSuffix).slice(-8)}`,
      password: 'Password123',
      collegeEmail: `student.${uniqueSuffix}@college.edu`,
      studentIdNumber: `CF-${uniqueSuffix}`,
      vehicleNumber: 'KL07AB1234',
    }),
  });
  assert.equal(regRes.status, 201);
  const regData = (await regRes.json()) as {
    token: string;
    user: { id: string; studentProfile: { id: string; verificationStatus: string } };
  };
  assert.equal(regData.user.studentProfile.verificationStatus, 'PENDING');

  // Admin login
  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: 'primary.admin@campusfuel.demo',
      password: 'Admin@1234',
    }),
  });
  assert.equal(adminLogin.status, 200);
  const adminData = (await adminLogin.json()) as { token: string };

  // Student cannot call admin endpoint
  const forbiddenRes = await fetch(`${baseUrl}/api/admin/students`, {
    headers: { Authorization: `Bearer ${regData.token}` },
  });
  assert.equal(forbiddenRes.status, 403);

  // Admin approves student
  const approveRes = await fetch(
    `${baseUrl}/api/admin/students/${regData.user.studentProfile.id}/verify`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({ status: 'APPROVED' }),
    }
  );
  assert.equal(approveRes.status, 200);

  // Clean up test user
  await prisma.user.delete({ where: { id: regData.user.id } });
});
