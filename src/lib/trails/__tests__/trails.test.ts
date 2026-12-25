import { describe, it, expect, beforeEach, vi } from 'vitest';
import { diagnoseCompetencies } from '../diagnosis';
import { TRAILS, evaluateTrailPractice, getTrailById } from '../data';
import {
  getOverallTrailsStats,
  getTrailCompletionStats,
  getTrailProgressStorageKey,
  isStepCompleted,
  loadTrailsProgress,
  markStepCompleted,
  toggleStepCompleted,
} from '../progress';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('diagnoseCompetencies', () => {
  it('identifica a menor competência quando C5 é a mais baixa (exactMatch = true)', () => {
    const res = diagnoseCompetencies({ c1: 160, c2: 160, c3: 160, c4: 160, c5: 120 });
    expect(res.weakestKey).toBe('c5');
    expect(res.weakestScore).toBe(120);
    expect(res.recommendedTrailId).toBe('c5-intervencao');
    expect(res.exactMatch).toBe(true);
    expect(res.headline).toContain('C5');
  });

  it('identifica a menor competência quando C2 é a mais baixa (exactMatch = true)', () => {
    const res = diagnoseCompetencies({ c1: 160, c2: 80, c3: 160, c4: 160, c5: 160 });
    expect(res.weakestKey).toBe('c2');
    expect(res.weakestScore).toBe(80);
    expect(res.recommendedTrailId).toBe('c2-repertorio');
    expect(res.exactMatch).toBe(true);
    expect(res.headline).toContain('C2');
  });

  it('aplica desempate estrito na ordem C5 > C2 > C3 > C4 > C1', () => {
    // Empate geral -> prioriza C5
    const tieAll = diagnoseCompetencies({ c1: 120, c2: 120, c3: 120, c4: 120, c5: 120 });
    expect(tieAll.weakestKey).toBe('c5');
    expect(tieAll.recommendedTrailId).toBe('c5-intervencao');
    expect(tieAll.exactMatch).toBe(true);

    // Empate entre C2, C3, C4, C1 -> prioriza C2
    const tieNoC5 = diagnoseCompetencies({ c1: 120, c2: 120, c3: 120, c4: 120, c5: 160 });
    expect(tieNoC5.weakestKey).toBe('c2');
    expect(tieNoC5.recommendedTrailId).toBe('c2-repertorio');
    expect(tieNoC5.exactMatch).toBe(true);

    // Empate entre C3, C4, C1 -> prioriza C3
    const tieC3C4C1 = diagnoseCompetencies({ c1: 120, c2: 160, c3: 120, c4: 120, c5: 160 });
    expect(tieC3C4C1.weakestKey).toBe('c3');
    expect(tieC3C4C1.exactMatch).toBe(false);

    // Empate entre C4 e C1 -> prioriza C4
    const tieC4C1 = diagnoseCompetencies({ c1: 120, c2: 160, c3: 160, c4: 120, c5: 160 });
    expect(tieC4C1.weakestKey).toBe('c4');
    expect(tieC4C1.exactMatch).toBe(false);

    // Apenas C1 é menor -> C1
    const onlyC1 = diagnoseCompetencies({ c1: 80, c2: 160, c3: 160, c4: 160, c5: 160 });
    expect(onlyC1.weakestKey).toBe('c1');
    expect(onlyC1.exactMatch).toBe(false);
  });

  it('para C1, C3 ou C4 (exactMatch = false), recomenda C5 se c5 <= c2, senão C2', () => {
    const preferC5OnTie = diagnoseCompetencies({ c1: 160, c2: 160, c3: 80, c4: 160, c5: 160 });
    expect(preferC5OnTie.weakestKey).toBe('c3');
    expect(preferC5OnTie.exactMatch).toBe(false);
    expect(preferC5OnTie.recommendedTrailId).toBe('c5-intervencao');
    expect(preferC5OnTie.reason).toContain('C3');

    const preferC5WhenLower = diagnoseCompetencies({ c1: 160, c2: 200, c3: 120, c4: 160, c5: 160 });
    expect(preferC5WhenLower.recommendedTrailId).toBe('c5-intervencao');
    expect(preferC5WhenLower.exactMatch).toBe(false);

    const preferC2WhenLower = diagnoseCompetencies({ c1: 80, c2: 120, c3: 160, c4: 160, c5: 200 });
    expect(preferC2WhenLower.weakestKey).toBe('c1');
    expect(preferC2WhenLower.recommendedTrailId).toBe('c2-repertorio');
    expect(preferC2WhenLower.exactMatch).toBe(false);
    expect(preferC2WhenLower.reason).toContain('C1');
  });

  it('lida com notas vazias ou todas em 200/200 de forma segura', () => {
    const empty = diagnoseCompetencies({});
    expect(empty.recommendedTrailId).toBe('c5-intervencao');
    expect(empty.exactMatch).toBe(true);

    const maxed = diagnoseCompetencies({ c1: 200, c2: 200, c3: 200, c4: 200, c5: 200 });
    expect(maxed.weakestScore).toBe(200);
    expect(maxed.recommendedTrailId).toBe('c5-intervencao');
    expect(maxed.exactMatch).toBe(true);
  });
});

describe('trails progress persistence (localStorage)', () => {
  let memStorage: Storage;

  beforeEach(() => {
    memStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memStorage);
  });

  it('usa a chave enem_trails_${uid || "anon"} com JSON versionado', () => {
    expect(getTrailProgressStorageKey('user-123')).toBe('enem_trails_user-123');
    expect(getTrailProgressStorageKey(undefined)).toBe('enem_trails_anon');
    expect(getTrailProgressStorageKey('')).toBe('enem_trails_anon');

    markStepCompleted('user-123', 'c5-intervencao', 'c5-5-elementos', memStorage);
    const raw = memStorage.getItem('enem_trails_user-123');
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!)).toEqual({
      version: 1,
      completed: {
        'c5-intervencao': ['c5-5-elementos'],
      },
    });
  });

  it('persiste e alterna conclusão de etapas sem duplicar itens', () => {
    const uid = 'aluno-42';

    // Marca como concluída
    const afterMark = markStepCompleted(uid, 'c5-intervencao', 'c5-5-elementos', memStorage);
    expect(isStepCompleted(afterMark, 'c5-intervencao', 'c5-5-elementos')).toBe(true);

    // Idempotência ao marcar de novo
    const afterDuplicate = markStepCompleted(uid, 'c5-intervencao', 'c5-5-elementos', memStorage);
    expect(afterDuplicate.completed['c5-intervencao']).toHaveLength(1);

    // Toggle desmarca
    const toggledOff = toggleStepCompleted(uid, 'c5-intervencao', 'c5-5-elementos', memStorage);
    expect(toggledOff.completed).toBe(false);
    expect(isStepCompleted(toggledOff.state, 'c5-intervencao', 'c5-5-elementos')).toBe(false);

    // Recarrega do storage e confirma persistência
    const reloaded = loadTrailsProgress(uid, memStorage);
    expect(isStepCompleted(reloaded, 'c5-intervencao', 'c5-5-elementos')).toBe(false);

    // Toggle marca novamente
    const toggledOn = toggleStepCompleted(uid, 'c5-intervencao', 'c5-5-elementos', memStorage);
    expect(toggledOn.completed).toBe(true);
    expect(
      isStepCompleted(loadTrailsProgress(uid, memStorage), 'c5-intervencao', 'c5-5-elementos')
    ).toBe(true);
  });

  it('calcula estatísticas de progresso por trilha e geral', () => {
    const c5Trail = getTrailById('c5-intervencao')!;
    expect(c5Trail.steps).toHaveLength(4);

    let state = markStepCompleted('u1', 'c5-intervencao', c5Trail.steps[0].id, memStorage);
    state = markStepCompleted('u1', 'c5-intervencao', c5Trail.steps[1].id, memStorage);

    const stats = getTrailCompletionStats(state, c5Trail);
    expect(stats.completedCount).toBe(2);
    expect(stats.totalCount).toBe(4);
    expect(stats.percent).toBe(50);
    expect(stats.isDone).toBe(false);
    expect(stats.nextStepId).toBe(c5Trail.steps[2].id);

    const overall = getOverallTrailsStats(state, TRAILS);
    expect(overall.completedSteps).toBe(2);
    expect(overall.totalSteps).toBe(9);
  });

  it('ignora JSON corrompido ou versão desconhecida no storage', () => {
    memStorage.setItem('enem_trails_broken', '{not-valid-json');
    expect(loadTrailsProgress('broken', memStorage)).toEqual({ version: 1, completed: {} });

    memStorage.setItem('enem_trails_old', JSON.stringify({ version: 99, completed: { a: ['1'] } }));
    expect(loadTrailsProgress('old', memStorage)).toEqual({ version: 1, completed: {} });
  });
});

describe('evaluateTrailPractice (avaliador local das trilhas)', () => {
  it('aprova uma proposta C5 com os 5 elementos completos e reprova agente nulo/genérico', () => {
    const c5Trail = getTrailById('c5-intervencao')!;
    const step1 = c5Trail.steps[0];

    const strong = evaluateTrailPractice(
      step1,
      'Portanto, cabe ao Ministério da Educação, órgão responsável pelas diretrizes do ensino básico, implementar oficinas de letramento midiático nas escolas, por meio de parcerias com universidades públicas, a fim de capacitar jovens a identificar desinformação nas redes digitais.'
    );
    expect(strong.passed).toBe(true);

    const weak = evaluateTrailPractice(
      step1,
      'Portanto, todos nós devemos refletir e o governo precisa resolver esse problema grave.'
    );
    expect(weak.passed).toBe(false);
  });

  it('detecta repertório de bolso da Cartilha 2026 (Platão / Aristóteles) na trilha C2', () => {
    const c2Trail = getTrailById('c2-repertorio')!;
    const step2 = c2Trail.steps[1];

    const pocket = evaluateTrailPractice(
      step2,
      'Segundo Platão em A República, uma sociedade justa exige harmonia, e Aristóteles afirma que o homem é um animal político. Assim, na contemporaneidade, a queda na vacinação preocupa.'
    );
    expect(pocket.passed).toBe(false);
    expect(pocket.pocketAlerts.length).toBeGreaterThan(0);

    const authorial = evaluateTrailPractice(
      step2,
      'A Revolta da Vacina, em 1904, evidencia como a falta de informação pública alimenta desconfiança sanitária. Hoje, a circulação de boatos digitais repete esse obstáculo e compromete a cobertura vacinal gerenciada pelo SUS.'
    );
    expect(authorial.passed).toBe(true);
    expect(authorial.pocketAlerts).toHaveLength(0);
  });
});
