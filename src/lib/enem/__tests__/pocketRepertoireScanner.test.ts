import { describe, it, expect } from 'vitest';
import {
  PUBLIC_SCANNER_SAMPLES,
  scanEssayQuickDiagnostics,
} from '../pocketRepertoireScanner';

describe('pocketRepertoireScanner', () => {
  it('detecta repertório de bolso, abertura vaga e agente nulo na amostra clichê', () => {
    const res = scanEssayQuickDiagnostics(PUBLIC_SCANNER_SAMPLES.cliche);
    expect(res.verdict.tone).toBe('rose');
    expect(res.pocketAlerts.some((a) => a.id === 'thomas_more')).toBe(true);
    expect(res.pocketAlerts.some((a) => a.id === 'bauman')).toBe(true);
    expect(res.pocketAlerts.some((a) => a.id === 'desde_antiguidade')).toBe(true);
    expect(res.c5Signals.nullAgentMatches).toContain('todos nós');
  });

  it('aprova amostra autoral com artigo específico, conectivos e elementos C5', () => {
    const res = scanEssayQuickDiagnostics(PUBLIC_SCANNER_SAMPLES.authorial);
    expect(res.verdict.tone).toBe('emerald');
    expect(res.pocketAlerts.length).toBe(0);
    expect(res.connectivesFound).toContain('sob essa ótica');
    expect(res.c5Signals.hasAgentSignal).toBe(true);
    expect(res.c5Signals.hasMeansSignal).toBe(true);
    expect(res.c5Signals.hasEffectSignal).toBe(true);
    expect(res.c5Signals.nullAgentMatches.length).toBe(0);
  });

  it('lida com texto vazio sem falhar', () => {
    const res = scanEssayQuickDiagnostics('   ');
    expect(res.wordCount).toBe(0);
    expect(res.estimatedLines).toBe(0);
    expect(res.paragraphCount).toBe(0);
  });
});
