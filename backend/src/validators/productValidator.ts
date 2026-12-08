import { z } from 'zod';

export const sourceLanguageEnum = z.enum(['marathi', 'hindi', 'english']);
export const productStatusEnum = z.enum([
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
]);

export const productIdentifiersSchema = z
  .object({
    gtin: z.string().optional().default(''),
    upc: z.string().optional().default(''),
    ean: z.string().optional().default(''),
    gtinExemption: z.boolean().optional().default(false),
    exemptionReason: z.string().optional().default(''),
  })
  .optional();

export const generateListingSchema = z.object({
  productNameOriginal: z.string().optional().default(''),
  sourceLanguage: sourceLanguageEnum,
  originalDescription: z
    .string()
    .min(3, 'Original description must be at least 3 characters long'),
  category: z.string().optional().default('General'),
  brand: z.string().optional().default(''),
  attributes: z.record(z.any()).optional().default({}),
});

export const analyzeProductSchema = z.object({
  productId: z.string().optional(),
  productNameOriginal: z.string().optional().default(''),
  sourceLanguage: sourceLanguageEnum,
  originalDescription: z
    .string()
    .min(3, 'Original description must be at least 3 characters long'),
  category: z.string().optional().default('General'),
  brand: z.string().optional().default(''),
  material: z.string().optional().default(''),
  dimensions: z.string().optional().default(''),
  weight: z.string().optional().default(''),
  color: z.string().optional().default(''),
  manufacturingLocation: z.string().optional().default(''),
  price: z.number().nonnegative().optional(),
  stock: z.number().int().nonnegative().optional(),
  additionalInfo: z.string().optional().default(''),
  attributes: z.record(z.any()).optional().default({}),
  originalImageUrl: z.string().optional().default(''),
});

export const marketResearchSchema = z.object({
  productId: z.string().optional(),
  productName: z.string().min(1, 'Product name or title is required for market research'),
  category: z.string().optional().default('General'),
  description: z.string().min(3, 'Description is required for market research'),
  material: z.string().optional().default(''),
  brand: z.string().optional().default(''),
  currentPrice: z.number().nonnegative().optional(),
  marketplaceTarget: z.string().optional().default('Amazon.in'),
  sourceLanguage: sourceLanguageEnum.optional().default('english'),
});

export const optimizeListingSchema = z.object({
  productId: z.string().optional(),
  productNameOriginal: z.string().optional().default(''),
  sourceLanguage: sourceLanguageEnum,
  originalDescription: z.string().min(3, 'Original description is required'),
  category: z.string().optional().default('General'),
  brand: z.string().optional().default(''),
  material: z.string().optional().default(''),
  dimensions: z.string().optional().default(''),
  weight: z.string().optional().default(''),
  color: z.string().optional().default(''),
  manufacturingLocation: z.string().optional().default(''),
  additionalInfo: z.string().optional().default(''),
  originalImageUrl: z.string().optional().default(''),
  attributes: z.record(z.any()).optional().default({}),
  analysisResult: z.any().optional(),
  marketResearch: z.any().optional(),
  regenerateTarget: z.enum(['all', 'title', 'description', 'keywords']).optional().default('all'),
  existingTitle: z.string().optional(),
  existingDescription: z.string().optional(),
});

export const recommendPriceSchema = z.object({
  productId: z.string().optional(),
  productName: z.string().min(1, 'Product name is required'),
  category: z.string().optional().default('General'),
  currentSellerPrice: z.number().nonnegative().optional(),
  costPrice: z.number().nonnegative().optional(),
  packagingCost: z.number().nonnegative().optional(),
  shippingCost: z.number().nonnegative().optional(),
  marketplaceFeePercent: z.number().min(0).max(100).optional(),
  marketPriceRange: z
    .object({
      min: z.number().nonnegative(),
      max: z.number().nonnegative(),
      average: z.number().nonnegative().optional(),
      currency: z.string().optional(),
    })
    .optional(),
  isLiveMarketData: z.boolean().optional().default(false),
  sourceLanguage: sourceLanguageEnum.optional().default('english'),
});

export const createProductSchema = z.object({
  productNameOriginal: z.string().optional().default(''),
  sourceLanguage: sourceLanguageEnum,
  originalDescription: z.string().min(1, 'Original description is required'),
  category: z.string().optional().default('General'),
  brand: z.string().optional().default(''),
  material: z.string().optional().default(''),
  dimensions: z.string().optional().default(''),
  weight: z.string().optional().default(''),
  color: z.string().optional().default(''),
  manufacturingLocation: z.string().optional().default(''),
  additionalInfo: z.string().optional().default(''),
  price: z.number().nonnegative().optional(),
  costPrice: z.number().nonnegative().optional(),
  packagingCost: z.number().nonnegative().optional(),
  shippingCost: z.number().nonnegative().optional(),
  marketplaceFeePercent: z.number().min(0).max(100).optional(),
  stock: z.number().int().nonnegative().optional().default(0),
  sku: z.string().optional().default(''),
  productIdentifiers: productIdentifiersSchema,
  attributes: z.record(z.any()).optional().default({}),
  originalImageUrl: z.string().optional().default(''),
  generatedTitle: z.string().optional().default(''),
  generatedDescription: z.string().optional().default(''),
  generatedFeatures: z.array(z.string()).optional().default([]),
  generatedKeywords: z.array(z.string()).optional().default([]),
  missingInformation: z.array(z.string()).optional().default([]),
  analysisResult: z.any().optional(),
  optimizationResult: z.any().optional(),
  pricingRecommendation: z.any().optional(),
  rejectionReason: z.string().optional().default(''),
  status: productStatusEnum.optional().default('draft'),
});

export const updateProductSchema = createProductSchema.partial();

export const approveProductSchema = z.object({
  generatedTitle: z.string().min(3).optional(),
  generatedDescription: z.string().min(10).optional(),
  generatedFeatures: z.array(z.string()).optional(),
  generatedKeywords: z.array(z.string()).optional(),
  category: z.string().optional(),
  brand: z.string().optional(),
  material: z.string().optional(),
  dimensions: z.string().optional(),
  weight: z.string().optional(),
  color: z.string().optional(),
  manufacturingLocation: z.string().optional(),
  price: z.number().nonnegative().optional(),
  stock: z.number().int().nonnegative().optional(),
  sku: z.string().optional(),
  productIdentifiers: productIdentifiersSchema,
  note: z.string().optional(),
});

export const rejectProductSchema = z.object({
  reason: z.string().min(3, 'Please provide a brief rejection reason').optional().default('Rejected by seller during review'),
});

export type GenerateListingInput = z.infer<typeof generateListingSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
