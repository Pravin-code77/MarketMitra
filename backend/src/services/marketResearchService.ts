import axios from 'axios';
import mongoose, { Types } from 'mongoose';
import { env } from '../config/env.js';
import {
  IResearchSource,
  ProductResearch,
  IProductResearch,
} from '../models/ProductResearch.js';
import { callStructuredLLM } from './llmJsonHelper.js';
import { sanitizeText, withRetry } from '../utils/retry.js';

export interface MarketResearchInput {
  sellerId: Types.ObjectId | string;
  productId?: Types.ObjectId | string;
  productName: string;
  category?: string;
  description: string;
  material?: string;
  brand?: string;
  currentPrice?: number;
  marketplaceTarget?: string;
  sourceLanguage?: 'marathi' | 'hindi' | 'english';
}

export interface MarketResearchOutput {
  researchId?: string;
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
}

interface RawSearchItem {
  title: string;
  url: string;
  snippet: string;
  priceText?: string;
  extractedPrice?: number;
}

export class MarketResearchService {
  public static async researchMarket(
    input: MarketResearchInput
  ): Promise<MarketResearchOutput> {
    const cleanName = sanitizeText(input.productName || '');
    const cleanCategory = sanitizeText(input.category || 'General');
    const cleanDesc = sanitizeText(input.description || '');
    const marketplaceTarget = sanitizeText(input.marketplaceTarget || 'Amazon.in');

    // Build focused search query in English/product terms
    const queryParts = [cleanName, input.material ? sanitizeText(input.material) : '', cleanCategory]
      .filter(Boolean)
      .join(' ')
      .trim();
    const queryUsed = `${queryParts || cleanDesc.slice(0, 80)} India online price features`.trim();

    let rawResults: RawSearchItem[] = [];
    let providerName = '';
    let liveAttemptError = '';

    // 1. Try authorized external market/search APIs
    try {
      const searchOutcome = await this.fetchExternalMarketResults(queryUsed);
      rawResults = searchOutcome.items;
      providerName = searchOutcome.provider;
    } catch (err: any) {
      liveAttemptError = err?.response?.data?.error || err.message || 'External research API failed';
      console.warn('[MarketResearchService] External search API error:', liveAttemptError);
    }

    const now = new Date();
    let result: MarketResearchOutput;

    if (rawResults.length > 0) {
      result = await this.synthesizeLiveResearch({
        input,
        queryUsed,
        marketplaceTarget,
        rawResults,
        providerName,
        researchedAt: now,
      });
    } else {
      result = await this.buildLabeledFallbackResearch({
        input,
        queryUsed,
        marketplaceTarget,
        liveAttemptError,
        researchedAt: now,
      });
    }

    // Persist research snapshot when database connection is active
    if (mongoose.connection.readyState === 1) {
      try {
        const saved = await ProductResearch.create({
          productId: input.productId || undefined,
          sellerId: input.sellerId,
          queryUsed: result.queryUsed,
          marketplaceTarget: result.marketplaceTarget,
          isLiveResearch: result.isLiveResearch,
          researchProvider: result.researchProvider,
          sources: result.sources,
          marketOverview: result.marketOverview,
          competitorObservations: result.competitorObservations,
          popularFeatures: result.popularFeatures,
          recommendedKeywords: result.recommendedKeywords,
          relatedSearchTerms: result.relatedSearchTerms,
          priceRange: result.priceRange,
          suggestedPositioning: result.suggestedPositioning,
          customerRequirements: result.customerRequirements,
          currentTrends: result.currentTrends,
          recommendedImprovements: result.recommendedImprovements,
          assumptions: result.assumptions,
          disclaimer: result.disclaimer,
          researchedAt: result.researchedAt,
        } as Partial<IProductResearch>);
        result.researchId = String(saved._id);
      } catch (dbErr) {
        console.warn('[MarketResearchService] Could not persist ProductResearch record:', dbErr);
      }
    }

    return result;
  }

  private static async fetchExternalMarketResults(
    query: string
  ): Promise<{ items: RawSearchItem[]; provider: string }> {
    const providerPref = env.MARKET_RESEARCH_PROVIDER;

    if (
      (providerPref === 'serper' || (providerPref === 'auto' && env.SERPER_API_KEY)) &&
      env.SERPER_API_KEY
    ) {
      const serperHeaders = {
        'X-API-KEY': env.SERPER_API_KEY,
        'Content-Type': 'application/json',
      };

      const [searchRes, shoppingRes] = await Promise.allSettled([
        withRetry(() =>
          axios.post(
            'https://google.serper.dev/search',
            { q: query, gl: 'in', hl: 'en', num: 6 },
            { headers: serperHeaders, timeout: env.EXTERNAL_API_TIMEOUT_MS }
          )
        ),
        withRetry(() =>
          axios.post(
            'https://google.serper.dev/shopping',
            { q: query.replace(/\s+India online price features$/i, ''), gl: 'in', hl: 'en', num: 8 },
            { headers: serperHeaders, timeout: env.EXTERNAL_API_TIMEOUT_MS }
          )
        ),
      ]);

      const shoppingItems: RawSearchItem[] =
        shoppingRes.status === 'fulfilled' && Array.isArray(shoppingRes.value.data?.shopping)
          ? shoppingRes.value.data.shopping
              .filter((r: any) => r.title && (r.link || r.productId))
              .slice(0, 6)
              .map((r: any) => ({
                title: String(r.title),
                url: String(r.link || `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(r.title)}`),
                snippet: String(r.source ? `Seller/Store: ${r.source}` : ''),
                priceText: r.price ? String(r.price) : undefined,
                extractedPrice: this.extractInrPrice(String(r.price || '')),
              }))
          : [];

      const organicItems: RawSearchItem[] =
        searchRes.status === 'fulfilled' && Array.isArray(searchRes.value.data?.organic)
          ? searchRes.value.data.organic
              .filter((r: any) => r.title && r.link)
              .slice(0, 5)
              .map((r: any) => ({
                title: String(r.title),
                url: String(r.link),
                snippet: String(r.snippet || ''),
                priceText: r.priceRange || r.currency || undefined,
                extractedPrice: this.extractInrPrice(`${r.title} ${r.snippet || ''}`),
              }))
          : [];

      const merged = [...shoppingItems, ...organicItems].slice(0, 10);
      if (merged.length === 0) {
        if (searchRes.status === 'rejected') throw searchRes.reason;
        if (shoppingRes.status === 'rejected') throw shoppingRes.reason;
      }

      return { items: merged, provider: 'Serper Google Search & Shopping API' };
    }

    if (
      (providerPref === 'serpapi' || (providerPref === 'auto' && env.SERPAPI_API_KEY)) &&
      env.SERPAPI_API_KEY
    ) {
      const resp = await withRetry(() =>
        axios.get('https://serpapi.com/search.json', {
          params: {
            q: query,
            engine: 'google',
            gl: 'in',
            hl: 'en',
            num: 8,
            api_key: env.SERPAPI_API_KEY,
          },
          timeout: env.EXTERNAL_API_TIMEOUT_MS,
        })
      );

      const organic = Array.isArray(resp.data?.organic_results)
        ? resp.data.organic_results
        : [];
      const shopping = Array.isArray(resp.data?.shopping_results)
        ? resp.data.shopping_results
        : [];

      const combined = [...shopping, ...organic]
        .filter((r: any) => r.title && (r.link || r.product_link))
        .slice(0, 8)
        .map((r: any) => ({
          title: String(r.title),
          url: String(r.link || r.product_link),
          snippet: String(r.snippet || r.source || ''),
          priceText: r.price ? String(r.price) : undefined,
          extractedPrice:
            typeof r.extracted_price === 'number'
              ? r.extracted_price
              : this.extractInrPrice(`${r.title} ${r.price || ''} ${r.snippet || ''}`),
        }));

      return { items: combined, provider: 'SerpAPI Google Search' };
    }

    if (
      (providerPref === 'google_cse' ||
        (providerPref === 'auto' && env.GOOGLE_CSE_API_KEY && env.GOOGLE_CSE_CX)) &&
      env.GOOGLE_CSE_API_KEY &&
      env.GOOGLE_CSE_CX
    ) {
      const resp = await withRetry(() =>
        axios.get('https://www.googleapis.com/customsearch/v1', {
          params: {
            key: env.GOOGLE_CSE_API_KEY,
            cx: env.GOOGLE_CSE_CX,
            q: query,
            gl: 'in',
            num: 8,
          },
          timeout: env.EXTERNAL_API_TIMEOUT_MS,
        })
      );

      const cseItems = Array.isArray(resp.data?.items) ? resp.data.items : [];
      const items: RawSearchItem[] = cseItems.slice(0, 8).map((r: any) => ({
        title: String(r.title || ''),
        url: String(r.link || ''),
        snippet: String(r.snippet || ''),
        extractedPrice: this.extractInrPrice(`${r.title} ${r.snippet || ''}`),
      }));

      return { items, provider: 'Google Custom Search JSON API' };
    }

    return { items: [], provider: 'None configured' };
  }

  private static extractInrPrice(text: string): number | undefined {
    const match = text.match(/(?:₹|Rs\.?|INR)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
    if (!match) return undefined;
    const numeric = Number(match[1].replace(/,/g, ''));
    return Number.isFinite(numeric) && numeric > 0 && numeric < 500000 ? numeric : undefined;
  }

  private static async synthesizeLiveResearch(params: {
    input: MarketResearchInput;
    queryUsed: string;
    marketplaceTarget: string;
    rawResults: RawSearchItem[];
    providerName: string;
    researchedAt: Date;
  }): Promise<MarketResearchOutput> {
    const { input, queryUsed, marketplaceTarget, rawResults, providerName, researchedAt } = params;

    const sources: IResearchSource[] = rawResults.map((r) => ({
      title: r.title,
      url: r.url,
      snippet: r.snippet,
      priceText: r.priceText,
      retrievedAt: researchedAt,
    }));

    const prices = rawResults
      .map((r) => r.extractedPrice)
      .filter((p): p is number => typeof p === 'number');
    const observedMin = prices.length ? Math.min(...prices) : 0;
    const observedMax = prices.length ? Math.max(...prices) : 0;
    const observedAvg = prices.length
      ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length)
      : undefined;

    const systemPrompt = `You are a Market Research Analyst for Indian e-commerce (${marketplaceTarget}).
Synthesize market insights STRICTLY from the retrieved search results below.
RULES:
- Do NOT copy competitor descriptions verbatim. Summarize patterns cleanly.
- Do NOT fabricate source URLs or prices that are not supported by the retrieved data.
- If prices are missing in retrieved results, clearly note price range as estimated or unavailable.

Return ONLY valid JSON:
{
  "marketOverview": "string",
  "competitorObservations": ["string"],
  "popularFeatures": ["string"],
  "recommendedKeywords": ["string"],
  "relatedSearchTerms": ["string"],
  "priceRange": { "min": number, "max": number, "average": number, "currency": "INR" },
  "suggestedPositioning": "string",
  "customerRequirements": ["string"],
  "currentTrends": ["string"],
  "recommendedImprovements": ["string"],
  "assumptions": ["string"]
}`;

    const userPrompt = `Product: ${input.productName}
Category: ${input.category || 'General'}
Seller Description: ${input.description}
Seller Current Price: ${input.currentPrice !== undefined ? `INR ${input.currentPrice}` : 'Not provided'}
Observed Price Signals from Search: min=${observedMin}, max=${observedMax}, avg=${observedAvg ?? 'N/A'}

Retrieved Search Sources (${researchedAt.toISOString()}):
${rawResults
  .map(
    (r, idx) =>
      `[${idx + 1}] Title: ${r.title}\nURL: ${r.url}\nPrice: ${r.priceText || 'N/A'}\nSnippet: ${r.snippet}`
  )
  .join('\n\n')}`;

    try {
      const { data, providerUsed } = await callStructuredLLM({
        systemPrompt,
        userPrompt,
        temperature: 0.2,
      });

      return {
        queryUsed,
        marketplaceTarget,
        isLiveResearch: true,
        researchProvider: `${providerName} + ${providerUsed}`,
        sources,
        marketOverview: String(data.marketOverview || ''),
        competitorObservations: Array.isArray(data.competitorObservations)
          ? data.competitorObservations.map(String)
          : [],
        popularFeatures: Array.isArray(data.popularFeatures)
          ? data.popularFeatures.map(String)
          : [],
        recommendedKeywords: Array.isArray(data.recommendedKeywords)
          ? data.recommendedKeywords.map(String)
          : [],
        relatedSearchTerms: Array.isArray(data.relatedSearchTerms)
          ? data.relatedSearchTerms.map(String)
          : [],
        priceRange: {
          min: Number(data.priceRange?.min ?? observedMin) || 0,
          max: Number(data.priceRange?.max ?? observedMax) || 0,
          average: Number(data.priceRange?.average ?? observedAvg) || undefined,
          currency: 'INR',
        },
        suggestedPositioning: String(data.suggestedPositioning || ''),
        customerRequirements: Array.isArray(data.customerRequirements)
          ? data.customerRequirements.map(String)
          : [],
        currentTrends: Array.isArray(data.currentTrends) ? data.currentTrends.map(String) : [],
        recommendedImprovements: Array.isArray(data.recommendedImprovements)
          ? data.recommendedImprovements.map(String)
          : [],
        assumptions: Array.isArray(data.assumptions) ? data.assumptions.map(String) : [],
        disclaimer: `Live search insights synthesized from ${sources.length} retrieved external sources on ${researchedAt.toISOString()}. Estimates are indicative and do not guarantee marketplace rankings.`,
        researchedAt,
      };
    } catch {
      return {
        queryUsed,
        marketplaceTarget,
        isLiveResearch: true,
        researchProvider: providerName,
        sources,
        marketOverview: `Retrieved ${sources.length} live market listings for "${input.productName}" via ${providerName}.`,
        competitorObservations: sources.slice(0, 5).map((s) => `${s.title} (${s.priceText || 'Price N/A'})`),
        popularFeatures: ['Clear material specification', 'Accurate dimensions', 'High-resolution product photos'],
        recommendedKeywords: [input.productName, input.category || 'Indian Handicraft', 'Buy Online India'].filter(Boolean),
        relatedSearchTerms: [`${input.productName} price`, `${input.productName} online`],
        priceRange: {
          min: observedMin,
          max: observedMax,
          average: observedAvg,
          currency: 'INR',
        },
        suggestedPositioning: 'Highlight authentic craftsmanship, verified dimensions, and transparent material details.',
        customerRequirements: ['Exact measurements', 'Material durability', 'Care instructions'],
        currentTrends: ['Growing demand for verified local and artisan-made goods on Indian marketplaces'],
        recommendedImprovements: ['Add lifestyle and close-up images', 'Include complete specifications'],
        assumptions: ['Price range derived solely from snippets containing explicit INR values.'],
        disclaimer: `Live search results retrieved on ${researchedAt.toISOString()} via ${providerName}.`,
        researchedAt,
      };
    }
  }

  private static async buildLabeledFallbackResearch(params: {
    input: MarketResearchInput;
    queryUsed: string;
    marketplaceTarget: string;
    liveAttemptError: string;
    researchedAt: Date;
  }): Promise<MarketResearchOutput> {
    const { input, queryUsed, marketplaceTarget, liveAttemptError, researchedAt } = params;

    const systemPrompt = `You are MarketMitra's Market Research Advisor.
IMPORTANT: Live search APIs were NOT used (${liveAttemptError || 'no search API key configured'}).
Do NOT pretend to have scraped or fetched live competitor pages. Do NOT invent competitor URLs or claim live verified prices.
Provide transparent, clearly labeled AI-assisted category guidance for ${marketplaceTarget}.

Return ONLY valid JSON:
{
  "marketOverview": "string",
  "competitorObservations": ["string"],
  "popularFeatures": ["string"],
  "recommendedKeywords": ["string"],
  "relatedSearchTerms": ["string"],
  "estimatedPriceRange": { "min": number, "max": number, "currency": "INR" },
  "suggestedPositioning": "string",
  "customerRequirements": ["string"],
  "currentTrends": ["string"],
  "recommendedImprovements": ["string"],
  "assumptions": ["string"]
}`;

    const userPrompt = `Product: ${input.productName || 'Unspecified product'}
Category: ${input.category || 'General'}
Material: ${input.material || 'Not specified'}
Description: ${input.description}
Seller Price: ${input.currentPrice !== undefined ? `INR ${input.currentPrice}` : 'Not provided'}`;

    const noticePrefix = liveAttemptError
      ? `Live search API failed (${liveAttemptError}); `
      : 'Live search API is not configured; ';

    try {
      const { data, providerUsed } = await callStructuredLLM({
        systemPrompt,
        userPrompt,
        temperature: 0.3,
      });

      return {
        queryUsed,
        marketplaceTarget,
        isLiveResearch: false,
        researchProvider: `AI-Generated Recommendation (${providerUsed}) — Non-Live Fallback`,
        sources: [],
        marketOverview: String(data.marketOverview || ''),
        competitorObservations: Array.isArray(data.competitorObservations)
          ? data.competitorObservations.map(String)
          : [],
        popularFeatures: Array.isArray(data.popularFeatures)
          ? data.popularFeatures.map(String)
          : [],
        recommendedKeywords: Array.isArray(data.recommendedKeywords)
          ? data.recommendedKeywords.map(String)
          : [],
        relatedSearchTerms: Array.isArray(data.relatedSearchTerms)
          ? data.relatedSearchTerms.map(String)
          : [],
        priceRange: {
          min: Number(data.estimatedPriceRange?.min || 0),
          max: Number(data.estimatedPriceRange?.max || 0),
          currency: 'INR',
        },
        suggestedPositioning: String(data.suggestedPositioning || ''),
        customerRequirements: Array.isArray(data.customerRequirements)
          ? data.customerRequirements.map(String)
          : [],
        currentTrends: Array.isArray(data.currentTrends) ? data.currentTrends.map(String) : [],
        recommendedImprovements: Array.isArray(data.recommendedImprovements)
          ? data.recommendedImprovements.map(String)
          : [],
        assumptions: [
          'Estimated using AI category knowledge without live marketplace scraping or external search results.',
          ...(Array.isArray(data.assumptions) ? data.assumptions.map(String) : []),
        ],
        disclaimer: `${noticePrefix}no live external market data was retrieved. Treat all keywords, positioning, and price ranges below as AI-generated recommendations rather than verified live competitor data.`,
        researchedAt,
      };
    } catch {
      const baseMin = input.currentPrice ? Math.round(input.currentPrice * 0.8) : 299;
      const baseMax = input.currentPrice ? Math.round(input.currentPrice * 1.35) : 999;

      return {
        queryUsed,
        marketplaceTarget,
        isLiveResearch: false,
        researchProvider: 'MarketMitra AI-Assisted Guidance (Offline Fallback)',
        sources: [],
        marketOverview: `Category guidance for ${input.category || 'General'} on ${marketplaceTarget}. Configure SERPER_API_KEY, SERPAPI_API_KEY, or Google CSE to retrieve live competitor listings and verified URLs.`,
        competitorObservations: [
          'Top-performing listings clearly state material, dimensions, weight, and care instructions.',
          'Listings with multiple clear product angles tend to achieve higher buyer trust.',
        ],
        popularFeatures: [
          'Verified material specification',
          'Exact dimensions and weight',
          'Origin / artisan craftsmanship note',
          'Usage and care instructions',
        ],
        recommendedKeywords: [
          input.productName || input.category || 'Handcrafted Product',
          `${input.category || 'Product'} India`,
          input.material ? `${input.material} ${input.productName || ''}`.trim() : 'Artisan Made',
          'Made in India',
        ].filter(Boolean),
        relatedSearchTerms: [
          `buy ${input.productName || input.category || 'product'} online`,
          `handmade ${input.category || 'item'} India`,
        ],
        priceRange: {
          min: baseMin,
          max: baseMax,
          currency: 'INR',
        },
        suggestedPositioning:
          'Position around authentic Indian craftsmanship, durable materials, and transparent seller specifications.',
        customerRequirements: [
          'Clear product photos on clean white/neutral background',
          'Accurate size and material expectations',
          'Safe packaging details',
        ],
        currentTrends: [
          'Buyers increasingly filter by verified material, country of origin, and dimensions.',
        ],
        recommendedImprovements: [
          'Add 3-5 clear photos including close-up texture and scale reference.',
          'Fill in dimensions, weight, and GTIN/exemption details before publishing.',
        ],
        assumptions: [
          'No live external search or competitor API was queried.',
          'Price band is an indicative placeholder relative to seller input or category defaults.',
        ],
        disclaimer: `${noticePrefix}no live external market data was retrieved. All figures and recommendations are AI-assisted estimates, not verified live competitor data.`,
        researchedAt,
      };
    }
  }
}
