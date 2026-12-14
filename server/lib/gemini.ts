import type { Request, Response } from 'express';
import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import type { TokenUsage } from '../../src/lib/enem/rubricTypes';

export const MODEL_PRIMARY = process.env.GEMINI_MODEL_PRIMARY || 'gemini-2.5-pro';
export const MODEL_FAST = process.env.GEMINI_MODEL_FAST || 'gemini-2.5-flash';
export const MODEL_FALLBACK = process.env.GEMINI_MODEL_FALLBACK || 'gemini-2.5-flash';

export function getGeminiClient(req?: Request): GoogleGenAI {
  const role = req?.authUser?.role;
  const userKeyHeader = req?.headers['x-api-key'];
  const userKey = Array.isArray(userKeyHeader) ? userKeyHeader[0] : userKeyHeader;

  let apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;

  // Regra de segurança: apenas Corretores e Admins podem usar BYOK via x-api-key
  if (
    (role === 'corrector' || role === 'admin') &&
    typeof userKey === 'string' &&
    userKey !== 'null' &&
    userKey !== 'undefined' &&
    userKey.trim().length > 0
  ) {
    apiKey = userKey.trim();
  }

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  return new GoogleGenAI({ apiKey });
}

function isTransientError(error: unknown): boolean {
  const status = (error as { status?: number })?.status;
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    status === 503 ||
    status === 429 ||
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function generateWithRetry(
  genai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>,
  preferredModels: string[] = [MODEL_PRIMARY, MODEL_FALLBACK]
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const uniqueModels = Array.from(new Set(preferredModels.filter(Boolean)));
  let lastError: unknown = null;

  for (const model of uniqueModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await genai.models.generateContent({
          ...params,
          model,
        });
        return { response, modelUsed: model };
      } catch (err) {
        lastError = err;
        if (isTransientError(err)) {
          await delay((attempt + 1) * 1000);
          continue;
        }
        throw err;
      }
    }
  }

  throw lastError || new Error('Falha ao obter resposta do modelo Gemini.');
}

export function extractTokenUsage(response: GenerateContentResponse): TokenUsage | null {
  const usage = response.usageMetadata;
  if (!usage) return null;
  return {
    promptTokens: usage.promptTokenCount ?? 0,
    candidatesTokens: usage.candidatesTokenCount ?? 0,
    totalTokens: usage.totalTokenCount ?? 0,
  };
}

export function handleAIError(error: unknown, res: Response, context: string) {
  const message = error instanceof Error ? error.message : '';
  const status = (error as { status?: number })?.status;

  if (message === 'GEMINI_API_KEY_MISSING') {
    return res.status(503).json({
      error: 'Serviço de IA temporariamente indisponível: chave de API do servidor não configurada.',
    });
  }

  if (message.includes('API key not valid') || message.includes('API_KEY_INVALID')) {
    return res.status(400).json({
      error: 'Chave da API do Gemini inválida. Verifique a configuração da chave.',
    });
  }

  if (message.includes('quota') || message.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return res.status(429).json({
      error: 'Limite de requisições da IA atingido no momento. Aguarde alguns instantes e tente novamente.',
    });
  }

  if (status === 503 || message.includes('UNAVAILABLE')) {
    return res.status(503).json({
      error: 'Os servidores da IA estão sobrecarregados no momento. Tente novamente em instantes.',
    });
  }

  if (status === 400) {
    return res.status(400).json({
      error: 'Não foi possível processar o conteúdo enviado (arquivo inválido ou bloqueio de segurança).',
    });
  }

  console.error(`AI ${context} error:`, error);
  return res.status(500).json({ error: `Falha ao executar ${context}.` });
}
