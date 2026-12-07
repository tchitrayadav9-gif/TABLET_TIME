import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { USER_ROLES } from '../utils/validators.js';
import {
  getAdminDashboard,
  getAdminSettings,
  getAuditLogs,
  getPlatformMonitoring,
  getUserProfile,
  listUsers,
  updateAdminSettings,
  updateProblemStatus,
  updateUserStatus,
} from '../controllers/adminController.js';

const router = Router();

router.use(requireAuth, requireRole(USER_ROLES.ADMIN));

router.get('/dashboard', getAdminDashboard);
router.get('/users', listUsers);
router.get('/users/:id', getUserProfile);
router.patch('/users/:id/status', updateUserStatus);
router.get('/monitoring', getPlatformMonitoring);
router.patch('/problems/:id', updateProblemStatus);
router.get('/settings', getAdminSettings);
router.put('/settings', updateAdminSettings);
router.get('/audit-logs', getAuditLogs);

export default router;
