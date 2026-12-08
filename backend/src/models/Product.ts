import mongoose, { Document, Schema, Types } from 'mongoose';

export type SourceLanguage = 'marathi' | 'hindi' | 'english';
export type ProductStatus =
  | 'draft'
  | 'analyzing'
  | 'needs_information'
  | 'generated'
  | 'approved'
  | 'publishing'
  | 'published'
  | 'publication_failed'
  | 'rejected'
  | 'archived';

export interface IProductIdentifiers {
  gtin?: string;
  upc?: string;
  ean?: string;
  gtinExemption?: boolean;
  exemptionReason?: string;
}

export interface IProductAnalysisResult {
  identifiedCategory: string;
  sellerProvidedFacts: string[];
  imageObservedCharacteristics: string[];
  extractedAttributes: Record<string, string>;
  missingInformation: string[];
  contradictions: string[];
  unsupportedClaims: string[];
  clarificationQuestions: string[];
  imageAnalyzed: boolean;
  explanationInSourceLanguage?: string;
  confidenceSummary?: string;
  providerUsed?: string;
  analyzedAt?: Date;
}

export interface IProductQualityScore {
  total: number;
  breakdown: {
    titleQuality: number;
    descriptionQuality: number;
    informationCompleteness: number;
    keywordRelevance: number;
    imageQuality: number;
    categoryRelevance: number;
  };
  explanation: string;
  disclaimer: string;
}

export interface IProductOptimizationResult {
  recommendedCategory: string;
  primaryKeywords: string[];
  secondaryKeywords: string[];
  longTailKeywords: string[];
  relatedSearchPhrases: string[];
  marketingImprovements: {
    presentation: string[];
    additionalPhotos: string[];
    missingSpecs: string[];
    packaging: string[];
    differentiation: string[];
  };
  qualityScore: IProductQualityScore;
  explanationInSourceLanguage?: string;
  providerUsed?: string;
  isMock?: boolean;
  optimizedAt?: Date;
}

export interface IPricingRecommendation {
  currentSellerPrice?: number;
  marketPriceRange: {
    min: number;
    max: number;
    currency: string;
  };
  suggestedCompetitivePrice?: number;
  estimatedProfitMarginPercent?: number;
  estimatedNetProfit?: number;
  costBreakdownComplete: boolean;
  explanation: string;
  isEstimate: boolean;
  calculatedAt?: Date;
}

export interface IAuditLogEntry {
  action: string;
  status: ProductStatus;
  note?: string;
  timestamp: Date;
}

export interface IProduct extends Document {
  sellerId: Types.ObjectId;
  productNameOriginal: string;
  sourceLanguage: SourceLanguage;
  originalDescription: string;
  category: string;
  brand?: string;
  material?: string;
  dimensions?: string;
  weight?: string;
  color?: string;
  manufacturingLocation?: string;
  additionalInfo?: string;
  price?: number;
  costPrice?: number;
  packagingCost?: number;
  shippingCost?: number;
  marketplaceFeePercent?: number;
  stock?: number;
  sku?: string;
  productIdentifiers?: IProductIdentifiers;
  attributes: Record<string, any>;
  originalImageUrl?: string;
  generatedTitle?: string;
  generatedDescription?: string;
  generatedFeatures: string[];
  generatedKeywords: string[];
  missingInformation: string[];
  analysisResult?: IProductAnalysisResult;
  optimizationResult?: IProductOptimizationResult;
  pricingRecommendation?: IPricingRecommendation;
  rejectionReason?: string;
  approvedAt?: Date;
  auditLog: IAuditLogEntry[];
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Seller ID is required'],
      index: true,
    },
    productNameOriginal: {
      type: String,
      trim: true,
      default: '',
    },
    sourceLanguage: {
      type: String,
      enum: ['marathi', 'hindi', 'english'],
      required: [true, 'Source language is required'],
      default: 'english',
    },
    originalDescription: {
      type: String,
      required: [true, 'Original description is required'],
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
    },
    brand: {
      type: String,
      trim: true,
      default: '',
    },
    material: {
      type: String,
      trim: true,
      default: '',
    },
    dimensions: {
      type: String,
      trim: true,
      default: '',
    },
    weight: {
      type: String,
      trim: true,
      default: '',
    },
    color: {
      type: String,
      trim: true,
      default: '',
    },
    manufacturingLocation: {
      type: String,
      trim: true,
      default: '',
    },
    additionalInfo: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      min: [0, 'Price cannot be negative'],
    },
    costPrice: {
      type: Number,
      min: [0, 'Cost price cannot be negative'],
    },
    packagingCost: {
      type: Number,
      min: [0, 'Packaging cost cannot be negative'],
    },
    shippingCost: {
      type: Number,
      min: [0, 'Shipping cost cannot be negative'],
    },
    marketplaceFeePercent: {
      type: Number,
      min: [0, 'Marketplace fee cannot be negative'],
      max: [100, 'Marketplace fee cannot exceed 100%'],
    },
    stock: {
      type: Number,
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    sku: {
      type: String,
      trim: true,
      default: '',
    },
    productIdentifiers: {
      type: Schema.Types.Mixed,
      default: {},
    },
    attributes: {
      type: Schema.Types.Mixed,
      default: {},
    },
    originalImageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    generatedTitle: {
      type: String,
      trim: true,
      default: '',
    },
    generatedDescription: {
      type: String,
      trim: true,
      default: '',
    },
    generatedFeatures: {
      type: [String],
      default: [],
    },
    generatedKeywords: {
      type: [String],
      default: [],
    },
    missingInformation: {
      type: [String],
      default: [],
    },
    analysisResult: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    optimizationResult: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    pricingRecommendation: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    approvedAt: {
      type: Date,
    },
    auditLog: {
      type: [
        {
          action: { type: String, required: true },
          status: { type: String, required: true },
          note: { type: String, default: '' },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    status: {
      type: String,
      enum: [
        'draft',
        'analyzing',
        'needs_information',
        'generated',
        'approved',
        'publishing',
        'published',
        'publication_failed',
        'rejected',
        'archived',
      ],
      default: 'draft',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for efficient seller filtering and searching
productSchema.index({ sellerId: 1, status: 1, createdAt: -1 });
productSchema.index({ sellerId: 1, generatedTitle: 'text', productNameOriginal: 'text' });

export const Product = mongoose.model<IProduct>('Product', productSchema);
