import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Session } from '../models/Session.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signAccessToken(user, sessionId) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      sid: String(sessionId),
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtAccessSecret);
}

export function getRefreshCookieOptions() {
  const maxAgeMs = env.jwtRefreshExpiresDays * 24 * 60 * 60 * 1000;
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: maxAgeMs,
  };
}

export async function createSessionTokens({ user, portal, req }) {
  const rawRefreshToken = crypto.randomBytes(48).toString('hex');
  const refreshTokenHash = hashToken(rawRefreshToken);
  const expiresAt = new Date(Date.now() + env.jwtRefreshExpiresDays * 24 * 60 * 60 * 1000);

  const session = await Session.create({
    userId: user._id,
    refreshTokenHash,
    portal,
    userAgent: req.get('user-agent') || 'Unknown',
    ipAddress: req.ip || '',
    expiresAt,
  });

  const accessToken = signAccessToken(user, session._id);

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    session,
  };
}

export async function rotateSessionTokens({ rawRefreshToken, portal }) {
  if (!rawRefreshToken) {
    throw new ApiError(401, 'Refresh token missing', 'REFRESH_TOKEN_MISSING');
  }

  const refreshTokenHash = hashToken(rawRefreshToken);
  const session = await Session.findOne({ refreshTokenHash }).populate('userId');

  if (!session || session.isRevoked || session.expiresAt <= new Date()) {
    throw new ApiError(401, 'Session expired or revoked. Please sign in again.', 'SESSION_INVALID');
  }

  if (portal && session.portal !== portal) {
    throw new ApiError(403, 'Session is not valid for this portal', 'PORTAL_MISMATCH');
  }

  const user = session.userId;
  if (!user || !user.isActive) {
    throw new ApiError(403, 'Account is disabled or unavailable', 'ACCOUNT_DISABLED');
  }

  const newRawRefreshToken = crypto.randomBytes(48).toString('hex');
  session.refreshTokenHash = hashToken(newRawRefreshToken);
  session.lastUsedAt = new Date();
  session.expiresAt = new Date(Date.now() + env.jwtRefreshExpiresDays * 24 * 60 * 60 * 1000);
  await session.save();

  const accessToken = signAccessToken(user, session._id);

  return {
    accessToken,
    refreshToken: newRawRefreshToken,
    user,
    session,
  };
}

export async function revokeSessionByRefreshToken(rawRefreshToken) {
  if (!rawRefreshToken) return;
  const refreshTokenHash = hashToken(rawRefreshToken);
  await Session.updateOne({ refreshTokenHash }, { $set: { isRevoked: true } });
}

export async function revokeSessionById(sessionId, userId) {
  return Session.updateOne({ _id: sessionId, userId }, { $set: { isRevoked: true } });
}
