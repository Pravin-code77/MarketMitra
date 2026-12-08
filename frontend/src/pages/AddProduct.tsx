import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Save,
  CheckCircle2,
  AlertTriangle,
  Package,
  Loader2,
  Plus,
  Trash2,
  RefreshCw,
  Send,
  ShieldAlert,
  SearchCheck,
  HelpCircle,
} from 'lucide-react';
import {
  SourceLanguage,
  ProductAnalysisResult,
  MarketResearchReport,
  OptimizeListingResponse,
  PricingRecommendation,
} from '../types/index.js';
import { ImageUploader } from '../components/ImageUploader.js';
import { AudioRecorder } from '../components/AudioRecorder.js';
import { LanguageBadge } from '../components/LanguageBadge.js';
import { MarketResearchPanel } from '../components/MarketResearchPanel.js';
import { PricingRecommendationPanel } from '../components/PricingRecommendationPanel.js';
import { QualityScoreCard } from '../components/QualityScoreCard.js';
import { aiService } from '../services/aiService.js';
import { productService } from '../services/productService.js';
import { marketplaceService } from '../services/marketplaceService.js';

export const AddProduct: React.FC = () => {
  const navigate = useNavigate();

  // 3-step guided workflow: 1 = Input, 2 = AI Intelligence & Market Research, 3 = Review, Approve & Publish
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Saved product ID once created during analysis
  const [savedProductId, setSavedProductId] = useState<string | null>(null);

  // Step 1: Seller Inputs
  const [imageUrl, setImageUrl] = useState<string>('');
  const [sourceLanguage, setSourceLanguage] = useState<SourceLanguage>('marathi');
  const [productNameOriginal, setProductNameOriginal] = useState<string>('');
  const [category, setCategory] = useState<string>('Handicrafts & Textiles');
  const [brand, setBrand] = useState<string>('');
  const [material, setMaterial] = useState<string>('');
  const [dimensions, setDimensions] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [color, setColor] = useState<string>('');
  const [manufacturingLocation, setManufacturingLocation] = useState<string>('');
  const [additionalInfo, setAdditionalInfo] = useState<string>('');
  const [originalDescription, setOriginalDescription] = useState<string>('');

  // Pricing, Inventory & Identifiers
  const [price, setPrice] = useState<string>('');
  const [stock, setStock] = useState<string>('10');
  const [costPrice, setCostPrice] = useState<string>('');
  const [packagingCost, setPackagingCost] = useState<string>('');
  const [shippingCost, setShippingCost] = useState<string>('');
  const [gtin, setGtin] = useState<string>('');
  const [gtinExemption, setGtinExemption] = useState<boolean>(true);

  // Pipeline state
  const [pipelineStage, setPipelineStage] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);

  // AI Results
  const [analysisResult, setAnalysisResult] = useState<ProductAnalysisResult | null>(null);
  const [marketResearch, setMarketResearch] = useState<MarketResearchReport | null>(null);
  const [optimizationData, setOptimizationData] = useState<OptimizeListingResponse | null>(null);
  const [pricingRec, setPricingRec] = useState<PricingRecommendation | null>(null);

  // Editable Review State
  const [reviewTitle, setReviewTitle] = useState<string>('');
  const [reviewDescription, setReviewDescription] = useState<string>('');
  const [reviewFeatures, setReviewFeatures] = useState<string[]>([]);
  const [reviewKeywords, setReviewKeywords] = useState<string[]>([]);
  const [newKeywordInput, setNewKeywordInput] = useState<string>('');
  const [reviewCategory, setReviewCategory] = useState<string>('Handicrafts & Textiles');

  // Action states
  const [regeneratingTarget, setRegeneratingTarget] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [isApproved, setIsApproved] = useState<boolean>(false);

  const categories = [
    'Handicrafts & Textiles',
    'Clothing & Apparel',
    'Earthenware & Pottery',
    'Food Products & Spices',
    'Jewellery & Accessories',
    'Woodwork & Carvings',
    'Leather Crafts & Footwear',
    'Home Decor & Pooja Items',
    'General / Other',
  ];

  const descriptionPlaceholders: Record<SourceLanguage, string> = {
    marathi: 'उदा. शुद्ध सुती हातमाग पैठणी साडी, पारंपरिक मोर पदर, अस्सल जरी काम, येवला विणकर...',
    hindi: 'उदा. प्राकृतिक लाल मिट्टी से बना मटका, प्राकृतिक रूप से पानी ठंडा रखता है, 5 लीटर क्षमता...',
    english:
      'e.g. Handcrafted genuine leather bi-fold wallet, brown stitched finish, suitable for everyday use...',
  };

  const namePlaceholders: Record<SourceLanguage, string> = {
    marathi: 'उदा. हातमाग पैठणी साडी',
    hindi: 'उदा. हस्तनिर्मित मिट्टी का घड़ा',
    english: 'e.g. Handmade Leather Wallet',
  };

  const parseOptionalNum = (val: string): number | undefined => {
    if (!val.trim()) return undefined;
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };

  const handleVoiceTranscript = (transcript: string) => {
    setOriginalDescription((prev) => (prev ? `${prev} ${transcript}` : transcript));
  };

  const buildProductPayload = () => ({
    productNameOriginal: productNameOriginal.trim(),
    sourceLanguage,
    originalDescription: originalDescription.trim(),
    category,
    brand: brand.trim(),
    material: material.trim(),
    dimensions: dimensions.trim(),
    weight: weight.trim(),
    color: color.trim(),
    manufacturingLocation: manufacturingLocation.trim(),
    additionalInfo: additionalInfo.trim(),
    price: parseOptionalNum(price),
    costPrice: parseOptionalNum(costPrice),
    packagingCost: parseOptionalNum(packagingCost),
    shippingCost: parseOptionalNum(shippingCost),
    stock: parseOptionalNum(stock) ?? 0,
    productIdentifiers: {
      gtin: gtin.trim(),
      gtinExemption,
    },
    originalImageUrl: imageUrl,
    attributes: {
      ...(material.trim() ? { material: material.trim() } : {}),
      ...(color.trim() ? { color: color.trim() } : {}),
      ...(dimensions.trim() ? { dimensions: dimensions.trim() } : {}),
      ...(weight.trim() ? { weight: weight.trim() } : {}),
      ...(manufacturingLocation.trim() ? { origin: manufacturingLocation.trim() } : {}),
    },
  });

  const handleAnalyzeMyProduct = async () => {
    setPipelineError(null);
    setStatusBanner(null);

    if (!originalDescription.trim() || originalDescription.trim().length < 3) {
      setPipelineError('Please enter or speak a product description before analyzing.');
      return;
    }

    setIsAnalyzing(true);
    try {
      const basePayload = buildProductPayload();

      // Ensure product record exists in MongoDB
      setPipelineStage('Saving product draft...');
      let productId = savedProductId;
      if (!productId) {
        const created = await productService.createProduct({
          ...basePayload,
          status: 'analyzing',
        });
        productId = created._id;
        setSavedProductId(productId);
      } else {
        await productService.updateProduct(productId, {
          ...basePayload,
          status: 'analyzing',
        });
      }

      // Step 1: AI Product Understanding & Verification
      setPipelineStage('Analyzing uploaded photo & validating seller information...');
      const analysis = await aiService.analyzeProduct({
        ...basePayload,
        productId,
      });
      setAnalysisResult(analysis);

      // Step 2: Market Research & Competitor Analysis
      setPipelineStage('Researching online market listings, keywords & pricing...');
      const research = await aiService.conductMarketResearch({
        productId,
        productName: productNameOriginal.trim() || analysis.identifiedCategory || category,
        category: analysis.identifiedCategory || category,
        description: originalDescription.trim(),
        material: material.trim(),
        brand: brand.trim(),
        currentPrice: parseOptionalNum(price),
        marketplaceTarget: 'Amazon.in',
        sourceLanguage,
      });
      setMarketResearch(research);

      // Step 3: AI Listing Optimization + Quality Score
      setPipelineStage('Generating SEO listing, bullet features & readiness score...');
      const optimized = await aiService.optimizeListing({
        ...basePayload,
        productId,
        analysisResult: analysis,
        marketResearch: research,
        regenerateTarget: 'all',
      });
      setOptimizationData(optimized);
      setReviewTitle(optimized.title);
      setReviewDescription(optimized.description);
      setReviewFeatures(optimized.features);
      setReviewKeywords(optimized.keywords);
      setReviewCategory(optimized.optimizationResult.recommendedCategory || category);

      // Step 4: Pricing Recommendation
      setPipelineStage('Calculating pricing & margin insights...');
      const pricing = await aiService.recommendPrice({
        productId,
        productName: optimized.title || productNameOriginal.trim() || category,
        category: optimized.optimizationResult.recommendedCategory || category,
        currentSellerPrice: parseOptionalNum(price),
        costPrice: parseOptionalNum(costPrice),
        packagingCost: parseOptionalNum(packagingCost),
        shippingCost: parseOptionalNum(shippingCost),
        marketPriceRange: research.priceRange,
        isLiveMarketData: research.isLiveResearch,
        sourceLanguage,
      });
      setPricingRec(pricing);

      setIsApproved(false);
      setCurrentStep(2);
    } catch (err: any) {
      setPipelineError(
        err.response?.data?.message ||
          err.message ||
          'AI analysis pipeline encountered an error. Please try again.'
      );
    } finally {
      setIsAnalyzing(false);
      setPipelineStage('');
    }
  };

  const handleSelectiveRegenerate = async (target: 'title' | 'description' | 'keywords') => {
    setRegeneratingTarget(target);
    setStatusBanner(null);
    try {
      const basePayload = buildProductPayload();
      const optimized = await aiService.optimizeListing({
        ...basePayload,
        productId: savedProductId || undefined,
        analysisResult: analysisResult || undefined,
        marketResearch: marketResearch || undefined,
        regenerateTarget: target,
        existingTitle: reviewTitle,
        existingDescription: reviewDescription,
      });

      setOptimizationData(optimized);
      if (target === 'title') setReviewTitle(optimized.title);
      if (target === 'description') setReviewDescription(optimized.description);
      if (target === 'keywords') setReviewKeywords(optimized.keywords);
      setStatusBanner({
        type: 'success',
        text: `Regenerated ${target} successfully.`,
      });
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        text: err.response?.data?.message || `Failed to regenerate ${target}.`,
      });
    } finally {
      setRegeneratingTarget(null);
    }
  };

  const handleSaveDraft = async () => {
    setIsSaving(true);
    setStatusBanner(null);
    try {
      const payload = {
        ...buildProductPayload(),
        category: reviewCategory || category,
        generatedTitle: reviewTitle,
        generatedDescription: reviewDescription,
        generatedFeatures: reviewFeatures.filter((f) => f.trim()),
        generatedKeywords: reviewKeywords.filter((k) => k.trim()),
        missingInformation: analysisResult?.missingInformation || [],
        status: 'generated' as const,
      };

      if (savedProductId) {
        await productService.updateProduct(savedProductId, payload);
      } else {
        const created = await productService.createProduct(payload);
        setSavedProductId(created._id);
      }
      navigate('/products', { state: { message: 'Product saved to catalogue.' } });
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save product.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleApproveListing = async () => {
    setIsSaving(true);
    setStatusBanner(null);
    try {
      let id = savedProductId;
      if (!id) {
        const created = await productService.createProduct(buildProductPayload());
        id = created._id;
        setSavedProductId(id);
      }

      await productService.approveProduct(id, {
        generatedTitle: reviewTitle,
        generatedDescription: reviewDescription,
        generatedFeatures: reviewFeatures.filter((f) => f.trim()),
        generatedKeywords: reviewKeywords.filter((k) => k.trim()),
        category: reviewCategory || category,
        brand: brand.trim(),
        material: material.trim(),
        dimensions: dimensions.trim(),
        weight: weight.trim(),
        color: color.trim(),
        manufacturingLocation: manufacturingLocation.trim(),
        price: parseOptionalNum(price),
        stock: parseOptionalNum(stock) ?? 0,
        productIdentifiers: { gtin: gtin.trim(), gtinExemption },
      });

      setIsApproved(true);
      setStatusBanner({
        type: 'success',
        text: 'Listing approved! You can now publish directly to your connected Amazon account.',
      });
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to approve listing.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublishToAmazon = async () => {
    if (!savedProductId) return;
    setIsPublishing(true);
    setStatusBanner(null);
    try {
      const res = await marketplaceService.publishToAmazon(savedProductId);
      setStatusBanner({ type: 'success', text: res.message });
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        text:
          err.response?.data?.message ||
          'Publishing failed. Check Marketplaces connection or missing Amazon attributes.',
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleApplySuggestedPrice = (suggested: number) => {
    setPrice(String(suggested));
    setStatusBanner({
      type: 'success',
      text: `Updated selling price field to INR ${suggested}. Click Approve Listing to confirm.`,
    });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* 3-Step Progress Stepper */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        {[
          { step: 1 as const, title: '1. Product Input' },
          { step: 2 as const, title: '2. AI Intelligence & Market Research' },
          { step: 3 as const, title: '3. Two-Column Review & Publish' },
        ].map((item) => (
          <button
            key={item.step}
            type="button"
            onClick={() => {
              if (item.step === 1 || (item.step === 2 && analysisResult) || (item.step === 3 && optimizationData)) {
                setCurrentStep(item.step);
              }
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              currentStep === item.step
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>{item.title}</span>
          </button>
        ))}
      </div>

      {/* STEP 1: PRODUCT INPUT */}
      {currentStep === 1 && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Image & Language */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 mb-3">1. Product Photograph</h3>
                <ImageUploader
                  currentImageUrl={imageUrl}
                  onImageUploaded={(url: string) => setImageUrl(url)}
                  onImageRemoved={() => setImageUrl('')}
                />
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-900">2. Select Input Language</h3>
                <div className="grid grid-cols-3 gap-2">
                  {(['marathi', 'hindi', 'english'] as SourceLanguage[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setSourceLanguage(lang)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all ${
                        sourceLanguage === lang
                          ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {lang === 'marathi' ? 'मराठी' : lang === 'hindi' ? 'हिन्दी' : 'English'}
                    </button>
                  ))}
                </div>
                <div className="pt-1">
                  <LanguageBadge language={sourceLanguage} />
                </div>
              </div>
            </div>

            {/* Right: Voice / Text + Detailed Specifications */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    3. Product Details (Type or Speak)
                  </h3>
                </div>

                <AudioRecorder
                  sourceLanguage={sourceLanguage}
                  onTranscriptReceived={handleVoiceTranscript}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Product Name
                    </label>
                    <input
                      type="text"
                      value={productNameOriginal}
                      onChange={(e) => setProductNameOriginal(e.target.value)}
                      placeholder={namePlaceholders[sourceLanguage]}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Original Description <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={originalDescription}
                    onChange={(e) => setOriginalDescription(e.target.value)}
                    placeholder={descriptionPlaceholders[sourceLanguage]}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              {/* Specifications, Pricing & Identifiers */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <h3 className="text-sm font-bold text-slate-900">
                  4. Specifications, Pricing & Identifiers
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Brand</label>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="e.g. Karagir Crafts"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Material</label>
                    <input
                      type="text"
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      placeholder="e.g. Genuine Leather"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Color</label>
                    <input
                      type="text"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      placeholder="e.g. Brown"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Size / Dimensions
                    </label>
                    <input
                      type="text"
                      value={dimensions}
                      onChange={(e) => setDimensions(e.target.value)}
                      placeholder="e.g. 11 x 9 x 2 cm"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Weight</label>
                    <input
                      type="text"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      placeholder="e.g. 120 g"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Made In (Origin)
                    </label>
                    <input
                      type="text"
                      value={manufacturingLocation}
                      onChange={(e) => setManufacturingLocation(e.target.value)}
                      placeholder="e.g. Kolhapur, India"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Selling Price (INR)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="e.g. 599"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Stock</label>
                    <input
                      type="number"
                      min="0"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Cost Price (Opt.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value)}
                      placeholder="INR"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Packaging (Opt.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={packagingCost}
                      onChange={(e) => setPackagingCost(e.target.value)}
                      placeholder="INR"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Shipping (Opt.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={shippingCost}
                      onChange={(e) => setShippingCost(e.target.value)}
                      placeholder="INR"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 items-center">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Barcode / GTIN / EAN / UPC (Optional)
                    </label>
                    <input
                      type="text"
                      value={gtin}
                      onChange={(e) => setGtin(e.target.value)}
                      placeholder="12-14 digit barcode if available"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 pt-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={gtinExemption}
                      onChange={(e) => setGtinExemption(e.target.checked)}
                      className="rounded border-slate-300 text-teal-600"
                    />
                    <span>Handmade / Generic item eligible for GTIN exemption</span>
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Additional Information / Care Instructions
                  </label>
                  <input
                    type="text"
                    value={additionalInfo}
                    onChange={(e) => setAdditionalInfo(e.target.value)}
                    placeholder="Wash care, warranty, packaging notes..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>

              {pipelineError && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <span>{pipelineError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleAnalyzeMyProduct}
                  disabled={isAnalyzing}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white font-bold text-sm shadow-lg shadow-teal-600/20 flex items-center gap-2 disabled:opacity-60"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{pipelineStage || 'Running AI Intelligence...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Analyze My Product</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: AI PRODUCT INTELLIGENCE & MARKET RESEARCH */}
      {currentStep === 2 && analysisResult && (
        <div className="space-y-6">
          {/* AI Product Understanding Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <SearchCheck className="w-5 h-5 text-teal-600" />
                  <h3 className="text-lg font-bold text-slate-900">
                    AI Product Intelligence & Verification
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Identified Category:{' '}
                  <strong className="text-slate-800">{analysisResult.identifiedCategory}</strong> •{' '}
                  {analysisResult.confidenceSummary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCurrentStep(3)}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                Proceed to Review & Approve <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {analysisResult.explanationInSourceLanguage && (
              <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-950">
                <span className="text-xs font-bold uppercase block text-teal-700 mb-1">
                  Summary in {sourceLanguage}
                </span>
                {analysisResult.explanationInSourceLanguage}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <h4 className="text-xs font-bold uppercase text-slate-600">
                  Seller-Provided Facts (Verified Input)
                </h4>
                <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                  {analysisResult.sellerProvidedFacts.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-2">
                <h4 className="text-xs font-bold uppercase text-blue-800">
                  Image-Observed Characteristics
                </h4>
                {analysisResult.imageObservedCharacteristics.length > 0 ? (
                  <ul className="space-y-1 text-xs text-blue-900 list-disc pl-4">
                    {analysisResult.imageObservedCharacteristics.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">
                    No visual observations recorded (upload a clear image for visual inspection).
                  </p>
                )}
              </div>
            </div>

            {(analysisResult.contradictions.length > 0 ||
              analysisResult.unsupportedClaims.length > 0) && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                <h4 className="text-xs font-bold uppercase text-rose-800 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" /> Contradictions & Unsupported Claims
                </h4>
                <ul className="space-y-1 text-xs text-rose-900 list-disc pl-4">
                  {analysisResult.contradictions.map((c, i) => (
                    <li key={`c-${i}`}>
                      <strong>Contradiction:</strong> {c}
                    </li>
                  ))}
                  {analysisResult.unsupportedClaims.map((u, i) => (
                    <li key={`u-${i}`}>
                      <strong>Verification Needed:</strong> {u}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analysisResult.missingInformation.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                <h4 className="text-xs font-bold uppercase text-amber-800 flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4" /> Missing Information & Clarification Questions
                </h4>
                <ul className="space-y-1 text-xs text-amber-900 list-disc pl-4">
                  {analysisResult.missingInformation.map((m, i) => (
                    <li key={`m-${i}`}>{m}</li>
                  ))}
                  {analysisResult.clarificationQuestions.map((q, i) => (
                    <li key={`q-${i}`} className="font-medium">
                      {q}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-900 underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Go back & add missing specs
                </button>
              </div>
            )}
          </div>

          {marketResearch && <MarketResearchPanel report={marketResearch} />}
          {optimizationData && <QualityScoreCard qualityScore={optimizationData.optimizationResult.qualityScore} />}
          {pricingRec && (
            <PricingRecommendationPanel
              pricing={pricingRec}
              onApplySuggestedPrice={handleApplySuggestedPrice}
            />
          )}

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" /> Edit Product Inputs
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              Review Two-Column Listing & Approve <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: TWO-COLUMN REVIEW, APPROVAL & AMAZON PUBLISH */}
      {currentStep === 3 && (
        <div className="space-y-6">
          {statusBanner && (
            <div
              className={`p-4 rounded-xl border text-sm flex items-start gap-2.5 ${
                statusBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {statusBanner.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <span>{statusBanner.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT COLUMN: Original Seller Information */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 h-fit">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">Original Product Info</h3>
                <LanguageBadge language={sourceLanguage} />
              </div>

              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={productNameOriginal || 'Product'}
                  className="w-full h-52 object-cover rounded-xl border border-slate-200"
                />
              ) : (
                <div className="w-full h-40 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                  <Package className="w-8 h-8" />
                </div>
              )}

              <div>
                <span className="text-[11px] font-bold uppercase text-slate-400">
                  Original Product Name
                </span>
                <p className="text-sm font-semibold text-slate-900">
                  {productNameOriginal || 'Not provided'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase text-slate-400">
                  Original Description
                </span>
                <p className="text-xs text-slate-700 whitespace-pre-line bg-slate-50 p-3 rounded-xl border border-slate-200 mt-1">
                  {originalDescription}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
                <div>
                  <span className="text-slate-400">Material:</span>{' '}
                  <strong className="text-slate-800">{material || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Color:</span>{' '}
                  <strong className="text-slate-800">{color || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Size:</span>{' '}
                  <strong className="text-slate-800">{dimensions || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Weight:</span>{' '}
                  <strong className="text-slate-800">{weight || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Price:</span>{' '}
                  <strong className="text-slate-800">{price ? `INR ${price}` : '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Stock:</span>{' '}
                  <strong className="text-slate-800">{stock || '0'}</strong>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: AI-Optimized Listing (Editable) */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">
                  AI-Optimized English Listing
                </h3>
                {optimizationData && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">
                    Readiness Score: {optimizationData.optimizationResult.qualityScore.total}/100
                  </span>
                )}
              </div>

              {/* Editable Title + Regenerate */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">Optimized Title</label>
                  <button
                    type="button"
                    onClick={() => handleSelectiveRegenerate('title')}
                    disabled={regeneratingTarget !== null}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${regeneratingTarget === 'title' ? 'animate-spin' : ''}`}
                    />
                    Regenerate Title
                  </button>
                </div>
                <input
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold"
                />
              </div>

              {/* Editable Description + Regenerate */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    Optimized Description
                  </label>
                  <button
                    type="button"
                    onClick={() => handleSelectiveRegenerate('description')}
                    disabled={regeneratingTarget !== null}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${
                        regeneratingTarget === 'description' ? 'animate-spin' : ''
                      }`}
                    />
                    Regenerate Description
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={reviewDescription}
                  onChange={(e) => setReviewDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs leading-relaxed"
                />
              </div>

              {/* Editable Bullet Features */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">Key Features (5–8)</label>
                  <button
                    type="button"
                    onClick={() => setReviewFeatures([...reviewFeatures, ''])}
                    className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Feature
                  </button>
                </div>
                {reviewFeatures.map((feat, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={feat}
                      onChange={(e) => {
                        const copy = [...reviewFeatures];
                        copy[idx] = e.target.value;
                        setReviewFeatures(copy);
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setReviewFeatures(reviewFeatures.filter((_, i) => i !== idx))
                      }
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Keywords + Regenerate */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">SEO Keywords</label>
                  <button
                    type="button"
                    onClick={() => handleSelectiveRegenerate('keywords')}
                    disabled={regeneratingTarget !== null}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${
                        regeneratingTarget === 'keywords' ? 'animate-spin' : ''
                      }`}
                    />
                    Regenerate Keywords
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {reviewKeywords.map((kw, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-xs text-slate-800 border border-slate-200"
                    >
                      {kw}
                      <button
                        type="button"
                        onClick={() =>
                          setReviewKeywords(reviewKeywords.filter((_, i) => i !== idx))
                        }
                        className="text-slate-400 hover:text-rose-600"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newKeywordInput}
                    onChange={(e) => setNewKeywordInput(e.target.value)}
                    placeholder="Add custom keyword..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newKeywordInput.trim()) {
                        setReviewKeywords([...reviewKeywords, newKeywordInput.trim()]);
                        setNewKeywordInput('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Approval & Publish Actions */}
              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> Save Draft
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApproveListing}
                    disabled={isSaving}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                  >
                    {isSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    Approve Listing
                  </button>

                  {isApproved && savedProductId && (
                    <button
                      type="button"
                      onClick={handlePublishToAmazon}
                      disabled={isPublishing}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                    >
                      {isPublishing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      Publish to Amazon
                    </button>
                  )}

                  {savedProductId && (
                    <Link
                      to={`/products/${savedProductId}`}
                      className="px-3 py-2 text-xs font-semibold text-teal-700 hover:underline"
                    >
                      Open Full Product View
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
