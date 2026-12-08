import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { MarketplaceService } from '../services/marketplaceService.js';
import { ProductPublishingService } from '../services/productPublishingService.js';
import { Product } from '../models/Product.js';
import { MarketplaceAccount } from '../models/MarketplaceAccount.js';
import { MarketplaceRegistry } from '../integrations/marketplaces/marketplaceRegistry.js';
import { env } from '../config/env.js';

const connectAmazonSchema = z.object({
  mode: z.enum(['oauth_code', 'refresh_token', 'sandbox']).default('sandbox'),
  code: z.string().optional(),
  refreshToken: z.string().optional(),
  externalSellerId: z.string().optional(),
  marketplaceId: z.string().optional(),
  region: z.string().optional(),
  accountLabel: z.string().optional(),
});

export const listMarketplaces = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const marketplaces = MarketplaceService.listSupportedMarketplaces();
    const amazonConfig = MarketplaceService.getAmazonOAuthConfigStatus();

    res.status(200).json({
      success: true,
      data: {
        marketplaces,
        amazonConfig,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getSellerMarketplaceAccounts = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const accounts = await MarketplaceService.getSellerAccounts(String(req.user!._id));
    res.status(200).json({
      success: true,
      data: accounts,
    });
  } catch (error) {
    next(error);
  }
};

export const getAmazonAuthUrl = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const region = typeof req.query.region === 'string' ? req.query.region : undefined;
    const authUrl = MarketplaceService.buildAmazonAuthUrl(String(req.user!._id), region);

    res.status(200).json({
      success: true,
      data: { authUrl },
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || 'Amazon OAuth URL could not be generated.',
    });
  }
};

export const connectAmazonAccount = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validated = connectAmazonSchema.parse(req.body || {});
    const account = await MarketplaceService.connectAmazonAccount({
      sellerId: String(req.user!._id),
      ...validated,
    });

    res.status(200).json({
      success: true,
      message: account.isSandbox
        ? 'Amazon account connected in Sandbox / Testing mode.'
        : 'Amazon Seller Central account connected.',
      data: account,
    });
  } catch (error) {
    next(error);
  }
};

export const amazonOAuthCallback = async (
  req: Request,
  res: Response
): Promise<void> => {
  const frontendRedirect = env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const code = String(req.query.spapi_oauth_code || req.query.code || '');
    const state = String(req.query.state || '');
    const sellingPartnerId = req.query.selling_partner_id
      ? String(req.query.selling_partner_id)
      : undefined;

    if (!code || !state) {
      res.redirect(
        `${frontendRedirect}/marketplaces?error=${encodeURIComponent(
          'Missing Amazon authorization code or state.'
        )}`
      );
      return;
    }

    await MarketplaceService.handleAmazonCallback({
      code,
      state,
      sellingPartnerId,
    });

    res.redirect(`${frontendRedirect}/marketplaces?connected=amazon`);
  } catch (error: any) {
    res.redirect(
      `${frontendRedirect}/marketplaces?error=${encodeURIComponent(
        error.message || 'Amazon OAuth connection failed.'
      )}`
    );
  }
};

export const disconnectAmazonAccount = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await MarketplaceService.disconnectMarketplace(String(req.user!._id), 'amazon');
    res.status(200).json({
      success: true,
      message: 'Amazon Seller Central account disconnected.',
    });
  } catch (error) {
    next(error);
  }
};

export const validateProductForAmazon = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { productId } = req.params;
    const product = await Product.findOne({
      _id: productId,
      sellerId: req.user!._id,
    });

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product not found or unauthorized.',
      });
      return;
    }

    const account =
      (await MarketplaceAccount.findOne({
        sellerId: req.user!._id,
        marketplace: 'amazon',
        status: { $in: ['connected', 'sandbox'] },
      })) ||
      new MarketplaceAccount({
        sellerId: req.user!._id,
        marketplace: 'amazon',
        marketplaceId: env.AMAZON_MARKETPLACE_ID,
        region: env.AMAZON_SP_API_REGION,
        isSandbox: true,
      });

    const adapter = MarketplaceRegistry.getAdapter('amazon');
    const validation = await adapter.validateListing(product, account);

    res.status(200).json({
      success: true,
      data: validation,
    });
  } catch (error) {
    next(error);
  }
};

export const publishToAmazon = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { productId } = req.params;
    const result = await ProductPublishingService.publishProduct({
      sellerId: String(req.user!._id),
      productId,
      marketplace: 'amazon',
      isRetry: false,
    });

    res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getAmazonListingStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { productId } = req.params;
    const sync = req.query.sync === 'true';

    const result = await ProductPublishingService.getPublishingStatus({
      sellerId: String(req.user!._id),
      productId,
      marketplace: 'amazon',
      syncWithMarketplace: sync,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const retryAmazonPublish = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { productId } = req.params;
    const result = await ProductPublishingService.publishProduct({
      sellerId: String(req.user!._id),
      productId,
      marketplace: 'amazon',
      isRetry: true,
    });

    res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const listSellerPublishingHistory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const listings = await ProductPublishingService.listSellerPublishingHistory(
      String(req.user!._id)
    );

    res.status(200).json({
      success: true,
      data: listings,
    });
  } catch (error) {
    next(error);
  }
};

