const router = require('express').Router();
const { z } = require('zod');
const PushSubscription = require('../models/PushSubscription');
const { optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { isPushConfigured, getPublicVapidKey } = require('../services/pushService');

const subscribeSchema = z.object({
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    }),
  }),
  appointmentId: z.string().trim().max(60).optional(),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().url(),
});

router.get('/public-key', (_req, res) => {
  res.json({
    success: true,
    data: {
      enabled: isPushConfigured(),
      publicKey: getPublicVapidKey(),
    },
  });
});

router.post(
  '/subscribe',
  optionalAuth,
  validate(subscribeSchema),
  asyncHandler(async (req, res) => {
    const { subscription, appointmentId } = req.body;
    if (!req.user && !appointmentId) {
      throw new AppError('Sign in or provide an appointmentId to enable push alerts.', 400);
    }

    const update = {
      $set: {
        keys: subscription.keys,
        ...(req.user ? { userId: req.user._id } : {}),
      },
    };
    if (appointmentId) {
      update.$addToSet = { appointmentIds: appointmentId.toUpperCase() };
    }

    await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      update,
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(201).json({
      success: true,
      message: 'Mobile push alerts enabled.',
      data: { enabled: isPushConfigured() },
    });
  })
);

router.post(
  '/unsubscribe',
  validate(unsubscribeSchema),
  asyncHandler(async (req, res) => {
    await PushSubscription.deleteOne({ endpoint: req.body.endpoint });
    res.json({ success: true, message: 'Mobile push alerts disabled.' });
  })
);

module.exports = router;
