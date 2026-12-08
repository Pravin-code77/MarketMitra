import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { ShoppingBag, Sparkles, ShieldCheck } from 'lucide-react';

export const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-navy-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center gap-3 group">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-500 to-blue-600 flex items-center justify-center text-white shadow-xl shadow-teal-500/20 group-hover:scale-105 transition-transform">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <span className="text-2xl font-black tracking-tight text-white">MarketMitra</span>
        </Link>
        <p className="mt-2 text-sm text-slate-400 flex items-center justify-center gap-1.5">
          <Sparkles className="w-4 h-4 text-teal-400" />
          AI-Driven Multilingual Digital Market Linkage
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-8 px-6 shadow-2xl shadow-black/40 rounded-2xl sm:px-10 border border-slate-100">
          <Outlet />
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-teal-400" />
          <span>Secure Seller Portal &bull; Phase 1 Production Architecture</span>
        </div>
      </div>
    </div>
  );
};
