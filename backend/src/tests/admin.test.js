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
const { USER_ROLES } = await import('../utils/validators.js');

let mongoServer;
let app;
let adminToken;
let patientToken;
let patientId;
let caregiverToken;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();

  // Seed admin and authenticate
  await User.create({
    name: 'Platform Admin',
    role: USER_ROLES.ADMIN,
    countryCode: '+91',
    phone: '9000090000',
    fullPhone: '+919000090000',
    email: 'platformadmin@tablettime.app',
    isPhoneVerified: true,
    isEmailVerified: true,
    isActive: true,
  });

  const adminOtp = await request(app).post('/api/auth/send-otp').send({
    channel: 'email',
    email: 'platformadmin@tablettime.app',
    portal: 'caregiver-admin',
  });
  const adminVerify = await request(app).post('/api/auth/verify-otp').send({
    channel: 'email',
    email: 'platformadmin@tablettime.app',
    otp: adminOtp.body.data.devOtp,
    portal: 'caregiver-admin',
  });
  adminToken = adminVerify.body.data.accessToken;

  // Register patient & caregiver
  const pReg = await request(app).post('/api/auth/register').send({
    name: 'Admin Test Patient',
    role: 'patient',
    portal: 'patient',
    channel: 'phone',
    countryCode: '+91',
    phone: '9333300001',
  });
  const pVer = await request(app).post('/api/auth/verify-otp').send({
    channel: 'phone',
    countryCode: '+91',
    phone: '9333300001',
    otp: pReg.body.data.devOtp,
    portal: 'patient',
  });
  patientToken = pVer.body.data.accessToken;
  patientId = pVer.body.data.user.id;

  const cReg = await request(app).post('/api/auth/register').send({
    name: 'Admin Test Caregiver',
    role: 'caregiver',
    portal: 'caregiver-admin',
    channel: 'phone',
    countryCode: '+91',
    phone: '9333300002',
  });
  const cVer = await request(app).post('/api/auth/verify-otp').send({
    channel: 'phone',
    countryCode: '+91',
    phone: '9333300002',
    otp: cReg.body.data.devOtp,
    portal: 'caregiver-admin',
  });
  caregiverToken = cVer.body.data.accessToken;
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('TABLET TIME Phase 5 Admin Dashboard API', () => {
  it('blocks patient and caregiver accounts from /api/admin routes', async () => {
    const pAttempt = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(pAttempt.status, 403);

    const cAttempt = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(cAttempt.status, 403);
  });

  it('serves admin metrics, manages user activation with audit logs, handles problem reports, and toggles maintenance mode', async () => {
    // Dashboard stats
    const dash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dash.status, 200);
    assert.equal(dash.body.data.stats.totalUsers, 3);
    assert.equal(dash.body.data.stats.totalPatients, 1);
    assert.equal(dash.body.data.stats.totalCaregivers, 1);

    // Search & filter users
    const userSearch = await request(app)
      .get('/api/admin/users?role=patient&search=Admin%20Test')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(userSearch.status, 200);
    assert.equal(userSearch.body.data.users.length, 1);

    // Deactivate patient -> revokes access immediately
    const deactivateRes = await request(app)
      .patch(`/api/admin/users/${patientId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    assert.equal(deactivateRes.status, 200);
    assert.equal(deactivateRes.body.data.user.isActive, false);

    const blockedPatient = await request(app)
      .get('/api/patient/dashboard')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(blockedPatient.status, 401); // session revoked on deactivation

    // Reactivate patient
    const reactivateRes = await request(app)
      .patch(`/api/admin/users/${patientId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true });
    assert.equal(reactivateRes.status, 200);

    // Caregiver submits a problem report -> admin views & resolves it
    const reportRes = await request(app)
      .post('/api/notifications/support/report')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({
        subject: 'Alert delay check',
        category: 'notification',
        description: 'Testing problem reporting pipeline.',
      });
    assert.equal(reportRes.status, 201);

    const monRes = await request(app)
      .get('/api/admin/monitoring')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(monRes.status, 200);
    assert.equal(monRes.body.data.problems.length, 1);

    const probId = monRes.body.data.problems[0]._id;
    const resolveRes = await request(app)
      .patch(`/api/admin/problems/${probId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved', adminNotes: 'Verified working' });
    assert.equal(resolveRes.status, 200);

    // Settings + Maintenance Mode
    const maintOn = await request(app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        defaultReminderGraceMinutes: 45,
        maintenanceMode: true,
        maintenanceMessage: 'Scheduled upgrade in progress',
      });
    assert.equal(maintOn.status, 200);
    assert.equal(maintOn.body.data.settings.defaultReminderGraceMinutes, 45);

    const caregiverBlockedByMaint = await request(app)
      .get('/api/caregiver/dashboard')
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(caregiverBlockedByMaint.status, 503);
    assert.equal(caregiverBlockedByMaint.body.code, 'MAINTENANCE_MODE');

    // Turn maintenance back off
    await request(app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ maintenanceMode: false });

    // Audit Logs recorded all admin actions
    const auditRes = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.body.data.logs.length >= 4);
  });
});
