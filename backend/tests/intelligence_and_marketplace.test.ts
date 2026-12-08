import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import axios from 'axios';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Product } from '../src/models/Product.js';
import { MarketplaceAccount } from '../src/models/MarketplaceAccount.js';
import { MarketplaceListing } from '../src/models/MarketplaceListing.js';
import { ProductResearch } from '../src/models/ProductResearch.js';
import { env } from '../src/config/env.js';

describe('MarketMitra Phase 2 Integration Tests: AI Intelligence & Marketplace Publishing', () => {
  let seller1Token: string;
  let seller2Token: string;
  let seller1Id: string;
  let productId: string;

  const seller1Email = `phase2_s1_${Date.now()}@marketmitra.test`;
  const seller2Email = `phase2_s2_${Date.now()}@marketmitra.test`;

  beforeAll(async () => {
    await connectDB();

    const s1 = await request(app).post('/api/auth/register').send({
      name: 'Seller One',
      email: seller1Email,
      password: 'Password123!',
      businessName: 'Kolhapur Leather Crafts',
    });
    seller1Token = s1.body.data.token;
    seller1Id = s1.body.data.user.id;

    const s2 = await request(app).post('/api/auth/register').send({
      name: 'Seller Two',
      email: seller2Email,
      password: 'Password123!',
      businessName: 'Pune Pottery',
    });
    seller2Token = s2.body.data.token;
  });

  afterAll(async () => {
    await Promise.all([
      User.deleteMany({ email: { $in: [seller1Email, seller2Email] } }),
      Product.deleteMany({ sellerId: seller1Id }),
      MarketplaceAccount.deleteMany({ sellerId: seller1Id }),
      MarketplaceListing.deleteMany({ sellerId: seller1Id }),
      ProductResearch.deleteMany({ sellerId: seller1Id }),
    ]);
    await disconnectDB();
  });

  it('creates product and runs AI Product Intelligence analysis (with mocked offline LLM fallback)', async () => {
    vi.spyOn(env, 'LLM_API_KEY', 'get').mockReturnValue('');

    const createRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({
        productNameOriginal: 'हाताने बनवलेले चामड्याचे पाकीट',
        sourceLanguage: 'marathi',
        originalDescription: 'शुद्ध तपकिरी चामड्याचे हाताने शिवलेले पाकीट, रोजच्या वापरासाठी उत्तम.',
        category: 'Leather Crafts & Footwear',
        material: 'Genuine Leather',
        color: 'Brown',
        price: 699,
        stock: 12,
        originalImageUrl: '/uploads/sample-wallet.jpg',
        productIdentifiers: { gtinExemption: true },
      });

    expect(createRes.status).toBe(201);
    productId = createRes.body.data._id;

    const analyzeRes = await request(app)
      .post('/api/ai/analyze-product')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({
        productId,
        productNameOriginal: 'हाताने बनवलेले चामड्याचे पाकीट',
        sourceLanguage: 'marathi',
        originalDescription: 'शुद्ध तपकिरी चामड्याचे हाताने शिवलेले पाकीट, रोजच्या वापरासाठी उत्तम.',
        category: 'Leather Crafts & Footwear',
        material: 'Genuine Leather',
        color: 'Brown',
        price: 699,
        stock: 12,
      });

    expect(analyzeRes.status).toBe(200);
    expect(analyzeRes.body.data.missingInformation.length).toBeGreaterThan(0);
    expect(analyzeRes.body.data.unsupportedClaims.length).toBeGreaterThan(0);
  });

  it('runs Market Research (mocked live SerpAPI) and Listing Optimization', async () => {
    vi.spyOn(env, 'MARKET_RESEARCH_PROVIDER', 'get').mockReturnValue('serpapi');
    vi.spyOn(env, 'SERPAPI_API_KEY', 'get').mockReturnValue('mock_serpapi_key');
    vi.spyOn(env, 'LLM_API_KEY', 'get').mockReturnValue('');
    vi.spyOn(axios, 'get').mockResolvedValueOnce({
      data: {
        shopping_results: [
          {
            title: 'Handcrafted Brown Leather Wallet for Men',
            link: 'https://example.com/wallet-1',
            price: '₹599',
            extracted_price: 599,
            source: 'Example Store',
          },
          {
            title: 'Genuine Leather Bi-Fold Wallet',
            link: 'https://example.com/wallet-2',
            price: '₹899',
            extracted_price: 899,
            source: 'Example Store 2',
          },
        ],
      },
    } as any);

    const researchRes = await request(app)
      .post('/api/ai/market-research')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({
        productId,
        productName: 'Handmade Leather Wallet',
        category: 'Leather Crafts & Footwear',
        description: 'Brown genuine leather wallet',
        currentPrice: 699,
      });

    expect(researchRes.status).toBe(200);
    expect(researchRes.body.data.isLiveResearch).toBe(true);
    expect(researchRes.body.data.sources.length).toBe(2);

    const optRes = await request(app)
      .post('/api/ai/optimize-listing')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({
        productId,
        productNameOriginal: 'हाताने बनवलेले चामड्याचे पाकीट',
        sourceLanguage: 'marathi',
        originalDescription: 'शुद्ध तपकिरी चामड्याचे हाताने शिवलेले पाकीट, रोजच्या वापरासाठी उत्तम.',
        category: 'Leather Crafts & Footwear',
        material: 'Genuine Leather',
        color: 'Brown',
        originalImageUrl: '/uploads/sample-wallet.jpg',
      });

    expect(optRes.status).toBe(200);
    expect(optRes.body.data.optimizationResult.qualityScore.total).toBeGreaterThan(0);
    vi.restoreAllMocks();
  });

  it('enforces product ownership and seller authorization across approve, publish, and status endpoints', async () => {
    const otherApprove = await request(app)
      .patch(`/api/products/${productId}/approve`)
      .set('Authorization', `Bearer ${seller2Token}`)
      .send({});
    expect(otherApprove.status).toBe(404);

    const otherPublish = await request(app)
      .post(`/api/marketplaces/amazon/publish/${productId}`)
      .set('Authorization', `Bearer ${seller2Token}`);
    expect(otherPublish.status).toBe(404);
  });

  it('connects Amazon Sandbox account without leaking tokens, approves listing, publishes, prevents duplicate publish, and supports sync/retry', async () => {
    // Connect via refresh token (encrypted at rest, never returned in API response)
    const connectRes = await request(app)
      .post('/api/marketplaces/amazon/connect')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({
        mode: 'sandbox',
        accountLabel: 'Kolhapur Crafts Sandbox',
      });

    expect(connectRes.status).toBe(200);
    expect(connectRes.body.data.isSandbox).toBe(true);
    expect(connectRes.body.data.encryptedRefreshToken).toBeUndefined();

    // Cannot publish before approval
    const unapprovedPub = await request(app)
      .post(`/api/marketplaces/amazon/publish/${productId}`)
      .set('Authorization', `Bearer ${seller1Token}`);
    expect(unapprovedPub.status).toBe(400);

    // Approve product
    const approveRes = await request(app)
      .patch(`/api/products/${productId}/approve`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({
        generatedTitle: 'Handcrafted Brown Genuine Leather Bi-Fold Wallet',
        generatedDescription:
          'Durable handcrafted brown leather wallet designed for everyday carry with neat stitched finish.',
        generatedFeatures: ['Genuine leather construction', 'Classic brown finish'],
      });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('approved');

    // Publish to Amazon (Sandbox mode)
    const pubRes = await request(app)
      .post(`/api/marketplaces/amazon/publish/${productId}`)
      .set('Authorization', `Bearer ${seller1Token}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.listing.isSandbox).toBe(true);
    expect(pubRes.body.data.listing.status).toBe('submitted');

    // Duplicate publish prevented
    const dupRes = await request(app)
      .post(`/api/marketplaces/amazon/publish/${productId}`)
      .set('Authorization', `Bearer ${seller1Token}`);
    expect(dupRes.status).toBe(409);

    // Sync status
    const syncRes = await request(app)
      .get(`/api/marketplaces/amazon/status/${productId}?sync=true`)
      .set('Authorization', `Bearer ${seller1Token}`);
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.listing.status).toBe('processing');

    // Retry publish
    const retryRes = await request(app)
      .post(`/api/marketplaces/amazon/retry/${productId}`)
      .set('Authorization', `Bearer ${seller1Token}`);
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.listing.retryCount).toBe(1);
  });
});

