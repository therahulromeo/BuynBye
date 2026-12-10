import api from './api';

export const aiService = {
  /**
   * Send a message to the AI Stylist
   */
  async chatWithStylist(
    message,
    conversationHistory = [],
    cartItems = [],
    customerProfile = null,
    lastPurchase = null,
    isWelcome = false,
    wishlist = [],
    isFreshCombo = false
  ) {
    try {
      const res = await api.post(
        '/ai/chat',
        {
          message,
          conversationHistory,
          cartItems,
          customerProfile,
          lastPurchase,
          isWelcome,
          wishlist,
          wishlistItems: wishlist,
          isFreshCombo: Boolean(isFreshCombo),
          excludeLastOrder: Boolean(isFreshCombo),
        },
        { timeout: 95000 }
      );

      // Handle wrapped API format { success: true, data: { ... } }
      if (res && res.success && res.data) {
        return res.data;
      }
      // Handle unwrapped format { success: true, reply, products }
      if (res && (res.reply || res.products)) {
        return res;
      }

      return {
        success: false,
        reply: "I am having a connection moment with our styling engine. Let me help you with our curated catalog directly!",
        products: [],
        suggestedPrompts: ['Show me casual shirts', 'Find cotton pants', 'Show watches'],
      };
    } catch (err) {
      console.warn('[aiService.chatWithStylist error]', err);
      return {
        success: false,
        reply: "I am ready to assist you! Try asking for casual shirts, baggy jeans, or matching accessories.",
        products: [],
        suggestedPrompts: ['Show casual shirts', 'Find jeans under ₹600', 'Matching watches'],
      };
    }
  },

  /**
   * Request a 3-piece coordinated outfit
   */
  async getOutfit(occasion = 'Casual', budget = 2500) {
    try {
      const res = await api.post('/ai/recommend-outfit', { occasion, budget });
      if (res && res.success && res.data) {
        return res.data.outfit || res.data;
      }
      if (res && res.outfit) {
        return res.outfit;
      }
      return null;
    } catch (err) {
      console.warn('[aiService.getOutfit error]', err);
      return null;
    }
  },

  /**
   * Fetch complementary item recommendations for a given product
   */
  async getProductRecommendations(productId) {
    try {
      const res = await api.get(`/products/${productId}/recommendations`);
      if (res && res.success && res.data && Array.isArray(res.data.products)) {
        return res.data.products;
      }
      if (res && res.success && Array.isArray(res.products)) {
        return res.products;
      }
      return [];
    } catch (err) {
      console.warn('[aiService.getProductRecommendations error]', err);
      return [];
    }
  },

  /**
   * Execute semantic search query
   */
  async semanticSearch(query, limit = 8) {
    try {
      const res = await api.get(`/products/ai/semantic-search?q=${encodeURIComponent(query)}&limit=${limit}`);
      if (res && res.success && res.data && Array.isArray(res.data.products)) {
        return res.data.products;
      }
      if (res && res.success && Array.isArray(res.products)) {
        return res.products;
      }
      return [];
    } catch (err) {
      console.warn('[aiService.semanticSearch error]', err);
      return [];
    }
  },
};

export default aiService;
