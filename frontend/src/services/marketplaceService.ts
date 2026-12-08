import { api } from './api.js';
import {
  ApiResponse,
  MarketplaceAccount,
  MarketplaceListing,
  MarketplaceMetadata,
  Product,
} from '../types/index.js';

export interface MarketplacesOverviewResponse {
  marketplaces: MarketplaceMetadata[];
  amazonConfig: {
    spApiMode: string;
    oauthConfigured: boolean;
    lwaClientConfigured: boolean;
    envRefreshTokenConfigured: boolean;
    defaultMarketplaceId: string;
    defaultRegion: string;
  };
}

export interface AmazonValidationResponse {
  valid: boolean;
  errors: string[];
  warnings: string[];
  mappedPayload: Record<string, any>;
  resolvedProductType: string;
}

export interface PublishResponse {
  product: Product;
  listing: MarketplaceListing;
  message: string;
}

export const marketplaceService = {
  async getMarketplaces(): Promise<MarketplacesOverviewResponse> {
    const res = await api.get<ApiResponse<MarketplacesOverviewResponse>>('/marketplaces');
    return res.data.data;
  },

  async getSellerAccounts(): Promise<MarketplaceAccount[]> {
    const res = await api.get<ApiResponse<MarketplaceAccount[]>>('/marketplaces/accounts');
    return res.data.data;
  },

  async getPublishingHistory(): Promise<MarketplaceListing[]> {
    const res = await api.get<ApiResponse<MarketplaceListing[]>>('/marketplaces/listings');
    return res.data.data;
  },

  async getAmazonAuthUrl(region?: string): Promise<string> {
    const res = await api.get<ApiResponse<{ authUrl: string }>>('/marketplaces/amazon/auth-url', {
      params: region ? { region } : undefined,
    });
    return res.data.data.authUrl;
  },

  async connectAmazon(payload: {
    mode: 'oauth_code' | 'refresh_token' | 'sandbox';
    code?: string;
    refreshToken?: string;
    externalSellerId?: string;
    marketplaceId?: string;
    region?: string;
    accountLabel?: string;
  }): Promise<MarketplaceAccount> {
    const res = await api.post<ApiResponse<MarketplaceAccount>>(
      '/marketplaces/amazon/connect',
      payload
    );
    return res.data.data;
  },

  async disconnectAmazon(): Promise<void> {
    await api.delete('/marketplaces/amazon/disconnect');
  },

  async validateForAmazon(productId: string): Promise<AmazonValidationResponse> {
    const res = await api.post<ApiResponse<AmazonValidationResponse>>(
      `/marketplaces/amazon/validate/${productId}`
    );
    return res.data.data;
  },

  async publishToAmazon(productId: string): Promise<PublishResponse> {
    const res = await api.post<ApiResponse<PublishResponse>>(
      `/marketplaces/amazon/publish/${productId}`
    );
    return res.data.data;
  },

  async getAmazonStatus(
    productId: string,
    sync: boolean = false
  ): Promise<{ product: Product; listing: MarketplaceListing | null }> {
    const res = await api.get<ApiResponse<{ product: Product; listing: MarketplaceListing | null }>>(
      `/marketplaces/amazon/status/${productId}`,
      { params: { sync: sync ? 'true' : 'false' } }
    );
    return res.data.data;
  },

  async retryAmazonPublish(productId: string): Promise<PublishResponse> {
    const res = await api.post<ApiResponse<PublishResponse>>(
      `/marketplaces/amazon/retry/${productId}`
    );
    return res.data.data;
  },
};

