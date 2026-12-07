import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { USER_ROLES } from '../utils/validators.js';
import {
  getCaregiverAppointments,
  getCaregiverDashboard,
  getCaregiverEmergencyContacts,
  getCaregiverNotifications,
  getCaregiverReports,
  getCaregiverStockMonitoring,
  getMedicineMonitoring,
  getPatientOverview,
  linkPatientById,
  listLinkedPatients,
  markAllNotificationsRead,
  markNotificationRead,
  unlinkPatient,
} from '../controllers/caregiverController.js';

const router = Router();

router.use(requireAuth, requireRole(USER_ROLES.CAREGIVER));

router.get('/dashboard', getCaregiverDashboard);

// Patient linking & management
router.get('/patients', listLinkedPatients);
router.post('/patients/link', linkPatientById);
router.delete('/patients/:patientId', unlinkPatient);
router.get('/patients/:patientId/overview', getPatientOverview);

// Monitoring, reports, appointments, stock, emergency info
router.get('/monitoring', getMedicineMonitoring);
router.get('/reports', getCaregiverReports);
router.get('/appointments', getCaregiverAppointments);
router.get('/stock', getCaregiverStockMonitoring);
router.get('/emergency-contacts', getCaregiverEmergencyContacts);

// Notifications
router.get('/notifications', getCaregiverNotifications);
router.patch('/notifications/read-all', markAllNotificationsRead);
router.patch('/notifications/:id/read', markNotificationRead);

export default router;
