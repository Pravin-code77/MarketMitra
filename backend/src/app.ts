import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import imageRoutes from './routes/imageRoutes.js';
import marketplaceRoutes from './routes/marketplaceRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';

const app: Application = express();

// Security and CORS
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        origin.startsWith('http://localhost') ||
        origin.startsWith('http://127.0.0.1') ||
        origin === env.FRONTEND_URL
      ) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
  })
);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static file serving for uploaded images
app.use('/uploads', express.static(env.UPLOAD_DIRECTORY));

// Health check endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'MarketMitra API',
    aiProvider: env.LLM_PROVIDER,
    llmConfigured: Boolean(env.LLM_API_KEY),
    speechConfigured: Boolean(env.SPEECH_API_KEY),
    marketResearchConfigured: Boolean(
      env.SERPER_API_KEY || env.SERPAPI_API_KEY || env.GOOGLE_CSE_API_KEY
    ),
    amazonSpApiMode: env.AMAZON_SP_API_MODE,
  });
});

// Mount modular API routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/images', imageRoutes);
app.use('/api/marketplaces', marketplaceRoutes);

// Centralized error handler
app.use(errorHandler);

export default app;
