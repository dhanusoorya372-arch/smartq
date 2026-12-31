const webpush = require('web-push');
const env = require('../config/env');
const PushSubscription = require('../models/PushSubscription');

let configured = false;

function initPush() {
  if (configured) return true;
  if (!env.vapid.publicKey || !env.vapid.privateKey) {
    return false;
  }
  webpush.setVapidDetails(env.vapid.subject, env.vapid.publicKey, env.vapid.privateKey);
  configured = true;
  return true;
}

function isPushConfigured() {
  return Boolean(env.vapid.publicKey && env.vapid.privateKey);
}

function getPublicVapidKey() {
  return env.vapid.publicKey || '';
}

async function sendPushToTarget({ userId, appointmentId, payload }) {
  if (!initPush()) {
    return { sent: 0, skipped: true };
  }

  const orFilters = [];
  if (userId) orFilters.push({ userId });
  if (appointmentId) orFilters.push({ appointmentIds: appointmentId });
  if (orFilters.length === 0) return { sent: 0 };

  const subscriptions = await PushSubscription.find({ $or: orFilters });
  if (subscriptions.length === 0) return { sent: 0 };

  const body = JSON.stringify(payload);
  let sent = 0;

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
          },
          body
        );
        sent += 1;
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          await PushSubscription.deleteOne({ _id: sub._id }).catch(() => {});
        } else {
          console.warn('[Push] Failed to send notification:', err.message);
        }
      }
    })
  );

  return { sent };
}

module.exports = {
  isPushConfigured,
  getPublicVapidKey,
  sendPushToTarget,
};
