import {
  IMarketplaceAccount,
  MarketplaceAccount,
  SupportedMarketplace,
} from '../models/MarketplaceAccount.js';
import { MarketplaceRegistry } from '../integrations/marketplaces/marketplaceRegistry.js';
import { AmazonAuthHelper } from '../integrations/amazon/amazonAuth.js';
import { env } from '../config/env.js';

export class MarketplaceService {
  public static listSupportedMarketplaces() {
    return MarketplaceRegistry.listMarketplaces();
  }

  public static async getSellerAccounts(sellerId: string): Promise<IMarketplaceAccount[]> {
    return MarketplaceAccount.find({ sellerId }).sort({ updatedAt: -1 });
  }

  public static getAmazonOAuthConfigStatus() {
    return {
      spApiMode: env.AMAZON_SP_API_MODE,
      oauthConfigured: AmazonAuthHelper.hasOAuthAppCredentials(),
      lwaClientConfigured: AmazonAuthHelper.hasLwaClientCredentials(),
      envRefreshTokenConfigured: Boolean(env.AMAZON_REFRESH_TOKEN?.trim()),
      defaultMarketplaceId: env.AMAZON_MARKETPLACE_ID,
      defaultRegion: env.AMAZON_SP_API_REGION,
    };
  }

  public static buildAmazonAuthUrl(sellerId: string, region?: string): string {
    return AmazonAuthHelper.buildAuthorizationUrl(sellerId, region);
  }

  public static async handleAmazonCallback(params: {
    code: string;
    state: string;
    sellingPartnerId?: string;
  }): Promise<IMarketplaceAccount> {
    const { sellerId } = AmazonAuthHelper.verifySignedOAuthState(params.state);
    const adapter = MarketplaceRegistry.getAdapter('amazon');
    return adapter.connectAccount({
      sellerId,
      mode: 'oauth_code',
      code: params.code,
      externalSellerId: params.sellingPartnerId,
    });
  }

  public static async connectAmazonAccount(params: {
    sellerId: string;
    mode: 'oauth_code' | 'refresh_token' | 'sandbox';
    code?: string;
    refreshToken?: string;
    externalSellerId?: string;
    marketplaceId?: string;
    region?: string;
    accountLabel?: string;
  }): Promise<IMarketplaceAccount> {
    const adapter = MarketplaceRegistry.getAdapter('amazon');
    return adapter.connectAccount(params);
  }

  public static async disconnectMarketplace(
    sellerId: string,
    marketplace: SupportedMarketplace
  ): Promise<void> {
    const adapter = MarketplaceRegistry.getAdapter(marketplace);
    await adapter.disconnectAccount(sellerId);
  }
}

