import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Send,
  RefreshCw,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Store,
} from 'lucide-react';
import { marketplaceService } from '../services/marketplaceService.js';
import { MarketplaceListing } from '../types/index.js';

export const PublishingStatus: React.FC = () => {
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadHistory = async () => {
    setIsLoading(true);
    try {
      const data = await marketplaceService.getPublishingHistory();
      setListings(data);
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to fetch publishing status history.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleSync = async (productId: string) => {
    setBusyId(productId);
    setBanner(null);
    try {
      const res = await marketplaceService.getAmazonStatus(productId, true);
      setBanner({
        type: 'success',
        text: `Synced listing status: ${res.listing?.status || 'updated'}.`,
      });
      await loadHistory();
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to sync status with Amazon.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRetry = async (productId: string) => {
    setBusyId(productId);
    setBanner(null);
    try {
      const res = await marketplaceService.retryAmazonPublish(productId);
      setBanner({ type: 'success', text: res.message });
      await loadHistory();
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Retry submission failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const statusPill = (status: MarketplaceListing['status']) => {
    switch (status) {
      case 'published':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'submitted':
      case 'processing':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'failed':
      case 'action_required':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Marketplace Publishing Status</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track Amazon SP-API submissions, processing reports, errors, and status syncs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/marketplaces"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700"
          >
            <Store className="w-4 h-4" /> Connections
          </Link>
          <button
            onClick={loadHistory}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-start gap-2.5 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {isLoading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-teal-600" />
        </div>
      ) : listings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <Send className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Marketplace Submissions Yet</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Approve an optimized product listing and click "Publish to Amazon" from the product
            review screen to see submission status here.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 text-white text-sm font-semibold rounded-lg"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {listings.map((item) => {
            const prod = typeof item.productId === 'object' ? item.productId : null;
            const prodId = prod?._id || String(item.productId);
            const title = prod?.generatedTitle || prod?.productNameOriginal || item.sku;

            return (
              <div
                key={item._id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/products/${prodId}`}
                        className="text-base font-bold text-slate-900 hover:text-teal-700"
                      >
                        {title}
                      </Link>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusPill(
                          item.status
                        )}`}
                      >
                        {item.status.replace('_', ' ').toUpperCase()}
                      </span>
                      {item.isSandbox && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          Sandbox Mode
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                      <span>Marketplace: {item.marketplace.toUpperCase()}</span>
                      <span>SKU: {item.sku}</span>
                      {item.submissionId && <span>Submission ID: {item.submissionId}</span>}
                      {item.externalListingId && <span>ASIN: {item.externalListingId}</span>}
                      {item.lastSyncedAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Synced {new Date(item.lastSyncedAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSync(prodId)}
                      disabled={busyId === prodId}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${busyId === prodId ? 'animate-spin' : ''}`}
                      />
                      Sync Status
                    </button>
                    {(item.status === 'failed' || item.status === 'action_required') && (
                      <button
                        onClick={() => handleRetry(prodId)}
                        disabled={busyId === prodId}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Retry Publish
                      </button>
                    )}
                  </div>
                </div>

                {item.errorDetails && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    <strong>Processing Issues:</strong> {item.errorDetails}
                  </div>
                )}

                {item.processingReport?.note && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    {item.processingReport.note}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

