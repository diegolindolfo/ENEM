import { GoogleGenAI } from "@google/genai";

// Cached instance for the server-level API key
let serverAI: GoogleGenAI | null = null;

/**
 * Returns a GoogleGenAI instance.
 * If the request contains a user-provided API key (x-api-key header),
 * a fresh instance is created with that key (not cached).
 * Otherwise, falls back to the server GEMINI_API_KEY env var.
 */
export function getAI(req?: { headers?: Record<string, string | string[] | undefined> }): GoogleGenAI {
  // Check for user-provided API key
  const userKey = req?.headers?.['x-api-key'] as string | undefined;
  if (userKey && userKey !== 'null' && userKey !== 'undefined' && userKey.trim() !== '') {
    return new GoogleGenAI({ apiKey: userKey.trim() });
  }

  // Fall back to server key
  if (!serverAI) {
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not set and no user API key was provided");
    }
    serverAI = new GoogleGenAI({ apiKey });
  }
  return serverAI;
}

/**
 * Handles AI errors and returns appropriate HTTP responses with Portuguese messages.
 */
export function handleAIError(error: unknown, res: { status: (code: number) => { json: (data: unknown) => void } }, context: string) {
  const message = error instanceof Error ? error.message : "";
  const status = (error as { status?: number }).status || 500;

  if (message.includes("API key not valid") || message.includes("API_KEY_INVALID") || status === 400) {
    console.warn(`AI ${context} warning: Invalid API key.`);
    return res.status(400).json({
      error: "Chave da API do Gemini inválida. Por favor, configure uma chave válida nas configurações do seu Perfil."
    });
  }

  if (message.includes("quota") || message.includes("limit") || message.includes("RATE_LIMIT") || status === 429) {
    console.warn(`AI ${context} warning: Quota exceeded.`);
    return res.status(429).json({
      error: "Limite de uso da IA atingido. Tente novamente em alguns minutos ou configure sua própria chave de API no Perfil."
    });
  }

  console.error(`AI ${context} error:`, error);
  res.status(500).json({ error: `Falha na operação: ${context}` });
}
