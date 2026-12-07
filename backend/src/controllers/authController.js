import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { issueOtp, verifyOtp } from '../services/otpService.js';
import {
  createSessionTokens,
  getRefreshCookieOptions,
  revokeSessionById,
  revokeSessionByRefreshToken,
  rotateSessionTokens,
} from '../services/tokenService.js';
import { ApiError } from '../utils/ApiError.js';
import {
  PORTAL_ALLOWED_ROLES,
  USER_ROLES,
  formatFullPhone,
  getRedirectPathForRole,
  isValidSixDigitOtp,
  normalizeCountryCode,
  normalizeEmail,
  normalizePhoneNumber,
} from '../utils/validators.js';

function resolveIdentifier({ channel, countryCode, phone, email }) {
  if (channel === 'email') {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) {
      throw new ApiError(400, 'Please enter a valid email address', 'INVALID_EMAIL');
    }
    return { channel: 'email', identifier: cleanEmail, email: cleanEmail };
  }

  const cc = normalizeCountryCode(countryCode);
  const num = normalizePhoneNumber(phone);
  const fullPhone = formatFullPhone(cc, num);
  if (!fullPhone) {
    throw new ApiError(
      400,
      'Please enter a valid country code and mobile number',
      'INVALID_PHONE'
    );
  }
  return { channel: 'phone', identifier: fullPhone, countryCode: cc, phone: num, fullPhone };
}

function assertPortalAllowsRole(portal, role) {
  if (!portal || !PORTAL_ALLOWED_ROLES[portal]) {
    throw new ApiError(400, 'Invalid authentication portal specified', 'INVALID_PORTAL');
  }
  if (!PORTAL_ALLOWED_ROLES[portal].includes(role)) {
    const portalMessage =
      portal === 'patient'
        ? 'Only patient accounts can sign in to the Patient Portal.'
        : 'Patient accounts cannot sign in to the Caregiver & Admin Portal.';
    throw new ApiError(403, portalMessage, 'PORTAL_ROLE_FORBIDDEN');
  }
}

export async function register(req, res, next) {
  try {
    const { name, role, portal, channel = 'phone', countryCode, phone, email } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      throw new ApiError(400, 'Full name must be at least 2 characters', 'INVALID_NAME');
    }

    if (role === USER_ROLES.ADMIN) {
      throw new ApiError(
        403,
        'Admin accounts cannot be registered publicly',
        'ADMIN_REGISTRATION_FORBIDDEN'
      );
    }

    if (![USER_ROLES.PATIENT, USER_ROLES.CAREGIVER].includes(role)) {
      throw new ApiError(400, 'Role must be patient or caregiver', 'INVALID_ROLE');
    }

    assertPortalAllowsRole(portal, role);

    const cc = countryCode ? normalizeCountryCode(countryCode) : '';
    const num = phone ? normalizePhoneNumber(phone) : '';
    const fullPhone = cc && num ? `${cc}${num}` : '';
    const cleanEmail = email ? normalizeEmail(email) : '';

    if (email && !cleanEmail) {
      throw new ApiError(400, 'Please enter a valid email address', 'INVALID_EMAIL');
    }

    if ((phone || countryCode) && !fullPhone) {
      throw new ApiError(400, 'Please enter a valid country code and mobile number', 'INVALID_PHONE');
    }

    if (channel === 'phone' && !fullPhone) {
      throw new ApiError(400, 'Mobile number with country code is required', 'PHONE_REQUIRED');
    }

    if (channel === 'email' && !cleanEmail) {
      throw new ApiError(400, 'Email address is required for email verification', 'EMAIL_REQUIRED');
    }

    if (!fullPhone && !cleanEmail) {
      throw new ApiError(400, 'Mobile number or email address is required', 'IDENTIFIER_REQUIRED');
    }

    const orClauses = [];
    if (fullPhone) orClauses.push({ fullPhone });
    if (cleanEmail) orClauses.push({ email: cleanEmail });

    const existingUsers = await User.find({ $or: orClauses });
    let user = null;

    if (existingUsers.length > 0) {
      const verifiedConflict = existingUsers.find(
        (u) => u.isPhoneVerified || u.isEmailVerified || u.role !== role
      );
      if (verifiedConflict) {
        throw new ApiError(
          409,
          'An account with this mobile number or email already exists. Please sign in.',
          'ACCOUNT_EXISTS'
        );
      }

      if (existingUsers.length > 1) {
        throw new ApiError(
          409,
          'Mobile number and email belong to separate accounts.',
          'ACCOUNT_CONFLICT'
        );
      }

      user = existingUsers[0];
      user.name = name.trim();
      if (fullPhone) {
        user.countryCode = cc;
        user.phone = num;
        user.fullPhone = fullPhone;
      }
      if (cleanEmail) {
        user.email = cleanEmail;
      }
      await user.save();
    } else {
      user = await User.create({
        name: name.trim(),
        role,
        countryCode: cc || undefined,
        phone: num || undefined,
        fullPhone: fullPhone || undefined,
        email: cleanEmail || undefined,
      });
    }

    const identifier = channel === 'email' ? cleanEmail : fullPhone;
    const otpMeta = await issueOtp({
      identifier,
      channel: channel === 'email' ? 'email' : 'phone',
      purpose: 'register',
    });

    return res.status(201).json({
      success: true,
      message: `Verification OTP sent to your ${channel === 'email' ? 'email' : 'mobile number'}.`,
      data: {
        channel: channel === 'email' ? 'email' : 'phone',
        identifier,
        user: user.toSafeJSON(),
        ...otpMeta,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function sendLoginOtp(req, res, next) {
  try {
    const { channel = 'phone', countryCode, phone, email, portal, purpose = 'login' } = req.body;
    const resolved = resolveIdentifier({ channel, countryCode, phone, email });

    const query =
      resolved.channel === 'email'
        ? { email: resolved.identifier }
        : { fullPhone: resolved.identifier };

    const user = await User.findOne(query);
    if (!user) {
      throw new ApiError(
        404,
        'No account found with those details. Please register first.',
        'USER_NOT_FOUND'
      );
    }

    if (!user.isActive) {
      throw new ApiError(
        403,
        'This account has been deactivated. Please contact support.',
        'ACCOUNT_DISABLED'
      );
    }

    assertPortalAllowsRole(portal, user.role);

    const otpMeta = await issueOtp({
      identifier: resolved.identifier,
      channel: resolved.channel,
      purpose: purpose === 'register' ? 'register' : 'login',
    });

    return res.status(200).json({
      success: true,
      message: `Verification OTP sent to your ${resolved.channel === 'email' ? 'email' : 'mobile number'}.`,
      data: {
        channel: resolved.channel,
        identifier: resolved.identifier,
        ...otpMeta,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyLoginOtp(req, res, next) {
  try {
    const { channel = 'phone', countryCode, phone, email, otp, portal } = req.body;

    if (!isValidSixDigitOtp(String(otp || ''))) {
      throw new ApiError(400, 'Please enter a valid 6-digit OTP', 'INVALID_OTP_FORMAT');
    }

    const resolved = resolveIdentifier({ channel, countryCode, phone, email });
    const query =
      resolved.channel === 'email'
        ? { email: resolved.identifier }
        : { fullPhone: resolved.identifier };

    const user = await User.findOne(query);
    if (!user) {
      throw new ApiError(404, 'Account not found', 'USER_NOT_FOUND');
    }

    if (!user.isActive) {
      throw new ApiError(403, 'Account is deactivated', 'ACCOUNT_DISABLED');
    }

    assertPortalAllowsRole(portal, user.role);

    await verifyOtp({
      identifier: resolved.identifier,
      channel: resolved.channel,
      otp: String(otp),
    });

    if (resolved.channel === 'phone') {
      user.isPhoneVerified = true;
    } else {
      user.isEmailVerified = true;
    }
    user.lastLoginAt = new Date();
    await user.save();

    const { accessToken, refreshToken } = await createSessionTokens({
      user,
      portal,
      req,
    });

    res.cookie('refreshToken', refreshToken, getRefreshCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Authentication successful',
      data: {
        accessToken,
        user: user.toSafeJSON(),
        redirectTo: getRedirectPathForRole(user.role),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function refreshSession(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.refreshToken;
    const portal = req.body?.portal || req.query?.portal;

    const { accessToken, refreshToken, user } = await rotateSessionTokens({
      rawRefreshToken,
      portal,
    });

    assertPortalAllowsRole(portal || (user.role === USER_ROLES.PATIENT ? 'patient' : 'caregiver-admin'), user.role);

    res.cookie('refreshToken', refreshToken, getRefreshCookieOptions());

    return res.status(200).json({
      success: true,
      data: {
        accessToken,
        user: user.toSafeJSON(),
        redirectTo: getRedirectPathForRole(user.role),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.refreshToken;
    await revokeSessionByRefreshToken(rawRefreshToken);

    res.clearCookie('refreshToken', {
      ...getRefreshCookieOptions(),
      maxAge: undefined,
    });

    return res.status(200).json({
      success: true,
      message: 'Signed out successfully',
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
      redirectTo: getRedirectPathForRole(req.user.role),
    },
  });
}

export async function getActiveSessions(req, res, next) {
  try {
    const sessions = await Session.find({
      userId: req.user._id,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    })
      .select('portal userAgent ipAddress lastUsedAt createdAt expiresAt')
      .sort({ lastUsedAt: -1 });

    return res.status(200).json({
      success: true,
      data: {
        currentSessionId: String(req.sessionId),
        sessions,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function revokeSession(req, res, next) {
  try {
    const { sessionId } = req.params;
    const result = await revokeSessionById(sessionId, req.user._id);
    if (result.matchedCount === 0) {
      throw new ApiError(404, 'Session not found', 'SESSION_NOT_FOUND');
    }

    return res.status(200).json({
      success: true,
      message: 'Session revoked',
    });
  } catch (err) {
    return next(err);
  }
}
