import crypto from 'crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const PREFIX = 'enc:v1:';

let warnedFallbackKey = false;

function getEncryptionKey(): Buffer {
  const configured = env.CREDENTIAL_ENCRYPTION_KEY?.trim();
  if (configured) {
    // Support 64-char hex or base64 or arbitrary passphrase hashed to 32 bytes
    if (/^[0-9a-fA-F]{64}$/.test(configured)) {
      return Buffer.from(configured, 'hex');
    }
    return crypto.createHash('sha256').update(configured, 'utf8').digest();
  }

  if (!warnedFallbackKey && process.env.NODE_ENV !== 'test') {
    warnedFallbackKey = true;
    console.warn(
      '[Crypto] CREDENTIAL_ENCRYPTION_KEY not set; deriving key from JWT_SECRET. Set a dedicated 64-hex CREDENTIAL_ENCRYPTION_KEY in production.'
    );
  }

  return crypto
    .createHash('sha256')
    .update(`${env.JWT_SECRET}:marketmitra-marketplace-creds`, 'utf8')
    .digest();
}

export function encryptSecret(plainText: string): string {
  if (!plainText) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(cipherText: string): string {
  if (!cipherText) return '';
  if (!cipherText.startsWith(PREFIX)) {
    throw new Error('Invalid encrypted credential format.');
  }
  const payload = cipherText.slice(PREFIX.length);
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted credential payload.');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

