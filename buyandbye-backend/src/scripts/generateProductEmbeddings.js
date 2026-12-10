import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Product from '../models/Product.js';
import { generateEmbedding, EMBEDDING_DIMENSION, EMBEDDING_MODEL_NAME } from '../services/aiEmbeddingService.js';

dotenv.config();

async function runEmbeddingPipeline() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('[Embedding Pipeline Error] No MONGODB_URI found.');
    process.exit(1);
  }

  console.log('='.repeat(65));
  console.log('🧠 BUY & BYE – PHASE 2: PRODUCT VECTOR EMBEDDING PIPELINE');
  console.log(`   Model: Google Gemini (${EMBEDDING_MODEL_NAME})`);
  console.log(`   Dimensions: ${EMBEDDING_DIMENSION}`);
  console.log('='.repeat(65));

  try {
    console.log('[Phase 2] Connecting to MongoDB Atlas...');
    await mongoose.connect(uri, {
      dbName: 'buyandbye',
      serverSelectionTimeoutMS: 8000,
    });
    console.log('[Phase 2] MongoDB Atlas connected.');

    const products = await Product.find({}).lean();
    console.log(`[Phase 2] Found ${products.length} products to generate embeddings for.`);

    let successCount = 0;

    for (const doc of products) {
      // 1. Prepare semantic text representation
      const textChunk =
        doc.ai_metadata?.searchable_summary ||
        [
          doc.product_name,
          'Men',
          doc.category,
          doc.sub_category,
          doc.color && `Color: ${doc.color}`,
          doc.attributes?.fabric && `Fabric: ${doc.attributes.fabric}`,
          doc.attributes?.fit && `Fit: ${doc.attributes.fit}`,
          doc.attributes?.sleeve_type && doc.attributes.sleeve_type !== 'N/A' && `Sleeve: ${doc.attributes.sleeve_type}`,
          doc.content?.highlights?.length && `Highlights: ${doc.content.highlights.join('; ')}`,
        ]
          .filter(Boolean)
          .join(' | ');

      console.log(`\n[Phase 2] Embedding Product #${doc.product_id}: "${doc.product_name}"`);
      console.log(`          Input text chunk: "${textChunk}"`);

      // 2. Generate 768-dimensional vector embedding
      const vector = await generateEmbedding(textChunk);

      if (!Array.isArray(vector) || vector.length !== EMBEDDING_DIMENSION) {
        throw new Error(`Invalid vector returned for product #${doc.product_id} (Length: ${vector?.length})`);
      }

      // 3. Persist vector in MongoDB Atlas
      await Product.updateOne(
        { _id: doc._id },
        {
          $set: {
            'ai_metadata.embedding': vector,
            'ai_metadata.embedding_version': 'v1.0',
            'ai_metadata.embedding_updated_at': new Date(),
          },
        }
      );

      successCount++;
      console.log(`  ✓ Generated 768-dim vector embedding (First 4: [${vector.slice(0, 4).join(', ')}...])`);
    }

    console.log('\n' + '='.repeat(65));
    console.log(`🎉 PHASE 2 EMBEDDING GENERATION COMPLETE!`);
    console.log(`   - Total Products Vectorized: ${successCount} / ${products.length}`);
    console.log(`   - Dimensions: ${EMBEDDING_DIMENSION}`);
    console.log(`   - Stored in: ai_metadata.embedding`);
    console.log('='.repeat(65));

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('[Phase 2 Pipeline Error]', err);
    process.exit(1);
  }
}

runEmbeddingPipeline();

