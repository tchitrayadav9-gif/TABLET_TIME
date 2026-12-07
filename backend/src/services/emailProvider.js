import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const { host, port, secure, user, pass } = env.smtp;
  if (!host || !user || !pass) {
    throw new ApiError(500, 'SMTP credentials are not configured', 'EMAIL_CONFIG_ERROR');
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  return cachedTransporter;
}

export async function sendOtpEmail(toEmail, otp) {
  const provider = env.emailProvider;

  if (provider === 'mock') {
    if (env.isProduction) {
      throw new ApiError(
        500,
        'Mock email provider cannot be used in production',
        'EMAIL_CONFIG_ERROR'
      );
    }
    console.log(`[DEV EMAIL] To: ${toEmail} | OTP: ${otp} (expires in ${env.otpExpiryMinutes}m)`);
    return { provider: 'mock', delivered: true };
  }

  if (provider === 'smtp') {
    const transporter = getTransporter();
    await transporter.sendMail({
      from: env.smtp.from,
      to: toEmail,
      subject: 'Your TABLET TIME Verification Code',
      text: `Your TABLET TIME verification code is ${otp}. It expires in ${env.otpExpiryMinutes} minutes.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #0f766e; margin-top: 0;">TABLET TIME Verification</h2>
          <p style="color: #334155;">Use the 6-digit code below to verify your account:</p>
          <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0f172a; background: #f0fdf4; border: 1px solid #bbf7d0; padding: 14px 20px; border-radius: 8px; text-align: center; margin: 16px 0;">
            ${otp}
          </div>
          <p style="color: #64748b; font-size: 13px;">This code expires in ${env.otpExpiryMinutes} minutes. Do not share it with anyone.</p>
        </div>
      `,
    });
    return { provider: 'smtp', delivered: true };
  }

  throw new ApiError(500, `Unsupported EMAIL_PROVIDER: ${provider}`, 'EMAIL_CONFIG_ERROR');
}
