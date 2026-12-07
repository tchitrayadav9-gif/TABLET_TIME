import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { USER_ROLES } from '../utils/validators.js';
import { ApiError } from '../utils/ApiError.js';
import {
  createAppointment,
  createMedicine,
  deleteAppointment,
  deleteMedicine,
  getDailySchedule,
  getMedicineById,
  getMedicineHistory,
  getPatientDashboard,
  handleDoseAction,
  listAppointments,
  listMedicines,
  togglePauseMedicine,
  updateAppointment,
  updateMedicine,
  updateMedicineStock,
  uploadMedicineImage,
} from '../controllers/patientMedicineController.js';
import {
  createEmergencyContact,
  deleteEmergencyContact,
  getCaregiverLinks,
  getPatientNotifications,
  getPatientProfile,
  listEmergencyContacts,
  markAllPatientNotificationsRead,
  markPatientNotificationRead,
  regenerateLinkingId,
  revokeCaregiverAccess,
  updateBackupPassword,
  updateEmergencyContact,
  updatePatientProfile,
} from '../controllers/patientAccountController.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new ApiError(400, 'Only image files are allowed', 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
});

const router = Router();

router.use(requireAuth, requireRole(USER_ROLES.PATIENT));

// Dashboard
router.get('/dashboard', getPatientDashboard);

// Image upload (Cloudinary)
router.post('/upload-image', upload.single('image'), uploadMedicineImage);

// Medicines
router.get('/medicines', listMedicines);
router.post('/medicines', createMedicine);
router.get('/medicines/:id', getMedicineById);
router.put('/medicines/:id', updateMedicine);
router.patch('/medicines/:id/toggle-pause', togglePauseMedicine);
router.patch('/medicines/:id/stock', updateMedicineStock);
router.delete('/medicines/:id', deleteMedicine);

// Daily Schedule & Dose Actions
router.get('/schedule', getDailySchedule);
router.patch('/doses/:doseId/action', handleDoseAction);

// History
router.get('/history', getMedicineHistory);

// Appointments
router.get('/appointments', listAppointments);
router.post('/appointments', createAppointment);
router.put('/appointments/:id', updateAppointment);
router.delete('/appointments/:id', deleteAppointment);

// Emergency Contacts
router.get('/emergency-contacts', listEmergencyContacts);
router.post('/emergency-contacts', createEmergencyContact);
router.put('/emergency-contacts/:id', updateEmergencyContact);
router.delete('/emergency-contacts/:id', deleteEmergencyContact);

// Profile, Preferences & Security
router.get('/profile', getPatientProfile);
router.put('/profile', updatePatientProfile);
router.put('/profile/password', updateBackupPassword);

// Caregiver Linking
router.get('/caregivers', getCaregiverLinks);
router.post('/caregivers/regenerate-id', regenerateLinkingId);
router.delete('/caregivers/:linkId', revokeCaregiverAccess);

// Notifications
router.get('/notifications', getPatientNotifications);
router.patch('/notifications/read-all', markAllPatientNotificationsRead);
router.patch('/notifications/:id/read', markPatientNotificationRead);

export default router;
