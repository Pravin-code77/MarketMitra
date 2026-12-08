import { SupportedMarketplace } from '../../models/MarketplaceAccount.js';
import { AmazonService } from '../amazon/amazonService.js';
import {
  IMarketplaceAdapter,
  MarketplaceMetadata,
} from './IMarketplaceAdapter.js';

const amazonAdapter = new AmazonService();

const COMING_SOON_MARKETPLACES: MarketplaceMetadata[] = [
  {
    id: 'flipkart',
    name: 'Flipkart Seller Hub',
    regionLabel: 'India',
    status: 'coming_soon',
    description:
      'Flipkart Seller API adapter slot prepared for catalog mapping and listing sync.',
    capabilities: {
      oauthConnect: false,
      sandboxMode: false,
      createListing: false,
      updateListing: false,
      syncListing: false,
      catalogMatch: false,
    },
  },
  {
    id: 'meesho',
    name: 'Meesho Supplier Panel',
    regionLabel: 'India',
    status: 'coming_soon',
    description:
      'Meesho supplier catalog integration slot prepared for regional artisan products.',
    capabilities: {
      oauthConnect: false,
      sandboxMode: false,
      createListing: false,
      updateListing: false,
      syncListing: false,
      catalogMatch: false,
    },
  },
  {
    id: 'shopify',
    name: 'Shopify Storefront',
    regionLabel: 'Global / D2C',
    status: 'coming_soon',
    description:
      'Shopify Admin REST/GraphQL product publishing adapter slot prepared.',
    capabilities: {
      oauthConnect: false,
      sandboxMode: false,
      createListing: false,
      updateListing: false,
      syncListing: false,
      catalogMatch: false,
    },
  },
];

export class MarketplaceRegistry {
  private static adapters: Partial<Record<SupportedMarketplace, IMarketplaceAdapter>> = {
    amazon: amazonAdapter,
  };

  public static getAdapter(marketplace: SupportedMarketplace): IMarketplaceAdapter {
    const adapter = this.adapters[marketplace];
    if (!adapter) {
      throw new Error(
        `Marketplace "${marketplace}" adapter is not yet active. Currently supported: amazon.`
      );
    }
    return adapter;
  }

  public static listMarketplaces(): MarketplaceMetadata[] {
    return [amazonAdapter.metadata, ...COMING_SOON_MARKETPLACES];
  }
}

