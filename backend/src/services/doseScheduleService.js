import { Medicine } from '../models/Medicine.js';
import { DoseLog } from '../models/DoseLog.js';
import { getPlatformSettings } from '../models/PlatformSettings.js';
import { env } from '../config/env.js';
import { deliverNotification, notifyLinkedCaregivers } from './notificationService.js';
import {
  getDateStringInTimezone,
  getDayOfWeekFromDateStr,
  zonedDateTimeToUtc,
} from '../utils/dateTimezone.js';

function isMedicineScheduledOnDate(medicine, dateStr, timezone) {
  if (medicine.isPaused || medicine.frequency === 'as_needed') return false;

  const startStr = getDateStringInTimezone(new Date(medicine.startDate), timezone);
  if (dateStr < startStr) return false;

  if (medicine.endDate) {
    const endStr = getDateStringInTimezone(new Date(medicine.endDate), timezone);
    if (dateStr > endStr) return false;
  }

  if (
    medicine.frequency === 'weekly' &&
    Array.isArray(medicine.daysOfWeek) &&
    medicine.daysOfWeek.length > 0
  ) {
    const dow = getDayOfWeekFromDateStr(dateStr);
    if (!medicine.daysOfWeek.includes(dow)) return false;
  }

  return true;
}

export async function ensureDailyDoseLogs(patient, targetDateStr, now = new Date()) {
  const timezone = patient.timezone || 'Asia/Kolkata';
  const todayStr = getDateStringInTimezone(now, timezone);
  const dateStr = targetDateStr || todayStr;

  const medicines = await Medicine.find({
    patientId: patient._id,
    isPaused: false,
  });

  const activeMedicines = medicines.filter((med) =>
    isMedicineScheduledOnDate(med, dateStr, timezone)
  );

  const bulkOps = [];
  for (const med of activeMedicines) {
    for (const slot of med.schedules || []) {
      const scheduledAt = zonedDateTimeToUtc(dateStr, slot.time, timezone);
      bulkOps.push({
        updateOne: {
          filter: {
            patientId: patient._id,
            medicineId: med._id,
            scheduledDate: dateStr,
            scheduledTime: slot.time,
          },
          update: {
            $setOnInsert: {
              patientId: patient._id,
              medicineId: med._id,
              medicineName: med.name,
              medicineImage: med.imageUrl || '',
              dosage: med.dosage,
              quantityPerDose: med.quantityPerDose,
              unit: med.unit || 'tablet',
              scheduledDate: dateStr,
              scheduledTime: slot.time,
              scheduledAt,
              mealCategory: slot.mealCategory,
              foodTiming: slot.foodTiming,
              status: 'pending',
            },
          },
          upsert: true,
        },
      });
    }
  }

  if (bulkOps.length > 0) {
    await DoseLog.bulkWrite(bulkOps, { ordered: false });
  }

  // Transition overdue pending / snoozed doses to missed when past configurable grace period
  if (dateStr <= todayStr) {
    const settings = await getPlatformSettings();
    const graceMinutes =
      settings.defaultReminderGraceMinutes || env.defaultReminderGraceMinutes || 60;
    const graceMs = graceMinutes * 60 * 1000;
    const overdueCutoff = new Date(now.getTime() - graceMs);

    const overdueDoses = await DoseLog.find({
      patientId: patient._id,
      scheduledDate: dateStr,
      $or: [
        { status: 'pending', scheduledAt: { $lt: overdueCutoff } },
        { status: 'snoozed', snoozedUntil: { $ne: null, $lt: overdueCutoff } },
      ],
    });

    if (overdueDoses.length > 0) {
      await DoseLog.updateMany(
        { _id: { $in: overdueDoses.map((d) => d._id) } },
        { $set: { status: 'missed' } }
      );

      for (const dose of overdueDoses) {
        await deliverNotification({
          recipientId: patient._id,
          recipientRole: 'patient',
          patientId: patient._id,
          type: 'dose_overdue',
          title: `Overdue Dose: ${dose.medicineName}`,
          message: `You missed ${dose.medicineName} (${dose.dosage}) scheduled at ${dose.scheduledTime}.`,
          metadata: { doseLogId: dose._id, medicineId: dose.medicineId },
          dedupeKey: `dose_overdue:${dose._id}:${patient._id}`,
          pushUrl: '/schedule',
        });

        await notifyLinkedCaregivers({
          patient,
          type: 'dose_overdue',
          title: `Overdue Dose: ${patient.name}`,
          message: `${patient.name} missed ${dose.medicineName} (${dose.dosage}) scheduled for ${dose.scheduledTime}.`,
          metadata: { doseLogId: dose._id, medicineId: dose.medicineId },
          dedupePrefix: `dose_overdue:${dose._id}`,
        });
      }
    }
  }

  return DoseLog.find({
    patientId: patient._id,
    scheduledDate: dateStr,
  })
    .populate('medicineId', 'name imageUrl dosage remainingStock lowStockThreshold isPaused')
    .sort({ scheduledTime: 1, createdAt: 1 });
}
