import type { Request, Response } from 'express';
import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import type { TokenUsage } from '../../src/lib/enem/rubricTypes.js';
import { getAdminDb, hasServiceAccountCredentials } from './firebaseAdmin.js';

export const MODEL_PRIMARY = process.env.GEMINI_MODEL_PRIMARY || 'gemini-2.5-flash';
export const MODEL_FAST = process.env.GEMINI_MODEL_FAST || 'gemini-2.5-flash';
export const MODEL_FALLBACK = process.env.GEMINI_MODEL_FALLBACK || 'gemini-2.5-flash';
export const DEFAULT_AI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 24_000;
export const MAX_TOTAL_RETRY_BUDGET_MS = 44_000;

export function resolveGeminiApiKey(req?: Request): string {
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

  return apiKey;
}

export function getGeminiClient(req?: Request): GoogleGenAI {
  return new GoogleGenAI({ apiKey: resolveGeminiApiKey(req) });
}

function isTransientError(error: unknown): boolean {
  const status = (error as { status?: number })?.status;
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    status === 503 ||
    status === 429 ||
    msg === 'AI_TIMEOUT' ||
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return promise;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('AI_TIMEOUT')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function generateWithRetry(
  genai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>,
  preferredModels: string[] = [MODEL_PRIMARY, MODEL_FALLBACK],
  timeoutMs: number = DEFAULT_AI_TIMEOUT_MS
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const uniqueModels = Array.from(new Set(preferredModels.filter(Boolean)));
  let lastError: unknown = null;
  let attemptsLeft = 2;
  const startedAt = Date.now();

  for (const model of uniqueModels) {
    const triesForModel = uniqueModels.length === 1 ? 2 : 1;
    for (let attempt = 0; attempt < triesForModel && attemptsLeft > 0; attempt++) {
      const remainingBudget = MAX_TOTAL_RETRY_BUDGET_MS - (Date.now() - startedAt);
      if (remainingBudget <= 0) {
        lastError = lastError || new Error('AI_TIMEOUT');
        attemptsLeft = 0;
        break;
      }

      attemptsLeft -= 1;
      const attemptTimeoutMs = Math.min(timeoutMs, remainingBudget);

      try {
        const response = await withTimeout(
          genai.models.generateContent({
            ...params,
            model,
          }),
          attemptTimeoutMs
        );
        return { response, modelUsed: model };
      } catch (err) {
        lastError = err;
        if (isTransientError(err) && attemptsLeft > 0) {
          const remainingAfterError = MAX_TOTAL_RETRY_BUDGET_MS - (Date.now() - startedAt);
          if (remainingAfterError <= 800) {
            break;
          }
          await delay(800);
          continue;
        }
        if (!isTransientError(err)) {
          throw err;
        }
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

export function estimateGeminiCostUsd(model: string, usage: TokenUsage | null): number {
  if (!usage) return 0;
  const normalized = (model || '').toLowerCase();
  if (normalized.includes('decision')) {
    const cost = (usage.promptTokens * 0.1) / 1_000_000;
    return Number(cost.toFixed(6));
  }
  // Taxas de referência USD por 1M tokens (Flash vs Pro/3.8-Flash)
  const isProTier = normalized.includes('pro') || normalized.includes('3.8');
  const inputRatePerMillion = isProTier ? 1.5 : 0.3;
  const outputRatePerMillion = isProTier ? 7.5 : 2.5;
  const cost =
    (usage.promptTokens * inputRatePerMillion + usage.candidatesTokens * outputRatePerMillion) /
    1_000_000;
  return Number(cost.toFixed(6));
}

export async function logAiUsage(params: {
  uid: string;
  endpoint: string;
  model: string;
  usage: TokenUsage | null;
  latencyMs: number;
  canUseDb?: boolean;
}): Promise<void> {
  if (params.canUseDb === false || !hasServiceAccountCredentials()) return;
  try {
    const db = getAdminDb();
    await db.collection('aiUsageLogs').add({
      uid: params.uid,
      endpoint: params.endpoint,
      model: params.model,
      promptTokens: params.usage?.promptTokens ?? 0,
      candidatesTokens: params.usage?.candidatesTokens ?? 0,
      totalTokens: params.usage?.totalTokens ?? 0,
      estimatedCostUsd: estimateGeminiCostUsd(params.model, params.usage),
      latencyMs: Math.round(params.latencyMs),
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Could not log AI usage:', err);
  }
}

export function handleAIError(error: unknown, res: Response, context: string) {
  const message = error instanceof Error ? error.message : '';
  const status = (error as { status?: number })?.status;

  if (message === 'GEMINI_API_KEY_MISSING') {
    return res.status(503).json({
      error: 'Serviço de IA temporariamente indisponível: chave de API do servidor não configurada.',
    });
  }

  if (message === 'AI_TIMEOUT') {
    return res.status(504).json({
      error: 'A análise da IA demorou mais que o esperado. Tente novamente em instantes.',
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
