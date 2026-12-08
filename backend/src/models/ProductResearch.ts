import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IResearchSource {
  title: string;
  url: string;
  snippet?: string;
  priceText?: string;
  retrievedAt: Date;
}

export interface IProductResearch extends Document {
  productId?: Types.ObjectId;
  sellerId: Types.ObjectId;
  queryUsed: string;
  marketplaceTarget: string;
  isLiveResearch: boolean;
  researchProvider: string;
  sources: IResearchSource[];
  marketOverview: string;
  competitorObservations: string[];
  popularFeatures: string[];
  recommendedKeywords: string[];
  relatedSearchTerms: string[];
  priceRange: {
    min: number;
    max: number;
    average?: number;
    currency: string;
  };
  suggestedPositioning: string;
  customerRequirements: string[];
  currentTrends: string[];
  recommendedImprovements: string[];
  assumptions: string[];
  disclaimer: string;
  researchedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const productResearchSchema = new Schema<IProductResearch>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      index: true,
    },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    queryUsed: {
      type: String,
      required: true,
      trim: true,
    },
    marketplaceTarget: {
      type: String,
      default: 'Amazon.in',
      trim: true,
    },
    isLiveResearch: {
      type: Boolean,
      required: true,
      default: false,
    },
    researchProvider: {
      type: String,
      required: true,
      trim: true,
    },
    sources: {
      type: [
        {
          title: { type: String, required: true },
          url: { type: String, required: true },
          snippet: { type: String, default: '' },
          priceText: { type: String, default: '' },
          retrievedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    marketOverview: {
      type: String,
      default: '',
    },
    competitorObservations: {
      type: [String],
      default: [],
    },
    popularFeatures: {
      type: [String],
      default: [],
    },
    recommendedKeywords: {
      type: [String],
      default: [],
    },
    relatedSearchTerms: {
      type: [String],
      default: [],
    },
    priceRange: {
      min: { type: Number, default: 0 },
      max: { type: Number, default: 0 },
      average: { type: Number },
      currency: { type: String, default: 'INR' },
    },
    suggestedPositioning: {
      type: String,
      default: '',
    },
    customerRequirements: {
      type: [String],
      default: [],
    },
    currentTrends: {
      type: [String],
      default: [],
    },
    recommendedImprovements: {
      type: [String],
      default: [],
    },
    assumptions: {
      type: [String],
      default: [],
    },
    disclaimer: {
      type: String,
      default: '',
    },
    researchedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

productResearchSchema.index({ sellerId: 1, productId: 1, researchedAt: -1 });

export const ProductResearch = mongoose.model<IProductResearch>(
  'ProductResearch',
  productResearchSchema
);

