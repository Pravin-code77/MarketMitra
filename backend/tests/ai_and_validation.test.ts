import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { LLMService } from '../src/services/llmService.js';

describe('MarketMitra AI Engine & Validation Tests', () => {
  let authToken: string;
  const testUserEmail = `ai_tester_${Date.now()}@marketmitra.test`;

  beforeAll(async () => {
    await connectDB();
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'AI Test Seller',
        email: testUserEmail,
        password: 'Password123!',
      });
    authToken = regRes.body.data.token;
  });

  afterAll(async () => {
    await User.deleteMany({ email: testUserEmail });
    await disconnectDB();
  });

  describe('Module D: AI Product Listing Schema & Generation', () => {
    it('should reject AI listing generation if sourceLanguage or description is missing', async () => {
      const res = await request(app)
        .post('/api/ai/generate-listing')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          // missing sourceLanguage and originalDescription
          productNameOriginal: 'Test',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should generate structured English listing from Marathi input', async () => {
      const res = await request(app)
        .post('/api/ai/generate-listing')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sourceLanguage: 'marathi',
          productNameOriginal: 'हातमाग सुती साडी',
          originalDescription: 'शुद्ध सुती हातमाग साडी, पारंपारिक विणकाम, लाल आणि हिरवा रंग, रोजच्या वापरासाठी आरामदायक.',
          category: 'Handicrafts & Textiles',
          brand: 'Gramin Karagir',
          attributes: {
            material: 'Pure Cotton',
            washCare: 'Hand wash in cold water',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const listing = res.body.data;
      expect(listing.title).toBeDefined();
      expect(typeof listing.title).toBe('string');
      expect(listing.description).toBeDefined();
      expect(Array.isArray(listing.features)).toBe(true);
      expect(listing.features.length).toBeGreaterThan(0);
      expect(Array.isArray(listing.keywords)).toBe(true);
      expect(listing.keywords.length).toBeGreaterThan(0);
      expect(listing.extractedAttributes).toBeDefined();
      expect(Array.isArray(listing.missingInformation)).toBe(true);
    });

    it('should generate structured English listing from Hindi input', async () => {
      const res = await request(app)
        .post('/api/ai/generate-listing')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sourceLanguage: 'hindi',
          productNameOriginal: 'मिट्टी का घड़ा',
          originalDescription: 'प्राकृतिक लाल मिट्टी से बना पारंपरिक मटका / घड़ा, पानी को स्वाभाविक रूप से ठंडा रखता है। ढक्कन के साथ।',
          category: 'Earthenware & Pottery',
          attributes: {
            capacity: '5 Litres',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const listing = res.body.data;
      expect(listing.title).toMatch(/clay|earthen|pottery|jug/i);
    });

    it('should flag missing information when seller omits critical specifications', async () => {
      const res = await request(app)
        .post('/api/ai/generate-listing')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sourceLanguage: 'english',
          productNameOriginal: 'Handmade Wooden Toys',
          originalDescription: 'Traditional handcrafted toys made from wood with non-toxic colors.',
          category: 'Toys',
        });

      expect(res.status).toBe(200);
      const listing = res.body.data;
      expect(Array.isArray(listing.missingInformation)).toBe(true);
      expect(listing.missingInformation.length).toBeGreaterThan(0);
    });

    it('should validate LLM service output conformity directly with unit call', () => {
      const mockResult = LLMService.generateSimulatedListing({
        sourceLanguage: 'marathi',
        productNameOriginal: 'कोल्हापुरी चप्पल',
        originalDescription: 'अस्सल लेदर कोल्हापुरी चप्पल, हाताने बनवलेली',
        category: 'Footwear',
      });

      expect(mockResult.title).toContain('Kolhapuri');
      expect(mockResult.features.length).toBeGreaterThanOrEqual(3);
      expect(mockResult.keywords).toContain('kolhapuri');
      expect(mockResult.isMock).toBe(true);
    });
  });

  describe('Module C: Image & Audio Upload Validation', () => {
    it('should reject text or executable file uploaded as product image', async () => {
      const res = await request(app)
        .post('/api/images/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('image', Buffer.from('Fake executable content'), 'malicious.exe');

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Invalid file type|Only JPEG, PNG/i);
    });

    it('should successfully upload valid JPEG image buffer', async () => {
      // Small 1x1 valid JPEG dummy buffer
      const dummyJpeg = Buffer.from([
        0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
        0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
        0x00, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01,
        0x11, 0x00, 0xff, 0xc4, 0x00, 0x14, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x09,
        0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xbf, 0xff,
        0xd9
      ]);

      const res = await request(app)
        .post('/api/images/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('image', dummyJpeg, 'sample-handicraft.jpg');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.url).toMatch(/^\/uploads\/prod-/);
    });
  });
});
