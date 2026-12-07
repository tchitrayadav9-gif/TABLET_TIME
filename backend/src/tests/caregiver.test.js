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

let mongoServer;
let app;
let caregiverToken;
let p1Token;
let p1User;
let p2Token;
let p2User;
let p3User;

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

  const cg = await registerAndLogin({
    name: 'Dr. Kavita Caregiver',
    role: 'caregiver',
    portal: 'caregiver-admin',
    phone: '9111100001',
  });
  caregiverToken = cg.accessToken;

  const p1 = await registerAndLogin({
    name: 'Patient One',
    role: 'patient',
    portal: 'patient',
    phone: '9111100002',
  });
  p1Token = p1.accessToken;
  p1User = p1.user;

  const p2 = await registerAndLogin({
    name: 'Patient Two',
    role: 'patient',
    portal: 'patient',
    phone: '9111100003',
  });
  p2Token = p2.accessToken;
  p2User = p2.user;

  const p3 = await registerAndLogin({
    name: 'Unlinked Patient',
    role: 'patient',
    portal: 'patient',
    phone: '9111100004',
  });
  p3User = p3.user;
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('TABLET TIME Phase 3 Caregiver Portal API', () => {
  it('blocks patient role and unlinked patient access on caregiver endpoints', async () => {
    const patientAttempt = await request(app)
      .get('/api/caregiver/dashboard')
      .set('Authorization', `Bearer ${p1Token}`);
    assert.equal(patientAttempt.status, 403);

    const unlinkedOverview = await request(app)
      .get(`/api/caregiver/patients/${p3User.id}/overview`)
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(unlinkedOverview.status, 403);
    assert.equal(unlinkedOverview.body.code, 'PATIENT_NOT_LINKED');

    const unlinkedReport = await request(app)
      .get(`/api/caregiver/reports?patientId=${p3User.id}`)
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(unlinkedReport.status, 403);
  });

  it('links multiple patients, monitors doses & notifications in real time, generates reports, and unlinks cleanly', async () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const tomorrowIso = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    // Patient 1 sets up medicine (low stock threshold triggers when taken), appointment, emergency contact
    await request(app)
      .post('/api/patient/medicines')
      .set('Authorization', `Bearer ${p1Token}`)
      .send({
        name: 'Amlodipine',
        dosage: '5 mg',
        quantityPerDose: 1,
        startDate: todayIso,
        frequency: 'once_daily',
        schedules: [{ mealCategory: 'breakfast', foodTiming: 'after_food', time: '23:00' }],
        totalStock: 10,
        remainingStock: 5,
        lowStockThreshold: 5,
      });

    await request(app)
      .post('/api/patient/appointments')
      .set('Authorization', `Bearer ${p1Token}`)
      .send({
        doctorName: 'Dr. Nair',
        hospital: 'Metro Heart',
        date: tomorrowIso,
        time: '11:00',
      });

    await request(app)
      .post('/api/patient/emergency-contacts')
      .set('Authorization', `Bearer ${p1Token}`)
      .send({
        name: 'Anil One',
        relationship: 'Brother',
        phone: '+919999911111',
        isPrimary: true,
      });

    // Patient 2 sets up medicine
    await request(app)
      .post('/api/patient/medicines')
      .set('Authorization', `Bearer ${p2Token}`)
      .send({
        name: 'Atorvastatin',
        dosage: '10 mg',
        quantityPerDose: 1,
        startDate: todayIso,
        frequency: 'once_daily',
        schedules: [{ mealCategory: 'dinner', foodTiming: 'after_food', time: '23:30' }],
        totalStock: 30,
        remainingStock: 30,
        lowStockThreshold: 5,
      });

    // Caregiver links both Patient 1 and Patient 2 using patientLinkingId
    const link1 = await request(app)
      .post('/api/caregiver/patients/link')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ patientLinkingId: p1User.patientLinkingId });
    assert.equal(link1.status, 201);

    const link2 = await request(app)
      .post('/api/caregiver/patients/link')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ patientLinkingId: p2User.patientLinkingId });
    assert.equal(link2.status, 201);

    // Patient 1 marks dose as taken -> caregiver monitoring & notifications update immediately
    const p1Sched = await request(app)
      .get('/api/patient/schedule')
      .set('Authorization', `Bearer ${p1Token}`);
    const p1DoseId = p1Sched.body.data.doses[0]._id;

    const takeRes = await request(app)
      .patch(`/api/patient/doses/${p1DoseId}/action`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ action: 'taken' });
    assert.equal(takeRes.status, 200);

    // Caregiver Dashboard aggregates both patients
    const dashRes = await request(app)
      .get('/api/caregiver/dashboard')
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.data.summary.totalLinkedPatients, 2);
    assert.equal(dashRes.body.data.summary.takenCount, 1);
    assert.equal(dashRes.body.data.summary.pendingCount, 1);
    assert.equal(dashRes.body.data.lowStockAlerts.length, 1);
    assert.equal(dashRes.body.data.upcomingAppointments.length, 1);

    // Caregiver Notifications should contain dose_taken & low_stock
    const notifRes = await request(app)
      .get('/api/caregiver/notifications')
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(notifRes.status, 200);
    const types = notifRes.body.data.notifications.map((n) => n.type);
    assert.ok(types.includes('dose_taken'));
    assert.ok(types.includes('low_stock'));

    // Caregiver Reports (weekly)
    const reportRes = await request(app)
      .get('/api/caregiver/reports?period=weekly')
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(reportRes.status, 200);
    assert.equal(reportRes.body.data.summary.scheduled, 2);
    assert.equal(reportRes.body.data.summary.taken, 1);
    assert.equal(reportRes.body.data.summary.adherencePercentage, 50);
    assert.equal(reportRes.body.data.perPatient.length, 2);

    // Emergency contacts accessible for linked patients only
    const emergRes = await request(app)
      .get('/api/caregiver/emergency-contacts')
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(emergRes.status, 200);
    assert.equal(emergRes.body.data.contacts.length, 1);

    // Unlink Patient 1 -> subsequent overview request must fail with 403
    const unlinkRes = await request(app)
      .delete(`/api/caregiver/patients/${p1User.id}`)
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(unlinkRes.status, 200);

    const afterUnlink = await request(app)
      .get(`/api/caregiver/patients/${p1User.id}/overview`)
      .set('Authorization', `Bearer ${caregiverToken}`);
    assert.equal(afterUnlink.status, 403);
  });
});
