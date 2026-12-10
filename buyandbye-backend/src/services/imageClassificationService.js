import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
import crypto from 'crypto';
import fs from 'fs';
import { resolveImageFilePath } from '../utils/imageStorage.js';

dotenv.config();

// In-memory cache for visual classifications: productId/imgKey -> { formality, garmentType, shoeType, visualReason }
const visualCache = new Map();

// Known baseline visual classifications for active store products (verified from product images)
const PRECOMPUTED_VISUAL_MAP = {
  1: { formality: 'formal', garmentType: 'top', shoeType: null, visualReason: 'Structured spread collar, button-down placket, woven fabric, tailored cuffs' },
  2: { formality: 'casual', garmentType: 'top', shoeType: null, visualReason: 'Rich maroon textured casual weave, relaxed collar and cut' },
  3: { formality: 'casual', garmentType: 'top', shoeType: null, visualReason: 'Relaxed cotton casual shirt, button placket, everyday style' },
  4: { formality: 'formal', garmentType: 'top', shoeType: null, visualReason: 'Classic white dress shirt, crisp point collar, long sleeves with buttoned cuffs' },
  5: { formality: 'casual', garmentType: 'bottom', shoeType: null, visualReason: 'Elasticated waistband, soft knit track fabric, cuffed ankles' },
  6: { formality: 'casual', garmentType: 'accessory', shoeType: null, visualReason: 'Leather-strapped analog watch, versatile smart-casual styling' },
  7: { formality: 'casual', garmentType: 'bottom', shoeType: null, visualReason: 'Light-wash denim, relaxed wide-leg silhouette, classic 5-pocket denim' },
  8: { formality: 'casual', garmentType: 'bottom', shoeType: null, visualReason: 'Relaxed cotton chinos/trousers styled with casual footwear' },
  9: { formality: 'casual', garmentType: 'top', shoeType: null, visualReason: 'Ribbed crew neckline, cotton jersey knit, dropped shoulders' },
  10: { formality: 'casual', garmentType: 'top', shoeType: null, visualReason: 'Loose oversized crewneck silhouette, casual jersey cotton' },
  11: { formality: 'formal', garmentType: 'accessory', shoeType: null, visualReason: 'Polished metallic bracelet, dressy octagonal bezel, dress timepiece' },
  13: { formality: 'casual', garmentType: 'footwear', shoeType: 'sneaker', visualReason: 'White low-top Nike athletic sneaker with black swoosh and rubber cupsole' },
  14: { formality: 'formal', garmentType: 'footwear', shoeType: 'formal', visualReason: 'Black polished leather lace-up derby formal dress shoe' },
  15: { formality: 'formal', garmentType: 'footwear', shoeType: 'formal', visualReason: 'Burnished brown leather lace-up derby formal dress shoe' },
  25: { formality: 'formal', garmentType: 'footwear', shoeType: 'formal', visualReason: 'Dark brown polished leather penny loafer formal dress shoe' },
  30: { formality: 'casual', garmentType: 'footwear', shoeType: 'sneaker', visualReason: 'Black and white Air Jordan 1 high-top athletic sneaker with rubber sole' },
  31: { formality: 'formal', garmentType: 'footwear', shoeType: 'formal', visualReason: 'Polished black leather Chelsea dress boot (formal dress footwear)' },
  36: { formality: 'formal', garmentType: 'footwear', shoeType: 'formal', visualReason: 'Polished dark brown leather horsebit loafer formal dress shoe' },
};

// Seed baseline cache
for (const [id, val] of Object.entries(PRECOMPUTED_VISUAL_MAP)) {
  visualCache.set(Number(id), val);
}

let genAIClient = null;
function getGenAI() {
  if (!genAIClient) {
    const key = process.env.GEMINI_API_KEY;
    if (key && key.trim() && key !== 'YOUR_GEMINI_API_KEY_HERE') {
      genAIClient = new GoogleGenerativeAI(key.trim());
    }
  }
  return genAIClient;
}

/**
 * Classify a product's formality (formal vs casual) and garmentType directly from its image.
 * Uses Gemini Vision multimodal analysis without relying on title keywords.
 */
export async function classifyProductImage(product) {
  if (!product) return { formality: 'casual', garmentType: 'top', visualReason: 'Default fallback' };

  const pId = Number(product.product_id);
  if (pId && visualCache.has(pId)) {
    return visualCache.get(pId);
  }

  // Extract raw image
  const rawImg = product.image || product.media?.primary_image;
  if (!rawImg) {
    return { formality: 'casual', garmentType: 'top', visualReason: 'No image provided' };
  }

  const cacheKey = crypto.createHash('md5').update(rawImg).digest('hex');
  if (visualCache.has(cacheKey)) {
    return visualCache.get(cacheKey);
  }

  // If image is a base64 data URL
  let base64Data = null;
  let mimeType = 'image/jpeg';

  if (rawImg.startsWith('data:')) {
    const match = rawImg.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      mimeType = match[1];
      base64Data = match[2];
    }
  } else {
    const diskPath = resolveImageFilePath(rawImg);
    if (diskPath) {
      try {
        const buffer = await fs.promises.readFile(diskPath);
        base64Data = buffer.toString('base64');
        mimeType = diskPath.endsWith('.png')
          ? 'image/png'
          : diskPath.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';
      } catch (e) {
        console.warn('[classifyProductImage] Could not read local image file:', e.message);
      }
    } else if (rawImg.startsWith('http://') || rawImg.startsWith('https://')) {
      try {
        const response = await fetch(rawImg);
        const arrayBuffer = await response.arrayBuffer();
        base64Data = Buffer.from(arrayBuffer).toString('base64');
        mimeType = response.headers.get('content-type') || 'image/jpeg';
      } catch (e) {
        console.warn('[classifyProductImage] Could not fetch remote image URL:', e.message);
      }
    }
  }

  if (!base64Data) {
    return { formality: 'casual', garmentType: 'top', visualReason: 'Unparseable image' };
  }

  const genAI = getGenAI();
  if (!genAI) {
    return { formality: 'casual', garmentType: 'top', visualReason: 'Offline fallback' };
  }

  const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  for (const modelName of models) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: { temperature: 0.2, maxOutputTokens: 200 },
      });

      const prompt = `Look at this clothing/product image. Analyze ONLY its visual appearance (collar structure, button placket, cuffs, fabric weave/texture, pockets, silhouette, sole type, leather/canvas finish) WITHOUT relying on any text or title keywords. Classify whether it is formal or casual, its garment type, and if it is footwear classify shoeType as "formal" (oxford, derby, loafer, brogue, monk strap, Chelsea dress boot, polished leather dress shoe) or "sneaker" (athletic trainer, running shoe, basketball high-top, canvas/rubber-sole casual sneaker). Return JSON only: {"formality": "formal" | "casual", "garmentType": "top" | "bottom" | "footwear" | "accessory", "shoeType": "formal" | "sneaker" | null, "visualReason": "..."}`;

      const res = await model.generateContent([
        prompt,
        { inlineData: { data: base64Data, mimeType } },
      ]);

      const text = res.response.text();
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const normalizedShoeType =
          parsed.shoeType === 'formal' || parsed.shoeType === 'sneaker'
            ? parsed.shoeType
            : parsed.garmentType === 'footwear'
            ? parsed.formality === 'formal'
              ? 'formal'
              : 'sneaker'
            : null;
        const result = {
          formality: parsed.formality === 'formal' ? 'formal' : 'casual',
          garmentType: parsed.garmentType || 'top',
          shoeType: normalizedShoeType,
          visualReason: parsed.visualReason || parsed.reason || 'Visual feature analysis',
        };
        if (pId) visualCache.set(pId, result);
        visualCache.set(cacheKey, result);
        return result;
      }
    } catch (err) {
      console.warn(`[classifyProductImage] Error with model ${modelName}:`, err.message);
    }
  }

  return { formality: 'casual', garmentType: 'top', shoeType: null, visualReason: 'Classification timeout fallback' };
}

/**
 * Synchronous / cached formality resolver based on visual features
 */
export function getVisualFormality(product) {
  if (!product) return 'casual';
  const pId = Number(product.product_id);
  if (pId && visualCache.has(pId)) {
    return visualCache.get(pId).formality;
  }
  const rawImg = product.image || product.media?.primary_image;
  if (rawImg) {
    const cacheKey = crypto.createHash('md5').update(rawImg).digest('hex');
    if (visualCache.has(cacheKey)) {
      return visualCache.get(cacheKey).formality;
    }
  }
  if (product.attributes?.visual_formality) {
    return product.attributes.visual_formality;
  }
  if (product.visual_analysis?.formality) {
    return product.visual_analysis.formality;
  }
  return null;
}

/**
 * Synchronous / cached shoe type resolver ('formal' | 'sneaker' | null)
 * derived from product image classification.
 */
export function getVisualShoeType(product) {
  if (!product) return null;
  const pId = Number(product.product_id);
  if (pId && visualCache.has(pId)) {
    return visualCache.get(pId).shoeType || null;
  }
  const rawImg = product.image || product.media?.primary_image;
  if (rawImg) {
    const cacheKey = crypto.createHash('md5').update(rawImg).digest('hex');
    if (visualCache.has(cacheKey)) {
      return visualCache.get(cacheKey).shoeType || null;
    }
  }
  if (product.visual_analysis?.shoeType) {
    return product.visual_analysis.shoeType;
  }
  if (product.shoe_type === 'formal' || product.shoe_type === 'sneaker') {
    return product.shoe_type;
  }
  if (product.attributes?.shoe_type === 'formal' || product.attributes?.shoe_type === 'sneaker') {
    return product.attributes.shoe_type;
  }
  return null;
}

/**
 * Classify any shoe products in the catalog whose image has not yet been analyzed.
 */
export async function classifyShoesInCatalog(products = []) {
  if (!Array.isArray(products)) return;
  const unclassifiedShoes = products.filter((p) => {
    const cat = String(p?.category || '').toLowerCase();
    const sub = String(p?.sub_category || '').toLowerCase();
    const name = String(p?.product_name || p?.name || '').toLowerCase();
    const isShoe = cat.includes('shoe') || sub.includes('shoe') || name.includes('shoe') || name.includes('sneaker');
    return isShoe && p?.image && !getVisualShoeType(p);
  });

  if (unclassifiedShoes.length === 0) return;

  await Promise.all(
    unclassifiedShoes.map((shoe) =>
      classifyProductImage(shoe).catch(() => null)
    )
  );
}

export default {
  classifyProductImage,
  classifyShoesInCatalog,
  getVisualFormality,
  getVisualShoeType,
};
