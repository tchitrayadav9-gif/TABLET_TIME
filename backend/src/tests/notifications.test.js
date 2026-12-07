import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as ioClient } from 'socket.io-client';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_123456';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_123456';
process.env.OTP_HASH_SECRET = 'test_otp_hash_secret_123456';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '30';
process.env.RATE_LIMIT_OTP_MAX = '100';
process.env.RATE_LIMIT_VERIFY_MAX = '100';
process.env.ENABLE_DEV_OTP = 'true';
process.env.SMS_PROVIDER = 'mock';
process.env.EMAIL_PROVIDER = 'mock';

const { createApp } = await import('../app.js');
const { initSocketServer } = await import('../services/socketService.js');
const { runSchedulerCycle } = await import('../services/schedulerService.js');
const { getDateStringInTimezone, shiftDateStr, getTimeStringInTimezone } = await import(
  '../utils/dateTimezone.js'
);
const { DoseLog } = await import('../models/DoseLog.js');
const { Notification } = await import('../models/Notification.js');
const { PushSubscription } = await import('../models/PushSubscription.js');

let mongoServer;
let httpServer;
let baseUrl;
let app;
let patientToken;
let patientUser;
let caregiverToken;

async function registerAndLogin({ name, role, portal, phone }) {
  const reg = await request(app).post('/api/auth/register').send({
    name,
    role,
    portal,
    channel: 'phone',
    countryCode: '+91',
    phone,
  });
  const verify = await request(app).post('/api/auth/verify-otp').send({
    channel: 'phone',
    countryCode: '+91',
    phone,
    otp: reg.body.data.devOtp,
    portal,
  });
  return verify.body.data;
}

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
  httpServer = http.createServer(app);
  initSocketServer(httpServer);

  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const addr = httpServer.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const p = await registerAndLogin({
    name: 'Realtime Patient',
    role: 'patient',
    portal: 'patient',
    phone: '9222200001',
  });
  patientToken = p.accessToken;
  patientUser = p.user;

  const cg = await registerAndLogin({
    name: 'Realtime Caregiver',
    role: 'caregiver',
    portal: 'caregiver-admin',
    phone: '9222200002',
  });
  caregiverToken = cg.accessToken;

  await request(app)
    .post('/api/caregiver/patients/link')
    .set('Authorization', `Bearer ${caregiverToken}`)
    .send({ patientLinkingId: patientUser.patientLinkingId });
});

after(async () => {
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('TABLET TIME Phase 4 Notifications, Scheduler, Push & Socket.IO', () => {
  it('generates due reminders without duplicates, ignores paused medicines, and never auto-marks taken', async () => {
    const tz = 'Asia/Kolkata';
    const now = new Date();
    const todayStr = getDateStringInTimezone(now, tz);
    const tomorrowStr = shiftDateStr(todayStr, 1);
    const currentHm = getTimeStringInTimezone(now, tz);

    // Active medicine due right now
    const activeMedRes = await request(app)
      .post('/api/patient/medicines')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        name: 'Active Med',
        dosage: '10 mg',
        quantityPerDose: 1,
        startDate: todayStr,
        frequency: 'once_daily',
        schedules: [{ mealCategory: 'breakfast', foodTiming: 'after_food', time: currentHm }],
        totalStock: 20,
        remainingStock: 20,
      });
    assert.equal(activeMedRes.status, 201);

    // Paused medicine should NOT trigger reminders
    const pausedMedRes = await request(app)
      .post('/api/patient/medicines')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        name: 'Paused Med',
        dosage: '5 mg',
        quantityPerDose: 1,
        startDate: todayStr,
        frequency: 'once_daily',
        schedules: [{ mealCategory: 'lunch', foodTiming: 'after_food', time: currentHm }],
        totalStock: 20,
        remainingStock: 20,
      });
    await request(app)
      .patch(`/api/patient/medicines/${pausedMedRes.body.data.medicine._id}/toggle-pause`)
      .set('Authorization', `Bearer ${patientToken}`);

    // Tomorrow appointment (1 day before) + Today future appointment
    await request(app)
      .post('/api/patient/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorName: 'Dr. Tomorrow',
        hospital: 'City Clinic',
        date: tomorrowStr,
        time: '10:00',
      });

    // Run scheduler twice -> second run must create 0 duplicate notifications
    await runSchedulerCycle(now);
    const countAfterFirst = await Notification.countDocuments({ recipientId: patientUser.id });
    await runSchedulerCycle(now);
    const countAfterSecond = await Notification.countDocuments({ recipientId: patientUser.id });

    assert.equal(countAfterFirst, countAfterSecond);

    const patientNotifs = await Notification.find({ recipientId: patientUser.id });
    const types = patientNotifs.map((n) => n.type);
    assert.ok(types.includes('dose_reminder'));
    assert.ok(types.includes('appointment_day_before'));
    assert.ok(!patientNotifs.some((n) => n.title.includes('Paused Med')));

    // Delivering notification must NEVER mark dose as taken
    const activeDose = await DoseLog.findOne({
      patientId: patientUser.id,
      medicineId: activeMedRes.body.data.medicine._id,
    });
    assert.equal(activeDose.status, 'pending');
  });

  it('stores Web Push subscriptions and emits real-time Socket.IO updates to linked caregivers', async () => {
    const keyRes = await request(app).get('/api/notifications/push/vapid-public-key');
    assert.equal(keyRes.status, 200);
    assert.ok(keyRes.body.data.publicKey.length > 10);

    const subRes = await request(app)
      .post('/api/notifications/push/subscribe')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint-123',
        keys: { p256dh: 'test-p256dh', auth: 'test-auth' },
      });
    assert.equal(subRes.status, 201);

    const savedSub = await PushSubscription.findOne({ userId: patientUser.id, isActive: true });
    assert.ok(savedSub);

    // Connect caregiver Socket.IO client and verify instant dose:updated event
    const socket = ioClient(baseUrl, {
      auth: { token: caregiverToken },
      transports: ['websocket'],
    });

    await new Promise((resolve, reject) => {
      socket.on('connect', resolve);
      socket.on('connect_error', reject);
    });

    const dosePromise = new Promise((resolve) => {
      socket.on('dose:updated', (payload) => resolve(payload));
    });

    const sched = await request(app)
      .get('/api/patient/schedule')
      .set('Authorization', `Bearer ${patientToken}`);
    const doseId = sched.body.data.doses[0]._id;

    await request(app)
      .patch(`/api/patient/doses/${doseId}/action`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ action: 'taken' });

    const socketPayload = await dosePromise;
    assert.equal(socketPayload.action, 'taken');
    assert.equal(socketPayload.dose.status, 'taken');

    socket.disconnect();
  });
});
