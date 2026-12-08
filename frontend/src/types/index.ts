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

export interface User {
  id: string;
  name: string;
  email: string;
  businessName?: string;
  phone?: string;
  createdAt: string;
}

export interface ProductIdentifiers {
  gtin?: string;
  upc?: string;
  ean?: string;
  gtinExemption?: boolean;
  exemptionReason?: string;
}

export interface ProductAnalysisResult {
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
  analyzedAt?: string;
}

export interface ResearchSource {
  title: string;
  url: string;
  snippet?: string;
  priceText?: string;
  retrievedAt: string;
}

export interface MarketResearchReport {
  researchId?: string;
  queryUsed: string;
  marketplaceTarget: string;
  isLiveResearch: boolean;
  researchProvider: string;
  sources: ResearchSource[];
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
  researchedAt: string;
}

export interface ProductQualityScore {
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

export interface ProductOptimizationResult {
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
  qualityScore: ProductQualityScore;
  explanationInSourceLanguage?: string;
  providerUsed?: string;
  isMock?: boolean;
  optimizedAt?: string;
}

export interface PricingRecommendation {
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
  calculatedAt?: string;
}

export type SupportedMarketplace = 'amazon' | 'flipkart' | 'meesho' | 'shopify';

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

export interface MarketplaceAccount {
  _id: string;
  sellerId: string;
  marketplace: SupportedMarketplace;
  region: string;
  marketplaceId: string;
  externalSellerId: string;
  accountLabel: string;
  status: 'connected' | 'disconnected' | 'expired' | 'sandbox';
  isSandbox: boolean;
  lastVerifiedAt?: string;
  metadata?: Record<string, any>;
}

export interface MarketplaceListing {
  _id: string;
  productId: any;
  sellerId: string;
  marketplaceAccountId: string;
  marketplace: SupportedMarketplace;
  sku: string;
  externalListingId?: string;
  status:
    | 'validating'
    | 'queued'
    | 'submitted'
    | 'processing'
    | 'published'
    | 'failed'
    | 'action_required';
  submissionId?: string;
  isSandbox: boolean;
  processingReport?: Record<string, any>;
  validationErrors: string[];
  errorDetails?: string;
  retryCount: number;
  lastSyncedAt?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  _id: string;
  sellerId: string;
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
  productIdentifiers?: ProductIdentifiers;
  attributes: Record<string, any>;
  originalImageUrl?: string;
  generatedTitle?: string;
  generatedDescription?: string;
  generatedFeatures: string[];
  generatedKeywords: string[];
  missingInformation: string[];
  analysisResult?: ProductAnalysisResult;
  optimizationResult?: ProductOptimizationResult;
  pricingRecommendation?: PricingRecommendation;
  latestResearch?: MarketResearchReport;
  marketplaceListings?: MarketplaceListing[];
  rejectionReason?: string;
  approvedAt?: string;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AIGeneratedListing {
  title: string;
  description: string;
  features: string[];
  keywords: string[];
  extractedAttributes: Record<string, string>;
  missingInformation: string[];
  providerUsed: string;
  isMock: boolean;
}

export interface OptimizeListingResponse {
  title: string;
  description: string;
  features: string[];
  keywords: string[];
  optimizationResult: ProductOptimizationResult;
  missingInformation: string[];
  providerUsed: string;
  isMock: boolean;
}

export interface DashboardStats {
  totalProducts: number;
  draftProducts: number;
  generatedProducts: number;
  approvedProducts: number;
  publishedProducts?: number;
  needsInfoProducts?: number;
  failedProducts?: number;
  connectedMarketplaces?: number;
  recentProducts: Product[];
  languageBreakdown: {
    marathi: number;
    hindi: number;
    english: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  pages: number;
}
