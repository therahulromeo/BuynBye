import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { fileURLToPath } from 'url';
import { isMongoConnected } from '../config/db.js';
import StoredUpload from '../models/StoredUpload.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');
export const PRODUCT_UPLOADS_DIR = path.join(UPLOADS_DIR, 'products');

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

export function getPublicBackendUrl() {
  const explicit = process.env.PUBLIC_BACKEND_URL || process.env.RENDER_EXTERNAL_URL || '';
  if (explicit.trim()) {
    return explicit.trim().replace(/\/+$/, '');
  }
  const port = Number(process.env.PORT) || 8080;
  return `http://localhost:${port}`;
}

/**
 * Convert an image Buffer into an optimized WebP Buffer using sharp.
 */
export async function convertBufferToWebp(buffer, quality = 84) {
  return await sharp(buffer).rotate().webp({ quality }).toBuffer();
}

/**
 * Convert a base64 image data URI into a static .webp image file under uploads/products/
 * and return its portable "/uploads/products/<filename>.webp" path.
 * Non-data URLs (HTTP URLs or existing /uploads paths) are returned untouched.
 */
export async function saveProductImageToDisk(rawImage, productId = '') {
  if (!rawImage || typeof rawImage !== 'string') return rawImage || '';
  const trimmed = rawImage.trim();

  if (!trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  const match = trimmed.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([\s\S]+)$/);
  if (!match) {
    return trimmed;
  }

  const mimeType = match[1].toLowerCase();
  const base64Body = match[2];
  let buffer = Buffer.from(base64Body, 'base64');
  let ext = MIME_TO_EXT[mimeType] || 'webp';

  if (mimeType !== 'image/svg+xml' && mimeType !== 'image/webp') {
    try {
      buffer = await convertBufferToWebp(buffer);
      ext = 'webp';
    } catch (err) {
      console.warn('[imageStorage] WebP conversion fallback to original format:', err.message);
    }
  } else if (mimeType === 'image/webp') {
    ext = 'webp';
  }

  const hash = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 10);
  const safeId = productId !== undefined && productId !== null && productId !== '' ? String(productId) : 'item';
  const fileName = `product-${safeId}-${hash}.${ext}`;

  if (!fs.existsSync(PRODUCT_UPLOADS_DIR)) {
    fs.mkdirSync(PRODUCT_UPLOADS_DIR, { recursive: true });
  }

  const destPath = path.join(PRODUCT_UPLOADS_DIR, fileName);
  if (!fs.existsSync(destPath)) {
    await fs.promises.writeFile(destPath, buffer);
  }

  const publicPath = `/uploads/products/${fileName}`;
  await persistUploadBuffer(publicPath, buffer, ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`);
  return publicPath;
}

/**
 * Keep a copy of the file in MongoDB. Render's disk is wiped on restart,
 * so /uploads requests can be served from this record when the file is gone.
 */
export async function persistUploadBuffer(publicPath, buffer, mime = 'image/webp') {
  if (!isMongoConnected() || !publicPath || !buffer) return;
  try {
    await StoredUpload.findOneAndUpdate(
      { path: publicPath },
      { $set: { path: publicPath, mime, data: buffer } },
      { upsert: true }
    );
  } catch (err) {
    console.warn('[imageStorage] Could not persist upload in MongoDB:', err.message);
  }
}

export async function readStoredUpload(publicPath) {
  if (!isMongoConnected() || !publicPath) return null;
  try {
    const doc = await StoredUpload.findOne({ path: publicPath }).select('mime data').lean();
    if (!doc?.data) return null;
    const data = Buffer.isBuffer(doc.data) ? doc.data : Buffer.from(doc.data.buffer || doc.data);
    return { mime: doc.mime || 'image/webp', data };
  } catch (err) {
    console.warn('[imageStorage] Could not read stored upload:', err.message);
    return null;
  }
}

/**
 * Resolve stored "/uploads/..." paths to an absolute HTTP URL served by this backend.
 */
export function toPublicImageUrl(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return imageUrl || '';
  const trimmed = imageUrl.trim();
  if (trimmed.startsWith('/uploads/')) {
    return `${getPublicBackendUrl()}${trimmed}`;
  }
  const localUpload = trimmed.match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/.*)$/i);
  if (localUpload) {
    return `${getPublicBackendUrl()}${localUpload[1]}`;
  }
  return trimmed;
}

/**
 * Resolve a local "/uploads/..." path or local server upload URL to its file path on disk.
 * Returns null if the URL is external or outside UPLOADS_DIR.
 */
export function resolveImageFilePath(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  let relativeUploadPath = null;
  const trimmed = imageUrl.trim();

  if (trimmed.startsWith('/uploads/')) {
    relativeUploadPath = trimmed.slice('/uploads/'.length);
  } else {
    const idx = trimmed.indexOf('/uploads/');
    if (idx !== -1) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.pathname.startsWith('/uploads/')) {
          relativeUploadPath = parsed.pathname.slice('/uploads/'.length);
        }
      } catch {
        // ignore invalid URL
      }
    }
  }

  if (!relativeUploadPath) return null;

  const normalized = path.normalize(relativeUploadPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(UPLOADS_DIR, normalized);
  if (!fullPath.startsWith(UPLOADS_DIR)) return null;

  return fs.existsSync(fullPath) ? fullPath : null;
}
