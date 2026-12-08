import React from 'react';
import {
  Globe,
  ExternalLink,
  AlertCircle,
  TrendingUp,
  Search,
  CheckCircle2,
  Lightbulb,
} from 'lucide-react';
import { MarketResearchReport } from '../types/index.js';

interface MarketResearchPanelProps {
  report: MarketResearchReport;
}

export const MarketResearchPanel: React.FC<MarketResearchPanelProps> = ({ report }) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-teal-600" />
            <h3 className="text-base font-bold text-slate-900">Market Research Report</h3>
            {report.isLiveResearch ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Live External Data
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                AI Estimate (Non-Live Fallback)
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Provider: <span className="font-medium text-slate-700">{report.researchProvider}</span> •{' '}
            Date: {new Date(report.researchedAt).toLocaleString()} • Target: {report.marketplaceTarget}
          </p>
        </div>
        {report.priceRange && report.priceRange.max > 0 && (
          <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-right">
            <div className="text-[11px] text-slate-500 uppercase font-semibold">Market Price Band</div>
            <div className="text-sm font-bold text-slate-900">
              INR {report.priceRange.min} – {report.priceRange.max}
            </div>
          </div>
        )}
      </div>

      {/* Transparency Disclaimer */}
      <div
        className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
          report.isLiveResearch
            ? 'bg-blue-50/70 text-blue-800 border-blue-200'
            : 'bg-amber-50 text-amber-900 border-amber-200'
        }`}
      >
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{report.disclaimer}</span>
      </div>

      {report.marketOverview && (
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
            Market Overview
          </h4>
          <p className="text-sm text-slate-700 leading-relaxed">{report.marketOverview}</p>
        </div>
      )}

      {report.suggestedPositioning && (
        <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-100">
          <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-1 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" /> Suggested Product Positioning
          </h4>
          <p className="text-sm text-teal-900">{report.suggestedPositioning}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {report.competitorObservations?.length > 0 && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Competitor Observations
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {report.competitorObservations.map((obs, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-teal-600 font-bold">•</span>
                  <span>{obs}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {report.popularFeatures?.length > 0 && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Popular Features Customers Expect
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {report.popularFeatures.map((feat, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {report.recommendedKeywords?.length > 0 && (
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5" /> Recommended Search Keywords
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {report.recommendedKeywords.map((kw, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200"
              >
                {kw}
              </span>
            ))}
          </div>
        </div>
      )}

      {report.recommendedImprovements?.length > 0 && (
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Recommended Improvements
          </h4>
          <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5">
            {report.recommendedImprovements.map((imp, idx) => (
              <li key={idx}>{imp}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Verifiable External Sources */}
      {report.sources && report.sources.length > 0 && (
        <div className="border-t border-slate-100 pt-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Retrieved External Sources ({report.sources.length})
          </h4>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {report.sources.map((src, idx) => (
              <a
                key={idx}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-2.5 rounded-lg border border-slate-200 hover:border-teal-400 hover:bg-teal-50/30 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-teal-700 truncate">{src.title}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
                {src.priceText && (
                  <span className="text-[11px] font-semibold text-emerald-700">{src.priceText}</span>
                )}
                <p className="text-[11px] text-slate-500 truncate mt-0.5">{src.url}</p>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

