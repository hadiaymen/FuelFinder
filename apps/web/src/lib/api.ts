import type {
  AdminOverview,
  AdminPayment,
  AdminStudent,
  AuthResponse,
  DeliveryLocation,
  Order,
  Payment,
  PaymentInitiateResponse,
  PriceConfig,
  DeliveryCharge,
  PublicConfig,
  QuantityOption,
  QuoteResponse,
  ReleaseInfo,
  ServiceArea,
  TelegramLog,
  User,
  AppSettings,
} from './types';

// API base: empty string means same-origin /api (Vercel rewrites proxy it to
// the live backend, which avoids the backend's CORS allow-list entirely).
// Set VITE_API_URL (including the /api prefix) only for direct calls, e.g.
// local development against a local backend.
const RAW_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.trim() || '';
export const API_BASE = RAW_BASE.replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const TOKEN_KEY = 'petro.token';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable — session only */
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      'Could not reach the PETRO server. Check your connection and try again.',
      0,
    );
  }

  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = {};
    }
  }

  if (!res.ok) {
    const body = (data ?? {}) as { error?: string; details?: unknown };
    const message =
      typeof body.error === 'string' && body.error.length > 0
        ? body.error
        : `Request failed (${res.status})`;
    throw new ApiError(message, res.status, body.details);
  }
  return data as T;
}

/**
 * Parse a list from a response that may be a plain array, a named key
 * ({orders: [...]}), or a paginated envelope ({data: [...], meta} /
 * {data: [...], page}). The backend currently returns plain arrays and named
 * keys; the P0 work adds pagination, so both shapes are handled.
 */
export function parseList<T>(data: unknown, keys: string[]): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    for (const key of keys) {
      if (Array.isArray(obj[key])) return obj[key] as T[];
    }
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export function parsePageMeta(data: unknown): { total?: number; page?: number; hasMore?: boolean } {
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    const meta = (obj.meta ?? obj.page ?? {}) as Record<string, unknown>;
    return {
      total: typeof meta.total === 'number' ? meta.total : undefined,
      page: typeof meta.page === 'number' ? meta.page : undefined,
      hasMore: typeof meta.hasMore === 'boolean' ? meta.hasMore : undefined,
    };
  }
  return {};
}

// --- Public ---
export const api = {
  health: () => request<{ ok: boolean; service: string; mode: string }>('/health'),
  publicConfig: () => request<PublicConfig>('/api/public/config'),
  release: () => request<ReleaseInfo>('/api/public/release'),

  // --- Auth ---
  register: (body: {
    fullName: string;
    phone: string;
    password: string;
    email?: string;
    collegeEmail?: string;
    studentIdNumber?: string;
    department?: string;
    yearOfStudy?: string;
    vehicleNumber?: string;
  }) =>
    request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (identifier: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),
  me: () => request<{ user: User }>('/api/auth/me'),
  updateProfile: (body: {
    fullName?: string;
    phone?: string;
    vehicleNumber?: string;
    department?: string;
  }) =>
    request<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  // --- Orders (student) ---
  quote: (body: {
    quantityOptionId: string;
    deliveryLocationId?: string;
    latitude: number;
    longitude: number;
  }) =>
    request<QuoteResponse>('/api/orders/quote', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  createOrder: (body: {
    quantityOptionId: string;
    deliveryLocationId?: string;
    deliveryLocationName: string;
    deliveryInstructions?: string;
    latitude: number;
    longitude: number;
    paymentMethod: 'UPI' | 'CASH';
    idempotencyKey: string;
  }) =>
    request<{ order: Order; deduplicated?: boolean }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  myOrders: async () => {
    const data = await request<unknown>('/api/orders/my');
    return parseList<Order>(data, ['orders']);
  },
  getOrder: (id: string) => request<{ order: Order }>(`/api/orders/${id}`),
  cancelOrder: (id: string) =>
    request<{ order: Order }>(`/api/orders/${id}/cancel`, { method: 'POST' }),

  // --- Payments (direct UPI — no gateway) ---
  initiatePayment: (orderId: string) =>
    request<PaymentInitiateResponse>('/api/payments/initiate', {
      method: 'POST',
      body: JSON.stringify({ orderId }),
    }),
  submitUpiReference: (orderId: string, upiTransactionId: string) =>
    request<{ order: Order; payment: Payment }>(`/api/payments/${orderId}/upi-reference`, {
      method: 'POST',
      body: JSON.stringify({ upiTransactionId }),
    }),

  // --- Admin ---
  adminOverview: () => request<AdminOverview>('/api/admin/overview'),
  adminOrders: async (bucket?: string) => {
    const q = bucket ? `?bucket=${encodeURIComponent(bucket)}` : '';
    const data = await request<unknown>(`/api/admin/orders${q}`);
    return { orders: parseList<Order>(data, ['orders']), meta: parsePageMeta(data) };
  },
  adminUpdateOrderStatus: (id: string, body: { status: string; deliveryPin?: string; note?: string }) =>
    request<{ order: Order }>(`/api/admin/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminCollectCash: (id: string) =>
    request<{ order: Order; receiptNumber: string }>(`/api/admin/orders/${id}/collect-cash`, {
      method: 'POST',
    }),
  adminConfirmUpiPayment: (id: string, body: { upiTransactionId?: string }) =>
    request<{ order: Order }>(`/api/admin/orders/${id}/confirm-upi-payment`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  adminStudents: async (status?: string) => {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    const data = await request<unknown>(`/api/admin/students${q}`);
    return parseList<AdminStudent>(data, ['students']);
  },
  adminVerifyStudent: (id: string, body: { status: 'APPROVED' | 'REJECTED'; rejectionReason?: string }) =>
    request<{ student: AdminStudent }>(`/api/admin/students/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminPricing: () =>
    request<{
      priceConfig: PriceConfig | null;
      deliveryCharge: DeliveryCharge | null;
      quantities: QuantityOption[];
    }>('/api/admin/pricing'),
  adminUpdatePricing: (body: {
    pricePerLitrePaise: number;
    deliveryChargePaise: number;
    platformFeePaise: number;
    promoDiscountPaise: number;
  }) =>
    request<{ priceConfig: PriceConfig; deliveryCharge: DeliveryCharge }>('/api/admin/pricing', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  adminToggleQuantity: (id: string, isActive: boolean) =>
    request<{ quantity: QuantityOption }>(`/api/admin/quantities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  adminLocations: () =>
    request<{ serviceArea: ServiceArea | null; locations: DeliveryLocation[] }>(
      '/api/admin/locations',
    ),
  adminUpdateServiceArea: (
    id: string,
    body: { name?: string; centerLat?: number; centerLng?: number; radiusMeters?: number },
  ) =>
    request<{ serviceArea: ServiceArea }>(`/api/admin/service-area/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminPayments: async () => {
    const data = await request<unknown>('/api/admin/payments');
    return parseList<AdminPayment>(data, ['payments']);
  },
  adminSettings: (body: {
    serviceAvailable?: boolean;
    isLiveOperationsEnabled?: boolean;
    complianceVerified?: boolean;
    complianceNotes?: string;
    telegramEnabled?: boolean;
  }) =>
    request<{ settings: AppSettings }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminTelegramLogs: async () => {
    const data = await request<unknown>('/api/admin/telegram/logs');
    return parseList<TelegramLog>(data, ['logs']);
  },
  adminTelegramRetry: (orderId: string) =>
    request<{ ok: boolean }>(`/api/admin/telegram/retry/${orderId}`, {
      method: 'POST',
    }),
};
