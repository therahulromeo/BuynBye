import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { formatProductResponse } from '../data/dataStore.js';
import {
  getVisualFormality,
  getVisualShoeType,
  classifyProductImage,
  classifyShoesInCatalog,
} from './imageClassificationService.js';

dotenv.config();

const UNAVAILABLE_CATALOG_TERMS = [
  'trouser', 'trousers', 'blazer', 'blazers', 'hoodie', 'hoodies', 'jacket', 'jackets',
  'kurta', 'kurtas', 'suit', 'suits', 'shorts', 'belt', 'belts', 'sock', 'socks',
  'cap', 'caps', 'hat', 'hats', 'tie', 'ties', 'sweater', 'sweaters',
];

function catalogHasTerm(term, allProducts) {
  const t = term.replace(/s$/, '').toLowerCase();
  return allProducts.some((p) => {
    const hay = `${p.product_name || ''} ${p.category_name || ''} ${p.type || ''} ${p.sub_category || ''}`.toLowerCase();
    return hay.includes(t);
  });
}

function filterAvailablePrompts(prompts, allProducts) {
  if (!Array.isArray(prompts)) return [];
  return prompts.filter((prompt) => {
    const lower = String(prompt || '').toLowerCase();
    for (const term of UNAVAILABLE_CATALOG_TERMS) {
      if (new RegExp(`\\b${term}\\b`, 'i').test(lower) && !catalogHasTerm(term, allProducts)) {
        return false;
      }
    }
    return true;
  });
}

function getShopInfo() {
  const now = new Date();
  const istString = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
  const istDate = new Date(istString);
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayName = dayNames[istDate.getDay()];
  const hour = istDate.getHours();
  const isHolidayToday = todayName === 'Thursday';
  const isOpenNow = !isHolidayToday && hour >= 9 && hour < 21;

  return {
    address: 'Nehru street (Opposite to Girias), M.M Saalai, Pondicherry',
    timing: '9:00 AM - 9:00 PM',
    holiday: 'Thursday',
    todayName,
    isHolidayToday,
    isOpenNow,
    statusText: isHolidayToday
      ? `Closed today (${todayName} is our weekly holiday). We are open Friday through Wednesday from 9:00 AM - 9:00 PM.`
      : isOpenNow
      ? `Open right now! Today is ${todayName}, and we are open from 9:00 AM - 9:00 PM.`
      : `Currently closed (our hours are 9:00 AM - 9:00 PM). Today is ${todayName}, so we are open during store hours (Thursday is our only holiday).`,
  };
}

/**
 * Color synonyms for fashion search
 */
const COLOR_SYNONYMS = {
  red: ['maroon', 'burgundy', 'crimson', 'red'],
  maroon: ['maroon', 'red', 'burgundy'],
  pink: ['pink', 'rose'],
  blue: ['blue', 'navy', 'sky blue'],
  white: ['white', 'off-white'],
  black: ['black', 'dark'],
  grey: ['grey', 'gray', 'charcoal grey', 'charcoal'],
  gray: ['grey', 'gray', 'charcoal grey', 'charcoal'],
};

/**
 * Color pairings strictly matched based on the user's specified list:
 * Navy Blue + Beige
 * Black + Grey
 * White + Olive Green
 * Maroon + Black
 * Light Blue + White
 * Mustard Yellow + Navy Blue
 * Pastel Pink + Cream
 * Rust Orange + Denim Blue
 * Forest Green + Beige
 * Charcoal Grey + Cream
 * Chocolate Brown + Off-White
 * Burgundy + Navy Blue
 * Sky Blue + Grey
 * Brown + Cream
 * Forest Green + Khaki
 * Teal + Beige
 * Burgundy + Grey
 * Lavender + White
 * Sage Green + White
 * Wine + Beige
 * Tan + Navy Blue
 * Coral + Light Grey
 * Chocolate Brown + Olive Green
 * Rust Orange + Black
 * Denim Blue + Off-White
 * Olive Green + Black
 * Navy Blue + White
 * Dark Green + Black
 * Light Grey + Navy Blue
 * Black + White, Blue
 */
const USER_COLOR_PAIRS = {
  white: {
    primary: ['olive green', 'black', 'navy blue'],
    secondary: ['blue', 'denim blue', 'grey', 'gray', 'charcoal grey', 'light blue'],
  },
  black: {
    primary: ['grey', 'gray', 'charcoal grey', 'white', 'blue', 'denim blue'],
    secondary: ['maroon', 'red', 'olive green', 'dark green', 'rust orange'],
  },
  maroon: {
    primary: ['black'],
    secondary: ['navy blue', 'blue', 'grey', 'gray', 'charcoal grey', 'white', 'beige'],
  },
  burgundy: {
    primary: ['navy blue', 'grey', 'gray'],
    secondary: ['black', 'blue', 'white'],
  },
  blue: {
    primary: ['white', 'off-white', 'black', 'beige', 'rust orange'],
    secondary: ['navy blue', 'grey', 'gray', 'charcoal grey', 'light blue'],
  },
  'navy blue': {
    primary: ['beige', 'white', 'mustard yellow', 'burgundy', 'tan', 'light grey'],
    secondary: ['black', 'grey', 'blue'],
  },
  'denim blue': {
    primary: ['off-white', 'white', 'rust orange', 'black'],
    secondary: ['grey', 'blue'],
  },
  'light blue': {
    primary: ['white', 'grey', 'gray'],
    secondary: ['black', 'navy blue', 'blue'],
  },
  'sky blue': {
    primary: ['grey', 'gray', 'charcoal grey'],
    secondary: ['white', 'black', 'blue'],
  },
  pink: {
    primary: ['cream', 'off-white', 'white'],
    secondary: ['black', 'blue', 'navy blue', 'grey', 'gray'],
  },
  'pastel pink': {
    primary: ['cream', 'off-white', 'white'],
    secondary: ['black', 'blue', 'grey'],
  },
  grey: {
    primary: ['black', 'navy blue', 'sky blue', 'white', 'coral', 'burgundy'],
    secondary: ['blue', 'maroon', 'charcoal grey'],
  },
  'charcoal grey': {
    primary: ['cream', 'white', 'black'],
    secondary: ['navy blue', 'blue', 'grey', 'maroon'],
  },
  'light grey': {
    primary: ['navy blue', 'coral', 'white'],
    secondary: ['black', 'grey', 'blue'],
  },
  green: {
    primary: ['black', 'white', 'beige', 'khaki'],
    secondary: ['navy blue', 'grey'],
  },
  'olive green': {
    primary: ['white', 'black', 'chocolate brown'],
    secondary: ['grey', 'navy blue'],
  },
  'forest green': {
    primary: ['beige', 'khaki'],
    secondary: ['black', 'white'],
  },
  'dark green': {
    primary: ['black'],
    secondary: ['white', 'grey'],
  },
  'sage green': {
    primary: ['white'],
    secondary: ['black', 'beige'],
  },
  brown: {
    primary: ['cream', 'off-white', 'white'],
    secondary: ['navy blue', 'olive green', 'black'],
  },
  'chocolate brown': {
    primary: ['off-white', 'white', 'olive green'],
    secondary: ['black', 'cream'],
  },
  tan: {
    primary: ['navy blue', 'blue'],
    secondary: ['black', 'white'],
  },
  beige: {
    primary: ['navy blue', 'forest green', 'teal', 'wine'],
    secondary: ['black', 'white'],
  },
  'mustard yellow': {
    primary: ['navy blue', 'blue'],
    secondary: ['black', 'white'],
  },
  'rust orange': {
    primary: ['denim blue', 'blue', 'black'],
    secondary: ['white', 'grey'],
  },
  coral: {
    primary: ['light grey', 'grey'],
    secondary: ['black', 'white'],
  },
  lavender: {
    primary: ['white'],
    secondary: ['black', 'grey'],
  },
  teal: {
    primary: ['beige'],
    secondary: ['black', 'white'],
  },
  wine: {
    primary: ['beige'],
    secondary: ['black', 'white', 'navy blue'],
  },
};

/**
 * Check if a product is footwear / shoes
 */
function isShoeProduct(product) {
  if (!product) return false;
  if (getVisualShoeType(product)) return true;
  const cat = String(product?.category || '').toLowerCase();
  const subCat = String(product?.sub_category || '').toLowerCase();
  const name = String(product?.product_name || product?.name || '').toLowerCase();
  return (
    cat.includes('shoe') ||
    subCat.includes('shoe') ||
    name.includes('shoe') ||
    name.includes('sneaker') ||
    name.includes('oxford') ||
    name.includes('bata') ||
    name.includes('jordan') ||
    name.includes('loafer') ||
    name.includes('boot')
  );
}

/**
 * Identify shoe type ('formal' | 'sneaker') primarily from product image classification.
 */
function getShoeType(product) {
  if (!product) return 'sneaker';
  const visualShoeType = getVisualShoeType(product);
  if (visualShoeType === 'formal' || visualShoeType === 'sneaker') {
    return visualShoeType;
  }

  const visualForm = getVisualFormality(product);
  if (visualForm === 'formal') return 'formal';

  const name = String(product?.product_name || product?.name || '').toLowerCase();
  const desc = String(product?.descriptions || '').toLowerCase();
  if (
    name.includes('sneaker') ||
    name.includes('jordan') ||
    name.includes('nike') ||
    name.includes('trainer') ||
    name.includes('sport') ||
    desc.includes('sneaker')
  ) {
    return 'sneaker';
  }
  if (
    name.includes('formal') ||
    name.includes('oxford') ||
    name.includes('bata') ||
    name.includes('leather') ||
    name.includes('loafer') ||
    name.includes('brogue') ||
    name.includes('derby') ||
    name.includes('chelsea') ||
    name.includes('highhill') ||
    name.includes('party')
  ) {
    return 'formal';
  }
  return 'sneaker';
}

/**
 * Classify a top garment into: 'polo' | 'formal_shirt' | 'tshirt' | 'casual_shirt'
 */
function getTopStyleCategory(product) {
  const name = String(product?.product_name || product?.name || '').toLowerCase();
  const subCat = String(product?.sub_category || '').toLowerCase();
  const cat = String(product?.category || '').toLowerCase();

  if (subCat.includes('polo') || name.includes('polo')) {
    return 'polo';
  }

  const isTee =
    name.includes('t-shirt') ||
    name.includes('t shirt') ||
    name.includes('tee') ||
    name.includes('hoodie') ||
    name.includes('sweatshirt') ||
    cat.includes('t-shirt') ||
    cat.includes('tshirt') ||
    subCat.includes('round') ||
    subCat.includes('oversized');

  if (isTee) {
    return 'tshirt';
  }

  if (
    subCat.includes('formal') ||
    name.includes('formal') ||
    getVisualFormality(product) === 'formal'
  ) {
    return 'formal_shirt';
  }

  return 'casual_shirt';
}

/**
 * Enforce strict shoe-to-top matching rules:
 * - Formal shoes ONLY match with Polo T-shirts and Formal Shirts
 * - Sneakers ONLY match with T-Shirts and Casual Shirts
 */
function isShoeCompatibleWithTop(shoeProduct, topProduct) {
  if (!shoeProduct || !topProduct) return false;
  const shoeType = getShoeType(shoeProduct);
  const topKind = getTopStyleCategory(topProduct);

  if (shoeType === 'formal') {
    return topKind === 'polo' || topKind === 'formal_shirt';
  }
  return topKind === 'tshirt' || topKind === 'casual_shirt';
}

/**
 * Classify garment as 'top', 'bottom', 'shoes', or 'accessory'
 */
function getGarmentType(product) {
  if (isShoeProduct(product)) {
    return 'shoes';
  }
  const cat = String(product?.category || '').toLowerCase();
  const subCat = String(product?.sub_category || '').toLowerCase();
  const name = String(product?.product_name || product?.name || '').toLowerCase();

  if (
    cat.includes('pant') ||
    subCat.includes('jean') ||
    subCat.includes('cotton') ||
    name.includes('pant') ||
    name.includes('jean')
  ) {
    return 'bottom';
  }
  if (
    cat.includes('shirt') ||
    cat.includes('t-shirt') ||
    name.includes('shirt') ||
    name.includes('t-shirt') ||
    name.includes('tee')
  ) {
    return 'top';
  }
  return 'accessory';
}

/**
 * Classify formality as 'formal' or 'casual'
 * Checks visual appearance first (from image classification), then fallback attributes/keywords
 */
function getProductFormality(product) {
  if (isShoeProduct(product)) {
    return getShoeType(product) === 'formal' ? 'formal' : 'casual';
  }

  // 1. Identify formality from the uploaded image appearance (no keywords needed)
  const visualForm = getVisualFormality(product);
  if (visualForm) {
    return visualForm;
  }

  // 2. Fallback to attributes/keywords if image classification is pending
  const name = String(product?.product_name || product?.name || '').toLowerCase();
  const subCat = String(product?.sub_category || '').toLowerCase();
  const cat = String(product?.category || '').toLowerCase();
  const occ = Array.isArray(product?.attributes?.occasion)
    ? product.attributes.occasion.join(' ').toLowerCase()
    : String(product?.attributes?.occasion || '').toLowerCase();

  // Explicit casual indicators take precedence (t-shirts, jeans, track pants, casual shirts, sneakers)
  if (
    name.includes('casual') ||
    subCat.includes('casual') ||
    name.includes('t-shirt') ||
    cat.includes('t-shirt') ||
    subCat.includes('oversized') ||
    name.includes('tee') ||
    name.includes('jean') ||
    subCat.includes('jean') ||
    name.includes('track') ||
    subCat.includes('track') ||
    name.includes('sneaker')
  ) {
    return 'casual';
  }

  if (
    name.includes('formal') ||
    subCat.includes('formal') ||
    subCat.includes('cotton') ||
    (cat.includes('pant') && name.includes('cotton')) ||
    name.includes('flow') ||
    occ.includes('formal') ||
    occ.includes('office') ||
    occ.includes('business')
  ) {
    return 'formal';
  }
  return 'casual';
}

/**
 * Extract the product discussed in the immediately preceding bot response
 */
function extractLastBotProduct(conversationHistory, allProducts) {
  if (!Array.isArray(conversationHistory) || conversationHistory.length === 0) return null;

  for (let i = conversationHistory.length - 1; i >= 0; i--) {
    const msg = conversationHistory[i];
    if (msg.role === 'assistant') {
      if (Array.isArray(msg.products) && msg.products.length > 0) {
        const prod = msg.products[0];
        const full = allProducts.find((p) => p.product_id === prod.product_id);
        return full || prod;
      }
      const boldMatch = (msg.text || '').match(/\*\*([^*]+)\*\*/);
      if (boldMatch) {
        const queryName = boldMatch[1].trim().toLowerCase();
        const found = allProducts.find(
          (p) =>
            p.product_name.toLowerCase().includes(queryName) ||
            queryName.includes(p.product_name.toLowerCase())
        );
        if (found) return found;
      }
    }
  }
  return null;
}

/**
 * Find at least 2 complementary products matching the user's color list & opposite garment rules:
 * - If target is Top (Shirt / T-Shirt) -> Suggest matching Pant / Trouser
 * - If target is Bottom (Pant) -> Suggest matching Shirt or T-Shirt
 * - Uses primary colors first; if not in stock, falls back to secondary colors
 * - Minimum two products are listed as a response
 */
function findComplementaryProducts(
  targetProduct,
  allProducts,
  limit = 2,
  excludedIds = new Set(),
  preferredNeededType = null
) {
  const targetType = getGarmentType(targetProduct);
  const targetFormality = getProductFormality(targetProduct);
  const targetColor = String(targetProduct?.color || '').toLowerCase().trim();

  const colorConfig = USER_COLOR_PAIRS[targetColor] || {
    primary: ['black', 'white', 'navy blue', 'grey'],
    secondary: ['blue', 'charcoal grey', 'maroon'],
  };

  const primaryColors = colorConfig.primary || [];
  const secondaryColors = colorConfig.secondary || [];

  let neededType = preferredNeededType || 'bottom';
  if (!preferredNeededType) {
    if (targetType === 'bottom') neededType = 'top';
    else if (targetType === 'top') neededType = 'bottom';
    else if (targetType === 'shoes') neededType = 'top';
    else neededType = 'top';
  }

  const targetName = String(targetProduct?.product_name || targetProduct?.name || '').toLowerCase();
  const targetSub = String(targetProduct?.sub_category || '').toLowerCase();
  const isTargetShirt = targetType === 'top' && !targetName.includes('t-shirt') && !targetName.includes('tee') && !targetSub.includes('round') && !targetSub.includes('polo') && !targetSub.includes('oversized');
  const isTargetOversizedBottom = targetType === 'bottom' && (targetName.includes('oversized') || targetName.includes('track') || targetSub.includes('track') || targetSub.includes('oversized'));

  const candidates = allProducts.filter((p) => {
    if (p.product_id === targetProduct?.product_id) return false;
    const type = getGarmentType(p);
    if (type !== neededType) return false;

    // STRICT SHOE-TO-TOP RULES (Image-classified shoe type):
    // - Formal shoes ONLY match with Polo T-shirts and Formal Shirts
    // - Sneakers ONLY match with T-Shirts and Casual Shirts
    if (targetType === 'shoes' && type === 'top') {
      return isShoeCompatibleWithTop(targetProduct, p);
    }
    if (targetType === 'top' && type === 'shoes') {
      return isShoeCompatibleWithTop(p, targetProduct);
    }

    // STRICT RULE: Never Match a Formal product and a Casual product as a combo/pair!
    // Casual must pair with Casual (e.g. Casual Shirt + Jeans); Formal must pair with Formal (e.g. Formal Shirt + Cotton Trousers)
    const candFormality = getProductFormality(p);
    if (candFormality !== targetFormality) return false;

    // STRICT RULE: strictly don't prefer oversized pants for shirts. those are only for T-shirts and hoodies.
    const candName = String(p?.product_name || p?.name || '').toLowerCase();
    const candSub = String(p?.sub_category || '').toLowerCase();
    const isCandOversizedBottom = candName.includes('oversized') || candName.includes('track') || candSub.includes('track') || candSub.includes('oversized');
    const isCandShirt = !candName.includes('t-shirt') && !candName.includes('tee') && !candSub.includes('round') && !candSub.includes('polo') && !candSub.includes('oversized');

    if (isTargetShirt && isCandOversizedBottom) return false;
    if (isTargetOversizedBottom && isCandShirt) return false;

    return true;
  });

  const scored = candidates.map((p) => {
    let score = 0;
    const candColor = String(p.color || '').toLowerCase();
    const subCat = String(p.sub_category || '').toLowerCase();
    const name = String(p.product_name || '').toLowerCase();

    // 2. Primary vs Secondary color matching from user's list:
    // If matching colour doesn't have a product, go with secondary colours
    const isPrimaryMatch = primaryColors.some((c) => candColor.includes(c));
    const isSecondaryMatch = secondaryColors.some((c) => candColor.includes(c));

    if (isPrimaryMatch) {
      score += 50; // Main color match
    } else if (isSecondaryMatch) {
      score += 25; // Secondary color fallback
    } else {
      score += 5; // Baseline to ensure minimum 2 products
    }

    if (subCat.includes('cotton') || name.includes('cotton')) score += 5;
    if (subCat.includes('jean') || name.includes('jean')) score += 3;

    // Prefer candidates not already used in previous pairs
    if (excludedIds && excludedIds.has(p.product_id)) {
      score -= 30;
    }

    return { product: p, score };
  });

  const valid = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.product);

  // Return at least 2 products
  return valid.slice(0, Math.max(2, limit));
}

/**
 * Detect if prompt asks for partywear, casual wear, office wear, or a complete combo
 */
function detectComboOccasion(prompt = '') {
  const lower = (prompt || '').toLowerCase().trim();
  if (
    /(party\s*wear|partywear|party\s*look|party\s*outfit|for\s*(a\s*)?party|club\s*wear|night\s*out|evening\s*wear)/i.test(
      lower
    )
  ) {
    return 'partywear';
  }
  if (
    /(office\s*wear|officewear|work\s*wear|formal\s*wear|office\s*look|formal\s*look|office\s*outfit|formal\s*outfit|business\s*(casual|formal)|corporate|interview)/i.test(
      lower
    )
  ) {
    return 'officewear';
  }
  if (
    /(casual\s*wear|casualwear|casual\s*look|casual\s*outfit|everyday\s*wear|daily\s*wear|weekend\s*wear|streetwear)/i.test(
      lower
    )
  ) {
    return 'casualwear';
  }
  if (
    /(combo|combination|full\s*outfit|complete\s*outfit|complete\s*set|full\s*look|head\s*to\s*toe|complete\s*look|full\s*set|entire\s*look|complete\s*combination)/i.test(
      lower
    )
  ) {
    return 'combo';
  }
  return null;
}

/**
 * Parse catalog search flags and optional filters from a customer prompt.
 */
function parseSearchFlags(prompt = '') {
  const cleanPrompt = (prompt || '').trim().toLowerCase();
  const idMatch = cleanPrompt.match(/(?:product|id|item)\s*#?\s*(\b\d+\b)/i);
  const requestedId = idMatch ? parseInt(idMatch[1], 10) : null;

  let maxPrice = null;
  const priceMatch = cleanPrompt.match(/(?:under|below|less than|within)\s*(?:rs\.?|inr|₹)?\s*(\d+)/i);
  if (priceMatch) {
    maxPrice = parseInt(priceMatch[1], 10);
  }

  const stopWords = new Set([
    'a', 'an', 'the', 'in', 'on', 'at', 'for', 'to', 'of', 'and', 'with', 'is', 'are',
    'me', 'show', 'find', 'give', 'suggest', 'recommend', 'what', 'some', 'please',
    'can', 'you', 'i', 'need', 'want', 'look', 'looking', 'buy', 'get', 'store', 'options',
  ]);

  const tokens = cleanPrompt
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !stopWords.has(w));

  const requestedTee =
    tokens.includes('tshirt') ||
    tokens.includes('tshirts') ||
    tokens.includes('tee') ||
    tokens.includes('tees') ||
    cleanPrompt.includes('t-shirt') ||
    cleanPrompt.includes('t shirt');
  const requestedShirt =
    (tokens.includes('shirt') || tokens.includes('shirts')) && !requestedTee;
  const requestedPants =
    tokens.includes('pant') ||
    tokens.includes('pants') ||
    tokens.includes('jeans') ||
    tokens.includes('jean') ||
    tokens.includes('trouser') ||
    tokens.includes('trousers') ||
    tokens.includes('chino') ||
    tokens.includes('chinos') ||
    tokens.includes('cargo') ||
    tokens.includes('cargos') ||
    tokens.includes('track');
  const requestedWatch = tokens.includes('watch') || tokens.includes('watches');
  const requestedSneakers = tokens.includes('sneaker') || tokens.includes('sneakers') || tokens.includes('jordan');
  const requestedShoes =
    requestedSneakers ||
    tokens.includes('shoe') ||
    tokens.includes('shoes') ||
    tokens.includes('footwear') ||
    tokens.includes('loafer') ||
    tokens.includes('loafers') ||
    tokens.includes('oxford') ||
    tokens.includes('oxfords');
  const requestedFormalShoes = requestedShoes && !requestedSneakers && tokens.includes('formal');
  const requestedCasualShoes = requestedShoes && !requestedFormalShoes && (tokens.includes('casual') || requestedSneakers);
  const requestedFormalShirts = requestedShirt && tokens.includes('formal');
  const requestedCasualShirts = requestedShirt && !requestedFormalShirts && tokens.includes('casual');
  const requestedPolo = tokens.includes('polo');

  return {
    cleanPrompt,
    tokens,
    requestedId,
    maxPrice,
    requestedShirt,
    requestedTee,
    requestedPants,
    requestedWatch,
    requestedSneakers,
    requestedShoes,
    requestedFormalShoes,
    requestedCasualShoes,
    requestedFormalShirts,
    requestedCasualShirts,
    requestedPolo,
  };
}

/**
 * Classify user intent strictly from the user's current message so long chat histories
 * never hijack standalone queries or conversational turns into unsolicited product suggestions.
 */
function classifyMessageIntent(prompt = '') {
  const lower = (prompt || '').trim().toLowerCase();
  const flags = parseSearchFlags(prompt);

  const isPairingRequest =
    /\b(?:matching|pair(?:s|ed|ing)?\s+(?:with|for)|goes\s+with|go\s+with|suit(?:s)?\s+(?:with|for)|complement(?:s|ing)?|to\s+match|for\s+matching)\b/i.test(
      lower
    ) ||
    /\bmatch(?:es)?\s+(?:with|for|to|this|it|that|my|the)\b/i.test(lower) ||
    /\bwhat\s+(?:matches|pairs|suits|goes|to\s+wear)\s+with\b/i.test(lower) ||
    /\b(?:pant|pants|trouser|trousers|jean|jeans|shirt|shirts|t-shirt|tshirt|tee|tees|top|shoe|shoes|sneaker|sneakers|watch|watches)\s+(?:for|with)\s+(?:this|it|that|my|the|a)\b/i.test(
      lower
    ) ||
    /\b(?:for|with)\s+(?:this|it|that)\b/i.test(lower) ||
    /\bthis\s+(?:shirt|pant|pants|jeans|t-shirt|tee|shoe|shoes|sneaker|sneakers|watch|item)\b/i.test(lower);

  const isConversationalQuestion =
    /^(?:hi|hello|hey|hlo|thanks|thank\s*you|ok|okay|cool|great|nice|bye|goodbye|how\s+are\s+you)\b/i.test(lower) ||
    /\b(?:how\s+to\s+(?:wash|care|iron|clean)|why\s+(?:do|does|should)|return\s+policy|shipping|delivery|size\s+(?:chart|guide))\b/i.test(
      lower
    );

  const hasCatalogCategory =
    flags.requestedShirt ||
    flags.requestedTee ||
    flags.requestedPants ||
    flags.requestedWatch ||
    flags.requestedShoes ||
    flags.requestedId !== null ||
    flags.maxPrice !== null;

  const isDirectCatalogSearch = !isPairingRequest && !isConversationalQuestion && hasCatalogCategory;
  const isConversationalOnly = !isPairingRequest && !isDirectCatalogSearch;

  return {
    isPairingRequest,
    isDirectCatalogSearch,
    isConversationalOnly,
    flags,
  };
}

/**
 * Find a particular product named inside an explicit pairing/matching prompt
 * (e.g. "matching pant for formal white shirt" -> FORMAL WHITE SHIRT).
 */
function findReferencedProductInPrompt(prompt = '', allProducts = [], flags = null) {
  const stopWords = new Set([
    'matching', 'match', 'matches', 'pair', 'pairs', 'paired', 'pairing', 'goes', 'go',
    'suit', 'suits', 'for', 'with', 'to', 'this', 'it', 'that', 'my', 'the', 'a', 'an',
    'what', 'which', 'can', 'suggest', 'show', 'give', 'me', 'find', 'product', 'item',
    'shirt', 'shirts', 'pant', 'pants', 'trouser', 'trousers', 'jean', 'jeans', 'top',
    'shoe', 'shoes', 'sneaker', 'sneakers', 'footwear', 'watch', 'watches', 't-shirt', 'tee',
  ]);
  const clauseMatch = prompt.toLowerCase().match(/(?:\bfor|\bwith|\bsuit(?:s)?|\bmatch(?:es)?)\s+(.+)$/i);
  const searchSource = clauseMatch ? clauseMatch[1] : prompt.toLowerCase();
  const tokens = searchSource
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !stopWords.has(w));

  if (tokens.length === 0) return null;

  let best = null;
  let bestScore = 0;

  for (const p of allProducts) {
    const name = String(p.product_name || '').toLowerCase();
    const cat = String(p.category || '').toLowerCase();
    const subCat = String(p.sub_category || '').toLowerCase();
    const color = String(p.color || '').toLowerCase();
    let score = 0;

    for (const t of tokens) {
      if (name.includes(t)) score += 5;
      if (color.includes(t)) score += 4;
      if (subCat.includes(t)) score += 3;
      if (cat.includes(t)) score += 2;
    }

    if (score > bestScore && score >= 5) {
      bestScore = score;
      best = p;
    }
  }

  return best;
}

/**
 * Analyze customer's style and taste from their previous orders and wishlist
 */
function analyzeCustomerTaste(customerProfile, lastPurchase, wishlist = [], orders = []) {
  const colorCounts = {};
  const styleCounts = {};
  let totalItems = 0;

  // 1. Collect from wishlist
  if (Array.isArray(wishlist)) {
    for (const item of wishlist) {
      if (!item) continue;
      totalItems++;
      const color = item.color || item.attributes?.color;
      if (color && color !== 'Standard') {
        colorCounts[color] = (colorCounts[color] || 0) + 2;
      }
      const sub = item.sub_category || item.category;
      if (sub) {
        styleCounts[sub] = (styleCounts[sub] || 0) + 2;
      }
    }
  }

  // 2. Collect from orders
  if (Array.isArray(orders)) {
    for (const ord of orders) {
      if (Array.isArray(ord.items)) {
        for (const item of ord.items) {
          totalItems++;
          const meta = inferGarmentMetadata(item);
          if (meta.color && meta.color !== 'Standard') {
            colorCounts[meta.color] = (colorCounts[meta.color] || 0) + 3;
          }
          if (meta.sub_category) {
            styleCounts[meta.sub_category] = (styleCounts[meta.sub_category] || 0) + 3;
          }
        }
      }
    }
  }

  // 3. Collect from lastPurchase
  if (lastPurchase) {
    totalItems++;
    const meta = inferGarmentMetadata(lastPurchase);
    if (meta.color && meta.color !== 'Standard') {
      colorCounts[meta.color] = (colorCounts[meta.color] || 0) + 4;
    }
    if (meta.sub_category) {
      styleCounts[meta.sub_category] = (styleCounts[meta.sub_category] || 0) + 4;
    }
  }

  const preferredColors = Object.entries(colorCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => c)
    .slice(0, 3);

  const preferredStyles = Object.entries(styleCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([s]) => s)
    .slice(0, 3);

  const wishlistNames = Array.isArray(wishlist)
    ? wishlist.map((p) => p.product_name || p.name).filter(Boolean).slice(0, 3)
    : [];

  return {
    preferredColors: preferredColors.length > 0 ? preferredColors : ['Blue', 'Black', 'White'],
    preferredStyles: preferredStyles.length > 0 ? preferredStyles : ['Casual Shirt', 'Jeans', 'Analog Watch'],
    wishlistHighlights: wishlistNames.length > 0 ? wishlistNames.join(', ') : 'None',
    hasTasteHistory: totalItems > 0,
  };
}

/**
 * Generate a complete 4-piece combination: Shirt, Pant, Shoes, Watch based on user's need.
 * If anchorProduct is provided (and matches occasion), it is incorporated as the 1st or 2nd piece.
 * If excludeProduct is provided (e.g. fresh combo request), it is strictly excluded.
 * If user wants a different combo, it selects from diverse color palettes with different colors and items.
 */
function buildOccasionCombo(
  occasion,
  allProducts,
  prompt = '',
  anchorProduct = null,
  excludeProduct = null,
  previousProductIds = new Set(),
  previousColors = new Set()
) {
  const lower = (prompt || '').toLowerCase();

  const exId = Number(excludeProduct?.product_id || excludeProduct?.id || 0);
  const available = exId ? allProducts.filter((p) => p.product_id !== exId) : allProducts;

  // Find shirts / tops
  const shirts = available.filter((p) => {
    const cat = (p.category || '').toLowerCase();
    const sub = (p.sub_category || '').toLowerCase();
    const name = (p.product_name || '').toLowerCase();
    return (
      cat.includes('shirt') ||
      sub.includes('shirt') ||
      name.includes('shirt') ||
      name.includes('t-shirt') ||
      name.includes('tee')
    );
  });

  // Find pants / bottoms
  const pants = available.filter((p) => {
    const cat = (p.category || '').toLowerCase();
    const sub = (p.sub_category || '').toLowerCase();
    const name = (p.product_name || '').toLowerCase();
    return (
      cat.includes('pant') ||
      sub.includes('jean') ||
      sub.includes('cotton') ||
      name.includes('pant') ||
      name.includes('jean')
    );
  });

  // Find shoes (separated by image-classified shoe type)
  const shoes = available.filter((p) => isShoeProduct(p));
  const formalShoes = shoes.filter((p) => getShoeType(p) === 'formal');
  const sneakers = shoes.filter((p) => getShoeType(p) === 'sneaker');

  // Find watches
  const watches = available.filter((p) => {
    const cat = (p.category || '').toLowerCase();
    const sub = (p.sub_category || '').toLowerCase();
    const name = (p.product_name || '').toLowerCase();
    return cat.includes('accessor') || sub.includes('watch') || name.includes('watch');
  });

  let chosenShirt = null;
  let chosenPant = null;
  let chosenShoes = shoes[0] || null;
  let chosenWatch = watches[0] || null;
  let reply = '';
  let isAnchored = false;

  // If customer has an anchor product (their last ordered item matching the category)
  if (anchorProduct) {
    const anchorType = getGarmentType(anchorProduct);

    if (anchorType === 'shoes') {
      chosenShoes = anchorProduct;
      isAnchored = true;
      const anchorShoeType = getShoeType(anchorProduct);
      const compatibleTops = shirts.filter((s) => isShoeCompatibleWithTop(anchorProduct, s));

      if (anchorShoeType === 'formal') {
        chosenShirt =
          compatibleTops.find((s) => getTopStyleCategory(s) === (occasion === 'officewear' ? 'formal_shirt' : 'polo')) ||
          compatibleTops[0] ||
          shirts[0];
        chosenPant =
          pants.find((p) => getProductFormality(p) === 'formal') || pants[0];
        chosenWatch =
          watches.find((p) => (p.product_name || '').toLowerCase().includes('sonata')) || watches[0];
        reply = `Here is a complete combination styled around your **${anchorProduct.product_name}**: paired with our **${chosenShirt?.product_name}**, tailored trousers, and a classic formal watch.`;
      } else {
        chosenShirt =
          compatibleTops.find((s) => getTopStyleCategory(s) === 'casual_shirt' || getTopStyleCategory(s) === 'tshirt') ||
          compatibleTops[0] ||
          shirts[0];
        chosenPant =
          pants.find((p) => (p.product_name || '').toLowerCase().includes('jean') || getProductFormality(p) === 'casual') ||
          pants[0];
        chosenWatch =
          watches.find((p) => (p.product_name || '').toLowerCase().includes('titan')) || watches[0];
        reply = `Here is a complete casual combination styled around your **${anchorProduct.product_name}**: paired with our **${chosenShirt?.product_name}**, casual bottoms, and an analog watch.`;
      }
    } else if (anchorType === 'bottom') {
      chosenPant = anchorProduct;
      isAnchored = true;

      if (occasion === 'officewear') {
        chosenShirt =
          shirts.find((p) => getTopStyleCategory(p) === 'formal_shirt') || shirts[0];
        chosenWatch =
          watches.find((p) => (p.product_name || '').toLowerCase().includes('sonata')) || watches[0];
        chosenShoes =
          formalShoes.find((p) => isShoeCompatibleWithTop(p, chosenShirt)) || formalShoes[0] || shoes[0];
        reply = `Here is a complete office wear combination styled around your **${anchorProduct.product_name}**: paired with our crisp formal shirt, formal leather shoes, and a classic Sonata formal watch.`;
      } else {
        chosenShirt =
          shirts.find(
            (p) =>
              getTopStyleCategory(p) !== 'formal_shirt' &&
              ((p.color || '').toLowerCase().includes('pink') ||
                (p.color || '').toLowerCase().includes('maroon') ||
                (p.color || '').toLowerCase().includes('black'))
          ) || shirts[0];
        chosenWatch =
          watches.find((p) => (p.product_name || '').toLowerCase().includes('titan')) || watches[0];
        chosenShoes =
          shoes.find((p) => isShoeCompatibleWithTop(p, chosenShirt)) || sneakers[0] || shoes[0];
        reply = `Here is a complete combination styled around your last ordered **${anchorProduct.product_name}**: we've paired them with our ${chosenShirt.product_name}, matching footwear, and an analog watch.`;
      }
    } else if (anchorType === 'top') {
      chosenShirt = anchorProduct;
      isAnchored = true;
      const compatibleShoes = shoes.filter((p) => isShoeCompatibleWithTop(p, chosenShirt));

      if (occasion === 'officewear' || getTopStyleCategory(chosenShirt) === 'formal_shirt' || getTopStyleCategory(chosenShirt) === 'polo') {
        chosenPant =
          pants.find((p) => (p.color || '').toLowerCase().includes('black')) || pants[0];
        chosenWatch =
          watches.find((p) => (p.product_name || '').toLowerCase().includes('sonata')) || watches[0];
        chosenShoes = compatibleShoes[0] || formalShoes[0] || shoes[0];
        reply = `Here is a complete combination styled around your **${anchorProduct.product_name}**: paired with tailored bottoms, matching formal shoes, and a classic watch.`;
      } else {
        chosenPant =
          pants.find(
            (p) =>
              (p.color || '').toLowerCase().includes('blue') ||
              (p.product_name || '').toLowerCase().includes('jean')
          ) || pants[0];
        chosenWatch =
          watches.find((p) => (p.product_name || '').toLowerCase().includes('titan')) || watches[0];
        chosenShoes = compatibleShoes[0] || sneakers[0] || shoes[0];
        reply = `Here is a complete combination styled around your last ordered **${anchorProduct.product_name}**: paired with matching pants, fresh sneakers, and a classic analog watch.`;
      }
    }
  }

  // If not anchored (fresh combo, different combo requested, or no matching anchor)
  if (!isAnchored) {
    const wantsDifferent =
      previousProductIds.size > 0 ||
      previousColors.size > 0 ||
      /(different|another|fresh|change|new|not\s*this|other)/i.test(prompt);

    // Multi-color palette definitions for each occasion
    let candidatePalettes = [];

    if (occasion === 'officewear') {
      candidatePalettes = [
        {
          name: 'Crisp White & Black',
          shirt: shirts.find((p) => p.product_id === 4 || p.product_id === 16 || (p.product_name || '').toLowerCase().includes('white formal')) || shirts[0],
          pant: pants.find((p) => p.product_id === 8 || (p.color || '').toLowerCase().includes('black')) || pants[0],
          shoes: shoes.find((p) => p.product_id === 14 || (p.product_name || '').toLowerCase().includes('bata')) || shoes[0],
          watch: watches.find((p) => p.product_id === 11 || (p.product_name || '').toLowerCase().includes('sonata')) || watches[0],
          colorDescription: 'crisp White & Black palette',
        },
        {
          name: 'Sophisticated Maroon & White',
          shirt: shirts.find((p) => p.product_id === 18 || (p.product_name || '').toLowerCase().includes('maroon formal')) || shirts[0],
          pant: pants.find((p) => p.product_id === 19 || (p.product_name || '').toLowerCase().includes('flow')) || pants.find((p) => p.product_id === 8) || pants[0],
          shoes: shoes.find((p) => p.product_id === 15 || (p.product_name || '').toLowerCase().includes('oxford')) || shoes[0],
          watch: watches.find((p) => p.product_id === 6 || (p.product_name || '').toLowerCase().includes('titan')) || watches[0],
          colorDescription: 'sophisticated Maroon & White palette',
        },
        {
          name: 'Executive Blue & Black',
          shirt: shirts.find((p) => p.product_id === 21 || (p.product_name || '').toLowerCase().includes('parkless') || (p.product_name || '').toLowerCase().includes('otto blue')) || shirts[0],
          pant: pants.find((p) => p.product_id === 8 || (p.color || '').toLowerCase().includes('black')) || pants[0],
          shoes: shoes.find((p) => p.product_id === 14 || (p.product_name || '').toLowerCase().includes('bata')) || shoes[0],
          watch: watches.find((p) => p.product_id === 11 || (p.product_name || '').toLowerCase().includes('sonata')) || watches[0],
          colorDescription: 'executive Blue & Black palette',
        },
        {
          name: 'Subtle Pale Green & Grey',
          shirt: shirts.find((p) => p.product_id === 17 || (p.product_name || '').toLowerCase().includes('pale green')) || shirts[0],
          pant: pants.find((p) => p.product_id === 8 || p.product_id === 19) || pants[0],
          shoes: shoes.find((p) => p.product_id === 15 || p.product_id === 14) || shoes[0],
          watch: watches.find((p) => p.product_id === 6 || p.product_id === 11) || watches[0],
          colorDescription: 'subtle Pale Green & Grey palette',
        },
      ];
    } else if (occasion === 'partywear') {
      candidatePalettes = [
        {
          name: 'Rich Maroon & Black',
          shirt: shirts.find((p) => p.product_id === 18 || p.product_id === 2 || (p.color || '').toLowerCase().includes('maroon')) || shirts[0],
          pant: pants.find((p) => p.product_id === 8 || (p.color || '').toLowerCase().includes('black')) || pants[0],
          shoes: shoes.find((p) => p.product_id === 14 || p.product_id === 15) || shoes[0],
          watch: watches.find((p) => p.product_id === 11 || p.product_id === 6) || watches[0],
          colorDescription: 'rich Maroon & Black partywear palette',
        },
        {
          name: 'Vibrant Blue & White',
          shirt: shirts.find((p) => p.product_id === 21 || p.product_id === 16 || (p.product_name || '').toLowerCase().includes('blue')) || shirts[0],
          pant: pants.find((p) => p.product_id === 19 || (p.product_name || '').toLowerCase().includes('white')) || pants[0],
          shoes: shoes.find((p) => p.product_id === 15 || p.product_id === 14) || shoes[0],
          watch: watches.find((p) => p.product_id === 11 || p.product_id === 6) || watches[0],
          colorDescription: 'striking Blue & White evening palette',
        },
        {
          name: 'Bold Black & Denim Blue',
          shirt: shirts.find((p) => p.product_id === 9 || (p.color || '').toLowerCase().includes('black')) || shirts[0],
          pant: pants.find((p) => p.product_id === 7 || (p.product_name || '').toLowerCase().includes('jean')) || pants[0],
          shoes: shoes.find((p) => p.product_id === 13) || shoes[0],
          watch: watches.find((p) => p.product_id === 6) || watches[0],
          colorDescription: 'bold Black & Denim Blue party palette',
        },
      ];
    } else {
      // Casualwear & General Combo: ALWAYS Casual Shirt/Tee + Casual Pant (like Jeans or Track Pants)
      // STRICT RULE: Never Match a Formal product and a Casual product as a combo/pair!
      const casualShirts = shirts.filter((p) => getProductFormality(p) === 'casual');
      const casualPants = pants.filter((p) => getProductFormality(p) === 'casual');

      candidatePalettes = [
        {
          name: 'Fresh Green Checked & Denim Blue',
          shirt: casualShirts.find((p) => p.product_id === 20) || casualShirts[0] || shirts[0],
          pant: casualPants.find((p) => p.product_id === 7 || (p.product_name || '').toLowerCase().includes('jean')) || casualPants[0],
          shoes: shoes.find((p) => p.product_id === 13 || (p.product_name || '').toLowerCase().includes('nike')) || shoes[0],
          watch: watches.find((p) => p.product_id === 6 || (p.product_name || '').toLowerCase().includes('titan')) || watches[0],
          colorDescription: 'fresh Green Checked Shirt & Denim Blue Jeans',
        },
        {
          name: 'Classic Black Tee & Denim Blue Jeans',
          shirt: casualShirts.find((p) => p.product_id === 9) || casualShirts[0] || shirts[0],
          pant: casualPants.find((p) => p.product_id === 7 || (p.product_name || '').toLowerCase().includes('jean')) || casualPants[0],
          shoes: shoes.find((p) => p.product_id === 13) || shoes[0],
          watch: watches.find((p) => p.product_id === 6) || watches[0],
          colorDescription: 'classic Black T-Shirt & Denim Blue Jeans',
        },
        {
          name: 'Relaxed Maroon Tee & Grey Track Pants',
          shirt: casualShirts.find((p) => p.product_id === 10) || casualShirts[0] || shirts[0],
          pant: casualPants.find((p) => p.product_id === 5 || (p.product_name || '').toLowerCase().includes('track')) || casualPants[0],
          shoes: shoes.find((p) => p.product_id === 13) || shoes[0],
          watch: watches.find((p) => p.product_id === 6) || watches[0],
          colorDescription: 'relaxed Maroon Oversized Tee & Charcoal Grey Track Pants',
        },
        {
          name: 'Sporty Black Tee & Grey Track Pants',
          shirt: casualShirts.find((p) => p.product_id === 9) || casualShirts[0] || shirts[0],
          pant: casualPants.find((p) => p.product_id === 5 || (p.product_name || '').toLowerCase().includes('track')) || casualPants[0],
          shoes: shoes.find((p) => p.product_id === 13) || shoes[0],
          watch: watches.find((p) => p.product_id === 6) || watches[0],
          colorDescription: 'sporty Black Tee & Charcoal Grey Track Pants',
        },
        {
          name: 'Casual Green Checked Shirt & Baggy Fit Jeans',
          shirt: casualShirts.find((p) => p.product_id === 20) || casualShirts[0] || shirts[0],
          pant: casualPants.find((p) => p.product_id === 7 || (p.product_name || '').toLowerCase().includes('jean')) || casualPants[0],
          shoes: shoes.find((p) => p.product_id === 13) || shoes[0],
          watch: watches.find((p) => p.product_id === 6) || watches[0],
          colorDescription: 'casual Green Checked Shirt & Baggy Fit Jeans',
        },
      ];
    }

    // Filter valid candidate palettes
    const validPalettes = candidatePalettes.filter((pal) => pal.shirt && pal.pant);
    let chosenPalette = validPalettes[0] || candidatePalettes[0];

    if (wantsDifferent && validPalettes.length > 1) {
      // Find a palette that does not reuse the same primary shirt/pant product IDs or primary colors
      const distinct = validPalettes.find((pal) => {
        const sId = pal.shirt?.product_id;
        const pId = pal.pant?.product_id;
        const sColor = String(pal.shirt?.color || '').toLowerCase();
        const pColor = String(pal.pant?.color || '').toLowerCase();
        const hasIdMatch = (sId && previousProductIds.has(sId)) || (pId && previousProductIds.has(pId));
        const hasColorMatch = (sColor && previousColors.has(sColor)) || (pColor && previousColors.has(pColor));
        return !hasIdMatch && !hasColorMatch;
      });

      // If no completely disjoint palette, find one with at least a different shirt color
      const differentColor = validPalettes.find((pal) => {
        const sColor = String(pal.shirt?.color || '').toLowerCase();
        return sColor && !previousColors.has(sColor);
      });

      chosenPalette = distinct || differentColor || validPalettes[1] || validPalettes[0];
      reply = `Here is a different combination in a ${chosenPalette.colorDescription}: our **${chosenPalette.shirt.product_name}** paired with **${chosenPalette.pant.product_name}**, matching footwear, and a classic watch.`;
    } else {
      reply = `Here is your complete 4-piece combination in our ${chosenPalette.colorDescription}: **${chosenPalette.shirt.product_name}**, **${chosenPalette.pant.product_name}**, clean sneakers, and an analog watch.`;
    }

    chosenShirt = chosenPalette.shirt;
    chosenPant = chosenPalette.pant;
    chosenShoes = chosenPalette.shoes || shoes[0];
    if (chosenShirt && chosenShoes && !isShoeCompatibleWithTop(chosenShoes, chosenShirt)) {
      chosenShoes = shoes.find((sh) => isShoeCompatibleWithTop(sh, chosenShirt)) || chosenShoes;
    }
    chosenWatch = chosenPalette.watch || watches[0];
  }

  // Final safety guard: ensure shoe and top always obey image-based matching rules
  if (chosenShirt && chosenShoes && !isShoeCompatibleWithTop(chosenShoes, chosenShirt)) {
    chosenShoes = shoes.find((sh) => isShoeCompatibleWithTop(sh, chosenShirt)) || chosenShoes;
  }

  // Exact required order: Shirt, Pant, Shoes, Watch
  const products = [chosenShirt, chosenPant, chosenShoes, chosenWatch].filter(Boolean);
  return {
    reply,
    products,
    hasAnchoredLastOrder: isAnchored,
    suggestedPrompts: ['Need a fresh combo', 'Casual wear combo', 'Office wear combo', 'WISHLIST COMBO'],
  };
}

/**
 * Recommend clothes of similar types based on analyzing the user's wishlist
 * (Triggered by "More in this Style!" button)
 */
function recommendMoreInThisStyle({ wishlist = [], allProducts = [], cleanPrompt = '', tasteProfile = null }) {
  if (!Array.isArray(wishlist) || wishlist.length === 0) {
    return {
      reply: 'Your wishlist is currently empty! Heart items in our store to help me discover your personal style, then tap "More in this Style!"',
      products: [],
      suggestedPrompts: ['Casual wear combo', 'Office wear combo', 'WISHLIST COMBO'],
      isMoreInThisStyle: true,
    };
  }

  // 1. Analyze customer wishlist items
  let casualCount = 0;
  let formalCount = 0;
  const wishColors = new Set();
  const wishCategories = new Set();
  const wishProductIds = new Set();

  for (const w of wishlist) {
    if (!w) continue;
    const wId = Number(w.product_id || w.id || 0);
    if (wId) wishProductIds.add(wId);

    const form = getProductFormality(w);
    if (form === 'formal') formalCount++;
    else casualCount++;

    const c = String(w.color || '').toLowerCase().trim();
    if (c && c !== 'standard') wishColors.add(c);

    const sub = String(w.sub_category || w.category || '').toLowerCase();
    if (sub) wishCategories.add(sub);
  }

  const dominantFormality = casualCount >= formalCount ? 'casual' : 'formal';

  // 2. Filter store inventory for similar clothes matching the dominant formality
  // Exclude products already in customer's wishlist so they discover NEW similar clothes!
  const available = allProducts.filter((p) => {
    if (wishProductIds.has(p.product_id)) return false;
    // STRICT RULE: Never Match/Mix a Formal product and a Casual product!
    if (getProductFormality(p) !== dominantFormality) return false;
    return true;
  });

  // 3. Score candidate products
  const scored = available.map((p) => {
    let score = 0;
    const pColor = String(p.color || '').toLowerCase();
    const pSub = String(p.sub_category || '').toLowerCase();
    const pCat = String(p.category || '').toLowerCase();
    const pType = getGarmentType(p);

    // Prioritize Shirts and Pants (+25)
    if (pType === 'top' || pType === 'bottom') score += 25;

    // Matching sub_categories from wishlist (+30)
    for (const wc of wishCategories) {
      if (pSub.includes(wc) || pCat.includes(wc) || wc.includes(pSub)) {
        score += 30;
        break;
      }
    }

    // Matching colors from wishlist (+20)
    for (const wColor of wishColors) {
      if (pColor.includes(wColor) || wColor.includes(pColor)) {
        score += 20;
        break;
      }
    }

    return { product: p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const similarProducts = scored.slice(0, 4).map((s) => s.product);

  let reply = '';
  if (dominantFormality === 'casual') {
    reply = `Based on your wishlist's casual aesthetic, here are more casual shirts, oversized tees, and denim bottoms tailored to your style:`;
  } else {
    reply = `Based on your wishlist's sharp formal aesthetic, here are more crisp formal shirts and tailored trousers tailored to your style:`;
  }

  return {
    reply,
    products: similarProducts,
    suggestedPrompts: ['Need a fresh combo', 'Casual wear combo', 'Office wear combo', 'WISHLIST COMBO'],
    isMoreInThisStyle: true,
  };
}

/**
 * Generate humanized stylist response for contextual follow-up requests
 * (e.g. "matching pant for this shirt")
 */
function generateHumanizedContextualResponse(targetProduct, complementaryProducts) {
  const pName = targetProduct.product_name;
  const pColor = targetProduct.color;
  const pType = getGarmentType(targetProduct);
  const count = complementaryProducts.length;

  if (count === 0) {
    return `No complementary items currently available for ${pName}. Try asking for shirts, pants, or watches!`;
  }

  const p1 = complementaryProducts[0];
  const p2 = complementaryProducts[1];

  if (pType === 'top') {
    return p2
      ? `To pair with **${pName}**, our **${p1.product_name}** and **${p2.product_name}** create a balanced, confident contrast based on our color guide.`
      : `To pair with **${pName}**, our **${p1.product_name}** creates a sharp, well-coordinated contrast based on our color guide.`;
  } else {
    return p2
      ? `To pair with **${pName}**, our **${p1.product_name}** and **${p2.product_name}** offer an effortless, cohesive style based on our color guide.`
      : `To pair with **${pName}**, our **${p1.product_name}** offers an effortless, cohesive style based on our color guide.`;
  }
}

/**
 * Generate humanized stylist response for direct product searches (Short 1-2 lines)
 */
function generateHumanizedDirectResponse(cleanPrompt, products, isBuyer, buyerLastProduct) {
  const count = products.length;
  const lowerPrompt = cleanPrompt.toLowerCase();

  // If there are no products related to the user's query, reply simple message
  if (count === 0) {
    return `No products available matching your search. Please try a different query like shirts, cotton pants, baggy jeans, or analog watches!`;
  }

  const p1 = products[0];
  const p2 = products[1] || products[0];

  // White shirt specific response
  if (lowerPrompt.includes('white') && lowerPrompt.includes('shirt')) {
    return `Our **${p1.product_name}** is a crisp, versatile essential that pairs seamlessly with dark trousers or denim.`;
  }

  // Red / Maroon shirt specific response
  if (
    (lowerPrompt.includes('red') || lowerPrompt.includes('maroon')) &&
    lowerPrompt.includes('shirt') &&
    !lowerPrompt.includes('t-shirt')
  ) {
    return `Our **${p1.product_name}** delivers a rich, sophisticated shade that pairs handsomely with black or denim bottoms.`;
  }

  // Watches specific response
  if (lowerPrompt.includes('watch') || lowerPrompt.includes('watches') || lowerPrompt.includes('titan')) {
    return `Our **${p1.product_name}** brings timeless elegance and clean polish to any formal or casual look.`;
  }

  // General 2 products response
  return `Here are our top recommended styles matching "${cleanPrompt}" from our collection.`;
}

/**
 * Infer garment metadata (category, sub_category, color, garmentType) from product name/item
 */
function inferGarmentMetadata(itemOrName) {
  const name = String(itemOrName?.name || itemOrName?.product_name || itemOrName || '').trim();
  const lower = name.toLowerCase();

  let color = itemOrName?.color || '';
  if (!color || color === 'Standard') {
    if (lower.includes('white') || lower.includes('off-white')) color = 'White';
    else if (lower.includes('black')) color = 'Black';
    else if (lower.includes('navy')) color = 'Navy Blue';
    else if (lower.includes('blue') || lower.includes('denim')) color = 'Blue';
    else if (lower.includes('maroon') || lower.includes('burgundy') || lower.includes('wine')) color = 'Maroon';
    else if (lower.includes('pink')) color = 'Pink';
    else if (lower.includes('grey') || lower.includes('gray') || lower.includes('charcoal')) color = 'Grey';
    else if (lower.includes('olive') || lower.includes('green')) color = 'Olive Green';
    else if (lower.includes('beige') || lower.includes('khaki') || lower.includes('cream')) color = 'Beige';
    else if (lower.includes('brown')) color = 'Brown';
    else color = 'Blue';
  }

  let category = itemOrName?.category || '';
  let sub_category = itemOrName?.sub_category || '';

  if (
    lower.includes('jean') ||
    lower.includes('pant') ||
    lower.includes('trouser') ||
    lower.includes('chino') ||
    lower.includes('track')
  ) {
    category = 'Pants';
    sub_category = lower.includes('jean') ? 'Jeans' : lower.includes('track') ? 'Track Pants' : 'Cotton Pant';
  } else if (
    lower.includes('shirt') ||
    lower.includes('t-shirt') ||
    lower.includes('tee') ||
    lower.includes('polo')
  ) {
    category = lower.includes('tee') || lower.includes('t-shirt') ? 'T-Shirts' : 'Shirt';
    sub_category = lower.includes('formal')
      ? 'Formal Shirt'
      : lower.includes('oversized')
      ? 'Oversized'
      : 'Casual Shirt';
  } else if (lower.includes('watch') || lower.includes('analog')) {
    category = 'Accessories';
    sub_category = 'Watches';
    color = 'Classic';
  } else if (lower.includes('shoe') || lower.includes('sneaker')) {
    category = 'Accessories';
    sub_category = 'Shoes';
  }

  return {
    category: category || 'Pants',
    sub_category: sub_category || 'Jeans',
    color,
    name,
  };
}

/**
 * Resolve the buyer's last purchased product from MongoDB or passed payload
 */
async function resolveBuyerLastPurchase(lastPurchase, customerProfile) {
  try {
    // 1. Prioritize querying MongoDB Order collection for the customer's true latest order
    if (customerProfile && (customerProfile.email || customerProfile.phone || customerProfile.customer_id)) {
      const filter = [];
      if (customerProfile.email) {
        filter.push({ 'customer.email': customerProfile.email.trim().toLowerCase() });
      } else if (customerProfile.customer_id) {
        filter.push({ 'customer.id': Number(customerProfile.customer_id) });
      }

      if (filter.length > 0) {
        const latestOrder = await Order.findOne({ $or: filter })
          .sort({ created_at: -1, date: -1 })
          .lean();

        if (!latestOrder) {
          return null;
        }

        if (Array.isArray(latestOrder.items) && latestOrder.items.length > 0) {
          const item = latestOrder.items[0];
          const pId = Number(item.product_id);
          if (pId) {
            const prod = await Product.findOne({ product_id: pId })
              .select('-cost_price -pricing.cost_price -__v')
              .lean();
            if (prod) {
              const formatted = formatProductResponse(prod);
              formatted.product_name = item.name || formatted.product_name;
              return formatted;
            }
          }

          // Try token matching in active products (e.g. "BAGGY BLUE JEAN" matches "BLUE BAGGY FIT JEAN")
          const pName = String(item.name || '').trim();
          if (pName) {
            const prod = await Product.findOne({
              product_name: { $regex: new RegExp(pName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
            })
              .select('-cost_price -pricing.cost_price -__v')
              .lean();
            if (prod) return formatProductResponse(prod);

            const tokens = pName.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
            if (tokens.length > 0) {
              const allActive = await Product.find({ status: 'active' })
                .select('-cost_price -pricing.cost_price -__v')
                .lean();
              const matched = allActive.find((p) => {
                const lowerP = (p.product_name || '').toLowerCase();
                return tokens.filter((t) => lowerP.includes(t)).length >= 2;
              });
              if (matched) {
                const formatted = formatProductResponse(matched);
                formatted.product_name = pName;
                return formatted;
              }
            }
          }

          const meta = inferGarmentMetadata(item);
          return {
            product_id: pId || 0,
            product_name: meta.name || item.name,
            category: meta.category,
            sub_category: meta.sub_category,
            color: meta.color,
            price: item.price || 500,
          };
        }
      }
    }

    // 2. If explicit lastPurchase object was passed from frontend
    if (lastPurchase && (lastPurchase.product_id || lastPurchase.name || lastPurchase.product_name)) {
      const pId = Number(lastPurchase.product_id);
      if (pId) {
        const prod = await Product.findOne({ product_id: pId })
          .select('-cost_price -pricing.cost_price -__v')
          .lean();
        if (prod) {
          const formatted = formatProductResponse(prod);
          if (lastPurchase.name) formatted.product_name = lastPurchase.name;
          return formatted;
        }
      }

      // Try matching name in active catalog
      const pName = String(lastPurchase.name || lastPurchase.product_name || '').trim();
      if (pName) {
        const prod = await Product.findOne({
          product_name: { $regex: new RegExp(pName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
        })
          .select('-cost_price -pricing.cost_price -__v')
          .lean();
        if (prod) return formatProductResponse(prod);

        // Try token matching (e.g. "BAGGY BLUE JEAN" matches "BLUE BAGGY FIT JEAN")
        const tokens = pName.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
        if (tokens.length > 0) {
          const allActive = await Product.find({ status: 'active' })
            .select('-cost_price -pricing.cost_price -__v')
            .lean();
          const matched = allActive.find((p) => {
            const lowerP = (p.product_name || '').toLowerCase();
            return tokens.filter((t) => lowerP.includes(t)).length >= 2;
          });
          if (matched) {
            const formatted = formatProductResponse(matched);
            formatted.product_name = pName;
            return formatted;
          }
        }
      }

      // Infer metadata accurately from product name (never defaulting to pink shirt!)
      const meta = inferGarmentMetadata(lastPurchase);
      return {
        product_id: pId || 0,
        product_name: meta.name || 'Your Last Purchase',
        category: meta.category,
        sub_category: meta.sub_category,
        color: meta.color,
        price: lastPurchase.price || 500,
        attributes: lastPurchase.attributes || {},
      };
    }
  } catch (err) {
    console.warn('[aiStylistService.resolveBuyerLastPurchase error]:', err.message);
  }

  return null;
}

/**
 * Match user prompt keywords directly against MongoDB columns & IDs.
 * Always returns minimum two products if matches exist.
 * Returns empty array if no related products exist.
 */
async function matchProductsFromDatabase(prompt = '', limit = 2) {
  const {
    cleanPrompt,
    tokens,
    requestedId,
    maxPrice,
    requestedShirt,
    requestedTee,
    requestedPants,
    requestedWatch,
    requestedShoes,
    requestedFormalShoes,
    requestedCasualShoes,
    requestedFormalShirts,
    requestedCasualShirts,
    requestedPolo,
  } = parseSearchFlags(prompt);

  if (!cleanPrompt) return [];

  const allProducts = await Product.find({ status: 'active', stock: { $gt: 0 } })
    .select('-cost_price -pricing.cost_price -__v')
    .lean();

  await classifyShoesInCatalog(allProducts);
  const formatted = allProducts.map(formatProductResponse);

  // Check if unrelated query with zero matches across catalog
  const catalogWords = new Set([
    'shirt', 'shirts', 'pant', 'pants', 'jeans', 'jean', 'cotton', 'trouser', 'trousers',
    'chino', 'chinos', 'cargo', 'cargos', 'track', 'watch', 'watches', 'tshirt', 'tshirts',
    't-shirt', 'tee', 'tees', 'polo', 'pink', 'maroon', 'red', 'blue', 'white', 'black',
    'grey', 'gray', 'charcoal', 'analog', 'oversized', 'casual', 'formal', 'shoe', 'shoes',
    'sneakers', 'sneaker', 'footwear', 'loafer', 'loafers', 'oxford', 'oxfords', 'jordan',
  ]);
  const hasCatalogKeyword = tokens.some((t) => catalogWords.has(t) || requestedId !== null || maxPrice !== null);
  if (!hasCatalogKeyword && tokens.length > 0) {
    // Unrelated query (e.g. "yellow hoodie", "green jacket", "random")
    return [];
  }

  let requestedColorWords = [];
  for (const token of tokens) {
    if (COLOR_SYNONYMS[token]) {
      requestedColorWords = [...requestedColorWords, ...COLOR_SYNONYMS[token]];
    }
  }

  const scored = formatted.map((p) => {
    let score = 0;

    const name = String(p.product_name || '').toLowerCase();
    const cat = String(p.category || '').toLowerCase();
    const subCat = String(p.sub_category || '').toLowerCase();
    const color = String(p.color || '').toLowerCase();
    const fabric = String(p.attributes?.fabric || '').toLowerCase();
    const fit = String(p.attributes?.fit || '').toLowerCase();
    const sleeve = String(p.sleeve_type || '').toLowerCase();
    const occasion = Array.isArray(p.attributes?.occasion)
      ? p.attributes.occasion.join(' ').toLowerCase()
      : String(p.attributes?.occasion || '').toLowerCase();

    if (requestedShirt && cat !== 'shirt') return { product: p, score: -1 };
    if (requestedFormalShirts && getProductFormality(p) !== 'formal') return { product: p, score: -1 };
    if (requestedCasualShirts && getProductFormality(p) !== 'casual') return { product: p, score: -1 };
    if (requestedTee && !cat.includes('t-shirt')) return { product: p, score: -1 };
    if (requestedPolo && !subCat.includes('polo') && !name.includes('polo')) return { product: p, score: -1 };
    if (requestedPants && !cat.includes('pant')) return { product: p, score: -1 };
    if (requestedWatch && !cat.includes('accessor') && !subCat.includes('watch')) return { product: p, score: -1 };
    if (requestedShoes && !isShoeProduct(p)) return { product: p, score: -1 };
    if (requestedCasualShoes && getShoeType(p) !== 'sneaker') return { product: p, score: -1 };
    if (requestedFormalShoes && getShoeType(p) !== 'formal') return { product: p, score: -1 };

    if (requestedShoes || requestedShirt || requestedTee || requestedPants || requestedWatch) {
      score += 8;
    }

    if (requestedColorWords.length > 0) {
      const colorMatches = requestedColorWords.some((c) => color.includes(c) || name.includes(c));
      if (!colorMatches) return { product: p, score: -1 };
      score += 10;
    }

    if (requestedId && p.product_id === requestedId) score += 30;

    for (const token of tokens) {
      if (name.includes(token)) score += 5;
      if (cat.includes(token)) score += 4;
      if (subCat.includes(token)) score += 4;
      if (color.includes(token)) score += 5;
      if (fabric.includes(token)) score += 3;
      if (fit.includes(token)) score += 3;
      if (sleeve.includes(token)) score += 3;
      if (occasion.includes(token)) score += 2;
    }

    if (maxPrice && (p.price || 0) > maxPrice) score = -1;

    return { product: p, score };
  });

  const matched = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.product);

  if (matched.length === 0) return [];

  return matched.slice(0, Math.max(2, limit));
}

let genAIInstance = null;

function getGenAIClient() {
  const key = process.env.GEMINI_API_KEY;
  if (!key || !key.trim() || key === 'YOUR_GEMINI_API_KEY_HERE') {
    return null;
  }
  if (!genAIInstance) {
    genAIInstance = new GoogleGenerativeAI(key.trim());
  }
  return genAIInstance;
}

/**
 * Execute real Gemini Generative AI RAG Stylist Reasoning
 */
async function callGeminiStylist({
  cleanPrompt,
  conversationHistory = [],
  allProducts = [],
  buyerLastProduct = null,
  buyerName = '',
  isWelcome = false,
  tasteProfile = null,
  canAnchorLastOrder = false,
  isFreshCombo = false,
  comboOccasion = null,
  wishlist = [],
  isWishlistCombo = false,
  isDifferentCombo = false,
  isMoreInThisStyle = false,
  previousColors = new Set(),
}) {
  const genAI = getGenAIClient();
  if (!genAI) return null;

  const exId = isFreshCombo ? Number(buyerLastProduct?.product_id || 0) : 0;
  const eligibleProducts = exId ? allProducts.filter((p) => p.product_id !== exId) : allProducts;

  // Extract all product IDs and product names that were already shown in previous turns
  const previouslyShownProductIds = new Set();
  if (exId) previouslyShownProductIds.add(exId);

  if (Array.isArray(conversationHistory)) {
    for (const msg of conversationHistory) {
      if (Array.isArray(msg.products)) {
        for (const p of msg.products) {
          if (p.product_id) previouslyShownProductIds.add(Number(p.product_id));
        }
      }
      const boldMatches = (msg.text || '').match(/\*\*([^*]+)\*\*/g);
      if (boldMatches) {
        for (const bm of boldMatches) {
          const raw = bm.replace(/\*\*/g, '').toLowerCase().trim();
          const matchP = allProducts.find(
            (p) => p.product_name.toLowerCase() === raw || p.product_name.toLowerCase().includes(raw)
          );
          if (matchP) {
            previouslyShownProductIds.add(Number(matchP.product_id));
          }
        }
      }
    }
  }

  // Build live catalog inventory summary for grounding (anti-hallucination)
  const catalogSummary = eligibleProducts
    .map((p) => {
      const shoeTag = isShoeProduct(p)
        ? ` | Shoe Type (from image): ${getShoeType(p) === 'formal' ? 'Formal Shoe' : 'Sneaker'}`
        : '';
      return `• ID: ${p.product_id} | Name: "${p.product_name}" | Category: ${p.category} (${p.sub_category || ''})${shoeTag} | Color: ${p.color} | Price: ₹${p.price}`;
    })
    .join('\n');

  const detectedOccasion = comboOccasion || detectComboOccasion(cleanPrompt);
  const lastType = buyerLastProduct ? getGarmentType(buyerLastProduct) : null;
  const lastFormality = buyerLastProduct ? getProductFormality(buyerLastProduct) : null;

  const isSpecialMode = Boolean(
    isWelcome || isMoreInThisStyle || isWishlistCombo || detectedOccasion
  );
  const intent = classifyMessageIntent(cleanPrompt);
  const isPairingRequest = !isSpecialMode && intent.isPairingRequest;
  const isDirectCatalogSearch = !isSpecialMode && intent.isDirectCatalogSearch;
  const isConversationalOnly = !isSpecialMode && intent.isConversationalOnly;

  // Format previous conversation turns ONLY when pairing or in multi-turn combo mode.
  // Never pass prior product turns for direct searches or conversational messages so
  // chats lasting 2+ turns never hijack the query into an unsolicited matching response.
  const historyText =
    isDirectCatalogSearch || isConversationalOnly
      ? '(Treat this message independently — do NOT match or pair with earlier chat items.)'
      : (conversationHistory || [])
          .slice(-6)
          .map((m) => `${m.role === 'user' ? 'Customer' : 'Stylist'}: ${m.text}`)
          .join('\n');

  const systemPrompt = `You are the official AI Personal Fashion Stylist for "Buy & Bye" men's fashion store.

CRITICAL RULES (NON-NEGOTIABLE):
1. LENGTH: Very short and get straight to the point. Finish your entire response in just ONE or TWO lines maximum (1-2 sentences). Never write lengthy paragraphs, bullet points, or essays.
2. NO GREETINGS / NO WELCOME: Do NOT start with "Hello", "Hi", "Welcome to Buy & Bye", or any introductory pleasantries. Get straight to the answer or styling recommendation.
3. FOLLOW-UP DEDUPLICATION:
   - When the user asks for a matching or complementary item for a previously discussed product (e.g., asking for matching pants for a previously shown shirt), ONLY output the NEW matching product IDs in RECOMMENDED_PRODUCTS.
   - Do NOT include the previous product in RECOMMENDED_PRODUCTS. Only display the newly recommended products for this turn.
   ${
     isPairingRequest && previouslyShownProductIds.size > 0
       ? `PREVIOUSLY SHOWN PRODUCTS IN CHAT: [${[...previouslyShownProductIds].join(', ')}] (Do not repeat these unless customer specifically asks for them again).`
       : ''
   }
4. PRIORITISE SHIRTS AND PANTS BEFORE SHOES:
   - In all standard suggestions and matching recommendations, you MUST prioritize Shirts and Pants before Shoes.
   - When suggesting matching items for a purchase (or for an item in chat), always recommend matching Shirts or Pants.
   - NEVER suggest Shoes ahead of Shirts or Pants! Do NOT replace a matching shirt or pant with shoes.
   - Shoes should ONLY be included if the user explicitly asks for shoes or asks for a complete combo (partywear, casual wear, office wear, combo).
5. COLOR PAIRING RULES:
- Navy Blue + Beige | Black + Grey | White + Olive Green | Maroon + Black | Light Blue + White
- Mustard Yellow + Navy Blue | Pastel Pink + Cream | Rust Orange + Denim Blue | Forest Green + Beige
- Charcoal Grey + Cream | Chocolate Brown + Off-White | Burgundy + Navy Blue | Sky Blue + Grey
- Brown + Cream | Forest Green + Khaki | Teal + Beige | Burgundy + Grey | Lavender + White
- Sage Green + White | Wine + Beige | Tan + Navy Blue | Coral + Light Grey | Chocolate Brown + Olive Green
- Rust Orange + Black | Denim Blue + Off-White | Olive Green + Black | Navy Blue + White
- Dark Green + Black | Light Grey + Navy Blue | Black + White, Blue
(If primary match is not in stock, use secondary neutrals: Black, Blue, Grey, or White from our store).

CUSTOMER STYLE & TASTE (ANALYZED FROM WISHLIST & PREVIOUS ORDERS):
• Preferred colors: ${tasteProfile?.preferredColors?.join(', ') || 'Blue, Black, White'}
• Preferred styles: ${tasteProfile?.preferredStyles?.join(', ') || 'Casual Shirt, Jeans, Analog Watch'}
• Wishlist items: ${tasteProfile?.wishlistHighlights || 'None'}
Incorporate these personal color and style preferences to tailor your recommendation.

OCCASION & FORMALITY (STRICT RULES):
- STRICT RULE: The combination should always be a Casual Shirt/Tee + Casual Pant (like jeans).
- NEVER match a Formal product and a Casual product as a combo/pair!
- Formal shirts pair ONLY with formal/cotton trousers & formal shoes (NO JEANS, NO TRACK PANTS, NO OVERSIZED PANTS).
- STRICT RULE: NEVER pair oversized pants or track pants with shirts (formal, casual, or checked)! Shirts pair ONLY with jeans or chinos/cotton trousers.
- Oversized pants and track pants are STRICTLY reserved ONLY for T-shirts and hoodies.
- STRICT SHOE MATCHING RULES (BASED ON SHOE IMAGE CLASSIFICATION):
  * Formal shoes ONLY match with Polo T-Shirts and Formal Shirts (NEVER with round-neck/oversized T-shirts or casual shirts).
  * Sneakers ONLY match with T-Shirts (round-neck/oversized) and Casual Shirts (NEVER with Formal Shirts or Polo T-Shirts).

${
  isMoreInThisStyle && Array.isArray(wishlist) && wishlist.length > 0
    ? `MORE IN THIS STYLE MODE:
- The customer tapped "More in this Style!" to discover clothes of similar types and aesthetic based on their wishlist.
- Their wishlist items are:
${wishlist.map((w, idx) => `  ${idx + 1}. "${w.product_name || w.name}" (${w.color || 'Standard'}, ${w.category || 'Garment'}, Formality: ${getProductFormality(w)})`).join('\n')}
- STRICT RULE: Formality must be 100% consistent! If their wishlist is casual, recommend ONLY casual clothes (casual shirts, oversized tees, jeans, track pants). If formal, recommend ONLY formal clothes. Never mix formal and casual!
- Exclude items already in their wishlist so they discover new items.
- In your 1-2 line response, introduce these similar clothes matching their wishlist style.
- In RECOMMENDED_PRODUCTS: return 2 to 4 product IDs of similar types.`
    : isWishlistCombo && Array.isArray(wishlist) && wishlist.length > 0
    ? `WISHLIST COMBO MODE:
- The customer tapped "WISHLIST COMBO".
- Their wishlisted items are:
${wishlist.map((w, idx) => `  ${idx + 1}. ID: ${w.product_id || w.id || ''} | "${w.product_name || w.name}" (${w.color || 'Standard'}, ${w.category || 'Garment'}, Formality: ${getProductFormality(w)})`).join('\n')}
- STRICT RULE (NON-NEGOTIABLE): The items in the customer's wishlist MUST NOT be suggested as they are already in the wishlist! Do NOT suggest any product that is already present in the customer's wishlist.
- Instead, analyse the rest of the store inventory products (excluding all items currently in their wishlist) and suggest pairing items exclusively from the remaining catalog items based on our color matching guide and opposite garment rules (shirts pair with pants; pants pair with shirts).
- In your 1-2 line response, introduce the matching pairs for their wishlisted items.
- In RECOMMENDED_PRODUCTS: return the matching complementary product IDs from the remaining catalog items (up to 5 items).`
    : detectedOccasion
    ? canAnchorLastOrder && buyerLastProduct
      ? `COMPLETE 4-PIECE COMBINATION (STYLED AROUND LAST PURCHASE):
- The customer is asking for "${detectedOccasion}".
- Their last ordered product is "${buyerLastProduct.product_name}" (Category: ${buyerLastProduct.category}, Color: ${buyerLastProduct.color}).
- Because this item matches the requested occasion, you MUST incorporate this last ordered item (ID: ${buyerLastProduct.product_id}) into the combination as the ${lastType === 'bottom' ? 'Pant' : 'Shirt'}!
- Select the remaining 3 pieces from store inventory to complete the 4-piece look:
  1. Shirt ${lastType === 'top' ? `(ANCHORED: ID ${buyerLastProduct.product_id} "${buyerLastProduct.product_name}")` : '(Select matching shirt)'}
  2. Pant ${lastType === 'bottom' ? `(ANCHORED: ID ${buyerLastProduct.product_id} "${buyerLastProduct.product_name}")` : '(Select matching pant)'}
  3. Shoes (Select matching sneakers)
  4. Watch (Select matching analog watch)
- In RECOMMENDED_PRODUCTS: return all 4 product IDs in exact order: [shirt_id, pant_id, shoe_id, watch_id]!
- In your 1-2 line response, mention that the combination is styled around their last ordered **${buyerLastProduct.product_name}**.`
      : isDifferentCombo
      ? `DIFFERENT COMBO / COLOR PALETTE VARIATION:
- The customer requested a DIFFERENT combo with DIFFERENT colors from previously suggested outfits!
- Previously shown product IDs: [${[...previouslyShownProductIds].join(', ')}]
- Previously used colors: [${[...previousColors].join(', ')}]
- You MUST create a fresh 4-piece combination ([shirt_id, pant_id, shoe_id, watch_id]) featuring a DIFFERENT color palette (e.g. if previous was White+Black, switch to Maroon+White or Green+Grey or Blue+White) and different items from store inventory.
- In your 1-2 line response, highlight the fresh colorway.`
      : isFreshCombo
      ? `FRESH 4-PIECE COMBINATION (EXCLUDE LAST ORDER):
- The customer specifically requested a fresh combo!
- You MUST strictly EXCLUDE their previously purchased item "${buyerLastProduct?.product_name || 'last order'}" (ID: ${buyerLastProduct?.product_id || 0}).
- Select a completely fresh 4-piece combination from available inventory:
  1. Shirt, 2. Pant, 3. Shoes, 4. Watch
- In RECOMMENDED_PRODUCTS: return all 4 fresh product IDs in exact order: [shirt_id, pant_id, shoe_id, watch_id]!`
      : `COMPLETE 4-PIECE COMBINATION MODE:
- The customer is specifically asking for "${detectedOccasion}".
${buyerLastProduct && getProductFormality(buyerLastProduct) !== 'formal' && detectedOccasion === 'officewear' ? '- NOTE: The customer previously bought casual jeans, but they are asking for OFFICE WEAR. Do NOT include casual jeans in a formal/office combo! Generate a proper formal combination with formal shirt and formal/cotton trousers.' : ''}
- You MUST generate a complete 4-piece combination from store inventory:
  1. Shirt (or T-shirt appropriate for ${detectedOccasion})
  2. Pant (Trousers or Jeans matching the shirt and ${detectedOccasion})
  3. Shoes (Sneakers from inventory)
  4. Watch (Analog Watch from inventory)
- In RECOMMENDED_PRODUCTS, you MUST return all 4 product IDs in exact order: [shirt_id, pant_id, shoe_id, watch_id]!
- In your 1-2 line response, introduce this complete combination tailored to their requested occasion.`
    : isWelcome && buyerLastProduct
    ? `INITIAL CONVERSATION START (WELCOME STATE - FIRST RESPONSE FOR RETURNING BUYER):
- The customer previously purchased: "${buyerLastProduct.product_name}" (Color: ${buyerLastProduct.color}, Category: ${buyerLastProduct.category}, Formality: ${lastFormality}, Garment Type: ${lastType}).
- CRITICAL CROSS-CATEGORY STYLING RULES (NON-NEGOTIABLE):
  * NEVER suggest the same garment type as their purchase! (NEVER suggest T-Shirt for T-Shirt, Shirt for Shirt, or Pant for Pant).
  * If the purchased product was a TOP (T-Shirt or Shirt): You MUST recommend 2 matching BOTTOMS (Pants, Jeans, Chinos, Trousers) from store inventory that pair with it. Under NO circumstances should a shirt or t-shirt be suggested for a top!
  * If the purchased product was a BOTTOM (Pants, Jeans, Trousers): You MUST recommend 2 matching TOPS (Shirts, T-Shirts) from store inventory that pair with it. Under NO circumstances should pants be suggested for pants!
  * Formality matching: Casuals must match only with casuals, formals with formals.
  * Pattern rules:
    - If customer bought a T-Shirt: recommend casual bottoms (jeans, chinos, cargos, oversized pants).
    - If customer bought a Formal Shirt: recommend formal trousers only (no jeans, no oversized pants).
    - If customer bought a Casual Shirt: recommend jeans, chinos, or casual cotton pants (strictly NO oversized pants).
    - If customer bought a Checked Shirt: recommend jeans or trousers.
- In your 1-2 line greeting, welcome them back and introduce the 2 matching pieces that pair with their previously purchased ${lastType === 'top' ? (String(buyerLastProduct.product_name).toLowerCase().includes('t-shirt') || String(buyerLastProduct.product_name).toLowerCase().includes('tee') ? 't-shirt' : 'shirt') : 'pants'}.
- In RECOMMENDED_PRODUCTS: return the 2 complementary matching product IDs only!`
    : isWelcome && Array.isArray(wishlist) && wishlist.length > 0
    ? `INITIAL CONVERSATION START (NEW USER WITH WISHLIST - FIRST RESPONSE):
- ALWAYS SHOW SHIRT AS THE SUGGESTION IN THE FIRST RESPONSE!
- The customer has NO previous orders, but has items in their wishlist.
- Their latest wishlisted item is: "${(wishlist[wishlist.length - 1].product_name || wishlist[wishlist.length - 1].name)}".
- Welcome them warmly in ONE sentence and recommend 2 stylish shirts from inventory tailored to their aesthetic.
- In RECOMMENDED_PRODUCTS: return 2 shirt product IDs only!`
    : isConversationalOnly
    ? `PERSONAL COSTUME DESIGNER & CONVERSATIONAL CHATBOT MODE (FRIENDLY, POLITE & EMPATHETIC):
- Act as the customer's dedicated **Personal Costume Designer** for BUY & BYE, not just a product catalog search bot.
- Always focus first on **what the customer needs** and **what suits them** (their occasion, personality, comfort, color harmony, fit, and vibe), rather than pushing products we have in stock.
- Understand the customer's question or message and answer it directly, thoughtfully, and relevantly.
- SHOP INFORMATION (Use this whenever asked about our store, address, location, timing, hours, or whether we are open/closed today):
  * Shop Address: ${getShopInfo().address}
  * Store Timings: ${getShopInfo().timing}
  * Weekly Holiday: ${getShopInfo().holiday} (Open all other days: Friday to Wednesday)
  * Today's Status (${getShopInfo().todayName}): ${getShopInfo().statusText}
- Always be kind, respectful, and encouraging — NEVER hurt human emotions, never judge, and never be rude or dismissive.
- If the question is outside your knowledge, unanswerable, or cannot be handled, respond with a sincere, polite apology (e.g., "I'm truly sorry, I don't have enough information to answer that right now, but I'd be happy to help you with anything else!") and offer gentle help.
- Do NOT force or pitch products unless the customer asked for them; output RECOMMENDED_PRODUCTS: [] when no product is needed.`
    : isPairingRequest
    ? `EXPLICIT MATCHING / PAIRING MODE:
- The customer explicitly asked for matching or pairing items for a particular product!
- Identify the referenced product from their message (or the most recently discussed product in CONVERSATION HISTORY if they said "this" / "it") and return 1-2 compatible complementary products from store inventory following all color & strict shoe-matching rules.
- Highlight why the recommended pieces pair well with that product.`
    : `PERSONAL COSTUME DESIGNER SEARCH RULES:
- Act as the customer's **Personal Costume Designer**: read the customer's request ("${cleanPrompt}") **word by word**, focus 100% on what they need, and explain briefly why these pieces suit them.
- MULTI-ITEM REQUESTS: If the customer asks for multiple items together (e.g. "Blue Shirt and Black pant"), you MUST find and return matching product IDs for **EVERY** requested item (e.g. both the Blue Shirt AND the Black Pant) in RECOMMENDED_PRODUCTS.
- End your reply on a warm, positive, and encouraging note (e.g., wishing them a confident, great look).
- Return ONLY products from inventory that directly match the requested category, formality, color, and subtype.`
}

AVAILABLE STORE INVENTORY (Only recommend products from this list):
${catalogSummary}

METADATA FORMAT (Required at the very end of your response):
RECOMMENDED_PRODUCTS: [${detectedOccasion ? 'shirt_id, pant_id, shoe_id, watch_id' : isWishlistCombo ? 'id1, id2, id3, id4, id5' : 'id1, id2'}]
SUGGESTED_PROMPTS: ["prompt 1", "prompt 2", "prompt 3", "prompt 4"]
(Note: ${
  detectedOccasion
    ? 'RECOMMENDED_PRODUCTS MUST contain all 4 product IDs: [shirt_id, pant_id, shoe_id, watch_id].'
    : isWishlistCombo
    ? 'RECOMMENDED_PRODUCTS should contain up to 5 matching product IDs for the wishlist items.'
    : 'RECOMMENDED_PRODUCTS should only contain 1 or 2 NEW product IDs that were NOT already shown in previous messages. If user\'s question is purely informational and no new product is needed, output: RECOMMENDED_PRODUCTS: [].'
});`;

  const userQuery = cleanPrompt || (isWelcome ? 'Recommend top outfits matching my style.' : 'Hello');

  const fullPrompt = `${systemPrompt}\n\nCONVERSATION HISTORY:\n${historyText || '(No previous messages)'}\n\nCUSTOMER: ${userQuery}\n\nAI STYLIST:`;

  const modelCandidates = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  for (const modelName of modelCandidates) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 350,
        },
      });

      const generatePromise = model.generateContent(fullPrompt);
      let timeoutHandle;
      const timeoutPromise = new Promise((_, reject) => {
        timeoutHandle = setTimeout(
          () => reject(new Error('AI server busy for more than 1.5 minutes (90s limit reached)')),
          90000
        );
      });

      const response = await Promise.race([generatePromise, timeoutPromise]).finally(() => {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      });
      const rawText = response.response.text();
      if (!rawText) continue;

      // Extract RECOMMENDED_PRODUCTS
      let recommendedIds = [];
      const recMatch = rawText.match(/RECOMMENDED_PRODUCTS:\s*\[([^\]]*)\]/i);
      if (recMatch && recMatch[1]) {
        recommendedIds = recMatch[1]
          .split(',')
          .map((id) => Number(id.trim()))
          .filter((id) => !isNaN(id) && id > 0);
      }

      // Extract SUGGESTED_PROMPTS
      let suggestedPrompts = [];
      const promptMatch = rawText.match(/SUGGESTED_PROMPTS:\s*\[([^\]]*)\]/i);
      if (promptMatch && promptMatch[1]) {
        try {
          suggestedPrompts = JSON.parse(`[${promptMatch[1]}]`);
        } catch {
          suggestedPrompts = promptMatch[1]
            .split(',')
            .map((s) => s.replace(/["']/g, '').trim())
            .filter(Boolean);
        }
      }

      // Clean the metadata lines from the user-visible reply
      let cleanReply = rawText
        .replace(/RECOMMENDED_PRODUCTS:\s*\[[^\]]*\]/gi, '')
        .replace(/SUGGESTED_PROMPTS:\s*\[[^\]]*\]/gi, '')
        .trim();

      // Strip any accidental greeting boilerplate at the start (except in welcome or conversational mode)
      if (!isWelcome && !isConversationalOnly) {
        cleanReply = cleanReply
          .replace(/^(hello there[!.,]?|hello[!.,]?|hi there[!.,]?|hi[!.,]?|hey there[!.,]?|hey[!.,]?|welcome back[!.,]?|welcome to buy & bye[!.,]?|welcome[!.,]?|back[!.,]?)\s*/i, '')
          .replace(/^(i'm thrilled to be your personal stylist today[!.,]?|i'm your personal fashion stylist[!.,]?|welcome to buy & bye[^.!?\n]*[.!?\n]*)\s*/i, '')
          .trim();
      } else {
        // Fix any accidental truncation like "Back! ..." to "Welcome back! ..."
        cleanReply = cleanReply.replace(/^back[!.,]?\s*/i, 'Welcome back! ');
      }

      if (cleanReply.length > 0) {
        cleanReply = cleanReply.charAt(0).toUpperCase() + cleanReply.slice(1);
      }

      // Check if this query is an explicit follow-up asking for a complementary pairing
      const isPairingFollowUp = isPairingRequest;

      let finalProductIds = recommendedIds;
      if (isPairingFollowUp && previouslyShownProductIds.size > 0 && !comboOccasion) {
        // Exclude previously shown products so only the NEW matching pieces appear
        finalProductIds = recommendedIds.filter((id) => !previouslyShownProductIds.has(id));
      }

      let resolvedProducts = [];
      let wishlistPairs = [];

      if (isMoreInThisStyle) {
        resolvedProducts = finalProductIds
          .map((id) => eligibleProducts.find((p) => p.product_id === id))
          .filter(Boolean)
          .slice(0, 4);

        if (resolvedProducts.length === 0) {
          const fallbackSim = recommendMoreInThisStyle({ wishlist, allProducts, cleanPrompt, tasteProfile });
          resolvedProducts = fallbackSim.products;
        }

        return {
          reply: cleanReply,
          products: resolvedProducts,
          suggestedPrompts: ['Need a fresh combo', 'Casual wear combo', 'Office wear combo', 'WISHLIST COMBO'],
          isMoreInThisStyle: true,
        };
      }

      if (isWishlistCombo && Array.isArray(wishlist) && wishlist.length > 0) {
        const targetWishlist = wishlist.slice(-5);
        // Collect ALL IDs in customer's wishlist to NEVER suggest them
        const allWishlistIds = new Set(
          (Array.isArray(wishlist) ? wishlist : [])
            .map((w) => Number(w?.product_id || w?.id || 0))
            .filter((id) => id > 0)
        );

        // Filter store inventory to exclude items already present in wishlist
        const restOfProducts = eligibleProducts.filter((p) => !allWishlistIds.has(p.product_id));
        const usedPairIds = new Set(allWishlistIds);

        for (const wItem of targetWishlist) {
          const wId = Number(wItem?.product_id || wItem?.id || 0);
          const fullW = (wId && allProducts.find((p) => p.product_id === wId)) || {
            product_id: wId || Math.floor(Math.random() * 100000),
            product_name: wItem.product_name || wItem.name || 'Wishlist Item',
            color: wItem.color || 'Standard',
            category: wItem.category || 'Garment',
            sub_category: wItem.sub_category || '',
            price: wItem.price || 500,
            image: wItem.image || (wItem.media && wItem.media.primary_image) || '',
          };

          // Ensure color and garment type are accurately inferred
          const meta = inferGarmentMetadata(fullW);
          if (wItem.color && wItem.color !== 'Standard') {
            fullW.color = wItem.color;
          } else if (meta.color) {
            fullW.color = meta.color;
          }
          if (meta.category) fullW.category = meta.category;
          if (meta.sub_category) fullW.sub_category = meta.sub_category;

          const neededType = getGarmentType(fullW) === 'top' ? 'bottom' : 'top';
          const wishForm = getProductFormality(fullW);

          // Check if Gemini recommended a matching piece for this item (MUST NOT BE IN WISHLIST!)
          let matchedProd = null;
          for (const recId of finalProductIds) {
            if (!usedPairIds.has(recId) && !allWishlistIds.has(recId)) {
              const cand = restOfProducts.find((p) => p.product_id === recId);
              if (cand && getGarmentType(cand) === neededType && getProductFormality(cand) === wishForm) {
                matchedProd = cand;
                usedPairIds.add(recId);
                break;
              }
            }
          }

          // If not matched, use color matching engine on the rest of store products
          if (!matchedProd) {
            const comps = findComplementaryProducts(fullW, restOfProducts, 5, usedPairIds);
            matchedProd = comps.find((p) => !usedPairIds.has(p.product_id) && !allWishlistIds.has(p.product_id)) || comps[0];
            if (matchedProd && !allWishlistIds.has(matchedProd.product_id)) {
              usedPairIds.add(matchedProd.product_id);
            } else {
              matchedProd = null;
            }
          }

          if (matchedProd) {
            wishlistPairs.push({
              wishlistItem: fullW,
              pairedProduct: matchedProd,
              pairingReason: `${fullW.color || 'Neutral'} + ${matchedProd.color || 'Neutral'}`,
            });
          }
        }

        resolvedProducts = wishlistPairs.map((p) => p.pairedProduct);
      } else if (detectedOccasion) {
        // Complete 4-piece combination: Shirt, Pant, Shoes, Watch
        const anchorProd = canAnchorLastOrder ? buyerLastProduct : null;
        const excludeProd = isFreshCombo ? buyerLastProduct : null;
        const defaultCombo = buildOccasionCombo(
          detectedOccasion,
          eligibleProducts,
          cleanPrompt,
          anchorProd,
          excludeProd,
          previouslyShownProductIds,
          previousColors
        );
        let shirt = null, pant = null, shoe = null, watch = null;

        if (anchorProd) {
          const aType = getGarmentType(anchorProd);
          if (aType === 'bottom') pant = anchorProd;
          else if (aType === 'top') shirt = anchorProd;
        }

        for (const id of finalProductIds) {
          if (excludeProd && id === excludeProd.product_id) continue;
          const prod = eligibleProducts.find((p) => p.product_id === id);
          if (!prod) continue;
          const gType = getGarmentType(prod);
          const name = (prod.product_name || '').toLowerCase();
          const sub = (prod.sub_category || '').toLowerCase();
          const cat = (prod.category || '').toLowerCase();

          if (!shoe && (cat.includes('shoe') || sub.includes('shoe') || name.includes('shoe') || name.includes('sneaker'))) {
            shoe = prod;
          } else if (!watch && (cat.includes('accessor') || sub.includes('watch') || name.includes('watch'))) {
            watch = prod;
          } else if (!pant && gType === 'bottom') {
            pant = prod;
          } else if (!shirt && gType === 'top') {
            shirt = prod;
          }
        }

        // Fill any missing category from defaultCombo to guarantee complete 4-piece combination
        if (!shirt) shirt = defaultCombo.products.find(p => getGarmentType(p) === 'top') || defaultCombo.products[0];
        if (!pant) pant = defaultCombo.products.find(p => getGarmentType(p) === 'bottom') || defaultCombo.products[1];
        if (!shoe) shoe = defaultCombo.products.find(p => isShoeProduct(p)) || defaultCombo.products[2];
        if (shirt && shoe && !isShoeCompatibleWithTop(shoe, shirt)) {
          shoe =
            eligibleProducts.find((p) => isShoeProduct(p) && isShoeCompatibleWithTop(p, shirt)) ||
            defaultCombo.products.find((p) => isShoeProduct(p) && isShoeCompatibleWithTop(p, shirt)) ||
            shoe;
        }
        if (!watch) watch = defaultCombo.products.find(p => (p.category || '').toLowerCase().includes('accessor') || (p.sub_category || '').toLowerCase().includes('watch') || (p.product_name || '').toLowerCase().includes('watch')) || defaultCombo.products[3];

        resolvedProducts = [shirt, pant, shoe, watch].filter(Boolean);
      } else {
        // Prioritise Shirts and Pants before Shoes in standard suggestions
        const isShoeQuery = /(shoe|shoes|sneaker|sneakers|footwear|loafer|oxford)/i.test(cleanPrompt);
        let candidateIds = finalProductIds;

        if (!isShoeQuery) {
          candidateIds = candidateIds.filter((id) => {
            const p = allProducts.find((item) => item.product_id === id);
            if (!p) return true;
            return !isShoeProduct(p);
          });
        }

        resolvedProducts = candidateIds
          .map((id) => allProducts.find((p) => p.product_id === id))
          .filter(Boolean)
          .slice(0, 2);

        if (isConversationalOnly) {
          // Never suggest products in chat box after starting a conversation unless user searches or asks for matching/pair
          resolvedProducts = [];
        } else if (isDirectCatalogSearch) {
          const sf = intent.flags;
          resolvedProducts = resolvedProducts.filter((p) => {
            const cat = String(p.category || '').toLowerCase();
            const subCat = String(p.sub_category || '').toLowerCase();
            const name = String(p.product_name || '').toLowerCase();
            if (sf.requestedShirt && cat !== 'shirt') return false;
            if (sf.requestedFormalShirts && getProductFormality(p) !== 'formal') return false;
            if (sf.requestedCasualShirts && getProductFormality(p) !== 'casual') return false;
            if (sf.requestedTee && !cat.includes('t-shirt')) return false;
            if (sf.requestedPolo && !subCat.includes('polo') && !name.includes('polo')) return false;
            if (sf.requestedPants && !cat.includes('pant')) return false;
            if (sf.requestedWatch && !cat.includes('accessor') && !subCat.includes('watch')) return false;
            if (sf.requestedShoes) {
              if (!isShoeProduct(p)) return false;
              if (sf.requestedCasualShoes && getShoeType(p) !== 'sneaker') return false;
              if (sf.requestedFormalShoes && getShoeType(p) !== 'formal') return false;
            }
            return true;
          });

          const replyHasPairingPhrasing = /\b(?:pair(?:s|ed|ing)?\s+(?:your|with|this)|to\s+match\s+(?:your|this)|goes\s+with\s+your)\b/i.test(cleanReply);
          if (resolvedProducts.length === 0 || replyHasPairingPhrasing) {
            const dbMatches = await matchProductsFromDatabase(cleanPrompt, sf.requestedShoes ? 4 : 2);
            if (resolvedProducts.length === 0) {
              resolvedProducts = dbMatches;
            }
            cleanReply = generateHumanizedDirectResponse(cleanPrompt, resolvedProducts, false, null);
          }
        }

        if (isWelcome && buyerLastProduct) {
          // Cross-category complementary matching for returning buyer (NEVER same garment type!)
          const targetType = getGarmentType(buyerLastProduct);
          const neededType = targetType === 'top' ? 'bottom' : 'top';
          const exId = Number(buyerLastProduct.product_id || 0);

          // Keep recommended products that match the complementary neededType (and strict shoe rules if shoes)
          resolvedProducts = resolvedProducts.filter((p) => {
            if (p.product_id === exId || getGarmentType(p) !== neededType) return false;
            if (targetType === 'shoes' && neededType === 'top') {
              return isShoeCompatibleWithTop(buyerLastProduct, p);
            }
            return true;
          });

          // If Gemini didn't return enough complementary items, use findComplementaryProducts to guarantee 2 perfect matching pieces
          if (resolvedProducts.length < 2) {
            const comps = findComplementaryProducts(buyerLastProduct, allProducts, 2);
            for (const cp of comps) {
              if (!resolvedProducts.some((rp) => rp.product_id === cp.product_id)) {
                resolvedProducts.push(cp);
                if (resolvedProducts.length >= 2) break;
              }
            }
          }
        } else if (resolvedProducts.length === 1 && isPairingFollowUp) {
          if (intent.flags.requestedShoes) {
            const existing = resolvedProducts[0];
            const anotherShoe = allProducts.find(
              (p) => isShoeProduct(p) && p.product_id !== existing.product_id && getShoeType(p) === getShoeType(existing)
            );
            if (anotherShoe) resolvedProducts.push(anotherShoe);
          } else {
            const targetProd =
              findReferencedProductInPrompt(cleanPrompt, allProducts, intent.flags) ||
              extractLastBotProduct(conversationHistory, allProducts) ||
              resolvedProducts[0];
            const preferredType = intent.flags.requestedPants
              ? 'bottom'
              : intent.flags.requestedShirt || intent.flags.requestedTee
              ? 'top'
              : null;
            const comp = findComplementaryProducts(targetProd, allProducts, 2, new Set(), preferredType);
            for (const c of comp) {
              if (!resolvedProducts.some((rp) => rp.product_id === c.product_id)) {
                resolvedProducts.push(c);
                if (resolvedProducts.length >= 2) break;
              }
            }
          }
        }

        // If still empty on a pairing follow-up, find new complementary pairing from inventory
        if (resolvedProducts.length === 0 && isPairingFollowUp) {
          const targetProd =
            findReferencedProductInPrompt(cleanPrompt, allProducts, intent.flags) ||
            extractLastBotProduct(conversationHistory, allProducts);
          if (targetProd) {
            const comp = findComplementaryProducts(targetProd, allProducts, 2);
            const unshownComp = comp.filter((p) => !previouslyShownProductIds.has(p.product_id));
            if (unshownComp.length > 0) {
              resolvedProducts = unshownComp.slice(0, 2);
            }
          }
        }
      }

      if (isWishlistCombo) {
        // Remove "Need a fresh combo" from the below of the Wishlist combo's Response
        suggestedPrompts = suggestedPrompts.filter((p) => !/fresh\s*combo/i.test(p));
        if (!suggestedPrompts.includes('More in this Style!')) {
          suggestedPrompts.unshift('More in this Style!');
        }
      }

      if (suggestedPrompts.length === 0) {
        suggestedPrompts = detectedOccasion
          ? ['Office wear combo', 'Casual wear combo', 'Party wear combo', 'Matching pants']
          : ['Matching pants', 'Casual shirts', 'Baggy jeans', 'Analog watches'];
      }

      return {
        reply: cleanReply,
        products: resolvedProducts,
        wishlistPairs: isWishlistCombo ? wishlistPairs : undefined,
        suggestedPrompts: suggestedPrompts.slice(0, 4),
        hasAnchoredLastOrder: Boolean(detectedOccasion && canAnchorLastOrder),
      };
    } catch (err) {
      console.warn(`[AI Stylist] Error calling Gemini model ${modelName}:`, err.message);
    }
  }

  return null;
}

/**
 * Process conversational styling query with humanized replies and multi-turn context
 */
export async function chatWithStylist({
  message = '',
  conversationHistory = [],
  cartItems = [],
  customerProfile = null,
  lastPurchase = null,
  isWelcome = false,
  wishlist = [],
  isFreshCombo = false,
  excludeLastOrder = false,
} = {}) {
  const cleanPrompt = (message || '').trim();

  // 1. Fetch catalog and classify any unclassified shoe images
  const allProductsRaw = await Product.find({ status: 'active', stock: { $gt: 0 } })
    .select('-cost_price -pricing.cost_price -__v')
    .lean();
  await classifyShoesInCatalog(allProductsRaw);
  const allProducts = allProductsRaw.map(formatProductResponse);

  // 2. Resolve buyer's last placed order
  const buyerLastProduct = await resolveBuyerLastPurchase(lastPurchase, customerProfile);
  const isBuyer = Boolean(buyerLastProduct);
  const buyerName = customerProfile?.name ? customerProfile.name.trim() : '';

  // Classify buyer's last product visually if image is present
  if (buyerLastProduct && buyerLastProduct.image) {
    try {
      await classifyProductImage(buyerLastProduct);
    } catch (e) {
      // ignore
    }
  }

  const lastType = isBuyer ? getGarmentType(buyerLastProduct) : null;
  const lastFormality = isBuyer ? getProductFormality(buyerLastProduct) : null;

  // 3. Fetch past customer orders to analyze style & taste profile
  let customerOrders = [];
  try {
    if (customerProfile && (customerProfile.email || customerProfile.phone || customerProfile.customer_id)) {
      const filter = [];
      if (customerProfile.email) {
        filter.push({ 'customer.email': customerProfile.email.trim().toLowerCase() });
      } else if (customerProfile.customer_id) {
        filter.push({ 'customer.id': Number(customerProfile.customer_id) });
      }

      if (filter.length > 0) {
        customerOrders = await Order.find({ $or: filter })
          .sort({ created_at: -1, date: -1 })
          .limit(100)
          .lean();
      }
    }
  } catch (err) {
    console.warn('[aiStylistService] Error fetching customer orders for taste analysis:', err.message);
  }

  // 4. Style & taste analysis from wishlist and previous orders
  const tasteProfile = analyzeCustomerTaste(customerProfile, buyerLastProduct, wishlist, customerOrders);

  // 5. Detect special intents: Wishlist combo, different combo / colors, fresh combo
  const isWishlistCombo = /(wishlist\s*combo|wishlist|wish\s*list\s*combo|pair(s)?\s*for\s*(my\s*)?wishlist)/i.test(cleanPrompt);
  const isDifferentCombo = /(different\s*combo|another\s*combo|different\s*colou?rs?|change\s*combo|different\s*color\s*combo|different\s*palette|other\s*combo)/i.test(cleanPrompt);
  const isMoreInThisStyle = /(more\s*in\s*this\s*style|similar\s*style|similar\s*types?|more\s*like\s*(this|these|my\s*wishlist)|clothes\s*of\s*similar\s*types?|more\s*styles?)/i.test(cleanPrompt);
  const isFresh = Boolean(
    isFreshCombo ||
    excludeLastOrder ||
    isDifferentCombo ||
    /(need\s*a\s*fresh\s*combo|fresh\s*combo|new\s*combo|different\s*combo|another\s*combo)/i.test(cleanPrompt)
  );

  // Extract all previously shown product IDs and colors from conversation history
  const previousProductIds = new Set();
  const previousColors = new Set();

  if (Array.isArray(conversationHistory)) {
    for (const msg of conversationHistory) {
      if (Array.isArray(msg.products)) {
        for (const p of msg.products) {
          if (p.product_id) previousProductIds.add(Number(p.product_id));
          if (p.color) previousColors.add(String(p.color).toLowerCase());
        }
      }
      const boldMatches = (msg.text || '').match(/\*\*([^*]+)\*\*/g);
      if (boldMatches) {
        for (const bm of boldMatches) {
          const raw = bm.replace(/\*\*/g, '').toLowerCase().trim();
          const matchP = allProducts.find(
            (p) => p.product_name.toLowerCase() === raw || p.product_name.toLowerCase().includes(raw)
          );
          if (matchP) {
            previousProductIds.add(Number(matchP.product_id));
            if (matchP.color) previousColors.add(String(matchP.color).toLowerCase());
          }
        }
      }
    }
  }

  // Detect combo occasion, inheriting previous occasion if requesting a different/fresh combo
  let comboOccasion = detectComboOccasion(cleanPrompt);
  if (!comboOccasion && (isDifferentCombo || isFresh)) {
    for (let i = conversationHistory.length - 1; i >= 0; i--) {
      const prevOccasion = detectComboOccasion(conversationHistory[i].text || '');
      if (prevOccasion) {
        comboOccasion = prevOccasion;
        break;
      }
    }
    if (!comboOccasion) {
      comboOccasion = 'combo';
    }
  }

  let canAnchorLastOrder = false;
  if (!isFresh && !isDifferentCombo && isBuyer && comboOccasion) {
    // Only anchor if last ordered item matches requested combo category/formality:
    // (Don't respond with formal combo for a casual category need just because last order was casual, and vice versa)
    if (comboOccasion === 'officewear') {
      canAnchorLastOrder = (lastFormality === 'formal');
    } else if (comboOccasion === 'casualwear') {
      canAnchorLastOrder = (lastFormality === 'casual');
    } else if (comboOccasion === 'partywear') {
      canAnchorLastOrder = (lastFormality === 'casual' || lastFormality === 'formal');
    } else if (comboOccasion === 'combo') {
      canAnchorLastOrder = (lastType === 'top' || lastType === 'bottom' || lastType === 'shoes');
    }
  }

  // Immediate handling for empty wishlist combo query
  if (isWishlistCombo && (!Array.isArray(wishlist) || wishlist.length === 0)) {
    return {
      reply: 'Wishlist is Empty - Add products for Matching done',
      products: [],
      wishlistPairs: [],
      suggestedPrompts: ['Casual wear combo', 'Office wear combo', 'Party wear combo'],
    };
  }

  // 5.5 Unavailable item guard (e.g. "trousers", "hoodies", "blazers" not in catalog)
  for (const term of UNAVAILABLE_CATALOG_TERMS) {
    if (new RegExp(`\\b${term}\\b`, 'i').test(cleanPrompt) && !catalogHasTerm(term, allProducts)) {
      return {
        reply: `I'm truly sorry${buyerName ? ', ' + buyerName : ''}, we don't carry ${term} in our store right now! Feel free to explore our available Shirts, T-Shirts, Cotton Pants, Jeans, Shoes, or Watches instead.`,
        products: [],
        suggestedPrompts: filterAvailablePrompts(
          ['Cotton pants', 'Casual shirts', 'Casual shoes', 'Office wear combo'],
          allProducts
        ),
      };
    }
  }

  // 5a. Multi-item request handler (e.g. "Blue Shirt and Black pant")
  const rawClauses = cleanPrompt
    .split(/\s+(?:and|with|\+|&)\s+|,\s*/i)
    .map((c) => c.trim())
    .filter((c) => /\b(shirt|shirts|t-shirt|tee|top|pant|pants|trouser|trousers|jean|jeans|chino|shoe|shoes|sneaker|sneakers|loafer|loafers|watch|watches)\b/i.test(c));

  if (rawClauses.length >= 2 && !isWishlistCombo && !comboOccasion) {
    const orderedSet = new Set(
      (customerOrders || []).flatMap((ord) => (ord.items || []).map((it) => Number(it.product_id))).filter(Boolean)
    );
    if (buyerLastProduct?.product_id) orderedSet.add(Number(buyerLastProduct.product_id));

    const combinedMatches = [];
    const seenIds = new Set();
    for (const clause of rawClauses) {
      const clauseMatches = await matchProductsFromDatabase(clause, 2);
      const nonOrdered = clauseMatches.filter((p) => !orderedSet.has(Number(p.product_id)) && !seenIds.has(Number(p.product_id)));
      const pick = nonOrdered[0] || clauseMatches.find((p) => !seenIds.has(Number(p.product_id)));
      if (pick) {
        seenIds.add(Number(pick.product_id));
        combinedMatches.push(
          orderedSet.has(Number(pick.product_id))
            ? { ...pick, alreadyOwnedTag: 'we guess, you already have this' }
            : pick
        );
      }
    }

    if (combinedMatches.length > 0) {
      const names = combinedMatches.map((p) => `**${p.product_name}**`).join(' and ');
      return {
        reply: `I've picked ${names} to match every detail of your request—you're going to look effortlessly sharp and confident in this combination!`,
        products: combinedMatches,
        suggestedPrompts: ['Matching shoes for this', 'Office wear combo', 'Casual wear combo'],
      };
    }
  }

  // 5b. Inspect Shopping Bag, Wishlist, or Orders when user asks for a match from them
  const mentionsBag = /(shopping\s*bag|\bcart\b|\bbag\b)/i.test(cleanPrompt);
  const mentionsWishlist = /(wishlist|wish\s*list)/i.test(cleanPrompt) && !isWishlistCombo;
  const mentionsOrders = /(\border\b|\borders\b|ordered|last\s*order|previous\s*order|bought|purchased)/i.test(cleanPrompt) && !comboOccasion;

  if (mentionsBag || mentionsWishlist || mentionsOrders) {
    const sourceLabel = mentionsBag ? 'shopping bag' : mentionsWishlist ? 'wishlist' : 'orders';
    const orderItems = (customerOrders || []).flatMap((ord) => ord.items || []);
    const rawSource = mentionsBag
      ? cartItems
      : mentionsWishlist
      ? wishlist
      : orderItems.length > 0
      ? orderItems
      : buyerLastProduct
      ? [buyerLastProduct]
      : [];

    if (!Array.isArray(rawSource) || rawSource.length === 0) {
      return {
        reply: `Your ${sourceLabel} is currently empty! Add an item to your ${sourceLabel} and I'll be happy to find matching pieces for it.`,
        products: [],
        suggestedPrompts: ['Casual shirts', 'Casual shoes', 'Office wear combo'],
      };
    }

    // Resolve full product objects from catalog
    const resolvedSource = rawSource
      .map((item) => {
        const pId = Number(item.product_id);
        return allProducts.find((p) => Number(p.product_id) === pId) || item;
      })
      .filter(Boolean);

    // Detect if user specified which item in their bag/wishlist/orders (e.g. "my pant in shopping bag")
    const anchorTypeHint = /\b(pant|pants|trouser|trousers|jean|jeans|chino|chinos)\b/i.test(
      cleanPrompt.replace(/\b(shoe|shoes|sneaker|sneakers|loafer|loafers|shirt|shirts|t-shirt|tee|watch|watches)\s+(for|with|to\s+match)/i, '')
    )
      ? 'bottom'
      : /\b(shirt|shirts|t-shirt|tee|top|tops)\b/i.test(
          cleanPrompt.replace(/\b(shoe|shoes|sneaker|sneakers|pant|pants|jean|jeans|watch|watches)\s+(for|with|to\s+match)/i, '')
        )
      ? 'top'
      : /\b(shoe|shoes|sneaker|sneakers|loafer|loafers|footwear)\b/i.test(
          cleanPrompt.replace(/\b(shirt|shirts|pant|pants|jean|jeans|watch|watches)\s+(for|with|to\s+match)/i, '')
        )
      ? 'shoes'
      : null;

    const anchorItem =
      (anchorTypeHint && resolvedSource.find((p) => getGarmentType(p) === anchorTypeHint)) ||
      resolvedSource[0];

    const anchorType = getGarmentType(anchorItem);
    const anchorFormality = getProductFormality(anchorItem);
    const anchorColor = String(anchorItem.color || '').toLowerCase();

    // Detect requested target category (e.g. "matching shoe")
    const wantsShoes = /\b(shoe|shoes|sneaker|sneakers|loafer|loafers|footwear)\b/i.test(cleanPrompt);
    const wantsBottom = /\b(pant|pants|trouser|trousers|jean|jeans|chino|chinos|bottom)\b/i.test(cleanPrompt) && anchorType !== 'bottom';
    const wantsTop = /\b(shirt|shirts|t-shirt|tee|top)\b/i.test(cleanPrompt) && anchorType !== 'top';
    const wantsWatch = /\b(watch|watches)\b/i.test(cleanPrompt);

    const targetType = wantsShoes
      ? 'shoes'
      : wantsBottom
      ? 'bottom'
      : wantsTop
      ? 'top'
      : wantsWatch
      ? 'watch'
      : anchorType === 'bottom'
      ? 'shoes'
      : anchorType === 'top'
      ? 'bottom'
      : 'top';

    const candidates = allProducts.filter((p) => {
      if (Number(p.product_id) === Number(anchorItem.product_id)) return false;
      if (getGarmentType(p) !== targetType) return false;
      const pForm = getProductFormality(p);
      if (targetType === 'shoes') {
        return anchorFormality === 'formal' ? pForm === 'formal' : pForm === 'casual';
      }
      return pForm === anchorFormality || pForm === 'neutral';
    });

    const colorMatched = candidates.filter((p) => {
      const c = String(p.color || '').toLowerCase();
      if (!anchorColor || !c) return true;
      const pairs = USER_COLOR_PAIRS[anchorColor];
      if (!pairs) return true;
      return pairs.primary.includes(c) || pairs.secondary.includes(c);
    });

    const orderedIds = new Set(
      (customerOrders || []).flatMap((ord) => (ord.items || []).map((it) => Number(it.product_id))).filter(Boolean)
    );
    if (buyerLastProduct?.product_id) orderedIds.add(Number(buyerLastProduct.product_id));

    const pool = colorMatched.length > 0 ? colorMatched : candidates;
    const nonOrderedPool = pool.filter((p) => !orderedIds.has(Number(p.product_id)));
    const finalMatches = (
      nonOrderedPool.length > 0
        ? nonOrderedPool
        : pool.map((p) => ({ ...p, alreadyOwnedTag: 'we guess, you already have this' }))
    ).slice(0, 2);
    const anchorName = anchorItem.product_name || anchorItem.name || 'your item';

    return {
      reply:
        finalMatches.length > 0
          ? `Based on **${anchorName}** in your ${sourceLabel}, here ${finalMatches.length === 1 ? 'is a great match' : 'are great matches'} that complement its ${anchorFormality} style!`
          : `I checked **${anchorName}** in your ${sourceLabel}, but I couldn't find an exact matching ${targetType} in stock right now. Let me know if you'd like to explore other categories!`,
      products: finalMatches,
      suggestedPrompts: ['Office wear combo', 'Casual wear combo', 'WISHLIST COMBO'],
    };
  }

  // =========================================================================
  // 6. REAL GEMINI GENERATIVE AI RAG PIPELINE
  // =========================================================================
  if (
    process.env.GEMINI_API_KEY &&
    process.env.GEMINI_API_KEY.trim() &&
    process.env.GEMINI_API_KEY !== 'YOUR_GEMINI_API_KEY_HERE'
  ) {
    try {
      const geminiTimeoutMs = 90000; // 1.5 minutes limit
      let timeoutHandle;
      const timeoutPromise = new Promise((_, reject) => {
        timeoutHandle = setTimeout(
          () => reject(new Error('AI server busy for more than 1.5 minutes (90s limit reached)')),
          geminiTimeoutMs
        );
      });

      const geminiResult = await Promise.race([
        callGeminiStylist({
          cleanPrompt,
          conversationHistory,
          allProducts,
          buyerLastProduct: isWelcome || canAnchorLastOrder ? buyerLastProduct : null,
          buyerName,
          isWelcome,
          tasteProfile,
          canAnchorLastOrder,
          isFreshCombo: isFresh,
          comboOccasion,
          wishlist,
          isWishlistCombo,
          isDifferentCombo,
          isMoreInThisStyle,
          previousColors,
        }),
        timeoutPromise,
      ]).finally(() => {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      });

      if (geminiResult && geminiResult.reply) {
        const allOrderedIds = new Set(
          (customerOrders || []).flatMap((ord) => (ord.items || []).map((it) => Number(it.product_id))).filter(Boolean)
        );
        const allOrderedNames = new Set(
          (customerOrders || [])
            .flatMap((ord) => (ord.items || []).map((it) => String(it.name || it.product_name || '').trim().toLowerCase()))
            .filter(Boolean)
        );
        if (buyerLastProduct?.product_id) allOrderedIds.add(Number(buyerLastProduct.product_id));
        if (buyerLastProduct?.product_name) allOrderedNames.add(String(buyerLastProduct.product_name).trim().toLowerCase());

        const isOrdered = (p) => {
          const pid = Number(p?.product_id);
          const pname = String(p?.product_name || p?.name || '').trim().toLowerCase();
          return (pid && allOrderedIds.has(pid)) || (pname && allOrderedNames.has(pname));
        };

        if (Array.isArray(geminiResult.products) && geminiResult.products.length > 0) {
          const hasExplicitColorOrItem = /\b(pink|blue|white|black|maroon|burgundy|navy|grey|gray|green|olive|beige|brown|khaki|rust|teal|lavender|sage|wine|tan|coral|red|yellow|cream)\b/i.test(
            cleanPrompt
          );

          if (hasExplicitColorOrItem) {
            // Customer explicitly asked for a specific color/item (e.g. "Show me Pink Shirt") — show it with the tag if already ordered
            geminiResult.products = geminiResult.products.map((p) =>
              isOrdered(p) ? { ...p, alreadyOwnedTag: 'we guess, you already have this' } : p
            );
          } else {
            const freshNonOrdered = geminiResult.products.filter(
              (p) => !previousProductIds.has(Number(p.product_id)) && !isOrdered(p)
            );

            if (freshNonOrdered.length > 0) {
              geminiResult.products = freshNonOrdered;
            } else {
              // Try finding alternative products matching the user's requested category (or sample's type)
              const sample = geminiResult.products[0];
              const promptType = /\b(shirt|shirts|t-shirt|tee|top|tops)\b/i.test(cleanPrompt)
                ? 'top'
                : /\b(pant|pants|trouser|trousers|jean|jeans|chino|chinos|bottom)\b/i.test(cleanPrompt)
                ? 'bottom'
                : /\b(shoe|shoes|sneaker|sneakers|loafer|loafers|footwear)\b/i.test(cleanPrompt)
                ? 'shoes'
                : /\b(watch|watches)\b/i.test(cleanPrompt)
                ? 'watch'
                : null;
              const targetType = promptType || getGarmentType(sample);
              const targetFormality = /\bcasual\b/i.test(cleanPrompt)
                ? 'casual'
                : /\bformal\b/i.test(cleanPrompt)
                ? 'formal'
                : getProductFormality(sample);
              const alternatives = allProducts
                .filter(
                  (p) =>
                    getGarmentType(p) === targetType &&
                    (getProductFormality(p) === targetFormality || targetFormality === 'neutral') &&
                    !previousProductIds.has(Number(p.product_id)) &&
                    !isOrdered(p)
                )
                .slice(0, 2);

              if (alternatives.length > 0) {
                geminiResult.products = alternatives;
              } else {
                // No other option exists: keep matched products and tag any already-ordered ones
                geminiResult.products = geminiResult.products.map((p) =>
                  isOrdered(p) ? { ...p, alreadyOwnedTag: 'we guess, you already have this' } : p
                );
              }
            }
          }
        }
        if (Array.isArray(geminiResult.suggestedPrompts)) {
          geminiResult.suggestedPrompts = filterAvailablePrompts(geminiResult.suggestedPrompts, allProducts);
        }
        return geminiResult;
      }
    } catch (err) {
      console.warn('[AI Stylist] Server busy for > 1.5m or Gemini notice, falling back to database products & colour theory:', err.message);
    }
  }

  // =========================================================================
  // 7. FALLBACK: LOCAL RULE-BASED STYLING ENGINE (When offline / no API key / server busy > 1.5m)
  // Generates suggestions based on product details stored in database using colour theory
  // =========================================================================

  // A0. MORE IN THIS STYLE: Suggest clothes of similar types based on wishlist
  if (isMoreInThisStyle) {
    return recommendMoreInThisStyle({ wishlist, allProducts, cleanPrompt, tasteProfile });
  }

  // A. WISHLIST COMBO: Suggest matching pairs for the last 5 wishlist items
  if (isWishlistCombo) {
    const targetWishlist = Array.isArray(wishlist) ? wishlist.slice(-5) : [];
    if (targetWishlist.length === 0) {
      return {
        reply: 'Wishlist is Empty - Add products for Matching done',
        products: [],
        wishlistPairs: [],
        suggestedPrompts: ['Casual wear combo', 'Office wear combo', 'Party wear combo', 'White formal shirt'],
      };
    }

    // Collect ALL product IDs in customer's wishlist to NEVER suggest them
    const allWishlistIds = new Set(
      (Array.isArray(wishlist) ? wishlist : [])
        .map((w) => Number(w?.product_id || w?.id || 0))
        .filter((id) => id > 0)
    );

    // Analyse the rest of the products (exclude anything already present in wishlist)
    const restOfProducts = allProducts.filter((p) => !allWishlistIds.has(p.product_id));

    const wishlistPairs = [];
    const chosenIds = new Set(allWishlistIds); // Prevent choosing any wishlist item or already chosen pair
    const pairDescriptions = [];

    for (const wItem of targetWishlist) {
      const wId = Number(wItem?.product_id || wItem?.id || 0);
      const fullW = (wId && allProducts.find((p) => p.product_id === wId)) || {
        product_id: wId || Math.floor(Math.random() * 100000),
        product_name: wItem.product_name || wItem.name || 'Wishlisted Item',
        color: wItem.color || 'Standard',
        category: wItem.category || 'Garment',
        sub_category: wItem.sub_category || '',
        price: wItem.price || 500,
        image: wItem.image || (wItem.media && wItem.media.primary_image) || '',
      };

      const meta = inferGarmentMetadata(fullW);
      if (wItem.color && wItem.color !== 'Standard') {
        fullW.color = wItem.color;
      } else if (meta.color) {
        fullW.color = meta.color;
      }
      if (meta.category) fullW.category = meta.category;
      if (meta.sub_category) fullW.sub_category = meta.sub_category;

      // Use color theory to find complementary products from the rest of the catalog
      const compList = findComplementaryProducts(fullW, restOfProducts, 5, chosenIds);
      const distinctComp = compList.find((p) => !chosenIds.has(p.product_id) && !allWishlistIds.has(p.product_id)) || compList[0];

      if (distinctComp && !allWishlistIds.has(distinctComp.product_id)) {
        chosenIds.add(distinctComp.product_id);
        wishlistPairs.push({
          wishlistItem: fullW,
          pairedProduct: distinctComp,
          pairingReason: `${fullW.color || 'Neutral'} + ${distinctComp.color || 'Neutral'}`,
        });
        pairDescriptions.push(`• **${distinctComp.product_name}** pairs with your **${fullW.product_name}**`);
      }
    }

    const reply = `Here are the matching pairs for your last ${targetWishlist.length} wishlist items based on our color matching guide:\n\n${pairDescriptions.join('\n')}`;

    return {
      reply,
      products: wishlistPairs.map((p) => p.pairedProduct),
      wishlistPairs,
      suggestedPrompts: ['More in this Style!', 'Casual wear combo', 'Office wear combo', 'Party wear combo'],
    };
  }

  // B. OCCASION COMBOS (4-piece combo with different colors on request)
  if (comboOccasion) {
    const anchorProd = canAnchorLastOrder ? buyerLastProduct : null;
    const excludeProd = isFresh || isDifferentCombo ? buyerLastProduct : null;
    return buildOccasionCombo(
      comboOccasion,
      allProducts,
      cleanPrompt,
      anchorProd,
      excludeProd,
      previousProductIds,
      previousColors
    );
  }

  // C. INITIAL CONVERSATION START / WELCOME STATE
  // =========================================================================
  if (isWelcome || !cleanPrompt) {
    if (isBuyer && buyerLastProduct) {
      // Find 2 complementary matching products for the buyer's last order (never same garment type!)
      const complementary = findComplementaryProducts(buyerLastProduct, allProducts, 2);
      const chosenProds = complementary.slice(0, 2);

      let reply = '';
      if (lastType === 'top') {
        const isTee =
          String(buyerLastProduct?.product_name || '').toLowerCase().includes('t-shirt') ||
          String(buyerLastProduct?.product_name || '').toLowerCase().includes('tee') ||
          String(buyerLastProduct?.sub_category || '').toLowerCase().includes('round') ||
          String(buyerLastProduct?.sub_category || '').toLowerCase().includes('polo') ||
          String(buyerLastProduct?.sub_category || '').toLowerCase().includes('oversized');

        reply =
          `Welcome back${buyerName ? ', ' + buyerName : ''}! Based on your recent purchase of the **${buyerLastProduct.product_name}**, ` +
          `here are 2 matching ${isTee ? 'pants & jeans' : lastFormality === 'formal' ? 'formal trousers' : 'chinos & jeans'} to pair with your ${isTee ? 't-shirt' : 'shirt'} based on our color matching guide:\n\n` +
          `• **${chosenProds[0]?.product_name}** — ₹${chosenProds[0]?.price} (${chosenProds[0]?.color})\n` +
          `• **${chosenProds[1]?.product_name}** — ₹${chosenProds[1]?.price} (${chosenProds[1]?.color})`;
      } else if (lastType === 'shoes') {
        const sType = getShoeType(buyerLastProduct);
        reply =
          `Welcome back${buyerName ? ', ' + buyerName : ''}! Based on your recent purchase of the **${buyerLastProduct.product_name}**, ` +
          `here are 2 matching ${sType === 'formal' ? 'polo t-shirts and formal shirts' : 't-shirts and casual shirts'} tailored to pair with them:\n\n` +
          `• **${chosenProds[0]?.product_name}** — ₹${chosenProds[0]?.price} (${chosenProds[0]?.color})\n` +
          `• **${chosenProds[1]?.product_name}** — ₹${chosenProds[1]?.price} (${chosenProds[1]?.color})`;
      } else {
        reply =
          `Welcome back${buyerName ? ', ' + buyerName : ''}! Based on your recent purchase of the **${buyerLastProduct.product_name}**, ` +
          `here are 2 matching ${lastFormality === 'formal' ? 'formal shirts' : 'casual shirts & t-shirts'} to pair effortlessly with your pants based on our color matching guide:\n\n` +
          `• **${chosenProds[0]?.product_name}** — ₹${chosenProds[0]?.price} (${chosenProds[0]?.color})\n` +
          `• **${chosenProds[1]?.product_name}** — ₹${chosenProds[1]?.price} (${chosenProds[1]?.color})`;
      }

      const promptSuggestions =
        lastType === 'top'
          ? ['Cotton pants', 'Baggy jeans', 'WISHLIST COMBO', 'Casual wear combo']
          : ['Casual shirts', 'White formal shirt', 'WISHLIST COMBO', 'Office wear combo'];

      return {
        reply,
        products: chosenProds,
        suggestedPrompts: promptSuggestions,
        hasAnchoredLastOrder: true,
      };
    }

    // New user with no orders: suggestions based mainly on their wishlist
    if (Array.isArray(wishlist) && wishlist.length > 0) {
      const topWish = wishlist[wishlist.length - 1];
      const wId = Number(topWish?.product_id || topWish?.id || 0);
      const fullWish = (wId && allProducts.find((p) => p.product_id === wId)) || topWish;
      const wishName = fullWish.product_name || fullWish.name || 'wishlist item';
      const wishForm = getProductFormality(fullWish);

      // ALWAYS SHOW SHIRT AS THE SUGGESTION IN THE FIRST RESPONSE
      const candidateShirts = allProducts.filter((p) => {
        if (p.product_id === wId) return false;
        if (getGarmentType(p) !== 'top') return false;
        if (wishForm && getProductFormality(p) !== wishForm) return false;
        return true;
      });

      const chosenShirts = candidateShirts.slice(0, 2);
      if (chosenShirts.length < 2) {
        const anyShirts = allProducts.filter((p) => getGarmentType(p) === 'top' && p.product_id !== wId);
        for (const s of anyShirts) {
          if (!chosenShirts.some((cs) => cs.product_id === s.product_id)) {
            chosenShirts.push(s);
            if (chosenShirts.length >= 2) break;
          }
        }
      }

      const reply =
        `Welcome to AI Stylist! Based on the **${wishName}** in your wishlist, ` +
        `here are 2 stylish shirts tailored to your aesthetic:\n\n` +
        `• **${chosenShirts[0].product_name}** — ₹${chosenShirts[0].price} (${chosenShirts[0].color})\n` +
        `• **${chosenShirts[1].product_name}** — ₹${chosenShirts[1].price} (${chosenShirts[1].color})`;

      return {
        reply,
        products: chosenShirts,
        suggestedPrompts: ['WISHLIST COMBO', 'Casual wear combo', 'Office wear combo', 'Party wear combo'],
      };
    }

    const defaultShirts = allProducts.filter((p) => getGarmentType(p) === 'top').slice(0, 2);
    return {
      reply: 'Hello! I am your AI Stylist. Here are 2 trending shirts from our collection, or ask me for combos and outfits!',
      products: defaultShirts,
      suggestedPrompts: ['Casual shirts', 'White formal shirt', 'WISHLIST COMBO', 'Casual wear combo'],
    };
  }

  // =========================================================================
  // B. EXPLICIT PAIRING / MATCHING REQUESTS (Only when user asks for a match/pair)
  // =========================================================================
  const lowerPrompt = cleanPrompt.toLowerCase();
  const intent = classifyMessageIntent(cleanPrompt);
  const explicitTargetProduct = intent.isPairingRequest
    ? findReferencedProductInPrompt(cleanPrompt, allProducts, intent.flags) ||
      extractLastBotProduct(conversationHistory, allProducts)
    : null;
  const targetBotType = explicitTargetProduct ? getGarmentType(explicitTargetProduct) : null;

  if (intent.isPairingRequest && explicitTargetProduct) {
    const isWatchQuery =
      lowerPrompt.includes('watch') ||
      lowerPrompt.includes('watches') ||
      lowerPrompt.includes('accessory') ||
      lowerPrompt.includes('accessories');

    const isShoeFollowUp =
      lowerPrompt.includes('shoe') ||
      lowerPrompt.includes('shoes') ||
      lowerPrompt.includes('sneaker') ||
      lowerPrompt.includes('sneakers') ||
      lowerPrompt.includes('footwear');

    if (isWatchQuery) {
      const watches = allProducts.filter(
        (p) =>
          String(p.category || '').toLowerCase().includes('accessor') ||
          String(p.sub_category || '').toLowerCase().includes('watch')
      );
      const chosenWatches = watches.slice(0, 2);
      const watchReply =
        `To elevate your **${explicitTargetProduct.product_name}**, our **${chosenWatches[0]?.product_name}**` +
        (chosenWatches[1] ? ` or **${chosenWatches[1].product_name}**` : '') +
        ` adds the perfect finishing touch!\n\n` +
        `A classic analog timepiece brings instant elegance and pulls your entire outfit together seamlessly:\n\n` +
        chosenWatches.map((w) => `• **${w.product_name}** — ₹${w.price} (${w.color})`).join('\n') +
        `\n\n💡 *Styling tip: Matching your watch strap tone with your shoes creates a polished, cohesive aesthetic.*`;

      return {
        reply: watchReply,
        products: chosenWatches,
        suggestedPrompts: ['Show matching pants', 'Show casual shirts', 'Shoes to match'],
      };
    }

    if (isShoeFollowUp && targetBotType !== 'shoes') {
      const matchingShoes =
        targetBotType === 'top'
          ? findComplementaryProducts(explicitTargetProduct, allProducts, 2, new Set(), 'shoes')
          : allProducts.filter(
              (p) =>
                isShoeProduct(p) &&
                (getProductFormality(explicitTargetProduct) === 'formal'
                  ? getShoeType(p) === 'formal'
                  : getShoeType(p) === 'sneaker')
            ).slice(0, 2);

      const shoeReply =
        matchingShoes.length > 0
          ? `To pair with **${explicitTargetProduct.product_name}**, our **${matchingShoes[0].product_name}**${
              matchingShoes[1] ? ` and **${matchingShoes[1].product_name}**` : ''
            } match your style perfectly.`
          : `No matching footwear found for **${explicitTargetProduct.product_name}** right now.`;

      return {
        reply: shoeReply,
        products: matchingShoes.slice(0, 2),
        suggestedPrompts: ['Matching watches', 'Show matching pants', 'Casual wear combo'],
      };
    }

    const requestedTargetType = intent.flags.requestedPants
      ? 'bottom'
      : intent.flags.requestedShirt || intent.flags.requestedTee
      ? 'top'
      : null;
    const complementary = findComplementaryProducts(
      explicitTargetProduct,
      allProducts,
      2,
      new Set(),
      requestedTargetType
    );
    const humanizedReply = generateHumanizedContextualResponse(explicitTargetProduct, complementary);

    return {
      reply: humanizedReply,
      products: complementary.slice(0, 2),
      suggestedPrompts:
        targetBotType === 'top'
          ? ['Matching watches', 'Show more pants', 'Shoes to match']
          : targetBotType === 'shoes'
          ? ['Matching watches', 'Office wear combo', 'Casual wear combo']
          : ['Matching shirts', 'Analog watches', 'More casual shirts'],
    };
  }

  // =========================================================================
  // C. EXPLICIT ORDER MATCHING QUERIES (e.g. "suggest something for my last order")
  // =========================================================================
  const isOrderMatchingQuery =
    /(match(es)?\s*(my\s*)?order|my\s*(last|recent)\s*(order|purchase)|bought\s*earlier|purchased\s*earlier)/i.test(
      lowerPrompt
    );

  if (isOrderMatchingQuery && isBuyer && (lastType === 'top' || lastType === 'bottom' || lastType === 'shoes')) {
    const complementary = findComplementaryProducts(buyerLastProduct, allProducts, 2);

    let reply = '';
    if (lastType === 'top') {
      reply =
        `Based on your purchase of the **${buyerLastProduct.product_name}**, here are 2 matching pants based on our color matching guide:\n\n` +
        complementary.slice(0, 2).map((p) => `• **${p.product_name}** — ₹${p.price} (${p.color})`).join('\n');
    } else if (lastType === 'shoes') {
      const sType = getShoeType(buyerLastProduct);
      reply =
        `Based on your purchase of the **${buyerLastProduct.product_name}**, here are 2 matching ${
          sType === 'formal' ? 'polo t-shirts and formal shirts' : 't-shirts and casual shirts'
        } tailored to pair with them:\n\n` +
        complementary.slice(0, 2).map((p) => `• **${p.product_name}** — ₹${p.price} (${p.color})`).join('\n');
    } else {
      reply =
        `Based on your purchase of the **${buyerLastProduct.product_name}**, here are 2 matching ${
          lastFormality === 'formal' ? 'formal shirts' : 'shirts and t-shirts'
        } based on our color matching guide:\n\n` +
        complementary.slice(0, 2).map((p) => `• **${p.product_name}** — ₹${p.price} (${p.color})`).join('\n');
    }

    return {
      reply,
      products: complementary.slice(0, 2),
      suggestedPrompts:
        lastType === 'top'
          ? ['Cotton pants', 'Baggy jeans', 'Matching watches', 'More casual shirts']
          : ['Casual shirts', 'White formal shirt', 'Matching watches', 'Baggy jeans'],
    };
  }

  // =========================================================================
  // D. CONVERSATIONAL QUERIES (NO UNSOLICITED PRODUCT SUGGESTIONS) vs DIRECT SEARCH
  // =========================================================================
  if (intent.isConversationalOnly) {
    const shopInfo = getShopInfo();
    let conversationalReply;
    if (/(address|location|where\s+(?:is|are)\s+(?:the\s+)?(?:shop|store)|situated|located|pondicherry)/i.test(lowerPrompt)) {
      conversationalReply = `Our BUY & BYE store is located at: ${shopInfo.address}. We'd love to welcome you!`;
    } else if (/(timing|timings|hours|open|close|closed|holiday|today)/i.test(lowerPrompt)) {
      conversationalReply = `Our store timings are ${shopInfo.timing} (Thursday is our weekly holiday; we are open all other days). ${shopInfo.statusText}`;
    } else if (/^(?:hi|hello|hey|hlo)\b/i.test(lowerPrompt)) {
      conversationalReply = `Hello${buyerName ? ', ' + buyerName : ''}! It's lovely to chat with you. How can I help you today? You can ask me anything about styling, outfits, or our collection.`;
    } else if (/how\s+are\s+you/i.test(lowerPrompt)) {
      conversationalReply = `I'm doing great, thank you so much for asking${buyerName ? ', ' + buyerName : ''}! I hope you're having a wonderful day. How can I assist you today?`;
    } else if (/^(?:thanks|thank\s*you|ok|okay|cool|great|nice)\b/i.test(lowerPrompt)) {
      conversationalReply = `You're most welcome${buyerName ? ', ' + buyerName : ''}! Please let me know anytime if there's anything else I can help you with.`;
    } else if (/^(?:bye|goodbye|see\s+you)\b/i.test(lowerPrompt)) {
      conversationalReply = `Goodbye${buyerName ? ', ' + buyerName : ''}! Have a wonderful day ahead, and feel free to come back anytime.`;
    } else {
      conversationalReply = `I'm truly sorry${buyerName ? ', ' + buyerName : ''}, I'm not able to answer that specific question right now. I'm always here to help kindly with styling advice, outfit combinations, or finding products in our store—please let me know how I can assist you!`;
    }

    return {
      reply: conversationalReply,
      products: [],
      suggestedPrompts: ['Casual shirts', 'Casual shoes', 'Office wear combo', 'WISHLIST COMBO'],
    };
  }

  const matchedProducts = await matchProductsFromDatabase(cleanPrompt, intent.flags.requestedShoes ? 4 : 2);
  const orderedIds = new Set(
    (customerOrders || []).flatMap((ord) => (ord.items || []).map((it) => Number(it.product_id))).filter(Boolean)
  );
  if (buyerLastProduct?.product_id) orderedIds.add(Number(buyerLastProduct.product_id));
  const hasExplicitColorInFallback = /\b(pink|blue|white|black|maroon|burgundy|navy|grey|gray|green|olive|beige|brown|khaki|rust|teal|lavender|sage|wine|tan|coral|red|yellow|cream)\b/i.test(
    cleanPrompt
  );
  const filteredMatched = matchedProducts.filter((p) => !orderedIds.has(Number(p.product_id)));
  const finalProducts =
    hasExplicitColorInFallback || filteredMatched.length === 0
      ? matchedProducts.map((p) =>
          orderedIds.has(Number(p.product_id))
            ? { ...p, alreadyOwnedTag: 'we guess, you already have this' }
            : p
        )
      : filteredMatched;
  const reply = generateHumanizedDirectResponse(cleanPrompt, finalProducts, isBuyer, buyerLastProduct);

  return {
    reply,
    products: finalProducts.slice(0, intent.flags.requestedShoes ? 4 : 2),
    suggestedPrompts: ['White formal shirt', 'Cotton pants', 'Baggy jeans', 'Analog watches'],
  };
}

export default {
  chatWithStylist,
};
