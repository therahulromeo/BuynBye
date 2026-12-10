import { Router } from 'express';
import { orderController } from '../controllers/orderController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';

const router = Router();

// Stats & real-time order stream endpoints (must be before :id)
router.get('/stats/summary', orderController.getStats);
router.get('/stream', orderController.streamEvents);

// Order CRUD endpoints
router.get('/', orderController.getAll);
router.get('/:id', orderController.getById);
router.post('/', orderController.create);
router.patch('/:id/status', optionalAuth, orderController.updateStatus);
router.put('/:id/status', optionalAuth, orderController.updateStatus);

export default router;
