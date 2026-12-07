import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { EmergencyContact } from '../models/EmergencyContact.js';
import { CaregiverLink } from '../models/CaregiverLink.js';
import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { normalizeEmail } from '../utils/validators.js';

export async function listEmergencyContacts(req, res, next) {
  try {
    const contacts = await EmergencyContact.find({ patientId: req.user._id }).sort({
      isPrimary: -1,
      createdAt: -1,
    });
    return res.status(200).json({
      success: true,
      data: { contacts },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createEmergencyContact(req, res, next) {
  try {
    const { name, relationship, phone, isPrimary = false } = req.body;
    if (!name || !relationship || !phone) {
      throw new ApiError(400, 'Name, relationship, and phone number are required', 'CONTACT_FIELDS_REQUIRED');
    }

    if (isPrimary) {
      await EmergencyContact.updateMany(
        { patientId: req.user._id },
        { $set: { isPrimary: false } }
      );
    }

    const contact = await EmergencyContact.create({
      patientId: req.user._id,
      name,
      relationship,
      phone,
      isPrimary: Boolean(isPrimary),
    });

    return res.status(201).json({
      success: true,
      message: 'Emergency contact saved',
      data: { contact },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateEmergencyContact(req, res, next) {
  try {
    const contact = await EmergencyContact.findOne({
      _id: req.params.id,
      patientId: req.user._id,
    });
    if (!contact) {
      throw new ApiError(404, 'Emergency contact not found', 'CONTACT_NOT_FOUND');
    }

    if (req.body.isPrimary) {
      await EmergencyContact.updateMany(
        { patientId: req.user._id, _id: { $ne: contact._id } },
        { $set: { isPrimary: false } }
      );
    }

    contact.name = req.body.name ?? contact.name;
    contact.relationship = req.body.relationship ?? contact.relationship;
    contact.phone = req.body.phone ?? contact.phone;
    if (req.body.isPrimary !== undefined) {
      contact.isPrimary = Boolean(req.body.isPrimary);
    }
    await contact.save();

    return res.status(200).json({
      success: true,
      message: 'Emergency contact updated',
      data: { contact },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteEmergencyContact(req, res, next) {
  try {
    const deleted = await EmergencyContact.findOneAndDelete({
      _id: req.params.id,
      patientId: req.user._id,
    });
    if (!deleted) {
      throw new ApiError(404, 'Emergency contact not found', 'CONTACT_NOT_FOUND');
    }

    return res.status(200).json({
      success: true,
      message: 'Emergency contact removed',
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPatientProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('+passwordHash');
    return res.status(200).json({
      success: true,
      data: { user: user.toSafeJSON() },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updatePatientProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('+passwordHash');

    if (req.body.name !== undefined) {
      if (typeof req.body.name !== 'string' || req.body.name.trim().length < 2) {
        throw new ApiError(400, 'Full name must be at least 2 characters', 'INVALID_NAME');
      }
      user.name = req.body.name.trim();
    }

    if (req.body.email !== undefined) {
      const trimmed = String(req.body.email).trim();
      if (trimmed === '') {
        user.email = undefined;
        user.isEmailVerified = false;
      } else {
        const cleanEmail = normalizeEmail(trimmed);
        if (!cleanEmail) {
          throw new ApiError(400, 'Please provide a valid email address', 'INVALID_EMAIL');
        }
        if (cleanEmail !== user.email) {
          const exists = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
          if (exists) {
            throw new ApiError(409, 'Email is already linked to another account', 'EMAIL_IN_USE');
          }
          user.email = cleanEmail;
          user.isEmailVerified = false;
        }
      }
    }

    if (req.body.profileImage !== undefined) user.profileImage = String(req.body.profileImage);
    if (req.body.dateOfBirth !== undefined) {
      user.dateOfBirth = req.body.dateOfBirth ? new Date(req.body.dateOfBirth) : null;
    }
    if (req.body.gender !== undefined) user.gender = req.body.gender;
    if (req.body.bloodGroup !== undefined) user.bloodGroup = req.body.bloodGroup;
    if (req.body.timezone !== undefined && req.body.timezone.trim()) {
      user.timezone = req.body.timezone.trim();
    }

    if (req.body.notificationPreferences && typeof req.body.notificationPreferences === 'object') {
      const prefs = req.body.notificationPreferences;
      user.notificationPreferences = {
        pushEnabled: prefs.pushEnabled ?? user.notificationPreferences?.pushEnabled ?? true,
        smsEnabled: prefs.smsEnabled ?? user.notificationPreferences?.smsEnabled ?? true,
        emailEnabled: prefs.emailEnabled ?? user.notificationPreferences?.emailEnabled ?? false,
        reminderLeadMinutes: Number(
          prefs.reminderLeadMinutes ?? user.notificationPreferences?.reminderLeadMinutes ?? 10
        ),
        appointmentDayBefore:
          prefs.appointmentDayBefore ?? user.notificationPreferences?.appointmentDayBefore ?? true,
        appointmentSameDay:
          prefs.appointmentSameDay ?? user.notificationPreferences?.appointmentSameDay ?? true,
      };
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: { user: user.toSafeJSON() },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateBackupPassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      throw new ApiError(
        400,
        'New password must be at least 8 characters long',
        'INVALID_PASSWORD'
      );
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (user.passwordHash) {
      if (!currentPassword) {
        throw new ApiError(400, 'Current password is required', 'CURRENT_PASSWORD_REQUIRED');
      }
      const matches = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!matches) {
        throw new ApiError(400, 'Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
      }
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Backup password saved successfully',
      data: { hasPassword: true },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCaregiverLinks(req, res, next) {
  try {
    const links = await CaregiverLink.find({
      patientId: req.user._id,
      status: 'active',
    })
      .populate('caregiverId', 'name fullPhone email profileImage')
      .sort({ linkedAt: -1 });

    return res.status(200).json({
      success: true,
      data: {
        patientLinkingId: req.user.patientLinkingId,
        caregivers: links.map((l) => ({
          id: l._id,
          linkedAt: l.linkedAt,
          caregiver: l.caregiverId,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function regenerateLinkingId(req, res, next) {
  try {
    const newId = req.user.regenerateLinkingId();
    await req.user.save();

    return res.status(200).json({
      success: true,
      message: 'New patient linking ID generated',
      data: { patientLinkingId: newId },
    });
  } catch (err) {
    return next(err);
  }
}

export async function revokeCaregiverAccess(req, res, next) {
  try {
    const link = await CaregiverLink.findOne({
      _id: req.params.linkId,
      patientId: req.user._id,
      status: 'active',
    });

    if (!link) {
      throw new ApiError(404, 'Connected caregiver not found', 'LINK_NOT_FOUND');
    }

    link.status = 'revoked';
    link.revokedAt = new Date();
    link.revokedBy = 'patient';
    await link.save();

    return res.status(200).json({
      success: true,
      message: 'Caregiver access revoked',
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPatientNotifications(req, res, next) {
  try {
    const notifications = await Notification.find({ recipientId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return res.status(200).json({
      success: true,
      data: { unreadCount, notifications },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markPatientNotificationRead(req, res, next) {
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

export async function markAllPatientNotificationsRead(req, res, next) {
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
