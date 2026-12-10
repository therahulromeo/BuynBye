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

// Color dictionary
const COLOR_KEYWORDS = [
  { match: /pink/i, name: 'Pink' },
  { match: /maroon/i, name: 'Maroon' },
  { match: /navy blue/i, name: 'Navy Blue' },
  { match: /royal blue/i, name: 'Royal Blue' },
  { match: /blue/i, name: 'Blue' },
  { match: /white/i, name: 'White' },
  { match: /black/i, name: 'Black' },
  { match: /charcoal grey|grey|gray/i, name: 'Charcoal Grey' },
  { match: /beige/i, name: 'Beige' },
  { match: /khaki/i, name: 'Khaki' },
  { match: /olive green|green/i, name: 'Olive Green' },
  { match: /brown/i, name: 'Brown' },
];

function deriveAttributes(doc) {
  const title = doc.product_name || '';
  const desc = doc.descriptions || '';
  const base = doc.base || 'Shirt';
  const type = doc.type || 'Casual Shirt';

  // 1. Resolve Sleeve
  let resolvedSleeve = 'N/A';
  if (base === 'Shirt' || base === 'T-Shirts') {
    if (/full sleeve/i.test(title)) resolvedSleeve = 'Full Sleeve';
    else if (/half sleeve/i.test(title)) resolvedSleeve = 'Half Sleeve';
    else if (/sleeveless/i.test(title)) resolvedSleeve = 'Sleeveless';
    else if (doc.sleeve_type && doc.sleeve_type !== doc.type && doc.sleeve_type !== 'Other' && doc.sleeve_type !== 'Jeans' && doc.sleeve_type !== 'Cotton' && doc.sleeve_type !== 'Oversized' && doc.sleeve_type !== 'Watches') {
      resolvedSleeve = doc.sleeve_type;
    } else if (doc.sleeves && doc.sleeves !== doc.type && doc.sleeves !== 'Casual Shirt' && doc.sleeves !== 'Other' && doc.sleeves !== 'Jeans' && doc.sleeves !== 'Cotton' && doc.sleeves !== 'Oversized' && doc.sleeves !== 'Watches') {
      resolvedSleeve = doc.sleeves;
    } else {
      resolvedSleeve = base === 'Shirt' ? 'Full Sleeve' : 'Half Sleeve';
    }
  }

  // 2. Resolve Color
  let resolvedColor = doc.color || (doc.colors && doc.colors[0]) || '';
  if (!resolvedColor) {
    for (const ck of COLOR_KEYWORDS) {
      if (ck.match.test(title)) {
        resolvedColor = ck.name;
        break;
      }
    }
  }
  if (!resolvedColor) resolvedColor = 'Classic';

  // 3. Resolve Fabric
  let resolvedFabric = '100% Cotton';
  if (/leather/i.test(title)) resolvedFabric = 'Genuine Leather & Stainless Steel';
  else if (/watch|analog/i.test(title)) resolvedFabric = 'Stainless Steel';
  else if (/jean|denim/i.test(title) || type === 'Jeans') resolvedFabric = 'Denim Cotton';
  else if (/track|jogger/i.test(title)) resolvedFabric = 'Cotton Poly Blend';
  else if (/pure cotton|cotton/i.test(title) || type === 'Cotton') resolvedFabric = '100% Pure Cotton';
  else if (base === 'Shirt') resolvedFabric = '100% Premium Cotton';
  else if (base === 'T-Shirts') resolvedFabric = '100% Combed Cotton';

  // 4. Resolve Fit
  let resolvedFit = 'Regular Fit';
  if (/baggy/i.test(title)) resolvedFit = 'Baggy Fit';
  else if (/oversized/i.test(title) || type === 'Oversized') resolvedFit = 'Oversized Fit';
  else if (/slim/i.test(title) || type === 'Formal Shirt') resolvedFit = 'Slim Fit';
  else if (/track/i.test(title)) resolvedFit = 'Relaxed Fit';
  else if (base === 'Accessories') resolvedFit = 'Standard';

  // 5. Resolve Pattern
  let resolvedPattern = 'Solid';
  if (/cargo/i.test(title)) resolvedPattern = 'Cargo / Utility';
  else if (/check|plaid/i.test(title)) resolvedPattern = 'Checked';
  else if (/stripe/i.test(title)) resolvedPattern = 'Striped';
  else if (/print/i.test(title)) resolvedPattern = 'Printed';
  else if (/washed/i.test(title) || type === 'Jeans') resolvedPattern = 'Solid / Washed';
  else if (base === 'Accessories') resolvedPattern = 'Classic Analog';

  // 6. Resolve Collar / Style
  let resolvedCollar = 'Spread Collar';
  if (base === 'T-Shirts') resolvedCollar = 'Round Neck';
  else if (type === 'Polo') resolvedCollar = 'Polo Collar';
  else if (base === 'Pants' || base === 'Accessories') resolvedCollar = 'N/A';

  // 7. Resolve Occasion
  let resolvedOccasion = ['Casual', 'Weekend'];
  if (type === 'Formal Shirt' || /formal/i.test(title)) {
    resolvedOccasion = ['Formal', 'Business', 'Office'];
  } else if (/track/i.test(title)) {
    resolvedOccasion = ['Casual', 'Loungewear', 'Gym / Active'];
  } else if (base === 'Accessories') {
    resolvedOccasion = ['Formal', 'Casual', 'Everyday'];
  } else if (/oversized|baggy/i.test(title)) {
    resolvedOccasion = ['Casual', 'Streetwear', 'Weekend'];
  }

  // 8. Content Highlights
  const highlights = [];
  if (resolvedFabric !== 'N/A') highlights.push(resolvedFabric);
  if (resolvedFit !== 'Standard') highlights.push(`${resolvedFit} tailoring`);
  if (resolvedSleeve !== 'N/A') highlights.push(`${resolvedSleeve} styling`);
  if (resolvedPattern && resolvedPattern !== 'Solid') highlights.push(resolvedPattern);
  highlights.push('Tailored for maximum all-day comfort');

  // 9. Searchable Summary for Embeddings & RAG
  const summaryParts = [
    title,
    'Men',
    base,
    type,
    `Color: ${resolvedColor}`,
    `Fabric: ${resolvedFabric}`,
    `Fit: ${resolvedFit}`,
    resolvedSleeve !== 'N/A' ? `Sleeve: ${resolvedSleeve}` : null,
    resolvedCollar !== 'N/A' ? `Collar: ${resolvedCollar}` : null,
    `Occasions: ${resolvedOccasion.join(', ')}`,
  ].filter(Boolean);

  const searchableSummary = summaryParts.join(' | ');

  // 10. Tags for Hybrid Search
  const tags = [
    'men',
    base.toLowerCase(),
    type.toLowerCase(),
    resolvedColor.toLowerCase(),
    resolvedFit.toLowerCase().replace(' fit', ''),
    resolvedPattern.toLowerCase().split('/')[0].trim(),
  ];
  if (resolvedSleeve !== 'N/A') tags.push(resolvedSleeve.toLowerCase());
  resolvedOccasion.forEach((occ) => tags.push(occ.toLowerCase()));

  return {
    resolvedSleeve,
    resolvedColor,
    resolvedFabric,
    resolvedFit,
    resolvedPattern,
    resolvedCollar,
    resolvedOccasion,
    highlights,
    searchableSummary,
    tags: Array.from(new Set(tags)),
  };
}

async function runMigration() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('[Migration Error] No MONGODB_URI found in environment variables.');
    process.exit(1);
  }

  console.log('='.repeat(60));
  console.log('🚀 BUY & BYE – AI INTEGRATION: PHASE 1 MIGRATION');
  console.log('   Target: MongoDB Products Collection Enrichment');
  console.log('='.repeat(60));

  try {
    console.log(`[Phase 1] Connecting to MongoDB: ${uri.replace(/:([^:@]{3})[^:@]*@/, ':***@')} ...`);
    await mongoose.connect(uri, {
      dbName: 'buyandbye',
      serverSelectionTimeoutMS: 8000,
    });
    console.log('[Phase 1] MongoDB connected successfully.');

    const db = mongoose.connection.db;
    const productsCollection = db.collection('products');

    // 1. Snapshot Backup
    const rawProducts = await productsCollection.find({}).toArray();
    console.log(`[Phase 1] Found ${rawProducts.length} total products in database.`);

    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }
    const backupFilePath = path.join(BACKUP_DIR, 'backup_products_pre_ai_phase1.json');
    fs.writeFileSync(backupFilePath, JSON.stringify(rawProducts, null, 2), 'utf8');
    console.log(`[Phase 1] Created pre-migration backup at: ${backupFilePath}`);

    // 2. Perform Non-Destructive In-Place Enrichment
    console.log('[Phase 1] Commencing non-destructive $set enrichment...');
    let updatedCount = 0;

    for (const doc of rawProducts) {
      const derived = deriveAttributes(doc);

      const updatePayload = {
        $set: {
          // Fix legacy fields for complete backward compatibility
          sleeves: derived.resolvedSleeve,
          sleeve_type: derived.resolvedSleeve,
          shirt_type: doc.type || 'Casual Shirt',
          color: derived.resolvedColor,
          colors: doc.colors && doc.colors.length ? doc.colors : [derived.resolvedColor],

          // Structured Modern Taxonomy
          taxonomy: {
            gender: 'Men',
            base: doc.base || 'Shirt',
            base_id: doc.parent_category_id || doc.category_id || 1,
            type: doc.type || 'Casual Shirt',
            type_id: doc.type_id || 1,
          },

          // Structured Fashion Attributes
          attributes: {
            color: derived.resolvedColor,
            colors: doc.colors && doc.colors.length ? doc.colors : [derived.resolvedColor],
            fabric: derived.resolvedFabric,
            fit: derived.resolvedFit,
            pattern: derived.resolvedPattern,
            sleeve_type: derived.resolvedSleeve,
            collar_style: derived.resolvedCollar,
            occasion: derived.resolvedOccasion,
          },

          // Structured Inventory Container
          inventory: {
            stock: doc.stock !== undefined ? doc.stock : 0,
            min_stock: doc.min_stock !== undefined ? doc.min_stock : 5,
            status: doc.status || 'active',
            sizes: doc.sizes || (doc.size ? [doc.size] : []),
            size_stock: doc.size_stock || {},
          },

          // Structured Pricing Container
          pricing: {
            price: doc.price || 0,
            original_price: doc.original_price || null,
            cost_price: doc.cost_price || 0,
            currency: 'INR',
          },

          // Structured Media Container
          media: {
            primary_image: doc.image || '',
            gallery: doc.image ? [doc.image] : [],
          },

          // Structured Content
          content: {
            short_description: doc.descriptions || `${doc.product_name} - ${derived.resolvedFabric} with ${derived.resolvedFit}.`,
            long_description: doc.descriptions || `${doc.product_name} crafted from ${derived.resolvedFabric}. Features ${derived.resolvedFit} with ${derived.resolvedSleeve} styling, perfect for ${derived.resolvedOccasion.join(' and ')}.`,
            highlights: derived.highlights,
            care_instructions: 'Machine wash cold with like colors. Do not bleach. Tumble dry low.',
          },

          // Structured AI Metadata
          ai_metadata: {
            searchable_summary: derived.searchableSummary,
            embedding_version: 'v1.0',
            embedding_updated_at: new Date(),
            tags: derived.tags,
          },
        },
      };

      await productsCollection.updateOne({ _id: doc._id }, updatePayload);
      updatedCount++;
      console.log(`  ✓ Product #${doc.product_id} enriched: "${doc.product_name}" -> Sleeve: "${derived.resolvedSleeve}", Color: "${derived.resolvedColor}", Fabric: "${derived.resolvedFabric}", Fit: "${derived.resolvedFit}"`);
    }

    console.log(`[Phase 1] Successfully enriched ${updatedCount} products in MongoDB.`);

    // 3. Local store.json synchronization if file exists
    if (fs.existsSync(STORE_JSON_PATH)) {
      try {
        const storeData = JSON.parse(fs.readFileSync(STORE_JSON_PATH, 'utf8'));
        if (Array.isArray(storeData.products) && storeData.products.length > 0) {
          storeData.products = storeData.products.map((p) => {
            const derived = deriveAttributes(p);
            return {
              ...p,
              sleeves: derived.resolvedSleeve,
              sleeve_type: derived.resolvedSleeve,
              color: derived.resolvedColor,
              colors: [derived.resolvedColor],
              taxonomy: {
                gender: 'Men',
                base: p.base || 'Shirt',
                base_id: p.parent_category_id || 1,
                type: p.type || 'Casual Shirt',
                type_id: p.type_id || 1,
              },
              attributes: {
                color: derived.resolvedColor,
                colors: [derived.resolvedColor],
                fabric: derived.resolvedFabric,
                fit: derived.resolvedFit,
                pattern: derived.resolvedPattern,
                sleeve_type: derived.resolvedSleeve,
                collar_style: derived.resolvedCollar,
                occasion: derived.resolvedOccasion,
              },
            };
          });
          fs.writeFileSync(STORE_JSON_PATH, JSON.stringify(storeData, null, 2), 'utf8');
          console.log('[Phase 1] Synchronized store.json with enriched schema.');
        }
      } catch (err) {
        console.warn('[Phase 1 Notice] store.json sync note:', err.message);
      }
    }

    console.log('='.repeat(60));
    console.log('🎉 PHASE 1 AI PRODUCT DATA PREPARATION COMPLETED SUCCESSFULLY!');
    console.log('   All legacy root fields preserved.');
    console.log('   Corrupted sleeves values remediated.');
    console.log('   Rich AI attributes, taxonomy, and search metadata added.');
    console.log('='.repeat(60));

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('[Phase 1 Migration Error]', error);
    process.exit(1);
  }
}

runMigration();

