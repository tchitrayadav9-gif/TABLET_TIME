export const USER_ROLES = Object.freeze({
  PATIENT: 'patient',
  CAREGIVER: 'caregiver',
  ADMIN: 'admin',
});

export const PORTAL_ALLOWED_ROLES = Object.freeze({
  patient: [USER_ROLES.PATIENT],
  'caregiver-admin': [USER_ROLES.CAREGIVER, USER_ROLES.ADMIN],
});

export function normalizeCountryCode(countryCode) {
  if (!countryCode || typeof countryCode !== 'string') return '';
  const cleaned = countryCode.trim().replace(/\s+/g, '');
  const withPlus = cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
  if (!/^\+\d{1,4}$/.test(withPlus)) return '';
  return withPlus;
}

export function normalizePhoneNumber(phone) {
  if (!phone || typeof phone !== 'string') return '';
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  if (!/^\d{6,15}$/.test(digits)) return '';
  return digits;
}

export function formatFullPhone(countryCode, phone) {
  const cc = normalizeCountryCode(countryCode);
  const num = normalizePhoneNumber(phone);
  if (!cc || !num) return '';
  return `${cc}${num}`;
}

export function normalizeEmail(email) {
  if (!email || typeof email !== 'string') return '';
  const trimmed = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return emailRegex.test(trimmed) ? trimmed : '';
}

export function isValidSixDigitOtp(otp) {
  return typeof otp === 'string' && /^\d{6}$/.test(otp.trim());
}

export function getRedirectPathForRole(role) {
  switch (role) {
    case USER_ROLES.PATIENT:
      return '/dashboard';
    case USER_ROLES.CAREGIVER:
      return '/caregiver/dashboard';
    case USER_ROLES.ADMIN:
      return '/admin/dashboard';
    default:
      return '/login';
  }
}
