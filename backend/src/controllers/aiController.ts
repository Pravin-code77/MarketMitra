import { Response, NextFunction } from 'express';
import {
  analyzeProductSchema,
  generateListingSchema,
  marketResearchSchema,
  optimizeListingSchema,
  recommendPriceSchema,
} from '../validators/productValidator.js';
import { LLMService } from '../services/llmService.js';
import { SpeechService } from '../services/speechService.js';
import { ProductAnalysisService } from '../services/productAnalysisService.js';
import { MarketResearchService } from '../services/marketResearchService.js';
import { ListingOptimizationService } from '../services/listingOptimizationService.js';
import { PricingRecommendationService } from '../services/pricingRecommendationService.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { Product } from '../models/Product.js';

export const generateListing = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validatedData = generateListingSchema.parse(req.body);
    const generatedResult = await LLMService.generateProductListing(validatedData);

    res.status(200).json({
      success: true,
      message: 'AI listing generated successfully.',
      data: generatedResult,
    });
  } catch (error: any) {
    next(error);
  }
};

export const analyzeProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validatedData = analyzeProductSchema.parse(req.body);

    if (validatedData.productId) {
      const existing = await Product.findOne({
        _id: validatedData.productId,
        sellerId: req.user!._id,
      });
      if (!existing) {
        res.status(404).json({
          success: false,
          message: 'Product not found or you are not authorized to analyze it.',
        });
        return;
      }
    }

    const analysis = await ProductAnalysisService.analyzeProduct(validatedData);

    if (validatedData.productId) {
      const nextStatus =
        analysis.missingInformation.length > 0 || analysis.contradictions.length > 0
          ? 'needs_information'
          : 'analyzing';

      await Product.findOneAndUpdate(
        { _id: validatedData.productId, sellerId: req.user!._id },
        {
          $set: {
            analysisResult: analysis,
            missingInformation: analysis.missingInformation,
            status: nextStatus,
          },
          $push: {
            auditLog: {
              action: 'ai_product_analysis',
              status: nextStatus,
              note: analysis.confidenceSummary || 'AI Product Intelligence analysis completed.',
              timestamp: new Date(),
            },
          },
        }
      );
    }

    res.status(200).json({
      success: true,
      message: 'AI product analysis completed.',
      data: analysis,
    });
  } catch (error: any) {
    next(error);
  }
};

export const conductMarketResearch = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validatedData = marketResearchSchema.parse(req.body);

    if (validatedData.productId) {
      const existing = await Product.findOne({
        _id: validatedData.productId,
        sellerId: req.user!._id,
      });
      if (!existing) {
        res.status(404).json({
          success: false,
          message: 'Product not found or unauthorized.',
        });
        return;
      }
    }

    const research = await MarketResearchService.researchMarket({
      ...validatedData,
      sellerId: req.user!._id,
    });

    res.status(200).json({
      success: true,
      message: research.isLiveResearch
        ? 'Live market research completed.'
        : 'AI-assisted market guidance generated (non-live fallback).',
      data: research,
    });
  } catch (error: any) {
    next(error);
  }
};

export const optimizeListing = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validatedData = optimizeListingSchema.parse(req.body);

    if (validatedData.productId) {
      const existing = await Product.findOne({
        _id: validatedData.productId,
        sellerId: req.user!._id,
      });
      if (!existing) {
        res.status(404).json({
          success: false,
          message: 'Product not found or unauthorized.',
        });
        return;
      }
    }

    const optimized = await ListingOptimizationService.optimizeListing(validatedData);

    if (validatedData.productId) {
      await Product.findOneAndUpdate(
        { _id: validatedData.productId, sellerId: req.user!._id },
        {
          $set: {
            generatedTitle: optimized.title,
            generatedDescription: optimized.description,
            generatedFeatures: optimized.features,
            generatedKeywords: optimized.keywords,
            missingInformation: optimized.missingInformation,
            optimizationResult: optimized.optimizationResult,
            status: 'generated',
          },
          $push: {
            auditLog: {
              action: `ai_optimize_${validatedData.regenerateTarget || 'all'}`,
              status: 'generated',
              note: `Quality Score: ${optimized.optimizationResult.qualityScore.total}/100`,
              timestamp: new Date(),
            },
          },
        }
      );
    }

    res.status(200).json({
      success: true,
      message: 'AI listing optimization completed.',
      data: optimized,
    });
  } catch (error: any) {
    next(error);
  }
};

export const recommendPrice = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validatedData = recommendPriceSchema.parse(req.body);

    if (validatedData.productId) {
      const existing = await Product.findOne({
        _id: validatedData.productId,
        sellerId: req.user!._id,
      });
      if (!existing) {
        res.status(404).json({
          success: false,
          message: 'Product not found or unauthorized.',
        });
        return;
      }
    }

    const pricing = await PricingRecommendationService.recommendPrice(validatedData);

    // Note: Never modifies seller's actual product.price automatically
    if (validatedData.productId) {
      await Product.findOneAndUpdate(
        { _id: validatedData.productId, sellerId: req.user!._id },
        {
          $set: {
            pricingRecommendation: pricing,
          },
        }
      );
    }

    res.status(200).json({
      success: true,
      message: 'Pricing recommendation generated.',
      data: pricing,
    });
  } catch (error: any) {
    next(error);
  }
};

export const transcribeAudio = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        message: 'No audio file provided. Please record or upload a valid audio sample.',
      });
      return;
    }

    const sourceLanguage = (req.body.sourceLanguage || 'english').toLowerCase();
    if (!['marathi', 'hindi', 'english'].includes(sourceLanguage)) {
      res.status(400).json({
        success: false,
        message: 'Invalid language specified. Supported languages are marathi, hindi, and english.',
      });
      return;
    }

    const result = await SpeechService.transcribeAudio(req.file.path, sourceLanguage as any);

    res.status(200).json({
      success: true,
      message: 'Audio transcribed successfully.',
      data: result,
    });
  } catch (error: any) {
    if (
      error.message?.includes('SPEECH_NOT_CONFIGURED') ||
      error.message?.includes('SPEECH_BACKEND_UNAVAILABLE')
    ) {
      res.status(400).json({
        success: false,
        isConfigError: true,
        message: error.message
          .replace('SPEECH_NOT_CONFIGURED: ', '')
          .replace('SPEECH_BACKEND_UNAVAILABLE: ', ''),
      });
      return;
    }
    next(error);
  }
};
