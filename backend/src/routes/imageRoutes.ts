import { Router } from 'express';
import { uploadImageFile } from '../controllers/imageController.js';
import { protect } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';

const router = Router();

// Protect image upload with authenticated seller token
router.post('/upload', protect, uploadImage.single('image'), uploadImageFile);

export default router;
