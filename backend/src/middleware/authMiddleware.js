import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { verifyAccessToken } from '../services/tokenService.js';
import { ApiError } from '../utils/ApiError.js';

export async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication token required', 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token required', 'UNAUTHORIZED');
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      throw new ApiError(401, 'Invalid or expired access token', 'TOKEN_EXPIRED');
    }

    const session = await Session.findById(decoded.sid);
    if (!session || session.isRevoked || session.expiresAt <= new Date()) {
      throw new ApiError(401, 'Session has ended. Please log in again.', 'SESSION_REVOKED');
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      throw new ApiError(401, 'User account not found', 'USER_NOT_FOUND');
    }

    if (!user.isActive) {
      throw new ApiError(403, 'Your account is deactivated', 'ACCOUNT_DISABLED');
    }

    req.user = user;
    req.sessionId = session._id;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required', 'UNAUTHORIZED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          'You do not have permission to access this resource',
          'FORBIDDEN_ROLE'
        )
      );
    }

    return next();
  };
}
