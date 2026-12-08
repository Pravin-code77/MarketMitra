import dotenv from 'dotenv';
import path from 'path';

// Load .env from backend directory
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

// Detect whether a user-provided `SerpAPI=` key is a 40-char Serper.dev key vs a 64-char SerpAPI key
const rawLegacySerpKey = process.env.SerpAPI?.trim() || '';
const looksLikeSerperKey = /^[a-f0-9]{40}$/i.test(rawLegacySerpKey);

const resolvedSerperKey =
  process.env.SERPER_API_KEY?.trim() || (looksLikeSerperKey ? rawLegacySerpKey : '');
const resolvedSerpApiKey =
  process.env.SERPAPI_API_KEY?.trim() || (!looksLikeSerperKey ? rawLegacySerpKey : '');

export const env = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/marketmitra',
  JWT_SECRET: process.env.JWT_SECRET || 'marketmitra_super_secret_dev_key_2026_xyz',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',

  // AI LLM configuration
  LLM_PROVIDER: (process.env.LLM_PROVIDER || 'gemini').toLowerCase(),
  LLM_API_KEY: process.env.LLM_API_KEY || '',
  LLM_MODEL: process.env.LLM_MODEL || 'gemini-1.5-flash',

  // Speech-To-Text configuration
  SPEECH_API_KEY: process.env.SPEECH_API_KEY || '',
  SPEECH_API_URL: process.env.SPEECH_API_URL || '',

  // Market Research API configuration (supports Serper, SerpAPI, Google Custom Search)
  MARKET_RESEARCH_PROVIDER: (
    process.env.MARKET_RESEARCH_PROVIDER ||
    (resolvedSerperKey
      ? 'serper'
      : resolvedSerpApiKey
      ? 'serpapi'
      : process.env.GOOGLE_CSE_API_KEY
      ? 'google_cse'
      : 'auto')
  ).toLowerCase(),
  SERPER_API_KEY: resolvedSerperKey,
  SERPAPI_API_KEY: resolvedSerpApiKey,
  GOOGLE_CSE_API_KEY: process.env.GOOGLE_CSE_API_KEY || '',
  GOOGLE_CSE_CX: process.env.GOOGLE_CSE_CX || '',

  // Credential encryption key (AES-256-GCM for marketplace OAuth tokens)
  CREDENTIAL_ENCRYPTION_KEY: process.env.CREDENTIAL_ENCRYPTION_KEY || '',

  // Amazon Selling Partner API (SP-API) & LWA OAuth configuration
  AMAZON_SP_API_MODE: (process.env.AMAZON_SP_API_MODE || 'sandbox').toLowerCase(),
  AMAZON_LWA_CLIENT_ID: process.env.AMAZON_LWA_CLIENT_ID || '',
  AMAZON_LWA_CLIENT_SECRET: process.env.AMAZON_LWA_CLIENT_SECRET || '',
  AMAZON_SP_API_APP_ID: process.env.AMAZON_SP_API_APP_ID || '',
  AMAZON_REDIRECT_URI:
    process.env.AMAZON_REDIRECT_URI ||
    'http://localhost:5000/api/marketplaces/amazon/callback',
  AMAZON_REFRESH_TOKEN:
    process.env.AMAZON_REFRESH_TOKEN || process.env.AMAZON_SPI || '',
  AMAZON_SP_API_REGION: (process.env.AMAZON_SP_API_REGION || 'eu').toLowerCase(),
  AMAZON_MARKETPLACE_ID: process.env.AMAZON_MARKETPLACE_ID || 'A21TJRUUN4KGV',
  AMAZON_SELLER_ID: process.env.AMAZON_SELLER_ID || '',

  // External HTTP timeout
  EXTERNAL_API_TIMEOUT_MS: process.env.EXTERNAL_API_TIMEOUT_MS
    ? parseInt(process.env.EXTERNAL_API_TIMEOUT_MS, 10)
    : 20000,

  // Upload configuration
  UPLOAD_DIRECTORY: process.env.UPLOAD_DIRECTORY || path.join(process.cwd(), 'uploads'),
  MAX_UPLOAD_SIZE_MB: process.env.MAX_UPLOAD_SIZE_MB
    ? parseInt(process.env.MAX_UPLOAD_SIZE_MB, 10)
    : 5,
};
