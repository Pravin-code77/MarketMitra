import { Response, NextFunction } from 'express';
import { Product } from '../models/Product.js';
import { ProductResearch } from '../models/ProductResearch.js';
import { MarketplaceAccount } from '../models/MarketplaceAccount.js';
import { MarketplaceListing } from '../models/MarketplaceListing.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import {
  approveProductSchema,
  createProductSchema,
  rejectProductSchema,
  updateProductSchema,
} from '../validators/productValidator.js';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';

export const createProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validatedData = createProductSchema.parse(req.body);

    const product = await Product.create({
      ...validatedData,
      sellerId: req.user!._id,
      auditLog: [
        {
          action: 'created',
          status: validatedData.status || 'draft',
          note: 'Product created by seller.',
          timestamp: new Date(),
        },
      ],
    });

    res.status(201).json({
      success: true,
      message: 'Product listing saved successfully.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const getProducts = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const sellerId = req.user!._id;
    const { status, search, language, sort = '-createdAt', limit = '50', page = '1' } = req.query;

    const query: any = { sellerId };

    if (status && status !== 'all') {
      query.status = status;
    }

    if (language && language !== 'all') {
      query.sourceLanguage = language;
    }

    if (search && typeof search === 'string' && search.trim() !== '') {
      const term = search.trim();
      query.$or = [
        { productNameOriginal: { $regex: term, $options: 'i' } },
        { generatedTitle: { $regex: term, $options: 'i' } },
        { category: { $regex: term, $options: 'i' } },
        { originalDescription: { $regex: term, $options: 'i' } },
        { sku: { $regex: term, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [products, totalCount] = await Promise.all([
      Product.find(query).sort(sort as string).skip(skip).limit(limitNum),
      Product.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: {
        products,
        pagination: {
          total: totalCount,
          page: pageNum,
          limit: limitNum,
          pages: Math.ceil(totalCount / limitNum),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getProductById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const product = await Product.findOne({
      _id: id,
      sellerId: req.user!._id,
    });

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product listing not found or you are not authorized to view it.',
      });
      return;
    }

    const [latestResearch, marketplaceListings] = await Promise.all([
      ProductResearch.findOne({ productId: product._id, sellerId: req.user!._id }).sort({
        researchedAt: -1,
      }),
      MarketplaceListing.find({ productId: product._id, sellerId: req.user!._id }).sort({
        updatedAt: -1,
      }),
    ]);

    const responseObj = product.toObject();
    res.status(200).json({
      success: true,
      data: {
        ...responseObj,
        latestResearch: latestResearch || undefined,
        marketplaceListings,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const validatedData = updateProductSchema.parse(req.body);

    const product = await Product.findOneAndUpdate(
      { _id: id, sellerId: req.user!._id },
      {
        $set: validatedData,
        $push: {
          auditLog: {
            action: 'updated',
            status: validatedData.status || 'updated',
            note: 'Product updated by seller.',
            timestamp: new Date(),
          },
        },
      },
      { new: true, runValidators: true }
    );

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product listing not found or you are not authorized to update it.',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Product listing updated successfully.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const approveProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const validatedData = approveProductSchema.parse(req.body || {});
    const { note, ...fieldUpdates } = validatedData;

    const product = await Product.findOneAndUpdate(
      { _id: id, sellerId: req.user!._id },
      {
        $set: {
          ...fieldUpdates,
          status: 'approved',
          approvedAt: new Date(),
          rejectionReason: '',
        },
        $push: {
          auditLog: {
            action: 'seller_approved',
            status: 'approved',
            note: note || 'Listing reviewed and approved by seller.',
            timestamp: new Date(),
          },
        },
      },
      { new: true, runValidators: true }
    );

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product listing not found or you are not authorized to approve it.',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Product listing approved and ready for marketplace publishing.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const rejectProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const validatedData = rejectProductSchema.parse(req.body || {});

    const product = await Product.findOneAndUpdate(
      { _id: id, sellerId: req.user!._id },
      {
        $set: {
          status: 'rejected',
          rejectionReason: validatedData.reason,
        },
        $push: {
          auditLog: {
            action: 'seller_rejected',
            status: 'rejected',
            note: validatedData.reason,
            timestamp: new Date(),
          },
        },
      },
      { new: true, runValidators: true }
    );

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product listing not found or you are not authorized to reject it.',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Product listing marked as rejected.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const product = await Product.findOneAndDelete({
      _id: id,
      sellerId: req.user!._id,
    });

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product listing not found or you are not authorized to delete it.',
      });
      return;
    }

    await Promise.all([
      ProductResearch.deleteMany({ productId: product._id, sellerId: req.user!._id }),
      MarketplaceListing.deleteMany({ productId: product._id, sellerId: req.user!._id }),
    ]);

    if (product.originalImageUrl && product.originalImageUrl.startsWith('/uploads/')) {
      const filename = path.basename(product.originalImageUrl);
      const filePath = path.join(env.UPLOAD_DIRECTORY, filename);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (unlinkErr) {
          console.warn('[ProductController] Failed to unlink deleted product image:', unlinkErr);
        }
      }
    }

    res.status(200).json({
      success: true,
      message: 'Product listing deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

export const getDashboardStats = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const sellerId = req.user!._id;

    const [
      totalProducts,
      draftCount,
      generatedCount,
      approvedCount,
      publishedCount,
      needsInfoCount,
      failedCount,
      connectedMarketplaces,
      recentProducts,
      languageCounts,
    ] = await Promise.all([
      Product.countDocuments({ sellerId }),
      Product.countDocuments({ sellerId, status: 'draft' }),
      Product.countDocuments({ sellerId, status: 'generated' }),
      Product.countDocuments({ sellerId, status: 'approved' }),
      Product.countDocuments({ sellerId, status: 'published' }),
      Product.countDocuments({ sellerId, status: 'needs_information' }),
      Product.countDocuments({ sellerId, status: 'publication_failed' }),
      MarketplaceAccount.countDocuments({
        sellerId,
        status: { $in: ['connected', 'sandbox'] },
      }),
      Product.find({ sellerId }).sort({ createdAt: -1 }).limit(5),
      Product.aggregate([
        { $match: { sellerId } },
        { $group: { _id: '$sourceLanguage', count: { $sum: 1 } } },
      ]),
    ]);

    const languageBreakdown: Record<string, number> = {
      marathi: 0,
      hindi: 0,
      english: 0,
    };
    languageCounts.forEach((item: any) => {
      if (item._id && languageBreakdown.hasOwnProperty(item._id)) {
        languageBreakdown[item._id] = item.count;
      }
    });

    res.status(200).json({
      success: true,
      data: {
        totalProducts,
        draftProducts: draftCount,
        generatedProducts: generatedCount,
        approvedProducts: approvedCount,
        publishedProducts: publishedCount,
        needsInfoProducts: needsInfoCount,
        failedProducts: failedCount,
        connectedMarketplaces,
        recentProducts,
        languageBreakdown,
      },
    });
  } catch (error) {
    next(error);
  }
};
