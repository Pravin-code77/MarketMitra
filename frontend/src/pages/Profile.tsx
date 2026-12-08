import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building,
  Mail,
  Phone,
  Calendar,
  ShieldCheck,
  UserCheck,
  LogOut,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';

export const Profile: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/login', {
        state: { successMessage: 'You have signed out successfully.' },
        replace: true,
      });
    } catch (err) {
      console.error('[Profile] Logout error:', err);
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Seller Profile</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          View your registered seller credentials, business account details, and manage authentication.
        </p>
      </div>

      {/* Main Seller Profile Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-teal-500 to-blue-600 text-white font-black text-2xl sm:text-3xl flex items-center justify-center shadow-lg shadow-teal-500/20 shrink-0">
              {user?.name?.charAt(0).toUpperCase() || 'S'}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-extrabold text-slate-900 truncate">{user?.name}</h3>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Verified Seller
                </span>
              </div>
              <p className="text-sm font-medium text-slate-500">
                {user?.businessName || 'Independent Artisan / Seller'}
              </p>
            </div>
          </div>

          {/* Quick Header Log Out Button */}
          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition flex items-center gap-2 self-stretch sm:self-auto justify-center"
          >
            <LogOut className="w-4 h-4 text-rose-600" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Seller Information Details */}
        <div className="pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
            <div className="p-2 bg-white rounded-lg border border-slate-200 text-teal-600 shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Email Address</p>
              <p className="text-sm font-semibold text-slate-800 truncate mt-0.5">{user?.email}</p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
            <div className="p-2 bg-white rounded-lg border border-slate-200 text-teal-600 shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Phone Number</p>
              <p className="text-sm font-semibold text-slate-800 truncate mt-0.5">
                {user?.phone || 'Not provided'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
            <div className="p-2 bg-white rounded-lg border border-slate-200 text-teal-600 shrink-0">
              <Building className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Business / Brand</p>
              <p className="text-sm font-semibold text-slate-800 truncate mt-0.5">
                {user?.businessName || 'Direct Producer'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
            <div className="p-2 bg-white rounded-lg border border-slate-200 text-teal-600 shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Account Created</p>
              <p className="text-sm font-semibold text-slate-800 truncate mt-0.5">
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Active'}
              </p>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-teal-600" />
            MarketMitra Seller Node
          </span>
          <span className="font-medium text-slate-400">Account ID: {user?.id?.slice(-8)}</span>
        </div>
      </div>

      {/* Account Security & Sign Out Section */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-4">
        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
          Authentication & Session Management
        </h4>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
          <div>
            <p className="text-sm font-semibold text-slate-800">Active Seller Session</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Currently signed in as <span className="font-semibold text-slate-700">{user?.email}</span>
            </p>
          </div>

          <button
            type="button"
            disabled={isLoggingOut}
            onClick={() => setShowLogoutConfirm(true)}
            className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-sm transition flex items-center gap-2 disabled:opacity-50"
          >
            {isLoggingOut ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing Out...</span>
              </>
            ) : (
              <>
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900">Sign Out of MarketMitra?</h3>
              <p className="text-xs text-slate-500 mt-1.5">
                You will be returned to the sign-in screen. You can log back in at any time with your credentials.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 py-2 px-3 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={handleLogout}
                className="flex-1 py-2 px-3 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-1.5"
              >
                {isLoggingOut ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span>Confirm Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
