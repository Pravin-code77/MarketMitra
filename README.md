# MarketMitra
> **AI-Driven Multilingual Digital Market Linkage, Market Optimization & Direct Marketplace Publishing Platform**

MarketMitra enables Indian small businesses, local sellers, and artisans to upload a product photograph and enter or speak details in **Marathi (मराठी)**, **Hindi (हिन्दी)**, or **English**. MarketMitra's AI Product Intelligence engine analyzes the product, researches online market demand, optimizes the English e-commerce listing, provides pricing and quality insights, lets the seller review/approve in a two-column studio, and publishes directly to connected marketplaces (starting with **Amazon Seller Central SP-API**).

---

## 🌟 Key Capabilities

- **Multilingual Product Input & Voice Transcription**: Marathi, Hindi, and English text + browser SpeechRecognition + backend multimodal Gemini / Whisper speech-to-text.
- **AI Product Intelligence & Verification**:
  - Analyzes uploaded product photos (Gemini Vision when configured) alongside seller-provided specs.
  - Clearly separates **seller-provided facts** from **image-observed characteristics**.
  - Detects **missing information**, **contradictions**, and **unsupported claims**—never inventing specifications from an image alone.
- **Market Research & Competitor Analysis**:
  - Integrates with authorized external search APIs (**Serper.dev**, **SerpAPI**, or **Google Custom Search JSON API**) to retrieve live product listings, price ranges, keywords, and verifiable source URLs with timestamps.
  - When no external search API key is configured, falls back to clearly labeled AI-assisted market guidance (never pretending to be live research).
- **AI Listing Optimization & Quality Score**:
  - Generates SEO-friendly English titles, 2–3 paragraph customer-focused descriptions, 5–8 verified bullet features, categorized keywords (primary, secondary, long-tail, related phrases), marketing improvements, and a **0–100 Listing Readiness Score** with transparent disclaimer.
  - Supports selective regeneration (Title, Description, or Keywords).
- **Pricing & Profit Margin Advisor**:
  - Evaluates current price, market price band, manufacturing cost, packaging, shipping, and marketplace fees.
  - Refuses to fabricate profit margins when cost data is missing and never modifies seller prices automatically.
- **Two-Column Seller Review & Lifecycle Workflow**:
  - Full workflow states: `draft` → `analyzing` → `needs_information` → `generated` → `approved` → `publishing` → `published` / `publication_failed` (plus `rejected` / `archived`).
- **Multi-Marketplace Architecture & Amazon SP-API**:
  - Extensible `IMarketplaceAdapter` registry (`amazon` active; `flipkart`, `meesho`, `shopify` adapter slots prepared).
  - Official **Amazon Selling Partner API (SP-API)** integration: LWA OAuth consent flow, AES-256-GCM encrypted token storage, category-specific attribute mapping & validation, GTIN/UPC/EAN or GTIN exemption checks, Catalog Items ASIN lookup, Listings Items API submission (`PUT`/`PATCH`/`GET`), asynchronous status sync, duplicate publishing prevention, and **Sandbox / Testing mode**.

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v18+ or v20+
- **MongoDB** (local on `127.0.0.1:27017` or MongoDB Atlas URI)

### 1. Configure Environment
Copy `backend/.env.example` to `backend/.env` and configure your database and API keys:
```bash
cp backend/.env.example backend/.env
```

### 2. Install & Run
```bash
# Backend (http://localhost:5000)
cd backend
npm install
npm run dev

# Frontend (http://localhost:5173) in a second terminal
cd frontend
npm install
npm run dev
```

*(Optional)* Seed demo seller (`seller@marketmitra.com` / `password123`):
```bash
npm run seed
```

---

## 🔑 External API Setup Guide

### 1. LLM & Vision AI (Product Intelligence & Optimization)
Recommended: **Google Gemini** (supports both multimodal image inspection and Marathi/Hindi/English):
```env
LLM_PROVIDER=gemini
LLM_API_KEY=AIzaSyYourGeminiApiKey
LLM_MODEL=gemini-1.5-flash
```
Also supports `LLM_PROVIDER=openai` (`gpt-4o-mini`) or `LLM_PROVIDER=groq` (`llama-3.1-8b-instant`). If omitted, a deterministic linguistic fallback runs automatically.

### 2. Market Research API (Optional for Live Competitor Research)
Configure one of the following in `backend/.env`:
- **SerpAPI** (`https://serpapi.com`):
  ```env
  MARKET_RESEARCH_PROVIDER=serpapi
  SERPAPI_API_KEY=your_serpapi_key
  ```
- **Serper.dev** (`https://serper.dev`):
  ```env
  MARKET_RESEARCH_PROVIDER=serper
  SERPER_API_KEY=your_serper_key
  ```
- **Google Custom Search JSON API**:
  ```env
  MARKET_RESEARCH_PROVIDER=google_cse
  GOOGLE_CSE_API_KEY=your_google_api_key
  GOOGLE_CSE_CX=your_search_engine_id
  ```
If unconfigured, MarketMitra explicitly labels its output as an **AI-Estimated Non-Live Fallback**.

### 3. Amazon Seller Central (SP-API) Setup

#### A. Sandbox / Testing Mode (Works Out of the Box)
Keep `AMAZON_SP_API_MODE=sandbox` in `backend/.env`. In MarketMitra's **Marketplaces** page (`/marketplaces`), click **Enable Amazon Sandbox** to test attribute mapping, category validation, GTIN checks, submission tracking, and retry flows without live Seller Central credentials.

#### B. Production Setup (Live Publishing to Amazon.in)
1. Register a **Professional Seller Account** on [Amazon Seller Central India](https://sellercentral.amazon.in).
2. Register as an **SP-API Developer** inside Seller Central → *Apps & Services* → *Develop Apps*, create an LWA app, and set the OAuth Redirect URI to `http://localhost:5000/api/marketplaces/amazon/callback` (or your production HTTPS URL).
3. Generate a 32-byte encryption key for stored OAuth tokens:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
4. Configure `backend/.env`:
   ```env
   CREDENTIAL_ENCRYPTION_KEY=your_64_hex_key
   AMAZON_SP_API_MODE=production
   AMAZON_LWA_CLIENT_ID=amzn1.application-oa2-client...
   AMAZON_LWA_CLIENT_SECRET=amzn1.oa2-cs.v1...
   AMAZON_SP_API_APP_ID=amzn1.sp.solution...
   AMAZON_REDIRECT_URI=http://localhost:5000/api/marketplaces/amazon/callback
   AMAZON_SP_API_REGION=eu
   AMAZON_MARKETPLACE_ID=A21TJRUUN4KGV
   ```
5. Connect your account from **Marketplaces** (`/marketplaces`) using **Connect with Amazon OAuth** (or a self-authorized LWA refresh token `AMAZON_REFRESH_TOKEN`).
   > **Note on Product Images:** Production Amazon SP-API requires product images to be hosted on a publicly reachable HTTPS URL (local `/uploads/...` paths work in Sandbox testing, and should be served over HTTPS in production).

---

## 🧪 Testing & Builds

Run unit tests (offline-safe, mocks external APIs):
```bash
cd backend
npx vitest run tests/services_and_validation.unit.test.ts
```

Run the full backend test suite (requires reachable MongoDB at `MONGODB_URI`):
```bash
npm run test:backend
```

Build both TypeScript backend and Vite frontend:
```bash
npm run build:backend
npm run build:frontend
```
