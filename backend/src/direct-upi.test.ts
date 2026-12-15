import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

// Direct UPI (no gateway) — merchant VPA set before the app module loads,
// so env.ts picks it up at import time. The app/prisma modules are loaded
// dynamically in before() for exactly that reason; static imports would
// run before these assignments.
process.env.MERCHANT_UPI_ID = 'hadiaymen22@oksbi';
process.env.MERCHANT_UPI_NAME = 'Hadi Aymen';

let createApp: typeof import('./app').createApp;
let prisma: typeof import('./lib/prisma').prisma;
let env: typeof import('./config/env').env;

let server: http.Server;
let baseUrl = '';

test.before(async () => {
  ({ createApp } = await import('./app'));
  ({ prisma } = await import('./lib/prisma'));
  ({ env } = await import('./config/env'));
  const app = createApp();
  server = http.createServer(app);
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

async function adminLogin(): Promise<string> {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'primary.admin@campusfuel.demo', password: 'Admin@1234' }),
  });
  assert.equal(res.status, 200);
  const data = (await res.json()) as { token: string };
  return data.token;
}

async function registerStudent(phone: string): Promise<{ token: string; userId: string; profileId: string }> {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'UPI Tester',
      phone,
      password: 'Password123',
      vehicleNumber: 'KL07UP1001',
    }),
  });
  assert.equal(res.status, 201);
  const data = (await res.json()) as {
    token: string;
    user: { id: string; studentProfile: { id: string } };
  };
  return { token: data.token, userId: data.user.id, profileId: data.user.studentProfile.id };
}

async function approveStudent(adminToken: string, profileId: string): Promise<void> {
  const res = await fetch(`${baseUrl}/api/admin/students/${profileId}/verify`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ status: 'APPROVED' }),
  });
  assert.equal(res.status, 200);
}

async function getConfig(): Promise<{
  quantities: Array<{ id: string }>;
  locations: Array<{ id: string; name: string; latitude: number; longitude: number }>;
}> {
  const res = await fetch(`${baseUrl}/api/public/config`);
  assert.equal(res.status, 200);
  return (await res.json()) as {
    quantities: Array<{ id: string }>;
    locations: Array<{ id: string; name: string; latitude: number; longitude: number }>;
  };
}

async function createOrder(
  token: string,
  paymentMethod: 'UPI' | 'CASH',
): Promise<{ id: string; orderCode: string; totalAmountPaise: number; deliveryPin?: string }> {
  const cfg = await getConfig();
  const res = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      idempotencyKey: `upi-test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      quantityOptionId: cfg.quantities[0].id,
      deliveryLocationId: cfg.locations[0].id,
      deliveryLocationName: cfg.locations[0].name,
      latitude: cfg.locations[0].latitude,
      longitude: cfg.locations[0].longitude,
      paymentMethod,
    }),
  });
  assert.equal(res.status, 201);
  const data = (await res.json()) as { order: { id: string; orderCode: string; totalAmountPaise: number; deliveryPin?: string } };
  return data.order;
}

async function cleanup(orderId: string | null, userId: string | null): Promise<void> {
  if (orderId) await prisma.order.delete({ where: { id: orderId } }).catch(() => {});
  if (userId) await prisma.user.delete({ where: { id: userId } }).catch(() => {});
}

test('initiate returns a direct-UPI intent URL with the merchant VPA, amount and order code', async () => {
  const adminToken = await adminLogin();
  const student = await registerStudent(`+9198${String(Date.now()).slice(-8)}`);
  await approveStudent(adminToken, student.profileId);
  const order = await createOrder(student.token, 'UPI');
  try {
    const res = await fetch(`${baseUrl}/api/payments/initiate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${student.token}` },
      body: JSON.stringify({ orderId: order.id }),
    });
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      payment: { provider: string; status: string; providerOrderId: string; amountPaise: number };
      upi: {
        vpa: string;
        name: string;
        amountPaise: number;
        currency: string;
        transactionNote: string;
        intentUrl: string;
        qrPayload: string;
      };
      providerOrderId: string;
      amountPaise: number;
      razorpayTestKeyId?: string;
    };
    assert.equal(data.payment.provider, 'DIRECT_UPI');
    assert.equal(data.payment.status, 'PAYMENT_PENDING');
    assert.equal(data.payment.providerOrderId, order.orderCode);
    assert.equal(data.payment.amountPaise, order.totalAmountPaise);
    assert.equal(data.providerOrderId, order.orderCode);
    assert.equal(data.amountPaise, order.totalAmountPaise);
    // No fake Razorpay key may ever be returned.
    assert.ok(!('razorpayTestKeyId' in data), 'response must not contain a Razorpay key');
    assert.equal(data.upi.vpa, 'hadiaymen22@oksbi');
    assert.equal(data.upi.name, 'Hadi Aymen');
    assert.equal(data.upi.amountPaise, order.totalAmountPaise);
    assert.equal(data.upi.currency, 'INR');
    assert.equal(data.upi.transactionNote, order.orderCode);
    assert.equal(data.upi.qrPayload, data.upi.intentUrl);
    const url = new URL(data.upi.intentUrl);
    assert.equal(url.protocol, 'upi:');
    assert.equal(url.searchParams.get('pa'), 'hadiaymen22@oksbi');
    assert.equal(url.searchParams.get('pn'), 'Hadi Aymen');
    assert.equal(url.searchParams.get('am'), (order.totalAmountPaise / 100).toFixed(2));
    assert.equal(url.searchParams.get('cu'), 'INR');
    assert.equal(url.searchParams.get('tn'), order.orderCode);
  } finally {
    await cleanup(order.id, student.userId);
  }
});

test('initiate returns 503 when the merchant UPI ID is not configured', async () => {
  const adminToken = await adminLogin();
  const student = await registerStudent(`+9198${String(Date.now()).slice(-8)}`);
  await approveStudent(adminToken, student.profileId);
  const order = await createOrder(student.token, 'UPI');
  const savedVpa = env.merchantUpiId;
  try {
    env.merchantUpiId = '';
    const res = await fetch(`${baseUrl}/api/payments/initiate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${student.token}` },
      body: JSON.stringify({ orderId: order.id }),
    });
    assert.equal(res.status, 503);
    const data = (await res.json()) as { error: string };
    assert.match(data.error, /not configured/i);
  } finally {
    env.merchantUpiId = savedVpa;
    await cleanup(order.id, student.userId);
  }
});

test('upi-reference stores the UTR, keeps the order payment-pending, and rejects misuse', async () => {
  const adminToken = await adminLogin();
  const student = await registerStudent(`+9198${String(Date.now()).slice(-8)}`);
  await approveStudent(adminToken, student.profileId);
  const other = await registerStudent(`+9197${String(Date.now()).slice(-8)}`);
  await approveStudent(adminToken, other.profileId);
  const order = await createOrder(student.token, 'UPI');
  const cashOrder = await createOrder(student.token, 'CASH');
  const cancelledOrder = await createOrder(student.token, 'UPI');
  try {
    // Happy path: submit the UTR.
    const res = await fetch(`${baseUrl}/api/payments/${order.id}/upi-reference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${student.token}` },
      body: JSON.stringify({ upiTransactionId: 'TESTUTR123456' }),
    });
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      order: { status: string; paymentStatus: string; deliveryPin?: string };
      payment: { providerPaymentId: string; status: string };
    };
    assert.equal(data.payment.providerPaymentId, 'TESTUTR123456');
    assert.equal(data.payment.status, 'PAYMENT_PENDING');
    // The order is NOT marked paid by the customer's word alone.
    assert.equal(data.order.status, 'PAYMENT_PENDING');
    assert.equal(data.order.paymentStatus, 'PAYMENT_PENDING');
    assert.ok(!('deliveryPin' in data.order), 'PIN must never be returned');

    // Another student cannot submit a reference for this order.
    const otherRes = await fetch(`${baseUrl}/api/payments/${order.id}/upi-reference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${other.token}` },
      body: JSON.stringify({ upiTransactionId: 'TESTUTR999999' }),
    });
    assert.equal(otherRes.status, 403);

    // Cash orders cannot take a UPI reference.
    const cashRes = await fetch(`${baseUrl}/api/payments/${cashOrder.id}/upi-reference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${student.token}` },
      body: JSON.stringify({ upiTransactionId: 'TESTUTR123456' }),
    });
    assert.equal(cashRes.status, 400);

    // Terminal orders cannot take a UPI reference.
    const cancelRes = await fetch(`${baseUrl}/api/orders/${cancelledOrder.id}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${student.token}` },
    });
    assert.equal(cancelRes.status, 200);
    const terminalRes = await fetch(`${baseUrl}/api/payments/${cancelledOrder.id}/upi-reference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${student.token}` },
      body: JSON.stringify({ upiTransactionId: 'TESTUTR123456' }),
    });
    assert.equal(terminalRes.status, 400);
  } finally {
    await cleanup(order.id, null);
    await cleanup(cashOrder.id, null);
    await cleanup(cancelledOrder.id, null);
    await cleanup(null, student.userId);
    await cleanup(null, other.userId);
  }
});

test('admin confirm moves a payment-pending UPI order to PAYMENT_CONFIRMED and refuses terminal/already-confirmed orders', async () => {
  const adminToken = await adminLogin();
  const student = await registerStudent(`+9198${String(Date.now()).slice(-8)}`);
  await approveStudent(adminToken, student.profileId);
  const order = await createOrder(student.token, 'UPI');
  const terminalOrder = await createOrder(student.token, 'UPI');
  const noRefOrder = await createOrder(student.token, 'UPI');
  try {
    // Submit a UTR, then confirm without passing one — the stored UTR is used.
    const refRes = await fetch(`${baseUrl}/api/payments/${order.id}/upi-reference`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${student.token}` },
      body: JSON.stringify({ upiTransactionId: 'TESTUTR777777' }),
    });
    assert.equal(refRes.status, 200);

    const confirmRes = await fetch(`${baseUrl}/api/admin/orders/${order.id}/confirm-upi-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({}),
    });
    assert.equal(confirmRes.status, 200);
    const confirmData = (await confirmRes.json()) as {
      order: {
        status: string;
        paymentStatus: string;
        deliveryPin?: string;
        payment?: { providerPaymentId: string; status: string; paidAt: string | null };
      };
    };
    assert.equal(confirmData.order.status, 'PAYMENT_CONFIRMED');
    assert.equal(confirmData.order.paymentStatus, 'PAYMENT_CONFIRMED');
    assert.equal(confirmData.order.payment?.providerPaymentId, 'TESTUTR777777');
    assert.equal(confirmData.order.payment?.status, 'PAYMENT_CONFIRMED');
    assert.ok(confirmData.order.payment?.paidAt, 'paidAt must be set');
    assert.ok(!('deliveryPin' in confirmData.order), 'PIN must never be returned');

    // A second confirmation is refused.
    const againRes = await fetch(`${baseUrl}/api/admin/orders/${order.id}/confirm-upi-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({}),
    });
    assert.equal(againRes.status, 400);

    // Terminal orders can never be confirmed.
    const cancelRes = await fetch(`${baseUrl}/api/orders/${terminalOrder.id}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${student.token}` },
    });
    assert.equal(cancelRes.status, 200);
    const terminalRes = await fetch(
      `${baseUrl}/api/admin/orders/${terminalOrder.id}/confirm-upi-payment`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ upiTransactionId: 'TESTUTR000001' }),
      },
    );
    assert.equal(terminalRes.status, 400);

    // An explicit UTR in the confirm body is recorded when the student
    // never submitted one.
    const explicitRes = await fetch(
      `${baseUrl}/api/admin/orders/${noRefOrder.id}/confirm-upi-payment`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ upiTransactionId: 'TESTUTR555555' }),
      },
    );
    assert.equal(explicitRes.status, 200);
    const explicitData = (await explicitRes.json()) as {
      order: { payment?: { providerPaymentId: string } };
    };
    assert.equal(explicitData.order.payment?.providerPaymentId, 'TESTUTR555555');
  } finally {
    await cleanup(order.id, null);
    await cleanup(terminalOrder.id, null);
    await cleanup(noRefOrder.id, null);
    await cleanup(null, student.userId);
  }
});
