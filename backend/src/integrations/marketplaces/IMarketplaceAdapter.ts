import { IProduct } from '../../models/Product.js';
import {
  IMarketplaceAccount,
  SupportedMarketplace,
} from '../../models/MarketplaceAccount.js';
import {
  IMarketplaceListing,
  MarketplaceListingStatus,
} from '../../models/MarketplaceListing.js';

export interface MarketplaceValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  mappedPayload: Record<string, any>;
  resolvedProductType: string;
}

export interface MarketplaceSubmissionResult {
  status: MarketplaceListingStatus;
  submissionId: string;
  externalListingId?: string;
  isSandbox: boolean;
  processingReport: Record<string, any>;
  errorDetails?: string;
  message: string;
}

export interface MarketplaceSyncResult {
  status: MarketplaceListingStatus;
  externalListingId?: string;
  isSandbox: boolean;
  processingReport: Record<string, any>;
  errorDetails?: string;
  syncedAt: Date;
}

export interface MarketplaceMetadata {
  id: SupportedMarketplace;
  name: string;
  regionLabel: string;
  status: 'active' | 'coming_soon';
  description: string;
  capabilities: {
    oauthConnect: boolean;
    sandboxMode: boolean;
    createListing: boolean;
    updateListing: boolean;
    syncListing: boolean;
    catalogMatch: boolean;
  };
}

export interface IMarketplaceAdapter {
  readonly metadata: MarketplaceMetadata;

  connectAccount(params: {
    sellerId: string;
    mode: 'oauth_code' | 'refresh_token' | 'sandbox';
    code?: string;
    refreshToken?: string;
    externalSellerId?: string;
    marketplaceId?: string;
    region?: string;
    accountLabel?: string;
  }): Promise<IMarketplaceAccount>;

  disconnectAccount(sellerId: string): Promise<void>;

  validateListing(
    product: IProduct,
    account: IMarketplaceAccount
  ): Promise<MarketplaceValidationResult>;

  createListing(
    product: IProduct,
    account: IMarketplaceAccount,
    validation: MarketplaceValidationResult,
    idempotencyKey: string
  ): Promise<MarketplaceSubmissionResult>;

  updateListing(
    product: IProduct,
    account: IMarketplaceAccount,
    existingListing: IMarketplaceListing,
    validation: MarketplaceValidationResult
  ): Promise<MarketplaceSubmissionResult>;

  getListingStatus(
    account: IMarketplaceAccount,
    listing: IMarketplaceListing
  ): Promise<MarketplaceSyncResult>;

  syncListing(
    account: IMarketplaceAccount,
    listing: IMarketplaceListing
  ): Promise<MarketplaceSyncResult>;
}

