import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  CheckCircle2,
  Clock,
  Sparkles,
  Plus,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  Languages,
} from 'lucide-react';
import { productService } from '../services/productService.js';
import { DashboardStats } from '../types/index.js';
import { StatCard } from '../components/StatCard.js';
import { StatusBadge } from '../components/StatusBadge.js';
import { LanguageBadge } from '../components/LanguageBadge.js';
import { useAuth } from '../context/AuthContext.js';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchStats = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await productService.getDashboardStats();
      setStats(data);
    } catch (err: any) {
      console.error('[Dashboard] Error fetching stats:', err);
      setErrorMessage(
        err.response?.data?.message || 'Failed to load dashboard metrics from backend.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 bg-slate-200 rounded-2xl"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-200 rounded-xl"></div>
          ))}
        </div>
        <div className="h-64 bg-slate-200 rounded-2xl"></div>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="p-8 bg-white rounded-2xl border border-rose-200 text-center space-y-4">
        <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-full mx-auto flex items-center justify-center">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-slate-800">Error Loading Dashboard</h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto">{errorMessage}</p>
        <button
          onClick={fetchStats}
          className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold rounded-lg shadow inline-flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" /> Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-navy-800 to-teal-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl shadow-slate-900/10">
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
                AI Product Intelligence
              </span>
              <span className="text-xs text-slate-400">
                {stats?.connectedMarketplaces ? `${stats.connectedMarketplaces} Connected Marketplace(s)` : 'Marketplace Ready'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.name || 'Seller'}!
            </h2>
            <p className="text-sm text-slate-300 mt-1 max-w-xl">
              Catalog your products by entering details or speaking in{' '}
              <span className="text-amber-300 font-semibold">Marathi</span>,{' '}
              <span className="text-sky-300 font-semibold">Hindi</span>, or{' '}
              <span className="text-emerald-300 font-semibold">English</span>. MarketMitra transforms them into marketplace-ready listings.
            </p>
          </div>

          <Link
            to="/products/new"
            className="shrink-0 px-5 py-3 bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 text-white font-bold text-sm rounded-xl shadow-lg shadow-teal-500/30 transition-all hover:scale-105 active:scale-95 flex items-center gap-2.5"
          >
            <Plus className="w-5 h-5" />
            <span>Add New Product</span>
          </Link>
        </div>
      </div>

      {/* Real Statistics Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Products"
          value={stats?.totalProducts ?? 0}
          subtitle="All cataloged items"
          icon={Package}
          color="teal"
        />
        <StatCard
          title="Approved Listings"
          value={stats?.approvedProducts ?? 0}
          subtitle="Ready for Amazon publishing"
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard
          title="AI Optimized"
          value={stats?.generatedProducts ?? 0}
          subtitle="Generated, pending review"
          icon={Sparkles}
          color="blue"
        />
        <StatCard
          title="Published / Drafts"
          value={(stats?.publishedProducts ?? 0) + (stats?.draftProducts ?? 0)}
          subtitle={`${stats?.publishedProducts ?? 0} live • ${stats?.draftProducts ?? 0} drafts`}
          icon={Clock}
          color="amber"
        />
      </div>

      {/* Multilingual Ingestion Breakdown */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Languages className="w-5 h-5 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-900">Multilingual Ingestion Activity</h3>
          </div>
          <span className="text-xs text-slate-500 font-medium">Source Language Distribution</span>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="p-3.5 rounded-lg bg-orange-50 border border-orange-100 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-orange-800">मराठी (Marathi)</p>
              <p className="text-xl font-bold text-orange-950 mt-0.5">
                {stats?.languageBreakdown?.marathi ?? 0}
              </p>
            </div>
            <span className="text-xs font-mono text-orange-600 font-bold">MR</span>
          </div>

          <div className="p-3.5 rounded-lg bg-sky-50 border border-sky-100 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-sky-800">हिन्दी (Hindi)</p>
              <p className="text-xl font-bold text-sky-950 mt-0.5">
                {stats?.languageBreakdown?.hindi ?? 0}
              </p>
            </div>
            <span className="text-xs font-mono text-sky-600 font-bold">HI</span>
          </div>

          <div className="p-3.5 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-indigo-800">English</p>
              <p className="text-xl font-bold text-indigo-950 mt-0.5">
                {stats?.languageBreakdown?.english ?? 0}
              </p>
            </div>
            <span className="text-xs font-mono text-indigo-600 font-bold">EN</span>
          </div>
        </div>
      </div>

      {/* Recently Added Products */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Recently Cataloged Products</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live products retrieved from your authenticated MongoDB repository
            </p>
          </div>
          <Link
            to="/products"
            className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1 hover:underline"
          >
            View All Products <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {stats?.recentProducts && stats.recentProducts.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {stats.recentProducts.map((product) => (
              <div
                key={product._id}
                className="p-4 sm:px-6 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {product.originalImageUrl ? (
                      <img
                        src={product.originalImageUrl}
                        alt={product.generatedTitle || product.productNameOriginal}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-slate-900 truncate">
                      {product.generatedTitle || product.productNameOriginal || 'Untitled Product'}
                    </h4>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <LanguageBadge language={product.sourceLanguage} />
                      <span className="text-xs text-slate-400">&bull;</span>
                      <span className="text-xs text-slate-600">{product.category}</span>
                      {product.brand && (
                        <>
                          <span className="text-xs text-slate-400">&bull;</span>
                          <span className="text-xs text-slate-500 font-medium">{product.brand}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                  <StatusBadge status={product.status} />
                  <Link
                    to={`/products/${product._id}`}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
              <Package className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-800">No Products Cataloged Yet</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Start by uploading your first product image and description in Marathi, Hindi, or English.
            </p>
            <Link
              to="/products/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Add First Product
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
