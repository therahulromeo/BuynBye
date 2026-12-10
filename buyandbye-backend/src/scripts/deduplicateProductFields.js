import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKUP_DIR = path.resolve(__dirname, '../../data');
const STORE_JSON_PATH = path.resolve(__dirname, '../../data/store.json');

async function runDeduplication() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('[Dedup Error] No MONGODB_URI found in environment variables.');
    process.exit(1);
  }

  console.log('='.repeat(60));
  console.log('🧹 BUY & BYE – SCHEMA DEDUPLICATION');
  console.log('   1. Color: Keep single "color" string, remove duplicate "colors"');
  console.log('   2. Taxonomy: Rename "base" -> "category" and "type" -> "sub_category"');
  console.log('='.repeat(60));

  try {
    console.log(`[Dedup] Connecting to MongoDB...`);
    await mongoose.connect(uri, {
      dbName: 'buyandbye',
      serverSelectionTimeoutMS: 8000,
    });
    console.log('[Dedup] MongoDB connected successfully.');

    const db = mongoose.connection.db;
    const productsCollection = db.collection('products');

    const products = await productsCollection.find({}).toArray();
    console.log(`[Dedup] Found ${products.length} products to process.`);

    // 1. Snapshot Backup
    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }
    const backupFilePath = path.join(BACKUP_DIR, 'backup_products_pre_dedup.json');
    fs.writeFileSync(backupFilePath, JSON.stringify(products, null, 2), 'utf8');
    console.log(`[Dedup] Pre-dedup backup saved to: ${backupFilePath}`);

    // 2. Perform Clean Deduplication & Renaming
    for (const doc of products) {
      const resolvedCategory = doc.category || doc.base || doc.category_name || 'Shirt';
      const resolvedSubCategory = doc.sub_category || doc.type || doc.shirt_type || 'Casual Shirt';
      const resolvedColor = doc.color || (doc.colors && doc.colors[0]) || '';

      const fabric = doc.attributes?.fabric || '100% Cotton';
      const fit = doc.attributes?.fit || 'Regular Fit';
      const sleeve = doc.attributes?.sleeve_type || doc.sleeve_type || doc.sleeves || 'N/A';
      const occasion = doc.attributes?.occasion || ['Casual', 'Weekend'];

      const summaryParts = [
        doc.product_name,
        'Men',
        resolvedCategory,
        resolvedSubCategory,
        resolvedColor && `Color: ${resolvedColor}`,
        `Fabric: ${fabric}`,
        `Fit: ${fit}`,
        sleeve !== 'N/A' && `Sleeve: ${sleeve}`,
        `Occasions: ${occasion.join(', ')}`,
      ].filter(Boolean);

      const updatePayload = {
        $set: {
          category: resolvedCategory,
          sub_category: resolvedSubCategory,
          color: resolvedColor,
          'taxonomy.gender': 'Men',
          'taxonomy.category': resolvedCategory,
          'taxonomy.category_id': doc.category_id || 1,
          'taxonomy.sub_category': resolvedSubCategory,
          'taxonomy.sub_category_id': doc.type_id || 1,
          'attributes.color': resolvedColor,
          'ai_metadata.searchable_summary': summaryParts.join(' | '),
          'ai_metadata.embedding_updated_at': new Date(),
        },
        $unset: {
          colors: '',
          'attributes.colors': '',
          base: '',
          type: '',
          shirt_type: '',
          parent_name: '',
          category_name: '',
          'taxonomy.base': '',
          'taxonomy.type': '',
        },
      };

      await productsCollection.updateOne({ _id: doc._id }, updatePayload);
      console.log(`  ✓ Product #${doc.product_id} (${doc.product_name}) -> Category: "${resolvedCategory}", SubCategory: "${resolvedSubCategory}", Color: "${resolvedColor}"`);
    }

    // 3. Local store.json synchronization if file exists
    if (fs.existsSync(STORE_JSON_PATH)) {
      try {
        const storeData = JSON.parse(fs.readFileSync(STORE_JSON_PATH, 'utf8'));
        if (Array.isArray(storeData.products) && storeData.products.length > 0) {
          storeData.products = storeData.products.map((p) => {
            const resolvedCategory = p.category || p.base || p.category_name || 'Shirt';
            const resolvedSubCategory = p.sub_category || p.type || p.shirt_type || 'Casual Shirt';
            const resolvedColor = p.color || (p.colors && p.colors[0]) || '';
            const copy = { ...p };
            delete copy.colors;
            delete copy.base;
            delete copy.type;
            delete copy.shirt_type;
            delete copy.parent_name;
            delete copy.category_name;
            return {
              ...copy,
              category: resolvedCategory,
              sub_category: resolvedSubCategory,
              color: resolvedColor,
            };
          });
          fs.writeFileSync(STORE_JSON_PATH, JSON.stringify(storeData, null, 2), 'utf8');
          console.log('[Dedup] Synchronized store.json with deduplicated fields.');
        }
      } catch (err) {
        console.warn('[Dedup Notice] store.json sync note:', err.message);
      }
    }

    console.log('='.repeat(60));
    console.log('🎉 DEDUPLICATION COMPLETE:');
    console.log('   - "color" is now the single primary color string (removed "colors")');
    console.log('   - "category" and "sub_category" are standardized (removed "base" and "type")');
    console.log('='.repeat(60));

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('[Dedup Error]', err);
    process.exit(1);
  }
}

runDeduplication();

