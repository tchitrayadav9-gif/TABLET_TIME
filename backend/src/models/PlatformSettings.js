import mongoose from 'mongoose';

const platformSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    globalNotificationsEnabled: {
      type: Boolean,
      default: true,
    },
    pushNotificationsEnabled: {
      type: Boolean,
      default: true,
    },
    defaultReminderGraceMinutes: {
      type: Number,
      default: 60,
      min: 5,
      max: 240,
    },
    supportEmail: {
      type: String,
      default: 'support@tablettime.app',
      trim: true,
    },
    supportPhone: {
      type: String,
      default: '+91-1800-000-000',
      trim: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    maintenanceMessage: {
      type: String,
      default: 'TABLET TIME is currently undergoing scheduled maintenance.',
      trim: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const PlatformSettings = mongoose.model('PlatformSettings', platformSettingsSchema);

export async function getPlatformSettings() {
  let doc = await PlatformSettings.findOne({ key: 'global' });
  if (!doc) {
    doc = await PlatformSettings.create({ key: 'global' });
  }
  return doc;
}
