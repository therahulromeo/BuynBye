import mongoose from 'mongoose';

const adminLoginLogSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['login_success', 'login_failed', 'otp_requested', 'otp_failed'],
      default: 'login_success',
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
