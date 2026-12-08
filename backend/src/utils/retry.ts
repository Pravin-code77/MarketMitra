export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  shouldRetry?: (error: any) => boolean;
}

const defaultShouldRetry = (error: any): boolean => {
  const status = error?.response?.status;
  if (status === 429 || (status >= 500 && status < 600)) {
    return true;
  }
  const code = error?.code;
  return (
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNABORTED' ||
    code === 'ENOTFOUND'
  );
};

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 400;
  const maxDelayMs = options.maxDelayMs ?? 5000;
  const shouldRetry = options.shouldRetry ?? defaultShouldRetry;

  let lastError: any;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error: any) {
      lastError = error;
      if (attempt >= maxAttempts || !shouldRetry(error)) {
        throw error;
      }

      const retryAfterHeader = error?.response?.headers?.['retry-after'];
      let delay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt - 1));
      if (retryAfterHeader && !Number.isNaN(Number(retryAfterHeader))) {
        delay = Math.min(maxDelayMs, Number(retryAfterHeader) * 1000);
      } else {
        // Add +/- 20% jitter
        delay = Math.round(delay * (0.8 + Math.random() * 0.4));
      }

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

/**
 * Strips control characters and basic HTML/script tags while preserving Unicode scripts (Devanagari, etc.).
 */
export function sanitizeText(value: string): string {
  if (!value || typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .trim();
}

