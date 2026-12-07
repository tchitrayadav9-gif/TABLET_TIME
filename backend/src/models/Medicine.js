import mongoose from 'mongoose';

const scheduleSlotSchema = new mongoose.Schema(
  {
    mealCategory: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner', 'custom'],
      required: true,
      default: 'breakfast',
    },
    foodTiming: {
      type: String,
      enum: ['before_food', 'after_food', 'with_food', 'anytime'],
      required: true,
      default: 'after_food',
    },
    time: {
      type: String,
      required: [true, 'Reminder time is required (HH:mm)'],
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm 24-hour format'],
    },
    label: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const medicineSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Medicine name is required'],
      trim: true,
      maxlength: [120, 'Medicine name cannot exceed 120 characters'],
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    imagePublicId: {
      type: String,
      trim: true,
      default: '',
    },
    dosage: {
      type: String,
      required: [true, 'Dosage is required'],
      trim: true,
      maxlength: [60, 'Dosage cannot exceed 60 characters'],
    },
    quantityPerDose: {
      type: Number,
      required: [true, 'Quantity per dose is required'],
      min: [0.25, 'Quantity per dose must be greater than 0'],
      default: 1,
    },
    unit: {
      type: String,
      trim: true,
      default: 'tablet',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      default: null,
    },
    frequency: {
      type: String,
      enum: ['once_daily', 'twice_daily', 'thrice_daily', 'weekly', 'custom', 'as_needed'],
      required: true,
      default: 'once_daily',
    },
    daysOfWeek: {
      type: [Number],
      default: [0, 1, 2, 3, 4, 5, 6],
    },
    schedules: {
      type: [scheduleSlotSchema],
      validate: {
        validator(val) {
          return Array.isArray(val) && val.length > 0;
        },
        message: 'At least one schedule timing is required',
      },
    },
    totalStock: {
      type: Number,
      required: [true, 'Total stock is required'],
      min: [0, 'Total stock cannot be negative'],
    },
    remainingStock: {
      type: Number,
      required: [true, 'Remaining stock is required'],
      min: [0, 'Remaining stock cannot be negative'],
    },
    lowStockThreshold: {
      type: Number,
      default: 5,
      min: [0, 'Threshold cannot be negative'],
    },
    isPaused: {
      type: Boolean,
      default: false,
      index: true,
    },
    pausedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

medicineSchema.virtual('isLowStock').get(function () {
  return this.remainingStock <= this.lowStockThreshold;
});

medicineSchema.set('toJSON', { virtuals: true });
medicineSchema.set('toObject', { virtuals: true });

export const Medicine = mongoose.model('Medicine', medicineSchema);
