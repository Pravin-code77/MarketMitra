import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'express';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Product } from '../src/models/Product.js';

describe('MarketMitra API Tests: Auth & Product Authorization', () => {
  let seller1Token: string;
  let seller2Token: string;
  let seller1ProductId: string;

  const seller1Email = `seller1_${Date.now()}@marketmitra.test`;
  const seller2Email = `seller2_${Date.now()}@marketmitra.test`;

  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    // Cleanup test users and products
    await User.deleteMany({ email: { $in: [seller1Email, seller2Email] } });
    await Product.deleteMany({ productNameOriginal: /Test Product/i });
    await disconnectDB();
  });

  describe('Module A: Authentication', () => {
    it('should reject registration with invalid email or short password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'T',
          email: 'not-an-email',
          password: '123',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should successfully register Seller 1', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Ramesh Patil',
          email: seller1Email,
          password: 'Password123!',
          businessName: 'Patil Handlooms',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe(seller1Email);
      seller1Token = res.body.data.token;
    });

    it('should reject registration with duplicate email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Duplicate Ramesh',
          email: seller1Email,
          password: 'Password123!',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('should successfully register Seller 2', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Sunita Sharma',
          email: seller2Email,
          password: 'Password123!',
          businessName: 'Sharma Handicrafts',
        });

      expect(res.status).toBe(201);
      seller2Token = res.body.data.token;
    });

    it('should login Seller 1 with valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: seller1Email,
          password: 'Password123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.token).toBeDefined();
    });

    it('should reject login with wrong password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: seller1Email,
          password: 'WrongPassword!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should get current seller profile using token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${seller1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.user.name).toBe('Ramesh Patil');
    });

    it('should deny access to protected route when token is missing', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });
  });

  describe('Module F & Modules C/E: Product CRUD and Seller Ownership Isolation', () => {
    it('should allow Seller 1 to create a product listing', async () => {
      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .send({
          productNameOriginal: 'Test Product - Paithani Saree',
          sourceLanguage: 'marathi',
          originalDescription: 'शुद्ध रेशमी पैठणी साडी, जरीचे काम केलेले',
          category: 'Clothing & Apparel',
          brand: 'Patil Handlooms',
          generatedTitle: 'Authentic Handwoven Paithani Silk Saree with Zari Border',
          generatedDescription: 'Exquisite traditional Paithani saree with pure silk and intricate zari work.',
          generatedFeatures: ['Pure handloom silk', 'Traditional peacock pallu design'],
          generatedKeywords: ['paithani saree', 'silk saree', 'handloom saree'],
          status: 'draft',
        });

      expect(res.status).toBe(201);
      expect(res.body.data._id).toBeDefined();
      expect(res.body.data.sourceLanguage).toBe('marathi');
      seller1ProductId = res.body.data._id;
    });

    it('should list only products belonging to Seller 1', async () => {
      const res = await request(app)
        .get('/api/products')
        .set('Authorization', `Bearer ${seller1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.products.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data.products.some((p: any) => p._id === seller1ProductId)).toBe(true);
    });

    it('Seller 2 should NOT see Seller 1 product in listing', async () => {
      const res = await request(app)
        .get('/api/products')
        .set('Authorization', `Bearer ${seller2Token}`);

      expect(res.status).toBe(200);
      const hasSeller1Prod = res.body.data.products.some((p: any) => p._id === seller1ProductId);
      expect(hasSeller1Prod).toBe(false);
    });

    it('Seller 2 should NOT be authorized to view or edit Seller 1 product by ID', async () => {
      // Get
      const getRes = await request(app)
        .get(`/api/products/${seller1ProductId}`)
        .set('Authorization', `Bearer ${seller2Token}`);
      expect(getRes.status).toBe(404);

      // Patch
      const patchRes = await request(app)
        .patch(`/api/products/${seller1ProductId}`)
        .set('Authorization', `Bearer ${seller2Token}`)
        .send({ generatedTitle: 'Hacked by Seller 2' });
      expect(patchRes.status).toBe(404);

      // Delete
      const deleteRes = await request(app)
        .delete(`/api/products/${seller1ProductId}`)
        .set('Authorization', `Bearer ${seller2Token}`);
      expect(deleteRes.status).toBe(404);
    });

    it('Seller 1 should be able to update their own product to approved', async () => {
      const res = await request(app)
        .patch(`/api/products/${seller1ProductId}`)
        .set('Authorization', `Bearer ${seller1Token}`)
        .send({
          status: 'approved',
          generatedTitle: 'Updated Authentic Paithani Silk Saree',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('approved');
      expect(res.body.data.generatedTitle).toBe('Updated Authentic Paithani Silk Saree');
    });

    it('should return correct dashboard aggregation statistics for Seller 1', async () => {
      const res = await request(app)
        .get('/api/products/stats/summary')
        .set('Authorization', `Bearer ${seller1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.totalProducts).toBeGreaterThanOrEqual(1);
      expect(res.body.data.approvedProducts).toBeGreaterThanOrEqual(1);
      expect(res.body.data.languageBreakdown.marathi).toBeGreaterThanOrEqual(1);
    });

    it('Seller 1 should be able to delete their product', async () => {
      const res = await request(app)
        .delete(`/api/products/${seller1ProductId}`)
        .set('Authorization', `Bearer ${seller1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify deletion
      const checkRes = await request(app)
        .get(`/api/products/${seller1ProductId}`)
        .set('Authorization', `Bearer ${seller1Token}`);
      expect(checkRes.status).toBe(404);
    });
  });
});
