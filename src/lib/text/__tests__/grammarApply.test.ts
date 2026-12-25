import { describe, it, expect } from 'vitest';
import { applyGrammarReplacement } from '../grammarApply';
import type { GrammarMatch } from '../../../types';

function makeMatch(offset: number, length: number, value: string): GrammarMatch {
  return {
    message: 'Erro de exemplo',
    offset,
    length,
    replacements: [{ value }],
  };
}

describe('applyGrammarReplacement', () => {
  it('substitui o trecho correto e ajusta os offsets posteriores', () => {
    const text = 'O pensador Sueli disse mais sim ao projeto.';
    const m1 = makeMatch(0, 10, 'A pensadora'); // +1 char delta
    const m2 = makeMatch(23, 8, 'mas sim'); // -1 char delta
    const matches = [m1, m2];

    const res = applyGrammarReplacement(text, matches, 0, 'A pensadora');
    expect(res.nextText).toBe('A pensadora Sueli disse mais sim ao projeto.');
    expect(res.nextMatches.length).toBe(1);
    expect(res.nextMatches[0].offset).toBe(24);
    expect(res.nextText.slice(res.nextMatches[0].offset, res.nextMatches[0].offset + res.nextMatches[0].length)).toBe(
      'mais sim'
    );
  });

  it('remove alertas sobrepostos ao trecho substituído', () => {
    const text = 'Ele foi a praia ontem.';
    const matches = [makeMatch(8, 7, 'à praia'), makeMatch(8, 1, 'à'), makeMatch(16, 5, 'hoje')];
    const res = applyGrammarReplacement(text, matches, 0, 'à praia');
    expect(res.nextText).toBe('Ele foi à praia ontem.');
    expect(res.nextMatches.length).toBe(1);
    expect(res.nextMatches[0].offset).toBe(16);
  });
});
