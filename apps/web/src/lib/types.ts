// API types — mirror the FuelFinder backend (backend/prisma/schema.postgresql.prisma
// and backend/src/routes/*). Fields are optional where the backend may omit them.

export type Role = 'STUDENT' | 'PRIMARY_ADMIN' | 'COLLABORATOR_ADMIN' | 'DELIVERY_OPERATOR';

export interface StudentProfile {
  id: string;
  userId: string;
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  collegeEmail?: string | null;
  studentIdNumber?: string | null;
  department?: string | null;
  yearOfStudy?: string | null;
  vehicleNumber?: string | null;
  institution?: string | null;
}

export interface Administrator {
  id: string;
  userId: string;
  adminTier?: string;
  canManagePricing?: boolean;
  canManageAdmins?: boolean;
  canToggleLiveOperations?: boolean;
}

export interface User {
  id: string;
  email: string;
  phone: string;
  fullName: string;
  role: Role;
  isActive?: boolean;
  studentProfile?: StudentProfile | null;
  administrator?: Administrator | null;
  deliveryOperator?: unknown | null;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface QuantityOption {
  id: string;
  label: string;
  quantityMl: number;
  sortOrder?: number;
  isActive?: boolean;
}

export interface PriceConfig {
  id: string;
  pricePerLitrePaise: number;
  platformFeePaise: number;
  promoDiscountPaise: number;
  minOrderPaise?: number;
  isActive?: boolean;
  effectiveFrom?: string;
}

export interface DeliveryCharge {
  id: string;
  label: string;
  chargePaise: number;
  freeAbovePaise?: number | null;
  isActive?: boolean;
}

export interface ServiceArea {
  id: string;
  name: string;
  centerLat: number;
  centerLng: number;
  radiusMeters: number;
  restrictedZonesJson?: string | null;
  isActive?: boolean;
}

export interface DeliveryLocation {
  id: string;
  name: string;
  description?: string | null;
  latitude: number;
  longitude: number;
  sortOrder?: number;
  isActive?: boolean;
}

export interface AppSettings {
  id: string;
  serviceAvailable: boolean;
  isLiveOperationsEnabled: boolean;
  complianceVerified: boolean;
  complianceNotes?: string | null;
  operatingHours: string;
  telegramEnabled: boolean;
}

export interface PublicConfig {
  settings: AppSettings | null;
  priceConfig: PriceConfig | null;
  deliveryCharge: DeliveryCharge | null;
  quantities: QuantityOption[];
  serviceArea: ServiceArea | null;
  locations: DeliveryLocation[];
}

export type OrderStatus =
  | 'ORDER_PLACED'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_CONFIRMED'
  | 'PAYMENT_FAILED'
  | 'ADMIN_REVIEWING'
  | 'ACCEPTED'
  | 'DELIVERY_IN_PROGRESS'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED';

export type PaymentStatus = 'PAYMENT_PENDING' | 'PAYMENT_CONFIRMED' | 'PAYMENT_FAILED';
export type PaymentMethod = 'UPI' | 'CASH';
export type CashStatus = 'NOT_APPLICABLE' | 'CASH_PENDING' | 'CASH_COLLECTED';

export interface OrderItem {
  id: string;
  quantityOptionId: string;
  labelSnapshot: string;
  quantityMlSnapshot: number;
  unitPricePerLitrePaise: number;
  subtotalPaise: number;
}

export interface Payment {
  id: string;
  orderId: string;
  provider: string;
  method?: string | null;
  amountPaise: number;
  status: string;
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
  verifiedViaWebhook?: boolean;
  paidAt?: string | null;
  createdAt: string;
}

export interface StatusHistoryEntry {
  id: string;
  fromStatus?: string | null;
  toStatus: string;
  changedByUserId?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  orderCode: string;
  deliveryPin?: string; // only present in the create-order response (once)
  studentId: string;
  deliveryLocationName: string;
  deliveryLocationId?: string | null;
  latitude: number;
  longitude: number;
  deliveryInstructions?: string | null;
  pricePerLitrePaiseSnapshot: number;
  petrolSubtotalPaise: number;
  deliveryChargePaise: number;
  feesPaise: number;
  discountPaise: number;
  totalAmountPaise: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  cashCollectionStatus: CashStatus;
  receiptNumber?: string | null;
  isSimulated: boolean;
  googleMapsUrl?: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  payment?: Payment | null;
  statusHistory: StatusHistoryEntry[];
  student?: { user?: { id: string; fullName: string; phone: string; email?: string } };
}

export interface QuoteResponse {
  quantityOption: QuantityOption;
  pricePerLitrePaise: number;
  breakdown: {
    petrolSubtotalPaise: number;
    deliveryChargePaise: number;
    feesPaise: number;
    discountPaise: number;
    totalAmountPaise: number;
  };
  distanceMeters: number;
  isSimulated: boolean;
}

export interface AdminOverview {
  totalOrders: number;
  incomingOrders: number;
  activeOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  todayOrders: number;
  totalRevenuePaise: number;
  totalLitresRequested: number;
  studentsCount: number;
  pendingStudentsCount: number;
  settings: AppSettings | null;
}

export interface AdminStudent extends StudentProfile {
  user?: { id: string; email: string; phone: string; fullName: string; isActive: boolean; createdAt: string };
  createdAt: string;
}

export interface AdminPayment extends Payment {
  order?: {
    id: string;
    orderCode: string;
    paymentMethod: string;
    cashCollectionStatus: string;
    receiptNumber?: string | null;
    student?: { user?: { fullName: string; phone: string } };
  };
  transactions?: Array<{
    id: string;
    eventType: string;
    externalRef?: string | null;
    amountPaise: number;
    status: string;
    createdAt: string;
  }>;
}

export interface UpiPaymentDetails {
  vpa: string;
  name: string;
  amountPaise: number;
  currency: string;
  transactionNote: string;
  intentUrl: string;
  qrPayload: string;
}

export interface PaymentInitiateResponse {
  payment: Payment;
  /** Direct-UPI details (merchant VPA + intent URL / QR payload). */
  upi?: UpiPaymentDetails;
  providerOrderId: string;
  amountPaise: number;
  currency: string;
}

export interface TelegramLog {
  id: string;
  orderId: string;
  status: string;
  telegramMessageId?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  order?: { orderCode: string };
}

export interface ReleaseInfo {
  appName: string;
  version: string;
  versionCode: number;
  productionUrl: string;
  downloadUrl: string | null;
  pwaSupported: boolean;
  status: string;
}
