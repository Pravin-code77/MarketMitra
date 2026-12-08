import React from 'react';
import { Award, Info } from 'lucide-react';
import { ProductQualityScore } from '../types/index.js';

interface QualityScoreCardProps {
  qualityScore: ProductQualityScore;
}

export const QualityScoreCard: React.FC<QualityScoreCardProps> = ({ qualityScore }) => {
  const dimensions = [
    { label: 'Title Quality', value: qualityScore.breakdown.titleQuality, max: 20 },
    { label: 'Description & Features', value: qualityScore.breakdown.descriptionQuality, max: 20 },
    { label: 'Spec Completeness', value: qualityScore.breakdown.informationCompleteness, max: 20 },
    { label: 'Keyword Coverage', value: qualityScore.breakdown.keywordRelevance, max: 15 },
    { label: 'Product Image', value: qualityScore.breakdown.imageQuality, max: 15 },
    { label: 'Category Match', value: qualityScore.breakdown.categoryRelevance, max: 10 },
  ];

  const badgeColor =
    qualityScore.total >= 80
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : qualityScore.total >= 60
      ? 'text-blue-700 bg-blue-50 border-blue-200'
      : 'text-amber-700 bg-amber-50 border-amber-200';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-teal-600" />
          <h3 className="text-base font-bold text-slate-900">Listing Readiness Score</h3>
        </div>
        <div className={`px-3 py-1 rounded-full border text-sm font-bold ${badgeColor}`}>
          {qualityScore.total} / 100
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {dimensions.map((d) => {
          const pct = Math.round((d.value / d.max) * 100);
          return (
            <div key={d.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">{d.label}</span>
                <span className="text-slate-500">
                  {d.value}/{d.max}
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-600 rounded-full transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-slate-700">{qualityScore.explanation}</p>

      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-500 flex items-start gap-2">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>{qualityScore.disclaimer}</span>
      </div>
    </div>
  );
};

