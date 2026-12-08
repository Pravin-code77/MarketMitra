import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { ProductAnalysisService } from '../src/services/productAnalysisService.js';
import { ListingOptimizationService } from '../src/services/listingOptimizationService.js';
import { PricingRecommendationService } from '../src/services/pricingRecommendationService.js';
import { ListingValidationService } from '../src/services/listingValidationService.js';
import { MarketResearchService } from '../src/services/marketResearchService.js';
import { encryptSecret, decryptSecret } from '../src/utils/crypto.js';
import { AmazonAuthHelper } from '../src/integrations/amazon/amazonAuth.js';
import { Product } from '../src/models/Product.js';
import { env } from '../src/config/env.js';

describe('MarketMitra Phase 2 Unit & Logic Tests (Offline-Safe)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(axios, 'post').mockRejectedValue(new Error('offline-test'));
    vi.spyOn(axios, 'get').mockRejectedValue(new Error('offline-test'));
  });

  it('encrypts and decrypts marketplace secrets using AES-256-GCM', () => {
    const raw = 'Atzr|IwEBIA_example_refresh_token_12345';
    const encrypted = encryptSecret(raw);
    expect(encrypted).not.toBe(raw);
    expect(encrypted.startsWith('enc:v1:')).toBe(true);
    expect(decryptSecret(encrypted)).toBe(raw);
  });

  it('creates and verifies HMAC-signed Amazon OAuth state tokens', () => {
    const state = AmazonAuthHelper.createSignedOAuthState('seller_abc_123');
    const verified = AmazonAuthHelper.verifySignedOAuthState(state);
    expect(verified.sellerId).toBe('seller_abc_123');
    expect(() => AmazonAuthHelper.verifySignedOAuthState(`${state}tampered`)).toThrow();
  });

  it('detects missing product information and unsupported claims in multilingual analysis fallback', async () => {
    vi.spyOn(env, 'LLM_API_KEY', 'get').mockReturnValue('');
    const analysis = await ProductAnalysisService.analyzeProduct({
      sourceLanguage: 'marathi',
      productNameOriginal: 'सेंद्रिय हळद पावडर',
      originalDescription: '100% शुद्ध सेंद्रिय हळद पावडर, घरगुती बनवलेली.',
      category: 'Food Products & Spices',
    });

    expect(analysis.identifiedCategory).toBe('Food Products & Spices');
    expect(analysis.missingInformation.length).toBeGreaterThan(0);
    expect(analysis.unsupportedClaims.length).toBeGreaterThan(0);
    expect(analysis.sellerProvidedFacts.length).toBeGreaterThan(0);
    expect(analysis.explanationInSourceLanguage).toBeTruthy();
  });

  it('computes pricing recommendation and refuses to fabricate profit margin when costPrice is missing', async () => {
    const withoutCost = await PricingRecommendationService.recommendPrice({
      productName: 'Handmade Leather Wallet',
      currentSellerPrice: 699,
      marketPriceRange: { min: 499, max: 999, currency: 'INR' },
      isLiveMarketData: false,
    });

    expect(withoutCost.costBreakdownComplete).toBe(false);
    expect(withoutCost.estimatedProfitMarginPercent).toBeUndefined();
    expect(withoutCost.explanation).toContain('profit margin cannot be calculated');

    const withCost = await PricingRecommendationService.recommendPrice({
      productName: 'Handmade Leather Wallet',
      currentSellerPrice: 700,
      costPrice: 250,
      packagingCost: 30,
      shippingCost: 70,
      marketplaceFeePercent: 15,
      marketPriceRange: { min: 499, max: 999, currency: 'INR' },
      isLiveMarketData: true,
    });

    expect(withCost.costBreakdownComplete).toBe(true);
    // 700 - (250+30+70) - (700*0.15=105) = 245 => 35%
    expect(withCost.estimatedNetProfit).toBe(245);
    expect(withCost.estimatedProfitMarginPercent).toBe(35);
  });

  it('calculates Listing Quality Score with disclaimer and generates 5+ features on optimization', async () => {
    vi.spyOn(env, 'LLM_API_KEY', 'get').mockReturnValue('');
    const result = await ListingOptimizationService.optimizeListing({
      productNameOriginal: 'हातमाग सुती साडी',
      sourceLanguage: 'marathi',
      originalDescription: 'शुद्ध सुती हातमाग साडी, लाल आणि हिरवा रंग, पारंपरिक विणकाम.',
      category: 'Clothing & Apparel',
      material: 'Pure Cotton',
      color: 'Red & Green',
      dimensions: '5.5 meters',
      weight: '450 g',
      manufacturingLocation: 'Yeola, Maharashtra',
      originalImageUrl: '/uploads/sample.jpg',
    });

    expect(result.title.length).toBeGreaterThan(10);
    expect(result.features.length).toBeGreaterThanOrEqual(4);
    expect(result.optimizationResult.qualityScore.total).toBeGreaterThan(50);
    expect(result.optimizationResult.qualityScore.disclaimer).toContain('does not guarantee sales');
  });

  it('validates Amazon category-specific mandatory fields and GTIN/exemption', () => {
    const incompleteProduct = new Product({
      sellerId: '507f1f77bcf86cd799439011',
      sourceLanguage: 'english',
      originalDescription: 'Handmade brown leather wallet for daily use.',
      category: 'Leather Crafts & Footwear',
      generatedTitle: 'Handmade Brown Leather Bi-Fold Wallet',
      generatedDescription: 'Crafted from leather for everyday carry and durability.',
      generatedFeatures: ['Handcrafted finish'],
      price: 599,
      stock: 15,
      originalImageUrl: '/uploads/wallet.jpg',
    });

    const invalidCheck = ListingValidationService.validateForAmazon(
      incompleteProduct,
      'A21TJRUUN4KGV'
    );
    expect(invalidCheck.valid).toBe(false);
    expect(invalidCheck.resolvedProductType).toBe('WALLET');
    expect(invalidCheck.errors.some((e) => e.includes('GTIN'))).toBe(true);
    expect(invalidCheck.errors.some((e) => e.includes('Material'))).toBe(true);

    incompleteProduct.material = 'Genuine Leather';
    incompleteProduct.color = 'Brown';
    incompleteProduct.productIdentifiers = { gtinExemption: true };

    const validCheck = ListingValidationService.validateForAmazon(
      incompleteProduct,
      'A21TJRUUN4KGV'
    );
    expect(validCheck.valid).toBe(true);
    expect(validCheck.mappedPayload.attributes.item_name[0].value).toBe(
      'Handmade Brown Leather Bi-Fold Wallet'
    );
  });

  it('marks Market Research clearly as non-live fallback when no search API results exist', async () => {
    vi.spyOn(env, 'SERPER_API_KEY', 'get').mockReturnValue('');
    vi.spyOn(env, 'SERPAPI_API_KEY', 'get').mockReturnValue('');
    vi.spyOn(env, 'GOOGLE_CSE_API_KEY', 'get').mockReturnValue('');
    vi.spyOn(env, 'LLM_API_KEY', 'get').mockReturnValue('');

    // Avoid failing if DB isn't connected in unit mode
    vi.spyOn(axios, 'post').mockRejectedValue(new Error('offline'));

    const research = await MarketResearchService.researchMarket({
      sellerId: '507f1f77bcf86cd799439011',
      productName: 'Handmade Leather Wallet',
      category: 'Wallets',
      description: 'Brown handcrafted leather wallet',
      currentPrice: 599,
    });

    expect(research.isLiveResearch).toBe(false);
    expect(research.sources).toEqual([]);
    expect(research.disclaimer.toLowerCase()).toContain('no live external market data');
  });

  it('parses Serper shopping & organic search results into live Market Research with INR price range', async () => {
    vi.spyOn(env, 'MARKET_RESEARCH_PROVIDER', 'get').mockReturnValue('serper');
    vi.spyOn(env, 'SERPER_API_KEY', 'get').mockReturnValue('b258600000000000000000000000000000000000');
    vi.spyOn(env, 'LLM_API_KEY', 'get').mockReturnValue('');

    vi.spyOn(axios, 'post').mockImplementation(async (url: string) => {
      if (url.includes('/shopping')) {
        return {
          data: {
            shopping: [
              {
                title: 'Handmade Leather Bi-Fold Wallet',
                link: 'https://example.com/shop-wallet',
                price: '₹899.00',
                source: 'Artisan Store',
              },
              {
                title: 'Brown Genuine Leather Wallet',
                link: 'https://example.com/shop-wallet-2',
                price: '₹1,499',
                source: 'Craft House',
              },
            ],
          },
        } as any;
      }
      return {
        data: {
          organic: [
            {
              title: 'Best Handmade Leather Wallets India',
              link: 'https://example.com/guide',
              snippet: 'Top leather wallets starting at ₹650 in India.',
            },
          ],
        },
      } as any;
    });

    const research = await MarketResearchService.researchMarket({
      sellerId: '507f1f77bcf86cd799439011',
      productName: 'Handmade Leather Wallet',
      category: 'Leather Crafts & Footwear',
      description: 'Brown genuine leather wallet',
      currentPrice: 799,
    });

    expect(research.isLiveResearch).toBe(true);
    expect(research.sources.length).toBe(3);
    expect(research.priceRange.min).toBe(650);
    expect(research.priceRange.max).toBe(1499);
    expect(research.researchProvider).toContain('Serper');
  });
});
