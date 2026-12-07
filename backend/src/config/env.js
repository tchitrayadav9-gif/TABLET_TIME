import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

// Clamp resend cooldown between 30 and 60 seconds per authentication spec
const rawCooldown = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 45);
const otpResendCooldownSeconds = Math.min(60, Math.max(30, Number.isNaN(rawCooldown) ? 45 : rawCooldown));

export const env = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || '',
  patientClientUrl: process.env.PATIENT_CLIENT_URL || 'http://localhost:5173',
  caregiverAdminClientUrl: process.env.CAREGIVER_ADMIN_CLIENT_URL || 'http://localhost:5174',

  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || '',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || '',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresDays: Number(process.env.JWT_REFRESH_EXPIRES_DAYS || 7),

  otpHashSecret: process.env.OTP_HASH_SECRET || '',
  otpExpiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES || 5),
  otpResendCooldownSeconds,
  otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
  otpLockoutMinutes: Number(process.env.OTP_LOCKOUT_MINUTES || 15),

  // Strictly disabled in production regardless of env variable
  enableDevOtp: !isProduction && process.env.ENABLE_DEV_OTP !== 'false',

  smsProvider: (process.env.SMS_PROVIDER || 'mock').toLowerCase(),
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    phoneNumber: process.env.TWILIO_PHONE_NUMBER || '',
  },
  msg91: {
    authKey: process.env.MSG91_AUTH_KEY || '',
    templateId: process.env.MSG91_TEMPLATE_ID || '',
    senderId: process.env.MSG91_SENDER_ID || 'TBLTTM',
  },

  emailProvider: (process.env.EMAIL_PROVIDER || 'mock').toLowerCase(),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'TABLET TIME <no-reply@tablettime.app>',
  },

  adminSeed: {
    name: process.env.ADMIN_NAME || 'System Administrator',
    countryCode: process.env.ADMIN_COUNTRY_CODE || '+91',
    phone: process.env.ADMIN_PHONE || '',
    email: process.env.ADMIN_EMAIL || '',
  },

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },

  defaultReminderGraceMinutes: Number(process.env.DEFAULT_REMINDER_GRACE_MINUTES || 60),
  schedulerIntervalMs: Number(process.env.SCHEDULER_INTERVAL_MS || 30000),

  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY || '',
    privateKey: process.env.VAPID_PRIVATE_KEY || '',
    subject: process.env.VAPID_SUBJECT || 'mailto:support@tablettime.app',
  },
};

export function validateRequiredEnv() {
  const missing = [];
  if (!env.jwtAccessSecret) missing.push('JWT_ACCESS_SECRET');
  if (!env.jwtRefreshSecret) missing.push('JWT_REFRESH_SECRET');
  if (!env.otpHashSecret) missing.push('OTP_HASH_SECRET');
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}
