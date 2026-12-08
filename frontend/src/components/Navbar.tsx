import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Plus, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';

interface NavbarProps {
  onOpenMobileMenu: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenMobileMenu }) => {
  const { user } = useAuth();
  const location = useLocation();

  const getPageTitle = (pathname: string) => {
    if (pathname === '/dashboard') return 'Seller Overview Dashboard';
    if (pathname === '/products') return 'Product Catalogue';
    if (pathname === '/products/new') return 'AI Product Intelligence & Listing';
    if (pathname.includes('/products/review')) return 'AI Listing Review & Approval';
    if (pathname.includes('/products/') && pathname.includes('/edit')) return 'Edit Product Listing';
    if (pathname.includes('/products/')) return 'Product Review & Publishing';
    if (pathname === '/marketplaces') return 'Marketplace Connections';
    if (pathname === '/publishing') return 'Publishing Status';
    if (pathname === '/profile') return 'Seller Profile';
    return 'MarketMitra';
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-lg font-bold text-slate-800">{getPageTitle(location.pathname)}</h1>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Link
          to="/products/new"
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold rounded-lg shadow-sm shadow-teal-600/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Add Product</span>
        </Link>

        <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
          <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 font-bold text-sm">
            {user?.name ? user.name.charAt(0).toUpperCase() : <User className="w-4 h-4" />}
          </div>
          <div className="hidden md:block text-left">
            <p className="text-xs font-semibold text-slate-800 truncate max-w-[120px]">{user?.name}</p>
            <p className="text-[11px] text-slate-500 truncate max-w-[120px]">{user?.businessName || 'Seller'}</p>
          </div>
        </div>
      </div>
    </header>
  );
};
