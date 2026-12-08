import React from 'react';
import { SourceLanguage } from '../types/index.js';

interface LanguageBadgeProps {
  language: SourceLanguage;
  className?: string;
}

export const LanguageBadge: React.FC<LanguageBadgeProps> = ({ language, className = '' }) => {
  const config = {
    marathi: {
      label: 'मराठी (Marathi)',
      bg: 'bg-orange-50 text-orange-700 border-orange-200',
    },
    hindi: {
      label: 'हिन्दी (Hindi)',
      bg: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    english: {
      label: 'English',
      bg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
  };

  const item = config[language] || config.english;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${item.bg} ${className}`}
    >
      {item.label}
    </span>
  );
};
