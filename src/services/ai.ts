import { auth } from '../firebase';
import type { EvaluateApiResponse } from '../lib/enem/rubricTypes';
import type { DecisionChecklistResponse } from '../lib/enem/editorChecklistTypes';
import type { GrammarMatch, RepertoireSource, Scores } from '../types';
import { parseApiError } from './billing';

const SESSION_KEY_STORAGE = 'enem_ai_session_gemini_key';

// Higieniza chave legada armazenada em localStorage por versões anteriores
if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem('custom_gemini_api_key');
  } catch {
    // Ignore storage access errors
  }
}

export function getSessionApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(SESSION_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setSessionApiKey(key: string) {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = key.trim();
    if (trimmed) {
      window.sessionStorage.setItem(SESSION_KEY_STORAGE, trimmed);
    } else {
      window.sessionStorage.removeItem(SESSION_KEY_STORAGE);
    }
  } catch {
    // Ignore storage errors
  }
}

async function getAuthHeaders() {
  const user = auth.currentUser;
  if (!user) throw new Error('Usuário não autenticado.');
  const token = await user.getIdToken();
  const customKey = getSessionApiKey();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  if (customKey) {
    headers['x-api-key'] = customKey;
  }

  return headers;
}

export async function evaluateEssay(params: {
  essayId?: string;
  modalidade?: 'text' | 'handwritten_media';
  text?: string;
  base64Data?: string;
  mimeType?: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  themeTitle?: string;
  themePrompt: string;
  motivatingTexts?: string;
  mode?: 'pre_grade' | 'instant';
}): Promise<EvaluateApiResponse> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/evaluate', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw await parseApiError(response, 'Falha ao avaliar redação.');
  }

  return response.json();
}

export async function preGradeEssay(
  text: string,
  themePrompt: string,
  motivatingTexts?: string,
  themeTitle?: string,
  essayId?: string
) {
  return evaluateEssay({
    essayId,
    modalidade: 'text',
    text,
    themeTitle,
    themePrompt,
    motivatingTexts,
    mode: 'pre_grade',
  });
}

export async function verifyRepertoire(
  text: string
): Promise<{ result: string; sources: RepertoireSource[] }> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/verify-repertoire', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    throw await parseApiError(response, 'Falha ao verificar repertório.');
  }

  const data = await response.json();
  return {
    result: data.result || '',
    sources: Array.isArray(data.sources) ? data.sources : [],
  };
}

export async function generateQuickComment(text: string, issue: string): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/quick-comment', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, issue }),
  });

  if (!response.ok) {
    throw await parseApiError(response, 'Falha ao gerar comentário.');
  }
  const data = await response.json();
  return data.comment || '';
}

export async function analyzeEssayDraft(
  text: string,
  themePrompt: string,
  signal?: AbortSignal
) {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/analyze-essay', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, themePrompt }),
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response, 'Falha na análise do rascunho.');
  }
  return response.json();
}

export async function runDecisionChecklist(
  text: string,
  themePrompt: string,
  signal?: AbortSignal
): Promise<DecisionChecklistResponse> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/decision-checklist', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, themePrompt }),
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response, 'Falha ao executar checklist inteligente.');
  }
  return response.json();
}

export async function transcribeMedia(base64Data: string, mimeType: string): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/transcribe', {
    method: 'POST',
    headers,
    body: JSON.stringify({ base64Data, mimeType }),
  });

  if (!response.ok) {
    throw await parseApiError(response, 'Falha ao transcrever arquivo.');
  }
  const data = await response.json();
  return data.text || '';
}

export async function checkGrammar(
  text: string,
  signal?: AbortSignal
): Promise<{ matches: GrammarMatch[]; degraded?: boolean }> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/grammar/check', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text }),
    signal,
  });

  if (!response.ok) {
    return { matches: [], degraded: true };
  }
  return response.json();
}

export async function generateRewritePlan(
  text: string,
  themePrompt: string,
  feedback: string,
  scores: Scores,
  travas: string[] = [],
  essayId?: string
): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/rewrite-plan', {
    method: 'POST',
    headers,
    body: JSON.stringify({ essayId, text, themePrompt, feedback, scores, travas }),
  });

  if (!response.ok) {
    throw await parseApiError(response, 'Falha ao gerar plano de reescrita.');
  }
  const data = await response.json();
  return data.plan || '';
}

export function createTutorChat(
  text: string,
  themePrompt: string,
  feedback: string,
  scores: Scores
) {
  const context = { text, themePrompt, feedback, scores };
  const history: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];

  return {
    sendMessage: async ({ message }: { message: string }) => {
      const headers = await getAuthHeaders();
      const response = await fetch('/api/ai/tutor-chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({ message, history, context }),
      });

      if (!response.ok) {
        throw await parseApiError(response, 'Falha no Tutor IA.');
      }
      const data = await response.json();

      history.push({ role: 'user', parts: [{ text: message }] });
      history.push({ role: 'model', parts: [{ text: data.text }] });

      return data;
    },
  };
}
