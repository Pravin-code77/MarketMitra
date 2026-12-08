import axios from 'axios';
import { env } from '../../config/env.js';
import {
  IMarketplaceAccount,
  MarketplaceAccount,
} from '../../models/MarketplaceAccount.js';
import { IMarketplaceListing } from '../../models/MarketplaceListing.js';
import { IProduct } from '../../models/Product.js';
import { decryptSecret, encryptSecret } from '../../utils/crypto.js';
import { withRetry } from '../../utils/retry.js';
import { ListingValidationService } from '../../services/listingValidationService.js';
import {
  IMarketplaceAdapter,
  MarketplaceMetadata,
  MarketplaceSubmissionResult,
  MarketplaceSyncResult,
  MarketplaceValidationResult,
} from '../marketplaces/IMarketplaceAdapter.js';
import { AmazonAuthHelper } from './amazonAuth.js';

export class AmazonService implements IMarketplaceAdapter {
  public readonly metadata: MarketplaceMetadata = {
    id: 'amazon',
    name: 'Amazon Seller Central (SP-API)',
    regionLabel: 'India (Amazon.in • EU Region)',
    status: 'active',
    description:
      'Official Amazon Selling Partner API integration supporting LWA OAuth, Catalog matching, Listings Items API submission, and Sandbox validation.',
    capabilities: {
      oauthConnect: true,
      sandboxMode: true,
      createListing: true,
      updateListing: true,
      syncListing: true,
      catalogMatch: true,
    },
  };

  public async connectAccount(params: {
    sellerId: string;
    mode: 'oauth_code' | 'refresh_token' | 'sandbox';
    code?: string;
    refreshToken?: string;
    externalSellerId?: string;
    marketplaceId?: string;
    region?: string;
    accountLabel?: string;
  }): Promise<IMarketplaceAccount> {
    const marketplaceId = params.marketplaceId || env.AMAZON_MARKETPLACE_ID || 'A21TJRUUN4KGV';
    const region = params.region || env.AMAZON_SP_API_REGION || 'eu';

    if (params.mode === 'oauth_code') {
      if (!params.code) {
        throw new Error('Authorization code is required for OAuth connection.');
      }
      const tokens = await AmazonAuthHelper.exchangeCodeForTokens(params.code);
      const isSandbox = env.AMAZON_SP_API_MODE === 'sandbox';

      const account = await MarketplaceAccount.findOneAndUpdate(
        { sellerId: params.sellerId, marketplace: 'amazon', marketplaceId },
        {
          $set: {
            region,
            externalSellerId: params.externalSellerId || env.AMAZON_SELLER_ID || 'AMAZON_OAUTH_SELLER',
            accountLabel: params.accountLabel || 'Amazon.in Seller Central',
            encryptedAccessToken: encryptSecret(tokens.accessToken),
            encryptedRefreshToken: encryptSecret(tokens.refreshToken),
            tokenExpiresAt: tokens.expiresAt,
            status: isSandbox ? 'sandbox' : 'connected',
            isSandbox,
            lastVerifiedAt: new Date(),
            metadata: { authMethod: 'lwa_oauth' },
          },
        },
        { upsert: true, new: true }
      );
      return account;
    }

    if (params.mode === 'refresh_token') {
      const tokenToUse = (params.refreshToken || env.AMAZON_REFRESH_TOKEN || '').trim();
      if (!tokenToUse) {
        throw new Error(
          'No Amazon LWA refresh token provided or configured in environment.'
        );
      }

      const canLiveRefresh = AmazonAuthHelper.hasLwaClientCredentials();
      let accessToken = '';
      let expiresAt: Date | undefined;
      let verifiedLive = false;

      if (canLiveRefresh) {
        const refreshed = await AmazonAuthHelper.refreshAccessToken(encryptSecret(tokenToUse));
        accessToken = refreshed.accessToken;
        expiresAt = refreshed.expiresAt;
        verifiedLive = true;
      }

      const isSandbox = !verifiedLive || env.AMAZON_SP_API_MODE === 'sandbox';
      const account = await MarketplaceAccount.findOneAndUpdate(
        { sellerId: params.sellerId, marketplace: 'amazon', marketplaceId },
        {
          $set: {
            region,
            externalSellerId:
              params.externalSellerId || env.AMAZON_SELLER_ID || 'SELLER_TOKEN_CONNECTED',
            accountLabel: params.accountLabel || 'Amazon.in Seller Central',
            encryptedAccessToken: accessToken ? encryptSecret(accessToken) : '',
            encryptedRefreshToken: encryptSecret(tokenToUse),
            tokenExpiresAt: expiresAt,
            status: isSandbox ? 'sandbox' : 'connected',
            isSandbox,
            lastVerifiedAt: new Date(),
            metadata: {
              authMethod: 'refresh_token',
              lwaClientConfigured: canLiveRefresh,
            },
          },
        },
        { upsert: true, new: true }
      );
      return account;
    }

    // Sandbox / Testing connection mode
    const account = await MarketplaceAccount.findOneAndUpdate(
      { sellerId: params.sellerId, marketplace: 'amazon', marketplaceId },
      {
        $set: {
          region,
          externalSellerId: params.externalSellerId || `SBX-SELLER-${String(params.sellerId).slice(-6).toUpperCase()}`,
          accountLabel: params.accountLabel || 'Amazon.in (Sandbox Mode)',
          encryptedAccessToken: '',
          encryptedRefreshToken: '',
          status: 'sandbox',
          isSandbox: true,
          lastVerifiedAt: new Date(),
          metadata: {
            authMethod: 'sandbox',
            note: 'Sandbox testing mode active. Connect live LWA OAuth credentials for production Amazon.in publishing.',
          },
        },
      },
      { upsert: true, new: true }
    );
    return account;
  }

  public async disconnectAccount(sellerId: string): Promise<void> {
    await MarketplaceAccount.updateMany(
      { sellerId, marketplace: 'amazon' },
      {
        $set: {
          status: 'disconnected',
          encryptedAccessToken: '',
          encryptedRefreshToken: '',
          tokenExpiresAt: undefined,
        },
      }
    );
  }

  public async validateListing(
    product: IProduct,
    account: IMarketplaceAccount
  ): Promise<MarketplaceValidationResult> {
    return ListingValidationService.validateForAmazon(
      product,
      account.marketplaceId || env.AMAZON_MARKETPLACE_ID || 'A21TJRUUN4KGV'
    );
  }

  private async getValidAccessToken(account: IMarketplaceAccount): Promise<string | null> {
    const accountWithSecrets = await MarketplaceAccount.findById(account._id).select(
      '+encryptedAccessToken +encryptedRefreshToken'
    );
    if (!accountWithSecrets) return null;

    const now = Date.now();
    if (
      accountWithSecrets.encryptedAccessToken &&
      accountWithSecrets.tokenExpiresAt &&
      accountWithSecrets.tokenExpiresAt.getTime() - now > 60_000
    ) {
      return decryptSecret(accountWithSecrets.encryptedAccessToken);
    }

    if (
      accountWithSecrets.encryptedRefreshToken &&
      AmazonAuthHelper.hasLwaClientCredentials()
    ) {
      const refreshed = await AmazonAuthHelper.refreshAccessToken(
        accountWithSecrets.encryptedRefreshToken
      );
      accountWithSecrets.encryptedAccessToken = encryptSecret(refreshed.accessToken);
      accountWithSecrets.encryptedRefreshToken = encryptSecret(refreshed.refreshToken);
      accountWithSecrets.tokenExpiresAt = refreshed.expiresAt;
      await accountWithSecrets.save();
      return refreshed.accessToken;
    }

    return null;
  }

  private async searchCatalogMatch(
    product: IProduct,
    account: IMarketplaceAccount,
    accessToken: string
  ): Promise<{ matchedAsin?: string; catalogSummary?: any }> {
    const ids = product.productIdentifiers || {};
    const identifier = ids.gtin || ids.ean || ids.upc;
    if (!identifier) return {};

    const identifierType = ids.gtin ? 'GTIN' : ids.ean ? 'EAN' : 'UPC';
    const baseUrl = AmazonAuthHelper.getSpApiBaseUrl(account.region);

    try {
      const resp = await withRetry(() =>
        axios.get(`${baseUrl}/catalog/2022-04-01/items`, {
          params: {
            identifiers: identifier,
            identifiersType: identifierType,
            marketplaceIds: account.marketplaceId,
            includedData: 'summaries',
          },
          headers: {
            'x-amz-access-token': accessToken,
            Accept: 'application/json',
          },
          timeout: env.EXTERNAL_API_TIMEOUT_MS,
        })
      );

      const firstItem = resp.data?.items?.[0];
      if (firstItem?.asin) {
        return {
          matchedAsin: String(firstItem.asin),
          catalogSummary: firstItem.summaries?.[0] || firstItem,
        };
      }
    } catch (err: any) {
      console.warn(
        '[AmazonService] Catalog Items lookup warning:',
        err?.response?.data || err.message
      );
    }
    return {};
  }

  public async createListing(
    product: IProduct,
    account: IMarketplaceAccount,
    validation: MarketplaceValidationResult,
    idempotencyKey: string
  ): Promise<MarketplaceSubmissionResult> {
    if (!validation.valid) {
      return {
        status: 'action_required',
        submissionId: '',
        isSandbox: account.isSandbox,
        processingReport: {
          validationErrors: validation.errors,
          warnings: validation.warnings,
        },
        errorDetails: validation.errors.join(' '),
        message: 'Listing failed Amazon attribute validation. Fix missing fields before submitting.',
      };
    }

    const sku = product.sku?.trim() || `MM-${String(product._id).slice(-8).toUpperCase()}`;
    const canCallLiveSpApi =
      !account.isSandbox &&
      env.AMAZON_SP_API_MODE === 'production' &&
      AmazonAuthHelper.hasLwaClientCredentials();

    if (canCallLiveSpApi) {
      const accessToken = await this.getValidAccessToken(account);
      if (accessToken && account.externalSellerId) {
        const catalogMatch = await this.searchCatalogMatch(product, account, accessToken);
        const baseUrl = AmazonAuthHelper.getSpApiBaseUrl(account.region);
        const url = `${baseUrl}/listings/2021-08-01/items/${encodeURIComponent(
          account.externalSellerId
        )}/${encodeURIComponent(sku)}`;

        const resp = await withRetry(() =>
          axios.put(url, validation.mappedPayload, {
            params: {
              marketplaceIds: account.marketplaceId,
            },
            headers: {
              'x-amz-access-token': accessToken,
              'Content-Type': 'application/json',
              'X-Amzn-Idempotency-Token': idempotencyKey,
            },
            timeout: env.EXTERNAL_API_TIMEOUT_MS,
          })
        );

        const spStatus = resp.data?.status;
        const issues = Array.isArray(resp.data?.issues) ? resp.data.issues : [];
        const hasErrors =
          spStatus === 'INVALID' ||
          issues.some((i: any) => String(i.severity).toUpperCase() === 'ERROR');

        return {
          status: hasErrors ? 'action_required' : 'submitted',
          submissionId: String(resp.data?.submissionId || ''),
          externalListingId: catalogMatch.matchedAsin || '',
          isSandbox: false,
          processingReport: {
            spApiStatus: spStatus,
            issues,
            catalogMatch,
            warnings: validation.warnings,
            note: hasErrors
              ? 'Amazon SP-API returned validation issues.'
              : 'Submission accepted by Amazon SP-API. Sync listing status to verify BUYABLE/DISCOVERABLE publication.',
          },
          errorDetails: hasErrors
            ? issues.map((i: any) => `${i.code || 'ERROR'}: ${i.message}`).join('; ')
            : '',
          message: hasErrors
            ? 'Amazon SP-API reported listing issues requiring correction.'
            : 'Listing submitted to Amazon SP-API and awaiting asynchronous processing verification.',
        };
      }
    }

    // Sandbox / Testing simulation mode (never claims a live Amazon listing is published)
    const sandboxSubmissionId = `SBX-AMZ-${Date.now()}-${String(product._id).slice(-4).toUpperCase()}`;
    return {
      status: 'submitted',
      submissionId: sandboxSubmissionId,
      externalListingId: '',
      isSandbox: true,
      processingReport: {
        mode: 'SANDBOX_TESTING',
        sku,
        productType: validation.resolvedProductType,
        marketplaceId: account.marketplaceId,
        warnings: validation.warnings,
        note: 'Sandbox validation and submission succeeded. No live listing was created on Amazon.in because Sandbox mode is active or full LWA/SP-API app credentials are not configured.',
      },
      message:
        'Sandbox submission accepted (testing mode). Live publishing requires connected production Amazon SP-API credentials.',
    };
  }

  public async updateListing(
    product: IProduct,
    account: IMarketplaceAccount,
    existingListing: IMarketplaceListing,
    validation: MarketplaceValidationResult
  ): Promise<MarketplaceSubmissionResult> {
    if (!validation.valid) {
      return {
        status: 'action_required',
        submissionId: existingListing.submissionId || '',
        isSandbox: account.isSandbox,
        processingReport: { validationErrors: validation.errors },
        errorDetails: validation.errors.join(' '),
        message: 'Listing update failed attribute validation.',
      };
    }

    const canCallLiveSpApi =
      !account.isSandbox &&
      env.AMAZON_SP_API_MODE === 'production' &&
      AmazonAuthHelper.hasLwaClientCredentials();

    if (canCallLiveSpApi) {
      const accessToken = await this.getValidAccessToken(account);
      if (accessToken && account.externalSellerId) {
        const baseUrl = AmazonAuthHelper.getSpApiBaseUrl(account.region);
        const url = `${baseUrl}/listings/2021-08-01/items/${encodeURIComponent(
          account.externalSellerId
        )}/${encodeURIComponent(existingListing.sku)}`;

        const patches = Object.entries(validation.mappedPayload.attributes || {}).map(
          ([attrName, attrValue]) => ({
            op: 'replace',
            path: `/attributes/${attrName}`,
            value: attrValue,
          })
        );

        const resp = await withRetry(() =>
          axios.patch(
            url,
            {
              productType: validation.resolvedProductType,
              patches,
            },
            {
              params: { marketplaceIds: account.marketplaceId },
              headers: {
                'x-amz-access-token': accessToken,
                'Content-Type': 'application/json',
              },
              timeout: env.EXTERNAL_API_TIMEOUT_MS,
            }
          )
        );

        const spStatus = resp.data?.status;
        const issues = Array.isArray(resp.data?.issues) ? resp.data.issues : [];
        const hasErrors = spStatus === 'INVALID';

        return {
          status: hasErrors ? 'action_required' : 'submitted',
          submissionId: String(resp.data?.submissionId || existingListing.submissionId || ''),
          externalListingId: existingListing.externalListingId,
          isSandbox: false,
          processingReport: { spApiStatus: spStatus, issues },
          errorDetails: hasErrors
            ? issues.map((i: any) => `${i.code || 'ERROR'}: ${i.message}`).join('; ')
            : '',
          message: hasErrors
            ? 'Amazon SP-API patch returned issues.'
            : 'Listing update submitted to Amazon SP-API.',
        };
      }
    }

    return {
      status: 'submitted',
      submissionId: `SBX-PATCH-${Date.now()}`,
      externalListingId: existingListing.externalListingId,
      isSandbox: true,
      processingReport: {
        mode: 'SANDBOX_TESTING',
        note: 'Sandbox listing update validated. Connect production Amazon SP-API credentials to patch live listings.',
      },
      message: 'Sandbox listing update recorded.',
    };
  }

  public async getListingStatus(
    account: IMarketplaceAccount,
    listing: IMarketplaceListing
  ): Promise<MarketplaceSyncResult> {
    const canCallLiveSpApi =
      !account.isSandbox &&
      env.AMAZON_SP_API_MODE === 'production' &&
      AmazonAuthHelper.hasLwaClientCredentials();

    if (canCallLiveSpApi) {
      const accessToken = await this.getValidAccessToken(account);
      if (accessToken && account.externalSellerId) {
        const baseUrl = AmazonAuthHelper.getSpApiBaseUrl(account.region);
        const url = `${baseUrl}/listings/2021-08-01/items/${encodeURIComponent(
          account.externalSellerId
        )}/${encodeURIComponent(listing.sku)}`;

        const resp = await withRetry(() =>
          axios.get(url, {
            params: {
              marketplaceIds: account.marketplaceId,
              includedData: 'summaries,issues',
            },
            headers: {
              'x-amz-access-token': accessToken,
              Accept: 'application/json',
            },
            timeout: env.EXTERNAL_API_TIMEOUT_MS,
          })
        );

        const summaries = Array.isArray(resp.data?.summaries) ? resp.data.summaries : [];
        const issues = Array.isArray(resp.data?.issues) ? resp.data.issues : [];
        const activeSummary = summaries.find((s: any) =>
          Array.isArray(s.status)
            ? s.status.includes('BUYABLE') || s.status.includes('DISCOVERABLE')
            : false
        );
        const errorIssues = issues.filter(
          (i: any) => String(i.severity).toUpperCase() === 'ERROR'
        );

        const resolvedStatus = activeSummary
          ? 'published'
          : errorIssues.length > 0
          ? 'action_required'
          : 'processing';

        return {
          status: resolvedStatus,
          externalListingId:
            summaries[0]?.asin || listing.externalListingId || '',
          isSandbox: false,
          processingReport: { summaries, issues },
          errorDetails: errorIssues.length
            ? errorIssues.map((i: any) => `${i.code}: ${i.message}`).join('; ')
            : '',
          syncedAt: new Date(),
        };
      }
    }

    // Sandbox transparency: never claim live Amazon publication in sandbox mode
    return {
      status: listing.status === 'action_required' ? 'action_required' : 'processing',
      externalListingId: listing.externalListingId || '',
      isSandbox: true,
      processingReport: {
        mode: 'SANDBOX_TESTING',
        note: 'Listing is in Sandbox testing state. Connect a live Amazon Seller Central SP-API account to receive live BUYABLE/DISCOVERABLE verification.',
        previousReport: listing.processingReport || {},
      },
      errorDetails: listing.errorDetails || '',
      syncedAt: new Date(),
    };
  }

  public async syncListing(
    account: IMarketplaceAccount,
    listing: IMarketplaceListing
  ): Promise<MarketplaceSyncResult> {
    return this.getListingStatus(account, listing);
  }
}

