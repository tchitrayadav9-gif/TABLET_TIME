import { Notification } from '../models/Notification.js';
import { CaregiverLink } from '../models/CaregiverLink.js';
import { User } from '../models/User.js';
import { getPlatformSettings } from '../models/PlatformSettings.js';
import { emitToUser } from './socketService.js';
import { sendPushToUser } from './pushService.js';

export async function deliverNotification({
  recipientId,
  recipientRole,
  patientId = null,
  type,
  title,
  message,
  metadata = {},
  dedupeKey = undefined,
  pushUrl = '/',
}) {
  const settings = await getPlatformSettings();
  if (!settings.globalNotificationsEnabled) {
    return null;
  }

  if (dedupeKey) {
    const existing = await Notification.findOne({ dedupeKey });
    if (existing) {
      return null;
    }
  }

  let notification;
  try {
    notification = await Notification.create({
      recipientId,
      recipientRole,
      patientId,
      type,
      title,
      message,
      metadata,
      dedupeKey,
      deliveryStatus: 'pending',
      deliveryAttempts: 0,
    });
  } catch (err) {
    // Handle concurrent duplicate key race gracefully
    if (err.code === 11000) return null;
    throw err;
  }

  let deliveryStatus = 'delivered';
  let lastError = '';
  const attempts = 1;

  try {
    const recipient = await User.findById(recipientId).select('notificationPreferences');
    const pushAllowed = recipient?.notificationPreferences?.pushEnabled !== false;

    if (pushAllowed) {
      const pushResult = await sendPushToUser(recipientId, {
        title,
        message,
        url: pushUrl,
        tag: dedupeKey || type,
      });

      if (pushResult.failedCount > 0 && pushResult.sentCount === 0) {
        deliveryStatus = 'failed';
        lastError = pushResult.lastError || 'Web Push delivery failed';
      }
    }
  } catch (err) {
    deliveryStatus = 'failed';
    lastError = err.message;
  }

  notification.deliveryStatus = deliveryStatus;
  notification.deliveryAttempts = attempts;
  notification.lastError = lastError;
  await notification.save();

  emitToUser(recipientId, 'notification:new', { notification });
  return notification;
}

export async function notifyLinkedCaregivers({
  patient,
  type,
  title,
  message,
  metadata = {},
  dedupePrefix = '',
}) {
  const links = await CaregiverLink.find({
    patientId: patient._id,
    status: 'active',
  }).select('caregiverId');

  if (!links.length) return [];

  const delivered = [];
  for (const link of links) {
    const dedupeKey = dedupePrefix ? `${dedupePrefix}:${link.caregiverId}` : undefined;
    const notif = await deliverNotification({
      recipientId: link.caregiverId,
      recipientRole: 'caregiver',
      patientId: patient._id,
      type,
      title,
      message,
      metadata,
      dedupeKey,
      pushUrl: '/caregiver/notifications',
    });
    if (notif) delivered.push(notif);
  }

  return delivered;
}
