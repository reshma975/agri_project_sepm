import mongoose from 'mongoose';

const otpTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    identifier: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      enum: ['FARMER', 'SHOPKEEPER', 'OFFICER'],
      required: true,
    },
    otp: {
      type: String,
      required: true,
      trim: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    resetToken: {
      type: String,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 10 * 60 * 1000), // 10 minutes from now
    },
  },
  {
    timestamps: true,
  }
);

// TTL index to automatically remove expired OTP records after 10 minutes
otpTokenSchema.index({ createdAt: 1 }, { expireAfterSeconds: 600 });
otpTokenSchema.index({ identifier: 1, role: 1 });
otpTokenSchema.index({ email: 1 });
otpTokenSchema.index({ phone: 1 });

export const OtpToken = mongoose.model('OtpToken', otpTokenSchema);
