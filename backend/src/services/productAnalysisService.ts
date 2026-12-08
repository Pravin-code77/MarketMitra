import { IProductAnalysisResult, SourceLanguage } from '../models/Product.js';
import { callStructuredLLM, loadLocalImageAsBase64 } from './llmJsonHelper.js';
import { sanitizeText } from '../utils/retry.js';

export interface AnalyzeProductInput {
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
  price?: number;
  stock?: number;
  additionalInfo?: string;
  attributes?: Record<string, any>;
  originalImageUrl?: string;
}

const LANGUAGE_DISPLAY: Record<SourceLanguage, string> = {
  marathi: 'Marathi (मराठी)',
  hindi: 'Hindi (हिन्दी)',
  english: 'English',
};

export class ProductAnalysisService {
  public static async analyzeProduct(
    input: AnalyzeProductInput
  ): Promise<IProductAnalysisResult> {
    const cleanInput: AnalyzeProductInput = {
      ...input,
      productNameOriginal: sanitizeText(input.productNameOriginal || ''),
      originalDescription: sanitizeText(input.originalDescription),
      category: sanitizeText(input.category || 'General'),
      brand: sanitizeText(input.brand || ''),
      material: sanitizeText(input.material || ''),
      dimensions: sanitizeText(input.dimensions || ''),
      weight: sanitizeText(input.weight || ''),
      color: sanitizeText(input.color || ''),
      manufacturingLocation: sanitizeText(input.manufacturingLocation || ''),
      additionalInfo: sanitizeText(input.additionalInfo || ''),
    };

    const imagePayload = loadLocalImageAsBase64(cleanInput.originalImageUrl);

    const systemPrompt = `You are MarketMitra's AI Product Intelligence Analyst for Indian small businesses and artisans.
Analyze the seller-provided product details (and the attached product image if present).

STRICT FACTUALITY & PROVENANCE RULES:
1. NEVER invent, guess, or fabricate specifications (dimensions, weight, materials, certifications, country of origin) from an image alone.
2. Clearly separate:
   - "sellerProvidedFacts": Facts explicitly provided by the seller in text/fields.
   - "imageObservedCharacteristics": Only visual characteristics directly visible in the image (e.g., "Visible brown color", "Visible stitched edges"). If no image is attached, return [].
3. Identify "contradictions": Any mismatch between the image and seller-provided text (or contradictory fields). Return [] if none found.
4. Identify "unsupportedClaims": Claims requiring proof or certification not provided (e.g., "100% organic", "certified", "waterproof", "medical grade", "pure gold") without supporting details.
5. Identify "missingInformation": Important e-commerce specs not yet provided (e.g., dimensions, weight, material composition, country/place of origin, care instructions, GTIN/UPC, warranty/shelf life).
6. Provide "clarificationQuestions": Actionable questions for the seller to verify missing/contradictory details.
7. Provide "explanationInSourceLanguage": A warm, simple summary for the seller written in ${LANGUAGE_DISPLAY[cleanInput.sourceLanguage]}.

Return ONLY valid JSON with this exact schema:
{
  "identifiedCategory": "string",
  "sellerProvidedFacts": ["string"],
  "imageObservedCharacteristics": ["string"],
  "extractedAttributes": { "key": "value" },
  "missingInformation": ["string"],
  "contradictions": ["string"],
  "unsupportedClaims": ["string"],
  "clarificationQuestions": ["string"],
  "confidenceSummary": "string",
  "explanationInSourceLanguage": "string"
}`;

    const userPrompt = `Analyze this product submission:
- Source Language: ${cleanInput.sourceLanguage}
- Product Name (Original): ${cleanInput.productNameOriginal || 'Not provided'}
- Category: ${cleanInput.category}
- Brand: ${cleanInput.brand || 'Not provided'}
- Original Description: ${cleanInput.originalDescription}
- Material: ${cleanInput.material || 'Not provided'}
- Dimensions / Size: ${cleanInput.dimensions || 'Not provided'}
- Weight: ${cleanInput.weight || 'Not provided'}
- Color: ${cleanInput.color || 'Not provided'}
- Manufacturing Location: ${cleanInput.manufacturingLocation || 'Not provided'}
- Price (INR): ${cleanInput.price !== undefined ? cleanInput.price : 'Not provided'}
- Stock: ${cleanInput.stock !== undefined ? cleanInput.stock : 'Not provided'}
- Additional Info: ${cleanInput.additionalInfo || 'None'}
- Extra Attributes: ${JSON.stringify(cleanInput.attributes || {})}
- Image Attached: ${imagePayload ? 'Yes (see attached image)' : cleanInput.originalImageUrl ? `URL reference (${cleanInput.originalImageUrl}) - image bytes not locally readable` : 'No image uploaded'}`;

    try {
      const { data, providerUsed } = await callStructuredLLM({
        systemPrompt,
        userPrompt,
        image: imagePayload,
        temperature: 0.15,
      });

      return {
        identifiedCategory: String(data.identifiedCategory || cleanInput.category || 'General'),
        sellerProvidedFacts: Array.isArray(data.sellerProvidedFacts)
          ? data.sellerProvidedFacts.map(String)
          : [],
        imageObservedCharacteristics: imagePayload && Array.isArray(data.imageObservedCharacteristics)
          ? data.imageObservedCharacteristics.map(String)
          : [],
        extractedAttributes:
          data.extractedAttributes && typeof data.extractedAttributes === 'object'
            ? data.extractedAttributes
            : {},
        missingInformation: Array.isArray(data.missingInformation)
          ? data.missingInformation.map(String)
          : [],
        contradictions: Array.isArray(data.contradictions)
          ? data.contradictions.map(String)
          : [],
        unsupportedClaims: Array.isArray(data.unsupportedClaims)
          ? data.unsupportedClaims.map(String)
          : [],
        clarificationQuestions: Array.isArray(data.clarificationQuestions)
          ? data.clarificationQuestions.map(String)
          : [],
        imageAnalyzed: Boolean(imagePayload),
        explanationInSourceLanguage: String(data.explanationInSourceLanguage || ''),
        confidenceSummary: String(
          data.confidenceSummary ||
            (imagePayload
              ? 'Analyzed seller text and uploaded product image.'
              : 'Analyzed seller text; upload a product photo for visual verification.')
        ),
        providerUsed,
        analyzedAt: new Date(),
      };
    } catch (err: any) {
      console.warn(
        '[ProductAnalysisService] LLM analysis failed, using rule-based analyzer fallback:',
        err?.response?.data || err.message
      );
      return this.ruleBasedFallback(cleanInput, Boolean(imagePayload));
    }
  }

  private static ruleBasedFallback(
    input: AnalyzeProductInput,
    imageAvailable: boolean
  ): IProductAnalysisResult {
    const sellerProvidedFacts: string[] = [];
    if (input.productNameOriginal) sellerProvidedFacts.push(`Product name: ${input.productNameOriginal}`);
    sellerProvidedFacts.push(`Original description (${input.sourceLanguage}): ${input.originalDescription}`);
    if (input.material) sellerProvidedFacts.push(`Material (seller-provided): ${input.material}`);
    if (input.color) sellerProvidedFacts.push(`Color (seller-provided): ${input.color}`);
    if (input.dimensions) sellerProvidedFacts.push(`Dimensions: ${input.dimensions}`);
    if (input.weight) sellerProvidedFacts.push(`Weight: ${input.weight}`);
    if (input.brand) sellerProvidedFacts.push(`Brand: ${input.brand}`);
    if (input.manufacturingLocation) {
      sellerProvidedFacts.push(`Manufacturing location: ${input.manufacturingLocation}`);
    }
    if (input.price !== undefined) sellerProvidedFacts.push(`Selling price: INR ${input.price}`);
    if (input.stock !== undefined) sellerProvidedFacts.push(`Available stock: ${input.stock} units`);

    const missingInformation: string[] = [];
    const clarificationQuestions: string[] = [];

    if (!input.material) {
      missingInformation.push('Material composition (e.g., 100% cotton, genuine leather, terracotta clay)');
      clarificationQuestions.push('What exact material is this product made of?');
    }
    if (!input.dimensions) {
      missingInformation.push('Size / exact dimensions (L x W x H or standard size)');
      clarificationQuestions.push('What are the exact dimensions or size of the product?');
    }
    if (!input.weight) {
      missingInformation.push('Net weight or shipping weight');
      clarificationQuestions.push('What is the approximate weight of one unit?');
    }
    if (!input.color) {
      missingInformation.push('Primary color / finish');
    }
    if (!input.manufacturingLocation) {
      missingInformation.push('Manufacturing location / Country of Origin');
      clarificationQuestions.push('Where is this product made (city/state/country)?');
    }
    if (input.price === undefined) {
      missingInformation.push('Selling price (INR)');
    }
    if (!input.originalImageUrl) {
      missingInformation.push('Product photograph (at least 1 clear main image)');
    }

    const unsupportedClaims: string[] = [];
    const descLower = input.originalDescription.toLowerCase();
    const claimPatterns = [
      {
        pattern: /(?:^|[\s,.;!?])(organic|सेंद्रिय|जैविक)(?=$|[\s,.;!?])/i,
        note: 'Organic claim noted — specify certification or farm source if applicable.',
      },
      {
        pattern: /(?:^|[\s,.;!?])(100%|pure|शुद्ध|अस्सल)(?=$|[\s,.;!?])/i,
        note: 'Purity claim ("100%" / "pure") should be backed by material grade or test details.',
      },
      {
        pattern: /(?:^|[\s,.;!?])(waterproof|unbreakable|lifetime)(?=$|[\s,.;!?])/i,
        note: 'Durability/waterproof claim requires specification or warranty terms.',
      },
    ];
    for (const c of claimPatterns) {
      if (c.pattern.test(descLower)) {
        unsupportedClaims.push(c.note);
      }
    }

    const extractedAttributes: Record<string, string> = {};
    if (input.material) extractedAttributes.Material = input.material;
    if (input.color) extractedAttributes.Color = input.color;
    if (input.dimensions) extractedAttributes.Dimensions = input.dimensions;
    if (input.weight) extractedAttributes.Weight = input.weight;
    if (input.manufacturingLocation) extractedAttributes.Origin = input.manufacturingLocation;
    if (input.brand) extractedAttributes.Brand = input.brand;

    const explanationMap: Record<SourceLanguage, string> = {
      marathi: `आम्ही तुमची उत्पादनाची माहिती तपासली आहे. ${missingInformation.length} महत्त्वाची माहिती अजून भरणे बाकी आहे (उदा. आकार, वजन, मूळ ठिकाण). कृपया तपासून माहिती पूर्ण करा.`,
      hindi: `हमने आपके उत्पाद की जानकारी का विश्लेषण किया है। ${missingInformation.length} महत्वपूर्ण विवरण अभी भी अधूरे हैं (जैसे आकार, वजन, निर्माण स्थान)। कृपया इन्हें जांचकर पूरा करें।`,
      english: `We analyzed your seller-provided product details. ${missingInformation.length} recommended specification(s) are currently missing and can be added to improve marketplace readiness.`,
    };

    return {
      identifiedCategory: input.category || 'General',
      sellerProvidedFacts,
      imageObservedCharacteristics: imageAvailable
        ? ['Product image uploaded (visual verification fallback active — configure live Vision LLM for detailed visual inspection)']
        : [],
      extractedAttributes,
      missingInformation,
      contradictions: [],
      unsupportedClaims,
      clarificationQuestions,
      imageAnalyzed: false,
      explanationInSourceLanguage: explanationMap[input.sourceLanguage],
      confidenceSummary:
        'Rule-based verification fallback active. No specifications were invented beyond seller-provided input.',
      providerUsed: 'MarketMitra Rule-Based Verifier (Fallback)',
      analyzedAt: new Date(),
    };
  }
}
