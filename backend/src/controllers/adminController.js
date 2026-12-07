import { User } from '../models/User.js';
import { Medicine } from '../models/Medicine.js';
import { Notification } from '../models/Notification.js';
import { Session } from '../models/Session.js';
import { AuditLog } from '../models/AuditLog.js';
import { ProblemReport } from '../models/ProblemReport.js';
import { getPlatformSettings } from '../models/PlatformSettings.js';
import { ApiError } from '../utils/ApiError.js';
import { USER_ROLES } from '../utils/validators.js';

async function recordAudit(req, { action, targetType, targetId = '', details = {} }) {
  await AuditLog.create({
    actorId: req.user._id,
    actorName: req.user.name,
    actorRole: req.user.role,
    action,
    targetType,
    targetId: String(targetId),
    details,
    ipAddress: req.ip || '',
  });
}

export async function getAdminDashboard(_req, res, next) {
  try {
    const [
      totalUsers,
      totalPatients,
      totalCaregivers,
      totalAdmins,
      activeAccounts,
      disabledAccounts,
      totalMedicines,
      totalNotifications,
      deliveredNotifications,
      failedNotifications,
      openProblems,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ role: USER_ROLES.PATIENT }),
      User.countDocuments({ role: USER_ROLES.CAREGIVER }),
      User.countDocuments({ role: USER_ROLES.ADMIN }),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: false }),
      Medicine.countDocuments({}),
      Notification.countDocuments({}),
      Notification.countDocuments({ deliveryStatus: 'delivered' }),
      Notification.countDocuments({ deliveryStatus: 'failed' }),
      ProblemReport.countDocuments({ status: { $ne: 'resolved' } }),
    ]);

    const notificationsByType = await Notification.aggregate([
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalPatients,
          totalCaregivers,
          totalAdmins,
          activeAccounts,
          disabledAccounts,
          totalMedicines,
          openProblems,
          notifications: {
            total: totalNotifications,
            delivered: deliveredNotifications,
            failed: failedNotifications,
            byType: notificationsByType.map((n) => ({ type: n._id, count: n.count })),
          },
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(req, res, next) {
  try {
    const { search, role, status } = req.query;
    const query = {};

    if (role && ['patient', 'caregiver', 'admin'].includes(role)) {
      query.role = role;
    }
    if (status === 'active') query.isActive = true;
    if (status === 'disabled') query.isActive = false;

    if (search && typeof search === 'string' && search.trim()) {
      const rx = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ name: rx }, { email: rx }, { fullPhone: rx }];
    }

    const users = await User.find(query)
      .select(
        'name role fullPhone email isPhoneVerified isEmailVerified isActive timezone lastLoginAt createdAt'
      )
      .sort({ createdAt: -1 })
      .limit(200);

    return res.status(200).json({
      success: true,
      data: { users },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getUserProfile(req, res, next) {
  try {
    const user = await User.findById(req.params.id).select(
      'name role fullPhone email isPhoneVerified isEmailVerified isActive timezone lastLoginAt createdAt updatedAt'
    );
    if (!user) {
      throw new ApiError(404, 'User not found', 'USER_NOT_FOUND');
    }

    // Aggregate counts only — do not expose private patient medical prescriptions unnecessarily
    const activeSessions = await Session.countDocuments({
      userId: user._id,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    });

    const medicineCount =
      user.role === USER_ROLES.PATIENT
        ? await Medicine.countDocuments({ patientId: user._id })
        : 0;

    return res.status(200).json({
      success: true,
      data: {
        user,
        meta: {
          activeSessions,
          medicineCount,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      throw new ApiError(400, 'isActive boolean flag is required', 'INVALID_STATUS');
    }

    if (String(req.params.id) === String(req.user._id) && !isActive) {
      throw new ApiError(400, 'Administrators cannot deactivate their own account', 'SELF_DEACTIVATE_BLOCKED');
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      throw new ApiError(404, 'User not found', 'USER_NOT_FOUND');
    }

    user.isActive = isActive;
    await user.save();

    if (!isActive) {
      await Session.updateMany({ userId: user._id }, { $set: { isRevoked: true } });
    }

    await recordAudit(req, {
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      targetType: 'User',
      targetId: user._id,
      details: { targetRole: user.role, targetName: user.name },
    });

    return res.status(200).json({
      success: true,
      message: isActive ? 'Account activated' : 'Account deactivated',
      data: {
        user: {
          _id: user._id,
          name: user.name,
          role: user.role,
          isActive: user.isActive,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPlatformMonitoring(_req, res, next) {
  try {
    const [recentUsers, recentNotifications, problems, deliveryAgg] = await Promise.all([
      User.find({ lastLoginAt: { $ne: null } })
        .select('name role lastLoginAt isActive')
        .sort({ lastLoginAt: -1 })
        .limit(10),
      Notification.find({})
        .select('type recipientRole deliveryStatus deliveryAttempts lastError createdAt')
        .sort({ createdAt: -1 })
        .limit(20),
      ProblemReport.find({}).sort({ createdAt: -1 }).limit(50),
      Notification.aggregate([
        { $group: { _id: '$deliveryStatus', count: { $sum: 1 } } },
      ]),
    ]);

    const deliveryStats = {
      delivered: 0,
      failed: 0,
      pending: 0,
    };
    for (const row of deliveryAgg) {
      if (row._id in deliveryStats) {
        deliveryStats[row._id] = row.count;
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        recentActivity: recentUsers,
        recentNotifications,
        deliveryStats,
        problems,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateProblemStatus(req, res, next) {
  try {
    const { status, adminNotes } = req.body;
    if (!['open', 'investigating', 'resolved'].includes(status)) {
      throw new ApiError(400, 'Invalid problem status', 'INVALID_PROBLEM_STATUS');
    }

    const report = await ProblemReport.findById(req.params.id);
    if (!report) {
      throw new ApiError(404, 'Problem report not found', 'REPORT_NOT_FOUND');
    }

    report.status = status;
    if (adminNotes !== undefined) {
      report.adminNotes = String(adminNotes);
    }
    await report.save();

    await recordAudit(req, {
      action: 'PROBLEM_STATUS_UPDATED',
      targetType: 'ProblemReport',
      targetId: report._id,
      details: { status, subject: report.subject },
    });

    return res.status(200).json({
      success: true,
      message: 'Problem status updated',
      data: { report },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminSettings(_req, res, next) {
  try {
    const settings = await getPlatformSettings();
    return res.status(200).json({
      success: true,
      data: { settings },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminSettings(req, res, next) {
  try {
    const settings = await getPlatformSettings();

    if (req.body.globalNotificationsEnabled !== undefined) {
      settings.globalNotificationsEnabled = Boolean(req.body.globalNotificationsEnabled);
    }
    if (req.body.pushNotificationsEnabled !== undefined) {
      settings.pushNotificationsEnabled = Boolean(req.body.pushNotificationsEnabled);
    }
    if (req.body.defaultReminderGraceMinutes !== undefined) {
      const grace = Number(req.body.defaultReminderGraceMinutes);
      if (Number.isNaN(grace) || grace < 5 || grace > 240) {
        throw new ApiError(400, 'Grace period must be between 5 and 240 minutes', 'INVALID_GRACE_PERIOD');
      }
      settings.defaultReminderGraceMinutes = grace;
    }
    if (req.body.supportEmail !== undefined) {
      settings.supportEmail = String(req.body.supportEmail).trim();
    }
    if (req.body.supportPhone !== undefined) {
      settings.supportPhone = String(req.body.supportPhone).trim();
    }
    if (req.body.maintenanceMode !== undefined) {
      settings.maintenanceMode = Boolean(req.body.maintenanceMode);
    }
    if (req.body.maintenanceMessage !== undefined) {
      settings.maintenanceMessage = String(req.body.maintenanceMessage).trim();
    }
    settings.updatedBy = req.user._id;
    await settings.save();

    await recordAudit(req, {
      action: 'PLATFORM_SETTINGS_UPDATED',
      targetType: 'PlatformSettings',
      targetId: settings._id,
      details: {
        globalNotificationsEnabled: settings.globalNotificationsEnabled,
        pushNotificationsEnabled: settings.pushNotificationsEnabled,
        defaultReminderGraceMinutes: settings.defaultReminderGraceMinutes,
        maintenanceMode: settings.maintenanceMode,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Platform settings updated',
      data: { settings },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAuditLogs(req, res, next) {
  try {
    const action = req.query.action;
    const query = {};
    if (action && action !== 'all') {
      query.action = action;
    }

    const logs = await AuditLog.find(query).sort({ createdAt: -1 }).limit(100);
    return res.status(200).json({
      success: true,
      data: { logs },
    });
  } catch (err) {
    return next(err);
  }
}
