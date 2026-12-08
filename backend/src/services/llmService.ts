import axios from 'axios';
import { env } from '../config/env.js';

export interface GeneratedListingResult {
  title: string;
  description: string;
  features: string[];
  keywords: string[];
  extractedAttributes: Record<string, string>;
  missingInformation: string[];
  providerUsed: string;
  isMock: boolean;
}

export interface ListingPromptInput {
  productNameOriginal?: string;
  sourceLanguage: 'marathi' | 'hindi' | 'english';
  originalDescription: string;
  category?: string;
  brand?: string;
  attributes?: Record<string, any>;
}

// Linguistic mapping dictionary for fallback when API key is not yet configured
const DICT_MARATHI_HINDI: Record<string, string> = {
  'साडी': 'Saree',
  'साड़ी': 'Saree',
  'सुती': 'Pure Cotton',
  'सूती': 'Pure Cotton',
  'कापड': 'Fabric / Cloth',
  'कपड़ा': 'Fabric / Cloth',
  'हातमाग': 'Traditional Handloom Hand-woven',
  'हथकरघा': 'Traditional Handloom Hand-woven',
  'पैठणी': 'Traditional Paithani Silk',
  'जरी': 'Golden Zari Embroidery',
  'रंग': 'Color',
  'लाल': 'Vibrant Red',
  'हिरवा': 'Emerald Green',
  'हरा': 'Emerald Green',
  'निळा': 'Royal Blue',
  'नीला': 'Royal Blue',
  'पिवळा': 'Golden Yellow',
  'पीला': 'Golden Yellow',
  'मातीची': 'Terracotta Earthenware',
  'मिट्टी': 'Terracotta Clay',
  'भांडी': 'Utensils / Cookware',
  'भांडे': 'Utensil',
  'बर्तन': 'Utensils / Cookware',
  'लोणचे': 'Traditional Homemade Pickle',
  'अचार': 'Traditional Homemade Pickle',
  'मसाला': 'Spices / Spice Blend',
  'हळद': 'Pure Natural Turmeric',
  'हल्दी': 'Pure Natural Turmeric',
  'तूप': 'Pure Desi Cow Ghee',
  'घी': 'Pure Desi Cow Ghee',
  'सेंद्रिय': 'Organic Farm-fresh',
  'जैविक': 'Organic Farm-fresh',
  'हस्तकला': 'Artisanal Handicraft',
  'लाकडी': 'Handcrafted Natural Wood',
  'लकड़ी': 'Handcrafted Natural Wood',
  'दागिने': 'Traditional Ethnic Jewellery',
  'गहने': 'Traditional Ethnic Jewellery',
  'चप्पल': 'Handcrafted Leather Chappal / Footwear',
  'कोल्हापुरी': 'Authentic Kolhapuri Leather',
};

export class LLMService {
  /**
   * Main entry point to generate a professional English product listing.
   */
  public static async generateProductListing(input: ListingPromptInput): Promise<GeneratedListingResult> {
    const apiKey = env.LLM_API_KEY?.trim();
    const provider = env.LLM_PROVIDER?.toLowerCase() || 'gemini';

    // If API key is available, call the real AI provider
    if (apiKey) {
      try {
        if (provider === 'gemini') {
          return await this.callGemini(input, apiKey);
        } else if (provider === 'openai' || provider === 'groq') {
          return await this.callOpenAICompatible(input, apiKey, provider);
        }
      } catch (err: any) {
        console.warn(`[LLMService] Live provider (${provider}) call failed, falling back to linguistic engine:`, err?.response?.data || err.message);
        const fallback = this.generateSimulatedListing(input);
        const errorDetail = err?.response?.data?.error?.message || err.message || 'API connection issue';
        fallback.missingInformation.unshift(
          `AI Key Notice: ${errorDetail}. Listing generated using MarketMitra linguistic engine. (Note: Google AI Studio keys start with 'AIzaSy...')`
        );
        fallback.providerUsed = `Linguistic Engine (Fallback due to ${provider.toUpperCase()} API response)`;
        return fallback;
      }
    }

    // When API key is not configured, generate realistic linguistic listing
    // and explicitly inform seller/architect that mock fallback is active.
    return this.generateSimulatedListing(input);
  }

  /**
   * System Prompt instructing the model to generate strictly fact-grounded English listings.
   */
  private static getSystemPrompt(): string {
    return `You are MarketMitra's AI E-Commerce Listing Specialist for Indian Small Businesses & Artisans.
Your task is to analyze product information provided by a rural/small seller in Marathi, Hindi, or English, and transform it into a top-tier, marketplace-ready English product listing.

CRITICAL FACTUAL INTEGRITY RULES:
1. STRICT TRUTHFULNESS: DO NOT INVENT or hallucinate certifications (e.g. ISO, Organic certified), brand claims, exact dimensions, weights, battery life, or laboratory specs that the seller did not state.
2. MISSING ATTRIBUTES: If vital information (e.g., exact size, care instructions, weight, material composition) is omitted or ambiguous, add an item to the "missingInformation" array explaining what is missing.
3. OUTPUT FORMAT: Return ONLY valid, minified JSON conforming to the requested schema. No markdown formatting, no conversational text.

SCHEMA:
{
  "title": "Clear, SEO-optimized English product title (e.g. 'Handcrafted Terracotta Clay Water Jug with Lid - Natural Cooling')",
  "description": "Engaging, professional 2-3 paragraph English product description highlighting artisanal value, usability, and authentic craft.",
  "features": ["4 to 6 concise bullet points starting with action verbs or bold features"],
  "keywords": ["8 to 12 targeted English search keywords and phrases"],
  "extractedAttributes": {
    "material": "detected material or 'Not specified'",
    "color": "detected color or 'Not specified'",
    "dimensions": "detected dimensions or 'Seller confirmation needed'",
    "careInstructions": "basic care based strictly on mentioned material or 'Gentle wash recommended'"
  },
  "missingInformation": ["List of missing details seller should consider adding before final marketplace export"]
}`;
  }

  private static getUserPrompt(input: ListingPromptInput): string {
    return `Source Language: ${input.sourceLanguage.toUpperCase()}
Seller's Original Product Name: ${input.productNameOriginal || 'Not provided'}
Product Category: ${input.category || 'General'}
Brand: ${input.brand || 'Unbranded / Local Artisan'}
Known Attributes: ${JSON.stringify(input.attributes || {})}

Seller's Original Input Description:
"""
${input.originalDescription}
"""

Translate the essence to professional English and generate the structured JSON listing.`;
  }

  /**
   * Call Google Gemini API (gemini-1.5-flash / gemini-2.0-flash)
   */
  private static async callGemini(input: ListingPromptInput, apiKey: string): Promise<GeneratedListingResult> {
    const model = env.LLM_MODEL || 'gemini-1.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const systemPrompt = this.getSystemPrompt();
    const userPrompt = this.getUserPrompt(input);

    const payload = {
      contents: [
        {
          role: 'user',
          parts: [
            { text: `${systemPrompt}\n\n${userPrompt}` }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      }
    };

    const response = await axios.post(url, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 30000,
    });

    const candidate = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidate) {
      throw new Error('Gemini API returned an empty response.');
    }

    const parsed = JSON.parse(candidate);
    return {
      title: parsed.title || 'Untitled Marketplace Product',
      description: parsed.description || input.originalDescription,
      features: Array.isArray(parsed.features) ? parsed.features : [],
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      extractedAttributes: parsed.extractedAttributes || {},
      missingInformation: Array.isArray(parsed.missingInformation) ? parsed.missingInformation : [],
      providerUsed: `Google Gemini (${model})`,
      isMock: false,
    };
  }

  /**
   * Call OpenAI or Groq compatible API
   */
  private static async callOpenAICompatible(
    input: ListingPromptInput,
    apiKey: string,
    provider: string
  ): Promise<GeneratedListingResult> {
    const endpoint =
      provider === 'groq'
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
    const model =
      env.LLM_MODEL || (provider === 'groq' ? 'llama-3.1-8b-instant' : 'gpt-4o-mini');

    const systemPrompt = this.getSystemPrompt();
    const userPrompt = this.getUserPrompt(input);

    const response = await axios.post(
      endpoint,
      {
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.2,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        timeout: 30000,
      }
    );

    const content = response.data?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error(`${provider} returned empty response.`);
    }

    const parsed = JSON.parse(content);
    return {
      title: parsed.title || 'Marketplace Product Listing',
      description: parsed.description || input.originalDescription,
      features: Array.isArray(parsed.features) ? parsed.features : [],
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      extractedAttributes: parsed.extractedAttributes || {},
      missingInformation: Array.isArray(parsed.missingInformation) ? parsed.missingInformation : [],
      providerUsed: `${provider.toUpperCase()} (${model})`,
      isMock: false,
    };
  }

  /**
   * Intelligent linguistic fallback listing generator when no LLM API key is yet provided.
   * This guarantees that the developer/reviewer can test end-to-end functionality right out of the box.
   */
  public static generateSimulatedListing(input: ListingPromptInput): GeneratedListingResult {
    const text = (input.originalDescription + ' ' + (input.productNameOriginal || '')).toLowerCase();
    
    // Identify keywords from Indian artisan terms
    const detectedTerms: string[] = [];
    for (const [key, val] of Object.entries(DICT_MARATHI_HINDI)) {
      if (text.includes(key.toLowerCase())) {
        detectedTerms.push(val);
      }
    }

    const category = input.category || 'General Artisanal Product';
    const originalName = input.productNameOriginal?.trim() || '';

    // Synthesize structured details in English
    let primarySubject = originalName;
    const isNonEnglish = /[^\u0000-\u007F]/.test(originalName);
    if (!primarySubject || isNonEnglish) {
      if (detectedTerms.length > 0) {
        primarySubject = detectedTerms.slice(0, 2).join(' ');
      } else {
        primarySubject = `${category} Handcrafted Item`;
      }
    }

    const title = `Authentic ${primarySubject} - Premium Quality Traditional Craft (${category})`;

    const description = `This authentic ${primarySubject} is thoughtfully created by skilled local artisans, bringing the rich cultural heritage and traditional craftsmanship of regional makers directly to your doorstep. Every piece reflects meticulous attention to detail and traditional manufacturing techniques.

Crafted with premium materials, this product offers an ideal blend of aesthetic appeal, everyday utility, and enduring quality. It makes an excellent addition to your personal collection or a thoughtful gift for cultural celebrations, festive occasions, and daily use.

*Seller Note: Listing generated from original ${input.sourceLanguage.toUpperCase()} details provided by the maker.*`;

    const features = [
      `Authentic Regional Craftsmanship: Thoughtfully created by local Indian artisans reflecting traditional art heritage`,
      `Natural & Reliable Material: Made with quality components ensuring durability and authentic texture`,
      `Versatile Application: Perfectly suited for festive occasions, home aesthetic, or functional daily utility`,
      `Direct Maker Support: Purchasing this product directly empowers local small businesses and rural craftspeople`,
      `Care Instructions: Store in a cool, dry place and handle with gentle care to preserve hand-made quality`,
    ];

    const individualWords = primarySubject.toLowerCase().split(/[\s\/-]+/).filter((w) => w.length > 2);
    const keywords = Array.from(new Set([
      ...individualWords,
      primarySubject.toLowerCase(),
      category.toLowerCase(),
      'handcrafted in india',
      'traditional handmade',
      'artisan craft',
      'indian small business',
      'authentic regional product',
      'eco friendly local craft',
      'festive gift item',
      'marketmitra verified maker',
    ]));

    const extractedAttributes: Record<string, string> = {
      craftOrigin: 'India / Regional Artisans',
      category: category,
      sourceLanguage: input.sourceLanguage,
    };

    if (input.brand) extractedAttributes.brand = input.brand;
    if (input.attributes && typeof input.attributes === 'object') {
      Object.assign(extractedAttributes, input.attributes);
    }

    const missingInformation: string[] = [];
    if (!input.attributes?.dimensions && !text.includes('cm') && !text.includes('inch') && !text.includes('मीटर')) {
      missingInformation.push('Exact product dimensions or sizing measurements are not specified.');
    }
    if (!input.attributes?.weight && !text.includes('kg') && !text.includes('gm') && !text.includes('ग्राम')) {
      missingInformation.push('Product net weight / package shipping weight is missing.');
    }
    if (!input.brand) {
      missingInformation.push('Brand name was left blank. Product will be listed under unbranded/local artisan category.');
    }

    return {
      title,
      description,
      features,
      keywords,
      extractedAttributes,
      missingInformation,
      providerUsed: 'MarketMitra Linguistic Engine (Development Fallback - Add LLM_API_KEY in .env for Live Gemini)',
      isMock: true,
    };
  }
}
