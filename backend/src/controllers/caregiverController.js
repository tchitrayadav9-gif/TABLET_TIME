import { User } from '../models/User.js';
import { CaregiverLink } from '../models/CaregiverLink.js';
import { Medicine } from '../models/Medicine.js';
import { DoseLog } from '../models/DoseLog.js';
import { Appointment } from '../models/Appointment.js';
import { EmergencyContact } from '../models/EmergencyContact.js';
import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { USER_ROLES } from '../utils/validators.js';
import { ensureDailyDoseLogs } from '../services/doseScheduleService.js';
import { syncApproachingAppointmentsForPatient } from '../services/caregiverNotificationService.js';
import { getDateStringInTimezone, shiftDateStr } from '../utils/dateTimezone.js';

const PERMITTED_PATIENT_FIELDS =
  'name profileImage fullPhone email timezone dateOfBirth gender bloodGroup patientLinkingId';

async function getActiveLinkedPatients(caregiverId) {
  const links = await CaregiverLink.find({
    caregiverId,
    status: 'active',
  })
    .populate('patientId', PERMITTED_PATIENT_FIELDS)
    .sort({ linkedAt: -1 });

  return links.filter((l) => l.patientId);
}

async function assertCaregiverLinkedToPatient(caregiverId, patientId) {
  const link = await CaregiverLink.findOne({
    caregiverId,
    patientId,
    status: 'active',
  }).populate('patientId', PERMITTED_PATIENT_FIELDS);

  if (!link || !link.patientId) {
    throw new ApiError(
      403,
      'Access denied: you are not linked to this patient.',
      'PATIENT_NOT_LINKED'
    );
  }

  return link;
}

function summarizePatientDay(patient, logs, nextAppointment, medicines) {
  const totalScheduled = logs.length;
  const taken = logs.filter((d) => d.status === 'taken').length;
  const pending = logs.filter((d) => d.status === 'pending' || d.status === 'snoozed').length;
  const missed = logs.filter((d) => d.status === 'missed').length;
  const skipped = logs.filter((d) => d.status === 'skipped').length;
  const progressPercent = totalScheduled > 0 ? Math.round((taken / totalScheduled) * 100) : 0;
  const lowStockCount = medicines.filter((m) => m.remainingStock <= m.lowStockThreshold).length;

  return {
    id: patient._id,
    name: patient.name,
    profileImage: patient.profileImage || '',
    timezone: patient.timezone || 'Asia/Kolkata',
    fullPhone: patient.fullPhone || null,
    email: patient.email || null,
    todayStats: {
      totalScheduled,
      taken,
      pending,
      missed,
      skipped,
      progressPercent,
    },
    nextAppointment: nextAppointment || null,
    lowStockCount,
  };
}

export async function getCaregiverDashboard(req, res, next) {
  try {
    const links = await getActiveLinkedPatients(req.user._id);
    const patientIds = links.map((l) => l.patientId._id);

    let takenCount = 0;
    let pendingCount = 0;
    let missedCount = 0;
    const patientCards = [];
    const upcomingAppointments = [];
    const lowStockAlerts = [];
    const allLogsToday = [];

    for (const link of links) {
      const patient = link.patientId;
      const tz = patient.timezone || 'Asia/Kolkata';
      const todayStr = getDateStringInTimezone(new Date(), tz);

      const [logs, medicines, appts] = await Promise.all([
        ensureDailyDoseLogs(patient, todayStr),
        Medicine.find({ patientId: patient._id }),
        Appointment.find({
          patientId: patient._id,
          status: 'upcoming',
          date: { $gte: todayStr },
        })
          .sort({ appointmentAt: 1 })
          .limit(3),
      ]);

      await syncApproachingAppointmentsForPatient(patient);

      const card = summarizePatientDay(patient, logs, appts[0], medicines);
      card.linkedAt = link.linkedAt;
      card.linkId = link._id;
      patientCards.push(card);

      takenCount += card.todayStats.taken;
      pendingCount += card.todayStats.pending;
      missedCount += card.todayStats.missed;

      for (const appt of appts) {
        upcomingAppointments.push({
          ...appt.toObject(),
          patientName: patient.name,
        });
      }

      for (const med of medicines) {
        if (med.remainingStock <= med.lowStockThreshold) {
          lowStockAlerts.push({
            medicineId: med._id,
            patientId: patient._id,
            patientName: patient.name,
            name: med.name,
            dosage: med.dosage,
            remainingStock: med.remainingStock,
            totalStock: med.totalStock,
            lowStockThreshold: med.lowStockThreshold,
            unit: med.unit,
          });
        }
      }

      for (const log of logs) {
        allLogsToday.push({
          ...log.toObject(),
          patientName: patient.name,
        });
      }
    }

    upcomingAppointments.sort((a, b) => new Date(a.appointmentAt) - new Date(b.appointmentAt));

    const recentActivity =
      patientIds.length > 0
        ? await DoseLog.find({
            patientId: { $in: patientIds },
            status: { $in: ['taken', 'skipped', 'missed'] },
          })
            .populate('patientId', 'name profileImage')
            .sort({ updatedAt: -1 })
            .limit(10)
        : [];

    const unreadNotificationCount = await Notification.countDocuments({
      recipientId: req.user._id,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalLinkedPatients: links.length,
          takenCount,
          pendingCount,
          missedCount,
          upcomingAppointmentCount: upcomingAppointments.length,
          lowStockCount: lowStockAlerts.length,
          unreadNotificationCount,
        },
        patients: patientCards,
        upcomingAppointments: upcomingAppointments.slice(0, 6),
        lowStockAlerts,
        recentActivity,
        todayMonitoring: allLogsToday.sort((a, b) =>
          a.scheduledTime.localeCompare(b.scheduledTime)
        ),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listLinkedPatients(req, res, next) {
  try {
    const links = await getActiveLinkedPatients(req.user._id);
    const patients = [];

    for (const link of links) {
      const patient = link.patientId;
      const tz = patient.timezone || 'Asia/Kolkata';
      const todayStr = getDateStringInTimezone(new Date(), tz);
      const [logs, medicines, nextAppt] = await Promise.all([
        ensureDailyDoseLogs(patient, todayStr),
        Medicine.find({ patientId: patient._id }),
        Appointment.findOne({
          patientId: patient._id,
          status: 'upcoming',
          date: { $gte: todayStr },
        }).sort({ appointmentAt: 1 }),
      ]);

      const card = summarizePatientDay(patient, logs, nextAppt, medicines);
      card.linkedAt = link.linkedAt;
      card.linkId = link._id;
      patients.push(card);
    }

    return res.status(200).json({
      success: true,
      data: { patients },
    });
  } catch (err) {
    return next(err);
  }
}

export async function linkPatientById(req, res, next) {
  try {
    const rawId = String(req.body.patientLinkingId || '').trim().toUpperCase();
    if (!rawId) {
      throw new ApiError(400, 'Please enter a valid Patient Linking ID', 'LINKING_ID_REQUIRED');
    }

    const patient = await User.findOne({
      patientLinkingId: rawId,
      role: USER_ROLES.PATIENT,
      isActive: true,
    }).select(PERMITTED_PATIENT_FIELDS);

    if (!patient) {
      throw new ApiError(
        404,
        'No active patient found with that Patient Linking ID',
        'PATIENT_NOT_FOUND'
      );
    }

    const existing = await CaregiverLink.findOne({
      patientId: patient._id,
      caregiverId: req.user._id,
    });

    if (existing && existing.status === 'active') {
      return res.status(200).json({
        success: true,
        message: `${patient.name} is already linked to your dashboard`,
        data: { link: existing, patient },
      });
    }

    const link = await CaregiverLink.findOneAndUpdate(
      { patientId: patient._id, caregiverId: req.user._id },
      {
        $set: {
          status: 'active',
          linkedAt: new Date(),
          revokedAt: null,
          revokedBy: null,
        },
      },
      { upsert: true, new: true }
    );

    return res.status(201).json({
      success: true,
      message: `Connected to ${patient.name} successfully`,
      data: { link, patient },
    });
  } catch (err) {
    return next(err);
  }
}

export async function unlinkPatient(req, res, next) {
  try {
    const link = await CaregiverLink.findOne({
      caregiverId: req.user._id,
      patientId: req.params.patientId,
      status: 'active',
    });

    if (!link) {
      throw new ApiError(404, 'Linked patient relationship not found', 'LINK_NOT_FOUND');
    }

    link.status = 'revoked';
    link.revokedAt = new Date();
    link.revokedBy = 'caregiver';
    await link.save();

    return res.status(200).json({
      success: true,
      message: 'Patient unlinked successfully',
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPatientOverview(req, res, next) {
  try {
    const link = await assertCaregiverLinkedToPatient(req.user._id, req.params.patientId);
    const patient = link.patientId;
    const tz = patient.timezone || 'Asia/Kolkata';
    const todayStr = getDateStringInTimezone(new Date(), tz);

    const [todayDoses, medicines, appointments, emergencyContacts] = await Promise.all([
      ensureDailyDoseLogs(patient, todayStr),
      Medicine.find({ patientId: patient._id }).sort({ createdAt: -1 }),
      Appointment.find({ patientId: patient._id }).sort({ appointmentAt: 1 }),
      EmergencyContact.find({ patientId: patient._id }).sort({ isPrimary: -1, createdAt: -1 }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        patient,
        linkedAt: link.linkedAt,
        todayDate: todayStr,
        todayDoses,
        medicines,
        appointments,
        emergencyContacts,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMedicineMonitoring(req, res, next) {
  try {
    const requestedPatientId = req.query.patientId;
    let links;

    if (requestedPatientId && requestedPatientId !== 'all') {
      const link = await assertCaregiverLinkedToPatient(req.user._id, requestedPatientId);
      links = [link];
    } else {
      links = await getActiveLinkedPatients(req.user._id);
    }

    const items = [];
    for (const link of links) {
      const patient = link.patientId;
      const tz = patient.timezone || 'Asia/Kolkata';
      const dateStr = req.query.date || getDateStringInTimezone(new Date(), tz);
      const logs = await ensureDailyDoseLogs(patient, dateStr);
      for (const log of logs) {
        items.push({
          ...log.toObject(),
          patientName: patient.name,
          patientIdValue: patient._id,
        });
      }
    }

    items.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

    return res.status(200).json({
      success: true,
      data: { doses: items },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCaregiverReports(req, res, next) {
  try {
    const period = ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'weekly';
    const requestedPatientId = req.query.patientId;

    let links;
    if (requestedPatientId && requestedPatientId !== 'all') {
      const link = await assertCaregiverLinkedToPatient(req.user._id, requestedPatientId);
      links = [link];
    } else {
      links = await getActiveLinkedPatients(req.user._id);
    }

    const patientMap = new Map(links.map((l) => [String(l.patientId._id), l.patientId]));
    const patientIds = Array.from(patientMap.keys());

    const endDateStr = getDateStringInTimezone(new Date(), 'Asia/Kolkata');
    let startDateStr = endDateStr;
    if (period === 'weekly') startDateStr = shiftDateStr(endDateStr, -6);
    if (period === 'monthly') startDateStr = shiftDateStr(endDateStr, -29);

    for (const link of links) {
      const p = link.patientId;
      const pToday = getDateStringInTimezone(new Date(), p.timezone || 'Asia/Kolkata');
      await ensureDailyDoseLogs(p, pToday);
    }

    const logs =
      patientIds.length > 0
        ? await DoseLog.find({
            patientId: { $in: patientIds },
            scheduledDate: { $gte: startDateStr, $lte: endDateStr },
          }).sort({ scheduledDate: 1 })
        : [];

    const scheduled = logs.length;
    const taken = logs.filter((l) => l.status === 'taken').length;
    const missed = logs.filter((l) => l.status === 'missed').length;
    const skipped = logs.filter((l) => l.status === 'skipped').length;
    const pending = logs.filter((l) => l.status === 'pending' || l.status === 'snoozed').length;
    const adherencePercentage = scheduled > 0 ? Math.round((taken / scheduled) * 100) : 0;

    // Daily trend series for Recharts
    const byDate = new Map();
    for (const log of logs) {
      if (!byDate.has(log.scheduledDate)) {
        byDate.set(log.scheduledDate, {
          date: log.scheduledDate,
          scheduled: 0,
          taken: 0,
          missed: 0,
          skipped: 0,
        });
      }
      const entry = byDate.get(log.scheduledDate);
      entry.scheduled += 1;
      if (log.status === 'taken') entry.taken += 1;
      if (log.status === 'missed') entry.missed += 1;
      if (log.status === 'skipped') entry.skipped += 1;
    }

    const chartSeries = Array.from(byDate.values()).map((row) => ({
      ...row,
      adherencePercentage: row.scheduled > 0 ? Math.round((row.taken / row.scheduled) * 100) : 0,
    }));

    // Per-patient breakdown
    const perPatient = links.map((l) => {
      const pid = String(l.patientId._id);
      const pLogs = logs.filter((log) => String(log.patientId) === pid);
      const pScheduled = pLogs.length;
      const pTaken = pLogs.filter((x) => x.status === 'taken').length;
      const pMissed = pLogs.filter((x) => x.status === 'missed').length;
      const pSkipped = pLogs.filter((x) => x.status === 'skipped').length;
      return {
        patientId: pid,
        patientName: l.patientId.name,
        scheduled: pScheduled,
        taken: pTaken,
        missed: pMissed,
        skipped: pSkipped,
        adherencePercentage: pScheduled > 0 ? Math.round((pTaken / pScheduled) * 100) : 0,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        period,
        startDate: startDateStr,
        endDate: endDateStr,
        summary: {
          scheduled,
          taken,
          missed,
          skipped,
          pending,
          adherencePercentage,
        },
        chartSeries,
        perPatient,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCaregiverAppointments(req, res, next) {
  try {
    const requestedPatientId = req.query.patientId;
    let links;

    if (requestedPatientId && requestedPatientId !== 'all') {
      const link = await assertCaregiverLinkedToPatient(req.user._id, requestedPatientId);
      links = [link];
    } else {
      links = await getActiveLinkedPatients(req.user._id);
    }

    const patientIds = links.map((l) => l.patientId._id);
    const patientNameMap = new Map(links.map((l) => [String(l.patientId._id), l.patientId.name]));

    const appointments =
      patientIds.length > 0
        ? await Appointment.find({ patientId: { $in: patientIds } }).sort({ appointmentAt: 1 })
        : [];

    const enriched = appointments.map((a) => ({
      ...a.toObject(),
      patientName: patientNameMap.get(String(a.patientId)) || 'Patient',
    }));

    return res.status(200).json({
      success: true,
      data: {
        upcoming: enriched.filter((a) => a.status === 'upcoming'),
        completed: enriched.filter((a) => a.status === 'completed'),
        all: enriched,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCaregiverStockMonitoring(req, res, next) {
  try {
    const requestedPatientId = req.query.patientId;
    let links;

    if (requestedPatientId && requestedPatientId !== 'all') {
      const link = await assertCaregiverLinkedToPatient(req.user._id, requestedPatientId);
      links = [link];
    } else {
      links = await getActiveLinkedPatients(req.user._id);
    }

    const patientIds = links.map((l) => l.patientId._id);
    const patientNameMap = new Map(links.map((l) => [String(l.patientId._id), l.patientId.name]));

    const medicines =
      patientIds.length > 0
        ? await Medicine.find({ patientId: { $in: patientIds } }).sort({ remainingStock: 1 })
        : [];

    const items = medicines.map((m) => ({
      ...m.toObject(),
      patientName: patientNameMap.get(String(m.patientId)) || 'Patient',
      isLowStock: m.remainingStock <= m.lowStockThreshold,
    }));

    return res.status(200).json({
      success: true,
      data: {
        medicines: items,
        lowStockAlerts: items.filter((m) => m.isLowStock),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCaregiverEmergencyContacts(req, res, next) {
  try {
    const requestedPatientId = req.query.patientId;
    let links;

    if (requestedPatientId && requestedPatientId !== 'all') {
      const link = await assertCaregiverLinkedToPatient(req.user._id, requestedPatientId);
      links = [link];
    } else {
      links = await getActiveLinkedPatients(req.user._id);
    }

    const patientIds = links.map((l) => l.patientId._id);
    const patientMap = new Map(links.map((l) => [String(l.patientId._id), l.patientId]));

    const contacts =
      patientIds.length > 0
        ? await EmergencyContact.find({ patientId: { $in: patientIds } }).sort({
            isPrimary: -1,
            createdAt: -1,
          })
        : [];

    const enriched = contacts.map((c) => {
      const p = patientMap.get(String(c.patientId));
      return {
        ...c.toObject(),
        patientName: p?.name || 'Patient',
        patientPhone: p?.fullPhone || null,
      };
    });

    return res.status(200).json({
      success: true,
      data: { contacts: enriched },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCaregiverNotifications(req, res, next) {
  try {
    const links = await getActiveLinkedPatients(req.user._id);
    for (const link of links) {
      await syncApproachingAppointmentsForPatient(link.patientId);
    }

    const notifications = await Notification.find({ recipientId: req.user._id })
      .populate('patientId', 'name')
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return res.status(200).json({
      success: true,
      data: {
        unreadCount,
        notifications,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!notif) {
      throw new ApiError(404, 'Notification not found', 'NOTIFICATION_NOT_FOUND');
    }
    return res.status(200).json({
      success: true,
      data: { notification: notif },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { recipientId: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
    });
  } catch (err) {
    return next(err);
  }
}
