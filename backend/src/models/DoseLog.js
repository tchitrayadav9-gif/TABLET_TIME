import mongoose from 'mongoose';

const doseLogSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
      index: true,
    },
    medicineName: {
      type: String,
      required: true,
      trim: true,
    },
    medicineImage: {
      type: String,
      default: '',
    },
    dosage: {
      type: String,
      required: true,
    },
    quantityPerDose: {
      type: Number,
      required: true,
      default: 1,
    },
    unit: {
      type: String,
      default: 'tablet',
    },
    scheduledDate: {
      type: String, // YYYY-MM-DD in patient's timezone
      required: true,
      index: true,
    },
    scheduledTime: {
      type: String, // HH:mm
      required: true,
    },
    scheduledAt: {
      type: Date,
      required: true,
      index: true,
    },
    mealCategory: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner', 'custom'],
      default: 'breakfast',
    },
    foodTiming: {
      type: String,
      enum: ['before_food', 'after_food', 'with_food', 'anytime'],
      default: 'after_food',
    },
    status: {
      type: String,
      enum: ['pending', 'taken', 'skipped', 'snoozed', 'missed'],
      default: 'pending',
      index: true,
    },
    snoozedUntil: {
      type: Date,
      default: null,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
    stockDeducted: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

doseLogSchema.index(
  { patientId: 1, medicineId: 1, scheduledDate: 1, scheduledTime: 1 },
  { unique: true }
);

export const DoseLog = mongoose.model('DoseLog', doseLogSchema);
