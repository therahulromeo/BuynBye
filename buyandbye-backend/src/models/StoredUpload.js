import mongoose from 'mongoose';

const storedUploadSchema = new mongoose.Schema(
  {
    path: { type: String, required: true, unique: true },
    mime: { type: String, default: 'image/webp' },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

export const StoredUpload =
  mongoose.models.StoredUpload || mongoose.model('StoredUpload', storedUploadSchema);

export default StoredUpload;
