import api, { resolveMediaUrl } from './api';
import { INITIAL_PRODUCTS, CATEGORIES } from '../data/catalogData';

export const productService = {
  /**
   * Fetch all products from backend or fallback to catalog data
   */
  async getAll() {
    try {
      const res = await api.get('/products', { timeout: 30000 });
      if (res.success && res.data) {
        const rawProducts = res.data.products || res.data;
        if (Array.isArray(rawProducts)) {
          return rawProducts.map((p) => {
            const normBase = (p.base || p.category || p.category_name || '').toLowerCase().trim();
            let parentId = Number(p.parent_category_id || p.category_id);
            let baseName = 'Shirt';

            if (normBase.includes('t-shirt') || normBase.includes('tshirt') || normBase === 'polo' || parentId === 2) {
              parentId = 2;
              baseName = 'T-Shirts';
            } else if (normBase.includes('pant') || normBase.includes('trouser') || parentId === 3) {
              parentId = 3;
              baseName = 'Pants';
            } else if (normBase.includes('accessor') || normBase.includes('accesor') || parentId === 4) {
              parentId = 4;
              baseName = 'Accessories';
            } else {
              parentId = 1;
              baseName = 'Shirt';
            }

            const subNorm = (p.sub_category || p.type || p.shirt_type || '').toLowerCase().trim();
            const nameNorm = (p.product_name || '').toLowerCase().trim();
            let typeId =
              p.type_id !== undefined && p.type_id !== null
                ? Number(p.type_id)
                : p.sub_category_id !== undefined && p.sub_category_id !== null
                ? Number(p.sub_category_id)
                : null;
            let typeName = p.type || p.sub_category || '';

            if (parentId === 1) {
              if (subNorm.includes('formal') || (!subNorm && nameNorm.includes('formal')) || typeId === 1) {
                typeId = 1;
                typeName = 'Formal Shirt';
              } else if (subNorm.includes('casual') || (!subNorm && nameNorm.includes('casual')) || typeId === 2) {
                typeId = 2;
                typeName = 'Casual Shirt';
              } else {
                typeId = 3;
                typeName = typeName || 'Other';
              }
            } else if (parentId === 2) {
              if (subNorm.includes('round') || (!subNorm && nameNorm.includes('round')) || typeId === 1) {
                typeId = 1;
                typeName = 'Round Neck';
              } else if (subNorm.includes('polo') || (!subNorm && nameNorm.includes('polo')) || typeId === 2) {
                typeId = 2;
                typeName = 'Polo';
              } else if (subNorm.includes('oversized') || (!subNorm && nameNorm.includes('oversized')) || typeId === 3) {
                typeId = 3;
                typeName = 'Oversized';
              } else {
                typeId = 4;
                typeName = typeName || 'Other';
              }
            } else if (parentId === 3) {
              if (
                nameNorm.includes('cargo') ||
                nameNorm.includes('track') ||
                nameNorm.includes('jogger') ||
                subNorm.includes('other') ||
                typeId === 3
              ) {
                typeId = 3;
                typeName = 'Other';
              } else if (subNorm.includes('jeans') || subNorm.includes('jean') || nameNorm.includes('jean') || typeId === 1) {
                typeId = 1;
                typeName = 'Jeans';
              } else if (subNorm.includes('cotton') || subNorm.includes('chino') || nameNorm.includes('cotton') || typeId === 2) {
                typeId = 2;
                typeName = 'Cotton';
              } else {
                typeId = 3;
                typeName = typeName || 'Other';
              }
            } else if (parentId === 4) {
              if (subNorm.includes('watch') || nameNorm.includes('watch') || typeId === 1) {
                typeId = 1;
                typeName = 'Watches';
              } else if (
                subNorm.includes('shoe') ||
                subNorm.includes('sneaker') ||
                nameNorm.includes('shoe') ||
                nameNorm.includes('sneaker') ||
                typeId === 2
              ) {
                typeId = 2;
                typeName = 'Shoes';
              } else {
                typeId = 3;
                typeName = typeName || 'Other';
              }
            }

            return {
              product_id: p.product_id,
              product_name: p.product_name,
              sku: p.sku || `BNB-PRD-${p.product_id}`,
              category_id: parentId,
              parent_category_id: parentId,
              parent_name: baseName,
              base: baseName,
              category: baseName,
              category_name: baseName,
              sub_category: typeName,
              sub_category_id: typeId,
              type: typeName,
              type_id: typeId,
              descriptions: p.descriptions || '',
              price: parseFloat(p.price) || 0,
              original_price: null,
              stock: p.stock !== undefined ? p.stock : 0,
              status: p.status || 'active',
              rating: p.rating || 4.8,
              reviews_count: p.reviews_count || 12,
              image: resolveMediaUrl(p.image || p.media?.primary_image || ''),
              images:
                p.images && p.images.length > 0
                  ? p.images.map((img) => resolveMediaUrl(img))
                  : p.image
                    ? [resolveMediaUrl(p.image)]
                    : [],
              sizes: (() => {
                if (Array.isArray(p.sizes) && p.sizes.length > 0) {
                  return p.sizes.filter(
                    (s) =>
                      !p.size_stock ||
                      p.size_stock[s] === undefined ||
                      Number(p.size_stock[s]) > 0
                  );
                }
                if (p.size) return [p.size];
                if (baseName === 'Accessories' && typeName === 'Watches') return [];
                if (baseName === 'Pants') {
                  return ['32', '34', '36', '38', '40', '42'];
                }
                if (baseName === 'Accessories' && typeName === 'Shoes') {
                  return ['8', '9', '10'];
                }
                return ['S', 'M', 'L', 'XL', 'XXL'];
              })(),
              size_stock: p.size_stock || {},
              colors: p.colors || ['Navy Blue', 'Classic White'],
              fabric: p.fabric || '100% Breathable Cotton',
              fit: p.fit || 'Regular Fit',
              shirt_type: p.shirt_type || p.sleeves || 'Full Sleeve',
              sleeves: p.shirt_type || p.sleeves || 'Full Sleeve',
              is_bestseller: p.is_bestseller || false,
              caption: p.caption || '',
            };
          });
        }
      }
    } catch (e) {
      console.warn('[ProductService] Backend not reachable, using local catalog:', e);
    }
    return INITIAL_PRODUCTS;
  },

  /**
   * Fetch all categories
   */
  async getCategories() {
    try {
      const res = await api.get('/categories');
      if (res.success && res.data) {
        const raw = res.data.categories || res.data;
        if (Array.isArray(raw) && raw.length > 0) {
          return raw.map((cat) => ({
            ...cat,
            image: resolveMediaUrl(cat.image || ''),
          }));
        }
      }
    } catch (e) {
      console.warn('[ProductService] Backend categories not reachable, using fallback');
    }
    return CATEGORIES;
  },
};
