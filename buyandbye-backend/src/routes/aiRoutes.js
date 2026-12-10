import { Router } from 'express';
import { aiController } from '../controllers/aiController.js';

const router = Router();

// Conversational AI Stylist chat endpoint
router.post('/chat', aiController.chat);

// Generate outfit coordination
router.post('/recommend-outfit', aiController.recommendOutfit);

// Get product-level cross-category recommendations
router.get('/recommendations/:productId', aiController.getProductRecommendations);

export default router;

