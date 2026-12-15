import dotenv from 'dotenv';
dotenv.config();

// P0-3: fail fast in production when a required secret is missing. The
// previous code silently fell back to a publicly known JWT secret, which
// lets anyone forge a token for any account. There is no fallback in
// production anymore; in non-production a clearly-marked development-only
// secret is used and a warning is logged.
const isProduction = process.env.NODE_ENV === 'production';
if (isProduction) {
  const missing: string[] = [];
  if (!process.env.JWT_SECRET) missing.push('JWT_SECRET');
  if (!process.env.DATABASE_URL) missing.push('DATABASE_URL');
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables in production: ${missing.join(', ')}. ` +
        'Set them in the Render dashboard before deploying.',
    );
  }
} else if (!process.env.JWT_SECRET) {
  console.warn(
    '[env] JWT_SECRET is not set; using a development-only fallback secret. Never use this value in production.',
  );
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:8081')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-local-secret-never-use-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramAdmin1ChatId: process.env.TELEGRAM_ADMIN_1_CHAT_ID || '',
  telegramAdmin2ChatId: process.env.TELEGRAM_ADMIN_2_CHAT_ID || '',
  telegramAdminGroupId: process.env.TELEGRAM_ADMIN_GROUP_ID || '',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  // Direct UPI (no gateway): customers pay the merchant's own UPI ID
  // directly from any UPI app. Confirmation is manual — the admin checks
  // their own GPay/bank and confirms the order. Leave MERCHANT_UPI_ID
  // empty to disable direct UPI (initiate then returns 503).
  merchantUpiId: process.env.MERCHANT_UPI_ID || '',
  merchantUpiName: process.env.MERCHANT_UPI_NAME || 'Hadi Aymen',
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
  vapidSubject: process.env.VAPID_SUBJECT || 'mailto:support@campusfuel.app',
  productionAppUrl: process.env.PRODUCTION_APP_URL || 'https://campusfuel.app/download',
  apkDownloadUrl: process.env.APK_DOWNLOAD_URL || '',
};
