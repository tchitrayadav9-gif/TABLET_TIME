import { Medicine } from '../models/Medicine.js';
import { DoseLog } from '../models/DoseLog.js';
import { Appointment } from '../models/Appointment.js';
import { ApiError } from '../utils/ApiError.js';
import { ensureDailyDoseLogs } from '../services/doseScheduleService.js';
import { deleteCloudinaryImage, uploadImageBuffer } from '../services/cloudinaryService.js';
import { deliverNotification, notifyLinkedCaregivers } from '../services/notificationService.js';
import { emitDoseUpdateToLinkedCaregivers } from '../services/socketService.js';
import { cancelOutdatedRemindersForMedicine } from '../services/schedulerService.js';
import { Notification } from '../models/Notification.js';
import {
  getDateStringInTimezone,
  shiftDateStr,
  zonedDateTimeToUtc,
} from '../utils/dateTimezone.js';

function normalizeSchedules(body) {
  if (Array.isArray(body.schedules) && body.schedules.length > 0) {
    return body.schedules.map((s) => ({
      mealCategory: s.mealCategory || 'breakfast',
      foodTiming: s.foodTiming || 'after_food',
      time: s.time,
      label: (s.label || '').trim(),
    }));
  }

  const time = body.exactTime || body.time;
  if (time) {
    return [
      {
        mealCategory: body.mealCategory || 'breakfast',
        foodTiming: body.foodTiming || 'after_food',
        time,
        label: (body.timingLabel || '').trim(),
      },
    ];
  }

  return [];
}

export async function uploadMedicineImage(req, res, next) {
  try {
    if (!req.file) {
      throw new ApiError(400, 'Please select an image file to upload', 'FILE_REQUIRED');
    }

    const result = await uploadImageBuffer(req.file.buffer, 'tablet-time/medicines');
    return res.status(200).json({
      success: true,
      message: 'Image uploaded successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPatientDashboard(req, res, next) {
  try {
    const patient = req.user;
    const timezone = patient.timezone || 'Asia/Kolkata';
    const todayStr = getDateStringInTimezone(new Date(), timezone);

    const [todayLogs, allMedicines, upcomingAppointments] = await Promise.all([
      ensureDailyDoseLogs(patient, todayStr),
      Medicine.find({ patientId: patient._id }).sort({ createdAt: -1 }),
      Appointment.find({
        patientId: patient._id,
        status: 'upcoming',
        date: { $gte: todayStr },
      })
        .sort({ appointmentAt: 1 })
        .limit(5),
    ]);

    const todayStats = {
      totalScheduled: todayLogs.length,
      taken: todayLogs.filter((d) => d.status === 'taken').length,
      pending: todayLogs.filter((d) => d.status === 'pending' || d.status === 'snoozed').length,
      snoozed: todayLogs.filter((d) => d.status === 'snoozed').length,
      skipped: todayLogs.filter((d) => d.status === 'skipped').length,
      missed: todayLogs.filter((d) => d.status === 'missed').length,
    };

    const now = new Date();
    const pendingDoses = todayLogs.filter(
      (d) => d.status === 'pending' || d.status === 'snoozed'
    );
    const nextReminder =
      pendingDoses.find((d) => {
        const effectiveTime = d.status === 'snoozed' && d.snoozedUntil ? d.snoozedUntil : d.scheduledAt;
        return new Date(effectiveTime) >= now;
      }) ||
      pendingDoses[0] ||
      null;

    const lowStockAlerts = allMedicines.filter(
      (m) => m.remainingStock <= m.lowStockThreshold
    );

    return res.status(200).json({
      success: true,
      data: {
        todayDate: todayStr,
        timezone,
        totalMedicines: allMedicines.length,
        activeMedicines: allMedicines.filter((m) => !m.isPaused).length,
        pausedMedicines: allMedicines.filter((m) => m.isPaused).length,
        todayStats,
        nextReminder,
        upcomingAppointments,
        lowStockAlerts,
        todaySchedule: todayLogs,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listMedicines(req, res, next) {
  try {
    const { filter, search } = req.query;
    const query = { patientId: req.user._id };

    if (filter === 'active') query.isPaused = false;
    if (filter === 'paused') query.isPaused = true;

    if (search && typeof search === 'string' && search.trim()) {
      query.name = { $regex: search.trim(), $options: 'i' };
    }

    let medicines = await Medicine.find(query).sort({ createdAt: -1 });
    if (filter === 'low-stock') {
      medicines = medicines.filter((m) => m.remainingStock <= m.lowStockThreshold);
    }

    return res.status(200).json({
      success: true,
      data: { medicines },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMedicineById(req, res, next) {
  try {
    const medicine = await Medicine.findOne({
      _id: req.params.id,
      patientId: req.user._id,
    });
    if (!medicine) {
      throw new ApiError(404, 'Medicine not found', 'MEDICINE_NOT_FOUND');
    }

    return res.status(200).json({
      success: true,
      data: { medicine },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createMedicine(req, res, next) {
  try {
    const schedules = normalizeSchedules(req.body);
    if (schedules.length === 0) {
      throw new ApiError(400, 'At least one reminder timing (HH:mm) is required', 'SCHEDULE_REQUIRED');
    }

    const totalStock = Number(req.body.totalStock ?? 0);
    const remainingStock =
      req.body.remainingStock !== undefined && req.body.remainingStock !== ''
        ? Number(req.body.remainingStock)
        : totalStock;

    if (remainingStock > totalStock) {
      throw new ApiError(
        400,
        'Remaining stock cannot exceed total stock',
        'INVALID_STOCK'
      );
    }

    const medicine = await Medicine.create({
      patientId: req.user._id,
      name: req.body.name,
      imageUrl: req.body.imageUrl || '',
      imagePublicId: req.body.imagePublicId || '',
      dosage: req.body.dosage,
      quantityPerDose: Number(req.body.quantityPerDose || 1),
      unit: req.body.unit || 'tablet',
      description: req.body.description || '',
      startDate: req.body.startDate,
      endDate: req.body.endDate || null,
      frequency: req.body.frequency || 'once_daily',
      daysOfWeek: Array.isArray(req.body.daysOfWeek) ? req.body.daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
      schedules,
      totalStock,
      remainingStock,
      lowStockThreshold: Number(req.body.lowStockThreshold ?? 5),
    });

    const todayStr = getDateStringInTimezone(new Date(), req.user.timezone || 'Asia/Kolkata');
    await ensureDailyDoseLogs(req.user, todayStr);

    return res.status(201).json({
      success: true,
      message: 'Medicine added successfully',
      data: { medicine },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMedicine(req, res, next) {
  try {
    const medicine = await Medicine.findOne({
      _id: req.params.id,
      patientId: req.user._id,
    });
    if (!medicine) {
      throw new ApiError(404, 'Medicine not found', 'MEDICINE_NOT_FOUND');
    }

    const schedules = normalizeSchedules(req.body);
    if (schedules.length === 0) {
      throw new ApiError(400, 'At least one reminder timing (HH:mm) is required', 'SCHEDULE_REQUIRED');
    }

    const nextTotalStock =
      req.body.totalStock !== undefined ? Number(req.body.totalStock) : medicine.totalStock;
    const nextRemainingStock =
      req.body.remainingStock !== undefined
        ? Number(req.body.remainingStock)
        : medicine.remainingStock;

    if (nextRemainingStock > nextTotalStock) {
      throw new ApiError(400, 'Remaining stock cannot exceed total stock', 'INVALID_STOCK');
    }

    const oldPublicId = medicine.imagePublicId;
    const newPublicId = req.body.imagePublicId ?? medicine.imagePublicId;
    if (oldPublicId && newPublicId !== oldPublicId) {
      await deleteCloudinaryImage(oldPublicId);
    }

    medicine.name = req.body.name ?? medicine.name;
    medicine.imageUrl = req.body.imageUrl ?? medicine.imageUrl;
    medicine.imagePublicId = newPublicId;
    medicine.dosage = req.body.dosage ?? medicine.dosage;
    medicine.quantityPerDose = Number(req.body.quantityPerDose ?? medicine.quantityPerDose);
    medicine.unit = req.body.unit ?? medicine.unit;
    medicine.description = req.body.description ?? medicine.description;
    medicine.startDate = req.body.startDate ?? medicine.startDate;
    medicine.endDate = req.body.endDate === '' ? null : (req.body.endDate ?? medicine.endDate);
    medicine.frequency = req.body.frequency ?? medicine.frequency;
    if (Array.isArray(req.body.daysOfWeek)) {
      medicine.daysOfWeek = req.body.daysOfWeek;
    }
    medicine.schedules = schedules;
    medicine.totalStock = nextTotalStock;
    medicine.remainingStock = nextRemainingStock;
    if (req.body.lowStockThreshold !== undefined) {
      medicine.lowStockThreshold = Number(req.body.lowStockThreshold);
    }

    await medicine.save();

    await cancelOutdatedRemindersForMedicine(medicine._id);

    const timezone = req.user.timezone || 'Asia/Kolkata';
    const todayStr = getDateStringInTimezone(new Date(), timezone);
    await DoseLog.deleteMany({
      patientId: req.user._id,
      medicineId: medicine._id,
      scheduledDate: { $gte: todayStr },
      status: { $in: ['pending', 'snoozed'] },
    });
    await ensureDailyDoseLogs(req.user, todayStr);

    return res.status(200).json({
      success: true,
      message: 'Medicine updated successfully',
      data: { medicine },
    });
  } catch (err) {
    return next(err);
  }
}

export async function togglePauseMedicine(req, res, next) {
  try {
    const medicine = await Medicine.findOne({
      _id: req.params.id,
      patientId: req.user._id,
    });
    if (!medicine) {
      throw new ApiError(404, 'Medicine not found', 'MEDICINE_NOT_FOUND');
    }

    medicine.isPaused = !medicine.isPaused;
    medicine.pausedAt = medicine.isPaused ? new Date() : null;
    await medicine.save();

    const todayStr = getDateStringInTimezone(new Date(), req.user.timezone || 'Asia/Kolkata');
    if (medicine.isPaused) {
      await cancelOutdatedRemindersForMedicine(medicine._id);
      await DoseLog.deleteMany({
        patientId: req.user._id,
        medicineId: medicine._id,
        scheduledDate: { $gte: todayStr },
        status: { $in: ['pending', 'snoozed'] },
      });
    } else {
      await ensureDailyDoseLogs(req.user, todayStr);
    }

    return res.status(200).json({
      success: true,
      message: medicine.isPaused ? 'Medicine schedule paused' : 'Medicine schedule resumed',
      data: { medicine },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMedicineStock(req, res, next) {
  try {
    const medicine = await Medicine.findOne({
      _id: req.params.id,
      patientId: req.user._id,
    });
    if (!medicine) {
      throw new ApiError(404, 'Medicine not found', 'MEDICINE_NOT_FOUND');
    }

    const remainingStock = Number(req.body.remainingStock);
    if (Number.isNaN(remainingStock) || remainingStock < 0) {
      throw new ApiError(400, 'Remaining stock must be 0 or greater', 'INVALID_STOCK');
    }

    const totalStock =
      req.body.totalStock !== undefined
        ? Number(req.body.totalStock)
        : Math.max(medicine.totalStock, remainingStock);

    if (remainingStock > totalStock) {
      throw new ApiError(400, 'Remaining stock cannot exceed total stock', 'INVALID_STOCK');
    }

    medicine.remainingStock = remainingStock;
    medicine.totalStock = totalStock;
    if (req.body.lowStockThreshold !== undefined) {
      medicine.lowStockThreshold = Number(req.body.lowStockThreshold);
    }
    await medicine.save();

    return res.status(200).json({
      success: true,
      message: 'Stock updated successfully',
      data: { medicine },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMedicine(req, res, next) {
  try {
    const medicine = await Medicine.findOneAndDelete({
      _id: req.params.id,
      patientId: req.user._id,
    });
    if (!medicine) {
      throw new ApiError(404, 'Medicine not found', 'MEDICINE_NOT_FOUND');
    }

    if (medicine.imagePublicId) {
      await deleteCloudinaryImage(medicine.imagePublicId);
    }

    await cancelOutdatedRemindersForMedicine(medicine._id);

    const todayStr = getDateStringInTimezone(new Date(), req.user.timezone || 'Asia/Kolkata');
    await DoseLog.deleteMany({
      patientId: req.user._id,
      medicineId: medicine._id,
      scheduledDate: { $gte: todayStr },
      status: { $in: ['pending', 'snoozed'] },
    });

    return res.status(200).json({
      success: true,
      message: 'Medicine deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDailySchedule(req, res, next) {
  try {
    const timezone = req.user.timezone || 'Asia/Kolkata';
    const dateStr = req.query.date || getDateStringInTimezone(new Date(), timezone);
    const doses = await ensureDailyDoseLogs(req.user, dateStr);

    return res.status(200).json({
      success: true,
      data: {
        date: dateStr,
        timezone,
        doses,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function handleDoseAction(req, res, next) {
  try {
    const { action, snoozeMinutes = 15, notes } = req.body;
    if (!['taken', 'skip', 'snooze'].includes(action)) {
      throw new ApiError(400, 'Action must be taken, skip, or snooze', 'INVALID_DOSE_ACTION');
    }

    const dose = await DoseLog.findOne({
      _id: req.params.doseId,
      patientId: req.user._id,
    });
    if (!dose) {
      throw new ApiError(404, 'Scheduled dose not found', 'DOSE_NOT_FOUND');
    }

    if (dose.status === 'taken' && action === 'taken') {
      return res.status(200).json({
        success: true,
        message: 'Dose already marked as taken',
        data: { dose },
      });
    }

    let updatedMedicine = null;

    if (action === 'taken') {
      dose.status = 'taken';
      dose.confirmedAt = new Date();
      dose.snoozedUntil = null;
      if (notes !== undefined) dose.notes = String(notes);

      if (!dose.stockDeducted) {
        const med = await Medicine.findOne({
          _id: dose.medicineId,
          patientId: req.user._id,
        });
        if (med) {
          med.remainingStock = Math.max(
            0,
            Number((med.remainingStock - dose.quantityPerDose).toFixed(2))
          );
          await med.save();
          updatedMedicine = med;
          dose.stockDeducted = true;
        }
      }
      await dose.save();
      await notifyLinkedCaregivers({
        patient: req.user,
        type: 'dose_taken',
        title: `Dose Taken: ${req.user.name}`,
        message: `${req.user.name} took ${dose.medicineName} (${dose.dosage}) scheduled at ${dose.scheduledTime}.`,
        metadata: { doseLogId: dose._id, medicineId: dose.medicineId },
      });

      if (updatedMedicine && updatedMedicine.remainingStock <= updatedMedicine.lowStockThreshold) {
        await deliverNotification({
          recipientId: req.user._id,
          recipientRole: 'patient',
          patientId: req.user._id,
          type: 'low_stock',
          title: `Low Stock: ${updatedMedicine.name}`,
          message: `Only ${updatedMedicine.remainingStock} ${updatedMedicine.unit}(s) of ${updatedMedicine.name} remaining.`,
          metadata: { medicineId: updatedMedicine._id, remainingStock: updatedMedicine.remainingStock },
          pushUrl: '/stock',
        });

        await notifyLinkedCaregivers({
          patient: req.user,
          type: 'low_stock',
          title: `Low Stock Alert: ${updatedMedicine.name}`,
          message: `${req.user.name} has only ${updatedMedicine.remainingStock} ${updatedMedicine.unit}(s) of ${updatedMedicine.name} remaining.`,
          metadata: { medicineId: updatedMedicine._id, remainingStock: updatedMedicine.remainingStock },
        });
      }
    } else if (action === 'skip') {
      if (dose.status === 'taken') {
        throw new ApiError(400, 'Cannot skip a dose that has already been taken', 'INVALID_TRANSITION');
      }
      dose.status = 'skipped';
      dose.confirmedAt = new Date();
      dose.snoozedUntil = null;
      if (notes !== undefined) dose.notes = String(notes);
      await dose.save();

      await notifyLinkedCaregivers({
        patient: req.user,
        type: 'dose_skipped',
        title: `Dose Skipped: ${req.user.name}`,
        message: `${req.user.name} skipped ${dose.medicineName} (${dose.dosage}) scheduled at ${dose.scheduledTime}.`,
        metadata: { doseLogId: dose._id, medicineId: dose.medicineId },
      });
    } else if (action === 'snooze') {
      if (dose.status === 'taken' || dose.status === 'skipped') {
        throw new ApiError(400, `Cannot snooze a dose that is already ${dose.status}`, 'INVALID_TRANSITION');
      }
      const mins = Math.min(120, Math.max(5, Number(snoozeMinutes) || 15));
      dose.status = 'snoozed';
      dose.snoozedUntil = new Date(Date.now() + mins * 60 * 1000);
      await dose.save();
    }

    await dose.populate('medicineId', 'name imageUrl dosage remainingStock lowStockThreshold isPaused');

    await emitDoseUpdateToLinkedCaregivers(req.user._id, {
      dose,
      patientId: req.user._id,
      patientName: req.user.name,
      action,
    });

    return res.status(200).json({
      success: true,
      message:
        action === 'taken'
          ? 'Dose marked as taken'
          : action === 'skip'
            ? 'Dose skipped'
            : 'Dose snoozed',
      data: {
        dose,
        updatedMedicine,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMedicineHistory(req, res, next) {
  try {
    const timezone = req.user.timezone || 'Asia/Kolkata';
    const todayStr = getDateStringInTimezone(new Date(), timezone);
    const period = ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'weekly';
    const anchorDate = req.query.date || todayStr;
    const statusFilter = req.query.status || 'all';

    let startDateStr = anchorDate;
    if (period === 'weekly') startDateStr = shiftDateStr(anchorDate, -6);
    if (period === 'monthly') startDateStr = shiftDateStr(anchorDate, -29);

    if (startDateStr <= todayStr && anchorDate >= todayStr) {
      await ensureDailyDoseLogs(req.user, todayStr);
    }

    const query = {
      patientId: req.user._id,
      scheduledDate: { $gte: startDateStr, $lte: anchorDate },
    };
    if (statusFilter !== 'all') {
      query.status = statusFilter;
    }

    const logs = await DoseLog.find(query).sort({ scheduledDate: -1, scheduledTime: -1 });

    const summary = {
      total: logs.length,
      taken: logs.filter((l) => l.status === 'taken').length,
      skipped: logs.filter((l) => l.status === 'skipped').length,
      missed: logs.filter((l) => l.status === 'missed').length,
      pending: logs.filter((l) => l.status === 'pending' || l.status === 'snoozed').length,
    };

    return res.status(200).json({
      success: true,
      data: {
        period,
        startDate: startDateStr,
        endDate: anchorDate,
        summary,
        logs,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.user._id }).sort({
      appointmentAt: 1,
    });
    return res.status(200).json({
      success: true,
      data: { appointments },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createAppointment(req, res, next) {
  try {
    const { doctorName, specialty, hospital, date, time, location, notes } = req.body;
    if (!doctorName || !hospital || !date || !time) {
      throw new ApiError(
        400,
        'Doctor name, hospital, date, and time are required',
        'APPOINTMENT_FIELDS_REQUIRED'
      );
    }

    const timezone = req.user.timezone || 'Asia/Kolkata';
    const appointmentAt = zonedDateTimeToUtc(date, time, timezone);

    const appointment = await Appointment.create({
      patientId: req.user._id,
      doctorName,
      specialty: specialty || '',
      hospital,
      date,
      time,
      appointmentAt,
      location: location || '',
      notes: notes || '',
      status: 'upcoming',
    });

    return res.status(201).json({
      success: true,
      message: 'Appointment scheduled',
      data: { appointment },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findOne({
      _id: req.params.id,
      patientId: req.user._id,
    });
    if (!appointment) {
      throw new ApiError(404, 'Appointment not found', 'APPOINTMENT_NOT_FOUND');
    }

    const nextDate = req.body.date ?? appointment.date;
    const nextTime = req.body.time ?? appointment.time;
    const timezone = req.user.timezone || 'Asia/Kolkata';

    appointment.doctorName = req.body.doctorName ?? appointment.doctorName;
    appointment.specialty = req.body.specialty ?? appointment.specialty;
    appointment.hospital = req.body.hospital ?? appointment.hospital;
    appointment.date = nextDate;
    appointment.time = nextTime;
    appointment.appointmentAt = zonedDateTimeToUtc(nextDate, nextTime, timezone);
    appointment.location = req.body.location ?? appointment.location;
    appointment.notes = req.body.notes ?? appointment.notes;
    if (req.body.status && ['upcoming', 'completed', 'cancelled'].includes(req.body.status)) {
      appointment.status = req.body.status;
    }

    await appointment.save();

    return res.status(200).json({
      success: true,
      message: 'Appointment updated',
      data: { appointment },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAppointment(req, res, next) {
  try {
    const deleted = await Appointment.findOneAndDelete({
      _id: req.params.id,
      patientId: req.user._id,
    });
    if (!deleted) {
      throw new ApiError(404, 'Appointment not found', 'APPOINTMENT_NOT_FOUND');
    }
    return res.status(200).json({
      success: true,
      message: 'Appointment deleted',
    });
  } catch (err) {
    return next(err);
  }
}
