import { IPricingRecommendation, SourceLanguage } from '../models/Product.js';
import { callStructuredLLM } from './llmJsonHelper.js';

export interface PricingInput {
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

const DEFAULT_INDICATIVE_FEE_PERCENT = 15;

export class PricingRecommendationService {
  public static async recommendPrice(input: PricingInput): Promise<IPricingRecommendation> {
    const currentSellerPrice =
      typeof input.currentSellerPrice === 'number' && input.currentSellerPrice > 0
        ? input.currentSellerPrice
        : undefined;

    const costPrice =
      typeof input.costPrice === 'number' && input.costPrice >= 0 ? input.costPrice : undefined;
    const packagingCost =
      typeof input.packagingCost === 'number' && input.packagingCost >= 0
        ? input.packagingCost
        : 0;
    const shippingCost =
      typeof input.shippingCost === 'number' && input.shippingCost >= 0
        ? input.shippingCost
        : 0;

    const feePercent =
      typeof input.marketplaceFeePercent === 'number' && input.marketplaceFeePercent >= 0
        ? input.marketplaceFeePercent
        : DEFAULT_INDICATIVE_FEE_PERCENT;

    const feeWasAssumed = input.marketplaceFeePercent === undefined;

    // Determine market price range
    let marketMin = input.marketPriceRange?.min && input.marketPriceRange.min > 0
      ? input.marketPriceRange.min
      : 0;
    let marketMax = input.marketPriceRange?.max && input.marketPriceRange.max > 0
      ? input.marketPriceRange.max
      : 0;

    if (!marketMin || !marketMax) {
      if (currentSellerPrice) {
        marketMin = Math.round(currentSellerPrice * 0.85);
        marketMax = Math.round(currentSellerPrice * 1.25);
      } else if (costPrice !== undefined) {
        marketMin = Math.round((costPrice + packagingCost + shippingCost) * 1.35);
        marketMax = Math.round((costPrice + packagingCost + shippingCost) * 2.0);
      } else {
        marketMin = 299;
        marketMax = 999;
      }
    }

    const marketMid = Math.round((marketMin + marketMax) / 2);
    const costBreakdownComplete = costPrice !== undefined;

    // Calculate profit margin ONLY when costPrice is provided
    let suggestedCompetitivePrice: number | undefined = marketMid;
    let estimatedNetProfit: number | undefined;
    let estimatedProfitMarginPercent: number | undefined;

    if (costBreakdownComplete && costPrice !== undefined) {
      const totalDirectCost = costPrice + packagingCost + shippingCost;
      // Ensure suggested price achieves at least a healthy ~20% margin after marketplace fee if marketMid is too low
      const feeFactor = Math.max(0.1, 1 - feePercent / 100);
      const breakEvenPrice = Math.ceil(totalDirectCost / feeFactor);
      const healthyFloorPrice = Math.ceil((totalDirectCost * 1.2) / feeFactor);

      suggestedCompetitivePrice = Math.max(
        healthyFloorPrice,
        Math.min(marketMax, Math.max(marketMin, marketMid))
      );

      const referencePrice = currentSellerPrice || suggestedCompetitivePrice;
      const feeAmount = referencePrice * (feePercent / 100);
      estimatedNetProfit = Number((referencePrice - totalDirectCost - feeAmount).toFixed(2));
      estimatedProfitMarginPercent =
        referencePrice > 0
          ? Number(((estimatedNetProfit / referencePrice) * 100).toFixed(1))
          : 0;

      if (referencePrice < breakEvenPrice) {
        suggestedCompetitivePrice = Math.max(suggestedCompetitivePrice, healthyFloorPrice);
      }
    } else if (currentSellerPrice) {
      suggestedCompetitivePrice = Math.min(marketMax, Math.max(marketMin, currentSellerPrice));
    }

    // Build clear, transparent explanation
    let explanation = '';
    if (!costBreakdownComplete) {
      explanation =
        'Manufacturing/cost price was not provided, so an accurate profit margin cannot be calculated. ' +
        (input.isLiveMarketData
          ? `Based on retrieved market listings (INR ${marketMin} - INR ${marketMax}), a competitive market midpoint is around INR ${suggestedCompetitivePrice}. `
          : `Using an indicative market estimate (INR ${marketMin} - INR ${marketMax}), a reference price is around INR ${suggestedCompetitivePrice}. `) +
        'Add your manufacturing, packaging, and shipping costs to unlock exact profit margin estimates. Your selling price will never be changed automatically.';
    } else {
      const totalDirectCost = (costPrice || 0) + packagingCost + shippingCost;
      const refPrice = currentSellerPrice || suggestedCompetitivePrice || 0;
      explanation =
        `With direct costs of INR ${totalDirectCost.toFixed(2)} (product + packaging + shipping) and a ${feePercent}% marketplace fee${feeWasAssumed ? ' (indicative estimate)' : ''}, ` +
        `at INR ${refPrice} your estimated net profit is INR ${estimatedNetProfit} (${estimatedProfitMarginPercent}% margin). ` +
        `Market range is INR ${marketMin} - INR ${marketMax}${input.isLiveMarketData ? ' (from retrieved search listings)' : ' (indicative estimate)'}. ` +
        'Any pricing update requires your explicit approval.';
    }

    // Optionally enrich explanation with LLM if available (never alters computed math)
    try {
      const lang = input.sourceLanguage || 'english';
      if (lang !== 'english') {
        const { data } = await callStructuredLLM({
          systemPrompt: `Translate/summarize this pricing explanation clearly for an Indian seller in ${lang === 'marathi' ? 'Marathi (मराठी)' : 'Hindi (हिन्दी)'} without changing any numbers. Return JSON: { "explanation": "string" }`,
          userPrompt: explanation,
          temperature: 0.1,
          maxTokens: 400,
        });
        if (data?.explanation) {
          explanation = `${explanation}\n\n[${lang.toUpperCase()}]: ${String(data.explanation)}`;
        }
      }
    } catch {
      // Keep deterministic English explanation cleanly
    }

    return {
      currentSellerPrice,
      marketPriceRange: {
        min: marketMin,
        max: marketMax,
        currency: 'INR',
      },
      suggestedCompetitivePrice,
      estimatedProfitMarginPercent,
      estimatedNetProfit,
      costBreakdownComplete,
      explanation,
      isEstimate: !input.isLiveMarketData || feeWasAssumed || !costBreakdownComplete,
      calculatedAt: new Date(),
    };
  }
}

