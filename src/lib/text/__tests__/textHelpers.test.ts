import { describe, it, expect } from 'vitest';
import { pluralize, pluralWord, formatListPtBr, getFriendlyGreeting } from '../pluralize';
import { humanizePedagogicalText, isLegacyEngineFeedback } from '../pedagogicalFeedback';

describe('pluralize & text helpers', () => {
  it('pluralizes singular vs zero and plural counts in Portuguese', () => {
    expect(pluralize(0, 'desvio', 'desvios')).toBe('0 desvios');
    expect(pluralize(1, 'desvio', 'desvios')).toBe('1 desvio');
    expect(pluralize(2, 'desvio', 'desvios')).toBe('2 desvios');
    expect(pluralize(1, 'redação enviada', 'redações enviadas')).toBe('1 redação enviada');
    expect(pluralize(2, 'redação enviada', 'redações enviadas')).toBe('2 redações enviadas');
    expect(pluralWord(1, 'ponto', 'pontos')).toBe('ponto');
    expect(pluralWord(200, 'ponto', 'pontos')).toBe('pontos');
  });

  it('formats Portuguese lists with commas and "e"', () => {
    expect(formatListPtBr([])).toBe('');
    expect(formatListPtBr(['C1'])).toBe('C1');
    expect(formatListPtBr(['C1', 'C2'])).toBe('C1 e C2');
    expect(formatListPtBr(['C1', 'C2', 'C4'])).toBe('C1, C2 e C4');
  });

  it('detects impersonal email handles like primeiroano2016 and prefers real Google names', () => {
    expect(
      getFriendlyGreeting('primeiroano2016', null, 'primeiroano2016@gmail.com')
    ).toEqual({
      displayName: 'primeiroano2016',
      firstName: 'Estudante',
      isImpersonalHandle: true,
    });

    expect(
      getFriendlyGreeting('primeiroano2016', 'Ana Beatriz Silva', 'primeiroano2016@gmail.com')
    ).toEqual({
      displayName: 'Ana Beatriz Silva',
      firstName: 'Ana',
      isImpersonalHandle: false,
    });

    expect(getFriendlyGreeting('Marina Oliveira', null, 'marina@example.com')).toEqual({
      displayName: 'Marina Oliveira',
      firstName: 'Marina',
      isImpersonalHandle: false,
    });
  });

  it('humanizes legacy engine feedback while preserving natural human comments', () => {
    const legacyC1 =
      'Estrutura sintática excelente (0 falha(s) sintática(s), máx. 1) E, no máximo, dois desvios (1 desvio(s) registrado(s)).';
    expect(isLegacyEngineFeedback(legacyC1)).toBe(true);
    const humanized = humanizePedagogicalText(legacyC1);
    expect(humanized).toBe(
      'Sua estrutura sintática está excelente: nenhuma falha sintática e apenas 1 desvio registrado.'
    );
    expect(humanized).not.toContain('(s)');

    const legacySummary =
      'Nota Total (Matriz INEP 2025): 960/1000\n• C1 (180/200): Estrutura sintática boa (0 falha(s) sintática(s)) E poucos desvios (3 desvio(s) registrado(s)).';
    const humanizedSummary = humanizePedagogicalText(legacySummary);
    expect(humanizedSummary).toContain('Resumo da avaliação (Matriz INEP): 960/1000');
    expect(humanizedSummary).toContain('C1 · Norma Culta (180/200):');
    expect(humanizedSummary).not.toContain('(s)');

    const humanComment =
      'Excelente argumentação! Você articulou bem Sueli Carneiro com o problema educacional.';
    expect(isLegacyEngineFeedback(humanComment)).toBe(false);
    expect(humanizePedagogicalText(humanComment)).toBe(humanComment);
  });
});
