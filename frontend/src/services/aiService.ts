import { api } from './api.js';
import {
  AIGeneratedListing,
  ApiResponse,
  MarketResearchReport,
  OptimizeListingResponse,
  PricingRecommendation,
  ProductAnalysisResult,
  SourceLanguage,
} from '../types/index.js';

export interface GenerateListingPayload {
  productNameOriginal?: string;
  sourceLanguage: SourceLanguage;
  originalDescription: string;
  category?: string;
  brand?: string;
  attributes?: Record<string, any>;
}

export interface AnalyzeProductPayload extends GenerateListingPayload {
  productId?: string;
  material?: string;
  dimensions?: string;
  weight?: string;
  color?: string;
  manufacturingLocation?: string;
  price?: number;
  stock?: number;
  additionalInfo?: string;
  originalImageUrl?: string;
}

export interface MarketResearchPayload {
  productId?: string;
  productName: string;
  category?: string;
  description: string;
  material?: string;
  brand?: string;
  currentPrice?: number;
  marketplaceTarget?: string;
  sourceLanguage?: SourceLanguage;
}

export interface OptimizeListingPayload extends AnalyzeProductPayload {
  analysisResult?: ProductAnalysisResult;
  marketResearch?: MarketResearchReport;
  regenerateTarget?: 'all' | 'title' | 'description' | 'keywords';
  existingTitle?: string;
  existingDescription?: string;
}

export interface RecommendPricePayload {
  productId?: string;
  productName: string;
  category?: string;
  currentSellerPrice?: number;
  costPrice?: number;
  packagingCost?: number;
  shippingCost?: number;
  marketplaceFeePercent?: number;
  marketPriceRange?: {
    min: number;
    max: number;
    average?: number;
    currency?: string;
  };
  isLiveMarketData?: boolean;
  sourceLanguage?: SourceLanguage;
}

export interface UploadImageResponse {
  url: string;
  filename: string;
  size: number;
}

export interface TranscribeResponse {
  transcript: string;
  detectedLanguage: string;
  provider: string;
}

export const aiService = {
  async generateListing(payload: GenerateListingPayload): Promise<AIGeneratedListing> {
    const res = await api.post<ApiResponse<AIGeneratedListing>>('/ai/generate-listing', payload);
    return res.data.data;
  },

  async analyzeProduct(payload: AnalyzeProductPayload): Promise<ProductAnalysisResult> {
    const res = await api.post<ApiResponse<ProductAnalysisResult>>('/ai/analyze-product', payload, {
      timeout: 45000,
    });
    return res.data.data;
  },

  async conductMarketResearch(payload: MarketResearchPayload): Promise<MarketResearchReport> {
    const res = await api.post<ApiResponse<MarketResearchReport>>('/ai/market-research', payload, {
      timeout: 45000,
    });
    return res.data.data;
  },

  async optimizeListing(payload: OptimizeListingPayload): Promise<OptimizeListingResponse> {
    const res = await api.post<ApiResponse<OptimizeListingResponse>>('/ai/optimize-listing', payload, {
      timeout: 45000,
    });
    return res.data.data;
  },

  async recommendPrice(payload: RecommendPricePayload): Promise<PricingRecommendation> {
    const res = await api.post<ApiResponse<PricingRecommendation>>('/ai/recommend-price', payload);
    return res.data.data;
  },

  async transcribeAudio(audioBlob: Blob, sourceLanguage: SourceLanguage): Promise<TranscribeResponse> {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'seller-recording.webm');
    formData.append('sourceLanguage', sourceLanguage);

    const res = await api.post<ApiResponse<TranscribeResponse>>('/ai/transcribe', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 60000,
    });
    return res.data.data;
  },

  async uploadProductImage(file: File): Promise<UploadImageResponse> {
    const formData = new FormData();
    formData.append('image', file);

    const res = await api.post<ApiResponse<UploadImageResponse>>('/images/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data.data;
  },

  async getHealthStatus(): Promise<any> {
    const res = await api.get('/health');
    return res.data;
  },
};
