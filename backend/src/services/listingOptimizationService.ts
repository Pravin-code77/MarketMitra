import {
  IProductAnalysisResult,
  IProductOptimizationResult,
  IProductQualityScore,
  SourceLanguage,
} from '../models/Product.js';
import { callStructuredLLM } from './llmJsonHelper.js';
import { MarketResearchOutput } from './marketResearchService.js';
import { sanitizeText } from '../utils/retry.js';
import { LLMService } from './llmService.js';

export type RegenerateTarget = 'all' | 'title' | 'description' | 'keywords';

export interface OptimizeListingInput {
  productNameOriginal?: string;
  sourceLanguage: SourceLanguage;
  originalDescription: string;
  category?: string;
  brand?: string;
  material?: string;
  dimensions?: string;
  weight?: string;
  color?: string;
  manufacturingLocation?: string;
  additionalInfo?: string;
  originalImageUrl?: string;
  attributes?: Record<string, any>;
  analysisResult?: IProductAnalysisResult;
  marketResearch?: MarketResearchOutput;
  regenerateTarget?: RegenerateTarget;
  existingTitle?: string;
  existingDescription?: string;
}

export interface OptimizeListingOutput {
  title: string;
  description: string;
  features: string[];
  keywords: string[];
  optimizationResult: IProductOptimizationResult;
  missingInformation: string[];
  providerUsed: string;
  isMock: boolean;
}

export class ListingOptimizationService {
  public static async optimizeListing(
    input: OptimizeListingInput
  ): Promise<OptimizeListingOutput> {
    const cleanDesc = sanitizeText(input.originalDescription);
    const cleanName = sanitizeText(input.productNameOriginal || '');
    const target: RegenerateTarget = input.regenerateTarget || 'all';

    const systemPrompt = `You are MarketMitra's E-Commerce Listing Optimization Engine for Indian sellers publishing to marketplaces like Amazon.in.

RULES:
1. Write the listing (title, description, features, keywords) in clear, professional, customer-focused English.
2. NEVER invent specifications (dimensions, weights, certifications, materials) not present in seller input or verified analysis.
3. No keyword stuffing in titles (keep titles natural, readable, under 180 characters).
4. Generate 5 to 8 concise, benefit-oriented bullet features based ONLY on verified facts.
5. Categorize keywords into primaryKeywords, secondaryKeywords, longTailKeywords, and relatedSearchPhrases.
6. Provide actionable marketingImprovements (presentation, additionalPhotos, missingSpecs, packaging, differentiation).
7. Provide "explanationInSourceLanguage" in ${input.sourceLanguage === 'marathi' ? 'Marathi (मराठी)' : input.sourceLanguage === 'hindi' ? 'Hindi (हिन्दी)' : 'English'} explaining what was optimized and why.

Return ONLY valid JSON:
{
  "title": "string",
  "description": "string (2-3 well-formatted paragraphs)",
  "features": ["string (5-8 items)"],
  "recommendedCategory": "string",
  "primaryKeywords": ["string"],
  "secondaryKeywords": ["string"],
  "longTailKeywords": ["string"],
  "relatedSearchPhrases": ["string"],
  "marketingImprovements": {
    "presentation": ["string"],
    "additionalPhotos": ["string"],
    "missingSpecs": ["string"],
    "packaging": ["string"],
    "differentiation": ["string"]
  },
  "missingInformation": ["string"],
  "explanationInSourceLanguage": "string"
}`;

    const researchSummary = input.marketResearch
      ? `Market Research (${input.marketResearch.isLiveResearch ? 'Live' : 'AI Estimate'}):
- Overview: ${input.marketResearch.marketOverview}
- Recommended Keywords: ${input.marketResearch.recommendedKeywords.join(', ')}
- Popular Features: ${input.marketResearch.popularFeatures.join(', ')}
- Positioning: ${input.marketResearch.suggestedPositioning}`
      : 'No prior market research attached.';

    const analysisSummary = input.analysisResult
      ? `Product Intelligence Analysis:
- Identified Category: ${input.analysisResult.identifiedCategory}
- Seller Facts: ${input.analysisResult.sellerProvidedFacts.join('; ')}
- Image Observations: ${input.analysisResult.imageObservedCharacteristics.join('; ')}
- Missing Info: ${input.analysisResult.missingInformation.join('; ')}
- Unsupported Claims to avoid repeating unverified: ${input.analysisResult.unsupportedClaims.join('; ')}`
      : 'No prior analysis attached.';

    const userPrompt = `Regeneration Scope: ${target}
Seller Language: ${input.sourceLanguage}
Product Name: ${cleanName || 'Not specified'}
Category: ${input.category || 'General'}
Brand: ${input.brand || 'Unbranded / Local Artisan'}
Material: ${input.material || 'Not specified'}
Dimensions: ${input.dimensions || 'Not specified'}
Weight: ${input.weight || 'Not specified'}
Color: ${input.color || 'Not specified'}
Origin: ${input.manufacturingLocation || 'Not specified'}
Original Description: ${cleanDesc}
Additional Info: ${input.additionalInfo || 'None'}
Attributes: ${JSON.stringify(input.attributes || {})}

${analysisSummary}

${researchSummary}

${input.existingTitle && target !== 'all' && target !== 'title' ? `Keep or refine closely from existing title: ${input.existingTitle}` : ''}
${input.existingDescription && target !== 'all' && target !== 'description' ? `Keep or refine closely from existing description: ${input.existingDescription}` : ''}`;

    try {
      const { data, providerUsed } = await callStructuredLLM({
        systemPrompt,
        userPrompt,
        temperature: target === 'all' ? 0.3 : 0.45,
      });

      const title = String(data.title || input.existingTitle || cleanName || 'Handcrafted Indian Product').trim();
      const description = String(data.description || input.existingDescription || cleanDesc).trim();
      const features: string[] = Array.isArray(data.features)
        ? data.features.map(String).slice(0, 8)
        : [];
      const primaryKeywords: string[] = Array.isArray(data.primaryKeywords)
        ? data.primaryKeywords.map(String)
        : [];
      const secondaryKeywords: string[] = Array.isArray(data.secondaryKeywords)
        ? data.secondaryKeywords.map(String)
        : [];
      const longTailKeywords: string[] = Array.isArray(data.longTailKeywords)
        ? data.longTailKeywords.map(String)
        : [];
      const relatedSearchPhrases: string[] = Array.isArray(data.relatedSearchPhrases)
        ? data.relatedSearchPhrases.map(String)
        : [];

      const flatKeywords = Array.from(
        new Set([
          ...primaryKeywords,
          ...secondaryKeywords,
          ...longTailKeywords,
          ...relatedSearchPhrases,
        ])
      ).slice(0, 18);

      const recommendedCategory = String(
        data.recommendedCategory || input.analysisResult?.identifiedCategory || input.category || 'General'
      );

      const missingInformation: string[] = Array.isArray(data.missingInformation)
        ? data.missingInformation.map(String)
        : input.analysisResult?.missingInformation || [];

      const qualityScore = this.computeQualityScore({
        title,
        description,
        features,
        keywords: flatKeywords,
        hasImage: Boolean(input.originalImageUrl),
        category: recommendedCategory,
        input,
      });

      const optimizationResult: IProductOptimizationResult = {
        recommendedCategory,
        primaryKeywords,
        secondaryKeywords,
        longTailKeywords,
        relatedSearchPhrases,
        marketingImprovements: {
          presentation: Array.isArray(data.marketingImprovements?.presentation)
            ? data.marketingImprovements.presentation.map(String)
            : [],
          additionalPhotos: Array.isArray(data.marketingImprovements?.additionalPhotos)
            ? data.marketingImprovements.additionalPhotos.map(String)
            : [],
          missingSpecs: Array.isArray(data.marketingImprovements?.missingSpecs)
            ? data.marketingImprovements.missingSpecs.map(String)
            : missingInformation,
          packaging: Array.isArray(data.marketingImprovements?.packaging)
            ? data.marketingImprovements.packaging.map(String)
            : [],
          differentiation: Array.isArray(data.marketingImprovements?.differentiation)
            ? data.marketingImprovements.differentiation.map(String)
            : [],
        },
        qualityScore,
        explanationInSourceLanguage: String(data.explanationInSourceLanguage || ''),
        providerUsed,
        isMock: false,
        optimizedAt: new Date(),
      };

      return {
        title,
        description,
        features,
        keywords: flatKeywords,
        optimizationResult,
        missingInformation,
        providerUsed,
        isMock: false,
      };
    } catch (err: any) {
      console.warn(
        '[ListingOptimizationService] LLM optimization failed, using fallback:',
        err?.response?.data || err.message
      );
      return this.buildFallbackOptimization(input);
    }
  }

  private static async buildFallbackOptimization(
    input: OptimizeListingInput
  ): Promise<OptimizeListingOutput> {
    const base = await LLMService.generateProductListing({
      productNameOriginal: input.productNameOriginal,
      sourceLanguage: input.sourceLanguage,
      originalDescription: input.originalDescription,
      category: input.category,
      brand: input.brand,
      attributes: {
        ...(input.attributes || {}),
        ...(input.material ? { material: input.material } : {}),
        ...(input.dimensions ? { dimensions: input.dimensions } : {}),
        ...(input.weight ? { weight: input.weight } : {}),
        ...(input.color ? { color: input.color } : {}),
      },
    });

    const features = [...base.features];
    if (input.material && features.length < 6) {
      features.push(`Material: ${input.material} (seller-provided)`);
    }
    if (input.dimensions && features.length < 7) {
      features.push(`Dimensions: ${input.dimensions}`);
    }
    if (input.manufacturingLocation && features.length < 8) {
      features.push(`Crafted in ${input.manufacturingLocation}`);
    }

    const researchKeywords = input.marketResearch?.recommendedKeywords || [];
    const primaryKeywords = Array.from(new Set([...base.keywords.slice(0, 4), ...researchKeywords.slice(0, 3)]));
    const secondaryKeywords = base.keywords.slice(4);
    const longTailKeywords = [
      `${primaryKeywords[0] || input.category || 'product'} made in India`,
      `handmade ${input.category || 'artisan product'} online`,
    ];
    const relatedSearchPhrases = input.marketResearch?.relatedSearchTerms || [
      `buy ${primaryKeywords[0] || 'handicraft'} India`,
    ];
    const flatKeywords = Array.from(
      new Set([...primaryKeywords, ...secondaryKeywords, ...longTailKeywords, ...relatedSearchPhrases])
    );

    const recommendedCategory =
      input.analysisResult?.identifiedCategory || input.category || 'General';

    const missingInformation = Array.from(
      new Set([
        ...(input.analysisResult?.missingInformation || []),
        ...base.missingInformation,
      ])
    );

    const qualityScore = this.computeQualityScore({
      title: base.title,
      description: base.description,
      features,
      keywords: flatKeywords,
      hasImage: Boolean(input.originalImageUrl),
      category: recommendedCategory,
      input,
    });

    const langExplanation: Record<SourceLanguage, string> = {
      marathi: 'तुमच्या उत्पादनाची माहिती वापरून इंग्रजी शीर्षक, वैशिष्ट्ये, कीवर्ड आणि गुणवत्ता गुण तयार केले आहेत. कृपया सर्व तपशील तपासून मंजूर करा.',
      hindi: 'आपके उत्पाद के विवरण के आधार पर अंग्रेज़ी शीर्षक, मुख्य विशेषताएं, कीवर्ड और गुणवत्ता स्कोर तैयार किया गया है। कृपया समीक्षा करके स्वीकृत करें।',
      english: 'Generated an SEO-structured English title, verified bullet features, keyword clusters, and listing readiness score from your product details.',
    };

    const optimizationResult: IProductOptimizationResult = {
      recommendedCategory,
      primaryKeywords,
      secondaryKeywords,
      longTailKeywords,
      relatedSearchPhrases,
      marketingImprovements: {
        presentation: ['Lead with your clearest angle on a clean, well-lit neutral background.'],
        additionalPhotos: [
          'Front view on white/clean background',
          'Close-up showing material texture and craftsmanship',
          'Scale/size reference photo or dimensions overlay',
        ],
        missingSpecs: missingInformation,
        packaging: ['Mention protective packaging to reassure buyers during transit.'],
        differentiation: [
          input.manufacturingLocation
            ? `Highlight authentic regional origin (${input.manufacturingLocation}).`
            : 'Highlight artisan craftsmanship and genuine material origin.',
        ],
      },
      qualityScore,
      explanationInSourceLanguage: langExplanation[input.sourceLanguage],
      providerUsed: base.providerUsed,
      isMock: base.isMock,
      optimizedAt: new Date(),
    };

    return {
      title: base.title,
      description: base.description,
      features,
      keywords: flatKeywords,
      optimizationResult,
      missingInformation,
      providerUsed: base.providerUsed,
      isMock: base.isMock,
    };
  }

  public static computeQualityScore(params: {
    title: string;
    description: string;
    features: string[];
    keywords: string[];
    hasImage: boolean;
    category: string;
    input: OptimizeListingInput;
  }): IProductQualityScore {
    const { title, description, features, keywords, hasImage, category, input } = params;

    // 1. Title Quality (max 20)
    let titleQuality = 6;
    if (title.length >= 25 && title.length <= 180) titleQuality += 8;
    else if (title.length >= 12) titleQuality += 4;
    if (title.split(/\s+/).length >= 4) titleQuality += 6;
    titleQuality = Math.min(20, titleQuality);

    // 2. Description Quality (max 20)
    let descriptionQuality = 4;
    if (description.length >= 250) descriptionQuality += 10;
    else if (description.length >= 100) descriptionQuality += 6;
    if (features.length >= 5) descriptionQuality += 6;
    else if (features.length >= 3) descriptionQuality += 3;
    descriptionQuality = Math.min(20, descriptionQuality);

    // 3. Information Completeness (max 20)
    const specFields = [
      input.material,
      input.dimensions,
      input.weight,
      input.color,
      input.brand,
      input.manufacturingLocation,
    ].filter((v) => Boolean(v && String(v).trim()));
    const informationCompleteness = Math.min(20, 4 + specFields.length * 3);

    // 4. Keyword Relevance (max 15)
    let keywordRelevance = 3;
    if (keywords.length >= 8) keywordRelevance += 12;
    else if (keywords.length >= 4) keywordRelevance += 8;
    else if (keywords.length >= 1) keywordRelevance += 4;
    keywordRelevance = Math.min(15, keywordRelevance);

    // 5. Image Quality / Presence (max 15)
    const imageQuality = hasImage ? 12 : 2;

    // 6. Category Relevance (max 10)
    const categoryRelevance = category && category !== 'General' ? 10 : 5;

    const total = Math.min(
      100,
      titleQuality +
        descriptionQuality +
        informationCompleteness +
        keywordRelevance +
        imageQuality +
        categoryRelevance
    );

    const gaps: string[] = [];
    if (!hasImage) gaps.push('upload a clear product image');
    if (specFields.length < 4) gaps.push('add missing material, dimensions, weight, or origin');
    if (features.length < 5) gaps.push('include at least 5 verified bullet features');

    const explanation =
      gaps.length > 0
        ? `Listing scored ${total}/100 based on content structure and completeness. To improve readiness, ${gaps.join('; ')}.`
        : `Listing scored ${total}/100 with strong title structure, keyword coverage, and seller specifications.`;

    return {
      total,
      breakdown: {
        titleQuality,
        descriptionQuality,
        informationCompleteness,
        keywordRelevance,
        imageQuality,
        categoryRelevance,
      },
      explanation,
      disclaimer:
        'This readiness score reflects listing completeness and structure only; it is not an official marketplace ranking and does not guarantee sales.',
    };
  }
}

