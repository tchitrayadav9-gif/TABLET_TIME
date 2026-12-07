import crypto from 'crypto';
import mongoose from 'mongoose';
import { USER_ROLES } from '../utils/validators.js';

function generatePatientLinkingId() {
  return `TT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

const notificationPreferencesSchema = new mongoose.Schema(
  {
    pushEnabled: { type: Boolean, default: true },
    smsEnabled: { type: Boolean, default: true },
    emailEnabled: { type: Boolean, default: false },
    reminderLeadMinutes: { type: Number, default: 10, min: 0, max: 60 },
    appointmentDayBefore: { type: Boolean, default: true },
    appointmentSameDay: { type: Boolean, default: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      required: true,
      index: true,
    },
    countryCode: {
      type: String,
      trim: true,
      default: undefined,
    },
    phone: {
      type: String,
      trim: true,
      default: undefined,
    },
    fullPhone: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      default: undefined,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
      default: undefined,
    },
    profileImage: {
      type: String,
      default: '',
    },
    dateOfBirth: {
      type: Date,
      default: null,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'prefer_not_to_say', ''],
      default: '',
    },
    bloodGroup: {
      type: String,
      trim: true,
      default: '',
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
      trim: true,
    },
    notificationPreferences: {
      type: notificationPreferencesSchema,
      default: () => ({}),
    },
    patientLinkingId: {
      type: String,
      unique: true,
      sparse: true,
      default: undefined,
    },
    passwordHash: {
      type: String,
      default: null,
      select: false,
    },
    isPhoneVerified: {
      type: Boolean,
      default: false,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('validate', function (next) {
  if (!this.fullPhone && !this.email) {
    this.invalidate('phone', 'Either a mobile number or email address is required');
  }
  if (this.role === USER_ROLES.PATIENT && !this.patientLinkingId) {
    this.patientLinkingId = generatePatientLinkingId();
  }
  next();
});

userSchema.methods.regenerateLinkingId = function () {
  this.patientLinkingId = generatePatientLinkingId();
  return this.patientLinkingId;
};

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    role: this.role,
    countryCode: this.countryCode || null,
    phone: this.phone || null,
    fullPhone: this.fullPhone || null,
    email: this.email || null,
    profileImage: this.profileImage || '',
    dateOfBirth: this.dateOfBirth || null,
    gender: this.gender || '',
    bloodGroup: this.bloodGroup || '',
    timezone: this.timezone || 'Asia/Kolkata',
    notificationPreferences: this.notificationPreferences || {
      pushEnabled: true,
      smsEnabled: true,
      emailEnabled: false,
      reminderLeadMinutes: 10,
      appointmentDayBefore: true,
      appointmentSameDay: true,
    },
    patientLinkingId: this.patientLinkingId || null,
    hasPassword: Boolean(this.passwordHash),
    isPhoneVerified: this.isPhoneVerified,
    isEmailVerified: this.isEmailVerified,
    isActive: this.isActive,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
