import mongoose from 'mongoose';

const caregiverLinkSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    caregiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'revoked'],
      default: 'active',
      index: true,
    },
    linkedAt: {
      type: Date,
      default: Date.now,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedBy: {
      type: String,
      enum: ['patient', 'caregiver', 'admin', null],
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

caregiverLinkSchema.index({ patientId: 1, caregiverId: 1 }, { unique: true });

export const CaregiverLink = mongoose.model('CaregiverLink', caregiverLinkSchema);
