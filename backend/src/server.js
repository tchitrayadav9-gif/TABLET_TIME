import http from 'http';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env, validateRequiredEnv } from './config/env.js';
import { initSocketServer } from './services/socketService.js';
import { startScheduler } from './services/schedulerService.js';
import { User } from './models/User.js';
import {
  USER_ROLES,
  formatFullPhone,
  normalizeCountryCode,
  normalizeEmail,
  normalizePhoneNumber,
} from './utils/validators.js';

async function ensureDevAdminSeeded() {
  if (env.nodeEnv !== 'development') return;

  const existingAdmin = await User.findOne({ role: USER_ROLES.ADMIN });
  if (existingAdmin) return;

  const cc = normalizeCountryCode(env.adminSeed.countryCode);
  const num = normalizePhoneNumber(env.adminSeed.phone);
  const fullPhone = formatFullPhone(cc, num);
  const cleanEmail = env.adminSeed.email ? normalizeEmail(env.adminSeed.email) : '';

  if (!fullPhone && !cleanEmail) return;

  await User.create({
    name: env.adminSeed.name || 'System Administrator',
    role: USER_ROLES.ADMIN,
    countryCode: cc || undefined,
    phone: num || undefined,
    fullPhone: fullPhone || undefined,
    email: cleanEmail || undefined,
    isPhoneVerified: Boolean(fullPhone),
    isEmailVerified: Boolean(cleanEmail),
    isActive: true,
  });
  console.log(`Dev Admin account ready: ${cleanEmail || fullPhone}`);
}

async function startServer() {
  try {
    validateRequiredEnv();
    await connectDatabase();
    await ensureDevAdminSeeded();

    const app = createApp();
    const httpServer = http.createServer(app);
    initSocketServer(httpServer);
    startScheduler();

    httpServer.listen(env.port, () => {
      console.log(`TABLET TIME backend listening on http://localhost:${env.port} (${env.nodeEnv})`);
      if (env.enableDevOtp) {
        console.log('Development Test OTP mode is ENABLED (automatically disabled in production).');
      }
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
