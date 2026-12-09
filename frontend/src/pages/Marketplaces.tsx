import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Store,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  KeyRound,
  Unplug,
  Loader2,
  FlaskConical,
  ArrowRight,
} from 'lucide-react';
import {
  marketplaceService,
  MarketplacesOverviewResponse,
} from '../services/marketplaceService.js';
import { MarketplaceAccount } from '../types/index.js';

export const Marketplaces: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [overview, setOverview] = useState<MarketplacesOverviewResponse | null>(null);
  const [accounts, setAccounts] = useState<MarketplaceAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Manual LWA / Seller ID inputs
  const [externalSellerId, setExternalSellerId] = useState('');
  const [refreshTokenInput, setRefreshTokenInput] = useState('');
  const [accountLabel, setAccountLabel] = useState('Amazon.in Seller Central');

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [ov, accs] = await Promise.all([
        marketplaceService.getMarketplaces(),
        marketplaceService.getSellerAccounts(),
      ]);
      setOverview(ov);
      setAccounts(accs);
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to load marketplace connections.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const connected = searchParams.get('connected');
    const error = searchParams.get('error');
    if (connected) {
      setBanner({
        type: 'success',
        text: `Successfully connected your ${connected.toUpperCase()} Seller Central account.`,
      });
    } else if (error) {
      setBanner({ type: 'error', text: error });
    }
    loadData();
  }, []);

  const amazonAccount = accounts.find(
    (a) => a.marketplace === 'amazon' && a.status !== 'disconnected'
  );

  const handleStartAmazonOAuth = async () => {
    setActionLoading(true);
    setBanner(null);
    try {
      const authUrl = await marketplaceService.getAmazonAuthUrl();
      window.location.href = authUrl;
    } catch (err: any) {
      setBanner({
        type: 'error',
        text:
          err.response?.data?.message ||
          'Amazon OAuth app credentials are not yet configured on the server. Use Sandbox or Refresh Token mode below.',
      });
      setActionLoading(false);
    }
  };

  const handleConnectSandbox = async () => {
    setActionLoading(true);
    setBanner(null);
    try {
      await marketplaceService.connectAmazon({
        mode: 'sandbox',
        externalSellerId: externalSellerId.trim() || undefined,
        accountLabel: accountLabel.trim() || 'Amazon.in (Sandbox Mode)',
      });
      setBanner({
        type: 'success',
        text: 'Amazon Sandbox mode connected! You can now validate and simulate SP-API submissions safely.',
      });
      await loadData();
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to enable Sandbox mode.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleConnectRefreshToken = async (useServerEnvToken: boolean = false) => {
    if (!useServerEnvToken && !refreshTokenInput.trim()) {
      setBanner({ type: 'error', text: 'Please paste an Amazon LWA refresh token (Atzr|...).' });
      return;
    }
    setActionLoading(true);
    setBanner(null);
    try {
      const acc = await marketplaceService.connectAmazon({
        mode: 'refresh_token',
        refreshToken: useServerEnvToken ? undefined : refreshTokenInput.trim(),
        externalSellerId: externalSellerId.trim() || undefined,
        accountLabel: accountLabel.trim() || 'Amazon.in Seller Central',
      });
      setRefreshTokenInput('');
      setBanner({
        type: 'success',
        text: acc.isSandbox
          ? 'Refresh token stored securely (encrypted). Running in Sandbox mode until full LWA Client ID/Secret & production mode are configured.'
          : 'Amazon Seller Central account connected and verified!',
      });
      await loadData();
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to connect with refresh token.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDisconnectAmazon = async () => {
    setActionLoading(true);
    setBanner(null);
    try {
      await marketplaceService.disconnectAmazon();
      setBanner({ type: 'success', text: 'Amazon Seller Central account disconnected.' });
      await loadData();
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to disconnect account.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-7 h-7 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Marketplace Connections</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Connect your Amazon Seller Central account via SP-API OAuth or test safely in Sandbox mode.
          </p>
        </div>
        <Link
          to="/publishing"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700"
        >
          View Publishing Status <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {banner && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 text-sm ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Amazon Seller Central Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 font-bold text-lg">
              a
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">Amazon Seller Central (SP-API)</h3>
                {amazonAccount ? (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      amazonAccount.isSandbox
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {amazonAccount.isSandbox ? 'Connected (Sandbox Mode)' : 'Connected (Live)'}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                    Not Connected
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Marketplace ID: {overview?.amazonConfig.defaultMarketplaceId} • SP-API Mode:{' '}
                <span className="font-semibold uppercase">{overview?.amazonConfig.spApiMode}</span>
              </p>
            </div>
          </div>

          {amazonAccount && (
            <button
              onClick={handleDisconnectAmazon}
              disabled={actionLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
            >
              <Unplug className="w-4 h-4" /> Disconnect
            </button>
          )}
        </div>

        <div className="p-6 space-y-6">
          {amazonAccount && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-500 block">Account Label</span>
                <span className="font-semibold text-slate-900">{amazonAccount.accountLabel}</span>
              </div>
              <div>
                <span className="text-slate-500 block">External Seller ID</span>
                <span className="font-semibold text-slate-900">
                  {amazonAccount.externalSellerId || 'Sandbox Seller'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Auth Method / Security</span>
                <span className="font-semibold text-emerald-700 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  AES-256-GCM Encrypted
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Option 1: LWA OAuth */}
            <div className="p-4 rounded-xl border border-slate-200 space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ExternalLink className="w-4 h-4 text-teal-600" />
                  1. Amazon OAuth Flow
                </div>
                <p className="text-xs text-slate-600">
                  Authorize MarketMitra directly through Amazon Seller Central consent screen.
                </p>
                {!overview?.amazonConfig.oauthConfigured && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200">
                    Requires <code>AMAZON_LWA_CLIENT_ID</code>, <code>AMAZON_LWA_CLIENT_SECRET</code>, and{' '}
                    <code>AMAZON_SP_API_APP_ID</code> in backend <code>.env</code>.
                  </p>
                )}
              </div>
              <button
                onClick={handleStartAmazonOAuth}
                disabled={actionLoading || !overview?.amazonConfig.oauthConfigured}
                title={
                  !overview?.amazonConfig.oauthConfigured
                    ? 'Configure AMAZON_LWA_CLIENT_ID, AMAZON_LWA_CLIENT_SECRET, and AMAZON_SP_API_APP_ID first'
                    : 'Authorize via Amazon Seller Central'
                }
                className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {overview?.amazonConfig.oauthConfigured
                  ? 'Connect with Amazon OAuth'
                  : 'OAuth Env Keys Required'}
              </button>
            </div>

            {/* Option 2: Refresh Token */}
            <div className="p-4 rounded-xl border border-slate-200 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <KeyRound className="w-4 h-4 text-teal-600" />
                  2. Self-Authorized LWA Token
                </div>
                <input
                  type="text"
                  value={externalSellerId}
                  onChange={(e) => setExternalSellerId(e.target.value)}
                  placeholder="Amazon Seller / Merchant ID (optional)"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  type="password"
                  value={refreshTokenInput}
                  onChange={(e) => setRefreshTokenInput(e.target.value)}
                  placeholder="Paste LWA Refresh Token (Atzr|...)"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <button
                  onClick={() => handleConnectRefreshToken(false)}
                  disabled={actionLoading}
                  className="w-full py-2 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                >
                  Save & Connect Token
                </button>
                {overview?.amazonConfig.envRefreshTokenConfigured && (
                  <button
                    onClick={() => handleConnectRefreshToken(true)}
                    disabled={actionLoading}
                    className="w-full py-1.5 px-3 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold"
                  >
                    Use Configured Server Token
                  </button>
                )}
              </div>
            </div>

            {/* Option 3: Sandbox Mode */}
            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <FlaskConical className="w-4 h-4 text-amber-600" />
                  3. Sandbox / Testing Mode
                </div>
                <p className="text-xs text-slate-600">
                  Test attribute mapping, GTIN validation, and submission workflows safely without live
                  Seller Central credentials.
                </p>
                <input
                  type="text"
                  value={accountLabel}
                  onChange={(e) => setAccountLabel(e.target.value)}
                  placeholder="Account Label"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                />
              </div>
              <button
                onClick={handleConnectSandbox}
                disabled={actionLoading}
                className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
              >
                Enable Amazon Sandbox
              </button>
            </div>
          </div>

          {/* Setup Guide for Amazon LWA / SP-API Credentials */}
          <details className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-700">
            <summary className="font-bold text-slate-900 cursor-pointer">
              How to get AMAZON_LWA_CLIENT_ID, AMAZON_LWA_CLIENT_SECRET & AMAZON_SP_API_APP_ID
            </summary>
            <ol className="list-decimal pl-5 mt-3 space-y-1.5 leading-relaxed">
              <li>
                Sign in to <strong>Amazon Seller Central India</strong> (<code>sellercentral.amazon.in</code>) with a{' '}
                <strong>Professional Seller</strong> account.
              </li>
              <li>
                Go to <strong>Apps &amp; Services → Develop Apps</strong> (or register via the{' '}
                <strong>Solution Provider Portal</strong> if building a multi-seller app) and complete Developer
                Registration (PAN/GST &amp; security profile).
              </li>
              <li>
                Click <strong>Add new app client</strong>, choose <strong>SP-API</strong>, and select roles including{' '}
                <em>Product Listing</em> and <em>Catalog</em>. Set OAuth Redirect URI to{' '}
                <code>http://localhost:5000/api/marketplaces/amazon/callback</code>.
              </li>
              <li>
                Copy <strong>LWA Client Identifier</strong> (<code>amzn1.application-oa2-client...</code>) →{' '}
                <code>AMAZON_LWA_CLIENT_ID</code>.
              </li>
              <li>
                Copy <strong>LWA Client Secret</strong> (<code>amzn1.oa2-cs.v1...</code>) →{' '}
                <code>AMAZON_LWA_CLIENT_SECRET</code>.
              </li>
              <li>
                Copy your app&apos;s <strong>Application ID</strong> (<code>amzn1.sp.solution...</code> from the Develop Apps
                page URL or App Details) → <code>AMAZON_SP_API_APP_ID</code>, and your Merchant Token →{' '}
                <code>AMAZON_SELLER_ID</code>.
              </li>
            </ol>
          </details>
        </div>
      </div>

      {/* Multi-Marketplace Roadmap Adapters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {overview?.marketplaces
          .filter((m) => m.id !== 'amazon')
          .map((mp) => (
            <div
              key={mp.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 opacity-85"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-slate-500" />
                  <h4 className="font-bold text-sm text-slate-900">{mp.name}</h4>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                  Adapter Ready (Coming Soon)
                </span>
              </div>
              <p className="text-xs text-slate-500">{mp.description}</p>
            </div>
          ))}
      </div>
    </div>
  );
};

