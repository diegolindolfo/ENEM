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
  mergeTrailsProgress,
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
  it('retorna trilha exata (exactMatch = true) para todas as 5 competências C1–C5', () => {
    const cases: Array<{
      scores: { c1: number; c2: number; c3: number; c4: number; c5: number };
      expectedKey: 'c1' | 'c2' | 'c3' | 'c4' | 'c5';
      expectedTrail: string;
      expectedScore: number;
    }> = [
      {
        scores: { c1: 80, c2: 160, c3: 160, c4: 160, c5: 160 },
        expectedKey: 'c1',
        expectedTrail: 'c1-norma',
        expectedScore: 80,
      },
      {
        scores: { c1: 160, c2: 80, c3: 160, c4: 160, c5: 160 },
        expectedKey: 'c2',
        expectedTrail: 'c2-repertorio',
        expectedScore: 80,
      },
      {
        scores: { c1: 160, c2: 160, c3: 100, c4: 160, c5: 160 },
        expectedKey: 'c3',
        expectedTrail: 'c3-argumentacao',
        expectedScore: 100,
      },
      {
        scores: { c1: 160, c2: 160, c3: 160, c4: 120, c5: 160 },
        expectedKey: 'c4',
        expectedTrail: 'c4-coesao',
        expectedScore: 120,
      },
      {
        scores: { c1: 160, c2: 160, c3: 160, c4: 160, c5: 120 },
        expectedKey: 'c5',
        expectedTrail: 'c5-intervencao',
        expectedScore: 120,
      },
    ];

    for (const c of cases) {
      const res = diagnoseCompetencies(c.scores);
      expect(res.weakestKey).toBe(c.expectedKey);
      expect(res.weakestScore).toBe(c.expectedScore);
      expect(res.recommendedTrailId).toBe(c.expectedTrail);
      expect(res.exactMatch).toBe(true);
      expect(res.headline).toContain(c.expectedKey.toUpperCase());
    }
  });

  it('aplica desempate estrito na ordem C5 > C2 > C3 > C4 > C1', () => {
    const tieAll = diagnoseCompetencies({ c1: 120, c2: 120, c3: 120, c4: 120, c5: 120 });
    expect(tieAll.weakestKey).toBe('c5');
    expect(tieAll.recommendedTrailId).toBe('c5-intervencao');
    expect(tieAll.exactMatch).toBe(true);

    const tieNoC5 = diagnoseCompetencies({ c1: 120, c2: 120, c3: 120, c4: 120, c5: 160 });
    expect(tieNoC5.weakestKey).toBe('c2');
    expect(tieNoC5.recommendedTrailId).toBe('c2-repertorio');
    expect(tieNoC5.exactMatch).toBe(true);

    const tieC3C4C1 = diagnoseCompetencies({ c1: 120, c2: 160, c3: 120, c4: 120, c5: 160 });
    expect(tieC3C4C1.weakestKey).toBe('c3');
    expect(tieC3C4C1.recommendedTrailId).toBe('c3-argumentacao');
    expect(tieC3C4C1.exactMatch).toBe(true);

    const tieC4C1 = diagnoseCompetencies({ c1: 120, c2: 160, c3: 160, c4: 120, c5: 160 });
    expect(tieC4C1.weakestKey).toBe('c4');
    expect(tieC4C1.recommendedTrailId).toBe('c4-coesao');
    expect(tieC4C1.exactMatch).toBe(true);

    const onlyC1 = diagnoseCompetencies({ c1: 80, c2: 160, c3: 160, c4: 160, c5: 160 });
    expect(onlyC1.weakestKey).toBe('c1');
    expect(onlyC1.recommendedTrailId).toBe('c1-norma');
    expect(onlyC1.exactMatch).toBe(true);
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

describe('trails catalog order and structure', () => {
  it('mantém as 5 trilhas na ordem esperada C5, C2, C3, C4, C1', () => {
    expect(TRAILS.map((t) => t.id)).toEqual([
      'c5-intervencao',
      'c2-repertorio',
      'c3-argumentacao',
      'c4-coesao',
      'c1-norma',
    ]);
    expect(getTrailById('c1-norma')?.steps).toHaveLength(4);
    expect(getTrailById('c3-argumentacao')?.steps).toHaveLength(4);
    expect(getTrailById('c4-coesao')?.steps).toHaveLength(4);
    expect(getTrailById('c5-intervencao')?.steps).toHaveLength(4);
    expect(getTrailById('c2-repertorio')?.steps).toHaveLength(5);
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

    const afterMark = markStepCompleted(uid, 'c5-intervencao', 'c5-5-elementos', memStorage);
    expect(isStepCompleted(afterMark, 'c5-intervencao', 'c5-5-elementos')).toBe(true);

    const afterDuplicate = markStepCompleted(uid, 'c5-intervencao', 'c5-5-elementos', memStorage);
    expect(afterDuplicate.completed['c5-intervencao']).toHaveLength(1);

    const toggledOff = toggleStepCompleted(uid, 'c5-intervencao', 'c5-5-elementos', memStorage);
    expect(toggledOff.completed).toBe(false);
    expect(isStepCompleted(toggledOff.state, 'c5-intervencao', 'c5-5-elementos')).toBe(false);

    const reloaded = loadTrailsProgress(uid, memStorage);
    expect(isStepCompleted(reloaded, 'c5-intervencao', 'c5-5-elementos')).toBe(false);

    const toggledOn = toggleStepCompleted(uid, 'c5-intervencao', 'c5-5-elementos', memStorage);
    expect(toggledOn.completed).toBe(true);
    expect(
      isStepCompleted(loadTrailsProgress(uid, memStorage), 'c5-intervencao', 'c5-5-elementos')
    ).toBe(true);
  });

  it('mergeTrailsProgress faz união sem duplicatas sem mutar os objetos originais', () => {
    const local = {
      version: 1 as const,
      completed: {
        'c5-intervencao': ['c5-5-elementos', 'c5-agente-especifico'],
        'c1-norma': ['c1-crase-regencia'],
      },
    };
    const remote = {
      version: 1 as const,
      completed: {
        'c5-intervencao': ['c5-agente-especifico', 'c5-detalhamento'],
        'c4-coesao': ['c4-interparagrafos'],
      },
    };

    const merged = mergeTrailsProgress(remote, local);
    expect(merged).toEqual({
      version: 1,
      completed: {
        'c5-intervencao': ['c5-agente-especifico', 'c5-detalhamento', 'c5-5-elementos'],
        'c4-coesao': ['c4-interparagrafos'],
        'c1-norma': ['c1-crase-regencia'],
      },
    });
    expect(remote.completed['c5-intervencao']).toHaveLength(2);
    expect(local.completed['c5-intervencao']).toHaveLength(2);
  });

  it('calcula estatísticas de progresso por trilha e geral (21 etapas no total)', () => {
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
    expect(overall.totalSteps).toBe(21);
  });

  it('ignora JSON corrompido ou versão desconhecida no storage', () => {
    memStorage.setItem('enem_trails_broken', '{not-valid-json');
    expect(loadTrailsProgress('broken', memStorage)).toEqual({ version: 1, completed: {} });

    memStorage.setItem('enem_trails_old', JSON.stringify({ version: 99, completed: { a: ['1'] } }));
    expect(loadTrailsProgress('old', memStorage)).toEqual({ version: 1, completed: {} });
  });
});

describe('evaluateTrailPractice (avaliador local das 5 trilhas)', () => {
  it('aprova todos os goodExample e reprova todos os commonMistake nas trilhas C1, C3 e C4 (e etapas de mesmo tema)', () => {
    // Em algumas etapas de C5/C2 o goodExample ilustra um tema diferente do enunciado do exercício
    const differentThemeExamples = new Set([
      'c5-intervencao/c5-conexao-desenvolvimento',
      'c2-repertorio/c2-tres-criterios',
      'c2-repertorio/c2-alerta-bolso',
      'c2-repertorio/c2-escolher-especifico',
      'c2-repertorio/c2-produtivo-paragrafo',
      'c2-repertorio/c2-substituir-citacao',
    ]);

    for (const trail of TRAILS) {
      for (const step of trail.steps) {
        const key = `${trail.id}/${step.id}`;
        if (differentThemeExamples.has(key)) continue;

        const goodResult = evaluateTrailPractice(step, step.understand.goodExample.text);
        expect(
          goodResult.passed,
          `goodExample deveria passar em ${key}: ${JSON.stringify(goodResult.checks)}`
        ).toBe(true);

        const badResult = evaluateTrailPractice(step, step.understand.commonMistake.text);
        expect(
          badResult.passed,
          `commonMistake deveria reprovar em ${key}`
        ).toBe(false);
      }
    }
  });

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

  it('valida avaliadores específicos de C3 (tese e causa-consequência), C4 (operadores e referenciação) e C1 (crase e vírgula)', () => {
    const c3Thesis = getTrailById('c3-argumentacao')!.steps[0];
    expect(
      evaluateTrailPractice(
        c3Thesis,
        'Nesse cenário, a evasão escolar evidencia um grave impasse social, impulsionado não apenas pela precariedade socioeconômica das famílias, mas também pela baixa atratividade pedagógica do ensino médio.'
      ).passed
    ).toBe(true);
    expect(
      evaluateTrailPractice(
        c3Thesis,
        'A evasão escolar é um problema muito grave na sociedade brasileira e precisa ser resolvida com urgência por todos.'
      ).passed
    ).toBe(false);

    const c4Operators = getTrailById('c4-coesao')!.steps[0];
    expect(
      evaluateTrailPractice(
        c4Operators,
        'Em primeiro plano, a falta de letramento digital favorece boatos. Ademais, algoritmos amplificam conteúdos alarmistas. Portanto, cabe ao Ministério da Educação promover oficinas escolares.'
      ).passed
    ).toBe(true);
    expect(
      evaluateTrailPractice(
        c4Operators,
        'A falta de educação é um problema grave. As redes sociais pioram tudo. O governo precisa criar projetos urgentes agora.'
      ).passed
    ).toBe(false);

    const c4Ref = getTrailById('c4-coesao')!.steps[2];
    expect(
      evaluateTrailPractice(
        c4Ref,
        'As redes sociais moldam a opinião dos jovens. Contudo, essas plataformas expõem a juventude a boatos, fortalecendo esse cenário de vulnerabilidade.'
      ).passed
    ).toBe(true);
    expect(
      evaluateTrailPractice(
        c4Ref,
        'As redes sociais moldam os jovens e as redes sociais expõem os jovens a boatos e as redes sociais afetam os jovens.'
      ).passed
    ).toBe(false);

    const c1Comma = getTrailById('c1-norma')!.steps[2];
    expect(
      evaluateTrailPractice(
        c1Comma,
        'Atualmente, a falta de saneamento básico nas periferias compromete a saúde pública e agrava a desigualdade social.'
      ).passed
    ).toBe(true);
    expect(
      evaluateTrailPractice(
        c1Comma,
        'Atualmente a falta de saneamento básico nas periferias, compromete a saúde pública e agrava a desigualdade social.'
      ).passed
    ).toBe(false);
  });
});
