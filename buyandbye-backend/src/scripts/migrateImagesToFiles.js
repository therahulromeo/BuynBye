import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { initMongoDB } from '../config/db.js';
import Product from '../models/Product.js';
import {
  saveProductImageToDisk,
  resolveImageFilePath,
  convertBufferToWebp,
  PRODUCT_UPLOADS_DIR,
} from '../utils/imageStorage.js';

async function migrate() {
  const conn = await initMongoDB();
  if (!conn.success) {
    console.error('MongoDB connection failed. Aborting image migration.');
    process.exit(1);
  }

  const products = await Product.find({}).lean();
  console.log(`Found ${products.length} products in MongoDB.`);

  let updatedCount = 0;
  let totalBytesBefore = 0;
  let totalBytesAfter = 0;

  for (const prod of products) {
    const rawPrimary = prod.image || prod.media?.primary_image || '';
    let newPath = rawPrimary;

    if (rawPrimary.startsWith('data:image/')) {
      newPath = await saveProductImageToDisk(rawPrimary, prod.product_id);
    } else {
      const existingFile = resolveImageFilePath(rawPrimary);
      if (existingFile && !existingFile.toLowerCase().endsWith('.webp')) {
        const origBuffer = await fs.promises.readFile(existingFile);
        totalBytesBefore += origBuffer.length;
        const webpBuffer = await convertBufferToWebp(origBuffer);
        totalBytesAfter += webpBuffer.length;

        const hash = crypto.createHash('sha1').update(webpBuffer).digest('hex').slice(0, 10);
        const fileName = `product-${prod.product_id}-${hash}.webp`;
        if (!fs.existsSync(PRODUCT_UPLOADS_DIR)) {
          fs.mkdirSync(PRODUCT_UPLOADS_DIR, { recursive: true });
        }
        const destPath = path.join(PRODUCT_UPLOADS_DIR, fileName);
        await fs.promises.writeFile(destPath, webpBuffer);
        newPath = `/uploads/products/${fileName}`;

        if (existingFile !== destPath && fs.existsSync(existingFile)) {
          await fs.promises.unlink(existingFile);
        }
      } else if (existingFile) {
        const stat = await fs.promises.stat(existingFile);
        totalBytesBefore += stat.size;
        totalBytesAfter += stat.size;
      }
    }

    if (newPath && prod.image !== newPath) {
      await Product.updateOne(
        { _id: prod._id },
        {
          $set: {
            image: newPath,
            'media.primary_image': newPath,
            'media.gallery': [newPath],
          },
        }
      );
      updatedCount++;
      console.log(`  Converted product #${prod.product_id} (${prod.product_name}) -> ${newPath}`);
    }
  }

  console.log(
    `WebP migration complete. Updated ${updatedCount} products. Total disk image bytes: ${totalBytesBefore} -> ${totalBytesAfter}`
  );
  await mongoose.disconnect();
}

migrate().catch((err) => {
  console.error('Migration error:', err);
  process.exit(1);
});
