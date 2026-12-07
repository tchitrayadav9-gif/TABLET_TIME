import { Router } from 'express';
import {
  getActiveSessions,
  getCurrentUser,
  logout,
  refreshSession,
  register,
  revokeSession,
  sendLoginOtp,
  verifyLoginOtp,
} from '../controllers/authController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import {
  authGeneralLimiter,
  otpRequestLimiter,
  otpVerifyLimiter,
} from '../middleware/rateLimiter.js';
import { USER_ROLES } from '../utils/validators.js';

const router = Router();

router.post('/register', otpRequestLimiter, register);
router.post('/send-otp', otpRequestLimiter, sendLoginOtp);
router.post('/verify-otp', otpVerifyLimiter, verifyLoginOtp);
router.post('/refresh', authGeneralLimiter, refreshSession);
router.post('/logout', authGeneralLimiter, logout);

router.get('/me', requireAuth, getCurrentUser);
router.get('/sessions', requireAuth, getActiveSessions);
router.delete('/sessions/:sessionId', requireAuth, revokeSession);

// Role-based access verification endpoints
router.get('/portal-check/patient', requireAuth, requireRole(USER_ROLES.PATIENT), (req, res) => {
  res.json({ success: true, role: req.user.role, message: 'Patient access verified' });
});

router.get('/portal-check/caregiver', requireAuth, requireRole(USER_ROLES.CAREGIVER), (req, res) => {
  res.json({ success: true, role: req.user.role, message: 'Caregiver access verified' });
});

router.get('/portal-check/admin', requireAuth, requireRole(USER_ROLES.ADMIN), (req, res) => {
  res.json({ success: true, role: req.user.role, message: 'Admin access verified' });
});

export default router;
