import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

async function sendViaTwilio(toPhone, otp) {
  const { accountSid, authToken, phoneNumber } = env.twilio;
  if (!accountSid || !authToken || !phoneNumber) {
    throw new ApiError(500, 'Twilio credentials are not configured', 'SMS_CONFIG_ERROR');
  }

  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

  const body = new URLSearchParams({
    To: toPhone,
    From: phoneNumber,
    Body: `Your TABLET TIME verification code is ${otp}. Valid for ${env.otpExpiryMinutes} minutes. Do not share this code.`,
  });

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new ApiError(502, `Twilio SMS failed: ${errorText}`, 'SMS_DELIVERY_FAILED');
  }

  return { provider: 'twilio', delivered: true };
}

async function sendViaMsg91(toPhone, otp) {
  const { authKey, templateId, senderId } = env.msg91;
  if (!authKey || !templateId) {
    throw new ApiError(500, 'MSG91 credentials are not configured', 'SMS_CONFIG_ERROR');
  }

  const mobile = toPhone.replace(/^\+/, '');
  const endpoint = 'https://control.msg91.com/api/v5/otp';

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      authkey: authKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      template_id: templateId,
      mobile,
      otp,
      sender: senderId,
      otp_expiry: env.otpExpiryMinutes,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new ApiError(502, `MSG91 SMS failed: ${errorText}`, 'SMS_DELIVERY_FAILED');
  }

  return { provider: 'msg91', delivered: true };
}

export async function sendOtpSms(toPhone, otp) {
  const provider = env.smsProvider;

  if (provider === 'mock') {
    if (env.isProduction) {
      throw new ApiError(
        500,
        'Mock SMS provider cannot be used in production',
        'SMS_CONFIG_ERROR'
      );
    }
    console.log(`[DEV SMS] To: ${toPhone} | OTP: ${otp} (expires in ${env.otpExpiryMinutes}m)`);
    return { provider: 'mock', delivered: true };
  }

  if (provider === 'twilio') {
    return sendViaTwilio(toPhone, otp);
  }

  if (provider === 'msg91') {
    return sendViaMsg91(toPhone, otp);
  }

  throw new ApiError(500, `Unsupported SMS_PROVIDER: ${provider}`, 'SMS_CONFIG_ERROR');
}
