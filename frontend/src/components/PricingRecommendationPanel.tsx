import React from 'react';
import { IndianRupee, AlertTriangle, Check } from 'lucide-react';
import { PricingRecommendation } from '../types/index.js';

interface PricingRecommendationPanelProps {
  pricing: PricingRecommendation;
  onApplySuggestedPrice?: (price: number) => void;
}

export const PricingRecommendationPanel: React.FC<PricingRecommendationPanelProps> = ({
  pricing,
  onApplySuggestedPrice,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <IndianRupee className="w-5 h-5 text-teal-600" />
          <h3 className="text-base font-bold text-slate-900">AI Pricing Recommendation</h3>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
          {pricing.isEstimate ? 'Advisory Estimate' : 'Market-Backed'}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <div className="text-[11px] text-slate-500 font-medium">Current Price</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">
            {pricing.currentSellerPrice !== undefined
              ? `INR ${pricing.currentSellerPrice}`
              : 'Not set'}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <div className="text-[11px] text-slate-500 font-medium">Market Range</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">
            INR {pricing.marketPriceRange.min} – {pricing.marketPriceRange.max}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-teal-50 border border-teal-200">
          <div className="text-[11px] text-teal-700 font-semibold">Suggested Price</div>
          <div className="text-base font-bold text-teal-900 mt-0.5">
            {pricing.suggestedCompetitivePrice !== undefined
              ? `INR ${pricing.suggestedCompetitivePrice}`
              : 'N/A'}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <div className="text-[11px] text-slate-500 font-medium">Est. Profit Margin</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">
            {pricing.costBreakdownComplete && pricing.estimatedProfitMarginPercent !== undefined
              ? `${pricing.estimatedProfitMarginPercent}% (INR ${pricing.estimatedNetProfit})`
              : 'Needs cost data'}
          </div>
        </div>
      </div>

      {!pricing.costBreakdownComplete && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Manufacturing cost was not entered, so exact profit margin cannot be calculated. Your
            selling price is never modified automatically.
          </span>
        </div>
      )}

      <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
        {pricing.explanation}
      </p>

      {onApplySuggestedPrice && pricing.suggestedCompetitivePrice !== undefined && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onApplySuggestedPrice(pricing.suggestedCompetitivePrice!)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            Apply Suggested Price (INR {pricing.suggestedCompetitivePrice})
          </button>
        </div>
      )}
    </div>
  );
};

