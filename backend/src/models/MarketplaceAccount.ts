import mongoose, { Document, Schema, Types } from 'mongoose';

export type SupportedMarketplace = 'amazon' | 'flipkart' | 'meesho' | 'shopify';
export type MarketplaceConnectionStatus = 'connected' | 'disconnected' | 'expired' | 'sandbox';

export interface IMarketplaceAccount extends Document {
  sellerId: Types.ObjectId;
  marketplace: SupportedMarketplace;
  region: string;
  marketplaceId: string;
  externalSellerId: string;
  accountLabel: string;
  encryptedAccessToken?: string;
  encryptedRefreshToken?: string;
  tokenExpiresAt?: Date;
  status: MarketplaceConnectionStatus;
  isSandbox: boolean;
  lastVerifiedAt?: Date;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const marketplaceAccountSchema = new Schema<IMarketplaceAccount>(
  {
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    marketplace: {
      type: String,
      enum: ['amazon', 'flipkart', 'meesho', 'shopify'],
      required: true,
      index: true,
    },
    region: {
      type: String,
      default: 'eu',
      trim: true,
    },
    marketplaceId: {
      type: String,
      default: 'A21TJRUUN4KGV',
      trim: true,
    },
    externalSellerId: {
      type: String,
      default: '',
      trim: true,
    },
    accountLabel: {
      type: String,
      default: 'Amazon.in Seller Account',
      trim: true,
    },
    encryptedAccessToken: {
      type: String,
      select: false,
      default: '',
    },
    encryptedRefreshToken: {
      type: String,
      select: false,
      default: '',
    },
    tokenExpiresAt: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['connected', 'disconnected', 'expired', 'sandbox'],
      default: 'disconnected',
      index: true,
    },
    isSandbox: {
      type: Boolean,
      default: true,
    },
    lastVerifiedAt: {
      type: Date,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

marketplaceAccountSchema.index(
  { sellerId: 1, marketplace: 1, marketplaceId: 1 },
  { unique: true }
);

export const MarketplaceAccount = mongoose.model<IMarketplaceAccount>(
  'MarketplaceAccount',
  marketplaceAccountSchema
);

