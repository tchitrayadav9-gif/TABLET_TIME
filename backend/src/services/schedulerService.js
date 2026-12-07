import { User } from '../models/User.js';
import { Medicine } from '../models/Medicine.js';
import { Appointment } from '../models/Appointment.js';
import { Notification } from '../models/Notification.js';
import { getPlatformSettings } from '../models/PlatformSettings.js';
import { env } from '../config/env.js';
import { USER_ROLES } from '../utils/validators.js';
import { getDateStringInTimezone, shiftDateStr } from '../utils/dateTimezone.js';
import { ensureDailyDoseLogs } from './doseScheduleService.js';
import { deliverNotification, notifyLinkedCaregivers } from './notificationService.js';

let schedulerTimer = null;
let cycleInProgress = false;

export async function processPatientReminders(patient, now = new Date()) {
  const settings = await getPlatformSettings();
  if (!settings.globalNotificationsEnabled) return;

  const graceMinutes =
    settings.defaultReminderGraceMinutes || env.defaultReminderGraceMinutes || 60;
  const graceMs = graceMinutes * 60 * 1000;

  const tz = patient.timezone || 'Asia/Kolkata';
  const todayStr = getDateStringInTimezone(now, tz);
  const tomorrowStr = shiftDateStr(todayStr, 1);

  // 1. Ensure today's scheduled doses & detect overdue doses (ignores paused medicines)
  const todayLogs = await ensureDailyDoseLogs(patient, todayStr, now);

  // 2. Medicine due reminders for non-paused active doses
  const activeMedicines = await Medicine.find({
    patientId: patient._id,
    isPaused: false,
  });
  const activeMedIds = new Set(activeMedicines.map((m) => String(m._id)));

  for (const dose of todayLogs) {
    const medIdStr = String(dose.medicineId?._id || dose.medicineId);
    if (!activeMedIds.has(medIdStr)) continue;
    if (dose.status !== 'pending' && dose.status !== 'snoozed') continue;

    const effectiveTrigger =
      dose.status === 'snoozed' && dose.snoozedUntil
        ? new Date(dose.snoozedUntil)
        : new Date(dose.scheduledAt);

    if (effectiveTrigger <= now && now.getTime() - effectiveTrigger.getTime() < graceMs) {
      const snoozeSuffix =
        dose.status === 'snoozed' && dose.snoozedUntil
          ? `snooze_${dose.snoozedUntil.getTime()}`
          : 'scheduled';

      await deliverNotification({
        recipientId: patient._id,
        recipientRole: 'patient',
        patientId: patient._id,
        type: 'dose_reminder',
        title: `Time for ${dose.medicineName}`,
        message: `Take ${dose.quantityPerDose} ${dose.unit} (${dose.dosage}) — ${dose.scheduledTime}.`,
        metadata: { doseLogId: dose._id, medicineId: medIdStr },
        dedupeKey: `dose_reminder:${dose._id}:${snoozeSuffix}`,
        pushUrl: '/schedule',
      });
    }
  }

  // 3. Low-stock alerts for patient & caregivers
  for (const med of activeMedicines) {
    if (med.remainingStock <= med.lowStockThreshold) {
      const stockKey = `low_stock:${med._id}:${med.remainingStock}:${todayStr}`;
      await deliverNotification({
        recipientId: patient._id,
        recipientRole: 'patient',
        patientId: patient._id,
        type: 'low_stock',
        title: `Low Stock: ${med.name}`,
        message: `Only ${med.remainingStock} ${med.unit}(s) of ${med.name} left. Please refill soon.`,
        metadata: { medicineId: med._id, remainingStock: med.remainingStock },
        dedupeKey: `${stockKey}:${patient._id}`,
        pushUrl: '/stock',
      });

      await notifyLinkedCaregivers({
        patient,
        type: 'low_stock',
        title: `Low Stock Alert: ${med.name}`,
        message: `${patient.name} has ${med.remainingStock} ${med.unit}(s) of ${med.name} left.`,
        metadata: { medicineId: med._id, remainingStock: med.remainingStock },
        dedupePrefix: stockKey,
      });
    }
  }

  // 4. Appointment reminders: exactly 1 day before + optional appointment-day reminder
  const upcomingAppointments = await Appointment.find({
    patientId: patient._id,
    status: 'upcoming',
    date: { $in: [todayStr, tomorrowStr] },
  });

  const prefs = patient.notificationPreferences || {};

  for (const appt of upcomingAppointments) {
    if (appt.date === tomorrowStr && prefs.appointmentDayBefore !== false) {
      await deliverNotification({
        recipientId: patient._id,
        recipientRole: 'patient',
        patientId: patient._id,
        type: 'appointment_day_before',
        title: `Appointment Tomorrow: ${appt.doctorName}`,
        message: `You have an appointment at ${appt.hospital} tomorrow (${appt.date}) at ${appt.time}.`,
        metadata: { appointmentId: appt._id },
        dedupeKey: `appt_day_before:${appt._id}:${patient._id}`,
        pushUrl: '/appointments',
      });

      await notifyLinkedCaregivers({
        patient,
        type: 'appointment_day_before',
        title: `Tomorrow's Appointment: ${patient.name}`,
        message: `${patient.name} has an appointment tomorrow with ${appt.doctorName} at ${appt.hospital} (${appt.time}).`,
        metadata: { appointmentId: appt._id },
        dedupePrefix: `appt_day_before:${appt._id}`,
      });
    }

    if (appt.date === todayStr && appt.appointmentAt > now && prefs.appointmentSameDay !== false) {
      await deliverNotification({
        recipientId: patient._id,
        recipientRole: 'patient',
        patientId: patient._id,
        type: 'appointment_same_day',
        title: `Appointment Today: ${appt.doctorName}`,
        message: `Reminder: Your visit at ${appt.hospital} is today at ${appt.time}.`,
        metadata: { appointmentId: appt._id },
        dedupeKey: `appt_same_day:${appt._id}:${patient._id}`,
        pushUrl: '/appointments',
      });

      await notifyLinkedCaregivers({
        patient,
        type: 'appointment_same_day',
        title: `Today's Appointment: ${patient.name}`,
        message: `${patient.name} has an appointment today with ${appt.doctorName} at ${appt.hospital} at ${appt.time}.`,
        metadata: { appointmentId: appt._id },
        dedupePrefix: `appt_same_day:${appt._id}`,
      });
    }
  }
}

export async function cancelOutdatedRemindersForMedicine(medicineId) {
  await Notification.deleteMany({
    'metadata.medicineId': medicineId,
    type: 'dose_reminder',
    isRead: false,
  });
}

export async function runSchedulerCycle(now = new Date()) {
  if (cycleInProgress) return;
  cycleInProgress = true;
  try {
    const patients = await User.find({
      role: USER_ROLES.PATIENT,
      isActive: true,
    });

    for (const patient of patients) {
      try {
        await processPatientReminders(patient, now);
      } catch (err) {
        console.error(`Scheduler error for patient ${patient._id}:`, err.message);
      }
    }
  } finally {
    cycleInProgress = false;
  }
}

export function startScheduler() {
  if (schedulerTimer) return;
  const intervalMs = Math.max(10000, env.schedulerIntervalMs || 30000);

  // Run immediately after startup to recover any missed checks across server restarts
  runSchedulerCycle().catch((err) => console.error('Initial scheduler cycle error:', err.message));

  schedulerTimer = setInterval(() => {
    runSchedulerCycle().catch((err) => console.error('Scheduled cycle error:', err.message));
  }, intervalMs);
}

export function stopScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
