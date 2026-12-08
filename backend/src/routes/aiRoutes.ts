import { Router } from 'express';
import {
  analyzeProduct,
  conductMarketResearch,
  generateListing,
  optimizeListing,
  recommendPrice,
  transcribeAudio,
} from '../controllers/aiController.js';
import { protect } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import { uploadAudio } from '../middleware/upload.js';

const router = Router();

// Protect AI operations with authenticated seller token & rate limiting
router.use(protect);
router.use(aiLimiter);

router.post('/generate-listing', generateListing);
router.post('/analyze-product', analyzeProduct);
router.post('/market-research', conductMarketResearch);
router.post('/optimize-listing', optimizeListing);
router.post('/recommend-price', recommendPrice);
router.post('/transcribe', uploadAudio.single('audio'), transcribeAudio);

export default router;
