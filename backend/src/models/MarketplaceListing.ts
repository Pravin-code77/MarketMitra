import mongoose, { Document, Schema, Types } from 'mongoose';
import { SupportedMarketplace } from './MarketplaceAccount.js';

export type MarketplaceListingStatus =
  | 'validating'
  | 'queued'
  | 'submitted'
  | 'processing'
  | 'published'
  | 'failed'
  | 'action_required';

export interface IMarketplaceListing extends Document {
  productId: Types.ObjectId;
  sellerId: Types.ObjectId;
  marketplaceAccountId: Types.ObjectId;
  marketplace: SupportedMarketplace;
  sku: string;
  externalListingId?: string;
  status: MarketplaceListingStatus;
  submissionId?: string;
  idempotencyKey?: string;
  isSandbox: boolean;
  payloadSnapshot?: Record<string, any>;
  processingReport?: Record<string, any>;
  validationErrors: string[];
  errorDetails?: string;
  retryCount: number;
  lastSyncedAt?: Date;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const marketplaceListingSchema = new Schema<IMarketplaceListing>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    marketplaceAccountId: {
      type: Schema.Types.ObjectId,
      ref: 'MarketplaceAccount',
      required: true,
    },
    marketplace: {
      type: String,
      enum: ['amazon', 'flipkart', 'meesho', 'shopify'],
      required: true,
      index: true,
    },
    sku: {
      type: String,
      required: true,
      trim: true,
    },
    externalListingId: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: [
        'validating',
        'queued',
        'submitted',
        'processing',
        'published',
        'failed',
        'action_required',
      ],
      default: 'validating',
      index: true,
    },
    submissionId: {
      type: String,
      trim: true,
      default: '',
    },
    idempotencyKey: {
      type: String,
      trim: true,
      index: true,
    },
    isSandbox: {
      type: Boolean,
      default: true,
    },
    payloadSnapshot: {
      type: Schema.Types.Mixed,
      default: {},
    },
    processingReport: {
      type: Schema.Types.Mixed,
      default: {},
    },
    validationErrors: {
      type: [String],
      default: [],
    },
    errorDetails: {
      type: String,
      default: '',
    },
    retryCount: {
      type: Number,
      default: 0,
    },
    lastSyncedAt: {
      type: Date,
    },
    publishedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

marketplaceListingSchema.index({ sellerId: 1, productId: 1, marketplace: 1 });

export const MarketplaceListing = mongoose.model<IMarketplaceListing>(
  'MarketplaceListing',
  marketplaceListingSchema
);

