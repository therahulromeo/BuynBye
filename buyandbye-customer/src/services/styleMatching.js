/**
 * Style Matching Service for Buy & Bye
 * Implements the exact same cross-category styling, color theory, and formality
 * rules utilized in the AI Stylist.
 *
 * Rules & Patterns:
 * 1. Strict Formality:
 *    - Formal ONLY with Formal (Formal shirt -> Formal cotton pants, Leather shoes, Sonata/Titan analog watch).
 *    - Casual ONLY with Casual (Casual shirts / tees -> Jeans, Cargo, Track pants, Sneakers).
 *    - Formal shirts ONLY with formal pants (NO JEANS).
 * 2. Oversized Pants Rule:
 *    - STRICTLY DO NOT match oversized pants or track pants with shirts (formal or casual).
 *    - Oversized pants and track pants are ONLY for T-shirts and hoodies.
 * 3. Specific Patterns:
 *    - Checked shirts matched with Selvedge Jeans.
 *    - Cargos matched with T-Shirts.
 *    - Checked shirts versatile with both formal cotton trousers and casual jeans.
 * 4. Diversity:
 *    - Each product gets unique, distinct, color-harmonized recommendations instead of repeating the same items.
 */

// Color theory pairings strictly aligned with AI Stylist
export const COLOR_PAIRS = {
  white: {
    primary: ['olive green', 'black', 'navy blue', 'grey'],
    secondary: ['blue', 'denim blue', 'charcoal grey', 'light blue', 'brown'],
  },
  black: {
    primary: ['grey', 'charcoal grey', 'white', 'blue', 'denim blue'],
    secondary: ['maroon', 'red', 'olive green', 'dark green', 'rust orange', 'brown'],
  },
  maroon: {
    primary: ['black', 'charcoal grey'],
    secondary: ['navy blue', 'blue', 'grey', 'white', 'beige', 'brown'],
  },
  burgundy: {
    primary: ['navy blue', 'grey', 'black'],
    secondary: ['white', 'blue', 'brown'],
  },
  blue: {
    primary: ['white', 'black', 'beige', 'off-white', 'grey'],
    secondary: ['navy blue', 'charcoal grey', 'brown'],
  },
  'navy blue': {
    primary: ['beige', 'white', 'light grey', 'black'],
    secondary: ['grey', 'blue', 'brown'],
  },
  'denim blue': {
    primary: ['white', 'black', 'grey', 'off-white'],
    secondary: ['navy blue', 'blue'],
  },
  'light blue': {
    primary: ['white', 'grey', 'black'],
    secondary: ['navy blue', 'blue'],
  },
  'sky blue': {
    primary: ['grey', 'charcoal grey', 'white'],
    secondary: ['black', 'blue'],
  },
  pink: {
    primary: ['denim blue', 'blue', 'cream', 'white', 'black', 'grey'],
    secondary: ['navy blue'],
  },
  grey: {
    primary: ['black', 'navy blue', 'white'],
    secondary: ['blue', 'maroon', 'brown'],
  },
  'charcoal grey': {
    primary: ['cream', 'white', 'black'],
    secondary: ['navy blue', 'blue', 'grey', 'maroon'],
  },
  green: {
    primary: ['black', 'white', 'beige', 'denim blue'],
    secondary: ['navy blue', 'grey', 'brown'],
  },
  'olive green': {
    primary: ['white', 'black', 'brown'],
    secondary: ['grey', 'navy blue'],
  },
  orange: {
    primary: ['denim blue', 'blue', 'black', 'white'],
    secondary: ['grey', 'navy blue'],
  },
  brown: {
    primary: ['cream', 'white', 'black', 'navy blue'],
    secondary: ['blue', 'grey', 'green'],
  },
  neutral: {
    primary: ['black', 'white', 'blue', 'grey'],
    secondary: ['navy blue', 'brown'],
  },
};

/**
 * Extract normalized color name from product
 */
export function extractColor(product) {
  if (!product) return 'neutral';
  const text = `${product.product_name || ''} ${product.color || ''} ${(product.colors || []).join(' ')}`.toLowerCase();
  const knownColors = [
    'navy blue', 'denim blue', 'sky blue', 'light blue', 'blue',
    'maroon', 'burgundy', 'pink', 'white', 'black', 'grey', 'gray',
    'charcoal grey', 'green', 'olive green', 'brown', 'orange', 'yellow'
  ];
  for (const c of knownColors) {
    if (text.includes(c)) return c;
  }
  return product.color ? String(product.color).toLowerCase() : 'neutral';
}

/**
 * Image-referenced visual shoe classification map (verified from product images):
 * - 'sneaker': Athletic / rubber-cupsole / high-top casual sneakers (IDs 13, 30)
 * - 'formal' : Leather dress shoes, oxfords, loafers, Chelsea dress boots (IDs 14, 15, 25, 31, 36)
 */
const VISUAL_SHOE_TYPE_BY_ID = {
  13: 'sneaker', // Nike Men's Sneaker (white low-top leather sneaker with rubber cupsole)
  14: 'formal',  // Bata Formal Shoes (black polished leather lace-up derby)
  15: 'formal',  // Oxford Brown Leather Shoes (brown burnished leather derby)
  25: 'formal',  // Dark Brown Leather Shoe (dark brown polished leather penny loafer)
  30: 'sneaker', // Air Jordan | Sports Edition (black & white high-top basketball sneaker)
  31: 'formal',  // Black Shoe | Party Edition (polished black leather Chelsea dress boot)
  36: 'formal',  // Brown Leather Shoe | Highhill (polished dark brown horsebit loafer)
};

/**
 * Identify shoe type ('formal' | 'sneaker') by taking the product image classification as reference.
 */
export function getShoeType(product) {
  if (!product) return 'sneaker';
  if (product.shoe_type === 'formal' || product.shoe_type === 'sneaker') {
    return product.shoe_type;
  }
  if (product.visual_analysis?.shoeType === 'formal' || product.visual_analysis?.shoeType === 'sneaker') {
    return product.visual_analysis.shoeType;
  }
  if (product.attributes?.shoe_type === 'formal' || product.attributes?.shoe_type === 'sneaker') {
    return product.attributes.shoe_type;
  }

  const pId = Number(product.product_id || product.id || 0);
  if (pId && VISUAL_SHOE_TYPE_BY_ID[pId]) {
    return VISUAL_SHOE_TYPE_BY_ID[pId];
  }

  const name = String(product.product_name || product.name || '').toLowerCase();
  if (name.includes('sneaker') || name.includes('jordan') || name.includes('nike') || name.includes('trainer')) {
    return 'sneaker';
  }
  if (
    name.includes('formal') ||
    name.includes('oxford') ||
    name.includes('bata') ||
    name.includes('leather') ||
    name.includes('loafer') ||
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
export function getTopStyleCategory(product) {
  if (!product) return 'casual_shirt';
  const name = String(product.product_name || product.name || '').toLowerCase();
  const sub = String(product.sub_category || product.type || '').toLowerCase();
  const cat = String(product.category || product.base || product.category_name || '').toLowerCase();

  if (sub.includes('polo') || name.includes('polo')) {
    return 'polo';
  }

  const isTee =
    name.includes('t-shirt') ||
    name.includes('t shirt') ||
    name.includes('tee') ||
    name.includes('hoodie') ||
    name.includes('hoodies') ||
    name.includes('sweatshirt') ||
    cat.includes('t-shirt') ||
    cat.includes('tshirt') ||
    sub.includes('round') ||
    sub.includes('oversized');

  if (isTee) {
    return 'tshirt';
  }

  if (sub.includes('formal') || name.includes('formal')) {
    return 'formal_shirt';
  }

  return 'casual_shirt';
}

/**
 * Enforce strict shoe-to-top matching rules:
 * - Formal shoes ONLY match with Polo T-shirts and Formal Shirts
 * - Sneakers ONLY match with T-Shirts and Casual Shirts
 */
export function isShoeCompatibleWithTop(shoeProduct, topProduct) {
  if (!shoeProduct || !topProduct) return false;
  const shoeType = getShoeType(shoeProduct);
  const topKind = getTopStyleCategory(topProduct);

  if (shoeType === 'formal') {
    return topKind === 'polo' || topKind === 'formal_shirt';
  }
  return topKind === 'tshirt' || topKind === 'casual_shirt';
}

/**
 * Determine garment type (top, bottom, shoes, watch)
 */
export function getGarmentType(product) {
  if (!product) return 'top';
  const name = String(product.product_name || product.name || '').toLowerCase();
  const cat = String(product.category || product.base || product.category_name || '').toLowerCase();
  const sub = String(product.sub_category || product.type || '').toLowerCase();

  if (
    cat.includes('shoe') ||
    sub.includes('shoe') ||
    name.includes('shoe') ||
    name.includes('sneaker') ||
    name.includes('bata') ||
    name.includes('oxford') ||
    name.includes('jordan') ||
    name.includes('loafer') ||
    name.includes('boot')
  ) {
    return 'shoes';
  }
  if (
    cat.includes('accessor') ||
    sub.includes('watch') ||
    name.includes('watch') ||
    name.includes('titan') ||
    name.includes('sonata')
  ) {
    return 'watch';
  }
  if (
    cat.includes('pant') ||
    cat.includes('trouser') ||
    sub.includes('pant') ||
    sub.includes('jean') ||
    sub.includes('cotton') ||
    name.includes('pant') ||
    name.includes('jean') ||
    name.includes('track') ||
    name.includes('cargo') ||
    name.includes('chinos')
  ) {
    return 'bottom';
  }
  return 'top';
}

/**
 * Check if a top is specifically a T-shirt or Hoodie (NOT a button-down/formal/casual shirt)
 */
export function isTShirtOrHoodie(product) {
  if (!product) return false;
  if (getGarmentType(product) !== 'top') return false;
  const name = String(product.product_name || '').toLowerCase();
  const sub = String(product.sub_category || product.type || '').toLowerCase();
  const cat = String(product.category || product.base || product.category_name || '').toLowerCase();
  return (
    name.includes('t-shirt') ||
    name.includes('t shirt') ||
    name.includes('tee') ||
    name.includes('hoodie') ||
    name.includes('hoodies') ||
    name.includes('sweatshirt') ||
    sub.includes('round') ||
    sub.includes('polo') ||
    sub.includes('oversized') ||
    cat.includes('t-shirt') ||
    cat.includes('tshirt')
  );
}

/**
 * Check if a top is a Shirt (formal, casual, checked, linen, etc. - NOT a t-shirt or hoodie)
 */
export function isShirt(product) {
  if (!product) return false;
  if (getGarmentType(product) !== 'top') return false;
  return !isTShirtOrHoodie(product);
}

/**
 * Check if a bottom is an Oversized Pant / Track Pant
 */
export function isOversizedOrTrackPant(product) {
  if (!product) return false;
  if (getGarmentType(product) !== 'bottom') return false;
  const name = String(product.product_name || '').toLowerCase();
  const sub = String(product.sub_category || product.type || '').toLowerCase();
  const cat = String(product.category || product.base || product.category_name || '').toLowerCase();
  return (
    name.includes('oversized') ||
    sub.includes('oversized') ||
    cat.includes('oversized') ||
    name.includes('track') ||
    sub.includes('track')
  );
}

/**
 * Classify product formality (formal vs casual vs checked)
 * Formal: Formal shirts, cotton slacks / formal flow pants, leather shoes (Bata, Oxford, Highhill), dress watches.
 * Casual: Jeans, cargo, track pants, casual shirts, t-shirts, sneakers (Nike, Air Jordan).
 * Checked: Checked shirts (versatile: bridges with jeans and cotton trousers).
 */
export function getFormality(product) {
  if (!product) return 'casual';
  if (getGarmentType(product) === 'shoes') {
    return getShoeType(product) === 'formal' ? 'formal' : 'casual';
  }
  const name = String(product.product_name || product.name || '').toLowerCase();
  const sub = String(product.sub_category || product.type || '').toLowerCase();
  const cat = String(product.category || product.base || product.category_name || '').toLowerCase();

  // Checked shirts have special versatile status
  if (name.includes('check') || sub.includes('check')) {
    return 'checked';
  }

  // Casual products
  if (
    name.includes('jean') ||
    sub.includes('jean') ||
    name.includes('cargo') ||
    sub.includes('cargo') ||
    name.includes('track') ||
    sub.includes('track') ||
    name.includes('t-shirt') ||
    cat.includes('t-shirt') ||
    name.includes('tee') ||
    sub.includes('round neck') ||
    sub.includes('polo') ||
    sub.includes('oversized') ||
    name.includes('sneaker') ||
    name.includes('jordan') ||
    name.includes('casual') ||
    sub.includes('casual')
  ) {
    return 'casual';
  }

  // Formal products
  if (
    name.includes('formal') ||
    sub.includes('formal') ||
    name.includes('cotton pant') ||
    name.includes('flow pant') ||
    (cat.includes('pant') && sub.includes('cotton')) ||
    name.includes('oxford') ||
    name.includes('bata') ||
    name.includes('sonata')
  ) {
    return 'formal';
  }

  return 'casual';
}

/**
 * Build a Complete Coordinated Look matching target product using AI Stylist logic
 * E.g.
 * - Target Shirt -> matches Pant + Shoes (+ Watch)
 * - Target Pant -> matches Shirt + Shoes (+ Watch)
 * - Target Shoe -> matches Shirt + Pant (+ Watch)
 * - Target Watch -> matches Shirt + Pant + Shoes
 */
export function getCompleteLook(targetProduct, allProducts = []) {
  if (!targetProduct || !Array.isArray(allProducts) || allProducts.length === 0) {
    return [];
  }

  const targetType = getGarmentType(targetProduct);
  const targetFormality = getFormality(targetProduct);
  const targetColor = extractColor(targetProduct);
  const targetName = (targetProduct.product_name || '').toLowerCase();

  const targetIsShirt = isShirt(targetProduct);
  const targetIsTeeOrHoodie = isTShirtOrHoodie(targetProduct);
  const targetIsOversizedBottom = isOversizedOrTrackPant(targetProduct);

  const isTargetCargo = targetName.includes('cargo');
  const isTargetJean = targetName.includes('jean');
  const isTargetChecked = targetFormality === 'checked';
  const isTargetTShirt = targetIsTeeOrHoodie;
  const isTargetFormalShirt = targetType === 'top' && targetFormality === 'formal';

  const colorConfig = COLOR_PAIRS[targetColor] || COLOR_PAIRS['neutral'];
  const primaryColors = colorConfig.primary || [];
  const secondaryColors = colorConfig.secondary || [];

  // Determine complementary garment roles needed
  let neededTypes = [];
  if (targetType === 'top') {
    neededTypes = ['bottom', 'shoes', 'watch'];
  } else if (targetType === 'bottom') {
    neededTypes = ['top', 'shoes', 'watch'];
  } else if (targetType === 'shoes') {
    neededTypes = ['top', 'bottom', 'watch'];
  } else if (targetType === 'watch') {
    neededTypes = ['top', 'bottom', 'shoes'];
  }

  const available = allProducts.filter(
    (p) => p && p.product_id !== targetProduct.product_id && (p.status === 'active' || p.status === undefined)
  );

  const lookProducts = [];
  const usedIds = new Set([targetProduct.product_id]);

  for (const type of neededTypes) {
    const candidates = available.filter(
      (p) => !usedIds.has(p.product_id) && getGarmentType(p) === type
    );

    if (candidates.length === 0) continue;

    const scored = candidates.map((cand) => {
      let score = 0;
      const candFormality = getFormality(cand);
      const candColor = extractColor(cand);
      const candName = (cand.product_name || '').toLowerCase();
      const candSub = (cand.sub_category || '').toLowerCase();

      const candIsShirt = isShirt(cand);
      const candIsTeeOrHoodie = isTShirtOrHoodie(cand);
      const candIsOversizedBottom = isOversizedOrTrackPant(cand);

      const isCandJean = candName.includes('jean') || candSub.includes('jean');
      const isCandCargo = candName.includes('cargo') || candSub.includes('cargo');
      const isCandTrack = candName.includes('track') || candSub.includes('track');
      const isCandCottonPant =
        (candName.includes('cotton') || candName.includes('flow') || candSub.includes('cotton')) &&
        !isCandJean &&
        !isCandTrack;
      const isCandTShirt = candIsTeeOrHoodie;
      const isCandChecked = candName.includes('check') || candSub.includes('check');

      // 0. STRICT OVERSIZED PANTS RULE:
      // "strictly don't prefer oversized pants for shirts. those are only for T-shirts and hoodies."
      if (type === 'bottom' && candIsOversizedBottom) {
        if (targetIsShirt) {
          // Strictly reject oversized / track pants for any shirt (casual, formal, checked)
          score -= 2000;
        } else if (targetIsTeeOrHoodie) {
          // Oversized / track pants are reserved for T-shirts and hoodies
          score += 150;
        }
      }

      if (type === 'top') {
        if (targetIsOversizedBottom) {
          // If the target item is an oversized / track pant, ONLY pair with T-shirts and hoodies!
          if (candIsShirt) {
            score -= 2000;
          } else if (candIsTeeOrHoodie) {
            score += 180;
          }
        }
      }

      // Check cross-piece consistency when target is shoes or watch
      if (type === 'bottom' && candIsOversizedBottom) {
        const pickedTop = lookProducts.find((p) => p.type === 'top');
        if (pickedTop && isShirt(pickedTop.product)) {
          score -= 2000;
        }
      }
      if (type === 'top' && candIsShirt) {
        const pickedBottom = lookProducts.find((p) => p.type === 'bottom');
        if (pickedBottom && isOversizedOrTrackPant(pickedBottom.product)) {
          score -= 2000;
        }
      }

      // 0B. STRICT SHOE-TO-TOP MATCHING RULES (Image-classified shoe type):
      // - Formal shoes ONLY match with Polo T-shirts and Formal Shirts
      // - Sneakers ONLY match with T-Shirts and Casual Shirts
      let isStrictShoeTopMatch = false;
      if (targetType === 'top' && type === 'shoes') {
        if (!isShoeCompatibleWithTop(cand, targetProduct)) {
          score -= 3000;
        } else {
          score += 180;
          isStrictShoeTopMatch = true;
        }
      } else if (targetType === 'shoes' && type === 'top') {
        if (!isShoeCompatibleWithTop(targetProduct, cand)) {
          score -= 3000;
        } else {
          score += 180;
          isStrictShoeTopMatch = true;
        }
      } else if (type === 'shoes') {
        const pickedTop = lookProducts.find((p) => p.type === 'top');
        if (pickedTop && !isShoeCompatibleWithTop(cand, pickedTop.product)) {
          score -= 3000;
        } else if (pickedTop) {
          score += 120;
          isStrictShoeTopMatch = true;
        }
      } else if (type === 'top') {
        const pickedShoe = lookProducts.find((p) => p.type === 'shoes');
        if (pickedShoe && !isShoeCompatibleWithTop(pickedShoe.product, cand)) {
          score -= 3000;
        }
      }

      // 1. STRICT FORMALITY RULES
      // Formals ONLY with Formals, Casuals ONLY with Casuals
      // (Exception: Formal shoes with Polo T-shirts is explicitly permitted by rule above)
      if (!isStrictShoeTopMatch) {
        if (targetFormality === 'formal') {
          if (candFormality !== 'formal') {
            score -= 500;
          } else {
            score += 100;
          }

          // Formal shirt ONLY with formal pants (NO JEANS, NO CARGO, NO TRACK)
          if (isTargetFormalShirt && type === 'bottom') {
            if (isCandJean || isCandCargo || isCandTrack) {
              score -= 1000;
            } else if (isCandCottonPant) {
              score += 120;
            }
          }

          // Formal shoes ONLY with formal pants (NO JEANS)
          if (targetType === 'shoes' && type === 'bottom' && isCandJean) {
            score -= 1000;
          }
        } else if (targetFormality === 'casual') {
          if (candFormality === 'formal') {
            score -= 500;
          } else {
            score += 100;
          }
        } else if (isTargetChecked) {
          // Checked shirt: "checked shirts with both formal and casual pants"
          // "try matching checked shirts with jean"
          score += 80;
          if (type === 'bottom' && isCandJean) {
            score += 150; // High bonus for Jeans + Checked shirt!
          } else if (type === 'bottom' && isCandCottonPant) {
            score += 60;
          }
        }
      }

      // 2. PATTERN: "cargos with t-shirts"
      if (isTargetCargo && type === 'top' && isCandTShirt) {
        score += 160;
      }
      if (isTargetTShirt && type === 'bottom' && isCandCargo) {
        score += 160;
      }

      // 3. PATTERN: "checked shirts with jean"
      if (isTargetJean && type === 'top' && isCandChecked) {
        score += 150;
      }

      // 4. COLOR HARMONY
      if (primaryColors.some((c) => candColor.includes(c) || candName.includes(c))) {
        score += 60;
      } else if (secondaryColors.some((c) => candColor.includes(c) || candName.includes(c))) {
        score += 30;
      } else {
        score += 5;
      }

      // 5. DIVERSITY & CURATED PAIRINGS (Prevent showing the same items for every product)
      // OTTO Blue Stripes Formal Shirt (ID 16) -> Basics White Flow Pant + Dark Brown Shoe + Titan Leather Watch
      if (targetProduct.product_id === 16) {
        if (cand.product_id === 19) score += 90; // Basics White Flow Pant
        if (cand.product_id === 25) score += 90; // Dark Brown Leather Shoe
        if (cand.product_id === 6) score += 90;  // Titan Leathered Analog Watch
      }

      // Parkless Blue Formal Shirt (ID 21) -> Black Cotton Pant + Bata Formal Shoe + Sonata Watch
      if (targetProduct.product_id === 21) {
        if (cand.product_id === 8) score += 90;  // Black Cotton Pant
        if (cand.product_id === 14) score += 90; // Bata Formal Shoes
        if (cand.product_id === 11) score += 90; // Sonata Formal Watch
      }

      // Levi Pale Green Shirt (ID 17) -> Basics White Flow Pant / Black Cotton + Brown Leather Highhill Shoe
      if (targetProduct.product_id === 17) {
        if (cand.product_id === 8) score += 85;  // Black Cotton Pant
        if (cand.product_id === 36) score += 90; // Brown Leather Shoe Highhill
        if (cand.product_id === 6) score += 90;  // Titan Leathered Analog Watch
      }

      // Maroon Formal Shirt (ID 18) -> Black Cotton Pant + Oxford Brown Shoe + Sonata Watch
      if (targetProduct.product_id === 18) {
        if (cand.product_id === 8) score += 90;  // Black Cotton Pant
        if (cand.product_id === 15) score += 90; // Oxford Brown Leather Shoes
        if (cand.product_id === 11) score += 90; // Sonata Formal Watch
      }

      // Deemon Green Checked Shirt (ID 20) -> Blue Baggy Fit Jean + Nike Sneaker + Titan Watch
      if (targetProduct.product_id === 20) {
        if (cand.product_id === 7) score += 110; // Blue Baggy Fit Jean
        if (cand.product_id === 13) score += 90;  // Nike Sneaker
        if (cand.product_id === 6) score += 90;   // Titan Leathered Analog Watch
      }

      // Orange & White Casual Shirt (ID 26) -> Blue Baggy Fit Jean + Air Jordan
      if (targetProduct.product_id === 26) {
        if (cand.product_id === 7) score += 90;  // Blue Baggy Fit Jean
        if (cand.product_id === 30) score += 90; // Air Jordan
      }

      // Pink Casual Shirt (ID 23) -> Blue Baggy Fit Jean + Nike Sneaker
      if (targetProduct.product_id === 23) {
        if (cand.product_id === 7) score += 90;  // Blue Baggy Fit Jean
        if (cand.product_id === 13) score += 90; // Nike Sneaker
      }

      // Black Cotton Shirt (ID 24) -> Blue Baggy Fit Jean + Air Jordan (NO OVERSIZED/TRACK PANTS!)
      if (targetProduct.product_id === 24) {
        if (cand.product_id === 7) score += 95;  // Blue Baggy Fit Jean
        if (cand.product_id === 30) score += 90; // Air Jordan
      }

      // Green Blue Casual Shirt (ID 34) -> Blue Baggy Fit Jean + Air Jordan (NO OVERSIZED/TRACK PANTS!)
      if (targetProduct.product_id === 34) {
        if (cand.product_id === 7) score += 95;  // Blue Baggy Fit Jean
        if (cand.product_id === 30) score += 90; // Air Jordan
      }

      // Pattern Casual Wear (ID 33) -> Brown Casual Wear + Nike Sneaker (Casual Shirt pairs with Sneakers)
      if (targetProduct.product_id === 33) {
        if (cand.product_id === 35) score += 95; // Brown Casual Wear | From Boneman
        if (cand.product_id === 13) score += 90; // Nike Sneaker
      }

      // Blue and White Casual Wear (ID 27) -> Brown Casual Wear + Nike Sneaker (Casual Shirt pairs with Sneakers)
      if (targetProduct.product_id === 27) {
        if (cand.product_id === 35) score += 95; // Brown Casual Wear | From Boneman
        if (cand.product_id === 13) score += 90; // Nike Sneaker
      }

      // Oversized Track Pant (ID 32) -> Navi's Maroon Oversized T-Shirt + Air Jordan (T-shirt pairs with Sneakers)
      if (targetProduct.product_id === 32) {
        if (cand.product_id === 10) score += 120; // Navi's Maroon Oversized T-Shirt
        if (cand.product_id === 30) score += 90;  // Air Jordan
      }

      // Levi Grey Track Pants (ID 5) -> Levi's Black T-Shirt + Nike Sneaker (ONLY TEES/HOODIES!)
      if (targetProduct.product_id === 5) {
        if (cand.product_id === 9) score += 120;  // Levi's Black T-Shirt
        if (cand.product_id === 13) score += 90;  // Nike Sneaker
      }

      // Brown Casual Wear | From Boneman (ID 35) -> Casual Shirts (Pattern / Blue & White) + Nike Sneaker
      if (targetProduct.product_id === 35) {
        if (cand.product_id === 33 || cand.product_id === 27) score += 95; // Casual Shirts
        if (cand.product_id === 13) score += 90; // Nike Sneaker
      }

      // Money Print T-Shirt (ID 29) -> Green Cargo Pant + Air Jordan
      if (targetProduct.product_id === 29) {
        if (cand.product_id === 22) score += 110; // Green Cargo Pant
        if (cand.product_id === 30) score += 90;  // Air Jordan
      }

      // Navi's Maroon Oversized T-Shirt (ID 10) -> Oversized Track Pant + Air Jordan (T-shirt pairs with Sneakers)
      if (targetProduct.product_id === 10) {
        if (cand.product_id === 32) score += 90; // Oversized Track Pant
        if (cand.product_id === 30) score += 90; // Air Jordan
      }

      // Levi's Black T-Shirt (ID 9) -> Green Cargo Pant + Nike Sneaker
      if (targetProduct.product_id === 9) {
        if (cand.product_id === 22) score += 110; // Green Cargo Pant
        if (cand.product_id === 13) score += 90;  // Nike Sneaker
      }

      // Polo T-Shirt (ID 28) -> Cotton Pant + Formal Shoes (Polo T-shirts match Formal Shoes)
      if (targetProduct.product_id === 28) {
        if (cand.product_id === 8 || cand.product_id === 35) score += 90; // Cotton Pant / Boneman Chino
        if (cand.product_id === 25 || cand.product_id === 36) score += 95; // Dark Brown / Highhill Formal Shoe
      }

      // Basics White Flow Pant (ID 19) -> Formal Shirt (OTTO / Parkless) + Bata / Oxford Shoe
      if (targetProduct.product_id === 19) {
        if (cand.product_id === 16) score += 90; // OTTO Blue Stripes
        if (cand.product_id === 14) score += 90; // Bata Formal Shoes
      }

      // Green Cargo Pant (ID 22) -> T-Shirt + Air Jordan
      if (targetProduct.product_id === 22) {
        if (cand.product_id === 9 || cand.product_id === 29) score += 90; // T-Shirts
        if (cand.product_id === 30) score += 90; // Air Jordan
      }

      return { product: cand, score };
    });

    scored.sort((a, b) => b.score - a.score);

    if (scored.length > 0 && scored[0].score > -100) {
      const best = scored[0].product;
      usedIds.add(best.product_id);

      let roleLabel = 'Matching Piece';
      if (type === 'top') roleLabel = 'Matching Shirt';
      else if (type === 'bottom') roleLabel = 'Matching Pant';
      else if (type === 'shoes') roleLabel = 'Matching Shoes';
      else if (type === 'watch') roleLabel = 'Matching Watch';

      lookProducts.push({
        type,
        role: roleLabel,
        matchReason: `${getFormality(best) === 'formal' ? 'Formal' : 'Casual'} • ${targetColor} + ${extractColor(best)}`,
        product: best,
      });
    }
  }

  return lookProducts;
}

/**
 * Evaluates whether currentProduct looks good or matches best with targetProduct
 * (e.g. the customer's last ordered product).
 * Returns { suits: boolean, isBestMatch: boolean, reason: string }
 */
export function checkSuitsWithProduct(currentProduct, targetProduct, allProducts = []) {
  if (!currentProduct || !targetProduct) return { suits: false, reason: '' };

  const idA = Number(currentProduct.product_id || currentProduct.id || 0);
  const idB = Number(targetProduct.product_id || targetProduct.id || 0);
  if (idA > 0 && idB > 0 && idA === idB) {
    return { suits: false, reason: 'Same product' };
  }

  const nameA = String(currentProduct.product_name || currentProduct.name || '').toLowerCase();
  const nameB = String(targetProduct.product_name || targetProduct.name || '').toLowerCase();
  if (nameA && nameB && nameA === nameB) {
    return { suits: false, reason: 'Same product' };
  }

  const typeA = getGarmentType(currentProduct);
  const typeB = getGarmentType(targetProduct);

  // Must be complementary garment types (not two tops, not two bottoms, etc.)
  if (typeA === typeB) {
    return { suits: false, reason: 'Same garment type' };
  }

  const formA = getFormality(currentProduct);
  const formB = getFormality(targetProduct);

  const isShirtA = isShirt(currentProduct);
  const isShirtB = isShirt(targetProduct);
  const isTeeA = isTShirtOrHoodie(currentProduct);
  const isTeeB = isTShirtOrHoodie(targetProduct);
  const isOversizedPantA = isOversizedOrTrackPant(currentProduct);
  const isOversizedPantB = isOversizedOrTrackPant(targetProduct);

  // STRICT OVERSIZED PANTS RULE:
  // "strictly don't prefer oversized pants for shirts. those are only for T-shirts and hoodies."
  if ((isShirtA && isOversizedPantB) || (isShirtB && isOversizedPantA)) {
    return { suits: false, reason: 'Oversized pants are not worn with shirts' };
  }
  if (isOversizedPantA && !isTeeB && typeB === 'top') {
    return { suits: false, reason: 'Oversized pants are strictly for T-shirts/hoodies' };
  }
  if (isOversizedPantB && !isTeeA && typeA === 'top') {
    return { suits: false, reason: 'Oversized pants are strictly for T-shirts/hoodies' };
  }

  // STRICT SHOE-TO-TOP RULES (Image-classified shoe type):
  // - Formal shoes ONLY match with Polo T-shirts and Formal Shirts
  // - Sneakers ONLY match with T-Shirts and Casual Shirts
  const isShoeTopPair = (typeA === 'shoes' && typeB === 'top') || (typeB === 'shoes' && typeA === 'top');
  if (isShoeTopPair) {
    const shoeProd = typeA === 'shoes' ? currentProduct : targetProduct;
    const topProd = typeA === 'top' ? currentProduct : targetProduct;
    if (!isShoeCompatibleWithTop(shoeProd, topProd)) {
      return { suits: false, reason: 'Shoe type does not match this top style' };
    }
  } else {
    // STRICT FORMALITY: Formals ONLY with Formals, Casuals ONLY with Casuals
    if (formA === 'formal' && formB === 'casual') {
      return { suits: false, reason: 'Formality mismatch' };
    }
    if (formA === 'casual' && formB === 'formal') {
      return { suits: false, reason: 'Formality mismatch' };
    }
  }

  // Formal shirts strictly ONLY with formal pants (no jeans/cargos/tracks)
  const isFormalShirtA = typeA === 'top' && formA === 'formal';
  const isFormalShirtB = typeB === 'top' && formB === 'formal';
  const isCasualBottomA = typeA === 'bottom' && formA === 'casual';
  const isCasualBottomB = typeB === 'bottom' && formB === 'casual';

  if ((isFormalShirtA && isCasualBottomB) || (isFormalShirtB && isCasualBottomA)) {
    return { suits: false, reason: 'Formal shirts cannot be paired with casual pants' };
  }

  // 1. Direct check in getCompleteLook:
  // If targetProduct was matched in currentProduct's complete look, or vice-versa
  if (Array.isArray(allProducts) && allProducts.length > 0) {
    const currentLook = getCompleteLook(currentProduct, allProducts);
    const inCurrentLook = currentLook.some(
      (item) => Number(item.product.product_id) === idB || (nameB && String(item.product.product_name || '').toLowerCase() === nameB)
    );

    const targetLook = getCompleteLook(targetProduct, allProducts);
    const inTargetLook = targetLook.some(
      (item) => Number(item.product.product_id) === idA || (nameA && String(item.product.product_name || '').toLowerCase() === nameA)
    );

    if (inCurrentLook || inTargetLook) {
      return {
        suits: true,
        isBestMatch: true,
        reason: 'Stylist handpicked coordinated match',
      };
    }
  }

  // 2. Color harmony & style synergy check
  const colorA = extractColor(currentProduct);
  const colorB = extractColor(targetProduct);
  const configA = COLOR_PAIRS[colorA] || COLOR_PAIRS['neutral'];
  const configB = COLOR_PAIRS[colorB] || COLOR_PAIRS['neutral'];

  const isHarmonious =
    (configA.primary || []).some((c) => colorB.includes(c)) ||
    (configA.secondary || []).some((c) => colorB.includes(c)) ||
    (configB.primary || []).some((c) => colorA.includes(c)) ||
    (configB.secondary || []).some((c) => colorA.includes(c)) ||
    colorA === 'neutral' ||
    colorB === 'neutral' ||
    colorA === 'black' ||
    colorA === 'white' ||
    colorB === 'black' ||
    colorB === 'white';

  const isCargoA = nameA.includes('cargo');
  const isCargoB = nameB.includes('cargo');
  const isJeanA = nameA.includes('jean');
  const isJeanB = nameB.includes('jean');

  // Cargo + T-Shirt synergy
  if ((isCargoA && isTeeB) || (isCargoB && isTeeA)) {
    return {
      suits: true,
      isBestMatch: true,
      reason: 'Streetwear synergy: Cargo pants pair with t-shirts',
    };
  }

  // Checked Shirt + Jeans synergy
  if ((formA === 'checked' && isJeanB) || (formB === 'checked' && isJeanA)) {
    return {
      suits: true,
      isBestMatch: true,
      reason: 'Casual classic: Checked shirts pair with denim jeans',
    };
  }

  // Complementary top + bottom or footwear/watch with color harmony
  if (isHarmonious) {
    return {
      suits: true,
      isBestMatch: false,
      reason: `Color harmonized: ${colorA} complements ${colorB}`,
    };
  }

  return { suits: false, reason: 'Insufficient styling harmony' };
}
