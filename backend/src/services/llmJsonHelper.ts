import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';
import { withRetry } from '../utils/retry.js';

export interface MultimodalImageInput {
  mimeType: string;
  base64Data: string;
}

export interface LLMCallOptions {
  systemPrompt: string;
  userPrompt: string;
  image?: MultimodalImageInput | null;
  temperature?: number;
  maxTokens?: number;
}

/**
 * Safely resolves an uploaded image URL (e.g. /uploads/prod-123.png) on local disk
 * without allowing path traversal outside UPLOAD_DIRECTORY.
 */
export function loadLocalImageAsBase64(imageUrl?: string): MultimodalImageInput | null {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) {
    return null;
  }

  const filename = path.basename(imageUrl);
  const uploadDir = path.resolve(env.UPLOAD_DIRECTORY);
  const resolvedPath = path.resolve(uploadDir, filename);

  if (!resolvedPath.startsWith(uploadDir)) {
    return null;
  }

  if (!fs.existsSync(resolvedPath)) {
    return null;
  }

  const ext = path.extname(filename).toLowerCase();
  let mimeType = 'image/jpeg';
  if (ext === '.png') mimeType = 'image/png';
  else if (ext === '.webp') mimeType = 'image/webp';

  const buffer = fs.readFileSync(resolvedPath);
  return {
    mimeType,
    base64Data: buffer.toString('base64'),
  };
}

export function extractJsonFromText(rawText: string): any {
  const cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('AI response did not contain valid JSON.');
  }
}

export async function callStructuredLLM(
  options: LLMCallOptions
): Promise<{ data: any; providerUsed: string }> {
  const apiKey = env.LLM_API_KEY?.trim();
  const provider = (env.LLM_PROVIDER || 'gemini').toLowerCase();

  if (!apiKey) {
    throw new Error('LLM_API_KEY is not configured.');
  }

  if (provider === 'gemini') {
    const model = env.LLM_MODEL || 'gemini-1.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const userParts: any[] = [{ text: options.userPrompt }];
    if (options.image) {
      userParts.push({
        inlineData: {
          mimeType: options.image.mimeType,
          data: options.image.base64Data,
        },
      });
    }

    const payload = {
      systemInstruction: {
        parts: [{ text: options.systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: userParts,
        },
      ],
      generationConfig: {
        temperature: options.temperature ?? 0.25,
        maxOutputTokens: options.maxTokens ?? 2048,
        responseMimeType: 'application/json',
      },
    };

    const response = await withRetry(() =>
      axios.post(url, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: env.EXTERNAL_API_TIMEOUT_MS,
      })
    );

    const candidateText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) {
      throw new Error('Gemini returned an empty response.');
    }

    return {
      data: extractJsonFromText(candidateText),
      providerUsed: `Google Gemini (${model})`,
    };
  }

  if (provider === 'openai' || provider === 'groq') {
    const isGroq = provider === 'groq';
    const endpoint = isGroq
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://api.openai.com/v1/chat/completions';
    const defaultModel = isGroq ? 'llama-3.1-8b-instant' : 'gpt-4o-mini';
    const model = env.LLM_MODEL || defaultModel;

    const userContent: any =
      options.image && !isGroq
        ? [
            { type: 'text', text: options.userPrompt },
            {
              type: 'image_url',
              image_url: {
                url: `data:${options.image.mimeType};base64,${options.image.base64Data}`,
              },
            },
          ]
        : options.userPrompt;

    const response = await withRetry(() =>
      axios.post(
        endpoint,
        {
          model,
          messages: [
            { role: 'system', content: options.systemPrompt },
            { role: 'user', content: userContent },
          ],
          temperature: options.temperature ?? 0.25,
          response_format: { type: 'json_object' },
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: env.EXTERNAL_API_TIMEOUT_MS,
        }
      )
    );

    const content = response.data?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error(`${provider} returned an empty response.`);
    }

    return {
      data: extractJsonFromText(content),
      providerUsed: `${provider.toUpperCase()} (${model})`,
    };
  }

  throw new Error(`Unsupported LLM_PROVIDER: ${provider}`);
}

