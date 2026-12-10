import mongoose from 'mongoose';

const adminLoginLogSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['otp_requested', 'login_success', 'otp_failed'],
      default: 'otp_requested',
    },
    ip: { type: String, default: '' },
    login_at: { type: Date, default: Date.now },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

export const AdminLoginLog =
  mongoose.models.AdminLoginLog || mongoose.model('AdminLoginLog', adminLoginLogSchema);
export default AdminLoginLog;
