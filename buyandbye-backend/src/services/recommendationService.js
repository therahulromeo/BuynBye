import Product from '../models/Product.js';
import { formatProductResponse } from '../data/dataStore.js';
import { cosineSimilarity } from './aiEmbeddingService.js';

/**
 * Color harmony matrix for menswear outfit coordination
 */
const COLOR_HARMONY = {
  pink: ['black', 'charcoal grey', 'navy blue', 'white', 'beige', 'blue'],
  maroon: ['black', 'charcoal grey', 'white', 'beige', 'khaki', 'navy blue'],
  blue: ['white', 'black', 'charcoal grey', 'beige', 'khaki'],
  white: ['blue', 'black', 'charcoal grey', 'navy blue', 'maroon', 'khaki', 'pink'],
  black: ['white', 'charcoal grey', 'blue', 'pink', 'maroon', 'beige'],
  'charcoal grey': ['black', 'white', 'blue', 'pink', 'maroon'],
  beige: ['navy blue', 'white', 'black', 'maroon'],
  khaki: ['white', 'navy blue', 'black', 'maroon'],
};

/**
 * Return complementary products for a given product (cross-category outfit styling)
 * - If Shirt -> recommend Pants (Jeans/Chinos) + Accessories (Watch)
 * - If Pants -> recommend Shirt / T-Shirt + Accessories
 * - If Accessories -> recommend Shirt / T-Shirt + Pants
 * - If T-Shirts -> recommend Pants (Jeans/Track pants) + Accessories
 */
export async function getRecommendationsForProduct(productId, limit = 4) {
  const target = await Product.findOne({ product_id: Number(productId) }).lean();
  if (!target) return [];

  const targetCategory = (target.category || target.base || 'Shirt').toLowerCase();
  const targetColor = (target.color || '').toLowerCase();
  const targetOccasion = target.attributes?.occasion || ['Casual', 'Weekend'];
  const targetVector = target.ai_metadata?.embedding || [];

  // Determine complementary categories for complete outfit
  let complementCategories = [];
  if (targetCategory.includes('shirt')) {
    complementCategories = ['Pants', 'Accessories'];
  } else if (targetCategory.includes('pant')) {
    complementCategories = ['Shirt', 'T-Shirts', 'Accessories'];
  } else if (targetCategory.includes('accessor')) {
    complementCategories = ['Shirt', 'T-Shirts', 'Pants'];
  } else {
    complementCategories = ['Pants', 'Shirt', 'Accessories'];
  }

  // Fetch active candidates in complementary categories
  const candidates = await Product.find({
    product_id: { $ne: target.product_id },
    status: 'active',
    stock: { $gt: 0 },
    category: { $in: complementCategories },
  })
    .select('-cost_price -pricing.cost_price -__v')
    .lean();

  const harmonizedColors = COLOR_HARMONY[targetColor] || [];

  const scored = candidates.map((cand) => {
    let score = 0;
    const candColor = (cand.color || '').toLowerCase();
    const candOccasions = cand.attributes?.occasion || [];

    // 1. Vector similarity weight (35%)
    if (targetVector.length > 0 && cand.ai_metadata?.embedding?.length > 0) {
      const vecSim = cosineSimilarity(targetVector, cand.ai_metadata.embedding);
      score += Math.max(0, vecSim) * 0.35;
    }

    // 2. Color harmony match (25%)
    if (harmonizedColors.includes(candColor)) {
      score += 0.25;
    } else if (candColor === targetColor) {
      score += 0.1;
    }

    // 3. Occasion overlap match (25%)
    const occasionMatch = candOccasions.some((o) => targetOccasion.includes(o));
    if (occasionMatch) score += 0.25;

    // 4. Cross-category bonus (15%)
    const candCat = (cand.category || '').toLowerCase();
    if (candCat !== targetCategory) score += 0.15;

    // 5. Oversized pants rule: strictly don't prefer oversized pants for shirts; only for T-shirts and hoodies
    const candName = (cand.product_name || '').toLowerCase();
    const candSub = (cand.sub_category || '').toLowerCase();
    const isCandOversizedBottom = candName.includes('oversized') || candName.includes('track') || candSub.includes('track') || candSub.includes('oversized');
    const isCandShirt = candCat.includes('shirt') && !candName.includes('t-shirt') && !candName.includes('tee') && !candSub.includes('round') && !candSub.includes('polo') && !candSub.includes('oversized');

    const targetName = (target.product_name || '').toLowerCase();
    const targetSub = (target.sub_category || '').toLowerCase();
    const isTargetShirt = targetCategory.includes('shirt') && !targetName.includes('t-shirt') && !targetName.includes('tee') && !targetSub.includes('round') && !targetSub.includes('polo') && !targetSub.includes('oversized');
    const isTargetOversizedBottom = targetCategory.includes('pant') && (targetName.includes('oversized') || targetName.includes('track') || targetSub.includes('track') || targetSub.includes('oversized'));

    if (isTargetShirt && isCandOversizedBottom) {
      score -= 2.0;
    }
    if (isTargetOversizedBottom && isCandShirt) {
      score -= 2.0;
    }

    return {
      ...formatProductResponse(cand),
      recommendation_score: parseFloat(score.toFixed(3)),
    };
  });

  return scored
    .sort((a, b) => b.recommendation_score - a.recommendation_score)
    .slice(0, limit);
}

/**
 * Generate a complete 3-piece coordinated outfit based on occasion/style preference
 * Returns: { top, bottom, accessory, stylingTips }
 */
export async function generateOutfit({ occasion = 'Casual', preferredColor = '', budget = 2500 } = {}) {
  const occNorm = occasion.toLowerCase();

  // 1. Fetch best Top (Shirt or T-Shirt)
  const tops = await Product.find({
    category: { $in: ['Shirt', 'T-Shirts'] },
    status: 'active',
    stock: { $gt: 0 },
  })
    .select('-cost_price -pricing.cost_price -__v')
    .lean();

  let top = null;
  if (occNorm.includes('formal') || occNorm.includes('office') || occNorm.includes('business')) {
    top = tops.find((t) => t.sub_category === 'Formal Shirt') || tops[0];
  } else if (occNorm.includes('street') || occNorm.includes('party')) {
    top = tops.find((t) => t.sub_category === 'Oversized' || /cargo/i.test(t.product_name)) || tops[0];
  } else {
    top = tops.find((t) => t.sub_category === 'Casual Shirt' || t.sub_category === 'Round Neck') || tops[0];
  }

  // 2. Fetch best Bottom (Jeans, Cotton Chinos, Track Pants)
  const bottoms = await Product.find({
    category: 'Pants',
    status: 'active',
    stock: { $gt: 0 },
  })
    .select('-cost_price -pricing.cost_price -__v')
    .lean();

  let bottom = null;
  if (occNorm.includes('formal') || occNorm.includes('office')) {
    bottom = bottoms.find((b) => b.sub_category === 'Cotton') || bottoms[0];
  } else if (occNorm.includes('street') || occNorm.includes('party')) {
    bottom = bottoms.find((b) => b.sub_category === 'Jeans' && /baggy/i.test(b.product_name)) || bottoms[0];
  } else {
    bottom = bottoms.find((b) => b.sub_category === 'Jeans' || b.sub_category === 'Cotton') || bottoms[0];
  }

  // 3. Fetch best Accessory (Watches)
  const accessories = await Product.find({
    category: 'Accessories',
    status: 'active',
    stock: { $gt: 0 },
  })
    .select('-cost_price -pricing.cost_price -__v')
    .lean();

  let accessory = null;
  if (accessories.length > 0) {
    if (occNorm.includes('formal') || occNorm.includes('office')) {
      accessory = accessories.find((a) => /formal|sonata/i.test(a.product_name)) || accessories[0];
    } else {
      accessory = accessories.find((a) => /leather|titan/i.test(a.product_name)) || accessories[0];
    }
  }

  const items = [top, bottom, accessory].filter(Boolean).map(formatProductResponse);
  const totalPrice = items.reduce((acc, it) => acc + (it.price || 0), 0);

  const stylingTips = [
    `Designed for a confident ${occasion} look.`,
    top ? `Pair the ${top.product_name} with ${bottom ? bottom.product_name : 'tailored pants'}.` : '',
    accessory ? `Accentuate the ensemble with the ${accessory.product_name}.` : '',
    `Total outfit price: ₹${totalPrice}.`,
  ].filter(Boolean);

  return {
    occasion,
    total_price: totalPrice,
    items,
    styling_tips: stylingTips,
  };
}

export default {
  getRecommendationsForProduct,
  generateOutfit,
};

