import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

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
const { User } = await import('../models/User.js');
const { CaregiverLink } = await import('../models/CaregiverLink.js');
const { USER_ROLES } = await import('../utils/validators.js');

let mongoServer;
let app;
let patientToken;
let patientUser;
let caregiverToken;
let caregiverUser;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();

  // Register & verify a patient
  const pReg = await request(app).post('/api/auth/register').send({
    name: 'Priya Patient',
    role: 'patient',
    portal: 'patient',
    channel: 'phone',
    countryCode: '+91',
    phone: '9888877777',
    email: 'priya@example.com',
  });
  const pVerify = await request(app).post('/api/auth/verify-otp').send({
    channel: 'phone',
    countryCode: '+91',
    phone: '9888877777',
    otp: pReg.body.data.devOtp,
    portal: 'patient',
  });
  patientToken = pVerify.body.data.accessToken;
  patientUser = await User.findById(pVerify.body.data.user.id);

  // Register & verify a caregiver (to test role isolation & caregiver linking)
  const cReg = await request(app).post('/api/auth/register').send({
    name: 'Karan Caregiver',
    role: 'caregiver',
    portal: 'caregiver-admin',
    channel: 'phone',
    countryCode: '+91',
    phone: '9777788888',
  });
  const cVerify = await request(app).post('/api/auth/verify-otp').send({
    channel: 'phone',
    countryCode: '+91',
    phone: '9777788888',
    otp: cReg.body.data.devOtp,
    portal: 'caregiver-admin',
  });
  caregiverToken = cVerify.body.data.accessToken;
  caregiverUser = await User.findById(cVerify.body.data.user.id);
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('TABLET TIME Phase 2 Patient Portal API', () => {
  it('blocks non-patient roles from accessing /api/patient routes', async () => {
    const res = await request(app)
      .get('/api/patient/dashboard')
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(res.status, 403);
    assert.equal(res.body.code, 'FORBIDDEN_ROLE');
  });

  it('creates medicines, orders daily schedule chronologically, deducts stock on taken, and pauses/deletes', async () => {
    const todayIso = new Date().toISOString().slice(0, 10);

    const createRes = await request(app)
      .post('/api/patient/medicines')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        name: 'Metformin',
        dosage: '500 mg',
        quantityPerDose: 2,
        unit: 'tablet',
        description: 'Take with meals',
        startDate: todayIso,
        frequency: 'twice_daily',
        schedules: [
          { mealCategory: 'dinner', foodTiming: 'after_food', time: '20:00' },
          { mealCategory: 'breakfast', foodTiming: 'before_food', time: '08:00' },
        ],
        totalStock: 10,
        remainingStock: 6,
        lowStockThreshold: 5,
      });

    assert.equal(createRes.status, 201);
    const medId = createRes.body.data.medicine._id;

    // Daily schedule should be sorted chronologically (08:00 before 20:00)
    const schedRes = await request(app)
      .get('/api/patient/schedule')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(schedRes.status, 200);
    assert.equal(schedRes.body.data.doses.length, 2);
    assert.equal(schedRes.body.data.doses[0].scheduledTime, '08:00');
    assert.equal(schedRes.body.data.doses[1].scheduledTime, '20:00');

    const morningDoseId = schedRes.body.data.doses[0]._id;
    const eveningDoseId = schedRes.body.data.doses[1]._id;

    // Mark morning dose as taken -> remainingStock should drop from 6 to 4 (low stock!)
    const takeRes = await request(app)
      .patch(`/api/patient/doses/${morningDoseId}/action`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ action: 'taken' });

    assert.equal(takeRes.status, 200);
    assert.equal(takeRes.body.data.dose.status, 'taken');
    assert.equal(takeRes.body.data.updatedMedicine.remainingStock, 4);

    // Snooze evening dose
    const snoozeRes = await request(app)
      .patch(`/api/patient/doses/${eveningDoseId}/action`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ action: 'snooze', snoozeMinutes: 15 });
    assert.equal(snoozeRes.status, 200);
    assert.equal(snoozeRes.body.data.dose.status, 'snoozed');

    // Dashboard should reflect 1 taken, low stock alert for Metformin
    const dashRes = await request(app)
      .get('/api/patient/dashboard')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.data.totalMedicines, 1);
    assert.equal(dashRes.body.data.todayStats.taken, 1);
    assert.equal(dashRes.body.data.lowStockAlerts.length, 1);

    // History filters (daily / weekly / monthly)
    const histRes = await request(app)
      .get('/api/patient/history?period=weekly')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(histRes.status, 200);
    assert.equal(histRes.body.data.summary.taken, 1);

    // Pause schedule -> removes pending/snoozed doses for today while keeping taken history
    const pauseRes = await request(app)
      .patch(`/api/patient/medicines/${medId}/toggle-pause`)
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(pauseRes.status, 200);
    assert.equal(pauseRes.body.data.medicine.isPaused, true);

    const afterPauseSched = await request(app)
      .get('/api/patient/schedule')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(afterPauseSched.body.data.doses.length, 1);
    assert.equal(afterPauseSched.body.data.doses[0].status, 'taken');

    // Delete medicine
    const delRes = await request(app)
      .delete(`/api/patient/medicines/${medId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(delRes.status, 200);
  });

  it('manages appointments, emergency contacts, profile settings, and caregiver linking', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    // Appointment
    const apptRes = await request(app)
      .post('/api/patient/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorName: 'Dr. Anand Rao',
        hospital: 'Apollo Clinic',
        date: tomorrow,
        time: '10:30',
        location: 'Wing A',
        notes: 'Annual checkup',
      });
    assert.equal(apptRes.status, 201);

    // Emergency Contact
    const contactRes = await request(app)
      .post('/api/patient/emergency-contacts')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        name: 'Vikram Patient',
        relationship: 'Spouse',
        phone: '+919999900000',
        isPrimary: true,
      });
    assert.equal(contactRes.status, 201);
    assert.equal(contactRes.body.data.contact.isPrimary, true);

    // Profile & Password
    const profRes = await request(app)
      .put('/api/patient/profile')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        timezone: 'America/New_York',
        bloodGroup: 'B+',
        notificationPreferences: { pushEnabled: true, smsEnabled: false },
      });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.body.data.user.timezone, 'America/New_York');
    assert.equal(profRes.body.data.user.notificationPreferences.smsEnabled, false);

    const pwdRes = await request(app)
      .put('/api/patient/profile/password')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ newPassword: 'StrongPassword123' });
    assert.equal(pwdRes.status, 200);
    assert.equal(pwdRes.body.data.hasPassword, true);

    // Caregiver Linking view + revoke
    const linkDoc = await CaregiverLink.create({
      patientId: patientUser._id,
      caregiverId: caregiverUser._id,
      status: 'active',
    });

    const cgListRes = await request(app)
      .get('/api/patient/caregivers')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(cgListRes.status, 200);
    assert.ok(cgListRes.body.data.patientLinkingId.startsWith('TT-'));
    assert.equal(cgListRes.body.data.caregivers.length, 1);

    const revokeRes = await request(app)
      .delete(`/api/patient/caregivers/${linkDoc._id}`)
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(revokeRes.status, 200);

    const cgAfterRevoke = await request(app)
      .get('/api/patient/caregivers')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(cgAfterRevoke.body.data.caregivers.length, 0);
  });
});
