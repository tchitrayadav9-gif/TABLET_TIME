import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Ensure test secrets exist before importing app/env
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_123456';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_123456';
process.env.OTP_HASH_SECRET = 'test_otp_hash_secret_123456';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '30';
process.env.OTP_MAX_ATTEMPTS = '5';
process.env.RATE_LIMIT_OTP_MAX = '100';
process.env.RATE_LIMIT_VERIFY_MAX = '100';
process.env.ENABLE_DEV_OTP = 'true';
process.env.SMS_PROVIDER = 'mock';
process.env.EMAIL_PROVIDER = 'mock';

const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { Otp } = await import('../models/Otp.js');
const { USER_ROLES } = await import('../utils/validators.js');

let mongoServer;
let app;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('TABLET TIME Phase 1 Authentication API', () => {
  it('registers a patient, stores hashed OTP, verifies OTP, and enforces role routes', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Aarav Patient',
      role: 'patient',
      portal: 'patient',
      channel: 'phone',
      countryCode: '+91',
      phone: '9876543210',
      email: 'aarav@example.com',
    });

    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.success, true);
    assert.match(regRes.body.data.devOtp, /^\d{6}$/);
    assert.equal(regRes.body.data.resendCooldownSeconds, 30);

    // Ensure OTP is hashed in MongoDB, not stored in plaintext
    const otpDoc = await Otp.findOne({ identifier: '+919876543210', channel: 'phone' });
    assert.ok(otpDoc);
    assert.notEqual(otpDoc.otpHash, regRes.body.data.devOtp);

    const agent = request.agent(app);
    const verifyRes = await agent.post('/api/auth/verify-otp').send({
      channel: 'phone',
      countryCode: '+91',
      phone: '9876543210',
      otp: regRes.body.data.devOtp,
      portal: 'patient',
    });

    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.data.redirectTo, '/dashboard');
    assert.equal(verifyRes.body.data.user.role, 'patient');
    assert.equal(verifyRes.body.data.user.isPhoneVerified, true);

    const token = verifyRes.body.data.accessToken;
    assert.ok(token);

    // Patient allowed on patient check, forbidden on caregiver/admin checks
    const patientCheck = await agent
      .get('/api/auth/portal-check/patient')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(patientCheck.status, 200);

    const caregiverCheck = await agent
      .get('/api/auth/portal-check/caregiver')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(caregiverCheck.status, 403);

    // Refresh token rotation
    const refreshRes = await agent.post('/api/auth/refresh').send({ portal: 'patient' });
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.body.data.accessToken);

    // Logout revokes session
    const logoutRes = await agent.post('/api/auth/logout');
    assert.equal(logoutRes.status, 200);

    const afterLogoutMe = await agent
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`);
    assert.equal(afterLogoutMe.status, 401);
  });

  it('supports email OTP as an alternative login method and blocks cross-portal login', async () => {
    const emailSendRes = await request(app).post('/api/auth/send-otp').send({
      channel: 'email',
      email: 'aarav@example.com',
      portal: 'patient',
    });

    assert.equal(emailSendRes.status, 200);
    assert.match(emailSendRes.body.data.devOtp, /^\d{6}$/);

    // Patient cannot log in on caregiver-admin portal
    const crossPortalRes = await request(app).post('/api/auth/send-otp').send({
      channel: 'email',
      email: 'aarav@example.com',
      portal: 'caregiver-admin',
    });
    assert.equal(crossPortalRes.status, 403);

    const verifyEmailRes = await request(app).post('/api/auth/verify-otp').send({
      channel: 'email',
      email: 'aarav@example.com',
      otp: emailSendRes.body.data.devOtp,
      portal: 'patient',
    });

    assert.equal(verifyEmailRes.status, 200);
    assert.equal(verifyEmailRes.body.data.user.isEmailVerified, true);
  });

  it('registers caregiver on caregiver-admin portal, blocks public admin registration, and allows seeded admin login', async () => {
    const adminRegAttempt = await request(app).post('/api/auth/register').send({
      name: 'Fake Admin',
      role: 'admin',
      portal: 'caregiver-admin',
      channel: 'phone',
      countryCode: '+91',
      phone: '9999988888',
    });
    assert.equal(adminRegAttempt.status, 403);

    const cgReg = await request(app).post('/api/auth/register').send({
      name: 'Meera Caregiver',
      role: 'caregiver',
      portal: 'caregiver-admin',
      channel: 'phone',
      countryCode: '+91',
      phone: '9123456789',
    });
    assert.equal(cgReg.status, 201);

    const cgVerify = await request(app).post('/api/auth/verify-otp').send({
      channel: 'phone',
      countryCode: '+91',
      phone: '9123456789',
      otp: cgReg.body.data.devOtp,
      portal: 'caregiver-admin',
    });
    assert.equal(cgVerify.status, 200);
    assert.equal(cgVerify.body.data.redirectTo, '/caregiver/dashboard');

    // Caregiver blocked from patient portal
    const cgOnPatientPortal = await request(app).post('/api/auth/send-otp').send({
      channel: 'phone',
      countryCode: '+91',
      phone: '9123456789',
      portal: 'patient',
    });
    assert.equal(cgOnPatientPortal.status, 403);

    // Seeded admin login
    await User.create({
      name: 'Seeded Admin',
      role: USER_ROLES.ADMIN,
      countryCode: '+91',
      phone: '9000000001',
      fullPhone: '+919000000001',
      email: 'seededadmin@tablettime.app',
      isPhoneVerified: true,
      isEmailVerified: true,
      isActive: true,
    });

    const adminOtpRes = await request(app).post('/api/auth/send-otp').send({
      channel: 'email',
      email: 'seededadmin@tablettime.app',
      portal: 'caregiver-admin',
    });
    assert.equal(adminOtpRes.status, 200);

    const adminVerify = await request(app).post('/api/auth/verify-otp').send({
      channel: 'email',
      email: 'seededadmin@tablettime.app',
      otp: adminOtpRes.body.data.devOtp,
      portal: 'caregiver-admin',
    });
    assert.equal(adminVerify.status, 200);
    assert.equal(adminVerify.body.data.redirectTo, '/admin/dashboard');

    const adminCheck = await request(app)
      .get('/api/auth/portal-check/admin')
      .set('Authorization', `Bearer ${adminVerify.body.data.accessToken}`);
    assert.equal(adminCheck.status, 200);
  });

  it('enforces resend cooldown, incorrect attempt lockout, and OTP expiration', async () => {
    await User.create({
      name: 'Test Lockout',
      role: USER_ROLES.PATIENT,
      countryCode: '+91',
      phone: '9777766666',
      fullPhone: '+919777766666',
      isPhoneVerified: true,
      isActive: true,
    });

    const firstSend = await request(app).post('/api/auth/send-otp').send({
      channel: 'phone',
      countryCode: '+91',
      phone: '9777766666',
      portal: 'patient',
    });
    assert.equal(firstSend.status, 200);

    // Immediate resend blocked by 30-60s cooldown
    const rapidResend = await request(app).post('/api/auth/send-otp').send({
      channel: 'phone',
      countryCode: '+91',
      phone: '9777766666',
      portal: 'patient',
    });
    assert.equal(rapidResend.status, 429);
    assert.equal(rapidResend.body.code, 'OTP_RESEND_COOLDOWN');

    // 5 wrong attempts trigger lockout
    const wrongOtp = firstSend.body.data.devOtp === '000000' ? '111111' : '000000';
    for (let i = 1; i <= 4; i += 1) {
      const failRes = await request(app).post('/api/auth/verify-otp').send({
        channel: 'phone',
        countryCode: '+91',
        phone: '9777766666',
        otp: wrongOtp,
        portal: 'patient',
      });
      assert.equal(failRes.status, 400);
      assert.equal(failRes.body.code, 'OTP_INVALID');
    }

    const lockRes = await request(app).post('/api/auth/verify-otp').send({
      channel: 'phone',
      countryCode: '+91',
      phone: '9777766666',
      otp: wrongOtp,
      portal: 'patient',
    });
    assert.equal(lockRes.status, 429);
    assert.equal(lockRes.body.code, 'OTP_LOCKED');

    // Test OTP expiration
    await Otp.updateOne(
      { identifier: '+919777766666', channel: 'phone' },
      { $set: { lockedUntil: null, expiresAt: new Date(Date.now() - 1000) } }
    );
    const expiredRes = await request(app).post('/api/auth/verify-otp').send({
      channel: 'phone',
      countryCode: '+91',
      phone: '9777766666',
      otp: firstSend.body.data.devOtp,
      portal: 'patient',
    });
    assert.equal(expiredRes.status, 400);
    assert.equal(expiredRes.body.code, 'OTP_EXPIRED');
  });
});
