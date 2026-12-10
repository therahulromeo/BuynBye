import { chatWithStylist } from '../services/aiStylistService.js';
import { generateOutfit, getRecommendationsForProduct } from '../services/recommendationService.js';

export const aiController = {
  /**
   * Conversational chat with the AI Stylist
   * POST /api/ai/chat
   */
  async chat(req, res, next) {
    try {
      const {
        message,
        query,
        conversationHistory = [],
        cartItems = [],
        customerProfile = null,
        lastPurchase = null,
        lastPurchasedItem = null,
        isWelcome = false,
        wishlist = [],
        wishlistItems = [],
        isFreshCombo = false,
        excludeLastOrder = false,
      } = req.body;

      const response = await chatWithStylist({
        message: message || query || '',
        conversationHistory,
        cartItems,
        customerProfile,
        lastPurchase: lastPurchase || lastPurchasedItem,
        isWelcome,
        wishlist: Array.isArray(wishlist) && wishlist.length > 0 ? wishlist : wishlistItems,
        isFreshCombo: Boolean(isFreshCombo || excludeLastOrder),
        excludeLastOrder: Boolean(excludeLastOrder || isFreshCombo),
      });

      return res.json({
        success: true,
        ...response,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Generate an outfit recommendation
   * POST /api/ai/recommend-outfit
   */
  async recommendOutfit(req, res, next) {
    try {
      const { occasion = 'Casual', preferredColor = '', budget = 2500 } = req.body;
      const outfit = await generateOutfit({ occasion, preferredColor, budget });

      return res.json({
        success: true,
        outfit,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get complementary item recommendations for a given product ID
   * GET /api/ai/recommendations/:productId
   */
  async getProductRecommendations(req, res, next) {
    try {
      const { productId } = req.params;
      const { limit = 4 } = req.query;

      const recommendations = await getRecommendationsForProduct(productId, Number(limit) || 4);

      return res.json({
        success: true,
        count: recommendations.length,
        products: recommendations,
      });
    } catch (error) {
      next(error);
    }
  },
};

export default aiController;

