import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import {
  USER_ROLES,
  formatFullPhone,
  normalizeCountryCode,
  normalizeEmail,
  normalizePhoneNumber,
} from '../utils/validators.js';

async function seedAdmin() {
  try {
    await connectDatabase();

    const { name, countryCode, phone, email } = env.adminSeed;
    const cc = normalizeCountryCode(countryCode);
    const num = normalizePhoneNumber(phone);
    const fullPhone = formatFullPhone(cc, num);
    const cleanEmail = email ? normalizeEmail(email) : '';

    if (!fullPhone && !cleanEmail) {
      throw new Error(
        'Set ADMIN_COUNTRY_CODE + ADMIN_PHONE and/or ADMIN_EMAIL in backend/.env before seeding admin'
      );
    }

    const queryClauses = [];
    if (fullPhone) queryClauses.push({ fullPhone });
    if (cleanEmail) queryClauses.push({ email: cleanEmail });

    const existing = await User.findOne({ $or: queryClauses });

    if (existing) {
      if (existing.role !== USER_ROLES.ADMIN) {
        throw new Error(
          `Existing user with role "${existing.role}" already owns this phone/email. Refusing to overwrite.`
        );
      }

      existing.name = name || existing.name;
      if (fullPhone) {
        existing.countryCode = cc;
        existing.phone = num;
        existing.fullPhone = fullPhone;
      }
      if (cleanEmail) {
        existing.email = cleanEmail;
      }
      existing.isActive = true;
      await existing.save();
      console.log('Admin account updated:', existing.toSafeJSON());
    } else {
      const admin = await User.create({
        name: name || 'System Administrator',
        role: USER_ROLES.ADMIN,
        countryCode: cc || undefined,
        phone: num || undefined,
        fullPhone: fullPhone || undefined,
        email: cleanEmail || undefined,
        isPhoneVerified: Boolean(fullPhone),
        isEmailVerified: Boolean(cleanEmail),
        isActive: true,
      });
      console.log('Admin account seeded:', admin.toSafeJSON());
    }
  } catch (error) {
    console.error('Admin seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin();
