import { Router } from 'express';
import {
  amazonOAuthCallback,
  connectAmazonAccount,
  disconnectAmazonAccount,
  getAmazonAuthUrl,
  getAmazonListingStatus,
  getSellerMarketplaceAccounts,
  listMarketplaces,
  listSellerPublishingHistory,
  publishToAmazon,
  retryAmazonPublish,
  validateProductForAmazon,
} from '../controllers/marketplaceController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

// Public OAuth callback endpoint verified via HMAC-signed state
router.get('/amazon/callback', amazonOAuthCallback);

// Protected marketplace management and publishing routes
router.use(protect);

router.get('/', listMarketplaces);
router.get('/accounts', getSellerMarketplaceAccounts);
router.get('/listings', listSellerPublishingHistory);

router.get('/amazon/auth-url', getAmazonAuthUrl);
router.post('/amazon/connect', connectAmazonAccount);
router.delete('/amazon/disconnect', disconnectAmazonAccount);

router.post('/amazon/validate/:productId', validateProductForAmazon);
router.post('/amazon/publish/:productId', publishToAmazon);
router.get('/amazon/status/:productId', getAmazonListingStatus);
router.post('/amazon/retry/:productId', retryAmazonPublish);

export default router;

