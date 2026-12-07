import { createRequire } from 'module';
import { env } from '../config/env.js';
import { PushSubscription } from '../models/PushSubscription.js';
import { getPlatformSettings } from '../models/PlatformSettings.js';

const require = createRequire(import.meta.url);
const webpush = require('web-push');

let configuredKeys = null;

function ensureVapidKeys() {
  if (configuredKeys) return configuredKeys;

  if (env.vapid.publicKey && env.vapid.privateKey) {
    configuredKeys = {
      publicKey: env.vapid.publicKey,
      privateKey: env.vapid.privateKey,
    };
  } else if (!env.isProduction) {
    configuredKeys = webpush.generateVAPIDKeys();
  } else {
    return null;
  }

  webpush.setVapidDetails(
    env.vapid.subject || 'mailto:support@tablettime.app',
    configuredKeys.publicKey,
    configuredKeys.privateKey
  );

  return configuredKeys;
}

export function getVapidPublicKey() {
  const keys = ensureVapidKeys();
  return keys?.publicKey || '';
}

export async function savePushSubscription({ userId, subscription, userAgent = '' }) {
  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    throw new Error('Invalid Web Push subscription payload');
  }

  return PushSubscription.findOneAndUpdate(
    { endpoint: subscription.endpoint },
    {
      $set: {
        userId,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
        userAgent,
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );
}

export async function removePushSubscription({ userId, endpoint }) {
  return PushSubscription.updateOne(
    { userId, endpoint },
    { $set: { isActive: false } }
  );
}

export async function sendPushToUser(userId, payload) {
  const settings = await getPlatformSettings();
  if (!settings.globalNotificationsEnabled || !settings.pushNotificationsEnabled) {
    return { skipped: true, sentCount: 0, failedCount: 0 };
  }

  const keys = ensureVapidKeys();
  if (!keys) {
    return { skipped: true, sentCount: 0, failedCount: 0 };
  }

  const subscriptions = await PushSubscription.find({ userId, isActive: true });
  if (subscriptions.length === 0) {
    return { skipped: false, noSubscriptions: true, sentCount: 0, failedCount: 0 };
  }

  let sentCount = 0;
  let failedCount = 0;
  let lastError = '';

  const body = JSON.stringify({
    title: payload.title,
    body: payload.message || payload.body,
    url: payload.url || '/',
    tag: payload.tag || 'tablet-time',
  });

  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        body
      );
      sentCount += 1;
    } catch (err) {
      failedCount += 1;
      lastError = err.message || 'Push delivery error';
      if (err.statusCode === 404 || err.statusCode === 410) {
        sub.isActive = false;
        await sub.save();
      }
    }
  }

  return { sentCount, failedCount, lastError };
}
