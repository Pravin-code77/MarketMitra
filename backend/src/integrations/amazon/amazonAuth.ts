import crypto from 'crypto';
import axios from 'axios';
import { env } from '../../config/env.js';
import { decryptSecret } from '../../utils/crypto.js';
import { withRetry } from '../../utils/retry.js';

const LWA_TOKEN_URL = 'https://api.amazon.com/auth/o2/token';

export interface LwaTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

export class AmazonAuthHelper {
  public static hasOAuthAppCredentials(): boolean {
    return Boolean(
      env.AMAZON_LWA_CLIENT_ID?.trim() &&
        env.AMAZON_LWA_CLIENT_SECRET?.trim() &&
        env.AMAZON_SP_API_APP_ID?.trim()
    );
  }

  public static hasLwaClientCredentials(): boolean {
    return Boolean(
      env.AMAZON_LWA_CLIENT_ID?.trim() && env.AMAZON_LWA_CLIENT_SECRET?.trim()
    );
  }

  public static getSpApiBaseUrl(region: string = env.AMAZON_SP_API_REGION): string {
    const r = (region || 'eu').toLowerCase();
    if (r === 'na') {
      return env.AMAZON_SP_API_MODE === 'sandbox'
        ? 'https://sandbox.sellingpartnerapi-na.amazon.com'
        : 'https://sellingpartnerapi-na.amazon.com';
    }
    if (r === 'fe') {
      return env.AMAZON_SP_API_MODE === 'sandbox'
        ? 'https://sandbox.sellingpartnerapi-fe.amazon.com'
        : 'https://sellingpartnerapi-fe.amazon.com';
    }
    // Default EU (includes India Amazon.in marketplace A21TJRUUN4KGV)
    return env.AMAZON_SP_API_MODE === 'sandbox'
      ? 'https://sandbox.sellingpartnerapi-eu.amazon.com'
      : 'https://sellingpartnerapi-eu.amazon.com';
  }

  public static getSellerCentralHost(region: string = env.AMAZON_SP_API_REGION): string {
    const r = (region || 'eu').toLowerCase();
    if (r === 'na') return 'https://sellercentral.amazon.com';
    if (r === 'fe') return 'https://sellercentral.amazon.sg';
    return 'https://sellercentral.amazon.in';
  }

  public static createSignedOAuthState(sellerId: string): string {
    const payload = {
      sellerId,
      nonce: crypto.randomBytes(8).toString('hex'),
      exp: Date.now() + 15 * 60 * 1000,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', env.JWT_SECRET)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  public static verifySignedOAuthState(state: string): { sellerId: string } {
    const parts = (state || '').split('.');
    if (parts.length !== 2) {
      throw new Error('Invalid OAuth state parameter.');
    }
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', env.JWT_SECRET)
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      throw new Error('OAuth state signature verification failed.');
    }

    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.sellerId || !parsed.exp || Date.now() > parsed.exp) {
      throw new Error('OAuth state has expired. Please restart connection.');
    }

    return { sellerId: String(parsed.sellerId) };
  }

  public static buildAuthorizationUrl(sellerId: string, region?: string): string {
    if (!this.hasOAuthAppCredentials()) {
      throw new Error(
        'Amazon SP-API OAuth app credentials (AMAZON_LWA_CLIENT_ID, AMAZON_LWA_CLIENT_SECRET, AMAZON_SP_API_APP_ID) are not configured.'
      );
    }

    const host = this.getSellerCentralHost(region);
    const state = this.createSignedOAuthState(sellerId);
    const params = new URLSearchParams({
      application_id: env.AMAZON_SP_API_APP_ID,
      state,
      redirect_uri: env.AMAZON_REDIRECT_URI,
    });
    if (env.AMAZON_SP_API_MODE === 'sandbox') {
      params.set('version', 'beta');
    }
    return `${host}/apps/authorize/consent?${params.toString()}`;
  }

  public static async exchangeCodeForTokens(code: string): Promise<LwaTokenResponse> {
    if (!this.hasLwaClientCredentials()) {
      throw new Error(
        'AMAZON_LWA_CLIENT_ID and AMAZON_LWA_CLIENT_SECRET are required to exchange OAuth codes.'
      );
    }

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: env.AMAZON_REDIRECT_URI,
      client_id: env.AMAZON_LWA_CLIENT_ID,
      client_secret: env.AMAZON_LWA_CLIENT_SECRET,
    });

    const resp = await withRetry(() =>
      axios.post(LWA_TOKEN_URL, body.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: env.EXTERNAL_API_TIMEOUT_MS,
      })
    );

    const expiresIn = Number(resp.data?.expires_in || 3600);
    return {
      accessToken: String(resp.data.access_token),
      refreshToken: String(resp.data.refresh_token),
      expiresAt: new Date(Date.now() + expiresIn * 1000),
    };
  }

  public static async refreshAccessToken(
    encryptedRefreshToken: string
  ): Promise<LwaTokenResponse> {
    if (!this.hasLwaClientCredentials()) {
      throw new Error(
        'AMAZON_LWA_CLIENT_ID and AMAZON_LWA_CLIENT_SECRET are required to refresh LWA tokens.'
      );
    }

    const refreshToken = decryptSecret(encryptedRefreshToken);
    if (!refreshToken) {
      throw new Error('Stored Amazon refresh token is empty.');
    }

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: env.AMAZON_LWA_CLIENT_ID,
      client_secret: env.AMAZON_LWA_CLIENT_SECRET,
    });

    const resp = await withRetry(() =>
      axios.post(LWA_TOKEN_URL, body.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: env.EXTERNAL_API_TIMEOUT_MS,
      })
    );

    const expiresIn = Number(resp.data?.expires_in || 3600);
    return {
      accessToken: String(resp.data.access_token),
      refreshToken: String(resp.data.refresh_token || refreshToken),
      expiresAt: new Date(Date.now() + expiresIn * 1000),
    };
  }
}

