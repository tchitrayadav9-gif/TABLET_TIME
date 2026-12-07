import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  getVapidPublicKey,
  removePushSubscription,
  savePushSubscription,
} from '../services/pushService.js';
import { ProblemReport } from '../models/ProblemReport.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.get('/push/vapid-public-key', (_req, res) => {
  res.json({
    success: true,
    data: { publicKey: getVapidPublicKey() },
  });
});

router.post('/push/subscribe', requireAuth, async (req, res, next) => {
  try {
    const subscription = req.body.subscription || req.body;
    const saved = await savePushSubscription({
      userId: req.user._id,
      subscription,
      userAgent: req.get('user-agent') || '',
    });

    res.status(201).json({
      success: true,
      message: 'Push notifications enabled',
      data: { id: saved._id },
    });
  } catch (err) {
    next(new ApiError(400, err.message, 'INVALID_SUBSCRIPTION'));
  }
});

router.post('/push/unsubscribe', requireAuth, async (req, res, next) => {
  try {
    const { endpoint } = req.body;
    if (!endpoint) {
      throw new ApiError(400, 'Subscription endpoint is required', 'ENDPOINT_REQUIRED');
    }
    await removePushSubscription({ userId: req.user._id, endpoint });
    res.json({
      success: true,
      message: 'Push notifications disabled',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/support/report', requireAuth, async (req, res, next) => {
  try {
    const { subject, description, category = 'other' } = req.body;
    if (!subject || !description) {
      throw new ApiError(400, 'Subject and description are required', 'REPORT_FIELDS_REQUIRED');
    }

    const report = await ProblemReport.create({
      reporterId: req.user._id,
      reporterName: req.user.name,
      reporterRole: req.user.role,
      subject,
      description,
      category,
    });

    res.status(201).json({
      success: true,
      message: 'Issue reported to support team',
      data: { report },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
