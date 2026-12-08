import crypto from 'crypto';
import { Product, IProduct, ProductStatus } from '../models/Product.js';
import {
  MarketplaceAccount,
  SupportedMarketplace,
} from '../models/MarketplaceAccount.js';
import {
  IMarketplaceListing,
  MarketplaceListing,
} from '../models/MarketplaceListing.js';
import { MarketplaceRegistry } from '../integrations/marketplaces/marketplaceRegistry.js';

export class ProductPublishingService {
  public static async publishProduct(params: {
    sellerId: string;
    productId: string;
    marketplace: SupportedMarketplace;
    isRetry?: boolean;
  }): Promise<{ product: IProduct; listing: IMarketplaceListing; message: string }> {
    const { sellerId, productId, marketplace, isRetry = false } = params;

    const product = await Product.findOne({ _id: productId, sellerId });
    if (!product) {
      const err: any = new Error('Product not found or you are not authorized to publish it.');
      err.statusCode = 404;
      throw err;
    }

    // Duplicate publishing protection (check before status gate so re-submitting active/published listings returns 409)
    const existingListing = await MarketplaceListing.findOne({
      sellerId,
      productId,
      marketplace,
    }).sort({ createdAt: -1 });

    if (
      !isRetry &&
      existingListing &&
      ['validating', 'queued', 'submitted', 'processing', 'published'].includes(
        existingListing.status
      )
    ) {
      const err: any = new Error(
        `Duplicate publish prevented: this product already has an active ${marketplace} listing in "${existingListing.status}" state.`
      );
      err.statusCode = 409;
      throw err;
    }

    // Must be approved (or failed on retry) before publishing
    const allowedStates: ProductStatus[] = isRetry
      ? ['approved', 'publication_failed', 'publishing']
      : ['approved', 'publication_failed'];

    if (!allowedStates.includes(product.status)) {
      const err: any = new Error(
        `Product must be approved before publishing (current status: "${product.status}").`
      );
      err.statusCode = 400;
      throw err;
    }

    const account = await MarketplaceAccount.findOne({
      sellerId,
      marketplace,
      status: { $in: ['connected', 'sandbox'] },
    }).select('+encryptedAccessToken +encryptedRefreshToken');

    if (!account) {
      const err: any = new Error(
        `No connected ${marketplace} account found. Please connect your seller account first.`
      );
      err.statusCode = 400;
      throw err;
    }

    const adapter = MarketplaceRegistry.getAdapter(marketplace);
    const validation = await adapter.validateListing(product, account);

    const sku =
      product.sku?.trim() ||
      existingListing?.sku ||
      `MM-${String(product._id).slice(-8).toUpperCase()}`;
    const idempotencyKey =
      existingListing?.idempotencyKey ||
      crypto
        .createHash('sha256')
        .update(`${sellerId}:${productId}:${marketplace}:${Date.now()}`)
        .digest('hex')
        .slice(0, 32);

    // Update product to publishing
    product.status = 'publishing';
    if (!product.sku) product.sku = sku;
    product.auditLog.push({
      action: isRetry ? `retry_publish_${marketplace}` : `publish_${marketplace}`,
      status: 'publishing',
      note: `Submitting SKU ${sku} to ${marketplace} (${account.isSandbox ? 'Sandbox' : 'Live'})`,
      timestamp: new Date(),
    });
    await product.save();

    try {
      const result =
        existingListing && existingListing.externalListingId
          ? await adapter.updateListing(product, account, existingListing, validation)
          : await adapter.createListing(product, account, validation, idempotencyKey);

      const listingDoc = existingListing
        ? await MarketplaceListing.findByIdAndUpdate(
            existingListing._id,
            {
              $set: {
                marketplaceAccountId: account._id,
                sku,
                externalListingId: result.externalListingId || existingListing.externalListingId,
                status: result.status,
                submissionId: result.submissionId,
                idempotencyKey,
                isSandbox: result.isSandbox,
                payloadSnapshot: validation.mappedPayload,
                processingReport: result.processingReport,
                validationErrors: validation.errors,
                errorDetails: result.errorDetails || '',
                lastSyncedAt: new Date(),
              },
              ...(isRetry ? { $inc: { retryCount: 1 } } : {}),
            },
            { new: true }
          )
        : await MarketplaceListing.create({
            productId: product._id,
            sellerId: product.sellerId,
            marketplaceAccountId: account._id,
            marketplace,
            sku,
            externalListingId: result.externalListingId || '',
            status: result.status,
            submissionId: result.submissionId,
            idempotencyKey,
            isSandbox: result.isSandbox,
            payloadSnapshot: validation.mappedPayload,
            processingReport: result.processingReport,
            validationErrors: validation.errors,
            errorDetails: result.errorDetails || '',
            retryCount: 0,
            lastSyncedAt: new Date(),
          });

      // Reflect actual outcome on Product without falsely marking sandbox/accepted as live published
      if (result.status === 'action_required' || result.status === 'failed') {
        product.status = 'publication_failed';
      } else if (result.status === 'published' && !result.isSandbox) {
        product.status = 'published';
      } else {
        product.status = 'publishing';
      }

      product.auditLog.push({
        action: `submission_result_${marketplace}`,
        status: product.status,
        note: result.message,
        timestamp: new Date(),
      });
      await product.save();

      return {
        product,
        listing: listingDoc!,
        message: result.message,
      };
    } catch (err: any) {
      const errorMsg =
        err?.response?.data?.errors?.[0]?.message ||
        err?.message ||
        'Marketplace submission failed.';

      if (existingListing) {
        await MarketplaceListing.findByIdAndUpdate(existingListing._id, {
          $set: {
            status: 'failed',
            errorDetails: errorMsg,
            lastSyncedAt: new Date(),
          },
          ...(isRetry ? { $inc: { retryCount: 1 } } : {}),
        });
      } else {
        await MarketplaceListing.create({
          productId: product._id,
          sellerId: product.sellerId,
          marketplaceAccountId: account._id,
          marketplace,
          sku,
          status: 'failed',
          idempotencyKey,
          isSandbox: account.isSandbox,
          validationErrors: validation.errors,
          errorDetails: errorMsg,
          lastSyncedAt: new Date(),
        });
      }

      product.status = 'publication_failed';
      product.auditLog.push({
        action: `publish_error_${marketplace}`,
        status: 'publication_failed',
        note: errorMsg,
        timestamp: new Date(),
      });
      await product.save();

      const thrown: any = new Error(errorMsg);
      thrown.statusCode = err.statusCode || 502;
      throw thrown;
    }
  }

  public static async getPublishingStatus(params: {
    sellerId: string;
    productId: string;
    marketplace: SupportedMarketplace;
    syncWithMarketplace?: boolean;
  }): Promise<{ product: IProduct; listing: IMarketplaceListing | null }> {
    const { sellerId, productId, marketplace, syncWithMarketplace = false } = params;

    const product = await Product.findOne({ _id: productId, sellerId });
    if (!product) {
      const err: any = new Error('Product not found or unauthorized.');
      err.statusCode = 404;
      throw err;
    }

    let listing = await MarketplaceListing.findOne({
      sellerId,
      productId,
      marketplace,
    }).sort({ createdAt: -1 });

    if (listing && syncWithMarketplace) {
      const account = await MarketplaceAccount.findById(listing.marketplaceAccountId).select(
        '+encryptedAccessToken +encryptedRefreshToken'
      );
      if (account) {
        const adapter = MarketplaceRegistry.getAdapter(marketplace);
        const syncResult = await adapter.syncListing(account, listing);
        listing = await MarketplaceListing.findByIdAndUpdate(
          listing._id,
          {
            $set: {
              status: syncResult.status,
              externalListingId: syncResult.externalListingId || listing.externalListingId,
              processingReport: syncResult.processingReport,
              errorDetails: syncResult.errorDetails || '',
              lastSyncedAt: syncResult.syncedAt,
              ...(syncResult.status === 'published' && !syncResult.isSandbox
                ? { publishedAt: syncResult.syncedAt }
                : {}),
            },
          },
          { new: true }
        );

        if (syncResult.status === 'published' && !syncResult.isSandbox) {
          product.status = 'published';
          await product.save();
        } else if (
          syncResult.status === 'action_required' ||
          syncResult.status === 'failed'
        ) {
          product.status = 'publication_failed';
          await product.save();
        }
      }
    }

    return { product, listing };
  }

  public static async listSellerPublishingHistory(sellerId: string) {
    return MarketplaceListing.find({ sellerId })
      .populate('productId', 'generatedTitle productNameOriginal originalImageUrl status price sku')
      .sort({ updatedAt: -1 });
  }
}

