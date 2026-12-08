import { Router } from 'express';
import {
  approveProduct,
  createProduct,
  deleteProduct,
  getDashboardStats,
  getProductById,
  getProducts,
  rejectProduct,
  updateProduct,
} from '../controllers/productController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

// All product routes require authentication
router.use(protect);

router.get('/stats/summary', getDashboardStats);
router.post('/', createProduct);
router.get('/', getProducts);
router.get('/:id', getProductById);
router.patch('/:id', updateProduct);
router.patch('/:id/approve', approveProduct);
router.patch('/:id/reject', rejectProduct);
router.delete('/:id', deleteProduct);

export default router;
