import React from 'react';
import { ProductStatus } from '../types/index.js';

interface StatusBadgeProps {
  status: ProductStatus;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const config: Record<ProductStatus, { label: string; bg: string; dot: string }> = {
    draft: {
      label: 'Draft',
      bg: 'bg-amber-50 text-amber-700 border-amber-200',
      dot: 'bg-amber-500',
    },
    analyzing: {
      label: 'Analyzing',
      bg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      dot: 'bg-indigo-500',
    },
    needs_information: {
      label: 'Needs Info',
      bg: 'bg-orange-50 text-orange-700 border-orange-200',
      dot: 'bg-orange-500',
    },
    generated: {
      label: 'AI Optimized',
      bg: 'bg-blue-50 text-blue-700 border-blue-200',
      dot: 'bg-blue-500',
    },
    approved: {
      label: 'Approved',
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500',
    },
    publishing: {
      label: 'Publishing',
      bg: 'bg-cyan-50 text-cyan-700 border-cyan-200',
      dot: 'bg-cyan-500',
    },
    published: {
      label: 'Published',
      bg: 'bg-teal-50 text-teal-800 border-teal-300',
      dot: 'bg-teal-600',
    },
    publication_failed: {
      label: 'Publish Failed',
      bg: 'bg-rose-50 text-rose-700 border-rose-200',
      dot: 'bg-rose-500',
    },
    rejected: {
      label: 'Rejected',
      bg: 'bg-slate-100 text-slate-700 border-slate-300',
      dot: 'bg-slate-500',
    },
    archived: {
      label: 'Archived',
      bg: 'bg-slate-100 text-slate-500 border-slate-200',
      dot: 'bg-slate-400',
    },
  };

  const item = config[status] || config.draft;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${item.bg} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`}></span>
      {item.label}
    </span>
  );
};
