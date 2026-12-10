import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
import Product from '../models/Product.js';
import { formatProductResponse } from '../data/dataStore.js';

dotenv.config();

export const EMBEDDING_MODEL_NAME = 'text-embedding-004';
export const EMBEDDING_DIMENSION = 768;

let genAI = null;

function getGenAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    return null;
  }
  if (!genAI) {
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

/**
 * Deterministic fallback embedding generator (768 dimensions)
 * Used when GEMINI_API_KEY is not yet supplied or in offline test environments.
 */
function generateDeterministicFallbackEmbedding(text) {
  const vector = new Array(EMBEDDING_DIMENSION).fill(0);
  const words = (text || '').toLowerCase().match(/\w+/g) || ['empty'];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    let hash = 0;
    for (let c = 0; c < word.length; c++) {
      hash = (hash << 5) - hash + word.charCodeAt(c);
      hash |= 0;
    }
    const idx = Math.abs(hash) % EMBEDDING_DIMENSION;
    vector[idx] += 1 / (i + 1);
  }

  // L2 normalize
  let norm = 0;
  for (let i = 0; i < EMBEDDING_DIMENSION; i++) {
    norm += vector[i] * vector[i];
  }
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < EMBEDDING_DIMENSION; i++) {
    vector[i] = parseFloat((vector[i] / norm).toFixed(6));
  }

  return vector;
}

/**
 * Generate a 768-dimensional vector embedding for a single text chunk
 */
export async function generateEmbedding(text) {
  const cleanText = (text || '').trim();
  if (!cleanText) {
    return new Array(EMBEDDING_DIMENSION).fill(0);
  }

  const client = getGenAIClient();
  if (!client) {
    console.warn('[AI Service] GEMINI_API_KEY not found in environment. Using deterministic fallback embedding.');
    return generateDeterministicFallbackEmbedding(cleanText);
  }

  try {
    const model = client.getGenerativeModel({ model: EMBEDDING_MODEL_NAME });
    const result = await model.embedContent(cleanText);
    const values = result?.embedding?.values;
    if (Array.isArray(values) && values.length > 0) {
      return values;
    }
    throw new Error('No embedding values returned by Gemini API.');
  } catch (error) {
    console.warn(`[AI Service] Gemini embedContent notice (${error.message}). Falling back to local vector generation.`);
    return generateDeterministicFallbackEmbedding(cleanText);
  }
}

/**
 * Generate embeddings for multiple texts sequentially or in batches
 */
export async function generateBatchEmbeddings(texts = []) {
  const results = [];
  for (const t of texts) {
    const vec = await generateEmbedding(t);
    results.push(vec);
  }
  return results;
}

/**
 * Compute Cosine Similarity between two numerical vectors:
 * similarity = (A . B) / (||A|| * ||B||)
 */
export function cosineSimilarity(vecA = [], vecB = []) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecB.length === 0) {
    return 0;
  }
  const len = Math.min(vecA.length, vecB.length);
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < len; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Perform semantic similarity search across the MongoDB catalog.
 * First tries native MongoDB Atlas $vectorSearch; falls back to in-memory cosine ranking.
 * ALWAYS strips cost_price to guarantee strict merchant privacy.
 */
export async function searchSimilarProducts({
  queryText = '',
  queryVector = null,
  limit = 8,
  minScore = 0.1,
  category = '',
  gender = 'Men',
} = {}) {
  // 1. Resolve query vector
  const targetVector = queryVector || (await generateEmbedding(queryText));

  // 2. Attempt MongoDB Atlas $vectorSearch aggregation if configured
  try {
    const vectorSearchPipeline = [
      {
        $vectorSearch: {
          index: 'vector_index',
          path: 'ai_metadata.embedding',
          queryVector: targetVector,
          numCandidates: 100,
          limit: limit * 2,
          filter: {
            status: { $eq: 'active' },
          },
        },
      },
      {
        $project: {
          cost_price: 0,
          'pricing.cost_price': 0,
          __v: 0,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ];

    if (category) {
      vectorSearchPipeline.push({
        $match: {
          $or: [
            { category: new RegExp(category, 'i') },
            { 'taxonomy.category': new RegExp(category, 'i') },
          ],
        },
      });
    }

    const atlasResults = await Product.aggregate(vectorSearchPipeline);
    if (Array.isArray(atlasResults) && atlasResults.length > 0) {
      return atlasResults
        .filter((p) => (p.score || 0) >= minScore && (p.stock || 0) > 0)
        .slice(0, limit)
        .map(formatProductResponse);
    }
  } catch (err) {
    // Expected fallback if Atlas Vector Search Index is not yet created in the Atlas Cloud Console
    // console.info('[AI Search] Atlas $vectorSearch index not active, using in-memory cosine fallback.');
  }

  // 3. Fallback: Exact In-Memory Vector Search over Active Catalog
  const filter = {
    status: 'active',
    stock: { $gt: 0 },
  };
  if (category) {
    filter.$or = [
      { category: new RegExp(category, 'i') },
      { 'taxonomy.category': new RegExp(category, 'i') },
    ];
  }

  const candidates = await Product.find(filter)
    .select('-cost_price -pricing.cost_price -__v')
    .lean();

  const scored = candidates
    .map((doc) => {
      const docVector = doc.ai_metadata?.embedding || [];
      const similarity = cosineSimilarity(targetVector, docVector);
      return {
        ...formatProductResponse(doc),
        similarity: parseFloat(similarity.toFixed(4)),
      };
    })
    .filter((item) => item.similarity >= minScore)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);

  return scored;
}

export default {
  generateEmbedding,
  generateBatchEmbeddings,
  cosineSimilarity,
  searchSimilarProducts,
  EMBEDDING_MODEL_NAME,
  EMBEDDING_DIMENSION,
};
