import crypto from 'crypto';
import { Otp } from '../models/Otp.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { sendOtpSms } from './smsProvider.js';
import { sendOtpEmail } from './emailProvider.js';

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp, salt) {
  return crypto
    .createHmac('sha256', env.otpHashSecret)
    .update(`${salt}:${otp}`)
    .digest('hex');
}

function constantTimeMatch(hexA, hexB) {
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function issueOtp({ identifier, channel, purpose }) {
  const now = new Date();
  const existing = await Otp.findOne({ identifier, channel });

  if (existing) {
    if (existing.lockedUntil && existing.lockedUntil > now) {
      const retryAfterSeconds = Math.ceil((existing.lockedUntil.getTime() - now.getTime()) / 1000);
      throw new ApiError(
        429,
        `Too many failed attempts. Please wait ${Math.ceil(retryAfterSeconds / 60)} minute(s) before requesting a new OTP.`,
        'OTP_LOCKED',
        { retryAfterSeconds }
      );
    }

    const elapsedSeconds = Math.floor((now.getTime() - existing.lastSentAt.getTime()) / 1000);
    if (elapsedSeconds < env.otpResendCooldownSeconds) {
      const retryAfterSeconds = env.otpResendCooldownSeconds - elapsedSeconds;
      throw new ApiError(
        429,
        `Please wait ${retryAfterSeconds} seconds before requesting another OTP.`,
        'OTP_RESEND_COOLDOWN',
        { retryAfterSeconds }
      );
    }
  }

  const otp = generateSixDigitOtp();
  const salt = crypto.randomBytes(16).toString('hex');
  const otpHash = hashOtp(otp, salt);

  const expiresAt = new Date(now.getTime() + env.otpExpiryMinutes * 60 * 1000);
  const deleteAt = new Date(expiresAt.getTime() + 60 * 60 * 1000);

  await Otp.findOneAndUpdate(
    { identifier, channel },
    {
      $set: {
        purpose,
        otpHash,
        salt,
        attempts: 0,
        maxAttempts: env.otpMaxAttempts,
        lastSentAt: now,
        lockedUntil: null,
        expiresAt,
        deleteAt,
      },
      $inc: {
        resendCount: 1,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  if (channel === 'phone') {
    await sendOtpSms(identifier, otp);
  } else {
    await sendOtpEmail(identifier, otp);
  }

  return {
    expiresInSeconds: env.otpExpiryMinutes * 60,
    resendCooldownSeconds: env.otpResendCooldownSeconds,
    // Strictly only expose test OTP in non-production environments when enabled
    ...(env.enableDevOtp ? { devOtp: otp } : {}),
  };
}

export async function verifyOtp({ identifier, channel, otp }) {
  const now = new Date();
  const record = await Otp.findOne({ identifier, channel });

  if (!record) {
    throw new ApiError(400, 'No active OTP found. Please request a new code.', 'OTP_NOT_FOUND');
  }

  if (record.lockedUntil && record.lockedUntil > now) {
    const retryAfterSeconds = Math.ceil((record.lockedUntil.getTime() - now.getTime()) / 1000);
    throw new ApiError(
      429,
      `OTP verification locked due to too many incorrect attempts. Try again in ${Math.ceil(
        retryAfterSeconds / 60
      )} minute(s).`,
      'OTP_LOCKED',
      { retryAfterSeconds }
    );
  }

  if (record.expiresAt <= now) {
    throw new ApiError(400, 'OTP has expired. Please request a new code.', 'OTP_EXPIRED');
  }

  const candidateHash = hashOtp(otp.trim(), record.salt);
  const isMatch = constantTimeMatch(candidateHash, record.otpHash);

  if (!isMatch) {
    const nextAttempts = record.attempts + 1;
    const remainingAttempts = Math.max(0, record.maxAttempts - nextAttempts);

    if (nextAttempts >= record.maxAttempts) {
      const lockedUntil = new Date(now.getTime() + env.otpLockoutMinutes * 60 * 1000);
      const deleteAt = new Date(lockedUntil.getTime() + 60 * 60 * 1000);
      record.attempts = nextAttempts;
      record.lockedUntil = lockedUntil;
      record.deleteAt = deleteAt;
      await record.save();

      throw new ApiError(
        429,
        `Too many incorrect OTP attempts. Locked for ${env.otpLockoutMinutes} minutes.`,
        'OTP_LOCKED',
        { retryAfterSeconds: env.otpLockoutMinutes * 60, remainingAttempts: 0 }
      );
    }

    record.attempts = nextAttempts;
    await record.save();

    throw new ApiError(
      400,
      `Invalid OTP. ${remainingAttempts} attempt(s) remaining.`,
      'OTP_INVALID',
      { remainingAttempts }
    );
  }

  await Otp.deleteOne({ _id: record._id });
  return { verified: true, purpose: record.purpose };
}
