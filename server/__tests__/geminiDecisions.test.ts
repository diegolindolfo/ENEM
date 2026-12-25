import { describe, it, expect, vi } from 'vitest';
import {
  DECISIONS_API_URL,
  MODEL_DECISION,
  classifyNoulProbability,
  evaluateDraftWithDecisions,
} from '../lib/geminiDecisions';
import { estimateGeminiCostUsd } from '../lib/gemini';

describe('geminiDecisions', () => {
  it('classifica probabilidades noul da faixa completa [0, 1]', () => {
    expect(classifyNoulProbability(0.997)).toBe('ok');
    expect(classifyNoulProbability(0.65)).toBe('ok');
    expect(classifyNoulProbability(0.5)).toBe('partial');
    expect(classifyNoulProbability(0.4)).toBe('partial');
    expect(classifyNoulProbability(0.39)).toBe('missing');
    expect(classifyNoulProbability(0.004)).toBe('missing');
  });

  it('envia payload v1beta/decisions correto (14 noul + 1 score) e mapeia resposta', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, any> = {};

    const mockFetch = vi.fn(async (url: any, init: any) => {
      capturedUrl = String(url);
      capturedHeaders = init.headers;
      capturedBody = JSON.parse(init.body);

      const noul = (v: number) => ({ type: 'noul', noul: v, confidence: Math.max(v, 1 - v) });
      return {
        ok: true,
        json: async () => ({
          answers: {
            is_appropriate: noul(0.998),
            has_theme: noul(0.95),
            no_tangency: noul(0.91),
            has_thesis: noul(0.88),
            has_arguments: noul(0.82),
            has_repertoire: noul(0.93),
            repertoire_authorial: noul(0.86),
            has_connectives: noul(0.52),
            c5_agent: noul(0.92),
            c5_action: noul(0.9),
            c5_means: noul(0.84),
            c5_effect: noul(0.79),
            c5_detail: noul(0.35),
            c5_human_rights: noul(0.999),
            readiness_level: {
              type: 'score',
              score: 2.15,
              probabilities: { '0': 0.01, '1': 0.08, '2': 0.66, '3': 0.25 },
              confidence: 0.74,
            },
          },
          usage: {
            total_input_tokens: 1200,
            total_tokens: 1200,
          },
        }),
      } as Response;
    });

    const { result, usage } = await evaluateDraftWithDecisions({
      apiKey: 'test-key-123',
      text: 'Texto de teste suficientemente longo sobre valorização cultural e políticas públicas no Brasil.',
      themePrompt: 'Valorização da cultura africana no Brasil',
      fetchFn: mockFetch as unknown as typeof fetch,
    });

    expect(capturedUrl).toBe(DECISIONS_API_URL);
    expect(capturedHeaders['x-goog-api-key']).toBe('test-key-123');
    expect(capturedBody.model).toBe(MODEL_DECISION);
    const questionKeys = Object.keys(capturedBody.questions);
    expect(questionKeys.length).toBe(15); // 14 noul + 1 score
    expect(capturedBody.questions.readiness_level.type).toBe('score');

    expect(result.engine).toBe('gemini-decision-2');
    expect(result.isAppropriate).toBe(true);
    expect(result.c5Count).toBe(4);
    expect(result.readiness.level).toBe(2);
    expect(result.readiness.label).toBe('Bom rascunho');
    expect(result.summary).toEqual({
      hasTheme: true,
      hasThesis: true,
      hasArguments: true,
      hasProposal: true,
    });
    expect(usage?.promptTokens).toBe(1200);
    expect(usage?.candidatesTokens).toBe(0);
  });

  it('cobra apenas tokens de entrada ($0.10 / 1M) para modelos gemini-decision', () => {
    const cost = estimateGeminiCostUsd('gemini-decision-2', {
      promptTokens: 1_000_000,
      candidatesTokens: 0,
      totalTokens: 1_000_000,
    });
    expect(cost).toBe(0.1);
  });
});
