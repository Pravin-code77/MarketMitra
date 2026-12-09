import { IProduct } from '../models/Product.js';
import {
  buildAmazonListingsItemPayload,
  getEffectiveProductSpecs,
  resolveAmazonCategorySpec,
} from '../integrations/amazon/amazonAttributeMapper.js';
import { MarketplaceValidationResult } from '../integrations/marketplaces/IMarketplaceAdapter.js';

export class ListingValidationService {
  public static validateForAmazon(
    product: IProduct,
    marketplaceId: string,
    basePublicUrl?: string
  ): MarketplaceValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const title = (product.generatedTitle || '').trim();
    const description = (product.generatedDescription || '').trim();
    const features = product.generatedFeatures || [];
    const effective = getEffectiveProductSpecs(product);

    const categorySpec = resolveAmazonCategorySpec(
      product.optimizationResult?.recommendedCategory || product.category,
      `${title} ${product.originalDescription || ''}`
    );

    if (!title || title.length < 10) {
      errors.push('Optimized English product title (at least 10 characters) is required.');
    } else if (title.length > 200) {
      errors.push('Amazon product title must not exceed 200 characters.');
    }

    if (!description || description.length < 30) {
      errors.push('English product description (at least 30 characters) is required.');
    }

    if (features.length === 0) {
      errors.push('At least 1 product bullet feature is required for Amazon listings.');
    }

    if (typeof product.price !== 'number' || product.price <= 0) {
      errors.push('Valid selling price (INR > 0) is required.');
    }

    if (typeof product.stock !== 'number' || product.stock < 0) {
      errors.push('Available stock quantity (0 or greater) is required.');
    }

    if (!product.originalImageUrl || !product.originalImageUrl.trim()) {
      errors.push('At least one product image is required before publishing to Amazon.');
    } else if (!product.originalImageUrl.startsWith('http')) {
      warnings.push(
        'Product image is currently stored locally (/uploads/...). Production Amazon SP-API requires a publicly accessible HTTPS image URL.'
      );
    }

    if (!effective.origin) {
      warnings.push(
        'Manufacturing location / Country of Origin was not explicitly filled; defaulting to India (IN).'
      );
    }

    if (!product.brand || !product.brand.trim()) {
      warnings.push(
        'Brand name is empty; Amazon may require Brand Registry approval or explicit "Generic" exemption.'
      );
    }

    // Validate GTIN / UPC / EAN or exemption
    const ids = product.productIdentifiers || {};
    const rawIdentifier = (ids.gtin || ids.ean || ids.upc || '').trim();
    const hasExemption = Boolean(ids.gtinExemption);

    if (!rawIdentifier && !hasExemption) {
      errors.push(
        'Product identifier (GTIN, EAN, or UPC) or an approved GTIN exemption flag is required for Amazon.'
      );
    } else if (rawIdentifier && !/^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(rawIdentifier)) {
      errors.push('Product identifier (GTIN/UPC/EAN) must be 8, 12, 13, or 14 numeric digits.');
    }

    // Category-specific mandatory attribute checks
    for (const field of categorySpec.requiredFields) {
      if (!field.check(product)) {
        errors.push(
          `Category "${categorySpec.productType}" requires: ${field.label}.`
        );
      }
    }

    const mappedPayload = buildAmazonListingsItemPayload(
      product,
      marketplaceId,
      basePublicUrl
    );

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      mappedPayload,
      resolvedProductType: categorySpec.productType,
    };
  }
}
