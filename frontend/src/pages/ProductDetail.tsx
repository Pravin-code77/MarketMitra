import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Package,
  ArrowLeft,
  Edit,
  Save,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Loader2,
  Plus,
  X,
  RefreshCw,
  Send,
  XCircle,
  Globe,
  IndianRupee,
  ShieldCheck,
} from 'lucide-react';
import { productService } from '../services/productService.js';
import { aiService } from '../services/aiService.js';
import {
  AmazonValidationResponse,
  marketplaceService,
} from '../services/marketplaceService.js';
import { Product, ProductStatus } from '../types/index.js';
import { StatusBadge } from '../components/StatusBadge.js';
import { LanguageBadge } from '../components/LanguageBadge.js';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal.js';
import { MarketResearchPanel } from '../components/MarketResearchPanel.js';
import { PricingRecommendationPanel } from '../components/PricingRecommendationPanel.js';
import { QualityScoreCard } from '../components/QualityScoreCard.js';

export const ProductDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isEditing, setIsEditing] = useState<boolean>(window.location.pathname.endsWith('/edit'));
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [publishBusy, setPublishBusy] = useState<boolean>(false);
  const [validationResult, setValidationResult] = useState<AmazonValidationResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Editable fields
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editFeatures, setEditFeatures] = useState<string[]>([]);
  const [editKeywords, setEditKeywords] = useState<string[]>([]);
  const [newKeyword, setNewKeyword] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editMaterial, setEditMaterial] = useState('');
  const [editDimensions, setEditDimensions] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editOrigin, setEditOrigin] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editGtin, setEditGtin] = useState('');
  const [editGtinExemption, setEditGtinExemption] = useState(true);
  const [editStatus, setEditStatus] = useState<ProductStatus>('draft');

  // Delete modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const hydrateProduct = (data: Product) => {
    setProduct(data);
    setEditTitle(data.generatedTitle || data.productNameOriginal || '');
    setEditDescription(data.generatedDescription || data.originalDescription || '');
    setEditFeatures(data.generatedFeatures || []);
    setEditKeywords(data.generatedKeywords || []);
    setEditCategory(data.category || 'General');
    setEditBrand(data.brand || '');
    setEditMaterial(data.material || '');
    setEditDimensions(data.dimensions || '');
    setEditWeight(data.weight || '');
    setEditColor(data.color || '');
    setEditOrigin(data.manufacturingLocation || '');
    setEditPrice(data.price !== undefined ? String(data.price) : '');
    setEditStock(data.stock !== undefined ? String(data.stock) : '0');
    setEditGtin(data.productIdentifiers?.gtin || '');
    setEditGtinExemption(data.productIdentifiers?.gtinExemption ?? true);
    setEditStatus(data.status || 'draft');
  };

  const fetchProduct = async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const data = await productService.getProductById(id);
      hydrateProduct(data);
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.message || 'Failed to load product. Please verify ownership.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProduct();
  }, [id]);

  const handleSaveChanges = async () => {
    if (!id) return;
    setIsSaving(true);
    setErrorMessage(null);
    setSuccessBanner(null);
    try {
      const updated = await productService.updateProduct(id, {
        generatedTitle: editTitle,
        generatedDescription: editDescription,
        generatedFeatures: editFeatures.filter((f) => f.trim()),
        generatedKeywords: editKeywords.filter((k) => k.trim()),
        category: editCategory,
        brand: editBrand,
        material: editMaterial,
        dimensions: editDimensions,
        weight: editWeight,
        color: editColor,
        manufacturingLocation: editOrigin,
        price: editPrice ? Number(editPrice) : undefined,
        stock: editStock ? Number(editStock) : 0,
        productIdentifiers: { gtin: editGtin.trim(), gtinExemption: editGtinExemption },
        status: editStatus,
      });
      hydrateProduct({ ...product!, ...updated });
      setIsEditing(false);
      setSuccessBanner('Product changes saved successfully.');
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Failed to update product listing.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApprove = async () => {
    if (!id) return;
    setIsSaving(true);
    setErrorMessage(null);
    setSuccessBanner(null);
    try {
      const updated = await productService.approveProduct(id, {
        generatedTitle: editTitle,
        generatedDescription: editDescription,
        generatedFeatures: editFeatures.filter((f) => f.trim()),
        generatedKeywords: editKeywords.filter((k) => k.trim()),
        category: editCategory,
        brand: editBrand,
        material: editMaterial,
        dimensions: editDimensions,
        weight: editWeight,
        color: editColor,
        manufacturingLocation: editOrigin,
        price: editPrice ? Number(editPrice) : undefined,
        stock: editStock ? Number(editStock) : 0,
        productIdentifiers: { gtin: editGtin.trim(), gtinExemption: editGtinExemption },
      });
      hydrateProduct({ ...product!, ...updated });
      setIsEditing(false);
      setSuccessBanner('Listing approved! Ready to validate and publish to Amazon.');
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Failed to approve product.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReject = async () => {
    if (!id) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const updated = await productService.rejectProduct(id, 'Marked for revision by seller');
      hydrateProduct({ ...product!, ...updated });
      setSuccessBanner('Listing marked as rejected for revision.');
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Failed to reject listing.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunAI = async (
    mode: 'analyze' | 'research' | 'optimize' | 'price' | 'regen_title' | 'regen_desc' | 'regen_kw'
  ) => {
    if (!product || !id) return;
    setAiBusy(mode);
    setErrorMessage(null);
    setSuccessBanner(null);

    try {
      if (mode === 'analyze') {
        await aiService.analyzeProduct({
          productId: id,
          productNameOriginal: product.productNameOriginal,
          sourceLanguage: product.sourceLanguage,
          originalDescription: product.originalDescription,
          category: editCategory,
          brand: editBrand,
          material: editMaterial,
          dimensions: editDimensions,
          weight: editWeight,
          color: editColor,
          manufacturingLocation: editOrigin,
          price: editPrice ? Number(editPrice) : undefined,
          stock: editStock ? Number(editStock) : undefined,
          originalImageUrl: product.originalImageUrl,
        });
        setSuccessBanner('AI Product Intelligence analysis updated.');
      } else if (mode === 'research') {
        await aiService.conductMarketResearch({
          productId: id,
          productName: product.productNameOriginal || editTitle || editCategory,
          category: editCategory,
          description: product.originalDescription,
          material: editMaterial,
          brand: editBrand,
          currentPrice: editPrice ? Number(editPrice) : undefined,
          sourceLanguage: product.sourceLanguage,
        });
        setSuccessBanner('Market research report updated.');
      } else if (mode === 'price') {
        await aiService.recommendPrice({
          productId: id,
          productName: editTitle || product.productNameOriginal || editCategory,
          category: editCategory,
          currentSellerPrice: editPrice ? Number(editPrice) : undefined,
          costPrice: product.costPrice,
          packagingCost: product.packagingCost,
          shippingCost: product.shippingCost,
          marketPriceRange: product.latestResearch?.priceRange,
          isLiveMarketData: product.latestResearch?.isLiveResearch,
          sourceLanguage: product.sourceLanguage,
        });
        setSuccessBanner('Pricing recommendation updated.');
      } else {
        const target =
          mode === 'regen_title'
            ? 'title'
            : mode === 'regen_desc'
            ? 'description'
            : mode === 'regen_kw'
            ? 'keywords'
            : 'all';
        await aiService.optimizeListing({
          productId: id,
          productNameOriginal: product.productNameOriginal,
          sourceLanguage: product.sourceLanguage,
          originalDescription: product.originalDescription,
          category: editCategory,
          brand: editBrand,
          material: editMaterial,
          dimensions: editDimensions,
          weight: editWeight,
          color: editColor,
          manufacturingLocation: editOrigin,
          originalImageUrl: product.originalImageUrl,
          analysisResult: product.analysisResult,
          marketResearch: product.latestResearch,
          regenerateTarget: target,
          existingTitle: editTitle,
          existingDescription: editDescription,
        });
        setSuccessBanner(`Optimized listing (${target}) regenerated.`);
      }

      await fetchProduct();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'AI operation failed.');
    } finally {
      setAiBusy(null);
    }
  };

  const handleValidateAmazon = async () => {
    if (!id) return;
    setPublishBusy(true);
    setErrorMessage(null);
    try {
      const res = await marketplaceService.validateForAmazon(id);
      setValidationResult(res);
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Amazon pre-flight validation failed.');
    } finally {
      setPublishBusy(false);
    }
  };

  const handlePublishAmazon = async (isRetry: boolean = false) => {
    if (!id) return;
    setPublishBusy(true);
    setErrorMessage(null);
    setSuccessBanner(null);
    try {
      const res = isRetry
        ? await marketplaceService.retryAmazonPublish(id)
        : await marketplaceService.publishToAmazon(id);
      setSuccessBanner(res.message);
      await fetchProduct();
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.message || 'Amazon publishing failed. Check Marketplace Connections.'
      );
      await fetchProduct();
    } finally {
      setPublishBusy(false);
    }
  };

  const handleSyncAmazon = async () => {
    if (!id) return;
    setPublishBusy(true);
    setErrorMessage(null);
    try {
      const res = await marketplaceService.getAmazonStatus(id, true);
      setSuccessBanner(
        `Synced status: ${res.listing?.status || 'checked'} (${
          res.listing?.isSandbox ? 'Sandbox Mode' : 'Live SP-API'
        }).`
      );
      await fetchProduct();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Failed to sync Amazon status.');
    } finally {
      setPublishBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    setIsDeleting(true);
    try {
      await productService.deleteProduct(id);
      navigate('/products', { state: { message: 'Product deleted.' } });
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Failed to delete product.');
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
        <p className="text-sm font-semibold text-slate-800">{errorMessage || 'Product not found'}</p>
        <Link to="/products" className="text-xs font-bold text-teal-600 underline">
          Back to Products
        </Link>
      </div>
    );
  }

  const latestAmazonListing = product.marketplaceListings?.find(
    (l) => l.marketplace === 'amazon'
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/products"
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                {product.generatedTitle || product.productNameOriginal || 'Product Review'}
              </h2>
              <StatusBadge status={product.status} />
              <LanguageBadge language={product.sourceLanguage} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Category: {product.category} • Updated {new Date(product.updatedAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsEditing(!isEditing)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <Edit className="w-3.5 h-3.5" /> {isEditing ? 'Cancel Edit' : 'Edit Fields'}
          </button>
          <button
            onClick={() => setShowDeleteModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-900 flex items-start gap-2">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successBanner && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-start gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {/* AI Action Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-500 uppercase mr-2">AI Actions:</span>
        <button
          onClick={() => handleRunAI('analyze')}
          disabled={aiBusy !== null}
          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5 text-teal-600" />
          {aiBusy === 'analyze' ? 'Analyzing...' : 'Run Product Analysis'}
        </button>
        <button
          onClick={() => handleRunAI('research')}
          disabled={aiBusy !== null}
          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
        >
          <Globe className="w-3.5 h-3.5 text-teal-600" />
          {aiBusy === 'research' ? 'Researching...' : 'Run Market Research'}
        </button>
        <button
          onClick={() => handleRunAI('optimize')}
          disabled={aiBusy !== null}
          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-teal-600 ${aiBusy === 'optimize' ? 'animate-spin' : ''}`} />
          Optimize Full Listing
        </button>
        <button
          onClick={() => handleRunAI('price')}
          disabled={aiBusy !== null}
          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
        >
          <IndianRupee className="w-3.5 h-3.5 text-teal-600" />
          {aiBusy === 'price' ? 'Calculating...' : 'Pricing Insight'}
        </button>
      </div>

      {/* TWO-COLUMN REVIEW INTERFACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Original Product Information & Intelligence */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2">
              Original Seller Information
            </h3>

            {product.originalImageUrl ? (
              <img
                src={product.originalImageUrl}
                alt={product.productNameOriginal || 'Product'}
                className="w-full h-56 object-cover rounded-xl border border-slate-200"
              />
            ) : (
              <div className="w-full h-44 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                <Package className="w-10 h-10" />
              </div>
            )}

            <div>
              <span className="text-[11px] font-bold uppercase text-slate-400">Original Name</span>
              <p className="text-sm font-semibold text-slate-900">
                {product.productNameOriginal || 'Not specified'}
              </p>
            </div>

            <div>
              <span className="text-[11px] font-bold uppercase text-slate-400">
                Original Description ({product.sourceLanguage})
              </span>
              <p className="text-xs text-slate-700 whitespace-pre-line bg-slate-50 p-3 rounded-xl border border-slate-200 mt-1">
                {product.originalDescription}
              </p>
            </div>

            {/* Editable Seller Specifications */}
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
              <div>
                <label className="text-slate-500 block">Material</label>
                {isEditing ? (
                  <input
                    value={editMaterial}
                    onChange={(e) => setEditMaterial(e.target.value)}
                    className="w-full px-2 py-1 border border-slate-300 rounded mt-0.5"
                  />
                ) : (
                  <span className="font-semibold text-slate-900">{product.material || '—'}</span>
                )}
              </div>
              <div>
                <label className="text-slate-500 block">Color</label>
                {isEditing ? (
                  <input
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    className="w-full px-2 py-1 border border-slate-300 rounded mt-0.5"
                  />
                ) : (
                  <span className="font-semibold text-slate-900">{product.color || '—'}</span>
                )}
              </div>
              <div>
                <label className="text-slate-500 block">Dimensions</label>
                {isEditing ? (
                  <input
                    value={editDimensions}
                    onChange={(e) => setEditDimensions(e.target.value)}
                    className="w-full px-2 py-1 border border-slate-300 rounded mt-0.5"
                  />
                ) : (
                  <span className="font-semibold text-slate-900">{product.dimensions || '—'}</span>
                )}
              </div>
              <div>
                <label className="text-slate-500 block">Weight</label>
                {isEditing ? (
                  <input
                    value={editWeight}
                    onChange={(e) => setEditWeight(e.target.value)}
                    className="w-full px-2 py-1 border border-slate-300 rounded mt-0.5"
                  />
                ) : (
                  <span className="font-semibold text-slate-900">{product.weight || '—'}</span>
                )}
              </div>
              <div>
                <label className="text-slate-500 block">Origin</label>
                {isEditing ? (
                  <input
                    value={editOrigin}
                    onChange={(e) => setEditOrigin(e.target.value)}
                    className="w-full px-2 py-1 border border-slate-300 rounded mt-0.5"
                  />
                ) : (
                  <span className="font-semibold text-slate-900">
                    {product.manufacturingLocation || '—'}
                  </span>
                )}
              </div>
              <div>
                <label className="text-slate-500 block">Price / Stock</label>
                {isEditing ? (
                  <div className="flex gap-1 mt-0.5">
                    <input
                      type="number"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      placeholder="INR"
                      className="w-1/2 px-2 py-1 border border-slate-300 rounded"
                    />
                    <input
                      type="number"
                      value={editStock}
                      onChange={(e) => setEditStock(e.target.value)}
                      placeholder="Qty"
                      className="w-1/2 px-2 py-1 border border-slate-300 rounded"
                    />
                  </div>
                ) : (
                  <span className="font-semibold text-slate-900">
                    {product.price ? `INR ${product.price}` : '—'} ({product.stock ?? 0} qty)
                  </span>
                )}
              </div>
            </div>
          </div>

          {product.analysisResult && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h4 className="text-sm font-bold text-slate-900">AI Verification Notes</h4>
              {product.analysisResult.missingInformation?.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <strong>Missing Information:</strong>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    {product.analysisResult.missingInformation.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
              {product.analysisResult.unsupportedClaims?.length > 0 && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                  <strong>Claims Needing Evidence:</strong>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    {product.analysisResult.unsupportedClaims.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: AI-Optimized Listing + Approval + Amazon Publishing */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">AI-Optimized English Listing</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleRunAI('regen_title')}
                  disabled={aiBusy !== null}
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  Regen Title
                </button>
                <span className="text-slate-300">|</span>
                <button
                  onClick={() => handleRunAI('regen_desc')}
                  disabled={aiBusy !== null}
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  Regen Desc
                </button>
                <span className="text-slate-300">|</span>
                <button
                  onClick={() => handleRunAI('regen_kw')}
                  disabled={aiBusy !== null}
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  Regen Keywords
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">English Title</label>
              {isEditing ? (
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold"
                />
              ) : (
                <p className="text-sm font-bold text-slate-900">{editTitle || 'Not generated yet'}</p>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                English Description
              </label>
              {isEditing ? (
                <textarea
                  rows={5}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              ) : (
                <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                  {editDescription}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-600">Bullet Features</label>
                {isEditing && (
                  <button
                    type="button"
                    onClick={() => setEditFeatures([...editFeatures, ''])}
                    className="text-xs text-teal-700 font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add
                  </button>
                )}
              </div>
              {isEditing ? (
                <div className="space-y-1.5">
                  {editFeatures.map((f, idx) => (
                    <div key={idx} className="flex gap-1.5">
                      <input
                        value={f}
                        onChange={(e) => {
                          const c = [...editFeatures];
                          c[idx] = e.target.value;
                          setEditFeatures(c);
                        }}
                        className="flex-1 px-2.5 py-1 rounded border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setEditFeatures(editFeatures.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                  {editFeatures.map((f, idx) => (
                    <li key={idx}>{f}</li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">SEO Keywords</label>
              <div className="flex flex-wrap gap-1.5">
                {editKeywords.map((kw, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs text-slate-700 inline-flex items-center gap-1"
                  >
                    {kw}
                    {isEditing && (
                      <button
                        type="button"
                        onClick={() => setEditKeywords(editKeywords.filter((_, i) => i !== idx))}
                      >
                        &times;
                      </button>
                    )}
                  </span>
                ))}
              </div>
              {isEditing && (
                <div className="flex gap-2 mt-2">
                  <input
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                    placeholder="Add keyword..."
                    className="flex-1 px-2.5 py-1 border border-slate-300 rounded text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newKeyword.trim()) {
                        setEditKeywords([...editKeywords, newKeyword.trim()]);
                        setNewKeyword('');
                      }
                    }}
                    className="px-3 py-1 bg-slate-100 rounded text-xs font-semibold"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>

            {/* Approval / Save Bar */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              {isEditing ? (
                <button
                  onClick={handleSaveChanges}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> Save Changes
                </button>
              ) : (
                <div />
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleReject}
                  disabled={isSaving}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
                >
                  <XCircle className="w-4 h-4 text-slate-500" /> Reject
                </button>
                <button
                  onClick={handleApprove}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> Approve Listing
                </button>
              </div>
            </div>
          </div>

          {/* Direct Amazon Publishing Panel */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-teal-600" />
                <h3 className="text-base font-bold text-slate-900">Amazon Seller Central Publishing</h3>
              </div>
              <Link to="/marketplaces" className="text-xs font-semibold text-teal-700 hover:underline">
                Manage Amazon Account
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleValidateAmazon}
                disabled={publishBusy}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                1. Validate Amazon Fields
              </button>
              <button
                onClick={() => handlePublishAmazon(false)}
                disabled={publishBusy || product.status !== 'approved'}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {publishBusy ? 'Submitting...' : '2. Publish to Amazon'}
              </button>
              {latestAmazonListing && (
                <>
                  <button
                    onClick={handleSyncAmazon}
                    disabled={publishBusy}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Sync Status
                  </button>
                  {(latestAmazonListing.status === 'failed' ||
                    latestAmazonListing.status === 'action_required') && (
                    <button
                      onClick={() => handlePublishAmazon(true)}
                      disabled={publishBusy}
                      className="px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-bold"
                    >
                      Retry Publish
                    </button>
                  )}
                </>
              )}
            </div>

            {product.status !== 'approved' && !latestAmazonListing && (
              <p className="text-xs text-slate-500">
                Approve the listing above before submitting to Amazon Seller Central.
              </p>
            )}

            {validationResult && (
              <div
                className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                  validationResult.valid
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="font-bold">
                  Amazon Product Type: {validationResult.resolvedProductType} —{' '}
                  {validationResult.valid ? 'Ready to Submit' : 'Missing Mandatory Fields'}
                </div>
                {validationResult.errors.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5">
                    {validationResult.errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                )}
                {validationResult.warnings.length > 0 && (
                  <ul className="list-disc pl-4 text-amber-800 space-y-0.5">
                    {validationResult.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {latestAmazonListing && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    SKU: {latestAmazonListing.sku} • Status:{' '}
                    {latestAmazonListing.status.toUpperCase()}
                  </span>
                  {latestAmazonListing.isSandbox && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold text-[11px]">
                      Sandbox Simulation
                    </span>
                  )}
                </div>
                {latestAmazonListing.submissionId && (
                  <p className="text-slate-600">Submission ID: {latestAmazonListing.submissionId}</p>
                )}
                {latestAmazonListing.errorDetails && (
                  <p className="text-rose-700 font-medium">{latestAmazonListing.errorDetails}</p>
                )}
                {latestAmazonListing.processingReport?.note && (
                  <p className="text-slate-600">{latestAmazonListing.processingReport.note}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quality Score, Market Research & Pricing Sections */}
      {product.optimizationResult?.qualityScore && (
        <QualityScoreCard qualityScore={product.optimizationResult.qualityScore} />
      )}
      {product.latestResearch && <MarketResearchPanel report={product.latestResearch} />}
      {product.pricingRecommendation && (
        <PricingRecommendationPanel
          pricing={product.pricingRecommendation}
          onApplySuggestedPrice={(suggested) => {
            setEditPrice(String(suggested));
            setIsEditing(true);
            setSuccessBanner(
              `Suggested price INR ${suggested} copied into Price field. Save or Approve to apply.`
            );
          }}
        />
      )}

      <DeleteConfirmModal
        isOpen={showDeleteModal}
        productTitle={product.generatedTitle || product.productNameOriginal || 'this product'}
        isDeleting={isDeleting}
        onCancel={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
};
