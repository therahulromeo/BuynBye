import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { aiService } from '../../services/aiService';
import { orderService } from '../../services/orderService';
import {
  getGarmentType,
  getFormality,
  getShoeType,
  isShoeCompatibleWithTop,
} from '../../services/styleMatching';
import CuteAIRobot from '../common/CuteAIRobot';
import {
  Send,
  ArrowLeft,
  ShoppingBag,
  Eye,
  Heart,
  Sparkles,
} from 'lucide-react';

const UNAVAILABLE_TERMS = [
  'trouser', 'trousers', 'blazer', 'blazers', 'hoodie', 'hoodies', 'jacket', 'jackets',
  'kurta', 'kurtas', 'suit', 'suits', 'shorts', 'belt', 'belts', 'sock', 'socks',
  'cap', 'caps', 'hat', 'hats', 'tie', 'ties', 'sweater', 'sweaters',
];

function filterAvailableQuickPrompts(prompts, products = []) {
  if (!Array.isArray(prompts)) return [];
  return prompts.filter((prompt) => {
    const lower = String(prompt || '').toLowerCase();
    for (const term of UNAVAILABLE_TERMS) {
      if (new RegExp(`\\b${term}\\b`, 'i').test(lower)) {
        const stem = term.replace(/s$/, '');
        const exists = products.some((p) => {
          const hay = `${p.product_name || ''} ${p.category_name || ''} ${p.type || ''} ${p.sub_category || ''}`.toLowerCase();
          return hay.includes(stem);
        });
        if (!exists) return false;
      }
    }
    return true;
  });
}

const DEFAULT_QUICK_PROMPTS = [
  'Office wear combo',
  'Casual wear combo',
  'Party wear combo',
];

/**
 * Format markdown bold **text** and bullet lines in chat bubbles
 */
function renderFormattedMessage(text) {
  if (!text) return null;
  const lines = text.split('\n');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} style={{ height: '4px' }} />;

        // Parse **bold** tags inside line
        const parts = line.split(/(\*\*.*?\*\*)/g);
        const formatted = parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={pIdx} style={{ fontWeight: 700, color: 'inherit' }}>
                {part.slice(2, -2)}
              </strong>
            );
          }
          return part;
        });

        // Bullet item formatting
        if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
          return (
            <div key={idx} style={{ display: 'flex', gap: '6px', paddingLeft: '4px' }}>
              <span style={{ color: 'var(--primary-600, #2563EB)', fontWeight: 800 }}>•</span>
              <div>{formatted}</div>
            </div>
          );
        }

        return <div key={idx}>{formatted}</div>;
      })}
    </div>
  );
}

/**
 * Color pairings strictly matched based on the color matching guide:
 * White + Olive Green/Black/Navy Blue, Black + Grey/White/Blue/Maroon,
 * Maroon + Black/Grey/White, Blue + White/Black/Beige, Navy Blue + Beige/White,
 * Denim Blue + White/Black, etc.
 */
const CLIENT_COLOR_PAIRS = {
  white: ['olive green', 'black', 'navy blue', 'blue', 'grey'],
  black: ['grey', 'charcoal grey', 'white', 'blue', 'maroon'],
  maroon: ['black', 'grey', 'white', 'navy blue'],
  blue: ['white', 'black', 'beige', 'grey'],
  'navy blue': ['beige', 'white', 'light grey', 'black'],
  'denim blue': ['white', 'black', 'grey', 'off-white'],
  green: ['black', 'beige', 'white'],
  grey: ['black', 'navy blue', 'white'],
  'charcoal grey': ['white', 'black', 'cream'],
};

function getClientFormality(p) {
  const form = getFormality(p);
  return form === 'checked' ? 'casual' : form;
}

function getClientGarmentType(p) {
  return getGarmentType(p);
}

/**
 * Database-backed Color Theory Recommendation Engine (Local Fallback)
 * Triggered when server is busy for > 1.5 minutes or offline.
 * Uses color theory to match products exclusively from database inventory.
 * Strictly avoids suggesting items that are already present in the customer's wishlist.
 */
function generateDatabaseColorTheoryFallback(query, { products = [], wishlist = [], lastPurchasedItem = null, isWishlistQuery = false }) {
  const lower = (query || '').toLowerCase().trim();
  const allWishlistIds = new Set(
    (Array.isArray(wishlist) ? wishlist : [])
      .map((w) => Number(w?.product_id || w?.id || 0))
      .filter((id) => id > 0)
  );

  // Exclude all wishlist items from candidate pool so they are never re-suggested
  const restOfProducts = (products || []).filter((p) => !allWishlistIds.has(p.product_id));

  // 1. WISHLIST COMBO
  if (isWishlistQuery || lower.includes('wishlist')) {
    const targetWishlist = (wishlist || []).slice(-5);
    if (targetWishlist.length === 0) {
      return {
        reply: 'Wishlist is Empty - Add products for Matching done',
        products: [],
        wishlistPairs: [],
        suggestedPrompts: ['Casual wear combo', 'Office wear combo', 'Party wear combo'],
      };
    }

    const wishlistPairs = [];
    const usedIds = new Set(allWishlistIds);

    for (const wItem of targetWishlist) {
      const wId = Number(wItem?.product_id || wItem?.id || 0);
      const fullW = (wId && products.find((p) => p.product_id === wId)) || wItem;
      const wType = getClientGarmentType(fullW);
      const wForm = getClientFormality(fullW);
      const wColor = String(fullW.color || '').toLowerCase();
      const neededType = wType === 'top' ? 'bottom' : 'top';

      const pairedColors = CLIENT_COLOR_PAIRS[wColor] || ['black', 'white', 'grey', 'blue'];

      const wName = String(fullW.product_name || fullW.name || '').toLowerCase();
      const wSub = String(fullW.sub_category || '').toLowerCase();
      const isTargetShirt = wType === 'top' && !wName.includes('t-shirt') && !wName.includes('tee') && !wSub.includes('round') && !wSub.includes('polo') && !wSub.includes('oversized');
      const isTargetOversizedBottom = wType === 'bottom' && (wName.includes('oversized') || wName.includes('track') || wSub.includes('track') || wSub.includes('oversized'));

      // Find best candidate from rest of products using colour theory
      const candidates = restOfProducts.filter(
        (p) => {
          if (usedIds.has(p.product_id)) return false;
          if (getClientGarmentType(p) !== neededType) return false;
          if (getClientFormality(p) !== wForm) return false;

          const pName = String(p.product_name || p.name || '').toLowerCase();
          const pSub = String(p.sub_category || '').toLowerCase();
          const pIsOversizedBottom = pName.includes('oversized') || pName.includes('track') || pSub.includes('track') || pSub.includes('oversized');
          const pIsShirt = !pName.includes('t-shirt') && !pName.includes('tee') && !pSub.includes('round') && !pSub.includes('polo') && !pSub.includes('oversized');

          // Strictly don't prefer oversized pants for shirts; only for T-shirts and hoodies
          if (isTargetShirt && pIsOversizedBottom) return false;
          if (isTargetOversizedBottom && pIsShirt) return false;

          return true;
        }
      );

      const matchedProd =
        candidates.find((p) => pairedColors.some((c) => String(p.color || '').toLowerCase().includes(c))) ||
        candidates[0] ||
        restOfProducts.find((p) => !usedIds.has(p.product_id) && getClientGarmentType(p) === neededType);

      if (matchedProd && !allWishlistIds.has(matchedProd.product_id)) {
        usedIds.add(matchedProd.product_id);
        wishlistPairs.push({
          wishlistItem: fullW,
          pairedProduct: matchedProd,
          pairingReason: `${fullW.color || 'Neutral'} + ${matchedProd.color || 'Neutral'}`,
        });
      }
    }

    return {
      reply: `Here are matching pairs for your wishlist items based on our store inventory and color matching guide:`,
      products: wishlistPairs.map((p) => p.pairedProduct),
      wishlistPairs,
      suggestedPrompts: ['More in this Style!', 'Casual wear combo', 'Office wear combo'],
    };
  }

  // 1b. RETURNING BUYER ANCHOR (Welcome state or empty query)
  if (!lower && lastPurchasedItem) {
    const pId = Number(lastPurchasedItem.product_id || 0);
    const fullLast = products.find((p) => p.product_id === pId) || lastPurchasedItem;
    const targetType = getClientGarmentType(fullLast);
    const targetFormality = getClientFormality(fullLast);
    const targetColor = String(fullLast.color || '').toLowerCase();
    const neededType = targetType === 'top' ? 'bottom' : 'top';
    const pairedColors = CLIENT_COLOR_PAIRS[targetColor] || ['black', 'white', 'grey', 'blue'];

    const targetName = String(fullLast.product_name || fullLast.name || '').toLowerCase();
    const targetSub = String(fullLast.sub_category || '').toLowerCase();
    const isTargetShirt = targetType === 'top' && !targetName.includes('t-shirt') && !targetName.includes('tee') && !targetSub.includes('round') && !targetSub.includes('polo') && !targetSub.includes('oversized');
    const isTargetOversizedBottom = targetType === 'bottom' && (targetName.includes('oversized') || targetName.includes('track') || targetSub.includes('track') || targetSub.includes('oversized'));

    const candidates = restOfProducts.filter((p) => {
      if (p.product_id === pId) return false;
      if (getClientGarmentType(p) !== neededType) return false;

      if (targetType === 'shoes' && neededType === 'top') {
        return isShoeCompatibleWithTop(fullLast, p);
      }

      if (getClientFormality(p) !== targetFormality) return false;

      const pName = String(p.product_name || p.name || '').toLowerCase();
      const pSub = String(p.sub_category || '').toLowerCase();
      const pIsOversizedBottom = pName.includes('oversized') || pName.includes('track') || pSub.includes('track') || pSub.includes('oversized');
      const pIsShirt = !pName.includes('t-shirt') && !pName.includes('tee') && !pSub.includes('round') && !pSub.includes('polo') && !pSub.includes('oversized');

      // Strictly don't prefer oversized pants for shirts; only for T-shirts and hoodies
      if (isTargetShirt && pIsOversizedBottom) return false;
      if (isTargetOversizedBottom && pIsShirt) return false;

      // Formal shirts strictly ONLY with formal pants (no jeans)
      const isTargetFormalShirt = targetType === 'top' && targetFormality === 'formal';
      const isCandJean = pName.includes('jean') || pSub.includes('jean');
      if (isTargetFormalShirt && isCandJean) return false;

      return true;
    });

    const chosen = [];
    for (const p of candidates) {
      const pColor = String(p.color || '').toLowerCase();
      if (pairedColors.some((c) => pColor.includes(c))) {
        chosen.push(p);
        if (chosen.length >= 2) break;
      }
    }
    for (const p of candidates) {
      if (!chosen.some((c) => c.product_id === p.product_id)) {
        chosen.push(p);
        if (chosen.length >= 2) break;
      }
    }

    const isTee = targetName.includes('t-shirt') || targetName.includes('tee') || targetSub.includes('round') || targetSub.includes('polo') || targetSub.includes('oversized');
    const reply = targetType === 'top'
      ? `Welcome back! Based on your recent purchase of the **${fullLast.product_name || fullLast.name}**, here are 2 matching ${isTee ? 'pants & jeans' : targetFormality === 'formal' ? 'formal trousers' : 'chinos & jeans'} to pair with your ${isTee ? 't-shirt' : 'shirt'} based on our color matching guide:`
      : targetType === 'shoes'
      ? `Welcome back! Based on your recent purchase of the **${fullLast.product_name || fullLast.name}**, here are 2 matching ${getShoeType(fullLast) === 'formal' ? 'polo t-shirts and formal shirts' : 't-shirts and casual shirts'} tailored to pair with them:`
      : `Welcome back! Based on your recent purchase of the **${fullLast.product_name || fullLast.name}**, here are 2 matching ${targetFormality === 'formal' ? 'formal shirts' : 'casual shirts & t-shirts'} to pair with your pants based on our color matching guide:`;

    return {
      reply,
      products: chosen,
      suggestedPrompts: targetType === 'top'
        ? ['Cotton pants', 'Baggy jeans', 'WISHLIST COMBO', 'Casual wear combo']
        : ['Casual shirts', 'White formal shirt', 'WISHLIST COMBO', 'Office wear combo'],
      hasAnchoredLastOrder: true,
    };
  }

  // 1.5 DIRECT CATEGORY SEARCHES (Shirts, T-Shirts, Pants, Watches, Shoes — never trigger combos or matching text)
  const isPairingQuery =
    /\b(?:matching|pair(?:s|ed|ing)?\s+(?:with|for)|goes\s+with|go\s+with|suit(?:s)?\s+(?:with|for)|to\s+match)\b/i.test(lower) ||
    /\b(?:for|with)\s+(?:this|it|that)\b/i.test(lower);
  const isComboQuery =
    /(office\s*wear|officewear|work\s*wear|formal\s*wear|party\s*wear|partywear|casual\s*wear|casualwear|combo|combination|outfit|full\s*look|complete\s*look|fresh\s*combo|different\s*combo|another\s*combo)/i.test(
      lower
    );

  if (!isPairingQuery && !isComboQuery) {
    const wantsShoes = /(shoe|shoes|sneaker|sneakers|footwear|loafer|oxford|jordan)/i.test(lower);
    const wantsWatch = /(watch|watches|analog)/i.test(lower);
    const wantsTee = /(t-shirt|tshirt|t shirt|tee|tees|polo|hoodie)/i.test(lower);
    const wantsShirt = !wantsTee && /(shirt|shirts)/i.test(lower);
    const wantsPants = /(pant|pants|jean|jeans|trouser|trousers|chino|chinos|cargo|track)/i.test(lower);

    if (wantsShoes || wantsWatch || wantsTee || wantsShirt || wantsPants) {
      let matched = restOfProducts;
      if (wantsShoes) {
        const wantsFormalShoes = /\bformal\b/i.test(lower) && !/\b(?:casual|sneaker|sneakers|jordan)\b/i.test(lower);
        const wantsCasualShoes = /\b(?:casual|sneaker|sneakers|jordan)\b/i.test(lower);
        matched = matched.filter((p) => {
          if (getClientGarmentType(p) !== 'shoes') return false;
          if (wantsCasualShoes) return getShoeType(p) === 'sneaker';
          if (wantsFormalShoes) return getShoeType(p) === 'formal';
          return true;
        });
      } else if (wantsWatch) {
        matched = matched.filter((p) => getClientGarmentType(p) === 'watch');
      } else if (wantsTee) {
        matched = matched.filter((p) => {
          const cat = String(p.category || '').toLowerCase();
          const sub = String(p.sub_category || '').toLowerCase();
          const name = String(p.product_name || '').toLowerCase();
          const isT = cat.includes('t-shirt') || name.includes('t-shirt') || name.includes('tee') || sub.includes('polo');
          if (!isT) return false;
          if (/\bpolo\b/i.test(lower)) return sub.includes('polo') || name.includes('polo');
          return true;
        });
      } else if (wantsShirt) {
        matched = matched.filter((p) => {
          const cat = String(p.category || '').toLowerCase();
          if (cat !== 'shirt') return false;
          if (/\bformal\b/i.test(lower)) return getClientFormality(p) === 'formal';
          if (/\bcasual\b/i.test(lower)) return getClientFormality(p) === 'casual';
          return true;
        });
      } else if (wantsPants) {
        matched = matched.filter((p) => getClientGarmentType(p) === 'bottom');
      }

      const colorWords = ['white', 'black', 'blue', 'navy', 'maroon', 'red', 'pink', 'green', 'grey', 'gray', 'beige', 'brown'];
      const askedColors = colorWords.filter((c) => lower.includes(c));
      if (askedColors.length > 0) {
        const colorFiltered = matched.filter((p) => {
          const pColor = `${p.color || ''} ${p.product_name || ''}`.toLowerCase();
          return askedColors.some((c) => pColor.includes(c));
        });
        if (colorFiltered.length > 0) matched = colorFiltered;
      }

      const finalMatched = matched.slice(0, wantsShoes ? 4 : 2);
      return {
        reply:
          finalMatched.length > 0
            ? `Here are the ${query.trim()} options from our collection:`
            : `No products available matching "${query.trim()}". Try searching for casual shirts, formal shoes, baggy jeans, or watches!`,
        products: finalMatched,
        suggestedPrompts: wantsShoes
          ? ['Casual shirts', 'T-shirts', 'Office wear combo']
          : ['Office wear combo', 'Casual wear combo', 'WISHLIST COMBO'],
      };
    }

    // Conversational / general message after conversation start: never suggest unsolicited products
    if (lower) {
      return {
        reply:
          'Ask me for a specific item (like casual shirts, cotton pants, casual shoes, or watches) or ask me what matches a particular product!',
        products: [],
        suggestedPrompts: ['Casual shirts', 'Casual shoes', 'Office wear combo', 'WISHLIST COMBO'],
      };
    }
  }

  // 2. OCCASION COMBOS
  const isOffice = /(office|formal\s*(?:wear|look|outfit|combo)|work\s*wear)/i.test(lower);
  const isParty = /(party|club|night)/i.test(lower);

  const shirts = restOfProducts.filter((p) => getClientGarmentType(p) === 'top');
  const pants = restOfProducts.filter((p) => getClientGarmentType(p) === 'bottom');
  const shoes = restOfProducts.filter((p) => getClientGarmentType(p) === 'shoes');
  const watches = restOfProducts.filter((p) => getClientGarmentType(p) === 'watch');

  if (isPairingQuery && !isComboQuery) {
    const targetProd =
      (lastPurchasedItem &&
        (restOfProducts.find((p) => p.product_id === Number(lastPurchasedItem.product_id)) || lastPurchasedItem)) ||
      shirts[0];
    if (targetProd) {
      const tType = getClientGarmentType(targetProd);
      const tForm = getClientFormality(targetProd);
      const paired = restOfProducts
        .filter((p) => {
          if (p.product_id === targetProd.product_id) return false;
          const g = getClientGarmentType(p);
          if (/(shoe|sneaker)/i.test(lower)) {
            return g === 'shoes' && (tType === 'top' ? isShoeCompatibleWithTop(p, targetProd) : getShoeType(p) === (tForm === 'formal' ? 'formal' : 'sneaker'));
          }
          if (/(watch)/i.test(lower)) return g === 'watch';
          const needed = tType === 'top' ? 'bottom' : 'top';
          return g === needed && getClientFormality(p) === tForm;
        })
        .slice(0, 2);
      return {
        reply:
          paired.length > 0
            ? `Here are the best matching pieces for **${targetProd.product_name || targetProd.name}**:`
            : `Ask me for a specific item to pair with your selection!`,
        products: paired,
        suggestedPrompts: ['Casual wear combo', 'Office wear combo', 'WISHLIST COMBO'],
      };
    }
  }

  if (isOffice) {
    const formalShirts = shirts.filter((p) => getClientFormality(p) === 'formal');
    const formalPants = pants.filter((p) => getClientFormality(p) === 'formal');
    const s = formalShirts[0] || shirts[0];
    const p = formalPants[0] || pants[0];
    const sh = shoes.find((x) => isShoeCompatibleWithTop(x, s)) || shoes.find((x) => getShoeType(x) === 'formal') || shoes[0];
    const w = watches.find((x) => getClientFormality(x) === 'formal') || watches[0];
    return {
      reply: `Here is your complete 4-piece office wear combination from store inventory using color theory: Shirt, Pant, Shoes, and Watch.`,
      products: [s, p, sh, w].filter(Boolean),
      suggestedPrompts: ['Casual wear combo', 'WISHLIST COMBO', 'White formal shirt'],
    };
  }

  if (isParty) {
    const s = shirts.find((p) => String(p.color || '').toLowerCase().includes('maroon') || String(p.color || '').toLowerCase().includes('black')) || shirts[0];
    const p = pants.find((x) => String(x.color || '').toLowerCase().includes('white') || String(x.color || '').toLowerCase().includes('black')) || pants[0];
    const sh = shoes.find((x) => isShoeCompatibleWithTop(x, s)) || shoes[0];
    const w = watches[0];
    return {
      reply: `Here is your complete 4-piece partywear combination from store inventory using color theory: Shirt, Pant, Shoes, and Watch.`,
      products: [s, p, sh, w].filter(Boolean),
      suggestedPrompts: ['Casual wear combo', 'Office wear combo', 'WISHLIST COMBO'],
    };
  }

  // Casual combo or default
  const casualShirts = shirts.filter((p) => getClientFormality(p) === 'casual');
  const casualPants = pants.filter((p) => getClientFormality(p) === 'casual');
  const s = casualShirts.find((x) => x.product_id === 20 || x.product_id === 9) || casualShirts[0] || shirts[0];
  const p = casualPants.find((x) => x.product_id === 7) || casualPants[0] || pants[0];
  const sh = shoes.find((x) => isShoeCompatibleWithTop(x, s)) || shoes.find((x) => getShoeType(x) === 'sneaker') || shoes[0];
  const w = watches.find((x) => x.product_id === 6) || watches[0];
  return {
    reply: `Here is your complete 4-piece casual combination from store inventory using color theory: Shirt, Pant, Shoes, and Watch.`,
    products: [s, p, sh, w].filter(Boolean),
    suggestedPrompts: ['Need a fresh combo', 'Office wear combo', 'WISHLIST COMBO'],
  };
}

export default function AIStylistPage({ onBack }) {
  const {
    addToCart,
    setCartOpen,
    setQuickViewProduct,
    cart,
    wishlist,
    customerProfile,
    orders,
    lastPlacedOrder,
    products,
  } = useStore();
  const { showToast } = useToast();

  // Identify the buyer's most recent purchased item (strictly scoped to current logged-in user's orders)
  const lastPurchasedItem = useMemo(() => {
    if (!customerProfile || !orders || orders.length === 0) return null;
    const sortedOrders = [...orders].sort((a, b) => {
      const timeB = new Date(b.created_at || b.date || 0).getTime();
      const timeA = new Date(a.created_at || a.date || 0).getTime();
      return timeB - timeA;
    });
    for (const ord of sortedOrders) {
      if (ord.items && ord.items.length > 0) {
        return ord.items[0];
      }
    }
    return null;
  }, [customerProfile, orders]);

  // Full product details for the last purchased item (for side comparison)
  const fullLastProduct = useMemo(() => {
    if (!lastPurchasedItem) return null;
    const pName = (lastPurchasedItem.name || lastPurchasedItem.product_name || '').toLowerCase().trim();
    const pId = Number(lastPurchasedItem.product_id);

    // 1. Try finding by product_id
    let found = products?.find((p) => p.product_id === pId);

    // 2. Try exact name match
    if (!found && pName) {
      found = products?.find((p) => (p.product_name || '').toLowerCase().trim() === pName);
    }

    // 3. Try token matching (e.g. "BAGGY BLUE JEAN" matches "BLUE BAGGY FIT JEAN")
    if (!found && pName) {
      const tokens = pName.split(/\s+/).filter((t) => t.length > 2);
      if (tokens.length > 0) {
        found = products?.find((p) => {
          const lowerP = (p.product_name || '').toLowerCase();
          return tokens.filter((t) => lowerP.includes(t)).length >= 2;
        });
      }
    }

    if (found) {
      return {
        ...found,
        product_name: lastPurchasedItem.name || found.product_name,
        image: lastPurchasedItem.image || found.media?.primary_image || found.image,
      };
    }

    // 4. Infer metadata accurately from product name if not found in active catalog
    let inferredColor = 'Blue';
    if (pName.includes('white') || pName.includes('off-white')) inferredColor = 'White';
    else if (pName.includes('black')) inferredColor = 'Black';
    else if (pName.includes('navy')) inferredColor = 'Navy Blue';
    else if (pName.includes('blue') || pName.includes('denim')) inferredColor = 'Blue';
    else if (pName.includes('maroon') || pName.includes('burgundy')) inferredColor = 'Maroon';
    else if (pName.includes('pink')) inferredColor = 'Pink';
    else if (pName.includes('grey') || pName.includes('gray')) inferredColor = 'Grey';
    else if (pName.includes('olive') || pName.includes('green')) inferredColor = 'Olive Green';
    else if (pName.includes('beige') || pName.includes('khaki')) inferredColor = 'Beige';

    let inferredCategory = 'Pants';
    let inferredSubCategory = 'Jeans';
    if (pName.includes('jean') || pName.includes('pant') || pName.includes('trouser') || pName.includes('chino')) {
      inferredCategory = 'Pants';
      inferredSubCategory = pName.includes('jean') ? 'Jeans' : 'Cotton Pant';
    } else if (pName.includes('shirt') || pName.includes('t-shirt') || pName.includes('tee')) {
      inferredCategory = pName.includes('t-shirt') || pName.includes('tee') ? 'T-Shirts' : 'Shirt';
      inferredSubCategory = pName.includes('formal') ? 'Formal Shirt' : pName.includes('oversized') ? 'Oversized' : 'Casual Shirt';
    } else if (pName.includes('watch')) {
      inferredCategory = 'Accessories';
      inferredSubCategory = 'Watches';
    }

    return {
      product_id: lastPurchasedItem.product_id || 0,
      product_name: lastPurchasedItem.name || lastPurchasedItem.product_name || 'Last Order',
      price: lastPurchasedItem.price || 500,
      image: lastPurchasedItem.image,
      color: inferredColor,
      category: inferredCategory,
      sub_category: inferredSubCategory,
    };
  }, [lastPurchasedItem, products]);

  const [quickPrompts, setQuickPrompts] = useState(DEFAULT_QUICK_PROMPTS);

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: "Hello! I am your AI Stylist. Ask me for combos, matching outfits, shirts, pants, or watches!",
      products: [],
      timestamp: new Date(),
    },
  ]);

  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState('Searching store inventory...');
  const chatScrollRef = useRef(null);

  // Initialize personalized welcome state on mount if customer is an existing buyer or has wishlist
  useEffect(() => {
    let isMounted = true;
    async function initWelcome() {
      try {
        let res = await aiService.chatWithStylist(
          '',
          [],
          cart,
          customerProfile,
          lastPurchasedItem,
          true,
          wishlist
        );
        if (!res || !res.reply) {
          res = generateDatabaseColorTheoryFallback('', {
            products,
            wishlist,
            lastPurchasedItem,
            isWishlistQuery: false,
          });
        }
        if (isMounted && res && res.reply) {
          setMessages([
            {
              id: 'welcome',
              role: 'assistant',
              text: res.reply,
              products: Array.isArray(res.products) ? res.products.slice(0, 5) : [],
              wishlistPairs: Array.isArray(res.wishlistPairs) ? res.wishlistPairs : [],
              hasAnchoredLastOrder: Boolean(res.hasAnchoredLastOrder),
              timestamp: new Date(),
            },
          ]);
          if (Array.isArray(res.suggestedPrompts) && res.suggestedPrompts.length > 0) {
            setQuickPrompts(filterAvailableQuickPrompts(res.suggestedPrompts, products));
          }
        }
      } catch (err) {
        console.warn('[AIStylistPage] Welcome init error, using database color theory fallback:', err);
        const fallbackRes = generateDatabaseColorTheoryFallback('', {
          products,
          wishlist,
          lastPurchasedItem,
          isWishlistQuery: false,
        });
        if (isMounted && fallbackRes) {
          setMessages([
            {
              id: 'welcome',
              role: 'assistant',
              text: fallbackRes.reply,
              products: fallbackRes.products || [],
              wishlistPairs: [],
              hasAnchoredLastOrder: false,
              timestamp: new Date(),
            },
          ]);
          if (Array.isArray(fallbackRes.suggestedPrompts) && fallbackRes.suggestedPrompts.length > 0) {
            setQuickPrompts(fallbackRes.suggestedPrompts);
          }
        }
      }
    }

    initWelcome();
    return () => {
      isMounted = false;
    };
  }, [lastPurchasedItem, wishlist]);

  // Internal scrolling ONLY — never scrolls outer browser window or footer
  const scrollToBottom = () => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({
        top: chatScrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSendMessage = async (textToSend, options = {}) => {
    const isFreshCombo = Boolean(options.isFreshCombo);
    const query = (textToSend || inputValue).trim();
    if (!query || loading) return;

    setInputValue('');

    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    const isWishlistQuery =
      options.isWishlistCombo ||
      /(wishlist\s*combo|wishlist|wish\s*list\s*combo|pair(s)?\s*for\s*(my\s*)?wishlist)/i.test(query);

    if (isWishlistQuery && (!wishlist || wishlist.length === 0)) {
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: 'Wishlist is Empty - Add products for Matching done',
          products: [],
          wishlistPairs: [],
          timestamp: new Date(),
        },
      ]);
      setLoading(false);
      return;
    }

    const isMoreStyleQuery = /(more\s*in\s*this\s*style|similar\s*style|similar\s*types?|more\s*like\s*(this|these|my\s*wishlist)|clothes\s*of\s*similar\s*types?|more\s*styles?)/i.test(query);

    let statusTimer = null;
    if (isWishlistQuery) {
      setLoadingStatus('Analysing your Wishlist...');
      const statuses = [
        'Analysing your Wishlist...',
        'Evaluating color tones & garment types...',
        'Matching each item with complementary store pieces...',
        'Curating pairs based on color guide...',
      ];
      let step = 0;
      statusTimer = setInterval(() => {
        step = (step + 1) % statuses.length;
        setLoadingStatus(statuses[step]);
      }, 700);
    } else if (isMoreStyleQuery) {
      setLoadingStatus('Analysing your wishlist style...');
      const statuses = [
        'Analysing your wishlist style...',
        'Evaluating your preferred aesthetic & colors...',
        'Finding similar clothes from store catalog...',
      ];
      let step = 0;
      statusTimer = setInterval(() => {
        step = (step + 1) % statuses.length;
        setLoadingStatus(statuses[step]);
      }, 700);
    } else {
      setLoadingStatus('Searching store inventory...');
    }

    try {
      const history = messages.map((m) => ({
        role: m.role,
        text: m.text,
        products: Array.isArray(m.products) ? m.products : [],
      }));

      const res = await aiService.chatWithStylist(
        query,
        history,
        cart,
        customerProfile,
        lastPurchasedItem,
        false,
        wishlist,
        isFreshCombo
      );

      let finalRes = res;
      if (
        !finalRes ||
        finalRes.success === false ||
        (!finalRes.reply && (!finalRes.products || finalRes.products.length === 0))
      ) {
        // If server is busy or returned empty/error, give suggestions based on database products and color theory
        finalRes = generateDatabaseColorTheoryFallback(query, {
          products,
          wishlist,
          lastPurchasedItem,
          isWishlistQuery,
        });
      }

      // Take at most 5 products for wishlist combos, 4 for occasion combos, 2 for regular recommendations
      const returnedProducts = Array.isArray(finalRes.products) ? finalRes.products.slice(0, 5) : [];
      const returnedWishlistPairs = Array.isArray(finalRes.wishlistPairs) ? finalRes.wishlistPairs : [];

      // Prefer backend formatted response which contains buyer personalization and styling suggestions
      let responseText = finalRes.reply;
      if (!responseText) {
        if (returnedWishlistPairs.length > 0) {
          responseText = `Here are the matching pairs for your last ${returnedWishlistPairs.length} wishlist items based on our color guide:`;
        } else if (returnedProducts.length === 4) {
          responseText = `Here is your complete 4-piece combination: Shirt, Pant, Shoes, and Watch!`;
        } else if (returnedProducts.length === 2) {
          responseText = `Here are 2 matching options from our store for "${query}":\n• **${returnedProducts[0].product_name}** — ₹${returnedProducts[0].price} (${returnedProducts[0].color})\n• **${returnedProducts[1].product_name}** — ₹${returnedProducts[1].price} (${returnedProducts[1].color})`;
        } else if (returnedProducts.length === 1) {
          responseText = `I found 1 matching option from our store for "${query}":\n• **${returnedProducts[0].product_name}** — ₹${returnedProducts[0].price} (${returnedProducts[0].color})`;
        } else {
          responseText = `No products available matching your search. Please try a different query like shirts, jeans, cotton pants, or watches!`;
        }
      }

      if (Array.isArray(finalRes.suggestedPrompts) && finalRes.suggestedPrompts.length > 0) {
        const basePrompts = returnedWishlistPairs.length > 0
          ? finalRes.suggestedPrompts.filter((p) => !/fresh\s*combo/i.test(p))
          : finalRes.suggestedPrompts;
        setQuickPrompts(filterAvailableQuickPrompts(basePrompts, products));
      }

      const assistantMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: responseText,
        products: returnedProducts,
        wishlistPairs: returnedWishlistPairs,
        hasAnchoredLastOrder: Boolean(finalRes.hasAnchoredLastOrder),
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      console.warn('AI chat error (server busy > 1.5m or network delay), falling back to database products & color theory:', err);
      const fallbackRes = generateDatabaseColorTheoryFallback(query, {
        products,
        wishlist,
        lastPurchasedItem,
        isWishlistQuery,
      });

      const assistantMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: fallbackRes.reply,
        products: fallbackRes.products || [],
        wishlistPairs: fallbackRes.wishlistPairs || [],
        hasAnchoredLastOrder: false,
        timestamp: new Date(),
      };

      if (Array.isArray(fallbackRes.suggestedPrompts) && fallbackRes.suggestedPrompts.length > 0) {
        setQuickPrompts(fallbackRes.suggestedPrompts);
      }

      setMessages((prev) => [...prev, assistantMessage]);
    } finally {
      if (statusTimer) clearInterval(statusTimer);
      setLoading(false);
      setLoadingStatus('Searching store inventory...');
    }
  };

  const handleRequestFreshCombo = () => {
    handleSendMessage('Need a fresh combo', { isFreshCombo: true });
  };

  const handleAddToCart = (product, e) => {
    e?.stopPropagation();
    const size = product.sizes && product.sizes[0] ? product.sizes[0] : 'L';
    const color = product.color || 'Standard';
    addToCart(product, 1, size, color);
    setCartOpen(true);
    showToast(`Added ${product.product_name} to your bag!`, 'success');
  };

  const handleOpenProduct = (product, e) => {
    e?.stopPropagation();
    if (!product) return;
    const full = products?.find(
      (p) =>
        p.product_id === Number(product.product_id) ||
        p.product_name?.toLowerCase() === product.product_name?.toLowerCase()
    );
    const resolvedProduct = full ? { ...product, ...full } : product;
    if (setQuickViewProduct) {
      setQuickViewProduct(resolvedProduct); // Open as a pop-up modal to stay on chat page
    }
  };

  return (
    <div
      style={{
        flex: 1,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#FFFFFF', // Clean pure white interface
        overflow: 'hidden',
      }}
    >
      {/* Responsive Styles */}
      <style>{`
        .ai-stylist-header-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        }
        .ai-quick-prompts-wrap {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
          align-items: center;
        }
        .ai-user-bubble {
          max-width: min(82%, 520px);
        }
        .ai-assistant-wrap {
          max-width: 88%;
        }
        .ai-products-grid {
          display: grid;
          gap: 10px;
          width: 100%;
        }
        .ai-products-grid.multi {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .ai-products-grid.single {
          grid-template-columns: 1fr;
          max-width: 280px;
        }
        @media (max-width: 860px) {
          .ai-stylist-main-row {
            flex-direction: column !important;
          }
          .ai-stylist-side-card {
            width: 100% !important;
            position: static !important;
            margin-bottom: 12px !important;
          }
          .ai-quick-prompts-wrap {
            width: 100%;
            flex-wrap: nowrap;
            overflow-x: auto;
            scrollbar-width: none;
            -webkit-overflow-scrolling: touch;
            padding-bottom: 2px;
          }
          .ai-quick-prompts-wrap::-webkit-scrollbar {
            display: none;
          }
          .ai-quick-prompts-wrap button {
            flex-shrink: 0;
          }
        }
        @media (max-width: 600px) {
          .ai-assistant-wrap {
            max-width: 96%;
          }
          .ai-user-bubble {
            max-width: 90%;
          }
          .ai-stylist-chat-input {
            font-size: 16px !important;
          }
        }
        @media (max-width: 580px) {
          .ai-wishlist-pair-grid {
            grid-template-columns: 1fr !important;
          }
          .ai-wishlist-connector {
            transform: rotate(90deg) !important;
            margin: 4px 0 !important;
          }
        }
        @media (max-width: 480px) {
          .ai-products-grid.multi {
            grid-template-columns: 1fr;
          }
          .ai-products-grid.single {
            max-width: 100%;
          }
        }
      `}</style>

      {/* 1. Header Bar with Cute AI Robot */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderBottom: '1px solid #E5E7EB',
          padding: '8px 12px',
          flexShrink: 0,
        }}
      >
        <div
          className="ai-stylist-header-inner"
          style={{
            maxWidth: fullLastProduct ? '1040px' : '720px',
            margin: '0 auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={onBack}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 10px',
                borderRadius: '6px',
                border: '1px solid #D1D5DB',
                background: '#FFFFFF',
                cursor: 'pointer',
                fontWeight: 600,
                color: '#374151',
                fontSize: '0.8rem',
              }}
            >
              <ArrowLeft size={14} /> Back
            </button>

            {/* Cute AI Robot Mascot in Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CuteAIRobot size={36} variant="stylist" />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#111827', margin: 0 }}>
                    AI Stylist Studio
                  </h2>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.7rem',
                      color: '#16A34A',
                      fontWeight: 600,
                    }}
                  >
                    <span
                      style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        backgroundColor: '#16A34A',
                        display: 'inline-block',
                      }}
                    />
                    Online
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.72rem', color: '#6B7280' }}>
                  Live catalog grounded search
                </p>
              </div>
            </div>
          </div>

          {/* Quick Prompts & Wishlist Combo */}
          <div className="ai-quick-prompts-wrap">
            <button
              onClick={() => {
                if (!wishlist || wishlist.length === 0) {
                  showToast('Wishlist is Empty - Add products for Matching done', 'info');
                }
                handleSendMessage('WISHLIST COMBO');
              }}
              disabled={loading}
              title="Suggest matching pairs for your last 5 wishlist products"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 10px',
                borderRadius: '12px',
                border: '1.5px solid #EC4899',
                backgroundColor: '#FDF2F8',
                color: '#BE185D',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                boxShadow: '0 1px 3px rgba(236, 72, 153, 0.15)',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#FCE7F3')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#FDF2F8')}
            >
              <Heart size={12} fill="#BE185D" color="#BE185D" />
              WISHLIST COMBO
            </button>
            {quickPrompts
              .filter((prompt) => {
                const lastMsg = messages[messages.length - 1];
                if (lastMsg && lastMsg.wishlistPairs && lastMsg.wishlistPairs.length > 0) {
                  if (/fresh\s*combo/i.test(prompt)) return false;
                }
                return true;
              })
              .map((prompt) => (
              <button
                key={prompt}
                onClick={() => handleSendMessage(prompt)}
                disabled={loading}
                style={{
                  padding: '3px 9px',
                  borderRadius: '12px',
                  border: '1px solid #E5E7EB',
                  background: '#F9FAFB',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: '#4B5563',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F3F4F6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#F9FAFB')}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Messages Viewport (Clean white background) */}
      <div
        ref={chatScrollRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px',
          backgroundColor: '#FFFFFF',
        }}
      >
        <div
          className="ai-stylist-main-row"
          style={{
            maxWidth: fullLastProduct ? '1040px' : '720px',
            margin: '0 auto',
            display: 'flex',
            gap: '20px',
            alignItems: 'flex-start',
            width: '100%',
          }}
        >
          {/* Left Column: Chat Conversation Stream */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
          {messages.map((msg) => (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
                width: '100%',
              }}
            >
              {/* User Chatbox: ONLY THIS HAS BLUE BACKGROUND */}
              {msg.role === 'user' ? (
                <div
                  className="ai-user-bubble"
                  style={{
                    padding: '8px 14px',
                    borderRadius: '16px 16px 3px 16px',
                    backgroundColor: '#2563EB', // Blue ONLY for user message bubble
                    color: '#FFFFFF', // Crisp white text
                    fontSize: '0.86rem',
                    lineHeight: 1.45,
                    fontWeight: 500,
                    boxShadow: '0 2px 6px rgba(37,99,235,0.25)',
                  }}
                >
                  {msg.text}
                </div>
              ) : (
                /* Assistant Chatbox: Neutral Soft Gray with Cute Robot Avatar */
                <div
                  className="ai-assistant-wrap"
                  style={{
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: '16px 16px 16px 3px',
                      backgroundColor: '#F3F4F6', // Neutral light gray
                      border: '1px solid #E5E7EB',
                      color: '#1F2937',
                      fontSize: '0.86rem',
                      lineHeight: 1.5,
                      boxShadow: '0 1px 4px rgba(0,0,0,0.03)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        marginBottom: '6px',
                        color: '#2563EB',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                      }}
                    >
                      <CuteAIRobot size={20} variant="talking" /> AI Stylist
                    </div>
                    {renderFormattedMessage(msg.text)}
                  </div>

                  {/* WISHLIST PAIRS SHOWCASE (Shown when wishlist pairs are generated) */}
                  {msg.wishlistPairs && msg.wishlistPairs.length > 0 ? (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        width: '100%',
                        marginTop: '4px',
                      }}
                    >
                      {msg.wishlistPairs.map((pair, pIdx) => {
                        const wishItem = pair.wishlistItem;
                        const matchItem = pair.pairedProduct;
                        if (!wishItem || !matchItem) return null;

                        return (
                          <div
                            key={`wish-pair-${pIdx}-${matchItem.product_id}`}
                            style={{
                              backgroundColor: '#FFFFFF',
                              borderRadius: '12px',
                              border: '1.5px solid #E2E8F0',
                              boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                              overflow: 'hidden',
                            }}
                          >
                            {/* Pair Header Banner */}
                            <div
                              style={{
                                backgroundColor: '#F8FAFC',
                                padding: '6px 12px',
                                borderBottom: '1px solid #E2E8F0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '6px',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span
                                  style={{
                                    backgroundColor: '#BE185D',
                                    color: '#FFFFFF',
                                    borderRadius: '10px',
                                    padding: '2px 8px',
                                    fontSize: '0.66rem',
                                    fontWeight: 800,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                  }}
                                >
                                  <Heart size={9} fill="#FFF" /> PAIR #{pIdx + 1}
                                </span>
                                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#334155' }}>
                                  {pair.pairingReason ? `Color Match: ${pair.pairingReason}` : 'Complementary Match'}
                                </span>
                              </div>
                              <span
                                style={{
                                  fontSize: '0.66rem',
                                  fontWeight: 700,
                                  color: '#2563EB',
                                  backgroundColor: '#EFF6FF',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                }}
                              >
                                {wishItem.category || 'Top'} ➔ {matchItem.category || 'Bottom'}
                              </span>
                            </div>

                            {/* Two Connected Product Cards */}
                            <div
                              className="ai-wishlist-pair-grid"
                              style={{
                                padding: '10px',
                                display: 'grid',
                                gridTemplateColumns: '1fr auto 1fr',
                                gap: '10px',
                                alignItems: 'center',
                              }}
                            >
                              {/* Left Card: Customer's Wishlist Product */}
                              <div
                                onClick={(e) => handleOpenProduct(wishItem, e)}
                                style={{
                                  backgroundColor: '#FDF2F8',
                                  border: '1px solid #FBCFE8',
                                  borderRadius: '10px',
                                  padding: '8px',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '6px',
                                  transition: 'all 0.15s ease',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#DB2777')}
                                onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#FBCFE8')}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: '0.64rem',
                                      fontWeight: 800,
                                      color: '#BE185D',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '3px',
                                    }}
                                  >
                                    <Heart size={9} fill="#BE185D" /> Your Wishlist
                                  </span>
                                  <span style={{ fontSize: '0.65rem', color: '#6B7280', fontWeight: 600 }}>
                                    {wishItem.color || 'Standard'}
                                  </span>
                                </div>

                                <div
                                  style={{
                                    height: '110px',
                                    borderRadius: '6px',
                                    overflow: 'hidden',
                                    backgroundColor: '#FFFFFF',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '4px',
                                  }}
                                >
                                  <img
                                    src={wishItem.image || (wishItem.media && wishItem.media.primary_image)}
                                    alt={wishItem.product_name}
                                    style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', objectFit: 'contain' }}
                                    onError={(e) => {
                                      e.currentTarget.src =
                                        'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=400&auto=format&fit=crop&q=80';
                                    }}
                                  />
                                </div>

                                <div>
                                  <h4
                                    style={{
                                      fontSize: '0.78rem',
                                      fontWeight: 700,
                                      color: '#111827',
                                      margin: '0 0 2px 0',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                    }}
                                    title={wishItem.product_name}
                                  >
                                    {wishItem.product_name}
                                  </h4>
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      marginTop: '4px',
                                    }}
                                  >
                                    <span style={{ fontSize: '0.86rem', fontWeight: 800, color: '#BE185D' }}>
                                      ₹{wishItem.price}
                                    </span>
                                    <span
                                      style={{
                                        fontSize: '0.68rem',
                                        color: '#64748B',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '2px',
                                      }}
                                    >
                                      <Eye size={11} /> View
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Center Connector Indicator */}
                              <div
                                className="ai-wishlist-connector"
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '2px',
                                }}
                              >
                                <div
                                  style={{
                                    width: '26px',
                                    height: '26px',
                                    borderRadius: '50%',
                                    backgroundColor: '#EFF6FF',
                                    border: '1.5px solid #2563EB',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#2563EB',
                                    fontWeight: 800,
                                    fontSize: '0.75rem',
                                  }}
                                >
                                  ➔
                                </div>
                                <span
                                  style={{
                                    fontSize: '0.6rem',
                                    fontWeight: 800,
                                    color: '#2563EB',
                                    textTransform: 'uppercase',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  Pairs
                                </span>
                              </div>

                              {/* Right Card: Matched Recommended Product */}
                              <div
                                onClick={(e) => handleOpenProduct(matchItem, e)}
                                style={{
                                  backgroundColor: '#EFF6FF',
                                  border: '1px solid #BFDBFE',
                                  borderRadius: '10px',
                                  padding: '8px',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '6px',
                                  transition: 'all 0.15s ease',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#2563EB')}
                                onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#BFDBFE')}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: '0.64rem',
                                      fontWeight: 800,
                                      color: '#1D4ED8',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '3px',
                                    }}
                                  >
                                    ✨ Matched Pair
                                  </span>
                                  <span style={{ fontSize: '0.65rem', color: '#6B7280', fontWeight: 600 }}>
                                    {matchItem.color || 'Standard'}
                                  </span>
                                </div>

                                <div
                                  style={{
                                    height: '110px',
                                    borderRadius: '6px',
                                    overflow: 'hidden',
                                    backgroundColor: '#FFFFFF',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '4px',
                                  }}
                                >
                                  <img
                                    src={matchItem.image || (matchItem.media && matchItem.media.primary_image)}
                                    alt={matchItem.product_name}
                                    style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', objectFit: 'contain' }}
                                    onError={(e) => {
                                      e.currentTarget.src =
                                        'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=400&auto=format&fit=crop&q=80';
                                    }}
                                  />
                                </div>

                                <div>
                                  <h4
                                    style={{
                                      fontSize: '0.78rem',
                                      fontWeight: 700,
                                      color: '#111827',
                                      margin: '0 0 2px 0',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                    }}
                                    title={matchItem.product_name}
                                  >
                                    {matchItem.product_name}
                                  </h4>
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      marginTop: '4px',
                                    }}
                                  >
                                    <span style={{ fontSize: '0.86rem', fontWeight: 800, color: '#2563EB' }}>
                                      ₹{matchItem.price}
                                    </span>
                                    <button
                                      onClick={(e) => handleAddToCart(matchItem, e)}
                                      title="Add to Bag"
                                      style={{
                                        padding: '3px 8px',
                                        borderRadius: '4px',
                                        border: 'none',
                                        backgroundColor: '#2563EB',
                                        color: '#FFFFFF',
                                        cursor: 'pointer',
                                        fontWeight: 700,
                                        fontSize: '0.68rem',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '2px',
                                      }}
                                    >
                                      <ShoppingBag size={10} /> Add
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {/* "More in this Style!" Button */}
                      <div style={{ marginTop: '8px', display: 'flex' }}>
                        <button
                          onClick={() => handleSendMessage('More in this Style!')}
                          disabled={loading}
                          className="ai-more-style-btn"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '7px 16px',
                            borderRadius: '20px',
                            border: '1.5px solid #DB2777',
                            backgroundColor: '#FDF2F8',
                            color: '#BE185D',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            boxShadow: '0 1px 3px rgba(219, 39, 119, 0.15)',
                            transition: 'all 0.18s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#FCE7F3';
                            e.currentTarget.style.borderColor = '#BE185D';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = '#FDF2F8';
                            e.currentTarget.style.borderColor = '#DB2777';
                          }}
                        >
                          <Sparkles size={14} color="#BE185D" />
                          <span>More in this Style!</span>
                        </button>
                      </div>
                    </div>
                  ) : msg.products && msg.products.length > 0 ? (
                    <div
                      className={`ai-products-grid ${msg.products.length === 1 ? 'single' : 'multi'}`}
                    >
                      {msg.products.slice(0, 5).map((p) => (
                        <div
                          key={p.product_id}
                          onClick={(e) => handleOpenProduct(p, e)}
                          style={{
                            backgroundColor: '#FFFFFF',
                            borderRadius: '10px',
                            border: '1px solid #E5E7EB',
                            overflow: 'hidden',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            transition: 'all 0.15s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = '#2563EB';
                            e.currentTarget.style.transform = 'translateY(-2px)';
                            e.currentTarget.style.boxShadow = '0 6px 14px rgba(0,0,0,0.08)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = '#E5E7EB';
                            e.currentTarget.style.transform = 'translateY(0)';
                            e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.04)';
                          }}
                        >
                          {p.alreadyOwnedTag && (
                            <div
                              style={{
                                backgroundColor: '#FEF3C7',
                                color: '#92400E',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                padding: '4px 8px',
                                textAlign: 'center',
                                borderBottom: '1px solid #FDE68A',
                              }}
                            >
                              {p.alreadyOwnedTag}
                            </div>
                          )}
                          {/* Image */}
                          <div
                            style={{
                              height: '150px',
                              width: '100%',
                              backgroundColor: '#FFFFFF',
                              position: 'relative',
                              overflow: 'hidden',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '6px',
                            }}
                          >
                            <img
                              src={p.image || (p.media && p.media.primary_image)}
                              alt={p.product_name}
                              style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', objectFit: 'contain' }}
                              onError={(e) => {
                                e.currentTarget.src =
                                  'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=400&auto=format&fit=crop&q=80';
                              }}
                            />
                            <span
                              style={{
                                position: 'absolute',
                                top: '6px',
                                left: '6px',
                                backgroundColor: 'rgba(15, 23, 42, 0.85)',
                                color: '#FFFFFF',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '0.65rem',
                                fontWeight: 700,
                              }}
                            >
                              {p.sub_category || p.category}
                            </span>
                          </div>

                          {/* Info */}
                          <div
                            style={{
                              padding: '8px 10px',
                              display: 'flex',
                              flexDirection: 'column',
                              flex: 1,
                              justifyContent: 'space-between',
                            }}
                          >
                            <div>
                              <h4
                                style={{
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  color: '#111827',
                                  margin: '0 0 3px 0',
                                  lineHeight: 1.25,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                                title={p.product_name}
                              >
                                {p.product_name}
                              </h4>
                              <div
                                style={{
                                  fontSize: '0.7rem',
                                  color: '#6B7280',
                                  marginBottom: '6px',
                                }}
                              >
                                {p.color} {p.attributes?.fabric ? `• ${p.attributes.fabric}` : ''}
                              </div>
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingTop: '6px',
                                borderTop: '1px solid #F3F4F6',
                              }}
                            >
                              <div
                                style={{
                                  fontSize: '0.92rem',
                                  fontWeight: 800,
                                  color: '#2563EB',
                                }}
                              >
                                ₹{p.price}
                              </div>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <button
                                  onClick={(e) => handleOpenProduct(p, e)}
                                  title="Quick View"
                                  style={{
                                    padding: '4px 6px',
                                    borderRadius: '4px',
                                    border: '1px solid #D1D5DB',
                                    background: '#FFFFFF',
                                    cursor: 'pointer',
                                    color: '#4B5563',
                                    display: 'flex',
                                    alignItems: 'center',
                                  }}
                                >
                                  <Eye size={12} />
                                </button>
                                <button
                                  onClick={(e) => handleAddToCart(p, e)}
                                  title="Add to Bag"
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: '4px',
                                    border: 'none',
                                    background: '#2563EB',
                                    color: '#FFFFFF',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                    fontSize: '0.7rem',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                  }}
                                >
                                  <ShoppingBag size={11} /> Add
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {/* If combo anchored the customer's previous purchase, show "Need a fresh combo?" button */}
                  {msg.hasAnchoredLastOrder && (!msg.wishlistPairs || msg.wishlistPairs.length === 0) && (
                    <div style={{ marginTop: '10px', display: 'flex' }}>
                      <button
                        onClick={handleRequestFreshCombo}
                        className="ai-fresh-combo-btn"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 14px',
                          borderRadius: '20px',
                          border: '1.5px solid #2563EB',
                          backgroundColor: '#EFF6FF',
                          color: '#1D4ED8',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          boxShadow: '0 1px 3px rgba(37, 99, 235, 0.1)',
                          transition: 'all 0.15s ease-in-out',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = '#DBEAFE';
                          e.currentTarget.style.borderColor = '#1D4ED8';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = '#EFF6FF';
                          e.currentTarget.style.borderColor = '#2563EB';
                        }}
                      >
                        <span>Need a fresh combo?</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Typing Indicator with Live Status Updates & Running Robot Backdrop */}
          {loading && (
            <div
              style={{
                position: 'relative',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '12px 18px',
                minWidth: 0,
                maxWidth: '100%',
                background: '#F8FAFC',
                borderRadius: '16px',
                width: 'fit-content',
                border: '1.5px solid #E2E8F0',
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
              }}
            >
              <div className="ai-loading-runner-track" aria-hidden="true">
                <div className="ai-loading-runner-bot">
                  <CuteAIRobot size={42} variant="running" />
                </div>
              </div>
              <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '0.82rem', color: '#1E293B', fontWeight: 700 }}>
                  {loadingStatus}
                </span>
                <span style={{ fontSize: '0.68rem', color: '#64748B' }}>
                  AI Stylist Studio • Reasoning Live
                </span>
              </div>
            </div>
          )}
          </div>

          {/* Right Column: Lastly Ordered Product Comparison Card (Sticky on the side) */}
          {fullLastProduct && (
            <div
              className="ai-stylist-side-card"
              style={{
                width: '260px',
                flexShrink: 0,
                position: 'sticky',
                top: '0px',
                backgroundColor: '#FFFFFF',
                borderRadius: '12px',
                border: '1.5px solid #E5E7EB',
                overflow: 'hidden',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {/* Header */}
              <div
                style={{
                  backgroundColor: '#F8FAFC',
                  padding: '10px 12px',
                  borderBottom: '1px solid #E2E8F0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShoppingBag size={14} color="#2563EB" />
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      color: '#0F172A',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                    }}
                  >
                    Your Last Order
                  </span>
                </div>
                <span
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    color: '#16A34A',
                    backgroundColor: '#DCFCE7',
                    padding: '2px 6px',
                    borderRadius: '4px',
                  }}
                >
                  Purchased
                </span>
              </div>

              {/* Product Image */}
              <div
                onClick={(e) => handleOpenProduct(fullLastProduct, e)}
                style={{
                  height: '175px',
                  backgroundColor: '#FFFFFF',
                  position: 'relative',
                  cursor: 'pointer',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '8px',
                }}
                title="Click to view details in pop-up"
              >
                <img
                  src={fullLastProduct.image || (fullLastProduct.media && fullLastProduct.media.primary_image)}
                  alt={fullLastProduct.product_name}
                  style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', objectFit: 'contain' }}
                  onError={(e) => {
                    e.currentTarget.src =
                      'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=400&auto=format&fit=crop&q=80';
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: '6px',
                    right: '6px',
                    backgroundColor: 'rgba(15, 23, 42, 0.8)',
                    color: '#FFFFFF',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontSize: '0.65rem',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px',
                  }}
                >
                  <Eye size={10} /> Quick View
                </div>
              </div>

              {/* Product Info */}
              <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div>
                  <h4
                    style={{
                      margin: '0 0 4px 0',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      color: '#111827',
                      lineHeight: 1.3,
                    }}
                  >
                    {fullLastProduct.product_name}
                  </h4>
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        backgroundColor: '#EFF6FF',
                        color: '#1D4ED8',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: '4px',
                      }}
                    >
                      {fullLastProduct.color || 'Standard'}
                    </span>
                    <span
                      style={{
                        backgroundColor: '#F3F4F6',
                        color: '#4B5563',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        padding: '2px 6px',
                        borderRadius: '4px',
                      }}
                    >
                      {fullLastProduct.sub_category || fullLastProduct.category}
                    </span>
                  </div>
                </div>

                <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#2563EB' }}>
                  ₹{fullLastProduct.price}
                </div>

                {/* Comparison Callout */}
                <div
                  style={{
                    backgroundColor: '#F0FDF4',
                    border: '1px solid #BBF7D0',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    fontSize: '0.72rem',
                    color: '#166534',
                    lineHeight: 1.4,
                  }}
                >
                  <strong>⚡ Wardrobe Anchor:</strong> Compare this piece side-by-side with our suggested{' '}
                  {fullLastProduct.category === 'Pants' || (fullLastProduct.sub_category || '').toLowerCase().includes('jean') || (fullLastProduct.sub_category || '').toLowerCase().includes('pant')
                    ? 'matching shirts & tops'
                    : 'matching pants & trousers'}{' '}
                  in the chat!
                </div>

                <button
                  onClick={(e) => handleOpenProduct(fullLastProduct, e)}
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    border: '1px solid #D1D5DB',
                    backgroundColor: '#FFFFFF',
                    color: '#374151',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    transition: 'background-color 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F3F4F6')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#FFFFFF')}
                >
                  <Eye size={12} /> View Product Pop-up
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Bottom Chat Bar Section: BLUE BACKGROUND */}
      <div
        style={{
          backgroundColor: '#2563EB', // Blue background for the user chat bar section
          borderTop: '1px solid #1D4ED8',
          padding: '10px 12px max(10px, env(safe-area-inset-bottom))',
          flexShrink: 0,
        }}
      >
        <div style={{ maxWidth: fullLastProduct ? '1040px' : '720px', margin: '0 auto' }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#FFFFFF', // Clean white input box inside the blue section
              borderRadius: '24px',
              border: '1.5px solid rgba(255, 255, 255, 0.4)',
              padding: '6px 8px 6px 14px',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
            }}
          >
            <input
              type="text"
              className="ai-stylist-chat-input"
              placeholder="Search products: e.g. 'Red shirt', 'baggy jeans', 'watches'..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={loading}
              style={{
                flex: 1,
                minWidth: 0,
                width: '100%',
                border: 'none',
                background: 'transparent',
                outline: 'none',
                fontSize: '0.88rem',
                color: '#111827',
              }}
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || loading}
              style={{
                backgroundColor: inputValue.trim() && !loading ? '#2563EB' : '#94A3B8',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: inputValue.trim() && !loading ? 'pointer' : 'not-allowed',
                transition: 'background-color 0.15s',
                flexShrink: 0,
              }}
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
