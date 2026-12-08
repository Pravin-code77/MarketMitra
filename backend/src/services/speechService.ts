import fs from 'fs';
import path from 'path';
import axios from 'axios';
import FormData from 'form-data';
import { env } from '../config/env.js';

export interface TranscribeResult {
  transcript: string;
  detectedLanguage: string;
  provider: string;
}

export class SpeechService {
  /**
   * Transcribes an uploaded audio file into text based on selected language.
   * Only returns the actual words spoken. NEVER returns fake or random text.
   */
  public static async transcribeAudio(
    audioFilePath: string,
    sourceLanguage: 'marathi' | 'hindi' | 'english'
  ): Promise<TranscribeResult> {
    try {
      const speechKey = env.SPEECH_API_KEY?.trim();
      const llmKey = env.LLM_API_KEY?.trim();

      // 1. Try Gemini Multimodal Speech Transcription if Gemini LLM key is configured
      if (llmKey && env.LLM_PROVIDER === 'gemini') {
        try {
          return await this.transcribeWithGemini(audioFilePath, sourceLanguage, llmKey);
        } catch (geminiErr: any) {
          console.warn('[SpeechService] Gemini audio transcription error:', geminiErr?.response?.data || geminiErr.message);
        }
      }

      // 2. Try Whisper STT API if SPEECH_API_KEY is configured
      if (speechKey) {
        return await this.transcribeWithWhisper(audioFilePath, sourceLanguage, speechKey);
      }

      throw new Error(
        'SPEECH_BACKEND_UNAVAILABLE: Live speech transcription requires an active API key. Browser speech recognition will capture your live microphone directly.'
      );
    } finally {
      // Security compliance: clean up temporary audio file
      try {
        if (fs.existsSync(audioFilePath)) {
          fs.unlinkSync(audioFilePath);
        }
      } catch (cleanErr) {
        console.warn('[SpeechService] Failed to clean up temp audio file:', cleanErr);
      }
    }
  }

  /**
   * Transcribe audio using Google Gemini multimodal capabilities
   */
  private static async transcribeWithGemini(
    audioFilePath: string,
    sourceLanguage: 'marathi' | 'hindi' | 'english',
    apiKey: string
  ): Promise<TranscribeResult> {
    const model = env.LLM_MODEL || 'gemini-1.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const ext = path.extname(audioFilePath).toLowerCase();
    let mimeType = 'audio/webm';
    if (ext === '.wav') mimeType = 'audio/wav';
    else if (ext === '.mp3') mimeType = 'audio/mp3';
    else if (ext === '.ogg') mimeType = 'audio/ogg';
    else if (ext === '.m4a') mimeType = 'audio/mp4';

    const audioBuffer = fs.readFileSync(audioFilePath);
    const base64Data = audioBuffer.toString('base64');

    const promptText = `Transcribe the speech in this audio recording verbatim in ${sourceLanguage.toUpperCase()}.
CRITICAL REQUIREMENTS:
- If the speaker spoke in Marathi, transcribe exactly in Marathi (Devanagari script).
- If the speaker spoke in Hindi, transcribe exactly in Hindi (Devanagari script).
- If the speaker spoke in English, transcribe exactly in English.
- Output ONLY the spoken words. Do not add explanations, quotes, or markdown.`;

    const payload = {
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: promptText,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.0,
      },
    };

    const response = await axios.post(url, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 45000,
    });

    const candidateText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!candidateText) {
      throw new Error('Gemini audio transcription returned an empty result.');
    }

    return {
      transcript: candidateText,
      detectedLanguage: sourceLanguage,
      provider: `Google Gemini Audio Engine (${model})`,
    };
  }

  /**
   * Transcribe audio using OpenAI Whisper API
   */
  private static async transcribeWithWhisper(
    audioFilePath: string,
    sourceLanguage: 'marathi' | 'hindi' | 'english',
    apiKey: string
  ): Promise<TranscribeResult> {
    const apiUrl = env.SPEECH_API_URL?.trim() || 'https://api.openai.com/v1/audio/transcriptions';
    const languageCodeMap: Record<string, string> = {
      marathi: 'mr',
      hindi: 'hi',
      english: 'en',
    };
    const langCode = languageCodeMap[sourceLanguage] || 'en';

    const formData = new FormData();
    formData.append('file', fs.createReadStream(audioFilePath));
    formData.append('model', 'whisper-1');
    formData.append('language', langCode);
    formData.append('response_format', 'json');

    const response = await axios.post(apiUrl, formData, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...formData.getHeaders(),
      },
      timeout: 45000,
    });

    const transcript = response.data?.text?.trim();
    if (!transcript) {
      throw new Error('Whisper API returned an empty transcription.');
    }

    return {
      transcript,
      detectedLanguage: sourceLanguage,
      provider: 'OpenAI Whisper API',
    };
  }
}
